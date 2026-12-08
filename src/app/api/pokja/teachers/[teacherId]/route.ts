export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';
import { isPlacementWithdrawn } from '@/lib/pkl-status';

const ALLOWED_ROLES = ['ADMIN', 'SUPER_ADMIN', 'POKJA', 'TIM_POKJA'];
const TEACHER_ROLES = ['GURU', 'PEMBIMBING', 'TEACHER', 'GURUPMB'];

export async function GET(
  request: Request,
  { params }: { params: { teacherId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase().trim();
    const currentUserId = String((session?.user as any)?.id || '');
    const teacherId = String(params?.teacherId || '').trim();

    if (!session || !teacherId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isAllowed =
      ALLOWED_ROLES.includes(userRole) ||
      (TEACHER_ROLES.includes(userRole) && currentUserId === teacherId);

    if (!isAllowed) {
      return NextResponse.json({ error: 'Akses ditolak' }, { status: 403 });
    }

    const teacher = await db.user.findUnique({
      where: { id: teacherId },
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        department: true,
        phone: true,
        nip: true,
        rank: true,
        golongan: true,
        jobTitle: true,
        employeeType: true,
        createdAt: true,
      },
    });

    if (!teacher) {
      return NextResponse.json({ error: 'Profil guru tidak ditemukan' }, { status: 404 });
    }

    const [rawStudents, periodCtx, auditLogs, periodCoefficients] = await Promise.all([
      db.student.findMany({
        where: {
          teacherId: teacher.id,
          studentStatus: 'AKTIF',
        },
        select: {
          id: true,
          nis: true,
          name: true,
          classId: true,
          className: true,
          department: true,
          classRoom: {
            select: {
              academicYear: { select: { year: true } },
              period: { select: { id: true, name: true, isActive: true } },
            },
          },
          placement: {
            select: {
              id: true,
              status: true,
              periodId: true,
              groupId: true,
              startDate: true,
              endDate: true,
              suratPenarikanUrl: true,
              nomorPenarikan: true,
              allowEarlyGrading: true,
              nilaiAkhirIndustri: true,
              nilaiUjian: true,
              tpUpdatedAt: true,
              industry: {
                select: { id: true, name: true },
              },
            },
          },
        },
        orderBy: [{ className: 'asc' }, { name: 'asc' }],
      }),
      loadPeriodContext(),
      db.auditLog.findMany({
        where: {
          OR: [{ userId: teacher.id }, { username: teacher.username }],
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          action: true,
          module: true,
          details: true,
          ipAddress: true,
          createdAt: true,
        },
      }),
      db.internshipCoefficient.findMany({
        select: {
          periodId: true,
          coefficient: true,
        },
      }),
    ]);

    const coefMap = new Map<string, number>();
    for (const c of periodCoefficients) {
      coefMap.set(c.periodId, c.coefficient);
    }
    const defaultCoefficient = periodCtx.activePeriod?.id
      ? (coefMap.get(periodCtx.activePeriod.id) ?? 1.0)
      : 1.0;

    const periodMap = new Map<
      string,
      {
        periodId: string;
        periodName: string;
        isActive: boolean;
        totalStudents: number;
        gradedCount: number;
        tpCount: number;
        withdrawnCount: number;
      }
    >();

    const students = rawStudents.map((s: any) => {
      const resolvedP = s.placement
        ? resolvePlacementPeriod(
            { ...s.placement, student: { classId: s.classId, className: s.className, department: s.department } },
            periodCtx
          )
        : s.classRoom?.period || null;

      const periodId = resolvedP?.id || 'UNASSIGNED';
      const periodName = resolvedP?.name || 'Belum Masuk Periode';
      const isActivePeriod = Boolean(resolvedP?.isActive);

      const pl = s.placement;
      const isGraded = Boolean(pl && pl.nilaiUjian !== null && pl.nilaiUjian !== undefined);
      const hasCustomTp = Boolean(pl && pl.tpUpdatedAt);
      const isWithdrawn = isPlacementWithdrawn(pl);

      const pStat = periodMap.get(periodId) || {
        periodId,
        periodName,
        isActive: isActivePeriod,
        totalStudents: 0,
        gradedCount: 0,
        tpCount: 0,
        withdrawnCount: 0,
      };
      pStat.totalStudents += 1;
      if (isGraded) pStat.gradedCount += 1;
      if (hasCustomTp) pStat.tpCount += 1;
      if (isWithdrawn) pStat.withdrawnCount += 1;
      periodMap.set(periodId, pStat);

      return {
        id: s.id,
        nis: s.nis,
        name: s.name,
        className: s.className,
        department: s.department,
        periodId,
        periodName,
        industryId: pl?.industry?.id || null,
        industryName: pl?.industry?.name || null,
        status: pl?.status || 'BELUM_MENDAFTAR',
        isWithdrawn,
        isGraded,
        hasCustomTp,
        nilaiUjian: pl?.nilaiUjian ?? null,
        nilaiAkhirIndustri: pl?.nilaiAkhirIndustri ?? null,
      };
    });

    const periodBreakdown = Array.from(periodMap.values())
      .map(p => {
        const coefficient =
          p.periodId === 'UNASSIGNED'
            ? 0
            : (coefMap.get(p.periodId) ?? defaultCoefficient);
        return {
          ...p,
          coefficient,
          periodHours: Number((p.totalStudents * coefficient).toFixed(2)),
        };
      })
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        return a.periodName.localeCompare(b.periodName, 'id');
      });

    return NextResponse.json({
      success: true,
      data: {
        teacher,
        periodBreakdown,
        students,
        auditLogs,
      },
    });
  } catch (error: any) {
    console.error('Error GET /api/pokja/teachers/[teacherId]:', error);
    return NextResponse.json(
      { error: error.message || 'Gagal memuat profil guru pembimbing' },
      { status: 500 }
    );
  }
}
