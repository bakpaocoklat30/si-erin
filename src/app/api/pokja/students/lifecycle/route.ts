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
      const fromClassId = body.fromClassId ? String(body.fromClassId).trim() : null;
      const graduationYear = String(body.graduationYear || new Date().getFullYear()).trim();

      if (!fromClassName && !fromClassId) {
        return NextResponse.json({ success: false, error: 'Pilih kelas yang akan diluluskan.' }, { status: 400 });
      }

      const targetClass = fromClassId
        ? await db.classRoom.findUnique({ where: { id: fromClassId } })
        : null;
      const effectiveName = targetClass?.name || fromClassName;

      const targetStudents = await db.student.findMany({
        where: fromClassId
          ? {
              studentStatus: 'AKTIF',
              OR: [
                { classId: fromClassId },
                ...(effectiveName
                  ? [{ classId: null, className: { equals: effectiveName, mode: 'insensitive' as const } }]
                  : []),
              ],
              ...deptFilter,
            }
          : {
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
      const fromClassId = body.fromClassId ? String(body.fromClassId).trim() : null;
      const toClassNameInput = String(body.toClassName || '').trim();
      const toClassId = body.toClassId ? String(body.toClassId).trim() : null;
      const newPeriodId = body.newPeriodId ? String(body.newPeriodId).trim() : null;
      const allowMerge = Boolean(body.allowMerge);

      let targetClassRoom: any = null;
      if (toClassId) {
        targetClassRoom = await db.classRoom.findUnique({ where: { id: toClassId } });
        if (!targetClassRoom) {
          return NextResponse.json({ success: false, error: 'Kelas tujuan tidak ditemukan.' }, { status: 404 });
        }
      }

      const toClassName = targetClassRoom ? targetClassRoom.name : toClassNameInput;

      if ((!fromClassName && !fromClassId) || !toClassName) {
        return NextResponse.json(
          { success: false, error: 'Kelas asal dan kelas tujuan wajib diisi.' },
          { status: 400 }
        );
      }

      if (!toClassId && fromClassName.toLowerCase() === toClassName.toLowerCase()) {
        return NextResponse.json(
          { success: false, error: 'Kelas asal dan kelas tujuan tidak boleh sama.' },
          { status: 400 }
        );
      }

      // Cek apakah masih ada siswa AKTIF di kelas tujuan agar tidak bercampur antar-angkatan
      const activeInTarget = await db.student.count({
        where: toClassId
          ? { studentStatus: 'AKTIF', classId: toClassId, ...deptFilter }
          : { studentStatus: 'AKTIF', className: { equals: toClassName, mode: 'insensitive' }, ...deptFilter },
      });

      if (activeInTarget > 0 && !allowMerge) {
        return NextResponse.json(
          {
            success: false,
            error: `Kelas tujuan "${toClassName}" masih memiliki ${activeInTarget} siswa AKTIF. Pilih kelas tujuan untuk tahun pelajaran baru atau luluskan angkatan sebelumnya terlebih dahulu.`,
          },
          { status: 409 }
        );
      }

      const sourceStudents = await db.student.findMany({
        where: fromClassId
          ? {
              studentStatus: 'AKTIF',
              OR: [
                { classId: fromClassId },
                ...(fromClassName
                  ? [{ classId: null, className: { equals: fromClassName, mode: 'insensitive' as const } }]
                  : []),
              ],
              ...deptFilter,
            }
          : {
              studentStatus: 'AKTIF',
              className: { equals: fromClassName, mode: 'insensitive' },
              ...deptFilter,
            },
        include: { placement: true },
      });

      if (sourceStudents.length === 0) {
        return NextResponse.json(
          { success: false, error: `Tidak ada siswa AKTIF di kelas "${fromClassName || fromClassId}".` },
          { status: 404 }
        );
      }

      const effectivePeriodId = newPeriodId || targetClassRoom?.periodId || null;

      // Jika siswa XI sudah mengajukan PKL dan periode baru tersedia, ikatkan periodId ke placement
      if (effectivePeriodId) {
        for (const st of sourceStudents) {
          if (st.placement && !st.placement.periodId) {
            await db.internshipPlacement.update({
              where: { id: st.placement.id },
              data: { periodId: effectivePeriodId },
            });
          }
        }
        if (toClassId) {
          await db.classRoom.update({
            where: { id: toClassId },
            data: { periodId: effectivePeriodId },
          });
        } else {
          await db.classRoom.updateMany({
            where: { name: { equals: toClassName, mode: 'insensitive' } },
            data: { periodId: effectivePeriodId },
          });
        }
      }

      const promoted = await db.student.updateMany({
        where: { id: { in: sourceStudents.map((s) => s.id) } },
        data: {
          className: toClassName,
          ...(toClassId ? { classId: toClassId } : {}),
        },
      });

      return NextResponse.json({
        success: true,
        message: `${promoted.count} siswa berhasil dinaikkan ke "${toClassName}".`,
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
