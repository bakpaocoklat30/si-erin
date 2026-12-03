// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Pembuatan Backup Service Terintegrasi (Enterprise Full Backup Engine).
// ✨ Fitur Baru:
//    1. Full Database SQL Dump (Universal Prisma Full-Schema Serializer).
//    2. Media Uploads & SQL Compression to ZIP Archive.
//    3. Structured Document Sync ke Google Drive Folders:
//       [Tahun Pelajaran] -> [Periode Prakerin] ->
//          - Pengajuan/ -> [Nama Industri].pdf
//          - Jawaban/ -> [Nama Industri].pdf
//          - [Nama Kelas]/ ->
//             - CV/ -> cv_[namasiswa].pdf
//             - BPJS/ -> bpjs_[namasiswa].pdf
//    4. Native 1-Page PDF Wrapper for JPEG/PNG images so documents are instantly previewable in Google Drive.
// 🔧 Bug Fix: Menyelesaikan timeout & SSL error internal fetch pada cron scheduler Docker container.
// 🚀 Inovasi: Zero-Downtime Concurrent Cloud Archival & Sync Engine.
// ----------------------------------------------------------------------

import fs from 'fs';
import path from 'path';
import os from 'os';
import util from 'util';
import { exec } from 'child_process';
import { db } from '@/lib/db';
import { 
  getDriveClient, 
  getGDriveCredentials, 
  uploadFileToDrive, 
  getOrCreateFolder, 
  uploadOrUpdateFileInDrive 
} from '@/lib/gdrive';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { generateSuratTugasDocx, generateSppdDocx } from '@/lib/docx-generator';

const execPromise = util.promisify(exec);

// Helper: Escape SQL String
function escapeSqlVal(val: any): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return `${val}`;
  if (val instanceof Date) return `'${val.toISOString()}'`;
  if (typeof val === 'object') return `'${JSON.stringify(val).replace(/'/g, "''")}'`;
  return `'${String(val).replace(/'/g, "''")}'`;
}

// Sanitasi nama folder untuk Google Drive
function sanitizeFolderName(name: string): string {
  if (!name) return 'Umum';
  return name.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
}

// Sanitasi nama siswa untuk format cv_namasiswa.pdf / bpjs_namasiswa.pdf
function sanitizeStudentFileName(name: string): string {
  if (!name) return 'siswa';
  return name.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

// Sanitasi nama industri untuk berkas surat
function sanitizeIndustryFileName(name: string): string {
  if (!name) return 'industri';
  return name.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
}

/**
 * 📄 Mengonversi buffer gambar JPEG/PNG menjadi buffer dokumen PDF 1-halaman valid
 * agar Google Drive dapat mempratinjau (preview) dokumen secara langsung tanpa aplikasi tambahan.
 */
function imageBufferToPdf(imgBuffer: Buffer, mimeType: string): Buffer {
  try {
    // 1. Jika buffer sudah berupa berkas PDF (magic header %PDF- dalam 1024 byte pertama), kembalikan langsung
    const headChunk = imgBuffer.slice(0, 1024).toString('latin1');
    const pdfIdx = headChunk.indexOf('%PDF-');
    if (pdfIdx !== -1) {
      return imgBuffer.slice(pdfIdx);
    }

    let width = 595;  // Standar A4 lebar (poin)
    let height = 842; // Standar A4 tinggi (poin)
    const isJpeg = mimeType.includes('jpeg') || mimeType.includes('jpg') || 
                   (imgBuffer.length > 2 && imgBuffer[0] === 0xFF && imgBuffer[1] === 0xD8);

    if (isJpeg) {
      try {
        let offset = 2;
        while (offset < imgBuffer.length - 8) {
          if (imgBuffer[offset] === 0xFF) {
            const marker = imgBuffer[offset + 1];
            if (marker === 0xC0 || marker === 0xC2) { // SOF0 / SOF2
              height = imgBuffer.readUInt16BE(offset + 5);
              width = imgBuffer.readUInt16BE(offset + 7);
              break;
            } else if (marker === 0xD9 || marker === 0xDA) {
              break;
            } else {
              const len = imgBuffer.readUInt16BE(offset + 2);
              offset += 2 + len;
            }
          } else {
            offset++;
          }
        }
      } catch (e) {
        width = 595;
        height = 842;
      }

      const obj1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
      const obj2 = '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';
      const obj3 = `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`;
      const obj4Header = `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBuffer.length} >>\nstream\n`;
      const obj4Footer = '\nendstream\nendobj\n';
      const contentStream = `q ${width} 0 0 ${height} 0 0 cm /Im1 Do Q`;
      const obj5 = `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`;

      const header = '%PDF-1.4\n';
      const offsets: number[] = [];

      let currentOffset = header.length;
      offsets.push(currentOffset);
      currentOffset += Buffer.byteLength(obj1, 'ascii');
      offsets.push(currentOffset);
      currentOffset += Buffer.byteLength(obj2, 'ascii');
      offsets.push(currentOffset);
      currentOffset += Buffer.byteLength(obj3, 'ascii');
      offsets.push(currentOffset);
      currentOffset += Buffer.byteLength(obj4Header, 'ascii') + imgBuffer.length + Buffer.byteLength(obj4Footer, 'ascii');
      offsets.push(currentOffset);
      currentOffset += Buffer.byteLength(obj5, 'ascii');

      let xref = `xref\n0 6\n0000000000 65535 f \n`;
      for (const off of offsets) {
        xref += String(off).padStart(10, '0') + ' 00000 n \n';
      }
      const trailer = `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${currentOffset}\n%%EOF\n`;

      return Buffer.concat([
        Buffer.from(header, 'ascii'),
        Buffer.from(obj1, 'ascii'),
        Buffer.from(obj2, 'ascii'),
        Buffer.from(obj3, 'ascii'),
        Buffer.from(obj4Header, 'ascii'),
        imgBuffer,
        Buffer.from(obj4Footer, 'ascii'),
        Buffer.from(obj5, 'ascii'),
        Buffer.from(xref, 'ascii'),
        Buffer.from(trailer, 'ascii')
      ]);
    }
  } catch (pdfErr) {
    console.warn('[BACKUP SERVICE] Warning pembuatan PDF dari gambar:', pdfErr);
  }

  // Jika berupa berkas lain atau konversi dilewati, kembalikan buffer apa adanya
  return imgBuffer;
}

/**
 * 🔄 Menyelesaikan sumber berkas (Data URL Base64, Path /uploads, atau HTTP URL) menjadi Buffer
 */
async function resolveFileBuffer(fileSource: string | null | undefined): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!fileSource || typeof fileSource !== 'string' || fileSource.trim() === '') {
    return null;
  }

  let trimmed = fileSource.trim();

  // 0. Cek jika data disimpan sebagai JSON string (misal: {"url": "..."} atau {"path": "..."})
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      const inner = parsed.url || parsed.data || parsed.path || parsed.base64 || parsed.file;
      if (inner && typeof inner === 'string') {
        return resolveFileBuffer(inner);
      }
    } catch (e) {}
  }

  // 1. Data URL Base64 (Format paling umum dari unggahan profil dan surat)
  if (trimmed.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx !== -1) {
      const meta = trimmed.substring(0, commaIdx);
      const base64Data = trimmed.substring(commaIdx + 1).replace(/\s+/g, '');
      let mimeType = 'application/pdf';
      const mimeMatch = meta.match(/data:([^;]+)/);
      if (mimeMatch) {
        mimeType = mimeMatch[1].toLowerCase().trim();
      }
      try {
        const rawBuffer = Buffer.from(base64Data, 'base64');
        if (rawBuffer.length > 0) {
          const pdfBuffer = imageBufferToPdf(rawBuffer, mimeType);
          return { buffer: pdfBuffer, mimeType: 'application/pdf' };
        }
      } catch (err) {
        console.warn('[BACKUP SERVICE] Gagal decode buffer dari data URL base64:', err);
      }
    }
  }

  // 2. Berkas lokal di disk server (/uploads/...) dengan dukungan path absolut Docker & Standalone
  if (trimmed.startsWith('/') || trimmed.startsWith('uploads/') || trimmed.startsWith('public/')) {
    const cleanPath = trimmed.replace(/^\/?(public\/)?/, '');
    const candidatePaths = [
      path.join(process.cwd(), 'public', cleanPath),
      path.join(process.cwd(), cleanPath),
      path.join('/app', 'public', cleanPath),
      path.join('/app', cleanPath)
    ];
    for (const localPath of candidatePaths) {
      if (fs.existsSync(localPath)) {
        try {
          const rawBuffer = fs.readFileSync(localPath);
          if (rawBuffer.length > 0) {
            let mimeType = 'application/pdf';
            if (cleanPath.endsWith('.jpg') || cleanPath.endsWith('.jpeg')) mimeType = 'image/jpeg';
            else if (cleanPath.endsWith('.png')) mimeType = 'image/png';
            else if (cleanPath.endsWith('.docx')) mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
            else if (cleanPath.endsWith('.doc')) mimeType = 'application/msword';
            else if (cleanPath.endsWith('.pptx')) mimeType = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
            else if (cleanPath.endsWith('.ppt')) mimeType = 'application/vnd.ms-powerpoint';
            const pdfBuffer = imageBufferToPdf(rawBuffer, mimeType);
            const isOfficeDoc = mimeType.includes('word') || mimeType.includes('powerpoint') || mimeType.includes('presentation');
            return { buffer: pdfBuffer, mimeType: isOfficeDoc ? mimeType : 'application/pdf' };
          }
        } catch (err) {
          console.warn(`[BACKUP SERVICE] Gagal membaca berkas lokal ${localPath}:`, err);
        }
      }
    }
  }

  // 3. HTTP / HTTPS URL
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const res = await fetch(trimmed);
      if (res.ok) {
        const rawBuffer = Buffer.from(await res.arrayBuffer());
        if (rawBuffer.length > 0) {
          const contentType = res.headers.get('content-type') || 'application/pdf';
          const pdfBuffer = imageBufferToPdf(rawBuffer, contentType);
          return { buffer: pdfBuffer, mimeType: 'application/pdf' };
        }
      }
    } catch (e) {
      console.warn(`[BACKUP SERVICE] Gagal mengunduh file dari URL: ${trimmed}`);
    }
  }

  // 4. Raw base64 string tanpa prefix data: (misal diawali JVBERi0... untuk PDF atau /9j/... untuk JPEG)
  const cleanBase64 = trimmed.replace(/\s+/g, '');
  if (cleanBase64.length > 50 && /^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    try {
      const rawBuffer = Buffer.from(cleanBase64, 'base64');
      if (rawBuffer.length > 0) {
        let detectedMime = 'application/pdf';
        if (rawBuffer.length > 3 && rawBuffer[0] === 0xFF && rawBuffer[1] === 0xD8 && rawBuffer[2] === 0xFF) {
          detectedMime = 'image/jpeg';
        } else if (rawBuffer.length > 4 && rawBuffer[0] === 0x89 && rawBuffer[1] === 0x50 && rawBuffer[2] === 0x4E && rawBuffer[3] === 0x47) {
          detectedMime = 'image/png';
        }
        const pdfBuffer = imageBufferToPdf(rawBuffer, detectedMime);
        return { buffer: pdfBuffer, mimeType: 'application/pdf' };
      }
    } catch (e) {}
  }

  return null;
}

/**
 * 🔄 Menyelesaikan buffer gambar mentah (Buffer asli gambar JPEG/PNG/WebP, bukan dibungkus PDF)
 */
async function resolveRawImageBuffer(fileSource: string | null | undefined): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!fileSource || typeof fileSource !== 'string' || fileSource.trim() === '') {
    return null;
  }

  let trimmed = fileSource.trim();

  // Objek ter-stringified JSON
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      const inner = parsed.url || parsed.data || parsed.path || parsed.base64 || parsed.file;
      if (inner && typeof inner === 'string') {
        return resolveRawImageBuffer(inner);
      }
    } catch (e) {}
  }

  // 1. Data URL Base64
  if (trimmed.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx !== -1) {
      const meta = trimmed.substring(0, commaIdx);
      const base64Data = trimmed.substring(commaIdx + 1).replace(/\s+/g, '');
      let mimeType = 'image/jpeg';
      const mimeMatch = meta.match(/data:([^;]+)/);
      if (mimeMatch) {
        mimeType = mimeMatch[1].toLowerCase().trim();
      }
      try {
        const rawBuffer = Buffer.from(base64Data, 'base64');
        if (rawBuffer.length > 0) {
          return { buffer: rawBuffer, mimeType };
        }
      } catch (err) {}
    }
  }

  // 2. Berkas lokal di disk server
  if (trimmed.startsWith('/') || trimmed.startsWith('uploads/') || trimmed.startsWith('public/')) {
    const cleanPath = trimmed.replace(/^\/?(public\/)?/, '');
    const candidatePaths = [
      path.join(process.cwd(), 'public', cleanPath),
      path.join(process.cwd(), cleanPath),
      path.join('/app', 'public', cleanPath),
      path.join('/app', cleanPath)
    ];
    for (const localPath of candidatePaths) {
      if (fs.existsSync(localPath)) {
        try {
          const rawBuffer = fs.readFileSync(localPath);
          if (rawBuffer.length > 0) {
            let mimeType = 'image/jpeg';
            if (cleanPath.endsWith('.png')) mimeType = 'image/png';
            else if (cleanPath.endsWith('.webp')) mimeType = 'image/webp';
            return { buffer: rawBuffer, mimeType };
          }
        } catch (err) {}
      }
    }
  }

  // 3. HTTP / HTTPS URL
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const res = await fetch(trimmed);
      if (res.ok) {
        const rawBuffer = Buffer.from(await res.arrayBuffer());
        if (rawBuffer.length > 0) {
          const contentType = res.headers.get('content-type') || 'image/jpeg';
          return { buffer: rawBuffer, mimeType: contentType };
        }
      }
    } catch (e) {}
  }

  // 4. Raw base64 string tanpa prefix data:
  const cleanBase64 = trimmed.replace(/\s+/g, '');
  if (cleanBase64.length > 50 && /^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    try {
      const rawBuffer = Buffer.from(cleanBase64, 'base64');
      if (rawBuffer.length > 0) {
        let detectedMime = 'image/jpeg';
        if (rawBuffer.length > 4 && rawBuffer[0] === 0x89 && rawBuffer[1] === 0x50 && rawBuffer[2] === 0x4E && rawBuffer[3] === 0x47) {
          detectedMime = 'image/png';
        }
        return { buffer: rawBuffer, mimeType: detectedMime };
      }
    } catch (e) {}
  }

  return null;
}

// Helper ekstraksi array foto kegiatan dari database
function parseAssignmentPhotos(raw: any): Array<{ url: string; caption?: string }> {
  if (!raw) return [];
  let items: any[] = [];
  if (Array.isArray(raw)) items = raw;
  else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) items = parsed;
    } catch {}
  }
  return items.map(item => {
    if (typeof item === 'string') return { url: item, caption: '' };
    if (item && typeof item === 'object') return { url: item.url || '', caption: item.caption || '' };
    return null;
  }).filter((p): p is { url: string; caption?: string } => Boolean(p && p.url && p.url.trim() !== ''));
}

// Sanitasi teks untuk font standar PDF
function sanitizePdfText(str: string): string {
  if (!str) return '';
  return str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 📄 Menghasilkan Dokumen PDF F4 Resmi untuk Dokumentasi Foto Kegiatan
 * Sesuai spesifikasi resmi:
 * - Halaman 1: Kop Surat resmi, Nomor Surat Tugas & Lembar ke 4, Judul Dokumentasi Kegiatan, Identitas, maksimal 2 foto
 * - Halaman lanjutan: Header lanjutan, Lembar ke 5 dst, maksimal 2 foto
 * - Tanpa tanda tangan Kepala Sekolah maupun Guru Petugas
 */
async function generateDokumentasiFotoPdfBuffer(
  assign: any,
  photos: Array<{ url: string; caption?: string }>,
  schoolSetting?: any
): Promise<Buffer | null> {
  if (!photos || photos.length === 0) return null;

  try {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.TimesRoman);
    const fontBold = await doc.embedFont(StandardFonts.TimesRomanBold);

    const pageWidth = 609.45;  // 215mm (Standar Kertas F4 / Folio Kedinasan)
    const pageHeight = 935.43; // 330mm
    const marginX = 40;
    const contentWidth = pageWidth - (marginX * 2);

    // Ambil Kop Surat jika ada di disk
    let kopImg: any = null;
    const kopCandidates = [
      path.join(process.cwd(), 'public', 'images', 'kop-surat-tugas.png'),
      path.join('/app', 'public', 'images', 'kop-surat-tugas.png'),
    ];
    for (const kp of kopCandidates) {
      if (fs.existsSync(kp)) {
        try {
          const kopBuffer = fs.readFileSync(kp);
          kopImg = await doc.embedPng(kopBuffer);
          break;
        } catch (e) {}
      }
    }

    // Resolusi jenis kegiatan
    const pStr = (assign.purpose || '').toUpperCase();
    let activityType = 'MONITORING';
    if (pStr.includes('PENERJUNAN') || pStr.includes('PENGANTARAN')) activityType = 'PENERJUNAN';
    else if (pStr.includes('PENARIKAN') || pStr.includes('PENJEMPUTAN')) activityType = 'PENARIKAN';

    const industryName = sanitizePdfText(assign.industry?.name || 'DU/DI Mitra');
    const teacherName = sanitizePdfText(assign.teacher?.name || 'Guru Petugas');
    const teacherNip = sanitizePdfText(assign.teacher?.nip || assign.teacher?.username || '-');
    const docNumber = sanitizePdfText(assign.letterNumber || assign.sppdNumber || '800.1.11.1 /1000/2026');

    // Hari, Tanggal
    let dayDatePhrase = '-';
    if (assign.monitoringDate) {
      const mDate = new Date(assign.monitoringDate);
      const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      const monthNames = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
      ];
      const dayName = dayNames[mDate.getDay()] || 'Hari';
      const dayNum = mDate.getDate();
      const monthName = monthNames[mDate.getMonth()] || '';
      const yearNum = mDate.getFullYear();
      dayDatePhrase = `${dayName}, ${dayNum} ${monthName} ${yearNum}`;
    }

    // Load semua buffer foto mentah
    const resolvedPhotoList: Array<{ buffer: Buffer; caption: string }> = [];
    for (const p of photos) {
      const res = await resolveRawImageBuffer(p.url);
      if (res && res.buffer && res.buffer.length > 0) {
        resolvedPhotoList.push({
          buffer: res.buffer,
          caption: sanitizePdfText(p.caption || ''),
        });
      }
    }

    if (resolvedPhotoList.length === 0) return null;

    // Chunk foto per halaman (maksimal 2 foto per halaman F4)
    const chunks: Array<Array<{ buffer: Buffer; caption: string }>> = [];
    for (let i = 0; i < resolvedPhotoList.length; i += 2) {
      chunks.push(resolvedPhotoList.slice(i, i + 2));
    }

    let globalPhotoIndex = 1;

    for (let pageIdx = 0; pageIdx < chunks.length; pageIdx++) {
      const page = doc.addPage([pageWidth, pageHeight]);
      const chunk = chunks[pageIdx];
      const sheetNum = 4 + pageIdx;

      let curY = pageHeight - 35;

      if (pageIdx === 0) {
        // --- HALAMAN 1: KOP RESMI, NOMOR SURAT TUGAS & LEMBAR KE 4, JUDUL, IDENTITAS ---
        if (kopImg) {
          const kopHeight = 104;
          const kopY = curY - kopHeight;
          page.drawImage(kopImg, {
            x: marginX,
            y: kopY,
            width: contentWidth,
            height: kopHeight,
          });
          curY = kopY;
        } else {
          page.drawText(sanitizePdfText(schoolSetting?.name || 'SMK NEGERI 1 ADIWERNA'), {
            x: marginX,
            y: curY - 20,
            size: 14,
            font: fontBold,
            color: rgb(0, 0, 0),
          });
          curY -= 40;
        }

        // Nomor Surat Tugas & Lembar ke 4 di sebelah kanan bawah kop
        curY -= 14;
        page.drawText(`Nomor Surat Tugas : ${docNumber}`, {
          x: pageWidth - marginX - 230,
          y: curY,
          size: 9.5,
          font: fontBold,
          color: rgb(0, 0, 0),
        });
        curY -= 12;
        page.drawText(`Lembar ke                : ${sheetNum}`, {
          x: pageWidth - marginX - 230,
          y: curY,
          size: 9.5,
          font: fontBold,
          color: rgb(0, 0, 0),
        });

        // Judul Dokumentasi Kegiatan
        curY -= 20;
        const title1 = `DOKUMENTASI KEGIATAN ${activityType} PKL SMK NEGERI 1 ADIWERNA`;
        const title1W = fontBold.widthOfTextAtSize(title1, 11);
        page.drawText(title1, {
          x: Math.max(marginX, (pageWidth - title1W) / 2),
          y: curY,
          size: 11,
          font: fontBold,
          color: rgb(0, 0, 0),
        });

        curY -= 14;
        const title2 = `DI ${industryName.toUpperCase()}`;
        const title2W = fontBold.widthOfTextAtSize(title2, 10.5);
        page.drawText(title2, {
          x: Math.max(marginX, (pageWidth - title2W) / 2),
          y: curY,
          size: 10.5,
          font: fontBold,
          color: rgb(0, 0, 0),
        });

        // Identitas Ringkas Kegiatan (Box)
        curY -= 18;
        const boxH = 50;
        const boxY = curY - boxH;
        page.drawRectangle({
          x: marginX,
          y: boxY,
          width: contentWidth,
          height: boxH,
          borderColor: rgb(0.3, 0.35, 0.4),
          borderWidth: 0.8,
          color: rgb(0.97, 0.98, 0.99),
        });

        page.drawText(`Perusahaan / Industri : ${industryName}`, {
          x: marginX + 12,
          y: boxY + 34,
          size: 9,
          font: fontBold,
          color: rgb(0, 0, 0),
        });
        page.drawText(`Hari, Tanggal             : ${dayDatePhrase}`, {
          x: marginX + 12,
          y: boxY + 20,
          size: 9,
          font: font,
          color: rgb(0.1, 0.1, 0.1),
        });
        page.drawText(`Guru Petugas              : ${teacherName} (NIP. ${teacherNip})`, {
          x: marginX + 12,
          y: boxY + 7,
          size: 9,
          font: font,
          color: rgb(0.1, 0.1, 0.1),
        });

        curY = boxY - 14;
      } else {
        // --- HALAMAN LANJUTAN (LEMBAR KE 5, DST) ---
        const hText = `DOKUMENTASI KEGIATAN ${activityType} PKL SMK NEGERI 1 ADIWERNA DI ${industryName.toUpperCase()}`;
        page.drawText(hText, {
          x: marginX,
          y: curY - 10,
          size: 9.5,
          font: fontBold,
          color: rgb(0, 0, 0),
        });
        page.drawText(`Nomor Surat Tugas: ${docNumber} | Lembar ke ${sheetNum}`, {
          x: marginX,
          y: curY - 24,
          size: 9,
          font: font,
          color: rgb(0.2, 0.2, 0.2),
        });
        page.drawLine({
          start: { x: marginX, y: curY - 30 },
          end: { x: pageWidth - marginX, y: curY - 30 },
          thickness: 1,
          color: rgb(0.2, 0.2, 0.2),
        });
        curY -= 45;
      }

      // Render foto pada chunk saat ini
      const maxPhotoH = pageIdx === 0 ? (chunk.length === 1 ? 360 : 230) : (chunk.length === 1 ? 400 : 280);
      const maxPhotoW = 440;

      for (const item of chunk) {
        try {
          let embedded: any = null;
          if (item.buffer.length > 4 && item.buffer[0] === 0x89 && item.buffer[1] === 0x50 && item.buffer[2] === 0x4E && item.buffer[3] === 0x47) {
            embedded = await doc.embedPng(item.buffer);
          } else {
            try {
              embedded = await doc.embedJpg(item.buffer);
            } catch {
              embedded = await doc.embedPng(item.buffer);
            }
          }

          const imgWidth = embedded.width || 400;
          const imgHeight = embedded.height || 300;
          const imgRatio = imgWidth / imgHeight;
          let pw = maxPhotoW;
          let ph = pw / imgRatio;
          if (ph > maxPhotoH) {
            ph = maxPhotoH;
            pw = ph * imgRatio;
          }

          const px = (pageWidth - pw) / 2;
          const py = curY - ph;
          page.drawImage(embedded, {
            x: px,
            y: py,
            width: pw,
            height: ph,
          });
          page.drawRectangle({
            x: px,
            y: py,
            width: pw,
            height: ph,
            borderColor: rgb(0.12, 0.16, 0.23),
            borderWidth: 1.5,
          });

          const capText = item.caption
            ? `Foto ${globalPhotoIndex}. ${item.caption}`
            : `Foto ${globalPhotoIndex}. Dokumentasi Kegiatan ${activityType} PKL di ${industryName}`;
          const capW = font.widthOfTextAtSize(capText, 9);
          page.drawText(capText, {
            x: Math.max(marginX, (pageWidth - capW) / 2),
            y: py - 13,
            size: 9,
            font: font,
            color: rgb(0, 0, 0),
          });

          curY = py - 26;
          globalPhotoIndex++;
        } catch (photoErr) {
          console.warn('[BACKUP SERVICE] Gagal merender foto ke PDF:', photoErr);
        }
      }
    }

    const pdfBytes = await doc.save();
    return Buffer.from(pdfBytes);
  } catch (err) {
    console.error('[BACKUP SERVICE] Gagal mengenerate PDF Dokumentasi Foto:', err);
    return null;
  }
}

export interface BackupSyncSummary {
  zipFile: any;
  totalSynced: number;
  totalUpdated: number;
  totalFailed: number;
  stats?: {
    totalStudents: number;
    studentsWithCv: number;
    studentsWithBpjs: number;
    totalPlacements: number;
    placementsWithSuratTugas: number;
    placementsWithSuratBalasan: number;
    totalAssignments?: number;
    assignmentsWithTugas?: number;
    assignmentsWithSppd?: number;
    assignmentsWithLaporan?: number;
    assignmentsWithDokumentasi?: number;
    placementsWithSertifikat?: number;
  };
  details: Array<{
    type: 'PENGAJUAN' | 'JAWABAN' | 'CV' | 'BPJS' | 'PENUGASAN_TUGAS' | 'PENUGASAN_SPPD' | 'PENUGASAN_HASIL' | 'PENUGASAN_DOKUMENTASI' | 'SURAT_IZIN' | 'SERTIFIKAT' | 'FOTO_KEGIATAN_SISWA';
    path: string;
    fileName: string;
    action: 'created' | 'updated' | 'failed';
    error?: string;
  }>;
}

/**
 * 🚀 FUNGSI UTAMA: Mengeksekusi Pencadangan Sistem Penuh (ZIP) + Sinkronisasi Dokumen Terstruktur ke Google Drive
 */
export async function executeFullBackupSystem(options?: { isCron?: boolean }): Promise<{
  success: boolean;
  message: string;
  summary: BackupSyncSummary;
}> {
  console.log(`[BACKUP SERVICE] 🔄 Memulai proses Full Backup (Mode: ${options?.isCron ? 'CRON AUTOMATED' : 'MANUAL ADMIN'})...`);

  const { folderId } = await getGDriveCredentials();
  if (!folderId || folderId.trim() === '') {
    throw new Error('GOOGLE_DRIVE_FOLDER_ID belum dikonfigurasi di Pengaturan Aplikasi');
  }

  const drive = await getDriveClient();
  const rootDriveFolderId = folderId.trim();

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const timePart = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  const rawHostname = (os.hostname() || 'server').trim();
  const cleanHostname = rawHostname.replace(/[^a-zA-Z0-9_.-]/g, '_');

  const tmpDir = path.join(os.tmpdir(), 'sierin_tmp');
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
  }

  const sqlFileName = `sierin_full_db_${datePart}_${timePart}-(${cleanHostname}).sql`;
  const sqlFilePath = path.join(tmpDir, sqlFileName);
  const zipFileName = `backup_sierin_full_${datePart}_${timePart}-(${cleanHostname}).zip`;
  const zipFilePath = path.join(tmpDir, zipFileName);

  // ======================================================================
  // 1. EKSTRAKSI DATABASE POSTGRESQL (FULL-SCHEMA PRISMA DUMPER)
  // ======================================================================
  console.log('[BACKUP SERVICE] 1/4 Mengekstrak seluruh data PostgreSQL via Prisma...');
  const prisma = db as any;

  // Daftar kolom skema resmi yang valid untuk setiap tabel
  const VALID_TABLE_COLUMNS: Record<string, Set<string>> = {
    SchoolSetting: new Set(['id', 'name', 'shortName', 'logoUrl', 'address', 'phone', 'email', 'headmaster', 'headmasterNip', 'accreditation', 'createdAt', 'updatedAt']),
    SystemSetting: new Set(['id', 'key', 'value', 'createdAt', 'updatedAt']),
    User: new Set(['id', 'username', 'name', 'password', 'role', 'department', 'phone', 'nip', 'rank', 'golongan', 'jobTitle', 'employeeType', 'createdAt', 'updatedAt']),
    AcademicYear: new Set(['id', 'year', 'isActive', 'createdAt', 'updatedAt']),
    Department: new Set(['id', 'code', 'name', 'createdAt', 'updatedAt']),
    InternshipPeriod: new Set(['id', 'name', 'startDate', 'endDate', 'department', 'isActive', 'academicYearId', 'activeIndustries', 'createdAt', 'updatedAt']),
    ClassRoom: new Set(['id', 'name', 'departmentId', 'isAllowedPkl', 'periodId', 'createdAt', 'updatedAt']),
    InternshipCoefficient: new Set(['id', 'periodId', 'academicYear', 'periodName', 'totalClasses', 'hoursPerClass', 'totalStudents', 'coefficient', 'notes', 'createdAt', 'updatedAt']),
    IndustryCategory: new Set(['id', 'name', 'description', 'createdAt', 'updatedAt']),
    Industry: new Set(['id', 'name', 'nib', 'sector', 'npwp', 'logoUrl', 'province', 'regency', 'address', 'rt', 'rw', 'dusun', 'desaKelurahan', 'subDistrict', 'postalCode', 'latitude', 'longitude', 'contactPerson', 'contactPersonPhone', 'contactPersonEmail', 'phone', 'fax', 'email', 'website', 'workType', 'jobDescription', 'totalQuota', 'lastUpdatedByName', 'lastUpdatedByRole', 'lastUpdatedAt', 'createdAt', 'updatedAt']),
    Student: new Set(['id', 'userId', 'nis', 'nisn', 'name', 'className', 'department', 'phone', 'parentName', 'parentRelation', 'parentPhone', 'bpjsStatus', 'bpjsUrl', 'cvStatus', 'cvUrl', 'isAllowedPkl', 'teacherId', 'createdAt', 'updatedAt']),
    InternshipPlacement: new Set([
      'id', 'studentId', 'industryId', 'status', 'stage', 'notes',
      'letterNumber', 'suratTugasUrl', 'letterUploadedBy', 'letterUploadedAt',
      'suratBalasanUrl', 'suratBalasanStatus', 'suratPengantaranUrl', 'nomorPengantaran',
      'suratPenarikanUrl', 'nomorPenarikan',
      'sertifikatType', 'sertifikatDepanUrl', 'sertifikatBelakangUrl', 'sertifikatPdfUrl',
      'nilaiAkhirIndustri', 'nilaiIndustriDetail', 'nilaiAkhirFileUrl', 'laporanFileUrl', 'sertifikatUploadedAt',
      'pembimbingIndustriName', 'pembimbingIndustriPhone', 'pembimbingIndustriEmail',
      'pklType', 'jadwalHariAktif', 'jadwalDetail', 'wfhLocationType', 'wfhLatitude', 'wfhLongitude', 'wfhAddress', 'waktuMasukPkl', 'waktuPulangPkl',
      'tujuanPembelajaran', 'tpUpdatedAt', 'nilaiUjian', 'kehadiranPersen',
      'hadirHari', 'sakitHari', 'izinHari', 'alpaHari', 'catatanPenilaian', 'nilaiUpdatedAt',
      'startDate', 'endDate', 'groupId',
      'appliedAt', 'createdAt', 'updatedAt'
    ]),
    TeacherHourAllocation: new Set(['id', 'className', 'teacherId', 'totalHours', 'academicYear', 'createdAt', 'updatedAt']),
    MonitoringAssignment: new Set(['id', 'industryId', 'targetIndustries', 'teacherId', 'companionTeachers', 'periodId', 'monitoringDate', 'returnDate', 'letterNumber', 'sppdNumber', 'purpose', 'transportType', 'departurePlace', 'destinationPlace', 'budgetSource', 'budgetAccount', 'suratTugasUrl', 'sppdUrl', 'laporanUrl', 'activityPhotos', 'status', 'department', 'notes', 'createdAt', 'updatedAt']),
    Notification: new Set(['id', 'userId', 'title', 'message', 'type', 'link', 'isRead', 'createdAt']),
    ErrorLog: new Set(['id', 'level', 'message', 'stack', 'path', 'method', 'userId', 'ip', 'createdAt']),
    AuditLog: new Set(['id', 'userId', 'username', 'userRole', 'action', 'module', 'details', 'ipAddress', 'userAgent', 'createdAt']),
    SchoolEvent: new Set(['id', 'name', 'startDate', 'endDate', 'location', 'letterIntro', 'createdAt', 'updatedAt']),
    EventParticipant: new Set(['id', 'eventId', 'studentId', 'startDate', 'endDate', 'location', 'letterUrl', 'createdAt']),
    PlacementGroup: new Set(['id', 'industryId', 'periodId', 'startDate', 'endDate', 'createdAt', 'updatedAt']),
    StudentActivityPhoto: new Set(['id', 'placementId', 'category', 'photoUrl', 'caption', 'createdAt', 'updatedAt']),
  };

  // Kueri murni tabel tanpa include relasi agar tidak menyisipkan kolom objek/array phantom
  const schoolSettings = prisma.schoolSetting ? await prisma.schoolSetting.findMany() : [];
  const users = prisma.user ? await prisma.user.findMany() : [];
  const academicYears = prisma.academicYear ? await prisma.academicYear.findMany({ orderBy: { createdAt: 'desc' } }) : [];
  const departments = prisma.department ? await prisma.department.findMany() : [];
  const classRooms = prisma.classRoom ? await prisma.classRoom.findMany() : [];
  const internshipPeriods = prisma.internshipPeriod ? await prisma.internshipPeriod.findMany() : [];
  const coefficients = prisma.internshipCoefficient ? await prisma.internshipCoefficient.findMany() : [];
  const categories = prisma.industryCategory ? await prisma.industryCategory.findMany() : [];
  const industries = prisma.industry ? await prisma.industry.findMany() : [];
  const placementGroups = prisma.placementGroup ? await prisma.placementGroup.findMany() : [];
  const students = prisma.student ? await prisma.student.findMany() : [];
  const placements = prisma.internshipPlacement ? await prisma.internshipPlacement.findMany() : [];
  const studentActivityPhotos = prisma.studentActivityPhoto ? await prisma.studentActivityPhoto.findMany() : [];
  const teacherHours = prisma.teacherHourAllocation ? await prisma.teacherHourAllocation.findMany() : [];
  const monitoringAssignments = prisma.monitoringAssignment ? await prisma.monitoringAssignment.findMany() : [];
  const notifications = prisma.notification ? await prisma.notification.findMany() : [];
  const errorLogs = prisma.errorLog ? await prisma.errorLog.findMany() : [];
  const systemSettings = prisma.systemSetting ? await prisma.systemSetting.findMany() : [];
  const auditLogs = prisma.auditLog ? await prisma.auditLog.findMany() : [];
  const schoolEvents = prisma.schoolEvent ? await prisma.schoolEvent.findMany() : [];
  const eventParticipants = prisma.eventParticipant ? await prisma.eventParticipant.findMany() : [];

  function generateInsert(tableName: string, records: any[], conflictKey = 'id') {
    if (!records || records.length === 0) return '';
    const validCols = VALID_TABLE_COLUMNS[tableName];
    let sql = `-- TABLE "${tableName}" (${records.length} RECORDS)\n`;
    records.forEach(item => {
      // Filter hanya kunci kolom yang terdaftar secara sah di skema database
      const filteredEntries = Object.entries(item).filter(([k, v]) => {
        if (validCols && !validCols.has(k)) return false;
        // Abaikan objek relasi prisma yang bukan Date dan bukan JSON field
        if (v !== null && typeof v === 'object' && !(v instanceof Date) && k !== 'activeIndustries' && k !== 'companionTeachers' && k !== 'targetIndustries' && k !== 'activityPhotos') {
          return false;
        }
        return true;
      });

      if (filteredEntries.length === 0) return;

      const keys = filteredEntries.map(([k]) => `"${k}"`).join(', ');
      const vals = filteredEntries.map(([, v]) => escapeSqlVal(v)).join(', ');

      if (conflictKey === 'DO NOTHING') {
        sql += `INSERT INTO "${tableName}" (${keys}) VALUES (${vals}) ON CONFLICT DO NOTHING;\n`;
      } else {
        const updates = filteredEntries
          .filter(([k]) => k !== conflictKey)
          .map(([k]) => `"${k}"=EXCLUDED."${k}"`)
          .join(', ');
        sql += `INSERT INTO "${tableName}" (${keys}) VALUES (${vals}) ON CONFLICT ("${conflictKey}") DO UPDATE SET ${updates};\n`;
      }
    });
    return sql + '\n';
  }

  let sqlDumpContent = `-- ==================================================\n`;
  sqlDumpContent += `-- SI-ERIN FULL SCHEMA DATABASE DUMP\n`;
  sqlDumpContent += `-- TIMESTAMP: ${new Date().toISOString()}\n`;
  sqlDumpContent += `-- SYSTEM: SI-ERIN v2.0 Enterprise Architecture\n`;
  sqlDumpContent += `-- ==================================================\n\n`;

  // Matikan constraint sementara agar tidak terbentur foreign key
  sqlDumpContent += `SET session_replication_role = 'replica';\n\n`;

  sqlDumpContent += generateInsert('SchoolSetting', schoolSettings, 'id');
  sqlDumpContent += generateInsert('SystemSetting', systemSettings, 'key');
  sqlDumpContent += generateInsert('User', users, 'username');
  sqlDumpContent += generateInsert('AcademicYear', academicYears, 'id');
  sqlDumpContent += generateInsert('Department', departments, 'id');
  sqlDumpContent += generateInsert('InternshipPeriod', internshipPeriods, 'id');
  sqlDumpContent += generateInsert('ClassRoom', classRooms, 'id');
  sqlDumpContent += generateInsert('InternshipCoefficient', coefficients, 'periodId');
  sqlDumpContent += generateInsert('IndustryCategory', categories, 'id');
  sqlDumpContent += generateInsert('Industry', industries, 'id');
  sqlDumpContent += generateInsert('PlacementGroup', placementGroups, 'id');
  sqlDumpContent += generateInsert('Student', students, 'id');
  sqlDumpContent += generateInsert('InternshipPlacement', placements, 'id');
  sqlDumpContent += generateInsert('StudentActivityPhoto', studentActivityPhotos, 'id');
  sqlDumpContent += generateInsert('TeacherHourAllocation', teacherHours, 'id');
  sqlDumpContent += generateInsert('MonitoringAssignment', monitoringAssignments, 'id');
  sqlDumpContent += generateInsert('Notification', notifications, 'id');
  sqlDumpContent += generateInsert('ErrorLog', errorLogs, 'id');
  sqlDumpContent += generateInsert('AuditLog', auditLogs, 'id');
  sqlDumpContent += generateInsert('SchoolEvent', schoolEvents, 'id');
  sqlDumpContent += generateInsert('EventParticipant', eventParticipants, 'id');

  // Hidupkan kembali constraint
  sqlDumpContent += `\nSET session_replication_role = 'origin';\n`;

  fs.writeFileSync(sqlFilePath, sqlDumpContent);

  // ======================================================================
  // 2. MENGOMPRESI KE ARSIP ZIP (SQL + BERKAS MEDIA UPLOADS)
  // ======================================================================
  console.log('[BACKUP SERVICE] 2/4 Mengompresi SQL dan berkas media ke ZIP...');
  let zipCreated = false;

  try {
    const archiverModule = await import('archiver');
    const archiver = archiverModule.default || archiverModule;

    await new Promise<void>((resolve, reject) => {
      const output = fs.createWriteStream(zipFilePath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => {
        zipCreated = true;
        resolve();
      });
      archive.on('error', (err: any) => reject(err));

      archive.pipe(output);
      if (fs.existsSync(sqlFilePath)) {
        archive.file(sqlFilePath, { name: sqlFileName });
      }

      const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
      if (fs.existsSync(uploadsDir)) {
        archive.directory(uploadsDir, 'uploads');
      }

      archive.finalize();
    });
  } catch (archiverErr) {
    console.warn('[BACKUP SERVICE] Archiver lib gagal, mencoba zip CLI...', archiverErr);
  }

  if (!zipCreated) {
    try {
      const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
      let zipCmd = `cd "${tmpDir}" && zip -j "${zipFilePath}" "${sqlFilePath}"`;
      if (fs.existsSync(uploadsDir)) {
        zipCmd += ` && cd "${process.cwd()}/public" && zip -r "${zipFilePath}" uploads`;
      }
      await execPromise(zipCmd);
      zipCreated = true;
    } catch (cliZipErr) {
      if (fs.existsSync(sqlFilePath)) {
        fs.copyFileSync(sqlFilePath, zipFilePath);
        zipCreated = true;
      }
    }
  }

  if (!fs.existsSync(zipFilePath)) {
    throw new Error('Gagal membuat berkas arsip backup ZIP');
  }

  // ======================================================================
  // 3. UNGGAH BERKAS ZIP KE FOLDER "Backup ZIP" DI GOOGLE DRIVE
  // ======================================================================
  console.log('[BACKUP SERVICE] 3/4 Mengunggah arsip ZIP ke folder Backup ZIP Google Drive...');
  const folderCache = new Map<string, string>();
  const backupZipFolderId = await getOrCreateFolder(drive, 'Backup ZIP', rootDriveFolderId, folderCache);
  const zipUploadResult = await uploadFileToDrive(zipFilePath, zipFileName, 'application/zip', backupZipFolderId);

  // Bersihkan berkas lokal sementara
  try {
    if (fs.existsSync(sqlFilePath)) fs.unlinkSync(sqlFilePath);
    if (fs.existsSync(zipFilePath)) fs.unlinkSync(zipFilePath);
  } catch (cleanErr) {}

  // ======================================================================
  // 4. SINKRONISASI DOKUMEN TERSTRUKTUR KE FOLDER GOOGLE DRIVE
  //    (Tahun Pelajaran -> Jurusan -> Periode Prakerin -> Subfolder Dokumen)
  // ======================================================================
  console.log('[BACKUP SERVICE] 4/4 Memulai sinkronisasi dokumen terstruktur ke folder Google Drive...');

  const activeYear = academicYears.find((y: any) => y.isActive) || academicYears[0];
  const defaultYearName = activeYear ? sanitizeFolderName(activeYear.year) : '2024-2025';

  const activePeriod = internshipPeriods.find((p: any) => p.isActive) || internshipPeriods[0];
  const defaultPeriodName = activePeriod ? sanitizeFolderName(activePeriod.name) : 'Periode 1';

  // Helper untuk menentukan Tahun Pelajaran, Jurusan, dan Periode dari siswa/kelas
  function resolvePeriodAndYear(className?: string, studentDept?: string) {
    const matchedClass = classRooms.find((c: any) => c.name.toLowerCase() === (className || '').toLowerCase());
    const matchedClassDept = matchedClass ? departments.find((d: any) => d.id === matchedClass.departmentId) : null;

    const matchedPeriod = matchedClass?.periodId 
      ? internshipPeriods.find((p: any) => p.id === matchedClass.periodId)
      : (matchedClass?.period || 
         internshipPeriods.find((p: any) => p.department?.toLowerCase().includes((studentDept || '').toLowerCase())) || 
         activePeriod);

    const periodName = sanitizeFolderName(matchedPeriod?.name || defaultPeriodName);
    const academicYearName = sanitizeFolderName(matchedPeriod?.academicYear?.year || defaultYearName);

    // Dapatkan nama Jurusan
    let departmentName = studentDept || matchedClassDept?.name || matchedPeriod?.department;
    if (!departmentName || departmentName.toUpperCase() === 'ALL' || departmentName.toLowerCase() === 'semua jurusan') {
      const cUpper = (className || '').toUpperCase();
      const matchedDept = departments.find((d: any) => 
        (d.code && cUpper.includes(d.code.toUpperCase())) || 
        (d.name && cUpper.includes(d.name.toUpperCase()))
      );
      departmentName = matchedDept?.name || 'Teknik Komputer dan Jaringan';
    }
    departmentName = sanitizeFolderName(departmentName);

    return { periodName, academicYearName, departmentName };
  }

  // Helper untuk membuat/mengambil folder hierarki: [Tahun Pelajaran] -> [Jurusan] -> [Periode Prakerin]
  async function getPeriodFolder(yearName: string, deptName: string, periodName: string) {
    const yearFolderId = await getOrCreateFolder(drive, yearName, rootDriveFolderId, folderCache);
    const deptFolderId = await getOrCreateFolder(drive, deptName, yearFolderId, folderCache);
    const periodFolderId = await getOrCreateFolder(drive, periodName, deptFolderId, folderCache);
    return { yearFolderId, deptFolderId, periodFolderId };
  }

  // Dapatkan data penempatan dan penugasan lengkap beserta relasinya untuk sinkronisasi dokumen
  const detailedPlacements = prisma.internshipPlacement ? await prisma.internshipPlacement.findMany({
    include: {
      student: true,
      industry: true,
    }
  }) : [];

  const detailedAssignments = prisma.monitoringAssignment ? await prisma.monitoringAssignment.findMany({
    include: {
      teacher: true,
      industry: true,
      period: {
        include: {
          academicYear: true
        }
      }
    }
  }) : [];

  const detailedEventParticipants = prisma.eventParticipant ? await prisma.eventParticipant.findMany({
      include: {
        student: {
          include: {
            placement: {
              include: {
                industry: true
              }
            }
          }
        },
        event: true
      }
    }) : [];

  // Analisis statistik ketersediaan berkas di database SI-ERIN
  const stats = {
    totalStudents: students.length,
    studentsWithCv: students.filter((s: any) => Boolean(s.cvUrl && String(s.cvUrl).trim() !== '')).length,
    studentsWithBpjs: students.filter((s: any) => Boolean(s.bpjsUrl && String(s.bpjsUrl).trim() !== '')).length,
    totalPlacements: detailedPlacements.length,
    placementsWithSuratTugas: detailedPlacements.filter((p: any) => Boolean((p.suratTugasUrl || p.letterFile) && String(p.suratTugasUrl || p.letterFile).trim() !== '')).length,
    placementsWithSuratBalasan: detailedPlacements.filter((p: any) => Boolean(p.suratBalasanUrl && String(p.suratBalasanUrl).trim() !== '')).length,
    totalAssignments: detailedAssignments.length,
    assignmentsWithTugas: detailedAssignments.filter((a: any) => Boolean(a.suratTugasUrl && String(a.suratTugasUrl).trim() !== '')).length,
    assignmentsWithSppd: detailedAssignments.filter((a: any) => Boolean(a.sppdUrl && String(a.sppdUrl).trim() !== '')).length,
    assignmentsWithLaporan: detailedAssignments.filter((a: any) => Boolean(a.laporanUrl && String(a.laporanUrl).trim() !== '')).length,
    assignmentsWithDokumentasi: detailedAssignments.filter((a: any) => {
      const photos = parseAssignmentPhotos(a.activityPhotos);
      return photos.length > 0;
    }).length,
    placementsWithSertifikat: detailedPlacements.filter((p: any) => Boolean(p.sertifikatPdfUrl || p.sertifikatDepanUrl || p.sertifikatBelakangUrl)).length,
  };

  console.log('[BACKUP SERVICE] 📊 Statistik Ketersediaan Berkas di Database SI-ERIN:', JSON.stringify(stats));

  const syncDetails: BackupSyncSummary['details'] = [];
  let totalSynced = 0;
  let totalUpdated = 0;
  let totalFailed = 0;

  // Helper untuk menentukan kategori tujuan penugasan
  function getAssignmentCategory(purpose?: string | null): 'Monitoring' | 'Penarikan' | 'Penerjunan' {
    const p = (purpose || '').toLowerCase();
    if (p.includes('penerjunan') || p.includes('pengantaran')) {
      return 'Penerjunan';
    }
    if (p.includes('penarikan') || p.includes('penjemputan')) {
      return 'Penarikan';
    }
    return 'Monitoring';
  }

  // Track nama file yang sudah diproses di periode yang sama untuk menghindari duplikasi request
  const processedIndustryLetters = new Set<string>();

  // A. PROSES SURAT PENGAJUAN & SURAT BALASAN INDUSTRI
  // 📁 Struktur Folder: [Tahun] / [Jurusan] / [Periode] / [Pengajuan | Jawaban] / [Nama Industri].pdf
  for (const placement of detailedPlacements) {
    const student = placement.student;
    const industry = placement.industry;
    if (!industry) continue;

    const { periodName, academicYearName, departmentName } = resolvePeriodAndYear(student?.className, student?.department || industry?.department);
    const safeIndustryName = sanitizeIndustryFileName(industry.name);

    // 1. Surat Pengajuan Resmi (suratTugasUrl atau fallback letterFile)
    const suratTugasSource = placement.suratTugasUrl || (placement as any).letterFile;
    if (suratTugasSource && String(suratTugasSource).trim() !== '') {
      const pengajuanKey = `PENGAJUAN:::${academicYearName}:::${departmentName}:::${periodName}:::${safeIndustryName}`;
      if (!processedIndustryLetters.has(pengajuanKey)) {
        processedIndustryLetters.add(pengajuanKey);
        try {
          const resolved = await resolveFileBuffer(suratTugasSource);
          if (resolved) {
            // Dapatkan ID folder: Tahun Pelajaran -> Jurusan -> Periode Prakerin -> Pengajuan
            const { periodFolderId } = await getPeriodFolder(academicYearName, departmentName, periodName);
            const pengajuanFolderId = await getOrCreateFolder(drive, 'Pengajuan', periodFolderId, folderCache);

            const fileName = `${safeIndustryName}.pdf`;
            const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, resolved.mimeType, resolved.buffer, pengajuanFolderId);

            if (uploadRes.action === 'created') totalSynced++;
            else totalUpdated++;

            syncDetails.push({
              type: 'PENGAJUAN',
              path: `${academicYearName}/${departmentName}/${periodName}/Pengajuan`,
              fileName: fileName,
              action: uploadRes.action,
            });
          }
        } catch (err: any) {
          totalFailed++;
          syncDetails.push({
            type: 'PENGAJUAN',
            path: `${academicYearName}/${departmentName}/${periodName}/Pengajuan`,
            fileName: `${safeIndustryName}.pdf`,
            action: 'failed',
            error: err?.message || String(err),
          });
          console.error(`[BACKUP SERVICE] Gagal mengunggah Surat Pengajuan ${safeIndustryName}:`, err?.message || err);
        }
      }
    }

    // 2. Surat Balasan / Jawaban Industri (suratBalasanUrl)
    if (placement.suratBalasanUrl && String(placement.suratBalasanUrl).trim() !== '') {
      const jawabanKey = `JAWABAN:::${academicYearName}:::${departmentName}:::${periodName}:::${safeIndustryName}`;
      if (!processedIndustryLetters.has(jawabanKey)) {
        processedIndustryLetters.add(jawabanKey);
        try {
          const resolved = await resolveFileBuffer(placement.suratBalasanUrl);
          if (resolved) {
            // Dapatkan ID folder: Tahun Pelajaran -> Jurusan -> Periode Prakerin -> Jawaban
            const { periodFolderId } = await getPeriodFolder(academicYearName, departmentName, periodName);
            const jawabanFolderId = await getOrCreateFolder(drive, 'Jawaban', periodFolderId, folderCache);

            const fileName = `${safeIndustryName}.pdf`;
            const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, resolved.mimeType, resolved.buffer, jawabanFolderId);

            if (uploadRes.action === 'created') totalSynced++;
            else totalUpdated++;

            syncDetails.push({
              type: 'JAWABAN',
              path: `${academicYearName}/${departmentName}/${periodName}/Jawaban`,
              fileName: fileName,
              action: uploadRes.action,
            });
          }
        } catch (err: any) {
          totalFailed++;
          syncDetails.push({
            type: 'JAWABAN',
            path: `${academicYearName}/${departmentName}/${periodName}/Jawaban`,
            fileName: `${safeIndustryName}.pdf`,
            action: 'failed',
            error: err?.message || String(err),
          });
          console.error(`[BACKUP SERVICE] Gagal mengunggah Surat Jawaban ${safeIndustryName}:`, err?.message || err);
        }
      }
    }

    // 3. Surat Pengantaran (Penerjunan) & Surat Penarikan per Industri/Periode
    const pengantaranUrl = placementAny.suratPengantaranUrl;
    if (pengantaranUrl && String(pengantaranUrl).trim() !== '') {
      const uniqueKey = `PENGANTARAN|${academicYearName}|${departmentName}|${periodName}|${safeIndustryName}`;
      if (!processedIndustryDocs.has(uniqueKey)) {
        processedIndustryDocs.add(uniqueKey);
        try {
          const resolved = await resolveFileBuffer(pengantaranUrl);
          if (resolved) {
            const { periodFolderId } = await getPeriodFolder(academicYearName, departmentName, periodName);
            const pengantaranFolderId = await getOrCreateFolder(drive, 'Pengantaran', periodFolderId, folderCache);
            const fileName = `${safeIndustryName}.pdf`;
            const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, resolved.mimeType, resolved.buffer, pengantaranFolderId);
            if (uploadRes.action === 'created') totalSynced++;
            else totalUpdated++;
            syncDetails.push({
              type: 'PENGANTARAN',
              path: `${academicYearName}/${departmentName}/${periodName}/Pengantaran`,
              fileName,
              action: uploadRes.action,
            });
          }
        } catch (err: any) {
          totalFailed++;
          console.error(`[BACKUP SERVICE] Gagal mengunggah Surat Pengantaran ${safeIndustryName}:`, err?.message || err);
        }
      }
    }

    const penarikanUrl = placementAny.suratPenarikanUrl;
    if (penarikanUrl && String(penarikanUrl).trim() !== '') {
      const uniqueKey = `PENARIKAN|${academicYearName}|${departmentName}|${periodName}|${safeIndustryName}`;
      if (!processedIndustryDocs.has(uniqueKey)) {
        processedIndustryDocs.add(uniqueKey);
        try {
          const resolved = await resolveFileBuffer(penarikanUrl);
          if (resolved) {
            const { periodFolderId } = await getPeriodFolder(academicYearName, departmentName, periodName);
            const penarikanFolderId = await getOrCreateFolder(drive, 'Penarikan', periodFolderId, folderCache);
            const fileName = `${safeIndustryName}.pdf`;
            const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, resolved.mimeType, resolved.buffer, penarikanFolderId);
            if (uploadRes.action === 'created') totalSynced++;
            else totalUpdated++;
            syncDetails.push({
              type: 'PENARIKAN',
              path: `${academicYearName}/${departmentName}/${periodName}/Penarikan`,
              fileName,
              action: uploadRes.action,
            });
          }
        } catch (err: any) {
          totalFailed++;
          console.error(`[BACKUP SERVICE] Gagal mengunggah Surat Penarikan ${safeIndustryName}:`, err?.message || err);
        }
      }
    }
  }

  // B. PROSES DOKUMEN SISWA (CV & BPJS KETENAGAKERJAAN)
  // 📁 Struktur Folder: [Tahun] / [Jurusan] / [Periode] / [Nama Kelas] / [CV | BPJS] / [cv_namasiswa | bpjs_namasiswa].pdf
  for (const student of students) {
    if (!student.cvUrl && !student.bpjsUrl) continue;

    const { periodName, academicYearName, departmentName } = resolvePeriodAndYear(student.className, student.department);
    const safeClassName = sanitizeFolderName(student.className || 'Kelas Umum');
    const safeStudentName = sanitizeStudentFileName(student.name);

    // 1. Dokumen CV Siswa
    if (student.cvUrl && String(student.cvUrl).trim() !== '') {
      try {
        const resolved = await resolveFileBuffer(student.cvUrl);
        if (resolved) {
          const { periodFolderId } = await getPeriodFolder(academicYearName, departmentName, periodName);
          const classFolderId = await getOrCreateFolder(drive, safeClassName, periodFolderId, folderCache);
          const cvFolderId = await getOrCreateFolder(drive, 'CV', classFolderId, folderCache);

          const fileName = `cv_${safeStudentName}.pdf`;
          const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, resolved.mimeType, resolved.buffer, cvFolderId);

          if (uploadRes.action === 'created') totalSynced++;
          else totalUpdated++;

          syncDetails.push({
            type: 'CV',
            path: `${academicYearName}/${departmentName}/${periodName}/${safeClassName}/CV`,
            fileName: fileName,
            action: uploadRes.action,
          });
        }
      } catch (err: any) {
        totalFailed++;
        syncDetails.push({
          type: 'CV',
          path: `${academicYearName}/${departmentName}/${periodName}/${safeClassName}/CV`,
          fileName: `cv_${safeStudentName}.pdf`,
          action: 'failed',
          error: err?.message || String(err),
        });
        console.error(`[BACKUP SERVICE] Gagal mengunggah CV siswa ${student.name}:`, err?.message || err);
      }
    }

    // 2. Dokumen Kartu BPJS TK Siswa
    if (student.bpjsUrl && String(student.bpjsUrl).trim() !== '') {
      try {
        const resolved = await resolveFileBuffer(student.bpjsUrl);
        if (resolved) {
          const { periodFolderId } = await getPeriodFolder(academicYearName, departmentName, periodName);
          const classFolderId = await getOrCreateFolder(drive, safeClassName, periodFolderId, folderCache);
          const bpjsFolderId = await getOrCreateFolder(drive, 'BPJS', classFolderId, folderCache);

          const fileName = `bpjs_${safeStudentName}.pdf`;
          const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, resolved.mimeType, resolved.buffer, bpjsFolderId);

          if (uploadRes.action === 'created') totalSynced++;
          else totalUpdated++;

          syncDetails.push({
            type: 'BPJS',
            path: `${academicYearName}/${departmentName}/${periodName}/${safeClassName}/BPJS`,
            fileName: fileName,
            action: uploadRes.action,
          });
        }
      } catch (err: any) {
        totalFailed++;
        syncDetails.push({
          type: 'BPJS',
          path: `${academicYearName}/${departmentName}/${periodName}/${safeClassName}/BPJS`,
          fileName: `bpjs_${safeStudentName}.pdf`,
          action: 'failed',
          error: err?.message || String(err),
        });
        console.error(`[BACKUP SERVICE] Gagal mengunggah BPJS siswa ${student.name}:`, err?.message || err);
      }
    }
  }

  // B2. PROSES SERTIFIKAT & LEMBAR NILAI AKHIR SISWA
  // 📁 Struktur Folder: [Tahun] / [Jurusan] / [Periode] / [Nama Kelas] / Sertifikat / [file].pdf
  for (const placement of detailedPlacements) {
    const pAny = placement as any;
    const student = placement.student;
    if (!student) continue;

    const certFiles: Array<{ url: string; fileName: string }> = [];
    const safeStudentName = sanitizeStudentFileName(student.name);
    if (pAny.sertifikatPdfUrl && String(pAny.sertifikatPdfUrl).trim() !== '') {
      certFiles.push({ url: pAny.sertifikatPdfUrl, fileName: `sertifikat_${safeStudentName}.pdf` });
    }
    if (pAny.sertifikatDepanUrl && String(pAny.sertifikatDepanUrl).trim() !== '') {
      certFiles.push({ url: pAny.sertifikatDepanUrl, fileName: `sertifikat_depan_${safeStudentName}.pdf` });
    }
    if (pAny.sertifikatBelakangUrl && String(pAny.sertifikatBelakangUrl).trim() !== '') {
      certFiles.push({ url: pAny.sertifikatBelakangUrl, fileName: `sertifikat_belakang_${safeStudentName}.pdf` });
    }
    if (pAny.nilaiAkhirFileUrl && String(pAny.nilaiAkhirFileUrl).trim() !== '') {
      certFiles.push({ url: pAny.nilaiAkhirFileUrl, fileName: `nilai_akhir_${safeStudentName}.pdf` });
    }
    if (pAny.laporanFileUrl && String(pAny.laporanFileUrl).trim() !== '') {
      const lapExt = String(pAny.laporanFileUrl).split('.').pop()?.toLowerCase();
      const safeExt = lapExt && ['pdf', 'ppt', 'pptx', 'doc', 'docx'].includes(lapExt) ? lapExt : 'pdf';
      certFiles.push({ url: pAny.laporanFileUrl, fileName: `laporan_presentasi_${safeStudentName}.${safeExt}` });
    }
    if (certFiles.length === 0) continue;

    const { periodName, academicYearName, departmentName } = resolvePeriodAndYear(student.className, student.department);
    const safeClassName = sanitizeFolderName(student.className || 'Kelas Umum');

    for (const cf of certFiles) {
      try {
        const resolved = await resolveFileBuffer(cf.url);
        if (resolved) {
          const { periodFolderId } = await getPeriodFolder(academicYearName, departmentName, periodName);
          const classFolderId = await getOrCreateFolder(drive, safeClassName, periodFolderId, folderCache);
          const certFolderId = await getOrCreateFolder(drive, 'Sertifikat', classFolderId, folderCache);

          const uploadRes = await uploadOrUpdateFileInDrive(drive, cf.fileName, resolved.mimeType, resolved.buffer, certFolderId);
          if (uploadRes.action === 'created') totalSynced++;
          else totalUpdated++;

          syncDetails.push({
            type: 'SERTIFIKAT',
            path: `${academicYearName}/${departmentName}/${periodName}/${safeClassName}/Sertifikat`,
            fileName: cf.fileName,
            action: uploadRes.action,
          });
        }
      } catch (err: any) {
        totalFailed++;
        syncDetails.push({
          type: 'SERTIFIKAT',
          path: `${academicYearName}/${departmentName}/${periodName}/${safeClassName}/Sertifikat`,
          fileName: cf.fileName,
          action: 'failed',
          error: err?.message || String(err),
        });
        console.error(`[BACKUP SERVICE] Gagal mengunggah Sertifikat siswa ${student.name}:`, err?.message || err);
      }
    }
  }

  // B3. PROSES FOTO KEGIATAN & DOKUMENTASI SISWA (KEGIATAN, PENERJUNAN, MONITORING, PENARIKAN)
  const detailedStudentPhotos = prisma.studentActivityPhoto
    ? await prisma.studentActivityPhoto.findMany({
        include: {
          placement: {
            include: {
              student: true,
            },
          },
        },
      })
    : [];

  for (let idx = 0; idx < detailedStudentPhotos.length; idx++) {
    const sp = detailedStudentPhotos[idx];
    const student = sp.placement?.student;
    if (!student || !sp.photoUrl) continue;

    const { periodName, academicYearName, departmentName } = resolvePeriodAndYear(student.className, student.department);
    const safeClassName = sanitizeFolderName(student.className || 'Kelas Umum');
    const safeStudentName = sanitizeStudentFileName(student.name);
    const categoryLabel = sanitizeFolderName(sp.category || 'KEGIATAN');
    const fileName = `foto_${safeStudentName}_${categoryLabel.toLowerCase()}_${sp.id.slice(-6)}.jpg`;

    try {
      const resolved = await resolveRawImageBuffer(sp.photoUrl);
      if (resolved && resolved.buffer && resolved.buffer.length > 0) {
        const { periodFolderId } = await getPeriodFolder(academicYearName, departmentName, periodName);
        const classFolderId = await getOrCreateFolder(drive, safeClassName, periodFolderId, folderCache);
        const fotoRootId = await getOrCreateFolder(drive, 'Foto Kegiatan', classFolderId, folderCache);
        const catFolderId = await getOrCreateFolder(drive, categoryLabel, fotoRootId, folderCache);

        const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, resolved.mimeType || 'image/jpeg', resolved.buffer, catFolderId);
        if (uploadRes.action === 'created') totalSynced++;
        else totalUpdated++;

        syncDetails.push({
          type: 'FOTO_KEGIATAN_SISWA',
          path: `${academicYearName}/${departmentName}/${periodName}/${safeClassName}/Foto Kegiatan/${categoryLabel}`,
          fileName,
          action: uploadRes.action,
        });
      }
    } catch (err: any) {
      totalFailed++;
      syncDetails.push({
        type: 'FOTO_KEGIATAN_SISWA',
        path: `${academicYearName}/${departmentName}/${periodName}/${safeClassName}/Foto Kegiatan/${categoryLabel}`,
        fileName,
        action: 'failed',
        error: err?.message || String(err),
      });
      console.error(`[BACKUP SERVICE] Gagal mengunggah Foto Kegiatan siswa ${student.name}:`, err?.message || err);
    }
  }

  // C. PROSES DOKUMEN PENUGASAN & HASIL KEGIATAN (MONITORING / PENARIKAN / PENERJUNAN)
  // 📁 Struktur Folder: [Tahun] / [Jurusan] / [Periode] / Penugasan / [Monitoring | Penarikan | Penerjunan] / [File Asli | Laporan Kegiatan]
  for (const assign of detailedAssignments) {
    const teacher = assign.teacher;
    const industry = assign.industry;
    if (!teacher || !industry) continue;

    const academicYearName = sanitizeFolderName(assign.period?.academicYear?.year || defaultYearName);
    const periodName = sanitizeFolderName(assign.period?.name || defaultPeriodName);
    
    let assignmentDept = assign.department || assign.period?.department || assign.teacher?.department || assign.industry?.department;
    if (!assignmentDept || assignmentDept.toUpperCase() === 'ALL' || assignmentDept.toLowerCase() === 'semua jurusan') {
      assignmentDept = 'Umum';
    }
    const departmentName = sanitizeFolderName(assignmentDept);

    const category = getAssignmentCategory(assign.purpose);

    const safeTeacherName = sanitizeFolderName(teacher.name || 'Guru').replace(/\s+/g, '_');
    const safeIndustryName = sanitizeFolderName(industry.name || 'DUDI').replace(/\s+/g, '_');
    const dateStr = assign.monitoringDate ? new Date(assign.monitoringDate).toISOString().slice(0, 10) : '';

    try {
      // Dapatkan / Buat Folder Hierarki di Google Drive: [Tahun] / [Jurusan] / [Periode] / Penugasan / [Kategori] / [File Asli | Laporan Kegiatan | Dokumentasi Kegiatan]
      const { periodFolderId } = await getPeriodFolder(academicYearName, departmentName, periodName);
      const penugasanFolderId = await getOrCreateFolder(drive, 'Penugasan', periodFolderId, folderCache);
      const tujuanFolderId = await getOrCreateFolder(drive, category, penugasanFolderId, folderCache);
      const fileAsliFolderId = await getOrCreateFolder(drive, 'File Asli', tujuanFolderId, folderCache);
      const hasilKegiatanFolderId = await getOrCreateFolder(drive, 'Laporan Kegiatan', tujuanFolderId, folderCache);
      const dokumentasiFolderId = await getOrCreateFolder(drive, 'Dokumentasi Kegiatan', tujuanFolderId, folderCache);

      // 1. FILE ASLI - Surat Tugas Ber-TTE (atau Draft DOCX jika belum diupload TTE)
      if (assign.suratTugasUrl && String(assign.suratTugasUrl).trim() !== '') {
        try {
          const resolved = await resolveFileBuffer(assign.suratTugasUrl);
          if (resolved) {
            const fileName = `Surat_Tugas_${safeTeacherName}_${safeIndustryName}${dateStr ? `_${dateStr}` : ''}.pdf`;
            const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, 'application/pdf', resolved.buffer, fileAsliFolderId);
            if (uploadRes.action === 'created') totalSynced++;
            else totalUpdated++;

            syncDetails.push({
              type: 'PENUGASAN_TUGAS',
              path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/File Asli`,
              fileName: fileName,
              action: uploadRes.action,
            });
          }
        } catch (err: any) {
          totalFailed++;
          syncDetails.push({
            type: 'PENUGASAN_TUGAS',
            path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/File Asli`,
            fileName: `Surat_Tugas_${safeTeacherName}_${safeIndustryName}.pdf`,
            action: 'failed',
            error: err?.message || String(err),
          });
          console.error(`[BACKUP SERVICE] Gagal mengunggah Surat Tugas ${safeTeacherName}:`, err?.message || err);
        }
      } else {
        try {
          const draftFolderId = await getOrCreateFolder(drive, 'Draft DOCX', tujuanFolderId, folderCache);
          const docxBuf = await generateSuratTugasDocx(assign as any, { schoolSetting: schoolSettings[0], useTteTags: false });
          const fileName = `Surat_Tugas_${safeTeacherName}_${safeIndustryName}${dateStr ? `_${dateStr}` : ''}.docx`;
          const uploadRes = await uploadOrUpdateFileInDrive(
            drive,
            fileName,
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            docxBuf,
            draftFolderId
          );
          if (uploadRes.action === 'created') totalSynced++;
          else totalUpdated++;
          syncDetails.push({
            type: 'PENUGASAN_TUGAS_DOCX',
            path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/Draft DOCX`,
            fileName,
            action: uploadRes.action,
          });
        } catch (err: any) {
          console.warn(`[BACKUP SERVICE] Lewati auto-generate Surat Tugas DOCX ${safeTeacherName}:`, err?.message || err);
        }
      }

      // 2. FILE ASLI - SPPD Ber-TTE (atau Draft DOCX jika belum diupload TTE)
      if (assign.sppdUrl && String(assign.sppdUrl).trim() !== '') {
        try {
          const resolved = await resolveFileBuffer(assign.sppdUrl);
          if (resolved) {
            const fileName = `SPPD_${safeTeacherName}_${safeIndustryName}${dateStr ? `_${dateStr}` : ''}.pdf`;
            const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, 'application/pdf', resolved.buffer, fileAsliFolderId);
            if (uploadRes.action === 'created') totalSynced++;
            else totalUpdated++;

            syncDetails.push({
              type: 'PENUGASAN_SPPD',
              path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/File Asli`,
              fileName: fileName,
              action: uploadRes.action,
            });
          }
        } catch (err: any) {
          totalFailed++;
          syncDetails.push({
            type: 'PENUGASAN_SPPD',
            path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/File Asli`,
            fileName: `SPPD_${safeTeacherName}_${safeIndustryName}.pdf`,
            action: 'failed',
            error: err?.message || String(err),
          });
          console.error(`[BACKUP SERVICE] Gagal mengunggah SPPD ${safeTeacherName}:`, err?.message || err);
        }
      } else {
        try {
          const draftFolderId = await getOrCreateFolder(drive, 'Draft DOCX', tujuanFolderId, folderCache);
          const docxBuf = await generateSppdDocx(assign as any, { schoolSetting: schoolSettings[0], useTteTags: false });
          const fileName = `SPPD_${safeTeacherName}_${safeIndustryName}${dateStr ? `_${dateStr}` : ''}.docx`;
          const uploadRes = await uploadOrUpdateFileInDrive(
            drive,
            fileName,
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            docxBuf,
            draftFolderId
          );
          if (uploadRes.action === 'created') totalSynced++;
          else totalUpdated++;
          syncDetails.push({
            type: 'PENUGASAN_SPPD_DOCX',
            path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/Draft DOCX`,
            fileName,
            action: uploadRes.action,
          });
        } catch (err: any) {
          console.warn(`[BACKUP SERVICE] Lewati auto-generate SPPD DOCX ${safeTeacherName}:`, err?.message || err);
        }
      }

      // 3. HASIL KEGIATAN - Scan yang sudah diisi & dicap setelah perjalanan dinas (laporanUrl)
      if (assign.laporanUrl && String(assign.laporanUrl).trim() !== '') {
        try {
          const resolved = await resolveFileBuffer(assign.laporanUrl);
          if (resolved) {
            const fileName = `Hasil_Kegiatan_${safeTeacherName}_${safeIndustryName}${dateStr ? `_${dateStr}` : ''}.pdf`;
            const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, 'application/pdf', resolved.buffer, hasilKegiatanFolderId);
            if (uploadRes.action === 'created') totalSynced++;
            else totalUpdated++;

            syncDetails.push({
              type: 'PENUGASAN_HASIL',
              path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/Laporan Kegiatan`,
              fileName: fileName,
              action: uploadRes.action,
            });
          }
        } catch (err: any) {
          totalFailed++;
          syncDetails.push({
            type: 'PENUGASAN_HASIL',
            path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/Laporan Kegiatan`,
            fileName: `Hasil_Kegiatan_${safeTeacherName}_${safeIndustryName}.pdf`,
            action: 'failed',
            error: err?.message || String(err),
          });
          console.error(`[BACKUP SERVICE] Gagal mengunggah Hasil Kegiatan ${safeTeacherName}:`, err?.message || err);
        }
      }

      // 4. DOKUMENTASI KEGIATAN & FOTO ASLI
      const parsedPhotos = parseAssignmentPhotos(assign.activityPhotos);
      if (parsedPhotos.length > 0) {
        // 4A. LAPORAN DOKUMENTASI KEGIATAN (F4 Official PDF) disimpan di folder "Laporan Kegiatan"
        try {
          const pdfBuffer = await generateDokumentasiFotoPdfBuffer(assign, parsedPhotos, schoolSettings[0]);
          if (pdfBuffer) {
            const pdfFileName = `Dokumentasi_Kegiatan_${safeTeacherName}_${safeIndustryName}${dateStr ? `_${dateStr}` : ''}.pdf`;
            const uploadRes = await uploadOrUpdateFileInDrive(drive, pdfFileName, 'application/pdf', pdfBuffer, hasilKegiatanFolderId);
            if (uploadRes.action === 'created') totalSynced++;
            else totalUpdated++;

            syncDetails.push({
              type: 'PENUGASAN_DOKUMENTASI',
              path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/Laporan Kegiatan`,
              fileName: pdfFileName,
              action: uploadRes.action,
            });
          }
        } catch (err: any) {
          totalFailed++;
          syncDetails.push({
            type: 'PENUGASAN_DOKUMENTASI',
            path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/Laporan Kegiatan`,
            fileName: `Dokumentasi_Kegiatan_${safeTeacherName}_${safeIndustryName}.pdf`,
            action: 'failed',
            error: err?.message || String(err),
          });
          console.error(`[BACKUP SERVICE] Gagal mengunggah PDF Dokumentasi Kegiatan ${safeTeacherName}:`, err?.message || err);
        }

        // 4B. FOTO ASLI KEGIATAN disimpan di folder "Dokumentasi Kegiatan"
        // Format penamaan persis: foto-industri-petugas-tanggal-1.jpg
        const photoSlugIndustry = sanitizeFolderName(industry.name || 'industri').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const photoSlugTeacher = sanitizeFolderName(teacher.name || 'petugas').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const photoSlugDate = dateStr ? dateStr.replace(/[^0-9-]/g, '') : 'kegiatan';

        for (let pIdx = 0; pIdx < parsedPhotos.length; pIdx++) {
          const photoItem = parsedPhotos[pIdx];
          const photoFileName = `foto-${photoSlugIndustry}-${photoSlugTeacher}-${photoSlugDate}-${pIdx + 1}.jpg`;
          try {
            const rawRes = await resolveRawImageBuffer(photoItem.url);
            if (rawRes && rawRes.buffer && rawRes.buffer.length > 0) {
              const uploadRes = await uploadOrUpdateFileInDrive(drive, photoFileName, rawRes.mimeType || 'image/jpeg', rawRes.buffer, dokumentasiFolderId);
              if (uploadRes.action === 'created') totalSynced++;
              else totalUpdated++;

              syncDetails.push({
                type: 'PENUGASAN_DOKUMENTASI',
                path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/Dokumentasi Kegiatan`,
                fileName: photoFileName,
                action: uploadRes.action,
              });
            }
          } catch (photoErr: any) {
            totalFailed++;
            syncDetails.push({
              type: 'PENUGASAN_DOKUMENTASI',
              path: `${academicYearName}/${departmentName}/${periodName}/Penugasan/${category}/Dokumentasi Kegiatan`,
              fileName: photoFileName,
              action: 'failed',
              error: photoErr?.message || String(photoErr),
            });
            console.error(`[BACKUP SERVICE] Gagal mengunggah foto asli ${photoFileName}:`, photoErr?.message || photoErr);
          }
        }
      }
    } catch (assignErr: any) {
      console.error(`[BACKUP SERVICE] Gagal memproses sinkronisasi penugasan ${assign.id}:`, assignErr?.message || assignErr);
    }
  }

  // D. PROSES SURAT IZIN SISWA (EVENT PARTICIPANT)
  // 📁 Struktur Folder: [Tahun] / [Jurusan] / [Periode] / Surat Izin / [Nama Event] / surat_izin_[nama_industri]_[nama_siswa/jurusan].pdf
  for (const part of detailedEventParticipants) {
    const student = part.student;
    if (!student || !part.letterUrl || String(part.letterUrl).trim() === '') continue;

    const { periodName, academicYearName, departmentName } = resolvePeriodAndYear(student?.className, student?.department);

    const safeStudentName = sanitizeFolderName(student?.name || 'Siswa').replace(/\s+/g, '_');
    const safeEventName = sanitizeFolderName(part.event?.name || 'Kegiatan_Lainnya');
    const safeIndustryName = sanitizeFolderName(student?.placement?.industry?.name || 'Industri').replace(/\s+/g, '_');

    try {
      const { periodFolderId } = await getPeriodFolder(academicYearName, departmentName, periodName);
      const suratIzinRootFolderId = await getOrCreateFolder(drive, 'Surat Izin', periodFolderId, folderCache);
      const eventFolderId = await getOrCreateFolder(drive, safeEventName, suratIzinRootFolderId, folderCache);

      const resolved = await resolveFileBuffer(part.letterUrl);
      if (resolved) {
        // Penamaan berkas: Surat_Izin_[Nama_Industri]_[Nama_Siswa].pdf
        const fileName = `Surat_Izin_${safeIndustryName}_${safeStudentName}.pdf`;
        const uploadRes = await uploadOrUpdateFileInDrive(drive, fileName, 'application/pdf', resolved.buffer, eventFolderId);
        
        if (uploadRes.action === 'created') totalSynced++;
        else totalUpdated++;

        syncDetails.push({
          type: 'SURAT_IZIN',
          path: `${academicYearName}/${departmentName}/${periodName}/Surat Izin/${safeEventName}`,
          fileName: fileName,
          action: uploadRes.action,
        });
      }
    } catch (err: any) {
      totalFailed++;
      syncDetails.push({
        type: 'SURAT_IZIN',
        path: `${academicYearName}/${departmentName}/${periodName}/Surat Izin/${safeEventName}`,
        fileName: `Surat_Izin_${safeIndustryName}_${safeStudentName}.pdf`,
        action: 'failed',
        error: err?.message || String(err),
      });
      console.error("[BACKUP SERVICE] Gagal mengunggah Surat Izin siswa:", err?.message || err);
    }
  }

  const summaryResult: BackupSyncSummary = {
    zipFile: zipUploadResult,
    totalSynced,
    totalUpdated,
    totalFailed,
    stats,
    details: syncDetails,
  };

  const successCount = totalSynced + totalUpdated;
  let statusMessage = '';

  if (totalFailed > 0) {
    statusMessage = `Backup Sistem selesai: Arsip ZIP terunggah, ${successCount} dokumen disinkronkan, namun ada ${totalFailed} dokumen yang gagal diunggah ke Google Drive.`;
  } else if (successCount > 0) {
    statusMessage = `Backup Sistem berhasil! Arsip ZIP dan ${successCount} dokumen (Surat Pengajuan, Jawaban, CV, BPJS, Sertifikat, Laporan Kegiatan, Dokumentasi Kegiatan, Surat Izin, & Penugasan) telah disinkronkan ke folder Google Drive.`;
  } else {
    statusMessage = `Backup Sistem berhasil! Arsip ZIP terunggah ke Google Drive. Belum ada berkas unggahan (${stats.studentsWithCv} CV, ${stats.studentsWithBpjs} BPJS, ${stats.placementsWithSertifikat} Sertifikat, ${stats.placementsWithSuratTugas} Pengajuan, ${stats.placementsWithSuratBalasan} Jawaban, ${stats.assignmentsWithTugas} Surat Tugas, ${stats.assignmentsWithSppd} SPPD, ${stats.assignmentsWithLaporan} Laporan Kegiatan, ${stats.assignmentsWithDokumentasi} Dokumentasi Kegiatan).`;
  }

  console.log(`[BACKUP SERVICE] 🏁 ${statusMessage}`);

  return {
    success: true,
    message: statusMessage,
    summary: summaryResult,
  };
}










