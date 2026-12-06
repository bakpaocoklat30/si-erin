export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

const APPROVED_STATUSES = [
  'DISETUJUI_INDUSTRI',
  'SURAT_DITERBITKAN',
  'MENUNGGU_PEMBERANGKATAN',
  'MENUNGGU_PENARIKAN',
  'APPROVED',
  'ACCEPTED',
  'Diterima',
  'Disetujui'
];

export async function GET() {
  try {
    const cleanStudentFilter = {
      studentStatus: 'AKTIF',
      NOT: {
        OR: [
          { nis: { equals: 'pokja', mode: 'insensitive' as const } },
          { nis: { equals: 'admin', mode: 'insensitive' as const } },
          { name: { contains: 'pokja', mode: 'insensitive' as const } },
          { name: { contains: 'administrator', mode: 'insensitive' as const } }
        ]
      },
      OR: [
        { userId: null },
        { user: { role: { in: ['SISWA', 'STUDENT'] } } }
      ]
    };

    const [activeStudents, industries, activePeriods] = await Promise.all([
      db.student.findMany({
        where: cleanStudentFilter,
        select: {
          department: true,
          placement: {
            select: { status: true }
          }
        }
      }),
      db.industry.findMany({
        select: {
          name: true,
          regency: true,
          province: true,
          latitude: true,
          longitude: true
        }
      }),
      db.internshipPeriod.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true }
      })
    ]);

    const totalStudents = activeStudents.length;
    const approvedPlacements = activeStudents.filter(
      s => s.placement && APPROVED_STATUSES.includes(s.placement.status)
    ).length;

    const deptMap = new Map<string, { label: string; total: number; placed: number }>();
    for (const s of activeStudents) {
      const rawDept = (s.department || '').replace(/\s+/g, ' ').trim();
      const upperDept = rawDept.toUpperCase();
      if (!rawDept || ['-', 'ALL', 'SEMUA JURUSAN', 'UMUM', 'LAINNYA'].includes(upperDept)) {
        continue;
      }
      const cur = deptMap.get(upperDept) || { label: rawDept, total: 0, placed: 0 };
      cur.total += 1;
      if (s.placement && APPROVED_STATUSES.includes(s.placement.status)) {
        cur.placed += 1;
      }
      deptMap.set(upperDept, cur);
    }

    const departmentStats = Array.from(deptMap.values())
      .map((counts) => ({
        department: counts.label,
        total: counts.total,
        placed: counts.placed,
        pct: counts.total > 0 ? Math.round((counts.placed / counts.total) * 100) : 0
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    const regencyMap = new Map<string, number>();
    const mapPoints: { lat: number; lng: number; regency: string; label: string }[] = [];

    for (const ind of industries) {
      const reg = ind.regency?.trim() || ind.province?.trim() || 'Wilayah Lainnya';
      regencyMap.set(reg, (regencyMap.get(reg) || 0) + 1);

      const lat = ind.latitude ? parseFloat(ind.latitude) : NaN;
      const lng = ind.longitude ? parseFloat(ind.longitude) : NaN;
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -11 && lat <= 6 && lng >= 95 && lng <= 141) {
        mapPoints.push({ lat, lng, regency: reg, label: ind.name });
      }
    }

    const sortedRegions = Array.from(regencyMap.entries()).sort((a, b) => b[1] - a[1]);
    const topRegions = sortedRegions.slice(0, 4).map(([label, count]) => ({ label, count }));
    const otherRegionCount = sortedRegions.slice(4).reduce((sum, [, c]) => sum + c, 0);
    const industryRegions = [
      ...topRegions,
      ...(otherRegionCount > 0 ? [{ label: 'Lainnya', count: otherRegionCount }] : [])
    ];

    return NextResponse.json({
      success: true,
      data: {
        totalStudents,
        totalIndustries: industries.length,
        approvedPlacements,
        placementPercentage: totalStudents > 0 ? Math.round((approvedPlacements / totalStudents) * 100) : 0,
        activePeriodsCount: activePeriods.length,
        activePeriodName: activePeriods[0]?.name || null,
        departmentStats,
        industryRegions,
        mapPoints: mapPoints.slice(0, 40)
      }
    });
  } catch (error) {
    console.error('Error fetching public stats:', error);
    return NextResponse.json({ success: false, error: 'Gagal memuat statistik publik' }, { status: 500 });
  }
}
