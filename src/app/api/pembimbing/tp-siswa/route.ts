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
      tujuan: found && typeof found.tujuan === 'string' && found.tujuan.trim() !== ''
        ? found.tujuan
        : def.tujuan,
      capaian: found?.capaian ? String(found.capaian).trim() : '',
    };
  });
}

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
    const students = await db.student.findMany({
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
            industryId: true,
            tujuanPembelajaran: true,
            tpUpdatedAt: true,
            sertifikatDepanUrl: true,
            sertifikatBelakangUrl: true,
            sertifikatPdfUrl: true,
            nilaiAkhirIndustri: true,
            nilaiIndustriDetail: true,
            nilaiAkhirFileUrl: true,
            industry: {
              select: {
                id: true,
                name: true,
                sector: true,
                address: true,
                jobDescription: true,
              },
            },
          },
        },
      },
      orderBy: [{ className: 'asc' }, { name: 'asc' }],
    });

    const formatted = students.map((s: any) => {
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
        placement: s.placement
          ? {
              ...s.placement,
              hasCustomTp: Boolean(s.placement.tpUpdatedAt),
              tpList: normalizeTpList(s.placement.tujuanPembelajaran),
            }
          : null,
      };
    });

    return NextResponse.json({
      success: true,
      students: formatted,
      periods: (periodCtx.periods || []).map((p: any) => ({ id: p.id, name: p.name, isActive: Boolean(p.isActive) })),
    });
  } catch (error: any) {
    console.error('Error GET /api/pembimbing/tp-siswa:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat data TP Siswa' }, { status: 500 });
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
    const { placementId, tpList, applyToSameIndustry } = body;

    if (!placementId) {
      return NextResponse.json({ error: 'ID penempatan siswa wajib disertakan.' }, { status: 400 });
    }

    const cleanTpList = normalizeTpList(tpList);

    const targetPlacement = await db.internshipPlacement.findUnique({
      where: { id: placementId },
      include: { student: true },
    });

    if (!targetPlacement) {
      return NextResponse.json({ error: 'Data penempatan siswa tidak ditemukan.' }, { status: 404 });
    }

    const isTeacherScoped = TEACHER_ROLES.includes(userRole);
    if (isTeacherScoped && targetPlacement.student?.teacherId !== teacherId) {
      return NextResponse.json({ error: 'Anda bukan pembimbing siswa ini.' }, { status: 403 });
    }

    if (!isPlacementWithdrawn(targetPlacement)) {
      return NextResponse.json(
        { error: 'TP siswa hanya aktif setelah siswa ditarik (Surat Penarikan diterbitkan).' },
        { status: 403 }
      );
    }

    const serialized = JSON.stringify(cleanTpList);
    const now = new Date();

    if (applyToSameIndustry) {
      const siblingPlacements = await db.internshipPlacement.findMany({
        where: {
          industryId: targetPlacement.industryId,
          ...(isTeacherScoped ? { student: { teacherId } } : {}),
        },
        select: { id: true, status: true, suratPenarikanUrl: true, nomorPenarikan: true, allowEarlyGrading: true },
      });

      const targetIds = siblingPlacements.filter((p) => isPlacementWithdrawn(p)).map((p) => p.id);
      await (db.internshipPlacement as any).updateMany({
        where: { id: { in: targetIds } },
        data: {
          tujuanPembelajaran: serialized,
          tpUpdatedAt: now,
        },
      });

      return NextResponse.json({
        success: true,
        message: `TP 1–6 berhasil disimpan untuk ${targetIds.length} siswa bimbingan di industri yang sama!`,
        updatedCount: targetIds.length,
        tpList: cleanTpList,
      });
    }

    await (db.internshipPlacement as any).update({
      where: { id: placementId },
      data: {
        tujuanPembelajaran: serialized,
        tpUpdatedAt: now,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Tujuan Pembelajaran (TP 1–6) siswa berhasil disimpan!',
      updatedCount: 1,
      tpList: cleanTpList,
    });
  } catch (error: any) {
    console.error('Error PUT /api/pembimbing/tp-siswa:', error);
    return NextResponse.json({ error: error.message || 'Gagal menyimpan TP Siswa' }, { status: 500 });
  }
}
