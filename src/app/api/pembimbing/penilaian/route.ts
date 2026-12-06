export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';
import { isPlacementWithdrawn } from '@/lib/pkl-status';

const TEACHER_ROLES = ['GURU', 'PEMBIMBING', 'TEACHER', 'GURUPMB', 'POKJA', 'TIM_POKJA'];
const ALLOWED_ROLES = [...TEACHER_ROLES, 'ADMIN', 'SUPER_ADMIN'];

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
      where: isTeacherScoped ? { teacherId, studentStatus: 'AKTIF' } : { studentStatus: 'AKTIF' },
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
            suratPenarikanUrl: true,
            nomorPenarikan: true,
            allowEarlyGrading: true,
            startDate: true,
            endDate: true,
            nilaiAkhirIndustri: true,
            nilaiIndustriDetail: true,
            nilaiAkhirFileUrl: true,
            laporanFileUrl: true,
            laporanLinkUrl: true,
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
        isWithdrawn: isPlacementWithdrawn(s.placement),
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

    const toNullableInt = (v: any) => {
      if (v === '' || v === null || v === undefined) return null;
      const n = parseInt(String(v), 10);
      return isNaN(n) || n < 0 ? 0 : n;
    };

    const parseAndValidateItem = (item: any) => {
      const parsedUjian =
        item.nilaiUjian === '' || item.nilaiUjian === null || item.nilaiUjian === undefined
          ? null
          : Number(String(item.nilaiUjian).replace(',', '.'));
      if (parsedUjian !== null && (isNaN(parsedUjian) || parsedUjian < 0 || parsedUjian > 100)) {
        throw new Error('Nilai ujian harus antara 0 sampai 100.');
      }

      const parsedKehadiran =
        item.kehadiranPersen === '' || item.kehadiranPersen === null || item.kehadiranPersen === undefined
          ? null
          : Number(String(item.kehadiranPersen).replace(',', '.'));
      if (parsedKehadiran !== null && (isNaN(parsedKehadiran) || parsedKehadiran < 0 || parsedKehadiran > 100)) {
        throw new Error('Persentase kehadiran harus antara 0 sampai 100%.');
      }

      return {
        nilaiUjian: parsedUjian,
        kehadiranPersen: parsedKehadiran,
        hadirHari: toNullableInt(item.hadirHari),
        sakitHari: toNullableInt(item.sakitHari),
        izinHari: toNullableInt(item.izinHari),
        alpaHari: toNullableInt(item.alpaHari),
        catatanPenilaian: item.catatanPenilaian ? String(item.catatanPenilaian).trim() : null,
      };
    };

    // Bulk mode: { items: [{ placementId, ... }] }
    if (Array.isArray(body.items)) {
      if (body.items.length === 0) {
        return NextResponse.json({ error: 'Pilih minimal 1 siswa untuk disimpan.' }, { status: 400 });
      }

      const placementIds = body.items.map((x: any) => String(x.placementId || '')).filter(Boolean);
      const existingPlacements = await db.internshipPlacement.findMany({
        where: { id: { in: placementIds } },
        include: { student: true },
      });
      const plMap = new Map(existingPlacements.map((p) => [p.id, p]));

      const now = new Date();
      const updates: any[] = [];

      for (const item of body.items) {
        const pid = String(item.placementId || '');
        const target = plMap.get(pid);
        if (!target) continue;
        if (TEACHER_ROLES.includes(userRole) && target.student?.teacherId !== teacherId) {
          return NextResponse.json(
            { error: `Anda bukan pembimbing untuk siswa ${target.student?.name || pid}.` },
            { status: 403 }
          );
        }
        if (!isPlacementWithdrawn(target)) {
          return NextResponse.json(
            { error: `Siswa ${target.student?.name || pid} belum ditarik. Nilai hanya dapat diisi setelah Surat Penarikan diterbitkan.` },
            { status: 403 }
          );
        }
        let validated;
        try {
          validated = parseAndValidateItem(item);
        } catch (err: any) {
          return NextResponse.json({ error: err.message }, { status: 400 });
        }
        updates.push(
          (db.internshipPlacement as any).update({
            where: { id: pid },
            data: { ...validated, nilaiUpdatedAt: now },
          })
        );
      }

      const updatedResults = await Promise.all(updates);
      return NextResponse.json({
        success: true,
        message: `Berhasil menyimpan/memperbarui nilai untuk ${updatedResults.length} siswa!`,
        data: updatedResults,
      });
    }

    // Single mode
    const { placementId } = body;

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

    if (!isPlacementWithdrawn(targetPlacement)) {
      return NextResponse.json(
        { error: 'Penilaian ujian hanya aktif setelah siswa ditarik (Surat Penarikan diterbitkan).' },
        { status: 403 }
      );
    }

    let validated;
    try {
      validated = parseAndValidateItem(body);
    } catch (err: any) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }

    const updated = await (db.internshipPlacement as any).update({
      where: { id: placementId },
      data: {
        ...validated,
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
