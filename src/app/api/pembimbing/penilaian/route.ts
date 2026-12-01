export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';

const TEACHER_ROLES = ['GURU', 'PEMBIMBING', 'TEACHER', 'GURUPMB'];
const ALLOWED_ROLES = [...TEACHER_ROLES, 'ADMIN', 'SUPER_ADMIN', 'POKJA', 'TIM_POKJA'];

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase().trim();
    const teacherId = (session?.user as any)?.id;

    if (!session || !ALLOWED_ROLES.includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized - Akses ditolak' }, { status: 401 });
    }

    const periodCtx = await loadPeriodContext();
    const isTeacherScoped = TEACHER_ROLES.includes(userRole);
    const rawStudents = await db.student.findMany({
      where: isTeacherScoped ? { teacherId } : {},
      select: {
        id: true,
        nis: true,
        name: true,
        className: true,
        department: true,
        placement: {
          select: {
            id: true,
            status: true,
            startDate: true,
            endDate: true,
            nilaiAkhirIndustri: true,
            nilaiIndustriDetail: true,
            nilaiAkhirFileUrl: true,
            laporanFileUrl: true,
            sertifikatType: true,
            sertifikatDepanUrl: true,
            sertifikatBelakangUrl: true,
            sertifikatPdfUrl: true,
            sertifikatUploadedAt: true,
            nilaiUjian: true,
            kehadiranPersen: true,
            hadirHari: true,
            sakitHari: true,
            izinHari: true,
            alpaHari: true,
            catatanPenilaian: true,
            nilaiUpdatedAt: true,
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
    });

    const students = rawStudents.map((s: any) => {
      const resolvedP = s.placement
        ? resolvePlacementPeriod(
            { ...s.placement, student: { className: s.className, department: s.department } },
            periodCtx
          )
        : null;
      return {
        ...s,
        periodId: resolvedP?.id || null,
        periodName: resolvedP?.name || null,
      };
    });

    return NextResponse.json({
      success: true,
      students,
      periods: (periodCtx.periods || []).map((p: any) => ({ id: p.id, name: p.name, isActive: Boolean(p.isActive) })),
    });
  } catch (error: any) {
    console.error('Error GET /api/pembimbing/penilaian:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat data penilaian' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase().trim();
    const teacherId = (session?.user as any)?.id;

    if (!session || !ALLOWED_ROLES.includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized - Akses ditolak' }, { status: 401 });
    }

    const body = await req.json();
    const {
      placementId,
      nilaiUjian,
      kehadiranPersen,
      hadirHari,
      sakitHari,
      izinHari,
      alpaHari,
      catatanPenilaian,
    } = body;

    if (!placementId) {
      return NextResponse.json({ error: 'ID penempatan siswa wajib disertakan.' }, { status: 400 });
    }

    const targetPlacement = await db.internshipPlacement.findUnique({
      where: { id: placementId },
      include: { student: true },
    });

    if (!targetPlacement) {
      return NextResponse.json({ error: 'Data penempatan siswa tidak ditemukan.' }, { status: 404 });
    }

    if (TEACHER_ROLES.includes(userRole) && targetPlacement.student?.teacherId !== teacherId) {
      return NextResponse.json({ error: 'Anda bukan pembimbing siswa ini.' }, { status: 403 });
    }

    const parsedUjian =
      nilaiUjian === '' || nilaiUjian === null || nilaiUjian === undefined
        ? null
        : Number(String(nilaiUjian).replace(',', '.'));
    if (parsedUjian !== null && (isNaN(parsedUjian) || parsedUjian < 0 || parsedUjian > 100)) {
      return NextResponse.json({ error: 'Nilai ujian harus antara 0 sampai 100.' }, { status: 400 });
    }

    const parsedKehadiran =
      kehadiranPersen === '' || kehadiranPersen === null || kehadiranPersen === undefined
        ? null
        : Number(String(kehadiranPersen).replace(',', '.'));
    if (parsedKehadiran !== null && (isNaN(parsedKehadiran) || parsedKehadiran < 0 || parsedKehadiran > 100)) {
      return NextResponse.json({ error: 'Persentase kehadiran harus antara 0 sampai 100%.' }, { status: 400 });
    }

    const toNullableInt = (v: any) => {
      if (v === '' || v === null || v === undefined) return null;
      const n = parseInt(String(v), 10);
      return isNaN(n) || n < 0 ? 0 : n;
    };

    const updated = await (db.internshipPlacement as any).update({
      where: { id: placementId },
      data: {
        nilaiUjian: parsedUjian,
        kehadiranPersen: parsedKehadiran,
        hadirHari: toNullableInt(hadirHari),
        sakitHari: toNullableInt(sakitHari),
        izinHari: toNullableInt(izinHari),
        alpaHari: toNullableInt(alpaHari),
        catatanPenilaian: catatanPenilaian ? String(catatanPenilaian).trim() : null,
        nilaiUpdatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: `Nilai ujian & kehadiran untuk ${targetPlacement.student?.name || 'siswa'} berhasil disimpan!`,
      data: updated,
    });
  } catch (error: any) {
    console.error('Error PUT /api/pembimbing/penilaian:', error);
    return NextResponse.json({ error: error.message || 'Gagal menyimpan nilai ujian & kehadiran' }, { status: 500 });
  }
}
