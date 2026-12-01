export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';
import { buildXlsxBuffer } from '@/lib/xlsx-builder';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase();
    const userDepartment = (session?.user as any)?.department || '';

    if (!session || !['ADMIN', 'POKJA', 'TIM_POKJA', 'SUPER_ADMIN'].includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const exportType = searchParams.get('export');
    const filterPeriodId = searchParams.get('periodId') || 'ALL';
    const filterClass = searchParams.get('className') || 'ALL';
    const filterStatus = searchParams.get('status') || 'ALL';
    const searchQuery = (searchParams.get('q') || '').toLowerCase().trim();

    const isPokjaScoped =
      (userRole === 'POKJA' || userRole === 'TIM_POKJA') &&
      userDepartment &&
      userDepartment.toLowerCase() !== 'semua jurusan' &&
      userDepartment.toUpperCase() !== 'ALL';

    const studentWhere: any = {};
    if (isPokjaScoped) {
      studentWhere.department = { contains: userDepartment, mode: 'insensitive' };
    }

    const [rawStudents, periodCtx] = await Promise.all([
      db.student.findMany({
        where: studentWhere,
        select: {
          id: true,
          nis: true,
          name: true,
          className: true,
          department: true,
          teacher: {
            select: {
              id: true,
              name: true,
            },
          },
          placement: {
            select: {
              id: true,
              status: true,
              startDate: true,
              endDate: true,
              groupId: true,
              sertifikatDepanUrl: true,
              sertifikatBelakangUrl: true,
              sertifikatPdfUrl: true,
              nilaiAkhirIndustri: true,
              nilaiUjian: true,
              kehadiranPersen: true,
              hadirHari: true,
              sakitHari: true,
              izinHari: true,
              alpaHari: true,
              catatanPenilaian: true,
              tpUpdatedAt: true,
              industry: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
        orderBy: [{ className: 'asc' }, { name: 'asc' }],
      }),
      loadPeriodContext(),
    ]);

    const students = rawStudents.map((s: any) => {
      const resolvedP = s.placement
        ? resolvePlacementPeriod(
            { ...s.placement, student: { className: s.className, department: s.department } },
            periodCtx
          )
        : null;
      const pl = s.placement;
      const hasUploadedCert = Boolean(
        pl && (pl.sertifikatPdfUrl || (pl.sertifikatDepanUrl && pl.sertifikatBelakangUrl))
      );
      const isGraded = Boolean(pl && pl.nilaiUjian !== null && pl.nilaiUjian !== undefined);

      return {
        ...s,
        periodId: resolvedP?.id || null,
        periodName: resolvedP?.name || null,
        hasUploadedCert,
        isGraded,
      };
    });

    if (exportType === 'xlsx') {
      const filteredForExport = students.filter((s: any) => {
        if (filterPeriodId !== 'ALL' && s.periodId !== filterPeriodId) return false;
        if (filterClass !== 'ALL' && s.className !== filterClass) return false;
        if (filterStatus === 'SUDAH_DINILAI' && !s.isGraded) return false;
        if (filterStatus === 'BELUM_DINILAI' && s.isGraded) return false;
        if (filterStatus === 'SUDAH_SERTIFIKAT' && !s.hasUploadedCert) return false;
        if (filterStatus === 'BELUM_SERTIFIKAT' && s.hasUploadedCert) return false;
        if (searchQuery) {
          const match =
            s.name?.toLowerCase().includes(searchQuery) ||
            s.nis?.toLowerCase().includes(searchQuery) ||
            s.placement?.industry?.name?.toLowerCase().includes(searchQuery) ||
            s.teacher?.name?.toLowerCase().includes(searchQuery);
          if (!match) return false;
        }
        return true;
      });

      const headers = [
        'No',
        'NIS',
        'Nama Siswa',
        'Kelas',
        'Jurusan',
        'Periode Prakerin',
        'Industri',
        'Guru Pembimbing',
        'Status Sertifikat',
        'Nilai Sertifikat Industri',
        'Nilai Ujian',
        'Kehadiran (%)',
        'Hadir (Hari)',
        'Sakit (Hari)',
        'Izin (Hari)',
        'Alpa (Hari)',
        'Catatan Penilaian',
      ];

      const rows = filteredForExport.map((s: any, idx: number) => {
        const pl = s.placement;
        return [
          idx + 1,
          s.nis || '-',
          s.name || '-',
          s.className || '-',
          s.department || '-',
          s.periodName || '-',
          pl?.industry?.name || 'Belum Ditempatkan',
          s.teacher?.name || 'Belum Diplot',
          s.hasUploadedCert ? 'Sudah Upload' : 'Belum Upload',
          pl?.nilaiAkhirIndustri !== null && pl?.nilaiAkhirIndustri !== undefined ? pl.nilaiAkhirIndustri : '-',
          pl?.nilaiUjian !== null && pl?.nilaiUjian !== undefined ? pl.nilaiUjian : '-',
          pl?.kehadiranPersen !== null && pl?.kehadiranPersen !== undefined ? pl.kehadiranPersen : '-',
          pl?.hadirHari ?? '-',
          pl?.sakitHari ?? '-',
          pl?.izinHari ?? '-',
          pl?.alpaHari ?? '-',
          pl?.catatanPenilaian || '-',
        ];
      });

      const xlsxBuffer = buildXlsxBuffer('Rekap Nilai Siswa PKL', headers, rows);
      const ts = new Date().toISOString().slice(0, 10);
      const filename = `Rekap_Nilai_Siswa_PKL_${ts}.xlsx`;

      return new Response(new Uint8Array(xlsxBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const periods = (periodCtx.periods || []).map((p: any) => ({
      id: p.id,
      name: p.name,
      isActive: Boolean(p.isActive),
    }));

    return NextResponse.json({
      success: true,
      students,
      periods,
    });
  } catch (error: any) {
    console.error('Error GET /api/pokja/nilai:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat rekap nilai siswa' }, { status: 500 });
  }
}
