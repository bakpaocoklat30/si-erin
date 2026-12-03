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

    if (!session || !['ADMIN', 'POKJA', 'TIM_POKJA', 'SUPER_ADMIN'].includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = context.params instanceof Promise ? await context.params : context.params;
    const industryId = resolvedParams?.id;
    if (!industryId) {
      return NextResponse.json({ error: 'ID industri tidak valid' }, { status: 400 });
    }

    const [industry, periodCtx, academicYears, allMonitorings] = await Promise.all([
      db.industry.findUnique({
        where: { id: industryId },
        include: {
          placements: {
            include: {
              student: {
                select: {
                  id: true,
                  nis: true,
                  nisn: true,
                  name: true,
                  className: true,
                  department: true,
                  phone: true,
                  teacher: {
                    select: {
                      id: true,
                      name: true,
                      phone: true,
                    },
                  },
                },
              },
            },
            orderBy: { appliedAt: 'desc' },
          },
        },
      }),
      loadPeriodContext(),
      db.academicYear.findMany(),
      db.monitoringAssignment.findMany({
        include: {
          teacher: {
            select: {
              id: true,
              name: true,
              nip: true,
              rank: true,
              golongan: true,
              jobTitle: true,
              phone: true,
            },
          },
          period: {
            select: {
              id: true,
              name: true,
              startDate: true,
              endDate: true,
            },
          },
        },
        orderBy: { monitoringDate: 'desc' },
      }),
    ]);

    if (!industry) {
      return NextResponse.json({ error: 'Data industri tidak ditemukan' }, { status: 404 });
    }

    const yearMap = new Map(academicYears.map((y) => [y.id, y.year]));

    const groupMap = new Map<
      string,
      {
        periodId: string;
        periodName: string;
        academicYear: string | null;
        startDate: any;
        endDate: any;
        isActive: boolean;
        students: any[];
      }
    >();

    for (const pl of industry.placements) {
      const stu = pl.student;
      if (!stu) continue;

      const resolvedPeriod = resolvePlacementPeriod(
        {
          groupId: pl.groupId,
          periodId: pl.periodId,
          startDate: pl.startDate,
          endDate: pl.endDate,
          student: { className: stu.className, department: stu.department },
        },
        periodCtx
      );

      const pid = resolvedPeriod?.id || 'UNASSIGNED';
      if (!groupMap.has(pid)) {
        groupMap.set(pid, {
          periodId: pid,
          periodName: resolvedPeriod?.name || 'Periode Belum Ditentukan',
          academicYear: resolvedPeriod?.academicYearId
            ? yearMap.get(resolvedPeriod.academicYearId) || null
            : null,
          startDate: resolvedPeriod?.startDate || null,
          endDate: resolvedPeriod?.endDate || null,
          isActive: Boolean(resolvedPeriod?.isActive),
          students: [],
        });
      }

      groupMap.get(pid)!.students.push({
        placementId: pl.id,
        studentId: stu.id,
        nis: stu.nis,
        nisn: stu.nisn,
        name: stu.name,
        className: stu.className,
        department: stu.department,
        phone: stu.phone,
        status: pl.status,
        pklType: pl.pklType || 'On Site',
        startDate: pl.startDate,
        endDate: pl.endDate,
        teacherName: stu.teacher?.name || null,
        nilaiAkhirIndustri: pl.nilaiAkhirIndustri,
        nilaiUjian: pl.nilaiUjian,
      });
    }

    const periodGroups = Array.from(groupMap.values()).sort((a, b) => {
      if (a.periodId === 'UNASSIGNED') return 1;
      if (b.periodId === 'UNASSIGNED') return -1;
      const aTime = a.startDate ? new Date(a.startDate).getTime() : 0;
      const bTime = b.startDate ? new Date(b.startDate).getTime() : 0;
      return bTime - aTime;
    });

    periodGroups.forEach((g) => {
      g.students.sort((a, b) => {
        const clsCmp = (a.className || '').localeCompare(b.className || '', 'id', { numeric: true });
        if (clsCmp !== 0) return clsCmp;
        return (a.name || '').localeCompare(b.name || '', 'id');
      });
    });

    const { placements: _omit, ...industryData } = industry;

    const parseJsonArray = (val: any): any[] => {
      if (Array.isArray(val)) return val;
      if (typeof val === 'string') {
        try {
          const parsed = JSON.parse(val);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      return [];
    };

    const sppdAssignments = allMonitorings
      .filter((m) => {
        if (m.industryId === industryId) return true;
        const targets = parseJsonArray(m.targetIndustries);
        return targets.some((t: any) => t?.id === industryId);
      })
      .map((m) => {
        const companions = parseJsonArray(m.companionTeachers).map((c: any) => ({
          name: c?.name || '-',
          nip: c?.nip || null,
          rank: c?.rank || null,
          role: c?.role || null,
        }));

        const photos = parseJsonArray(m.activityPhotos)
          .map((p: any) => {
            if (typeof p === 'string') return { url: p, caption: null };
            if (p && typeof p === 'object' && p.url) return { url: String(p.url), caption: p.caption || null };
            return null;
          })
          .filter(Boolean);

        return {
          id: m.id,
          monitoringDate: m.monitoringDate,
          returnDate: m.returnDate,
          status: m.status,
          letterNumber: m.letterNumber,
          sppdNumber: m.sppdNumber,
          purpose: m.purpose,
          transportType: m.transportType,
          departurePlace: m.departurePlace,
          destinationPlace: m.destinationPlace,
          department: m.department,
          notes: m.notes,
          period: m.period,
          teacher: m.teacher,
          companionTeachers: companions,
          attachments: {
            suratTugasUrl: m.suratTugasUrl || null,
            sppdUrl: m.sppdUrl || null,
            laporanUrl: m.laporanUrl || null,
            activityPhotos: photos,
          },
        };
      });

    return NextResponse.json({
      success: true,
      data: {
        industry: industryData,
        totalStudents: industry.placements.length,
        periodGroups,
        sppdAssignments,
      },
    });
  } catch (error: any) {
    console.error('Error GET /api/pokja/industries/[id]:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat detail industri' }, { status: 500 });
  }
}
