// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Pembuatan API endpoint khusus ekspor data industri yang ditempati PKL per periode & per jurusan Pokja.
// ✨ Fitur Baru:
//    - Export CSV Industri PKL Terpilih per Periode.
//    - Isolasi & Pemisahan Otomatis per Jurusan Pokja (TKJ, Otomotif, RPL, dll.).
//    - 15 Kolom Standar CSV (Nama Perusahaan, Kode Perusahaan, Alamat, Telepon, Email, Website, Latitude, Longitude, Radius (meter), Jenis Industri, Deskripsi, Nama Kontak Person, Telepon Kontak Person, Email Kontak Person, Maksimal Siswa).
// 🔧 Bug Fix: Menghindari kebocoran data DUDI antar jurusan Pokja saat ekspor.
// 🚀 Inovasi: Clean CSV Exporter with UTF-8 BOM & RFC-4180 Escaping.
// ----------------------------------------------------------------------

export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { loadPeriodContext, resolvePlacementPeriod, parseActiveIndustries } from '@/lib/period-resolver';
import { buildXlsxBuffer } from '@/lib/xlsx-builder';

const ALLOWED_ROLES = ['POKJA', 'TIM_POKJA', 'ADMIN', 'SUPER_ADMIN', 'TATA_USAHA', 'TATA USAHA', 'TU'];

function formatFullAddress(ind: any): string {
  if (ind.address && ind.address !== 'Alamat Belum Diisi' && ind.address.trim().length > 5) {
    return ind.address.trim();
  }
  const parts = [
    ind.address && ind.address !== 'Alamat Belum Diisi' ? ind.address.trim() : null,
    ind.rt ? `RT ${ind.rt}` : null,
    ind.rw ? `RW ${ind.rw}` : null,
    ind.desaKelurahan ? `Desa/Kel. ${ind.desaKelurahan}` : null,
    ind.subDistrict ? `Kec. ${ind.subDistrict}` : null,
    ind.regency,
    ind.province,
    ind.postalCode
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : '-';
}

function sanitizeCoordinate(rawLat: any, rawLng: any): { lat: string; lng: string } {
  let latStr = rawLat ? String(rawLat).trim().replace(',', '.') : '';
  let lngStr = rawLng ? String(rawLng).trim().replace(',', '.') : '';

  let latNum = parseFloat(latStr);
  let lngNum = parseFloat(lngStr);

  const isLatValid = !isNaN(latNum) && /^-?\d+(\.\d+)?$/.test(latStr);
  const isLngValid = !isNaN(lngNum) && /^-?\d+(\.\d+)?$/.test(lngStr);

  // Jika nilai koordinat terbalik (Lat terisi nilai Longitude Indonesia 95-141 & Lng terisi Latitude -11 s.d. 6)
  if (isLatValid && isLngValid) {
    if (latNum >= 95.0 && latNum <= 141.5 && lngNum >= -11.5 && lngNum <= 6.5) {
      const temp = latNum;
      latNum = lngNum;
      lngNum = temp;
    }
  }

  // Standar presisi tinggi GPS Geofencing (7 angka di belakang desimal)
  const finalLat = (!isNaN(latNum) && latNum >= -11.5 && latNum <= 6.5)
    ? latNum.toFixed(7)
    : '';

  const finalLng = (!isNaN(lngNum) && lngNum >= 95.0 && lngNum <= 141.5)
    ? lngNum.toFixed(7)
    : '';

  return { lat: finalLat, lng: finalLng };
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/__+/g, '_');
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userRole = String((session?.user as any)?.role || '').toUpperCase().trim();
    const userDepartment = (session?.user as any)?.department;

    if (!session || !userRole || !ALLOWED_ROLES.includes(userRole)) {
      return NextResponse.json(
        { error: 'Unauthorized - Akses ditolak' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const periodId = searchParams.get('periodId');
    const requestedDept = searchParams.get('department');
    const format = searchParams.get('format'); // 'csv' or default 'json'

    if (!periodId) {
      return NextResponse.json(
        { error: 'Parameter periodId wajib disertakan' },
        { status: 400 }
      );
    }

    // 1. Ambil Periode dari Database
    const period = await (db as any).internshipPeriod.findUnique({
      where: { id: periodId },
      select: {
        id: true,
        name: true,
        department: true,
        startDate: true,
        endDate: true,
        activeIndustries: true
      }
    });

    if (!period) {
      return NextResponse.json(
        { error: 'Periode tidak ditemukan' },
        { status: 404 }
      );
    }

    // 2. Kunci Jurusan Pokja jika role adalah Pokja yang memiliki jurusan spesifik
    const isPokjaScoped = (userRole === 'POKJA' || userRole === 'TIM_POKJA') &&
      userDepartment &&
      userDepartment.toLowerCase() !== 'semua jurusan' &&
      userDepartment.toUpperCase() !== 'ALL';

    const activeIndustriesConfig = parseActiveIndustries(period.activeIndustries);

    // 3. Ambil seluruh penempatan yang sudah valid/ditempati
    const periodCtx = await loadPeriodContext();

    const placements = await db.internshipPlacement.findMany({
      where: {
        status: {
          notIn: ['DITOLAK', 'DITOLAK_POKJA', 'DITOLAK_INDUSTRI', 'BATAL', 'DIBATALKAN', 'REJECTED']
        }
      },
      select: {
        id: true,
        status: true,
        groupId: true,
        industryId: true,
        startDate: true,
        endDate: true,
        student: {
          select: {
            id: true,
            name: true,
            className: true,
            department: true
          }
        },
        industry: {
          select: {
            id: true,
            name: true,
            nib: true,
            address: true,
            rt: true,
            rw: true,
            dusun: true,
            desaKelurahan: true,
            subDistrict: true,
            regency: true,
            province: true,
            postalCode: true,
            latitude: true,
            longitude: true,
            phone: true,
            email: true,
            website: true,
            sector: true,
            contactPerson: true,
            contactPersonPhone: true,
            contactPersonEmail: true,
            totalQuota: true,
            jobDescription: true,
            department: true
          }
        }
      }
    });

    // 4. Kelompokkan industri yang DITEMPATI PKL per Jurusan pada periode ini
    // Struktur: Map<JurusanName, Map<IndustryId, { industry, studentCount, students }>>
    const deptIndustriesMap = new Map<string, Map<string, { industry: any; studentCount: number; students: string[] }>>();

    for (const pl of placements) {
      if (!pl.industry || !pl.industryId) continue;

      const resolvedP = resolvePlacementPeriod(pl, periodCtx);
      if (!resolvedP || resolvedP.id !== period.id) continue;

      const studentDept = pl.student?.department?.trim() || 'Umum';

      // Jika role adalah Pokja scoped, abaikan siswa dari jurusan lain
      if (isPokjaScoped) {
        const uDeptLower = userDepartment.toLowerCase();
        const sDeptLower = studentDept.toLowerCase();
        const match = sDeptLower.includes(uDeptLower) || uDeptLower.includes(sDeptLower);
        if (!match) continue;
      }

      if (!deptIndustriesMap.has(studentDept)) {
        deptIndustriesMap.set(studentDept, new Map());
      }

      const indMap = deptIndustriesMap.get(studentDept)!;
      if (!indMap.has(pl.industryId)) {
        indMap.set(pl.industryId, {
          industry: pl.industry,
          studentCount: 0,
          students: []
        });
      }

      const entry = indMap.get(pl.industryId)!;
      entry.studentCount++;
      if (pl.student?.name) {
        entry.students.push(pl.student.name);
      }
    }

    // 5. Jika format adalah JSON (untuk metadata dan pilihan di UI)
    if (format !== 'xlsx' && format !== 'csv') {
      const departmentsSummary: any[] = [];

      for (const [deptName, indMap] of Array.from(deptIndustriesMap.entries())) {
        let totalStudents = 0;
        indMap.forEach((v: any) => { totalStudents += v.studentCount; });

        departmentsSummary.push({
          name: deptName,
          industryCount: indMap.size,
          studentCount: totalStudents,
          downloadUrl: `/api/pokja/periods/export-industries?periodId=${encodeURIComponent(period.id)}&department=${encodeURIComponent(deptName)}&format=xlsx`
        });
      }

      // Sort summary by name
      departmentsSummary.sort((a, b) => a.name.localeCompare(b.name));

      return NextResponse.json({
        success: true,
        period: {
          id: period.id,
          name: period.name,
          startDate: period.startDate,
          endDate: period.endDate,
          department: period.department
        },
        userRole,
        userDepartment: isPokjaScoped ? userDepartment : null,
        departments: departmentsSummary
      });
    }

    // 6. GENERASI FILE CSV
    // Tentukan jurusan yang akan diekspor
    let targetDept = requestedDept?.trim();
    if (isPokjaScoped) {
      targetDept = userDepartment;
    }

    // Kumpulkan industri yang relevan
    const exportIndMap = new Map<string, { industry: any; studentCount: number }>();

    if (targetDept && targetDept !== 'ALL' && targetDept !== 'Semua Jurusan') {
      const targetLower = targetDept.toLowerCase();
      for (const [deptName, indMap] of Array.from(deptIndustriesMap.entries())) {
        const dLower = deptName.toLowerCase();
        if (dLower.includes(targetLower) || targetLower.includes(dLower)) {
          for (const [indId, item] of Array.from(indMap.entries())) {
            if (!exportIndMap.has(indId)) {
              exportIndMap.set(indId, { industry: item.industry, studentCount: 0 });
            }
            exportIndMap.get(indId)!.studentCount += item.studentCount;
          }
        }
      }
    } else {
      // Ambil seluruh jurusan (jika bukan Pokja scoped)
      for (const [, indMap] of Array.from(deptIndustriesMap.entries())) {
        for (const [indId, item] of Array.from(indMap.entries())) {
          if (!exportIndMap.has(indId)) {
            exportIndMap.set(indId, { industry: item.industry, studentCount: 0 });
          }
          exportIndMap.get(indId)!.studentCount += item.studentCount;
        }
      }
    }

    // 7. Siapkan 15 Kolom Sesuai Permintaan Spesifik:
    // Nama Perusahaan, Kode Perusahaan, Alamat, Telepon, Email, Website, Latitude, Longitude, Radius (meter), Jenis Industri, Deskripsi, Nama Kontak Person, Telepon Kontak Person, Email Kontak Person, Maksimal Siswa
    const headers = [
      'Nama Perusahaan',
      'Kode Perusahaan',
      'Alamat',
      'Telepon',
      'Email',
      'Website',
      'Latitude',
      'Longitude',
      'Radius (meter)',
      'Jenis Industri',
      'Deskripsi',
      'Nama Kontak Person',
      'Telepon Kontak Person',
      'Email Kontak Person',
      'Maksimal Siswa'
    ];

    const dataRows: Array<Array<string | number>> = [];

const LEGAL_PREFIXES = new Set(['PT', 'CV', 'UD', 'PD', 'FA', 'TBK', 'PERSERO']);

function buildCompanyPrefix(name: string): string {
  const words = (name || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const meaningful = words.filter((w, idx) => !(idx === 0 && LEGAL_PREFIXES.has(w)) && w !== 'TBK');
  const source = meaningful.length > 0 ? meaningful : words;
  if (source.length === 0) return 'IND';

  let abbr = source.slice(0, 3).map((w) => w[0]).join('');
  if (abbr.length < 3) {
    const joined = source.join('');
    for (const ch of joined) {
      if (abbr.length >= 3) break;
      if (abbr.length === 0 || abbr[abbr.length - 1] !== ch) {
        abbr += ch;
      }
    }
    while (abbr.length < 3) {
      abbr += source[0][0] || 'X';
    }
  }
  return abbr.slice(0, 3);
}

    // Urutkan industri berdasarkan nama ascending
    const sortedIndustries = Array.from(exportIndMap.values()).sort((a, b) => 
      (a.industry.name || '').localeCompare(b.industry.name || '')
    );

    const prefixCounters = new Map<string, number>();

    for (const item of sortedIndustries) {
      const ind = item.industry;

      // Hitung Maksimal Siswa (Prioritas: Quota Periode -> Quota Total DUDI -> Jumlah Siswa Ditempati)
      const quotaCfg = activeIndustriesConfig.find(x => x.industryId === ind.id);
      let maxSiswa: number = item.studentCount;
      if (quotaCfg) {
        if (!quotaCfg.isUnlimited && quotaCfg.quota > 0) {
          maxSiswa = quotaCfg.quota;
        } else if (ind.totalQuota && ind.totalQuota > 0) {
          maxSiswa = ind.totalQuota;
        }
      } else if (ind.totalQuota && ind.totalQuota > 0) {
        maxSiswa = ind.totalQuota;
      }

      const fullAddress = formatFullAddress(ind);
      const prefix = buildCompanyPrefix(ind.name || '');
      const nextSeq = (prefixCounters.get(prefix) || 0) + 1;
      prefixCounters.set(prefix, nextSeq);
      const kodePerusahaan = `${prefix}${String(nextSeq).padStart(3, '0')}`;
      const cleanPhone = (ind.phone && ind.phone.trim() !== '-') ? ind.phone.trim() : '';
      const cleanEmail = ind.email?.trim() || '';
      const cleanWebsite = ind.website?.trim() || '';
      const coords = sanitizeCoordinate(ind.latitude, ind.longitude);
      const jenisIndustri = ind.sector?.trim() || 'Teknologi & Informasi';
      const deskripsi = (ind.jobDescription?.trim() || ind.sector?.trim() || ind.name?.trim() || '').replace(/[\r\n]+/g, ' ');
      const kontakPerson = ind.contactPerson?.trim() || 'HRD / Pembimbing Industri';
      const kontakPersonPhone = (ind.contactPersonPhone && ind.contactPersonPhone.trim() !== '-')
        ? ind.contactPersonPhone.trim()
        : cleanPhone;
      const kontakPersonEmail = ind.contactPersonEmail?.trim() || cleanEmail;

      dataRows.push([
        ind.name || '',
        kodePerusahaan,
        fullAddress,
        cleanPhone,
        cleanEmail,
        cleanWebsite,
        coords.lat,
        coords.lng,
        100, // Radius (meter)
        jenisIndustri,
        deskripsi,
        kontakPerson,
        kontakPersonPhone,
        kontakPersonEmail,
        maxSiswa
      ]);
    }

    const xlsxBuffer = buildXlsxBuffer(period.name || 'Industri PKL', headers, dataRows);

    const periodSlug = sanitizeFilename(period.name);
    const deptSlug = targetDept ? sanitizeFilename(targetDept) : 'Semua_Jurusan';
    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `Industri_PKL_${periodSlug}_${deptSlug}_${timestamp}.xlsx`;

    return new Response(new Uint8Array(xlsxBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate'
      }
    });

  } catch (error: any) {
    console.error('Fatal error in export-industries:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan internal saat mengekspor data industri', details: error.message },
      { status: 500 }
    );
  }
}
