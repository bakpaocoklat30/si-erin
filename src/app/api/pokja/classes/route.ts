// 📋 CHANGELOG:
// ✅ Perubahan: Menyempurnakan HTTP Method GET & PUT pada `/api/pokja/classes` agar mendukung pembacaan terintegrasi (classes, periods, departments) dan mendukung update massal (Bulk Assignment via `classIds`) maupun individual (`id`).
// ✨ Fitur Baru: Unified Dual-Mode Class & Period Management REST API Engine (Single & Bulk Assignment).
// 🎨 UI/UX Update: N/A (Backend API Route)
// 🔧 Bug Fix: Menghilangkan dependensi ke file route terpisah dan mencegah error role 401.
// 🚀 Inovasi: Enterprise All-in-One Class Relational Controller.

export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { PKL_STATUS_GROUPS } from '@/lib/pkl-status';

// 1. GET: Ambil Master Kelas (beserta jumlah siswa dari tabel Student), Periode, dan Jurusan
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || ((session.user as any)?.role !== 'POKJA' && (session.user as any)?.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized - Akses khusus Pokja / Admin' }, { status: 401 });
    }

    const userDepartment = (session.user as any)?.department;
    const userRole = (session.user as any)?.role;

    const url = new URL(request.url);
    const classesParam = url.searchParams.get('classes') || '';
    const classNames = classesParam ? classesParam.split(',').filter(c => c.trim() !== '') : [];
    const periodIdFilter = url.searchParams.get('periodId') || '';
    const academicYearFilter = url.searchParams.get('academicYear') || '';
    const classNameFilter = url.searchParams.get('className') || '';

    // Filter berdasarkan jurusan jika Pokja memiliki spesifikasi departemen
    let classWhere: any = {};
    const isPokjaScoped = userRole === 'POKJA' && userDepartment && userDepartment.toLowerCase() !== 'semua jurusan' && userDepartment.toUpperCase() !== 'ALL';

    if (isPokjaScoped) {
      classWhere = {
        department: {
          OR: [
            { name: { contains: userDepartment, mode: 'insensitive' } },
            { code: { contains: userDepartment, mode: 'insensitive' } }
          ]
        }
      };
    }

    // Ambil data kelas beserta relasi department, period, dan academicYear
    const classRooms = await db.classRoom.findMany({
      where: classWhere,
      include: {
        department: true,
        academicYear: true,
        period: {
          include: {
            academicYear: true,
          },
        },
      },
      orderBy: [{ name: 'asc' }, { createdAt: 'asc' }]
    });

    const nameCounts = new Map<string, number>();
    for (const c of classRooms) {
      const k = c.name.toLowerCase().trim();
      nameCounts.set(k, (nameCounts.get(k) || 0) + 1);
    }

    // Hitung akumulasi siswa aktif per kelas (prioritaskan classId, fallback classId=null jika belum ada duplikat nama)
    const classesWithCounts = await Promise.all(
      classRooms.map(async (cls) => {
        const key = cls.name.toLowerCase().trim();
        const isUniqueName = (nameCounts.get(key) || 0) <= 1;
        const studentCount = await db.student.count({
          where: {
            studentStatus: 'AKTIF',
            OR: [
              { classId: cls.id },
              ...(isUniqueName
                ? [{ classId: null, className: { equals: cls.name, mode: 'insensitive' as const } }]
                : []),
            ],
          }
        });

        return {
          ...cls,
          _count: {
            students: studentCount
          }
        };
      })
    );

    // Ambil master daftar periode dan departemen untuk dropdown penugasan
    let periodWhere: any = {};
    if (isPokjaScoped) {
      periodWhere = {
        OR: [
          { department: { contains: userDepartment, mode: 'insensitive' } },
          { department: 'Semua Jurusan' },
          { department: 'ALL' }
        ]
      };
    }

    const periods = await db.internshipPeriod.findMany({ 
      where: periodWhere,
      orderBy: { startDate: 'desc' },
      include: { academicYear: true }
    });
    
    // Hitung status penempatan untuk Donut Chart (berbasis classId agar multi-tahun ajaran terisolasi)
    let targetClassIds: string[] = [];
    let legacyFallbackNames: string[] = [];

    if (periodIdFilter || academicYearFilter) {
      const classesInPeriod = await db.classRoom.findMany({
        where: {
          ...(classWhere),
          ...(periodIdFilter
            ? { periodId: periodIdFilter }
            : {
                OR: [
                  { academicYear: { year: academicYearFilter } },
                  { period: { academicYear: { year: academicYearFilter } } },
                ],
              }),
        },
        select: { id: true, name: true },
      });
      const filteredPeriodClasses =
        classNames.length > 0
          ? classesInPeriod.filter((c) => classNames.includes(c.name))
          : classesInPeriod;

      targetClassIds = filteredPeriodClasses.map((c) => c.id);
      legacyFallbackNames = filteredPeriodClasses
        .filter((c) => (nameCounts.get(c.name.toLowerCase().trim()) || 0) <= 1)
        .map((c) => c.name);
      if (targetClassIds.length === 0) {
        targetClassIds = ['__NO_MATCH__'];
      }
    } else if (classNames.length > 0) {
      const matched = classRooms.filter((c) => classNames.includes(c.name));
      targetClassIds = matched.map((c) => c.id);
      legacyFallbackNames = matched
        .filter((c) => (nameCounts.get(c.name.toLowerCase().trim()) || 0) <= 1)
        .map((c) => c.name);
      if (targetClassIds.length === 0) targetClassIds = ['__NO_MATCH__'];
    } else if (isPokjaScoped) {
      targetClassIds = classRooms.map((c) => c.id);
      legacyFallbackNames = classRooms
        .filter((c) => (nameCounts.get(c.name.toLowerCase().trim()) || 0) <= 1)
        .map((c) => c.name);
      if (targetClassIds.length === 0) targetClassIds = ['__NO_MATCH__'];
    }

    const studentClassFilter =
      targetClassIds.length > 0
        ? [
            {
              OR: [
                { classId: { in: targetClassIds } },
                ...(legacyFallbackNames.length > 0
                  ? [{ classId: null, className: { in: legacyFallbackNames } }]
                  : []),
              ],
            },
          ]
        : [];

    const placementClassFilter =
      targetClassIds.length > 0
        ? [
            {
              OR: [
                { student: { classId: { in: targetClassIds } } },
                ...(legacyFallbackNames.length > 0
                  ? [{ student: { classId: null, className: { in: legacyFallbackNames } } }]
                  : []),
              ],
            },
          ]
        : [];

    const studentCondition: any = {
      AND: [
        { studentStatus: 'AKTIF' },
        ...studentClassFilter,
        ...(isPokjaScoped ? [{ department: { contains: userDepartment, mode: 'insensitive' } }] : [])
      ]
    };

    const placementCondition: any = {
      AND: [
        { student: { studentStatus: 'AKTIF' } },
        ...placementClassFilter,
        ...(isPokjaScoped ? [{ student: { department: { contains: userDepartment, mode: 'insensitive' } } }] : [])
      ]
    };

    const [
      statusDiterima,
      statusSudahDitarik,
      statusSelesaiPkl,
      statusDitolak,
      statusPengajuan,
      statusProses,
      totalSiswaFiltered,
    ] = await Promise.all([
      db.internshipPlacement.count({ where: { status: { in: [...PKL_STATUS_GROUPS.DITERIMA] }, ...placementCondition } }),
      db.internshipPlacement.count({ where: { status: { in: [...PKL_STATUS_GROUPS.SUDAH_DITARIK] }, ...placementCondition } }),
      db.internshipPlacement.count({ where: { status: { in: [...PKL_STATUS_GROUPS.SELESAI_PKL] }, ...placementCondition } }),
      db.internshipPlacement.count({ where: { status: { in: [...PKL_STATUS_GROUPS.DITOLAK] }, ...placementCondition } }),
      db.internshipPlacement.count({ where: { status: { in: [...PKL_STATUS_GROUPS.MENGAJUKAN] }, ...placementCondition } }),
      db.internshipPlacement.count({ where: { status: { in: [...PKL_STATUS_GROUPS.MENUNGGU_BALASAN] }, ...placementCondition } }),
      db.student.count({ where: studentCondition as any }),
    ]);

    const totalPlaced =
      statusDiterima + statusSudahDitarik + statusSelesaiPkl + statusDitolak + statusPengajuan + statusProses;
    const belumMengajukan = Math.max(0, totalSiswaFiltered - totalPlaced);

    const [departments, academicYears] = await Promise.all([
      db.department.findMany({ orderBy: { name: 'asc' } }),
      db.academicYear.findMany({ orderBy: { year: 'desc' } }),
    ]);

    return NextResponse.json({
      success: true,
      data: classesWithCounts,
      periods,
      departments,
      academicYears,
      stats: {
        diterima: statusDiterima,
        sudahDitarik: statusSudahDitarik,
        selesaiPkl: statusSelesaiPkl,
        ditolak: statusDitolak,
        menunggu: statusPengajuan + statusProses,
        belum: belumMengajukan,
        total: totalSiswaFiltered
      }
    });

  } catch (error: any) {
    console.error('Error fetching classes for Pokja:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat data kelas' }, { status: 500 });
  }
}

// 2. PUT: Perbarui Status Izin PKL / Periode Prakerin (Mendukung Individual & Bulk Massal)
export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || ((session.user as any)?.role !== 'POKJA' && (session.user as any)?.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized - Akses khusus Pokja / Admin' }, { status: 401 });
    }

    const body = await request.json();
    const { id, classIds, isAllowedPkl, periodId, academicYearId } = body;

    // Skenario A: Update Massal (Bulk Assignment via `classIds`)
    if (Array.isArray(classIds) && classIds.length > 0) {
      const updateData: any = {};
      if (typeof isAllowedPkl === 'boolean') updateData.isAllowedPkl = isAllowedPkl;
      if (periodId !== undefined) updateData.periodId = periodId === 'NONE' ? null : periodId;
      if (academicYearId !== undefined) updateData.academicYearId = academicYearId === 'NONE' ? null : academicYearId;

      const bulkResult = await db.classRoom.updateMany({
        where: {
          id: { in: classIds }
        },
        data: updateData
      });

      return NextResponse.json({
        success: true,
        message: `Berhasil memperbarui ${bulkResult.count} kelas sekaligus!`,
        count: bulkResult.count
      });
    }

    // Skenario B: Update Individual (via `id`)
    if (!id) {
      return NextResponse.json({ error: 'ID Kelas atau daftar classIds tidak boleh kosong' }, { status: 400 });
    }

    const updateData: any = {};
    if (typeof isAllowedPkl === 'boolean') updateData.isAllowedPkl = isAllowedPkl;
    if (periodId !== undefined) updateData.periodId = periodId === 'NONE' ? null : periodId;
    if (academicYearId !== undefined) updateData.academicYearId = academicYearId === 'NONE' ? null : academicYearId;

    const updatedClass = await db.classRoom.update({
      where: { id },
      data: updateData,
      include: { department: true, period: true, academicYear: true }
    });

    return NextResponse.json({
      success: true,
      message: 'Status izin dan periode kelas berhasil diperbarui!',
      data: updatedClass
    });

  } catch (error: any) {
    console.error('Error updating class:', error);
    return NextResponse.json({ error: error.message || 'Gagal memperbarui kelas' }, { status: 500 });
  }
}

// 3. POST: Tambah Kelas Baru (Mendukung Nama Kelas Sama untuk Tahun Pelajaran Berbeda)
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || ((session.user as any)?.role !== 'POKJA' && (session.user as any)?.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized - Akses khusus Pokja / Admin' }, { status: 401 });
    }

    const body = await request.json();
    const name = String(body.name || '').trim();
    const departmentId = String(body.departmentId || '').trim();
    const academicYearId = body.academicYearId ? String(body.academicYearId).trim() : null;
    const periodId = body.periodId && body.periodId !== 'NONE' ? String(body.periodId).trim() : null;
    const isAllowedPkl = Boolean(body.isAllowedPkl);

    if (!name || !departmentId) {
      return NextResponse.json({ error: 'Nama kelas dan jurusan wajib diisi.' }, { status: 400 });
    }

    // Cek apakah sudah ada kelas dengan nama & tahun pelajaran yang sama
    const existingSameYear = await db.classRoom.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        academicYearId: academicYearId || null,
      },
    });
    if (existingSameYear) {
      return NextResponse.json(
        { error: `Kelas "${name}" untuk tahun pelajaran tersebut sudah ada.` },
        { status: 409 }
      );
    }

    // Jika sudah ada kelas lama dengan nama sama (mis. XII TKJ 1 2026/2027),
    // ikatkan siswa legacy (classId = null) ke kelas lama tsb agar tidak tercampur dengan kelas baru!
    const existingOldClass = await db.classRoom.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
      orderBy: { createdAt: 'asc' },
    });
    if (existingOldClass) {
      await db.student.updateMany({
        where: {
          classId: null,
          className: { equals: existingOldClass.name, mode: 'insensitive' },
        },
        data: { classId: existingOldClass.id },
      });
    }

    const created = await db.classRoom.create({
      data: {
        name,
        departmentId,
        academicYearId,
        periodId,
        isAllowedPkl,
      },
      include: {
        department: true,
        period: true,
        academicYear: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Kelas "${created.name}" berhasil ditambahkan!`,
      data: created,
    });
  } catch (error: any) {
    console.error('Error creating class:', error);
    return NextResponse.json({ error: error.message || 'Gagal menambahkan kelas baru' }, { status: 500 });
  }
}