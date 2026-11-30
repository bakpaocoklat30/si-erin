export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';

const DITERJUNKAN_STATUSES = new Set([
  'PENGANTARAN_DITERBITKAN',
  'PENERJUNAN_DITERBITKAN',
  'REQUEST_PENARIKAN',
  'MENUNGGU_PENARIKAN',
  'PENARIKAN_DITERBITKAN',
  'TELAH_DITARIK',
  'COMPLETED',
  'SELESAI_PKL',
]);

function checkAccessState(placement: any) {
  if (!placement) {
    return { isDiterjunkan: false, isCertUploaded: false, canEdit: false };
  }
  const st = String(placement.status || '').toUpperCase().trim();
  const isDiterjunkan = Boolean(
    (placement.suratPengantaranUrl && String(placement.suratPengantaranUrl).trim() !== '') ||
      (placement.suratPenarikanUrl && String(placement.suratPenarikanUrl).trim() !== '') ||
      DITERJUNKAN_STATUSES.has(st)
  );
  const isCertUploaded = Boolean(
    placement.sertifikatPdfUrl ||
      (placement.sertifikatDepanUrl && placement.sertifikatBelakangUrl)
  );
  return {
    isDiterjunkan,
    isCertUploaded,
    canEdit: isDiterjunkan && !isCertUploaded,
  };
}

async function findStudentWithPlacement(session: any) {
  const userId = (session.user as any)?.id;
  const username = (session.user as any)?.username;

  return db.student.findFirst({
    where: {
      OR: [
        ...(userId ? [{ userId }] : []),
        ...(username ? [{ nis: String(username).trim() }] : []),
      ],
    },
    include: {
      placement: {
        include: {
          industry: true,
        },
      },
    },
  });
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'SISWA') {
      return NextResponse.json({ error: 'Unauthorized - Hanya Siswa yang diizinkan' }, { status: 401 });
    }

    const student = await findStudentWithPlacement(session);
    if (!student) {
      return NextResponse.json({ error: 'Data siswa tidak ditemukan' }, { status: 404 });
    }

    const access = checkAccessState(student.placement);
    const categories = await db.industryCategory.findMany({
      orderBy: { name: 'asc' },
    }).catch(() => []);

    return NextResponse.json({
      success: true,
      ...access,
      data: {
        student: {
          id: student.id,
          nis: student.nis,
          name: student.name,
          className: student.className,
        },
        industry: student.placement?.industry || null,
        categories: categories.map((c: any) => c.name),
      },
    });
  } catch (error: any) {
    console.error('Error GET /api/students/profil-industri:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat profil industri' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'SISWA') {
      return NextResponse.json({ error: 'Unauthorized - Hanya Siswa yang diizinkan' }, { status: 401 });
    }

    const student = await findStudentWithPlacement(session);
    if (!student || !student.placement || !student.placement.industry) {
      return NextResponse.json({ error: 'Data industri penempatan tidak ditemukan.' }, { status: 404 });
    }

    const access = checkAccessState(student.placement);
    if (!access.isDiterjunkan) {
      return NextResponse.json(
        { error: 'Menu Profil Industri hanya dapat diakses setelah Anda diterjunkan.' },
        { status: 403 }
      );
    }
    if (access.isCertUploaded) {
      return NextResponse.json(
        { error: 'Profil Industri telah dikunci karena sertifikat prakerin sudah diunggah.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ error: 'Nama Perusahaan wajib diisi.' }, { status: 400 });
    }

    // Pastikan nama perusahaan tidak bentrok dengan industri lain
    const currentIndustry = student.placement.industry;
    if (name !== currentIndustry.name) {
      const duplicate = await db.industry.findFirst({
        where: {
          name,
          id: { not: currentIndustry.id },
        },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: `Nama perusahaan "${name}" sudah terdaftar di sistem.` },
          { status: 409 }
        );
      }
    }

    const email = String(body.email || '').trim();
    const contactPersonEmail = String(body.contactPersonEmail || '').trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (email && !emailRegex.test(email)) {
      return NextResponse.json({ error: 'Format email perusahaan tidak valid.' }, { status: 400 });
    }
    if (contactPersonEmail && !emailRegex.test(contactPersonEmail)) {
      return NextResponse.json({ error: 'Format email kontak person tidak valid.' }, { status: 400 });
    }

    const updated = await (db.industry as any).update({
      where: { id: currentIndustry.id },
      data: {
        name,
        address: String(body.address || '').trim() || null,
        phone: String(body.phone || '').trim() || null,
        email: email || null,
        website: String(body.website || '').trim() || null,
        latitude: String(body.latitude || '').trim() || null,
        longitude: String(body.longitude || '').trim() || null,
        sector: String(body.sector || '').trim() || null,
        jobDescription: String(body.jobDescription || '').trim() || null,
        contactPerson: String(body.contactPerson || '').trim() || null,
        contactPersonPhone: String(body.contactPersonPhone || '').trim() || null,
        contactPersonEmail: contactPersonEmail || null,
        lastUpdatedByName: student.name || session.user?.name || student.nis || 'Siswa',
        lastUpdatedByRole: 'SISWA',
        lastUpdatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Profil & identitas industri berhasil diperbarui!',
      data: updated,
    });
  } catch (error: any) {
    console.error('Error PUT /api/students/profil-industri:', error);
    return NextResponse.json({ error: error.message || 'Gagal memperbarui profil industri' }, { status: 500 });
  }
}
