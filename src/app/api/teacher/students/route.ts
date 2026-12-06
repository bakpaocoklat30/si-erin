// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Memperbaiki typo pada blok penanganan error `catch (error: any)` di API Endpoint GET `/api/teacher/students`.
// ✨ Fitur Baru: Teacher-Centric Student Mentorship API Pipeline (Syntax Fixed).
// ----------------------------------------------------------------------

export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';
import { isPlacementWithdrawn, classifyPklStatus } from '@/lib/pkl-status';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const rawRole = String((session?.user as any)?.role || '').toUpperCase().trim();
    if (!session || !['ADMIN', 'SUPER_ADMIN', 'POKJA', 'TIM_POKJA', 'GURU', 'PEMBIMBING', 'TEACHER', 'GURUPMB'].includes(rawRole)) {
      return NextResponse.json({ error: 'Unauthorized - Akses ditolak' }, { status: 401 });
    }

    const teacherId = (session.user as any).id;
    const userRole = rawRole;

    const { searchParams } = new URL(request.url);
    const classNameParam = searchParams.get('className');

    let whereClause: any = { studentStatus: 'AKTIF' };
    // Filter berdasarkan teacherId untuk guru pembimbing maupun tim pokja yang membimbing siswa
    if (['GURU', 'PEMBIMBING', 'TEACHER', 'GURUPMB', 'POKJA', 'TIM_POKJA'].includes(userRole)) {
      whereClause.teacherId = teacherId;
    }

    if (classNameParam) {
      whereClause.className = {
        equals: classNameParam.trim(),
        mode: 'insensitive'
      };
    }

    // Ambil alokasi jam guru ini
    const teacherAllocations = await db.teacherHourAllocation.findMany({
      where: { teacherId },
      select: { className: true, totalHours: true, academicYear: true }
    });

    // Ambil periode & tahun ajaran untuk resolusi periode prakerin
    const [periodCtx, academicYears, activePeriod] = await Promise.all([
      loadPeriodContext(),
      db.academicYear.findMany({ select: { id: true, year: true } }),
      db.internshipPeriod.findFirst({
        where: { isActive: true },
        include: { coefficient: true }
      }),
    ]);
    const academicYearMap = new Map<string, string>(academicYears.map((y) => [y.id, y.year]));
    const defaultCoefficient = activePeriod?.coefficient?.coefficient ?? 1.0;

    // Ambil siswa bimbingan dengan industri, sertifikat, penilaian, dan nomor telepon
    const rawStudents = await db.student.findMany({
      where: whereClause,
      select: {
        id: true,
        nis: true,
        name: true,
        classId: true,
        className: true,
        department: true,
        phone: true,
        classRoom: {
          select: {
            id: true,
            name: true,
            academicYear: { select: { year: true } },
            period: { select: { id: true, name: true, academicYear: { select: { year: true } } } },
          },
        },
        placement: {
          select: {
            id: true,
            status: true,
            startDate: true,
            endDate: true,
            groupId: true,
            periodId: true,
            suratPenarikanUrl: true,
            nomorPenarikan: true,
            allowEarlyGrading: true,
            sertifikatDepanUrl: true,
            sertifikatBelakangUrl: true,
            sertifikatPdfUrl: true,
            laporanFileUrl: true,
            laporanLinkUrl: true,
            nilaiAkhirIndustri: true,
            nilaiUjian: true,
            kehadiranPersen: true,
            tpUpdatedAt: true,
            industry: {
              select: {
                id: true,
                name: true,
                sector: true,
                address: true,
                regency: true,
                province: true,
                latitude: true,
                longitude: true,
                phone: true,
                contactPerson: true,
                contactPersonPhone: true,
                workType: true
              }
            }
          }
        }
      },
      orderBy: [{ className: 'asc' }, { name: 'asc' }]
    });

    const students = rawStudents.map((s: any) => {
      const resolvedP = s.placement
        ? resolvePlacementPeriod(
            { ...s.placement, student: { classId: s.classId, className: s.className, department: s.department } },
            periodCtx
          )
        : s.classRoom?.period || null;
      const academicYear =
        s.classRoom?.academicYear?.year ||
        s.classRoom?.period?.academicYear?.year ||
        (resolvedP?.academicYearId ? academicYearMap.get(resolvedP.academicYearId) || null : null);
      const isWithdrawn = isPlacementWithdrawn(s.placement);
      const pklCategory = classifyPklStatus(s.placement?.status);
      const hasUploadedCert = Boolean(
        s.placement &&
          (s.placement.sertifikatPdfUrl ||
            (s.placement.sertifikatDepanUrl && s.placement.sertifikatBelakangUrl))
      );
      const isGraded = Boolean(
        s.placement && s.placement.nilaiUjian !== null && s.placement.nilaiUjian !== undefined
      );
      return {
        ...s,
        periodId: resolvedP?.id || null,
        periodName: resolvedP?.name || null,
        academicYear,
        isWithdrawn,
        pklCategory,
        hasUploadedCert,
        isGraded,
      };
    });

    const periodsList = (periodCtx.periods || []).map((p: any) => ({
      id: p.id,
      name: p.name,
      isActive: Boolean(p.isActive),
    }));

    // Jika diminta detail per kelas
    if (classNameParam) {
      const classAlloc = teacherAllocations.find(a => a.className.toLowerCase() === classNameParam.trim().toLowerCase());
      const allocatedHours = classAlloc?.totalHours || 0;
      const realHours = Number((students.length * defaultCoefficient).toFixed(2));

      return NextResponse.json({
        success: true,
        className: classNameParam,
        students,
        allocatedHours,
        realHours,
        coefficient: defaultCoefficient
      });
    }

    // Jika diminta daftar kelas (grouping)
    const classMap = new Map();
    let totalStudentsCount = 0;

    students.forEach((s) => {
      totalStudentsCount++;
      const clsName = s.className || 'Tanpa Kelas';
      const groupKey = s.classId || clsName;
      if (!classMap.has(groupKey)) {
        const classAlloc = teacherAllocations.find(a => a.className.toLowerCase() === clsName.trim().toLowerCase());
        classMap.set(groupKey, {
          className: clsName,
          department: s.department || 'Teknik Komputer dan Jaringan',
          academicYear: s.academicYear || null,
          periodName: s.periodName || null,
          allocatedHours: classAlloc?.totalHours || 0,
          students: []
        });
      } else {
        const entry = classMap.get(groupKey);
        if (!entry.academicYear && s.academicYear) entry.academicYear = s.academicYear;
        if (!entry.periodName && s.periodName) entry.periodName = s.periodName;
      }
      classMap.get(groupKey).students.push(s);
    });

    // Hitung jam real per kelas dan total jam real guru
    let totalAllocatedHours = 0;
    let totalRealHours = 0;

    const classesArray = Array.from(classMap.values()).map(c => {
      const studentCount = c.students.length;
      const classRealHours = Number((studentCount * defaultCoefficient).toFixed(2));
      totalAllocatedHours += c.allocatedHours;
      totalRealHours += classRealHours;
      return {
        ...c,
        realHours: classRealHours,
        coefficient: defaultCoefficient
      };
    });

    // Jika ada alokasi kelas di mana guru belum memiliki siswa terplot
    teacherAllocations.forEach(alloc => {
      if (!classMap.has(alloc.className)) {
        totalAllocatedHours += alloc.totalHours;
        classesArray.push({
          className: alloc.className,
          department: 'Teknik Komputer dan Jaringan',
          allocatedHours: alloc.totalHours,
          realHours: 0,
          coefficient: defaultCoefficient,
          students: []
        });
      }
    });

    return NextResponse.json({
      success: true,
      totalStudents: totalStudentsCount,
      totalUploadedCert: students.filter((s: any) => s.hasUploadedCert).length,
      totalGraded: students.filter((s: any) => s.isGraded).length,
      totalAllocatedHours,
      totalRealHours: Number(totalRealHours.toFixed(2)),
      coefficient: defaultCoefficient,
      periods: periodsList,
      classes: classesArray
    });

  } catch (error: any) {
    console.error('API Teacher Students Error:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat data siswa bimbingan' }, { status: 500 });
  }
}