export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';

const ALLOWED_ROLES = ['PEMBIMBING', 'GURU', 'POKJA', 'TIM_POKJA', 'ADMIN', 'SUPER_ADMIN'];

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase().trim();
    const currentUserId = (session?.user as any)?.id;

    if (!session || !ALLOWED_ROLES.includes(userRole)) {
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
            include: { event: true },
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      loadPeriodContext(),
    ]);

    if (!student) {
      return NextResponse.json({ error: 'Data siswa tidak ditemukan' }, { status: 404 });
    }

    // Pastikan pembimbing / pokja hanya mengakses siswa bimbingannya sendiri (kecuali Admin)
    if (['PEMBIMBING', 'GURU', 'POKJA', 'TIM_POKJA'].includes(userRole) && student.teacherId !== currentUserId) {
      return NextResponse.json({ error: 'Siswa ini bukan siswa bimbingan Anda' }, { status: 403 });
    }

    const resolvedPeriod = resolvePlacementPeriod(
      {
        groupId: student.placement?.groupId,
        periodId: student.placement?.periodId,
        startDate: student.placement?.startDate,
        endDate: student.placement?.endDate,
        student: { classId: student.classId, className: student.className, department: student.department },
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

    let monitoringPhotos: Array<{ url: string; caption: string | null; monitoringDate: any; teacherName: string | null }> = [];
    if (student.placement?.industryId) {
      const assignments = await db.monitoringAssignment.findMany({
        where: { industryId: student.placement.industryId },
        include: { teacher: { select: { name: true } } },
        orderBy: { monitoringDate: 'desc' },
      });
      for (const m of assignments) {
        let rawPhotos: any[] = [];
        if (Array.isArray(m.activityPhotos)) rawPhotos = m.activityPhotos;
        else if (typeof m.activityPhotos === 'string') {
          try { rawPhotos = JSON.parse(m.activityPhotos); } catch {}
        }
        for (const p of rawPhotos) {
          const url = typeof p === 'string' ? p : p?.url;
          if (url) {
            monitoringPhotos.push({
              url: String(url),
              caption: typeof p === 'object' ? p?.caption || null : null,
              monitoringDate: m.monitoringDate,
              teacherName: m.teacher?.name || null,
            });
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        ...student,
        monitoringPhotos,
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
    console.error('Error GET /api/pembimbing/students/[id]:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat detail siswa' }, { status: 500 });
  }
}
