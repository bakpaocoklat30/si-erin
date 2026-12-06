// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Membuat Route Handler streaming berkas dinamis dari sistem folder /public/uploads di Docker container.
// ✨ Fitur Baru: Runtime Media Streamer with Auto MIME Detection & Caching.
// 🎨 UI/UX Update: N/A (Backend Streamer API)
// 🔧 Bug Fix: Mengatasi error 404 pada berkas yang baru diunggah di Next.js Standalone mode.
// 🚀 Inovasi: Enterprise Isolated File Streaming Route.
// ----------------------------------------------------------------------

import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';

async function isPublicSchoolLogo(sanitizedFilename: string): Promise<boolean> {
  try {
    const setting = await db.schoolSetting.findFirst({ select: { logoUrl: true } });
    if (!setting?.logoUrl) return false;
    return setting.logoUrl.endsWith(`/${sanitizedFilename}`) || setting.logoUrl === sanitizedFilename;
  } catch {
    return false;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { filename: string } }
) {
  try {
    const filename = params.filename;

    // Hindari Directory Traversal attack
    const sanitizedFilename = path.basename(filename);

    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      const allowedPublic = await isPublicSchoolLogo(sanitizedFilename);
      if (!allowedPublic) {
        return NextResponse.json({ error: 'Unauthorized - Silakan login untuk mengakses berkas ini' }, { status: 401 });
      }
    }

    let filePath = path.join(process.cwd(), 'public', 'uploads', sanitizedFilename);

    // Cek keberadaan berkas (dengan fallback ke ./uploads)
    if (!fs.existsSync(filePath)) {
      const alt = path.join(process.cwd(), 'uploads', sanitizedFilename);
      if (fs.existsSync(alt)) {
        filePath = alt;
      } else {
        return new NextResponse('File Not Found', { status: 404 });
      }
    }

    // Baca buffer file
    const fileBuffer = fs.readFileSync(filePath);

    // Tentukan Content-Type sesuai ekstensi
    const ext = path.extname(sanitizedFilename).toLowerCase();
    let contentType = 'application/octet-stream';

    if (ext === '.png') contentType = 'image/png';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.webp') contentType = 'image/webp';
    else if (ext === '.svg') contentType = 'image/svg+xml';
    else if (ext === '.pdf') contentType = 'application/pdf';

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': fileBuffer.length.toString(),
        'Content-Disposition': 'inline',
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=43200',
      },
    });
  } catch (error) {
    console.error('Error streaming file:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}

export async function HEAD(
  request: NextRequest,
  { params }: { params: { filename: string } }
) {
  try {
    const filename = params.filename;
    const sanitizedFilename = path.basename(filename);
    let filePath = path.join(process.cwd(), 'public', 'uploads', sanitizedFilename);

    if (!fs.existsSync(filePath)) {
      const alt = path.join(process.cwd(), 'uploads', sanitizedFilename);
      if (fs.existsSync(alt)) {
        filePath = alt;
      } else {
        return new NextResponse('File Not Found', { status: 404 });
      }
    }

    const stat = fs.statSync(filePath);
    const ext = path.extname(sanitizedFilename).toLowerCase();
    let contentType = 'application/octet-stream';

    if (ext === '.png') contentType = 'image/png';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.webp') contentType = 'image/webp';
    else if (ext === '.svg') contentType = 'image/svg+xml';
    else if (ext === '.pdf') contentType = 'application/pdf';

    return new NextResponse(null, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': stat.size.toString(),
        'Content-Disposition': 'inline',
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=43200',
      },
    });
  } catch (error) {
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}