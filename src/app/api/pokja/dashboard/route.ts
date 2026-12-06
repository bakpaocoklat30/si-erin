// 📋 CHANGELOG:
// ✅ Perubahan: Menambahkan filter pengecualian (exclusion) pada kueri `db.student.count()` agar akun staf internal seperti "Pokja" dan "Admin" yang keliru masuk ke tabel Student tidak ikut terhitung sebagai siswa.
// ✨ Fitur Baru: Clean-Student Metrics Filtering Pipeline.
// 🎨 UI/UX Update: N/A (Backend API Route)
// 🔧 Bug Fix: Mengatasi jumlah siswa binaan yang salah karena tercampur akun pengelola (Admin/Pokja).
// 🚀 Inovasi: Enterprise Data Sanitation & Accurate Analytics.

export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = (session?.user as any)?.role;
    if (!session || !['ADMIN', 'POKJA', 'TIM_POKJA', 'SUPER_ADMIN'].includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userDepartment = (session.user as any)?.department || '';
    
    // Filter dasar untuk jurusan
    let studentWhere: any = {};
    if (['POKJA', 'TIM_POKJA'].includes(userRole) && userDepartment) {
      studentWhere.department = {
        contains: userDepartment,
        mode: 'insensitive'
      };
    }

    // 🔑 PENYARINGAN CERDAS: Kecualikan akun internal (Pokja, Admin, staf) yang tercatat di tabel Student
    studentWhere.AND = [
      {
        NOT: {
          OR: [
            { nis: { equals: 'pokja', mode: 'insensitive' } },
            { nis: { equals: 'admin', mode: 'insensitive' } },
            { name: { contains: 'pokja', mode: 'insensitive' } },
            { name: { contains: 'administrator', mode: 'insensitive' } }
          ]
        }
      }
    ];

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

    const PENDING_STATUSES = ['PENDING', 'Menunggu', 'SUBMITTED', 'PENGAJUAN_DIKIRIM', 'REVIEW_POKJA', 'PEMBUATAN_SURAT'];

    // 1. Hitung Total Siswa Murni (Bersih dari akun Admin & Pokja, hanya siswa aktif)
    const activeStudents = await db.student.findMany({
      where: { AND: [studentWhere, { studentStatus: 'AKTIF' }] },
      select: {
        id: true,
        className: true,
        placement: {
          select: {
            status: true,
            createdAt: true,
            updatedAt: true
          }
        }
      }
    });

    const totalStudents = activeStudents.length;

    // 2. Hitung Total Industri & Sebaran Wilayah Industri Penempatan Siswa Jurusan Pokja
    const totalIndustries = await db.industry.count();

    const deptPlacements = await db.internshipPlacement.findMany({
      where: {
        status: { in: APPROVED_STATUSES },
        student: studentWhere
      },
      select: {
        industryId: true,
        nilaiAkhirIndustri: true,
        student: {
          select: { name: true }
        },
        industry: {
          select: {
            id: true,
            name: true,
            sector: true,
            address: true,
            regency: true,
            province: true,
            phone: true,
            contactPerson: true,
            contactPersonPhone: true,
            workType: true,
            latitude: true,
            longitude: true,
            totalQuota: true
          }
        }
      }
    });

    const uniqueIndustriesMap = new Map<string, {
      id: string;
      name: string;
      sector: string | null;
      address: string | null;
      regency: string;
      phone: string | null;
      contactPerson: string | null;
      contactPersonPhone: string | null;
      workType: string | null;
      latitude: string | null;
      longitude: string | null;
      totalQuota: number;
      studentNames: string[];
      scores: number[];
    }>();
    for (const p of deptPlacements) {
      if (!p.industry) continue;
      let entry = uniqueIndustriesMap.get(p.industryId);
      if (!entry) {
        entry = {
          id: p.industry.id,
          name: p.industry.name,
          sector: p.industry.sector || null,
          address: p.industry.address || null,
          regency: p.industry.regency?.trim() || p.industry.province?.trim() || 'Wilayah Lainnya',
          phone: p.industry.phone || null,
          contactPerson: p.industry.contactPerson || null,
          contactPersonPhone: p.industry.contactPersonPhone || null,
          workType: p.industry.workType || null,
          latitude: p.industry.latitude,
          longitude: p.industry.longitude,
          totalQuota: p.industry.totalQuota || 0,
          studentNames: [],
          scores: []
        };
        uniqueIndustriesMap.set(p.industryId, entry);
      }
      if (p.student?.name) entry.studentNames.push(p.student.name);
      if (typeof p.nilaiAkhirIndustri === 'number') entry.scores.push(p.nilaiAkhirIndustri);
    }

    const regencyCounts = new Map<string, number>();
    const mapPoints: {
      id: string;
      lat: number;
      lng: number;
      regency: string;
      label: string;
      sector: string | null;
      address: string | null;
      phone: string | null;
      contactPerson: string | null;
      contactPersonPhone: string | null;
      workType: string | null;
      detailHref: string;
      studentNames: string[];
      studentCount: number;
      quotaRemaining: number | null;
    }[] = [];

    for (const ind of uniqueIndustriesMap.values()) {
      regencyCounts.set(ind.regency, (regencyCounts.get(ind.regency) || 0) + 1);
      const lat = ind.latitude ? parseFloat(ind.latitude) : NaN;
      const lng = ind.longitude ? parseFloat(ind.longitude) : NaN;
      const quotaRemaining = ind.totalQuota > 0 ? Math.max(0, ind.totalQuota - ind.studentNames.length) : null;
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -11 && lat <= 6 && lng >= 95 && lng <= 141) {
        mapPoints.push({
          id: ind.id,
          lat,
          lng,
          regency: ind.regency,
          label: ind.name,
          sector: ind.sector,
          address: ind.address,
          phone: ind.phone,
          contactPerson: ind.contactPerson,
          contactPersonPhone: ind.contactPersonPhone,
          workType: ind.workType,
          detailHref: `/dashboard/pokja/industries/${ind.id}`,
          studentNames: ind.studentNames,
          studentCount: ind.studentNames.length,
          quotaRemaining
        });
      }
    }

    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const stalePendingCount = await db.internshipPlacement.count({
      where: {
        status: { in: PENDING_STATUSES },
        createdAt: { lt: threeDaysAgo },
        student: studentWhere
      }
    });

    const nearFullIndustries = Array.from(uniqueIndustriesMap.values())
      .filter(ind => ind.totalQuota > 0 && ind.studentNames.length >= Math.ceil(ind.totalQuota * 0.8))
      .map(ind => ({
        id: ind.id,
        name: ind.name,
        placed: ind.studentNames.length,
        totalQuota: ind.totalQuota
      }))
      .sort((a, b) => b.placed / b.totalQuota - a.placed / a.totalQuota)
      .slice(0, 5);

    const dudiHistorySummary = Array.from(uniqueIndustriesMap.values())
      .map(ind => ({
        id: ind.id,
        name: ind.name,
        regency: ind.regency,
        placed: ind.studentNames.length,
        totalQuota: ind.totalQuota,
        avgScore: ind.scores.length > 0
          ? Math.round((ind.scores.reduce((s, v) => s + v, 0) / ind.scores.length) * 10) / 10
          : null
      }))
      .sort((a, b) => b.placed - a.placed)
      .slice(0, 5);

    const sortedRegencies = Array.from(regencyCounts.entries()).sort((a, b) => b[1] - a[1]);
    const topRegencies = sortedRegencies.slice(0, 4).map(([label, count]) => ({ label, count }));
    const otherCount = sortedRegencies.slice(4).reduce((sum, [, count]) => sum + count, 0);
    const industryRegions = [
      ...topRegencies,
      ...(otherCount > 0 ? [{ label: 'Lainnya', count: otherCount }] : [])
    ];

    // 3. Hitung Pengajuan Pending & Penempatan Disetujui khusus siswa murni
    const pendingVerifications = await db.internshipPlacement.count({
      where: {
        status: { in: PENDING_STATUSES },
        student: studentWhere
      }
    });

    const approvedPlacements = await db.internshipPlacement.count({
      where: {
        status: { in: APPROVED_STATUSES },
        student: studentWhere
      }
    });

    // 4. Progres Per Kelas (berdasarkan siswa aktif)
    const classMap = new Map<string, { total: number; placed: number }>();
    const approvedTimestamps: number[] = [];
    for (const st of activeStudents) {
      const cls = st.className?.trim() || 'Tanpa Kelas';
      const entry = classMap.get(cls) || { total: 0, placed: 0 };
      entry.total += 1;
      if (st.placement && APPROVED_STATUSES.includes(st.placement.status)) {
        entry.placed += 1;
        approvedTimestamps.push(new Date(st.placement.updatedAt || st.placement.createdAt).getTime());
      }
      classMap.set(cls, entry);
    }

    const classProgress = Array.from(classMap.entries())
      .map(([name, data]) => ({
        name,
        total: data.total,
        placed: data.placed,
        pct: data.total > 0 ? Math.round((data.placed / data.total) * 100) : 0
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true }));

    // 5. Tren Penempatan 6 Minggu Terakhir (kumulatif per minggu + delta minggu ini)
    const now = Date.now();
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const placementTrend: number[] = [];
    for (let i = 5; i >= 0; i--) {
      const cutoff = now - i * weekMs;
      const cumulativeCount = approvedTimestamps.filter(ts => ts <= cutoff).length;
      placementTrend.push(cumulativeCount);
    }
    const deltaThisWeek = approvedTimestamps.filter(ts => ts >= now - weekMs).length;

    // 6. Ambil SEMUA Periode yang berstatus AKTIF (Multi-Active Periods)
    const activePeriods = await db.internshipPeriod.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' }
    });

    // 7. Ambil Pengajuan Terbaru (15 data agar filter tab & pencarian bekerja optimal)
    const recentApplications = await db.internshipPlacement.findMany({
      where: {
        student: studentWhere
      },
      take: 15,
      orderBy: { createdAt: 'desc' },
      include: {
        student: {
          select: { name: true, className: true, department: true }
        },
        industry: {
          select: { name: true }
        }
      }
    });

    return NextResponse.json({
      success: true,
      data: {
        userDepartment: userDepartment || 'Semua Jurusan',
        stats: {
          totalStudents,
          totalIndustries,
          pendingVerifications,
          approvedPlacements,
          deltaThisWeek
        },
        classProgress,
        placementTrend,
        industryRegions,
        mapPoints: mapPoints.slice(0, 40),
        actionCenter: {
          stalePendingCount,
          nearFullIndustries,
          unplacedStudents: Math.max(0, totalStudents - approvedPlacements)
        },
        dudiHistorySummary,
        activePeriods,
        recentApplications
      }
    });
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    return NextResponse.json({ error: 'Gagal memuat data dashboard' }, { status: 500 });
  }
}