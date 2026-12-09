// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Memperbarui query Prisma pada API endpoint guru untuk mencakup seluruh role pengajar (GURU, PEMBIMBING, POKJA, ADMIN) agar tampil di modal alokasi jam kelas.
// ✨ Fitur Baru: Universal Teacher Inclusion for Assignment Modal Pipeline.
// ----------------------------------------------------------------------

export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase().trim();
    if (!session || !['ADMIN', 'POKJA', 'TIM_POKJA', 'SUPER_ADMIN'].includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized - Akses ditolak' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const withStats = searchParams.get('withStats') === 'true';

    // Ambil semua user dari database yang berpotensi menjadi pembimbing/guru/pokja
    const teachers = await db.user.findMany({
      where: {
        OR: [
          { role: { equals: 'GURU', mode: 'insensitive' } },
          { role: { equals: 'PEMBIMBING', mode: 'insensitive' } },
          { role: { equals: 'TEACHER', mode: 'insensitive' } },
          { role: { equals: 'POKJA', mode: 'insensitive' } },
          { role: { equals: 'ADMIN', mode: 'insensitive' } }
        ]
      },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        department: true,
        nip: true,
        rank: true,
        jobTitle: true,
        phone: true,
      },
      orderBy: {
        name: 'asc'
      }
    });

    if (!withStats) {
      return NextResponse.json({
        success: true,
        data: teachers
      });
    }

    const [activeStudents, periodCtx, coefficients] = await Promise.all([
      db.student.findMany({
        where: {
          studentStatus: 'AKTIF',
          teacherId: { not: null },
        },
        select: {
          id: true,
          teacherId: true,
          classId: true,
          className: true,
          department: true,
          classRoom: {
            select: {
              period: { select: { id: true, name: true, isActive: true } },
            },
          },
          placement: {
            select: {
              id: true,
              startDate: true,
              endDate: true,
              groupId: true,
              nilaiUjian: true,
              tpUpdatedAt: true,
            },
          },
        },
      }),
      loadPeriodContext(),
      db.internshipCoefficient.findMany({
        select: { periodId: true, coefficient: true },
      }),
    ]);

    const coefMap = new Map<string, number>();
    for (const c of coefficients) {
      coefMap.set(c.periodId, c.coefficient);
    }
    const defaultCoef = periodCtx.activePeriod?.id
      ? (coefMap.get(periodCtx.activePeriod.id) ?? 1.0)
      : 1.0;

    const teacherPeriodMap = new Map<
      string,
      Map<string, { totalStudents: number; gradedCount: number; tpCount: number }>
    >();

    for (const s of activeStudents) {
      if (!s.teacherId) continue;
      const resolvedP = s.placement
        ? resolvePlacementPeriod(
            {
              ...s.placement,
              student: { classId: s.classId, className: s.className, department: s.department },
            },
            periodCtx
          )
        : s.classRoom?.period || null;

      const periodId = resolvedP?.id || 'UNASSIGNED';
      let pMap = teacherPeriodMap.get(s.teacherId);
      if (!pMap) {
        pMap = new Map();
        teacherPeriodMap.set(s.teacherId, pMap);
      }

      const cur = pMap.get(periodId) || { totalStudents: 0, gradedCount: 0, tpCount: 0 };
      cur.totalStudents += 1;
      if (s.placement && s.placement.nilaiUjian !== null && s.placement.nilaiUjian !== undefined) {
        cur.gradedCount += 1;
      }
      if (s.placement && s.placement.tpUpdatedAt) {
        cur.tpCount += 1;
      }
      pMap.set(periodId, cur);
    }

    const enrichedTeachers = teachers.map((t) => {
      const pMap = teacherPeriodMap.get(t.id) || new Map();
      const byPeriod: Record<
        string,
        { totalStudents: number; gradedCount: number; tpCount: number; periodHours: number; coefficient: number }
      > = {};
      let totalStudents = 0;
      let gradedCount = 0;
      let tpCount = 0;

      for (const [pid, stat] of Array.from(pMap.entries())) {
        const coef = pid === 'UNASSIGNED' ? 0 : (coefMap.get(pid) ?? defaultCoef);
        const periodHours = Number((stat.totalStudents * coef).toFixed(2));
        byPeriod[pid] = {
          ...stat,
          coefficient: coef,
          periodHours,
        };
        totalStudents += stat.totalStudents;
        gradedCount += stat.gradedCount;
        tpCount += stat.tpCount;
      }

      const activePid = periodCtx.activePeriod?.id;
      const activePeriodHours = activePid && byPeriod[activePid] ? byPeriod[activePid].periodHours : 0;

      return {
        ...t,
        totalStudents,
        gradedCount,
        tpCount,
        activePeriodHours,
        byPeriod,
      };
    });

    const periods = (periodCtx.periods || []).map((p: any) => ({
      id: p.id,
      name: p.name,
      isActive: Boolean(p.isActive),
      coefficient: coefMap.get(p.id) ?? defaultCoef,
    }));

    return NextResponse.json({
      success: true,
      data: enrichedTeachers,
      periods,
      activePeriodId: periodCtx.activePeriod?.id || null,
    });

  } catch (error: any) {
    console.error('API Fetch Teachers Error:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat daftar guru pembimbing' }, { status: 500 });
  }
}