// 📋 CHANGELOG:
// ✅ Perubahan: Memperbarui kueri agregasi backend admin untuk menu Eksplorasi Jurusan & Kelas agar menghitung jumlah siswa secara akurat langsung dari tabel `Student`.
// ✨ Fitur Baru: Normalized Admin Department & Class Student Count Aggregator.
// 🎨 UI/UX Update: N/A (Backend API Route)
// 🔧 Bug Fix: Mengatasi jumlah siswa yang bernilai 0 pada card eksplorasi jurusan dan kelas di panel admin.
// 🚀 Inovasi: Enterprise Real-time Data Mapping Pipeline.

export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized - Hanya Admin yang diizinkan' }, { status: 401 });
    }

    // 1. Ambil seluruh data Departemen / Jurusan
    const departments = await db.department.findMany({
      orderBy: { name: 'asc' },
      include: {
        classes: {
          include: {
            period: true
          }
        }
      }
    });

    // 2. Ambil seluruh data Kelas (ClassRoom) beserta Tahun Pelajaran
    const classRooms = await db.classRoom.findMany({
      orderBy: [{ name: 'asc' }, { createdAt: 'asc' }],
      include: {
        department: true,
        academicYear: true,
        period: {
          include: { academicYear: true }
        }
      }
    });

    const nameCounts = new Map<string, number>();
    for (const c of classRooms) {
      const k = c.name.toLowerCase().trim();
      nameCounts.set(k, (nameCounts.get(k) || 0) + 1);
    }

    // 3. Hitung jumlah siswa aktif secara presisi untuk setiap Jurusan dan Kelas dari tabel `Student`
    const departmentsWithCounts = await Promise.all(
      departments.map(async (dept) => {
        const studentCount = await db.student.count({
          where: {
            studentStatus: 'AKTIF',
            department: {
              contains: dept.name,
              mode: 'insensitive'
            }
          }
        });

        return {
          ...dept,
          _count: {
            students: studentCount
          }
        };
      })
    );

    const classesWithCounts = await Promise.all(
      classRooms.map(async (cls) => {
        const isUniqueName = (nameCounts.get(cls.name.toLowerCase().trim()) || 0) <= 1;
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

    return NextResponse.json({
      success: true,
      data: {
        departments: departmentsWithCounts,
        classRooms: classesWithCounts
      }
    });
  } catch (error: any) {
    console.error('Error fetching admin exploration data:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat data eksplorasi jurusan dan kelas' }, { status: 500 });
  }
}