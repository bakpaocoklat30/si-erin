export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';
import { buildXlsxBuffer } from '@/lib/xlsx-builder';

const ALLOWED_ROLES = ['ADMIN', 'SUPER_ADMIN', 'POKJA', 'TIM_POKJA'];

function sanitizeFilename(text: string) {
  return (text || 'export').replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_');
}

function formatDateYmd(val: Date | string | null | undefined): string {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

function parseHariKerja(raw: string | null | undefined): string {
  if (!raw) return '';
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((d) => String(d).trim()).filter(Boolean).join(', ');
    }
  } catch {
    // fallback plain text
  }
  return String(raw).trim();
}

const ALL_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

function parseJadwalKerja(
  rawDetail: string | null | undefined,
  rawHariAktif: string | null | undefined,
  fallbackType: string
): string {
  let obj: Record<string, string> = {};
  if (rawDetail) {
    try {
      const parsed = JSON.parse(rawDetail);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed;
      }
    } catch {
      // ignore
    }
  }

  let activeDays: string[] = [];
  if (rawHariAktif) {
    try {
      const parsed = JSON.parse(rawHariAktif);
      if (Array.isArray(parsed)) {
        activeDays = parsed.map((d) => String(d).trim());
      }
    } catch {
      activeDays = String(rawHariAktif).split(',').map((s) => s.trim()).filter(Boolean);
    }
  }

  if (Object.keys(obj).length > 0 || activeDays.length > 0) {
    const activeSet = new Set(activeDays);
    const defaultMode = fallbackType?.toLowerCase() === 'remote' ? 'WFH' : 'On Site';
    return ALL_DAYS.map((day) => {
      if (obj[day]) return `${day}: ${obj[day]}`;
      if (activeSet.has(day)) return `${day}: ${defaultMode}`;
      return `${day}: Libur`;
    }).join(', ');
  }

  return fallbackType || 'On Site';
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase().trim();
    const userDepartment = (session?.user as any)?.department;

    if (!session || !userRole || !ALLOWED_ROLES.includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized - Akses ditolak' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const periodId = searchParams.get('periodId');
    const requestedDept = searchParams.get('department');

    if (!periodId) {
      return NextResponse.json({ error: 'Parameter periodId wajib disertakan' }, { status: 400 });
    }

    const period = await (db as any).internshipPeriod.findUnique({
      where: { id: periodId },
      select: {
        id: true,
        name: true,
        department: true,
        startDate: true,
        endDate: true,
      },
    });

    if (!period) {
      return NextResponse.json({ error: 'Periode tidak ditemukan' }, { status: 404 });
    }

    const isPokjaScoped =
      (userRole === 'POKJA' || userRole === 'TIM_POKJA') &&
      userDepartment &&
      userDepartment.toLowerCase() !== 'semua jurusan' &&
      userDepartment.toUpperCase() !== 'ALL';

    let targetDept = requestedDept ? requestedDept.trim() : '';
    if (isPokjaScoped) {
      targetDept = userDepartment;
    }

    const periodCtx = await loadPeriodContext();

    const placements = await db.internshipPlacement.findMany({
      where: {
        status: {
          notIn: ['DITOLAK', 'DITOLAK_POKJA', 'DITOLAK_INDUSTRI', 'BATAL', 'DIBATALKAN', 'REJECTED'],
        },
      },
      select: {
        id: true,
        status: true,
        groupId: true,
        industryId: true,
        startDate: true,
        endDate: true,
        pembimbingIndustriName: true,
        pembimbingIndustriPhone: true,
        pembimbingIndustriEmail: true,
        pklType: true,
        jadwalHariAktif: true,
        jadwalDetail: true,
        wfhLatitude: true,
        wfhLongitude: true,
        waktuMasukPkl: true,
        waktuPulangPkl: true,
        student: {
          select: {
            id: true,
            nis: true,
            nisn: true,
            name: true,
            className: true,
            department: true,
            teacher: {
              select: { name: true },
            },
          },
        },
        industry: {
          select: {
            id: true,
            name: true,
            workType: true,
            phone: true,
            email: true,
            contactPerson: true,
            contactPersonPhone: true,
            contactPersonEmail: true,
          },
        },
      },
      orderBy: [{ student: { className: 'asc' } }, { student: { name: 'asc' } }],
    });

    const headers = [
      'NIS',
      'NISN Siswa',
      'Nama Perusahaan',
      'Nama Pembimbing',
      'Tanggal Mulai',
      'Tanggal Selesai',
      'Nama Pembimbing Lapangan',
      'Telepon Pembimbing Lapangan',
      'Email Pembimbing Lapangan',
      'Tipe PKL',
      'Jadwal Kerja',
      'Jam Masuk',
      'Jam Pulang',
      'Wajib GPS',
      'Hari Kerja',
      'Koordinat Rumah',
    ];

    const dataRows: Array<Array<string | number>> = [];

    for (const pl of placements) {
      if (!pl.student || !pl.industry) continue;

      const resolvedP = resolvePlacementPeriod(pl, periodCtx);
      if (!resolvedP || resolvedP.id !== period.id) continue;

      const studentDept = pl.student.department?.trim() || 'Umum';
      if (isPokjaScoped) {
        const uDeptLower = userDepartment.toLowerCase();
        const sDeptLower = studentDept.toLowerCase();
        if (!sDeptLower.includes(uDeptLower) && !uDeptLower.includes(sDeptLower)) continue;
      } else if (targetDept && targetDept.toUpperCase() !== 'ALL') {
        const tLower = targetDept.toLowerCase();
        const sLower = studentDept.toLowerCase();
        if (!sLower.includes(tLower) && !tLower.includes(sLower)) continue;
      }

      const tipePkl = pl.pklType?.trim() || pl.industry.workType?.trim() || 'On Site';
      const jadwalKerja = parseJadwalKerja(pl.jadwalDetail, pl.jadwalHariAktif, tipePkl);
      const hariKerja = parseHariKerja(pl.jadwalHariAktif);
      const wajibGps = tipePkl.toLowerCase() === 'remote' ? 'Tidak' : 'Ya';
      const koordinatRumah =
        typeof pl.wfhLatitude === 'number' && typeof pl.wfhLongitude === 'number'
          ? `${pl.wfhLatitude}, ${pl.wfhLongitude}`
          : '';

      const pembimbingLapangan = pl.pembimbingIndustriName?.trim() || pl.industry.contactPerson?.trim() || '';
      const telpLapangan =
        pl.pembimbingIndustriPhone?.trim() ||
        pl.industry.contactPersonPhone?.trim() ||
        pl.industry.phone?.trim() ||
        '';
      const emailLapangan =
        pl.pembimbingIndustriEmail?.trim() ||
        pl.industry.contactPersonEmail?.trim() ||
        pl.industry.email?.trim() ||
        '';

      dataRows.push([
        pl.student.nis || '',
        pl.student.nisn || '',
        pl.industry.name || '',
        pl.student.teacher?.name || '',
        formatDateYmd(pl.startDate || period.startDate),
        formatDateYmd(pl.endDate || period.endDate),
        pembimbingLapangan,
        telpLapangan,
        emailLapangan,
        tipePkl,
        jadwalKerja,
        pl.waktuMasukPkl?.trim() || '',
        pl.waktuPulangPkl?.trim() || '',
        wajibGps,
        hariKerja,
        koordinatRumah,
      ]);
    }

    const xlsxBuffer = buildXlsxBuffer(`Assignment_${period.name || 'PKL'}`, headers, dataRows);

    const periodSlug = sanitizeFilename(period.name);
    const deptSlug = targetDept ? sanitizeFilename(targetDept) : 'Semua_Jurusan';
    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `Assignment_PKL_${periodSlug}_${deptSlug}_${timestamp}.xlsx`;

    return new Response(new Uint8Array(xlsxBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: any) {
    console.error('Fatal error in export-assignments:', error);
    return NextResponse.json(
      { error: error.message || 'Gagal mengekspor data assignment PKL' },
      { status: 500 }
    );
  }
}
