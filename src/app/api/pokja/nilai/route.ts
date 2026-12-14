export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';
import { buildXlsxBuffer } from '@/lib/xlsx-builder';
import { classifyPklStatus } from '@/lib/pkl-status';

const DEFAULT_TPS = [
  { id: 'tp-1', kode: 'TP 1', tujuan: 'Menerapkan soft skills yang dibutuhkan dalam dunia kerja', capaian: '' },
  { id: 'tp-2', kode: 'TP 2', tujuan: 'Menerapkan norma, POS, dan K3LH yang ada pada dunia kerja', capaian: '' },
  { id: 'tp-3', kode: 'TP 3', tujuan: 'Memahami alur bisnis dunia kerja tempat PKL dan wawasan wirausaha', capaian: '' },
  { id: 'tp-4', kode: 'TP 4', tujuan: 'Menerapkan kompetensi teknis pada ', capaian: '' },
  { id: 'tp-5', kode: 'TP 5', tujuan: 'Menerapkan kompetensi teknis pada ', capaian: '' },
  { id: 'tp-6', kode: 'TP 6', tujuan: 'Menerapkan kompetensi teknis pada ', capaian: '' },
];

function normalizeTpList(raw: any): Array<{ id: string; kode: string; tujuan: string; capaian?: string }> {
  let parsedArr: any[] = [];
  if (Array.isArray(raw)) {
    parsedArr = raw;
  } else if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const json = JSON.parse(raw);
      if (Array.isArray(json)) parsedArr = json;
    } catch {
      parsedArr = [{ id: 'tp-4', tujuan: raw.trim(), capaian: '' }];
    }
  }

  return DEFAULT_TPS.map((def, idx) => {
    const found = parsedArr[idx];
    return {
      id: def.id,
      kode: def.kode,
      tujuan:
        found && typeof found.tujuan === 'string' && found.tujuan.trim() !== ''
          ? found.tujuan
          : def.tujuan,
      capaian: found?.capaian ? String(found.capaian).trim() : '',
    };
  });
}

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
    const filterClassesParam = searchParams.get('classNames') || '';
    const selectedClassSet = new Set(
      filterClassesParam
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
    );
    const filterStatus = searchParams.get('status') || 'ALL';
    const searchQuery = (searchParams.get('q') || '').toLowerCase().trim();

    const isPokjaScoped =
      (userRole === 'POKJA' || userRole === 'TIM_POKJA') &&
      userDepartment &&
      userDepartment.toLowerCase() !== 'semua jurusan' &&
      userDepartment.toUpperCase() !== 'ALL';

    const studentWhere: any = { studentStatus: 'AKTIF' };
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
              suratPenarikanUrl: true,
              nomorPenarikan: true,
              startDate: true,
              endDate: true,
              groupId: true,
              sertifikatDepanUrl: true,
              sertifikatBelakangUrl: true,
              sertifikatPdfUrl: true,
              nilaiAkhirIndustri: true,
              nilaiIndustriDetail: true,
              laporanFileUrl: true,
              nilaiUjian: true,
              kehadiranPersen: true,
              hadirHari: true,
              sakitHari: true,
              izinHari: true,
              alpaHari: true,
              catatanPenilaian: true,
              allowEarlyGrading: true,
              tujuanPembelajaran: true,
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
      const hasCustomTp = Boolean(pl && pl.tpUpdatedAt);
      const hasLaporan = Boolean(pl && pl.laporanFileUrl);
      const pklCat = classifyPklStatus(pl?.status);
      const isNaturallyWithdrawn = Boolean(
        pl && (pl.suratPenarikanUrl || pl.nomorPenarikan || pklCat === 'SUDAH_DITARIK' || pklCat === 'SELESAI_PKL')
      );
      const tpList = pl ? normalizeTpList(pl.tujuanPembelajaran) : [];

      return {
        ...s,
        periodId: resolvedP?.id || null,
        periodName: resolvedP?.name || null,
        hasUploadedCert,
        isGraded,
        hasCustomTp,
        hasLaporan,
        isNaturallyWithdrawn,
        placement: pl ? { ...pl, tpList } : null,
      };
    });

    if (exportType === 'xlsx' || exportType === 'tp_xlsx') {
      const filteredForExport = students.filter((s: any) => {
        if (filterPeriodId !== 'ALL' && s.periodId !== filterPeriodId) return false;
        if (selectedClassSet.size > 0) {
          if (!selectedClassSet.has(s.className)) return false;
        } else if (filterClass !== 'ALL' && s.className !== filterClass) {
          return false;
        }
        if (filterStatus === 'AKTIF_PKL' && (!s.placement || s.isNaturallyWithdrawn)) return false;
        if (filterStatus === 'BELUM_UPLOAD_LAPORAN' && (!s.isNaturallyWithdrawn || s.hasLaporan)) return false;
        if (filterStatus === 'SIAP_DIUJI' && (!s.isNaturallyWithdrawn || !s.hasLaporan)) return false;
        if (filterStatus === 'TP_NILAI_KURANG' && (!s.hasLaporan || (s.hasCustomTp && s.isGraded))) return false;
        if (filterStatus === 'SELESAI_PKL' && !(s.hasLaporan && s.hasUploadedCert && s.hasCustomTp && s.isGraded)) return false;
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

      const ts = new Date().toISOString().slice(0, 10);

      if (exportType === 'tp_xlsx') {
        const tpHeaders = [
          'No',
          'NIS',
          'Nama Siswa',
          'Kelas',
          'Jurusan',
          'Periode Prakerin',
          'Industri',
          'Guru Pembimbing',
          'Status TP',
          'TP 1',
          'Capaian TP 1',
          'TP 2',
          'Capaian TP 2',
          'TP 3',
          'Capaian TP 3',
          'TP 4',
          'Capaian TP 4',
          'TP 5',
          'Capaian TP 5',
          'TP 6',
          'Capaian TP 6',
        ];

        const sortedTpStudents = [...filteredForExport].sort((a: any, b: any) => {
          const clsCmp = (a.className || '').localeCompare(b.className || '', 'id', { numeric: true });
          if (clsCmp !== 0) return clsCmp;
          return (a.name || '').localeCompare(b.name || '', 'id');
        });

        const tpRows = sortedTpStudents.map((s: any, idx: number) => {
          const pl = s.placement;
          const tpList = pl?.tpList || DEFAULT_TPS;
          const tpPairs = [0, 1, 2, 3, 4, 5].flatMap((i) => {
            const tp = tpList[i];
            return [tp?.tujuan || '-', tp?.capaian || '-'];
          });
          return [
            idx + 1,
            s.nis || '-',
            s.name || '-',
            s.className || '-',
            s.department || '-',
            s.periodName || '-',
            pl?.industry?.name || 'Belum Ditempatkan',
            s.teacher?.name || 'Belum Diplot',
            s.hasCustomTp ? 'Sudah Diisi' : 'Default',
            ...tpPairs,
          ];
        });

        const xlsxBuffer = buildXlsxBuffer('TP Siswa PKL', tpHeaders, tpRows);
        const filename = `Ekspor_TP_Siswa_PKL_${ts}.xlsx`;

        return new Response(new Uint8Array(xlsxBuffer), {
          status: 200,
          headers: {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': `attachment; filename="${filename}"`,
            'Cache-Control': 'no-store',
          },
        });
      }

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
        'File Laporan/Presentasi',
        'Nilai Sertifikat Industri',
        'Nilai Ujian',
        'Kehadiran (%)',
        'Hadir (Hari)',
        'Sakit (Hari)',
        'Izin (Hari)',
        'Alpa (Hari)',
        'Catatan Penilaian',
        'Status TP',
        'TP 1',
        'TP 2',
        'TP 3',
        'TP 4',
        'TP 5',
        'TP 6',
      ];

      const rows = filteredForExport.map((s: any, idx: number) => {
        const pl = s.placement;
        const tpCells = [0, 1, 2, 3, 4, 5].map((i) => {
          const tp = pl?.tpList?.[i];
          if (!tp) return '-';
          return tp.capaian ? `${tp.tujuan} [${tp.capaian}]` : tp.tujuan;
        });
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
          s.hasLaporan ? 'Sudah Upload' : 'Belum Upload',
          pl?.nilaiAkhirIndustri !== null && pl?.nilaiAkhirIndustri !== undefined ? pl.nilaiAkhirIndustri : '-',
          pl?.nilaiUjian !== null && pl?.nilaiUjian !== undefined ? pl.nilaiUjian : '-',
          pl?.kehadiranPersen !== null && pl?.kehadiranPersen !== undefined ? pl.kehadiranPersen : '-',
          pl?.hadirHari ?? '-',
          pl?.sakitHari ?? '-',
          pl?.izinHari ?? '-',
          pl?.alpaHari ?? '-',
          pl?.catatanPenilaian || '-',
          s.hasCustomTp ? 'Sudah Diisi' : 'Belum Diisi',
          ...tpCells,
        ];
      });

      const xlsxBuffer = buildXlsxBuffer('Rekap Nilai Siswa PKL', headers, rows);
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

function parseOptionalScore(val: any, label: string): number | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    throw new Error(`${label} harus berupa angka antara 0 hingga 100.`);
  }
  return Math.round(num * 10) / 10;
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase();
    const userDepartment = (session?.user as any)?.department || '';

    if (!session || !['ADMIN', 'POKJA', 'TIM_POKJA', 'SUPER_ADMIN'].includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { studentId, nilaiAkhirIndustri, nilaiUjian, kehadiranPersen, catatanPenilaian, allowEarlyGrading } = body || {};

    if (!studentId) {
      return NextResponse.json({ error: 'studentId wajib diisi' }, { status: 400 });
    }

    const student = await db.student.findUnique({
      where: { id: String(studentId) },
      include: { placement: true },
    });

    if (!student) {
      return NextResponse.json({ error: 'Siswa tidak ditemukan' }, { status: 404 });
    }

    const isPokjaScoped =
      (userRole === 'POKJA' || userRole === 'TIM_POKJA') &&
      userDepartment &&
      userDepartment.toLowerCase() !== 'semua jurusan' &&
      userDepartment.toUpperCase() !== 'ALL';

    if (isPokjaScoped && !student.department?.toLowerCase().includes(userDepartment.toLowerCase())) {
      return NextResponse.json({ error: 'Siswa berada di luar cakupan jurusan Anda' }, { status: 403 });
    }

    if (!student.placement) {
      return NextResponse.json(
        { error: 'Siswa belum memiliki data penempatan PKL. Plot tempat PKL terlebih dahulu sebelum memberi nilai.' },
        { status: 400 }
      );
    }

    const parsedInd = parseOptionalScore(nilaiAkhirIndustri, 'Nilai Akhir Industri');
    const parsedUjian = parseOptionalScore(nilaiUjian, 'Nilai Ujian');
    const parsedHadir = parseOptionalScore(kehadiranPersen, 'Kehadiran (%)');

    const updateData: any = {};
    if (typeof allowEarlyGrading === 'boolean') {
      updateData.allowEarlyGrading = allowEarlyGrading;
    }
    if (parsedInd !== undefined) updateData.nilaiAkhirIndustri = parsedInd;
    if (parsedUjian !== undefined) updateData.nilaiUjian = parsedUjian;
    if (parsedHadir !== undefined) updateData.kehadiranPersen = parsedHadir;
    if (catatanPenilaian !== undefined) {
      updateData.catatanPenilaian = catatanPenilaian ? String(catatanPenilaian).trim() : null;
    }

    const updated = await db.internshipPlacement.update({
      where: { id: student.placement.id },
      data: updateData,
    });

    const msg =
      typeof allowEarlyGrading === 'boolean' &&
      parsedInd === undefined &&
      parsedUjian === undefined &&
      parsedHadir === undefined
        ? allowEarlyGrading
          ? 'Penilaian dini untuk guru pembimbing berhasil diaktifkan.'
          : 'Penilaian dini untuk guru pembimbing dinonaktifkan.'
        : 'Nilai khusus siswa berhasil disimpan oleh Pokja.';

    return NextResponse.json({
      success: true,
      message: msg,
      placement: updated,
    });
  } catch (error: any) {
    console.error('Error PATCH /api/pokja/nilai:', error);
    return NextResponse.json({ error: error.message || 'Gagal menyimpan nilai siswa' }, { status: 400 });
  }
}
