'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  User,
  Building2,
  Calendar,
  MapPin,
  Clock,
  Phone,
  Mail,
  UserCheck,
  FileText,
  Award,
  BookOpen,
  Navigation,
  ExternalLink,
  Loader2,
  AlertCircle,
  Camera,
  Home,
  School,
  Eye,
  X,
  CheckCircle2,
  XCircle,
  Download,
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

const ALL_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

function formatDateId(val?: string | Date | null) {
  if (!val) return '-';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function parseJsonSafe<T>(raw: any, fallback: T): T {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw as T;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export default function PokjaStudentDetailPage() {
  const params = useParams();
  const studentId = String(params?.studentId || '');
  const { theme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [student, setStudent] = useState<any>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string } | null>(null);
  const [verifyingDoc, setVerifyingDoc] = useState<'cv' | 'bpjs' | null>(null);
  const [photoFilter, setPhotoFilter] = useState<'ALL' | 'PENERJUNAN' | 'KEGIATAN' | 'MONITORING' | 'PENARIKAN'>('ALL');

  const handleVerifyDoc = async (docType: 'cv' | 'bpjs', nextStatus: 'DISETUJUI' | 'DITOLAK') => {
    if (!student?.id) return;
    setVerifyingDoc(docType);
    try {
      const payload =
        docType === 'cv'
          ? { id: student.id, cvStatus: nextStatus }
          : { id: student.id, bpjsStatus: nextStatus };
      const res = await fetch('/api/pokja/students', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        setStudent((prev: any) =>
          prev
            ? {
                ...prev,
                ...(docType === 'cv' ? { cvStatus: nextStatus } : { bpjsStatus: nextStatus }),
              }
            : prev
        );
      }
    } finally {
      setVerifyingDoc(null);
    }
  };

  useEffect(() => {
    if (!studentId) return;
    setLoading(true);
    setErrorMsg('');
    fetch(`/api/pokja/students/${encodeURIComponent(studentId)}?t=${Date.now()}`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          setStudent(json.data);
        } else {
          setErrorMsg(json.error || 'Gagal memuat detail siswa.');
        }
      })
      .catch(() => setErrorMsg('Terjadi kesalahan jaringan saat memuat detail siswa.'))
      .finally(() => setLoading(false));
  }, [studentId]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Memuat detail informasi siswa</p>
      </div>
    );
  }

  if (errorMsg || !student) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <Link
          href="/dashboard/pokja/rekap-kelas"
          className="inline-flex items-center space-x-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4 stroke-[1.5]" />
          <span>Kembali ke Rekapitulasi Kelas</span>
        </Link>
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg || 'Data siswa tidak ditemukan.'}</span>
        </div>
      </div>
    );
  }

  const pl = student.placement;
  const ind = pl?.industry;
  const period = student.period;
  const activeDays = parseJsonSafe<string[]>(pl?.jadwalHariAktif, []);
  const jadwalDetail = parseJsonSafe<Record<string, string>>(pl?.jadwalDetail, {});
  const aspekNilai = parseJsonSafe<Array<{ no?: number; aspect: string; score: number; description?: string }>>(
    pl?.nilaiIndustriDetail,
    []
  );
  const tpList = parseJsonSafe<Array<{ id?: string; kode?: string; tujuan?: string; capaian?: string }>>(
    pl?.tujuanPembelajaran,
    []
  );

  const cardCls = `p-5 rounded-2xl border space-y-4 ${
    theme === 'dark' ? 'bg-slate-900 border-white/10 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
  }`;

  const labelCls = 'text-[11px] font-medium text-slate-500 dark:text-slate-400';

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Top Back & Header */}
      <div className="space-y-3">
        <Link
          href="/dashboard/pokja/rekap-kelas"
          className="inline-flex items-center space-x-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4 stroke-[1.5]" />
          <span>Kembali ke Rekapitulasi Kelas</span>
        </Link>

        <div className={`${cardCls} flex flex-col md:flex-row md:items-center justify-between gap-4`}>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span>{student.className}</span>
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">{student.department}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{student.name}</h1>
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              NIS: {student.nis} {student.nisn ? `· NISN: ${student.nisn}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium ${
                pl?.status
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                  : 'bg-slate-500/10 border-slate-500/20 text-slate-500'
              }`}
            >
              Status: {pl?.status ? String(pl.status).replace(/_/g, ' ') : 'Belum Mendaftar PKL'}
            </div>
            {period && (
              <div className="px-3 py-1.5 rounded-xl border border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-medium">
                {period.name} {period.academicYear ? `(${period.academicYear})` : ''}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Grid Informasi Utama */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Biodata & Kontak */}
        <div className={cardCls}>
          <h2 className="text-sm font-semibold flex items-center space-x-2 border-b border-inherit pb-2.5">
            <User className="w-4 h-4 stroke-[1.5] text-blue-500" />
            <span>Biodata, Kontak &amp; Berkas Awal</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <p className={labelCls}>No. HP / WhatsApp Siswa</p>
              <p className="font-medium mt-0.5 tabular-nums">{student.phone || '-'}</p>
            </div>
            <div>
              <p className={labelCls}>Izin Mengikuti PKL</p>
              <p className="font-medium mt-0.5">{student.isAllowedPkl ? 'Diizinkan' : 'Belum / Tidak'}</p>
            </div>
            <div>
              <p className={labelCls}>Nama Orang Tua / Wali</p>
              <p className="font-medium mt-0.5">
                {student.parentName || '-'} {student.parentRelation ? `(${student.parentRelation})` : ''}
              </p>
            </div>
            <div>
              <p className={labelCls}>No. HP Orang Tua / Wali</p>
              <p className="font-medium mt-0.5 tabular-nums">{student.parentPhone || '-'}</p>
            </div>
            <div>
              <p className={labelCls}>Berkas CV</p>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                    student.cvStatus === 'DISETUJUI'
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                      : student.cvStatus === 'DITOLAK'
                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                  }`}
                >
                  {student.cvStatus || 'BELUM_UPLOAD'}
                </span>
                {student.cvUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewDoc({ title: `Berkas CV — ${student.name}`, url: student.cvUrl })}
                      className="px-2 py-0.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-medium inline-flex items-center space-x-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Lihat</span>
                    </button>
                    {student.cvStatus !== 'DISETUJUI' && (
                      <button
                        type="button"
                        disabled={verifyingDoc === 'cv'}
                        onClick={() => handleVerifyDoc('cv', 'DISETUJUI')}
                        className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-medium inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Setujui</span>
                      </button>
                    )}
                    {student.cvStatus !== 'DITOLAK' && (
                      <button
                        type="button"
                        disabled={verifyingDoc === 'cv'}
                        onClick={() => handleVerifyDoc('cv', 'DITOLAK')}
                        className="px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[11px] font-medium inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" />
                        <span>Tolak</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
            <div>
              <p className={labelCls}>Berkas BPJS</p>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                    student.bpjsStatus === 'DISETUJUI'
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                      : student.bpjsStatus === 'DITOLAK'
                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                  }`}
                >
                  {student.bpjsStatus || 'BELUM_UPLOAD'}
                </span>
                {student.bpjsUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewDoc({ title: `Berkas BPJS — ${student.name}`, url: student.bpjsUrl })}
                      className="px-2 py-0.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-medium inline-flex items-center space-x-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Lihat</span>
                    </button>
                    {student.bpjsStatus !== 'DISETUJUI' && (
                      <button
                        type="button"
                        disabled={verifyingDoc === 'bpjs'}
                        onClick={() => handleVerifyDoc('bpjs', 'DISETUJUI')}
                        className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-medium inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Setujui</span>
                      </button>
                    )}
                    {student.bpjsStatus !== 'DITOLAK' && (
                      <button
                        type="button"
                        disabled={verifyingDoc === 'bpjs'}
                        onClick={() => handleVerifyDoc('bpjs', 'DITOLAK')}
                        className="px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[11px] font-medium inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" />
                        <span>Tolak</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Periode, Tempat PKL & Pembimbing */}
        <div className={cardCls}>
          <h2 className="text-sm font-semibold flex items-center space-x-2 border-b border-inherit pb-2.5">
            <Building2 className="w-4 h-4 stroke-[1.5] text-blue-500" />
            <span>Tempat PKL, Periode &amp; Pembimbing</span>
          </h2>
          <div className="space-y-3 text-xs">
            <div>
              <p className={labelCls}>Periode Prakerin &amp; Tanggal Pelaksanaan</p>
              <p className="font-medium mt-0.5">
                {period ? `${period.name}${period.academicYear ? ` (${period.academicYear})` : ''}` : 'Belum ditentukan'}
              </p>
              <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                Jadwal penempatan: {formatDateId(pl?.startDate || period?.startDate)} s.d.{' '}
                {formatDateId(pl?.endDate || period?.endDate)}
              </p>
            </div>

            <div className="pt-2 border-t border-inherit">
              <p className={labelCls}>Industri / Instansi Penempatan</p>
              {ind?.id ? (
                <Link
                  href={`/dashboard/pokja/industries/${ind.id}`}
                  className="font-semibold text-sm mt-0.5 text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center space-x-1.5 group"
                  title="Lihat profil lengkap industri &amp; riwayat PKL"
                >
                  <span>{ind.name}</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-70 group-hover:opacity-100 transition-opacity" />
                </Link>
              ) : (
                <p className="font-semibold text-sm mt-0.5">{ind?.name || 'Belum ada penempatan industri'}</p>
              )}
              {ind && (
                <>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {ind.address || '-'}
                    {ind.regency ? `, ${ind.regency}` : ''}
                    {ind.province ? `, ${ind.province}` : ''}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-slate-500 dark:text-slate-400">
                    {ind.sector && <span>Bidang: {ind.sector}</span>}
                    {ind.phone && (
                      <span className="inline-flex items-center space-x-1">
                        <Phone className="w-3 h-3" />
                        <span>{ind.phone}</span>
                      </span>
                    )}
                    {ind.latitude !== null && ind.longitude !== null ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] tabular-nums">
                          Koordinat: {ind.latitude}, {ind.longitude}
                        </span>
                        <a
                          href={`https://www.google.com/maps?q=${ind.latitude},${ind.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center space-x-1"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>Lihat Peta Industri</span>
                        </a>
                      </div>
                    ) : (
                      <span>Koordinat: Belum diisi</span>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-inherit">
              <div>
                <p className={labelCls}>Guru Pembimbing Sekolah</p>
                <p className="font-medium mt-0.5 flex items-center space-x-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                  {student.teacher?.id && student.teacher?.name ? (
                    <Link
                      href={`/dashboard/pokja/pembimbing/${student.teacher.id}`}
                      className="text-emerald-600 dark:text-emerald-400 hover:underline"
                      title={`Lihat profil & log ${student.teacher.name}`}
                    >
                      {student.teacher.name}
                    </Link>
                  ) : (
                    <span>{student.teacher?.name || 'Belum diplot'}</span>
                  )}
                </p>
                {student.teacher?.phone && (
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">{student.teacher.phone}</p>
                )}
              </div>
              <div>
                <p className={labelCls}>Pembimbing Industri</p>
                <p className="font-medium mt-0.5">{pl?.pembimbingIndustriName || ind?.contactPerson || '-'}</p>
                {(pl?.pembimbingIndustriPhone || ind?.contactPersonPhone) && (
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {pl?.pembimbingIndustriPhone || ind?.contactPersonPhone}
                  </p>
                )}
                {pl?.pembimbingIndustriEmail && (
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 flex items-center space-x-1">
                    <Mail className="w-3 h-3" />
                    <span>{pl.pembimbingIndustriEmail}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Mode Pelaksanaan, Jadwal Kerja & Lokasi WFH */}
        <div className={cardCls}>
          <h2 className="text-sm font-semibold flex items-center space-x-2 border-b border-inherit pb-2.5">
            <Clock className="w-4 h-4 stroke-[1.5] text-blue-500" />
            <span>Mode Pelaksanaan, Jadwal &amp; Lokasi WFH</span>
          </h2>
          {!pl ? (
            <p className="text-xs text-slate-400">Belum ada data pelaksanaan PKL.</p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className={labelCls}>Tipe Pelaksanaan</p>
                  <span className="inline-block mt-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                    {pl.pklType || 'On Site'}
                  </span>
                </div>
                <div>
                  <p className={labelCls}>Jam Kerja PKL</p>
                  <p className="font-semibold mt-1 tabular-nums">
                    {pl.waktuMasukPkl || '08:00'} – {pl.waktuPulangPkl || '17:00'} WIB
                  </p>
                </div>
              </div>

              <div>
                <p className={`${labelCls} mb-2`}>Jadwal Kerja Mingguan</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                  {ALL_DAYS.map((day) => {
                    const isActive = activeDays.includes(day);
                    const mode =
                      pl.pklType === 'On Site'
                        ? 'On Site'
                        : pl.pklType === 'Remote'
                        ? 'WFH'
                        : jadwalDetail[day] === 'WFH'
                        ? 'WFH'
                        : 'On Site';
                    return (
                      <div
                        key={day}
                        className={`p-2 rounded-xl border text-center ${
                          isActive
                            ? theme === 'dark'
                              ? 'bg-slate-950 border-white/15'
                              : 'bg-slate-50 border-slate-300'
                            : theme === 'dark'
                            ? 'bg-slate-950/30 border-white/5 opacity-45'
                            : 'bg-slate-50/50 border-slate-200 opacity-50'
                        }`}
                      >
                        <p className="font-semibold text-[11px]">{day}</p>
                        <p
                          className={`text-[10px] mt-0.5 font-medium ${
                            !isActive
                              ? 'text-slate-400'
                              : mode === 'WFH'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isActive ? mode : 'Libur'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(pl.pklType === 'Remote' || pl.pklType === 'Hybrid') && (
                <div
                  className={`p-3.5 rounded-xl border space-y-1.5 ${
                    theme === 'dark' ? 'bg-slate-950/60 border-white/10' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center space-x-1.5">
                      {pl.wfhLocationType === 'SEKOLAH' ? (
                        <School className="w-3.5 h-3.5 text-blue-500" />
                      ) : (
                        <Home className="w-3.5 h-3.5 text-blue-500" />
                      )}
                      <span>Lokasi Absen WFH: {pl.wfhLocationType === 'SEKOLAH' ? 'Sekolah' : 'Rumah'}</span>
                    </span>
                    {pl.wfhLatitude !== null && pl.wfhLongitude !== null && (
                      <a
                        href={`https://www.google.com/maps?q=${pl.wfhLatitude},${pl.wfhLongitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center space-x-1"
                      >
                        <Navigation className="w-3 h-3" />
                        <span>Buka Maps</span>
                      </a>
                    )}
                  </div>
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Koordinat: {pl.wfhLatitude ?? '-'}, {pl.wfhLongitude ?? '-'}
                  </p>
                  {pl.wfhAddress && <p className="text-slate-500 dark:text-slate-400">{pl.wfhAddress}</p>}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Dokumen Persuratan & Portofolio */}
        <div className={cardCls}>
          <h2 className="text-sm font-semibold flex items-center space-x-2 border-b border-inherit pb-2.5">
            <FileText className="w-4 h-4 stroke-[1.5] text-blue-500" />
            <span>Dokumen Persuratan &amp; Portofolio</span>
          </h2>
          {!pl ? (
            <p className="text-xs text-slate-400">Belum ada dokumen penempatan.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { label: 'Surat Permohonan', url: pl.suratTugasUrl, sub: pl.letterNumber },
                  { label: 'Surat Balasan Industri', url: pl.suratBalasanUrl, sub: pl.suratBalasanStatus },
                  { label: 'Surat Pengantaran', url: pl.suratPengantaranUrl, sub: pl.nomorPengantaran },
                  { label: 'Surat Penarikan', url: pl.suratPenarikanUrl, sub: pl.nomorPenarikan },
                  { label: 'Sertifikat (PDF)', url: pl.sertifikatPdfUrl },
                  { label: 'Sertifikat (Depan)', url: pl.sertifikatDepanUrl },
                  { label: 'Sertifikat (Belakang)', url: pl.sertifikatBelakangUrl },
                  { label: 'Laporan / Presentasi Ujian', url: pl.laporanFileUrl },
                  { label: 'Link Laporan / Flipbook', url: pl.laporanLinkUrl, isExternalLink: true },
                ].map((doc: any) => (
                  <div
                    key={doc.label}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                      theme === 'dark' ? 'bg-slate-950/50 border-white/10' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{doc.label}</p>
                      {doc.sub && <p className="text-[10px] text-slate-400 truncate">{doc.sub}</p>}
                    </div>
                    {doc.url ? (
                      doc.isExternalLink ? (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-medium shrink-0 inline-flex items-center space-x-1"
                        >
                          <span>Buka Link</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc({ title: `${doc.label} — ${student.name}`, url: doc.url })}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-medium shrink-0 inline-flex items-center space-x-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Buka</span>
                        </button>
                      )
                    ) : (
                      <span className="text-[11px] text-slate-400 shrink-0">Belum ada</span>
                    )}
                  </div>
                ))}
              </div>

            </div>
          )}
        </div>
      </div>

      {/* 4b. Galeri Foto Kegiatan PKL Siswa & Dokumentasi Monitoring */}
      {pl && (() => {
        const allStudentPhotos: any[] = Array.isArray(pl.activityPhotos) ? pl.activityPhotos : [];
        const allMonitoringPhotos: any[] = Array.isArray(student.monitoringPhotos) ? student.monitoringPhotos : [];
        const filteredStudentPhotos =
          photoFilter === 'ALL'
            ? allStudentPhotos
            : allStudentPhotos.filter((p) => String(p.category || 'KEGIATAN').toUpperCase() === photoFilter);
        const showMonitoringPhotos =
          (photoFilter === 'ALL' || photoFilter === 'MONITORING') && allMonitoringPhotos.length > 0;

        const countByCat = (cat: string) => {
          const stuCount = allStudentPhotos.filter((p) => String(p.category || 'KEGIATAN').toUpperCase() === cat).length;
          return cat === 'MONITORING' ? stuCount + allMonitoringPhotos.length : stuCount;
        };
        const totalAll = allStudentPhotos.length + allMonitoringPhotos.length;

        return (
          <div className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-inherit pb-2.5">
              <h2 className="text-sm font-semibold flex items-center space-x-2">
                <Camera className="w-4 h-4 stroke-[1.5] text-blue-500" />
                <span>Foto Penerjunan, Kegiatan, Monitoring &amp; Penarikan ({totalAll})</span>
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'ALL', label: `Semua (${totalAll})` },
                  { key: 'PENERJUNAN', label: `Penerjunan (${countByCat('PENERJUNAN')})` },
                  { key: 'KEGIATAN', label: `Kegiatan (${countByCat('KEGIATAN')})` },
                  { key: 'MONITORING', label: `Monitoring (${countByCat('MONITORING')})` },
                  { key: 'PENARIKAN', label: `Penarikan (${countByCat('PENARIKAN')})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPhotoFilter(tab.key as any)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      photoFilter === tab.key
                        ? 'bg-indigo-600 text-white'
                        : theme === 'dark'
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredStudentPhotos.length === 0 && !showMonitoringPhotos ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Belum ada foto pada kategori ini.
              </p>
            ) : (
              <div className="space-y-5">
                {filteredStudentPhotos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {filteredStudentPhotos.map((ph: any) => (
                      <button
                        type="button"
                        key={ph.id}
                        onClick={() =>
                          setPreviewDoc({
                            title: `${ph.category || 'KEGIATAN'}${ph.caption ? ` — ${ph.caption}` : ''}`,
                            url: ph.photoUrl,
                          })
                        }
                        className={`group rounded-xl border overflow-hidden text-left transition-all hover:ring-2 hover:ring-indigo-500 cursor-pointer ${
                          theme === 'dark' ? 'border-white/10 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div className="aspect-square overflow-hidden bg-slate-200 dark:bg-slate-800 relative">
                          <img
                            src={ph.photoUrl}
                            alt={ph.caption || ph.category || 'Foto Kegiatan'}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          {ph.category && (
                            <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/65 text-white backdrop-blur-sm">
                              {ph.category}
                            </span>
                          )}
                        </div>
                        <div className="p-2 space-y-0.5">
                          <p className="text-[11px] font-medium line-clamp-2">
                            {ph.caption || 'Dokumentasi kegiatan PKL'}
                          </p>
                          {ph.createdAt && (
                            <p className="text-[10px] text-slate-400">{formatDateId(ph.createdAt)}</p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {showMonitoringPhotos && (
                  <div className="pt-3 border-t border-inherit space-y-2.5">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Dokumentasi Monitoring Guru di Industri ({allMonitoringPhotos.length})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                      {allMonitoringPhotos.map((mp: any, idx: number) => (
                        <button
                          type="button"
                          key={idx}
                          onClick={() =>
                            setPreviewDoc({
                              title: `Foto Monitoring${mp.teacherName ? ` (${mp.teacherName})` : ''}`,
                              url: mp.url,
                            })
                          }
                          className={`group rounded-xl border overflow-hidden text-left transition-all hover:ring-2 hover:ring-indigo-500 cursor-pointer ${
                            theme === 'dark' ? 'border-white/10 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
                          }`}
                        >
                          <div className="aspect-square overflow-hidden bg-slate-200 dark:bg-slate-800 relative">
                            <img
                              src={mp.url}
                              alt={mp.caption || 'Foto Monitoring'}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-600/85 text-white backdrop-blur-sm">
                              MONITORING GURU
                            </span>
                          </div>
                          <div className="p-2 space-y-0.5">
                            <p className="text-[11px] font-medium line-clamp-1">
                              {mp.teacherName || 'Guru Monitoring'}
                            </p>
                            <p className="text-[10px] text-slate-400">{formatDateId(mp.monitoringDate)}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* 5. Penilaian Industri, Nilai Rapor & TP 1-6 */}
      {pl && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className={cardCls}>
            <h2 className="text-sm font-semibold flex items-center space-x-2 border-b border-inherit pb-2.5">
              <Award className="w-4 h-4 stroke-[1.5] text-blue-500" />
              <span>Nilai Sertifikat Industri &amp; Nilai Rapor</span>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-inherit">
                <p className={labelCls}>Nilai Sertifikat</p>
                <p className="text-lg font-semibold tabular-nums mt-0.5">
                  {pl.nilaiAkhirIndustri ?? '-'}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-inherit">
                <p className={labelCls}>Nilai Rapor</p>
                <p className="text-lg font-semibold tabular-nums mt-0.5">{pl.nilaiUjian ?? '-'}</p>
              </div>
              <div className="p-3 rounded-xl border border-inherit col-span-2">
                <p className={labelCls}>Ketidakhadiran (Hari)</p>
                <p className="text-sm font-semibold tabular-nums mt-1">
                  Sakit: {pl.sakitHari ?? 0} · Izin: {pl.izinHari ?? 0} · Alpa: {pl.alpaHari ?? 0}
                </p>
              </div>
            </div>

            {pl.catatanPenilaian && (
              <p className="text-xs text-slate-500 dark:text-slate-400">Catatan pembimbing: {pl.catatanPenilaian}</p>
            )}

            {aspekNilai.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-inherit">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-inherit bg-slate-50 dark:bg-slate-950/50 text-slate-500">
                      <th className="py-2 px-3 w-10">No.</th>
                      <th className="py-2 px-3">Aspek Penilaian</th>
                      <th className="py-2 px-3 w-16 text-center">Nilai</th>
                      <th className="py-2 px-3">Deskripsi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                    {aspekNilai.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 tabular-nums text-slate-400">{item.no ?? idx + 1}.</td>
                        <td className="py-2 px-3 font-medium">{item.aspect}</td>
                        <td className="py-2 px-3 text-center font-semibold tabular-nums">{item.score}</td>
                        <td className="py-2 px-3 text-slate-500 dark:text-slate-400">{item.description || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className={cardCls}>
            <h2 className="text-sm font-semibold flex items-center space-x-2 border-b border-inherit pb-2.5">
              <BookOpen className="w-4 h-4 stroke-[1.5] text-blue-500" />
              <span>Tujuan Pembelajaran (TP 1–6)</span>
            </h2>
            {tpList.length === 0 ? (
              <p className="text-xs text-slate-400">TP siswa belum diisi oleh guru pembimbing.</p>
            ) : (
              <div className="space-y-2.5">
                {tpList.map((tp, idx) => (
                  <div
                    key={tp.id || idx}
                    className={`p-3 rounded-xl border text-xs space-y-1 ${
                      theme === 'dark' ? 'bg-slate-950/50 border-white/10' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-blue-600 dark:text-blue-400">{tp.kode || `TP ${idx + 1}`}</span>
                      {tp.capaian && <span className="text-[11px] text-emerald-600 dark:text-emerald-400">{tp.capaian}</span>}
                    </div>
                    <p className="leading-relaxed">{tp.tujuan || '-'}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. Kegiatan / Perizinan Sekolah (jika ada) */}
      {Array.isArray(student.EventParticipant) && student.EventParticipant.length > 0 && (
        <div className={cardCls}>
          <h2 className="text-sm font-semibold flex items-center space-x-2 border-b border-inherit pb-2.5">
            <Calendar className="w-4 h-4 stroke-[1.5] text-blue-500" />
            <span>Riwayat Perizinan Kegiatan Sekolah</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {student.EventParticipant.map((ep: any) => (
              <div key={ep.id} className="p-3 rounded-xl border border-inherit flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{ep.event?.name || 'Kegiatan Sekolah'}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {formatDateId(ep.startDate || ep.event?.startDate)} s.d. {formatDateId(ep.endDate || ep.event?.endDate)}
                  </p>
                </div>
                {ep.letterUrl && (
                  <a
                    href={ep.letterUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-medium shrink-0"
                  >
                    Surat
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Preview Dokumen (Mendukung Base64 Data URL & File URL) */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div
            className={`w-full max-w-4xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
              theme === 'dark' ? 'bg-slate-900 border-white/15 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="px-5 py-3.5 border-b border-inherit flex items-center justify-between">
              <h3 className="text-sm font-semibold">{previewDoc.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-lg hover:bg-slate-500/10 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-slate-950/40 min-h-[420px]">
              {previewDoc.url.startsWith('data:image/') ||
              /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(previewDoc.url) ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.title}
                  className="max-w-full max-h-[70vh] object-contain rounded-xl border border-slate-700"
                />
              ) : (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.title}
                  className="w-full h-[70vh] rounded-xl border border-slate-700 bg-white"
                />
              )}
            </div>
            <div className="px-5 py-3 border-t border-inherit flex items-center justify-end space-x-2">
              {!previewDoc.url.startsWith('data:') && (
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl border border-inherit text-xs font-semibold inline-flex items-center space-x-1.5 hover:bg-slate-500/10"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Tab Baru</span>
                </a>
              )}
              <a
                href={previewDoc.url}
                download={previewDoc.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center space-x-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Berkas</span>
              </a>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-3.5 py-2 rounded-xl border border-inherit text-xs font-medium hover:bg-slate-500/10 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
