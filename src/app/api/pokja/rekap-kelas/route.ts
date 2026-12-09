import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase();
    const userDepartment = (session?.user as any)?.department;

    if (!session || (userRole !== 'POKJA' && userRole !== 'TIM_POKJA' && userRole !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const academicYearId = searchParams.get('academicYearId');
    const className = searchParams.get('className');
    const classId = searchParams.get('classId');
    const studentStatusParam = (searchParams.get('studentStatus') || 'AKTIF').toUpperCase();

    // Filter departemen Pokja
    let studentWhere: any = {};
    if (studentStatusParam !== 'ALL') {
      studentWhere.studentStatus = studentStatusParam;
    }
    if (userRole === 'POKJA' || userRole === 'TIM_POKJA') {
      if (userDepartment && userDepartment.toLowerCase() !== 'semua jurusan' && userDepartment.toLowerCase() !== 'all') {
        studentWhere.department = { contains: userDepartment, mode: 'insensitive' };
      }
    }
    
    // Filter by classId / className / academicYearId
    if (classId && classId !== 'ALL') {
      const targetClass = await db.classRoom.findUnique({ where: { id: classId } });
      if (targetClass) {
        const sameNameCount = await db.classRoom.count({
          where: { name: { equals: targetClass.name, mode: 'insensitive' } },
        });
        studentWhere.OR = [
          { classId: targetClass.id },
          ...(sameNameCount <= 1
            ? [{ classId: null, className: { equals: targetClass.name, mode: 'insensitive' as const } }]
            : []),
        ];
      } else {
        studentWhere.classId = classId;
      }
    } else if (className && className !== 'ALL') {
      studentWhere.className = { equals: className, mode: 'insensitive' };
    } else if (academicYearId && academicYearId !== 'ALL') {
      const periodsInYear = await db.internshipPeriod.findMany({
        where: { academicYearId },
        select: { id: true }
      });
      const periodIds = periodsInYear.map(p => p.id);
      
      const classesInYear = await db.classRoom.findMany({
        where: {
          OR: [
            { academicYearId },
            ...(periodIds.length > 0 ? [{ periodId: { in: periodIds } }] : []),
          ],
        },
        select: { id: true, name: true }
      });
      const classIds = classesInYear.map(c => c.id);
      const classNames = classesInYear.map(c => c.name);
      
      if (classIds.length > 0) {
        studentWhere.OR = [
          { classId: { in: classIds } },
          { classId: null, className: { in: classNames } },
        ];
      } else {
        studentWhere.className = '___NO_CLASSES___';
      }
    }

    // Get filter options: Academic Years and Classes
    const academicYears = await db.academicYear.findMany({
      orderBy: { year: 'desc' }
    });

    // Get classes that match the Pokja department
    let classWhere: any = {};
    if ((userRole === 'POKJA' || userRole === 'TIM_POKJA') && userDepartment && userDepartment.toLowerCase() !== 'semua jurusan') {
      classWhere.department = { name: { contains: userDepartment, mode: 'insensitive' } };
    }
    const classRooms = await db.classRoom.findMany({
      where: classWhere,
      include: {
        academicYear: {
          select: { id: true, year: true }
        },
        period: {
          select: { academicYearId: true, academicYear: { select: { id: true, year: true } } }
        }
      },
      orderBy: [{ name: 'asc' }, { createdAt: 'asc' }]
    });

    const students = await db.student.findMany({
      where: studentWhere,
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
            name: true
          }
        },
        placement: {
          select: {
            status: true,
            nilaiUjian: true,
            tpUpdatedAt: true,
            industry: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      },
      orderBy: [
        { className: 'asc' },
        { name: 'asc' }
      ]
    });

    return NextResponse.json({
      success: true,
      data: students,
      filters: {
        academicYears,
        classRooms: classRooms.map(c => ({
          id: c.id,
          name: c.name,
          academicYearId: c.period?.academicYearId
        }))
      }
    });

  } catch (error: any) {
    console.error('Error fetching rekap kelas:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat data rekap kelas' }, { status: 500 });
  }
}

