export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';

const TEACHER_ROLES = ['GURU', 'PEMBIMBING', 'TEACHER', 'GURUPMB'];
const ALLOWED_ROLES = [...TEACHER_ROLES, 'ADMIN', 'SUPER_ADMIN', 'POKJA', 'TIM_POKJA'];

function parseTpList(raw: any): Array<{ id: string; tujuan: string; capaian?: string }> {
  if (Array.isArray(raw)) {
    return raw
      .map((item, idx) => ({
        id: String(item?.id || `tp-${idx + 1}`),
        tujuan: String(item?.tujuan || item?.deskripsi || '').trim(),
        capaian: item?.capaian ? String(item.capaian).trim() : '',
      }))
      .filter((item) => item.tujuan !== '');
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parseTpList(parsed);
    } catch {
      return [{ id: 'tp-1', tujuan: raw.trim(), capaian: '' }];
    }
  }
  return [];
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase().trim();
    const teacherId = (session?.user as any)?.id;

    if (!session || !ALLOWED_ROLES.includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized - Akses ditolak' }, { status: 401 });
    }

    const isTeacherScoped = TEACHER_ROLES.includes(userRole);
    const students = await db.student.findMany({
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
            industryId: true,
            tujuanPembelajaran: true,
            tpUpdatedAt: true,
            industry: {
              select: {
                id: true,
                name: true,
                sector: true,
                address: true,
              },
            },
          },
        },
      },
      orderBy: [{ className: 'asc' }, { name: 'asc' }],
    });

    const formatted = students.map((s: any) => ({
      ...s,
      placement: s.placement
        ? {
            ...s.placement,
            tpList: parseTpList(s.placement.tujuanPembelajaran),
          }
        : null,
    }));

    return NextResponse.json({ success: true, students: formatted });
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

    const cleanTpList = parseTpList(tpList);
    if (cleanTpList.length === 0) {
      return NextResponse.json({ error: 'Isi minimal 1 Tujuan Pembelajaran (TP).' }, { status: 400 });
    }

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

    const serialized = JSON.stringify(cleanTpList);
    const now = new Date();

    if (applyToSameIndustry) {
      const siblingPlacements = await db.internshipPlacement.findMany({
        where: {
          industryId: targetPlacement.industryId,
          ...(isTeacherScoped ? { student: { teacherId } } : {}),
        },
        select: { id: true },
      });

      const targetIds = siblingPlacements.map((p) => p.id);
      await (db.internshipPlacement as any).updateMany({
        where: { id: { in: targetIds } },
        data: {
          tujuanPembelajaran: serialized,
          tpUpdatedAt: now,
        },
      });

      return NextResponse.json({
        success: true,
        message: `TP Siswa berhasil disimpan untuk ${targetIds.length} siswa bimbingan di industri yang sama!`,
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
      message: 'Tujuan Pembelajaran (TP) siswa berhasil disimpan!',
      updatedCount: 1,
      tpList: cleanTpList,
    });
  } catch (error: any) {
    console.error('Error PUT /api/pembimbing/tp-siswa:', error);
    return NextResponse.json({ error: error.message || 'Gagal menyimpan TP Siswa' }, { status: 500 });
  }
}
