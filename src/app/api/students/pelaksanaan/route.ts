export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';

const VALID_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const VALID_PKL_TYPES = ['On Site', 'Remote', 'Hybrid'];
const VALID_WFH_LOCATION_TYPES = ['RUMAH', 'SEKOLAH'];

function parseJadwalDetail(raw: any, activeDays: string[], pklType: string): Record<string, 'On Site' | 'WFH'> {
  let parsed: Record<string, any> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    parsed = raw;
  } else if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const json = JSON.parse(raw);
      if (json && typeof json === 'object' && !Array.isArray(json)) {
        parsed = json;
      }
    } catch {}
  }

  const result: Record<string, 'On Site' | 'WFH'> = {};
  for (const day of activeDays) {
    if (pklType === 'On Site') {
      result[day] = 'On Site';
    } else if (pklType === 'Remote') {
      result[day] = 'WFH';
    } else {
      const val = String(parsed[day] || '').trim();
      result[day] = val === 'WFH' ? 'WFH' : 'On Site';
    }
  }
  return result;
}

function parseJadwalHari(raw: any): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((d) => VALID_DAYS.includes(String(d)));
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((d) => VALID_DAYS.includes(String(d)));
      }
    } catch {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter((d) => VALID_DAYS.includes(d));
    }
  }
  return [];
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

    const pl = student.placement as any;
    const ind = pl?.industry;

    // Fallback awal ke data master industri jika siswa belum pernah mengisi
    const rawWorkType = String(pl?.pklType || ind?.workType || 'On Site').toLowerCase();
    const defaultPklType = rawWorkType.includes('hybrid')
      ? 'Hybrid'
      : rawWorkType.includes('remote')
      ? 'Remote'
      : 'On Site';

    const resolvedPklType = VALID_PKL_TYPES.includes(pl?.pklType) ? pl.pklType : defaultPklType;
    const parsedDays = parseJadwalHari(pl?.jadwalHariAktif);
    const activeDays = parsedDays.length > 0 ? parsedDays : ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

    const pelaksanaan = pl
      ? {
          pembimbingIndustriName: pl.pembimbingIndustriName ?? ind?.contactPerson ?? '',
          pembimbingIndustriPhone: pl.pembimbingIndustriPhone ?? ind?.phone ?? '',
          pembimbingIndustriEmail: pl.pembimbingIndustriEmail ?? ind?.email ?? '',
          pklType: resolvedPklType,
          jadwalHariAktif: parsedDays,
          jadwalDetail: parseJadwalDetail(pl.jadwalDetail, activeDays, resolvedPklType),
          wfhLocationType: pl.wfhLocationType === 'SEKOLAH' ? 'SEKOLAH' : 'RUMAH',
          wfhLatitude: pl.wfhLatitude ?? null,
          wfhLongitude: pl.wfhLongitude ?? null,
          wfhAddress: pl.wfhAddress ?? '',
          waktuMasukPkl: pl.waktuMasukPkl || '08:00',
          waktuPulangPkl: pl.waktuPulangPkl || '17:00',
        }
      : null;

    return NextResponse.json({
      success: true,
      data: {
        student: {
          id: student.id,
          nis: student.nis,
          name: student.name,
          className: student.className,
          department: student.department,
        },
        placement: pl,
        pelaksanaan,
      },
    });
  } catch (error: any) {
    console.error('Error GET /api/students/pelaksanaan:', error);
    return NextResponse.json({ error: error.message || 'Gagal memuat data pelaksanaan PKL' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'SISWA') {
      return NextResponse.json({ error: 'Unauthorized - Hanya Siswa yang diizinkan' }, { status: 401 });
    }

    const student = await findStudentWithPlacement(session);
    if (!student || !student.placement) {
      return NextResponse.json({ error: 'Anda belum memiliki penempatan PKL aktif.' }, { status: 404 });
    }

    const body = await req.json();
    const pembimbingIndustriName = String(body.pembimbingIndustriName || '').trim();
    const pembimbingIndustriPhone = String(body.pembimbingIndustriPhone || '').trim();
    const pembimbingIndustriEmail = String(body.pembimbingIndustriEmail || '').trim();
    const pklType = String(body.pklType || '').trim();
    const jadwalHariAktif = parseJadwalHari(body.jadwalHariAktif);
    const jadwalDetail = parseJadwalDetail(body.jadwalDetail, jadwalHariAktif, pklType);
    const wfhLocationType = VALID_WFH_LOCATION_TYPES.includes(String(body.wfhLocationType || '').toUpperCase())
      ? String(body.wfhLocationType).toUpperCase()
      : 'RUMAH';
    const rawLat = body.wfhLatitude !== null && body.wfhLatitude !== undefined && String(body.wfhLatitude).trim() !== ''
      ? Number(body.wfhLatitude)
      : null;
    const rawLng = body.wfhLongitude !== null && body.wfhLongitude !== undefined && String(body.wfhLongitude).trim() !== ''
      ? Number(body.wfhLongitude)
      : null;
    const wfhAddress = String(body.wfhAddress || '').trim();
    const waktuMasukPkl = String(body.waktuMasukPkl || '').trim();
    const waktuPulangPkl = String(body.waktuPulangPkl || '').trim();

    if (!pembimbingIndustriName) {
      return NextResponse.json({ error: 'Nama pembimbing industri wajib diisi.' }, { status: 400 });
    }
    if (!pembimbingIndustriPhone) {
      return NextResponse.json({ error: 'Nomor telepon pembimbing wajib diisi.' }, { status: 400 });
    }
    if (pembimbingIndustriEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pembimbingIndustriEmail)) {
      return NextResponse.json({ error: 'Format email pembimbing tidak valid.' }, { status: 400 });
    }
    if (!VALID_PKL_TYPES.includes(pklType)) {
      return NextResponse.json({ error: 'Tipe PKL harus "On Site", "Remote", atau "Hybrid".' }, { status: 400 });
    }
    if (jadwalHariAktif.length === 0) {
      return NextResponse.json({ error: 'Pilih minimal 1 hari kerja aktif (Senin–Minggu).' }, { status: 400 });
    }
    if (pklType === 'Remote' || pklType === 'Hybrid') {
      if (rawLat === null || rawLng === null || isNaN(rawLat) || isNaN(rawLng)) {
        return NextResponse.json(
          { error: 'Koordinat Latitude dan Longitude lokasi WFH (Rumah/Sekolah) wajib diisi untuk tipe Remote/Hybrid.' },
          { status: 400 }
        );
      }
      if (rawLat < -90 || rawLat > 90 || rawLng < -180 || rawLng > 180) {
        return NextResponse.json(
          { error: 'Koordinat Latitude (-90 s.d. 90) atau Longitude (-180 s.d. 180) tidak valid.' },
          { status: 400 }
        );
      }
    }
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
    if (!timeRegex.test(waktuMasukPkl) || !timeRegex.test(waktuPulangPkl)) {
      return NextResponse.json({ error: 'Format waktu masuk & pulang PKL harus HH:MM (contoh: 08:00).' }, { status: 400 });
    }

    const updated = await (db.internshipPlacement as any).update({
      where: { id: student.placement.id },
      data: {
        pembimbingIndustriName,
        pembimbingIndustriPhone,
        pembimbingIndustriEmail: pembimbingIndustriEmail || null,
        pklType,
        jadwalHariAktif: JSON.stringify(jadwalHariAktif),
        jadwalDetail: JSON.stringify(jadwalDetail),
        wfhLocationType: pklType === 'On Site' ? null : wfhLocationType,
        wfhLatitude: pklType === 'On Site' ? null : rawLat,
        wfhLongitude: pklType === 'On Site' ? null : rawLng,
        wfhAddress: pklType === 'On Site' ? null : (wfhAddress || null),
        waktuMasukPkl,
        waktuPulangPkl,
      },
      include: {
        industry: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Data pelaksanaan PKL berhasil disimpan!',
      data: {
        placement: updated,
        pelaksanaan: {
          pembimbingIndustriName,
          pembimbingIndustriPhone,
          pembimbingIndustriEmail,
          pklType,
          jadwalHariAktif,
          waktuMasukPkl,
          waktuPulangPkl,
        },
      },
    });
  } catch (error: any) {
    console.error('Error PUT /api/students/pelaksanaan:', error);
    return NextResponse.json({ error: error.message || 'Gagal menyimpan data pelaksanaan PKL' }, { status: 500 });
  }
}
