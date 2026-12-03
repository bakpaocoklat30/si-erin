import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { loadPeriodContext, resolvePlacementPeriod } from '@/lib/period-resolver';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase().trim();
    const userDept = (session?.user as any)?.department as string | undefined;

    if (!session || !['POKJA', 'TIM_POKJA', 'ADMIN', 'SUPER_ADMIN'].includes(userRole)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const isPokjaScoped =
      ['POKJA', 'TIM_POKJA'].includes(userRole) &&
      userDept &&
      userDept.toLowerCase() !== 'semua jurusan' &&
      userDept.toUpperCase() !== 'ALL';

    const body = await request.json();
    const action = String(body.action || '').toUpperCase();

    const deptFilter = isPokjaScoped
      ? { department: { contains: userDept, mode: 'insensitive' as const } }
      : {};

    if (action === 'GRADUATE') {
      const fromClassName = String(body.fromClassName || '').trim();
      const graduationYear = String(body.graduationYear || new Date().getFullYear()).trim();

      if (!fromClassName) {
        return NextResponse.json({ success: false, error: 'Pilih kelas yang akan diluluskan.' }, { status: 400 });
      }

      const targetStudents = await db.student.findMany({
        where: {
          studentStatus: 'AKTIF',
          className: { equals: fromClassName, mode: 'insensitive' },
          ...deptFilter,
        },
        include: {
          placement: true,
        },
      });

      if (targetStudents.length === 0) {
        return NextResponse.json(
          { success: false, error: `Tidak ditemukan siswa AKTIF di kelas ${fromClassName}.` },
          { status: 404 }
        );
      }

      // Snapshot periodId pada placement agar riwayat periode tidak berubah jika ClassRoom di-reuse
      const periodCtx = await loadPeriodContext();
      for (const st of targetStudents) {
        if (st.placement && !st.placement.periodId) {
          const resolved = resolvePlacementPeriod(
            {
              groupId: st.placement.groupId,
              startDate: st.placement.startDate,
              endDate: st.placement.endDate,
              student: { className: st.className, department: st.department },
            },
            periodCtx
          );
          if (resolved?.id) {
            await db.internshipPlacement.update({
              where: { id: st.placement.id },
              data: { periodId: resolved.id },
            });
          }
        }
      }

      const result = await db.student.updateMany({
        where: {
          id: { in: targetStudents.map((s) => s.id) },
        },
        data: {
          studentStatus: 'LULUS',
          graduationYear,
          isAllowedPkl: false,
        },
      });

      return NextResponse.json({
        success: true,
        message: `${result.count} siswa kelas ${fromClassName} berhasil diarsipkan sebagai LULUS (${graduationYear}). Riwayat PKL tetap tersimpan.`,
        count: result.count,
      });
    }

    if (action === 'PROMOTE') {
      const fromClassName = String(body.fromClassName || '').trim();
      const toClassName = String(body.toClassName || '').trim();
      const newPeriodId = body.newPeriodId ? String(body.newPeriodId).trim() : null;
      const allowMerge = Boolean(body.allowMerge);

      if (!fromClassName || !toClassName) {
        return NextResponse.json(
          { success: false, error: 'Kelas asal dan kelas tujuan wajib diisi.' },
          { status: 400 }
        );
      }
      if (fromClassName.toLowerCase() === toClassName.toLowerCase()) {
        return NextResponse.json(
          { success: false, error: 'Kelas asal dan kelas tujuan tidak boleh sama.' },
          { status: 400 }
        );
      }

      // Cek apakah masih ada siswa AKTIF di kelas tujuan agar tidak bercampur antar-angkatan
      const activeInTarget = await db.student.count({
        where: {
          studentStatus: 'AKTIF',
          className: { equals: toClassName, mode: 'insensitive' },
          ...deptFilter,
        },
      });

      if (activeInTarget > 0 && !allowMerge) {
        return NextResponse.json(
          {
            success: false,
            error: `Kelas tujuan "${toClassName}" masih memiliki ${activeInTarget} siswa AKTIF. Luluskan / arsipkan angkatan sebelumnya terlebih dahulu agar data tidak bercampur.`,
          },
          { status: 409 }
        );
      }

      const sourceStudents = await db.student.findMany({
        where: {
          studentStatus: 'AKTIF',
          className: { equals: fromClassName, mode: 'insensitive' },
          ...deptFilter,
        },
        include: { placement: true },
      });

      if (sourceStudents.length === 0) {
        return NextResponse.json(
          { success: false, error: `Tidak ada siswa AKTIF di kelas "${fromClassName}".` },
          { status: 404 }
        );
      }

      // Jika siswa XI sudah mengajukan PKL dan periode baru dipilih, ikatkan periodId ke placement
      if (newPeriodId) {
        for (const st of sourceStudents) {
          if (st.placement && !st.placement.periodId) {
            await db.internshipPlacement.update({
              where: { id: st.placement.id },
              data: { periodId: newPeriodId },
            });
          }
        }
        await db.classRoom.updateMany({
          where: { name: { equals: toClassName, mode: 'insensitive' } },
          data: { periodId: newPeriodId },
        });
      }

      const promoted = await db.student.updateMany({
        where: { id: { in: sourceStudents.map((s) => s.id) } },
        data: { className: toClassName },
      });

      return NextResponse.json({
        success: true,
        message: `${promoted.count} siswa berhasil dinaikkan dari "${fromClassName}" ke "${toClassName}".`,
        count: promoted.count,
      });
    }

    if (action === 'REACTIVATE') {
      const studentIds = Array.isArray(body.studentIds) ? body.studentIds.map(String) : [];
      if (studentIds.length === 0) {
        return NextResponse.json({ success: false, error: 'Pilih minimal 1 siswa untuk diaktifkan kembali.' }, { status: 400 });
      }
      const res = await db.student.updateMany({
        where: { id: { in: studentIds }, ...deptFilter },
        data: { studentStatus: 'AKTIF', graduationYear: null },
      });
      return NextResponse.json({
        success: true,
        message: `${res.count} siswa berhasil diaktifkan kembali.`,
        count: res.count,
      });
    }

    return NextResponse.json({ success: false, error: 'Aksi tidak dikenal.' }, { status: 400 });
  } catch (error: any) {
    console.error('Error POST /api/pokja/students/lifecycle:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal memproses siklus kelas siswa.' },
      { status: 500 }
    );
  }
}
