export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase();
    const userDepartment = (session?.user as any)?.department || '';

    if (!session || !['ADMIN', 'POKJA', 'TIM_POKJA', 'SUPER_ADMIN'].includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = context.params instanceof Promise ? await context.params : context.params;
    const studentId = resolvedParams?.id;
    if (!studentId) {
      return NextResponse.json({ error: 'ID siswa tidak valid' }, { status: 400 });
    }

    const [student, periodCtx] = await Promise.all([
      db.student.findUnique({
        where: { id: studentId },
        include: {
          teacher: {
            select: {
              id: true,
              name: true,
              username: true,
              nip: true,
              phone: true,
            },
          },
          placement: {
            include: {
              industry: true,
              activityPhotos: {
                orderBy: { createdAt: 'desc' },
              },
            },
          },
          EventParticipant: {
            include: {
              event: true,
            },
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      loadPeriodContext(),
    ]);

    if (!student) {
      return NextResponse.json({ error: 'Data siswa tidak ditemukan' }, { status: 404 });
    }

    if (
      (userRole === 'POKJA' || userRole === 'TIM_POKJA') &&
      userDepartment &&
      userDepartment.toLowerCase() !== 'semua jurusan' &&
      userDepartment.toLowerCase() !== 'all'
    ) {
      const stuDept = (student.department || '').toLowerCase();
      if (!stuDept.includes(userDepartment.toLowerCase())) {
        return NextResponse.json({ error: 'Akses ditolak untuk jurusan ini' }, { status: 403 });
      }
    }

    const resolvedPeriod = resolvePlacementPeriod(
      {
        groupId: student.placement?.groupId,
        startDate: student.placement?.startDate,
        endDate: student.placement?.endDate,
        student: { className: student.className, department: student.department },
      },
      periodCtx
    );

    let academicYearName: string | null = null;
    if (resolvedPeriod?.academicYearId) {
      const ay = await db.academicYear.findUnique({
        where: { id: resolvedPeriod.academicYearId },
        select: { year: true },
      });
      academicYearName = ay?.year || null;
    }

    return NextResponse.json({
      success: true,
      data: {
        ...student,
        period: resolvedPeriod
          ? {
              id: resolvedPeriod.id,
              name: resolvedPeriod.name,
              startDate: resolvedPeriod.startDate,
              endDate: resolvedPeriod.endDate,
              department: resolvedPeriod.department,
              isActive: Boolean(resolvedPeriod.isActive),
              academicYear: academicYearName,
            }
          : null,
      },
    });
  } catch (error: any) {
    console.error('Error GET /api/pokja/students/[id]:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat detail siswa' }, { status: 500 });
  }
}
