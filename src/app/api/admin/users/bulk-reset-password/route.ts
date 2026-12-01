export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';

const TEACHER_ROLES = new Set(['GURU', 'PEMBIMBING', 'TEACHER', 'GURUPMB']);

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase();
    if (!session || !['ADMIN', 'SUPER_ADMIN'].includes(userRole)) {
      return NextResponse.json({ error: 'Unauthorized - Akses khusus Admin' }, { status: 401 });
    }

    const body = await request.json();
    const userIds: string[] = Array.isArray(body?.userIds) ? body.userIds : [];

    if (userIds.length === 0) {
      return NextResponse.json({ error: 'Pilih minimal satu pengguna untuk reset password.' }, { status: 400 });
    }

    const users = await db.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        nip: true,
      },
    });

    if (users.length === 0) {
      return NextResponse.json({ error: 'Data pengguna tidak ditemukan.' }, { status: 404 });
    }

    let resetCount = 0;
    const skippedNoNip: string[] = [];

    for (const u of users) {
      const roleUpper = String(u.role || '').toUpperCase().trim();
      const nipTrimmed = u.nip ? String(u.nip).trim() : '';

      let targetPassword = '';
      if (TEACHER_ROLES.has(roleUpper)) {
        if (!nipTrimmed) {
          skippedNoNip.push(u.name || u.username);
          continue;
        }
        targetPassword = nipTrimmed;
      } else if (roleUpper === 'SISWA') {
        targetPassword = String(u.username || '').trim();
      } else {
        targetPassword = nipTrimmed || String(u.username || '').trim();
      }

      if (!targetPassword) continue;

      const hashedPassword = await bcrypt.hash(targetPassword, 10);
      await db.user.update({
        where: { id: u.id },
        data: { password: hashedPassword },
      });
      resetCount++;
    }

    const skippedNote =
      skippedNoNip.length > 0
        ? ` (${skippedNoNip.length} akun guru dilewati karena belum memiliki NIP: ${skippedNoNip.slice(0, 3).join(', ')}${skippedNoNip.length > 3 ? ', ...' : ''})`
        : '';

    return NextResponse.json({
      success: true,
      resetCount,
      skippedNoNip,
      message: `Berhasil mereset password ${resetCount} akun terpilih (akun guru kembali ke NIP, siswa ke NIS/username).${skippedNote}`,
    });
  } catch (error: any) {
    console.error('Error POST /api/admin/users/bulk-reset-password:', error);
    return NextResponse.json({ error: error.message || 'Gagal melakukan bulk reset password' }, { status: 500 });
  }
}
