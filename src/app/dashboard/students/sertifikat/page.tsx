'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Award,
  Upload,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  X,
  ArrowLeft,
  Lock,
  Building2,
  Sparkles,
  ExternalLink,
  PartyPopper,
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

export default function StudentSertifikatPage() {
  const { status } = useSession();
  const { theme } = useTheme();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingLaporan, setSavingLaporan] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(5);
  const [hasSuratPenarikan, setHasSuratPenarikan] = useState(false);
  const [student, setStudent] = useState<any>(null);
  const [placement, setPlacement] = useState<any>(null);

  const DEFAULT_ASPECTS = [
    { no: 1, aspect: 'Internalisasi dan Penerapan Soft skill', score: '', description: '' },
    { no: 2, aspect: 'Penerapan Hard Skills', score: '', description: '' },
    { no: 3, aspect: 'Peningkatan dan Pengembangan Hard Skills', score: '', description: '' },
    { no: 4, aspect: 'Penyiapan Kemandirian Berwirausaha', score: '', description: '' },
  ];

  const [sertifikatType, setSertifikatType] = useState<'IMAGE' | 'PDF'>('IMAGE');
  const [nilaiAkhirIndustri, setNilaiAkhirIndustri] = useState<string>('');
  const [aspekNilai, setAspekNilai] = useState<Array<{ no: number; aspect: string; score: string; description: string }>>(DEFAULT_ASPECTS);

  // File inputs
  const [depanFile, setDepanFile] = useState<File | null>(null);
  const [belakangFile, setBelakangFile] = useState<File | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [nilaiFile, setNilaiFile] = useState<File | null>(null);
  const [laporanFile, setLaporanFile] = useState<File | null>(null);
  const [laporanLinkUrl, setLaporanLinkUrl] = useState<string>('');

  // Local preview URLs for newly selected files
  const [depanLocalPreview, setDepanLocalPreview] = useState<string | null>(null);
  const [belakangLocalPreview, setBelakangLocalPreview] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [previewModal, setPreviewModal] = useState<{ url: string; title: string } | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/students/sertifikat?t=${Date.now()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setHasSuratPenarikan(Boolean(json.hasSuratPenarikan));
        setStudent(json.data?.student || null);
        const pl = json.data?.placement || null;
        setPlacement(pl);
        if (pl) {
          if (pl.sertifikatType === 'PDF') setSertifikatType('PDF');
          else if (pl.sertifikatType === 'IMAGE') setSertifikatType('IMAGE');
          if (pl.nilaiAkhirIndustri !== null && pl.nilaiAkhirIndustri !== undefined) {
            setNilaiAkhirIndustri(String(pl.nilaiAkhirIndustri));
          }
          setLaporanLinkUrl(pl.laporanLinkUrl || '');
          if (pl.nilaiIndustriDetail) {
            try {
              const parsed = typeof pl.nilaiIndustriDetail === 'string'
                ? JSON.parse(pl.nilaiIndustriDetail)
                : pl.nilaiIndustriDetail;
              if (Array.isArray(parsed) && parsed.length === DEFAULT_ASPECTS.length) {
                setAspekNilai(
                  DEFAULT_ASPECTS.map((def, idx) => ({
                    no: def.no,
                    aspect: def.aspect,
                    score: parsed[idx]?.score !== undefined && parsed[idx]?.score !== null ? String(parsed[idx].score) : '',
                    description: parsed[idx]?.description ? String(parsed[idx].description) : '',
                  }))
                );
              }
            } catch {}
          }
        }
      } else {
        setErrorMsg(json.error || 'Gagal memuat data sertifikat.');
      }
    } catch (err: any) {
      setErrorMsg('Terjadi kesalahan jaringan saat memuat data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated') {
      fetchData();
    }
  }, [status]);

  useEffect(() => {
    if (!showCelebration) return;
    if (redirectCountdown <= 0) {
      router.push('/dashboard/students');
      return;
    }
    const timer = setTimeout(() => {
      setRedirectCountdown((c) => c - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [showCelebration, redirectCountdown, router]);

  const handleFilePick = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (f: File | null) => void,
    previewSetter?: (url: string | null) => void
  ) => {
    const file = e.target.files?.[0] || null;
    setter(file);
    if (previewSetter) {
      if (file && file.type.startsWith('image/')) {
        previewSetter(URL.createObjectURL(file));
      } else {
        previewSetter(null);
      }
    }
  };

  const updateAspekField = (index: number, field: 'score' | 'description', value: string) => {
    setAspekNilai((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const computedAverageScore = (() => {
    const nums = aspekNilai.map((a) => Number(a.score.replace(',', '.')));
    if (aspekNilai.some((a) => !a.score.trim()) || nums.some((n) => isNaN(n))) return null;
    const sum = nums.reduce((acc, cur) => acc + cur, 0);
    return Number((sum / nums.length).toFixed(2));
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    for (const item of aspekNilai) {
      const parsed = Number(item.score.replace(',', '.'));
      if (!item.score.trim() || isNaN(parsed) || parsed < 0 || parsed > 100) {
        setErrorMsg(`Nilai untuk "${item.aspect}" wajib diisi angka antara 0 hingga 100.`);
        return;
      }
      if (!item.description.trim()) {
        setErrorMsg(`Deskripsi Kompetensi Penilaian untuk "${item.aspect}" wajib diisi sesuai sertifikat industri.`);
        return;
      }
    }

    const parsedScore = computedAverageScore ?? Number(nilaiAkhirIndustri.replace(',', '.'));

    if (sertifikatType === 'IMAGE') {
      const hasDepan = Boolean(depanFile || placement?.sertifikatDepanUrl);
      const hasBelakang = Boolean(belakangFile || placement?.sertifikatBelakangUrl);
      if (!hasDepan || !hasBelakang) {
        setErrorMsg('Harap unggah foto sertifikat bagian depan DAN bagian belakang.');
        return;
      }
    } else {
      const hasPdf = Boolean(pdfFile || placement?.sertifikatPdfUrl);
      if (!hasPdf) {
        setErrorMsg('Harap unggah file PDF sertifikat PKL.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('sertifikatType', sertifikatType);
      fd.append('nilaiAkhirIndustri', String(parsedScore));
      fd.append(
        'nilaiIndustriDetail',
        JSON.stringify(
          aspekNilai.map((item) => ({
            no: item.no,
            aspect: item.aspect,
            score: Number(item.score.replace(',', '.')),
            description: item.description.trim(),
          }))
        )
      );
      if (sertifikatType === 'IMAGE') {
        if (depanFile) fd.append('depanFile', depanFile);
        if (belakangFile) fd.append('belakangFile', belakangFile);
      } else {
        if (pdfFile) fd.append('pdfFile', pdfFile);
      }
      if (nilaiFile) fd.append('nilaiFile', nilaiFile);
      if (laporanFile) fd.append('laporanFile', laporanFile);
      fd.append('laporanLinkUrl', laporanLinkUrl.trim());

      const res = await fetch('/api/students/sertifikat', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();

      if (res.ok && json.success) {
        setPlacement(json.data);
        setDepanFile(null);
        setBelakangFile(null);
        setPdfFile(null);
        setNilaiFile(null);
        setLaporanFile(null);
        setDepanLocalPreview(null);
        setBelakangLocalPreview(null);
        setSuccessMsg('Portofolio PKL (sertifikat, nilai, dan laporan/presentasi) berhasil disimpan!');
        setRedirectCountdown(5);
        setShowCelebration(true);
      } else {
        setErrorMsg(json.error || 'Gagal menyimpan sertifikat.');
      }
    } catch (err: any) {
      setErrorMsg('Terjadi kesalahan jaringan saat mengunggah berkas.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveLaporanOnly = async () => {
    const trimmedLink = laporanLinkUrl.trim();
    const linkChanged = trimmedLink !== (placement?.laporanLinkUrl || '');
    if (!laporanFile && !linkChanged) return;
    setErrorMsg('');
    setSuccessMsg('');
    setSavingLaporan(true);
    try {
      const fd = new FormData();
      fd.append('uploadOnlyLaporan', 'true');
      if (laporanFile) fd.append('laporanFile', laporanFile);
      fd.append('laporanLinkUrl', trimmedLink);

      const res = await fetch('/api/students/sertifikat', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setPlacement(json.data);
        setLaporanFile(null);
        setLaporanLinkUrl(json.data?.laporanLinkUrl || '');
        setSuccessMsg(json.message || 'Laporan / link flipbook ujian berhasil disimpan!');
      } else {
        setErrorMsg(json.error || 'Gagal menyimpan laporan / link flipbook.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat menyimpan laporan.');
    } finally {
      setSavingLaporan(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-xs font-bold text-slate-400">Memuat status sertifikat PKL...</p>
      </div>
    );
  }

  const isUploaded = Boolean(
    placement &&
      (placement.sertifikatPdfUrl || (placement.sertifikatDepanUrl && placement.sertifikatBelakangUrl)) &&
      placement.nilaiAkhirIndustri !== null &&
      placement.nilaiAkhirIndustri !== undefined
  );

  const depanDisplayUrl = depanLocalPreview || placement?.sertifikatDepanUrl || null;
  const belakangDisplayUrl = belakangLocalPreview || placement?.sertifikatBelakangUrl || null;
  const pdfDisplayUrl = placement?.sertifikatPdfUrl || null;
  const nilaiFileDisplayUrl = placement?.nilaiAkhirFileUrl || null;
  const laporanFileDisplayUrl = placement?.laporanFileUrl || null;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/dashboard/students"
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-indigo-500 hover:text-indigo-400 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Dashboard</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight flex items-center space-x-2.5">
            <Award className="w-7 h-7 text-amber-500" />
            <span>Upload Portofolio PKL</span>
          </h1>
          <p className={`text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
            Unggah sertifikat PKL (foto depan &amp; belakang atau PDF), nilai kompetensi industri, serta file laporan/presentasi yang digunakan saat ujian.
          </p>
        </div>

        {hasSuratPenarikan && (
          <div
            className={`px-4 py-2 rounded-2xl text-xs font-semibold border flex items-center space-x-2 shrink-0 ${
              isUploaded
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
            }`}
          >
            {isUploaded ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{isUploaded ? 'Portofolio Tersimpan' : 'Belum Diunggah'}</span>
          </div>
        )}
      </div>

      {!hasSuratPenarikan ? (
        <div
          className={`p-8 rounded-2xl border shadow-sm text-center space-y-4 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-semibold">Menu Belum Tersedia</h2>
          <p className={`text-sm max-w-md mx-auto ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
            Fitur unggah sertifikat dan nilai akhir industri hanya terbuka secara otomatis setelah{' '}
            <strong>Surat Penarikan PKL</strong> Anda diterbitkan oleh Tata Usaha.
          </p>
          <Link
            href="/dashboard/students"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Dashboard</span>
          </Link>
        </div>
      ) : (
        <>
          {/* Info Industri */}
          {placement?.industry && (
            <div
              className={`p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                theme === 'dark' ? 'bg-slate-900/70 border-slate-800' : 'bg-indigo-50/60 border-indigo-200/70'
              }`}
            >
              <div className="flex items-center space-x-3.5">
                <div className="p-3 rounded-2xl bg-indigo-600 text-white shadow-md">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold text-indigo-500">
                    Industri Mitra PKL
                  </div>
                  <div className="text-base font-semibold">{placement.industry.name}</div>
                  <div className={`text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
                    {student?.name} ({student?.nis}) — {student?.className}
                  </div>
                </div>
              </div>
              {placement.sertifikatUploadedAt && (
                <div className={`text-xs font-medium ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
                  Terakhir diperbarui:{' '}
                  <span className="font-bold">
                    {new Date(placement.sertifikatUploadedAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-bold flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className={`p-6 sm:p-8 rounded-2xl border shadow-sm space-y-6 ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            {/* Pilih Format Sertifikat */}
            <div className="space-y-3">
              <label className="block text-sm font-semibold">
                1. Pilih Format Upload Sertifikat
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSertifikatType('IMAGE')}
                  className={`p-4 rounded-2xl border text-left transition-colors flex items-start space-x-3 cursor-pointer ${
                    sertifikatType === 'IMAGE'
                      ? 'bg-indigo-600/10 border-indigo-500 ring-2 ring-indigo-500/20'
                      : theme === 'dark'
                      ? 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <ImageIcon className={`w-5 h-5 mt-0.5 shrink-0 ${sertifikatType === 'IMAGE' ? 'text-indigo-500' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-xs font-semibold">Foto Depan &amp; Belakang</div>
                    <div className={`text-[11px] mt-0.5 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
                      Unggah 2 foto (JPG/PNG/WEBP), halaman depan dan halaman belakang sertifikat.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSertifikatType('PDF')}
                  className={`p-4 rounded-2xl border text-left transition-colors flex items-start space-x-3 cursor-pointer ${
                    sertifikatType === 'PDF'
                      ? 'bg-indigo-600/10 border-indigo-500 ring-2 ring-indigo-500/20'
                      : theme === 'dark'
                      ? 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <FileText className={`w-5 h-5 mt-0.5 shrink-0 ${sertifikatType === 'PDF' ? 'text-indigo-500' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-xs font-semibold">File PDF Sertifikat</div>
                    <div className={`text-[11px] mt-0.5 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
                      Unggah 1 dokumen PDF yang sudah menggabungkan halaman depan &amp; belakang.
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Area Upload Sertifikat */}
            {sertifikatType === 'IMAGE' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Foto Depan */}
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    theme === 'dark' ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Foto Sertifikat Depan *</span>
                    {depanDisplayUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewModal({ url: depanDisplayUrl, title: 'Sertifikat Depan' })}
                        className="text-xs font-bold text-indigo-500 hover:text-indigo-400 inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat</span>
                      </button>
                    )}
                  </div>
                  <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl cursor-pointer hover:border-indigo-500 transition-colors text-center">
                    <Upload className="w-6 h-6 text-indigo-500 mb-1.5" />
                    <span className="text-xs font-bold">
                      {depanFile ? depanFile.name : placement?.sertifikatDepanUrl ? 'Ganti Foto Depan' : 'Pilih Foto Depan (JPG/PNG)'}
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5">Maksimal 5 MB</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleFilePick(e, setDepanFile, setDepanLocalPreview)}
                    />
                  </label>
                  {depanDisplayUrl && (
                    <div className="text-[11px] font-bold text-emerald-500 flex items-center space-x-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{depanFile ? 'Siap diunggah' : 'Sudah tersimpan di server'}</span>
                    </div>
                  )}
                </div>

                {/* Foto Belakang */}
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    theme === 'dark' ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Foto Sertifikat Belakang *</span>
                    {belakangDisplayUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewModal({ url: belakangDisplayUrl, title: 'Sertifikat Belakang' })}
                        className="text-xs font-bold text-indigo-500 hover:text-indigo-400 inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat</span>
                      </button>
                    )}
                  </div>
                  <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl cursor-pointer hover:border-indigo-500 transition-colors text-center">
                    <Upload className="w-6 h-6 text-indigo-500 mb-1.5" />
                    <span className="text-xs font-bold">
                      {belakangFile ? belakangFile.name : placement?.sertifikatBelakangUrl ? 'Ganti Foto Belakang' : 'Pilih Foto Belakang (JPG/PNG)'}
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5">Maksimal 5 MB</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleFilePick(e, setBelakangFile, setBelakangLocalPreview)}
                    />
                  </label>
                  {belakangDisplayUrl && (
                    <div className="text-[11px] font-bold text-emerald-500 flex items-center space-x-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{belakangFile ? 'Siap diunggah' : 'Sudah tersimpan di server'}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={`p-5 rounded-2xl border space-y-3 ${
                  theme === 'dark' ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">File PDF Sertifikat PKL *</span>
                  {pdfDisplayUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewModal({ url: pdfDisplayUrl, title: 'Sertifikat PKL (PDF)' })}
                      className="text-xs font-bold text-indigo-500 hover:text-indigo-400 inline-flex items-center space-x-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Lihat PDF</span>
                    </button>
                  )}
                </div>
                <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl cursor-pointer hover:border-indigo-500 transition-colors text-center">
                  <FileText className="w-7 h-7 text-indigo-500 mb-1.5" />
                  <span className="text-xs font-bold">
                    {pdfFile ? pdfFile.name : pdfDisplayUrl ? 'Ganti File PDF Sertifikat' : 'Pilih File PDF Sertifikat'}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5">Format PDF, Maksimal 10 MB</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(e) => handleFilePick(e, setPdfFile)}
                  />
                </label>
                {(pdfFile || pdfDisplayUrl) && (
                  <div className="text-[11px] font-bold text-emerald-500 flex items-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{pdfFile ? 'File PDF siap diunggah' : 'File PDF sudah tersimpan di server'}</span>
                  </div>
                )}
              </div>
            )}

            {/* Nilai Akhir Industri */}
            <div className="space-y-4 pt-2 border-t border-inherit">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <label className="text-sm font-semibold">2. Penilaian Kompetensi dari Industri</label>
                </div>
                <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-bold">
                  <span>Rata-rata Nilai (Sertifikat):</span>
                  <span className="text-sm font-semibold">
                    {computedAverageScore !== null ? computedAverageScore : '-'}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-400">
                Isi nilai dan deskripsi kompetensi penilaian sesuai dengan yang tertera pada sertifikat / lembar penilaian industri. Nilai akhir akan dihitung otomatis dari rata-rata keempat aspek di bawah ini.
              </p>

              <div
                className={`overflow-x-auto rounded-2xl border ${
                  theme === 'dark' ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-white'
                }`}
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr
                      className={`text-[11px] font-semibold border-b ${
                        theme === 'dark'
                          ? 'bg-slate-950/70 border-slate-800 text-slate-400'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <th className="py-3 px-3 w-12 text-center">No.</th>
                      <th className="py-3 px-4 min-w-[210px]">Aspek Penilaian Kompetensi</th>
                      <th className="py-3 px-3 w-32">Nilai (0-100)</th>
                      <th className="py-3 px-4 min-w-[260px]">Deskripsi Kompetensi Penilaian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {aspekNilai.map((item, idx) => (
                      <tr key={item.no} className="align-top">
                        <td className="py-3.5 px-3 text-center font-bold text-slate-400">{item.no}.</td>
                        <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-100">
                          {item.aspect}
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            required
                            value={item.score}
                            onChange={(e) => updateAspekField(idx, 'score', e.target.value)}
                            placeholder="0 - 100"
                            className={`w-full px-3 py-2 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 ${
                              theme === 'dark'
                                ? 'bg-slate-800 border-slate-700 text-white'
                                : 'bg-white border-slate-300 text-slate-900'
                            }`}
                          />
                        </td>
                        <td className="py-3 px-4">
                          <textarea
                            rows={2}
                            required
                            value={item.description}
                            onChange={(e) => updateAspekField(idx, 'description', e.target.value)}
                            placeholder="Tuliskan deskripsi kompetensi sesuai sertifikat industri..."
                            className={`w-full px-3 py-2 rounded-xl border text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500 resize-y ${
                              theme === 'dark'
                                ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
                                : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                            }`}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold">Lembar Nilai Terpisah (Opsional)</label>
                    {nilaiFileDisplayUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewModal({ url: nilaiFileDisplayUrl, title: 'Lembar Nilai Akhir Industri' })}
                        className="text-xs font-bold text-indigo-500 hover:text-indigo-400 inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat</span>
                      </button>
                    )}
                  </div>
                  <label
                    className={`flex items-center justify-center space-x-2 px-4 py-3 rounded-xl border-2 border-dashed cursor-pointer hover:border-indigo-500 transition-colors ${
                      theme === 'dark' ? 'border-slate-700 bg-slate-800/40' : 'border-slate-300 bg-slate-50'
                    }`}
                  >
                    <Upload className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span className="text-xs font-bold truncate">
                      {nilaiFile
                        ? nilaiFile.name
                        : nilaiFileDisplayUrl
                        ? 'Ganti File Nilai Akhir'
                        : 'Unggah Foto/PDF Nilai (jika terpisah)'}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleFilePick(e, setNilaiFile)}
                    />
                  </label>
                  <p className="text-[11px] text-slate-400">
                    Kosongkan jika nilai sudah tercantum di bagian belakang sertifikat.
                  </p>
                </div>
            </div>

            {/* 3. File Laporan / Presentasi Ujian */}
            <div className="space-y-3 pt-2 border-t border-inherit">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-blue-500" />
                  <label className="text-sm font-semibold">3. File Laporan / Presentasi Ujian PKL</label>
                </div>
                {laporanFileDisplayUrl && (
                  <div className="flex items-center space-x-2">
                    {laporanFileDisplayUrl.toLowerCase().endsWith('.pdf') ? (
                      <button
                        type="button"
                        onClick={() => setPreviewModal({ url: laporanFileDisplayUrl, title: 'Laporan / Presentasi Ujian PKL' })}
                        className="text-xs font-bold text-indigo-500 hover:text-indigo-400 inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat</span>
                      </button>
                    ) : (
                      <a
                        href={laporanFileDisplayUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-indigo-500 hover:text-indigo-400 inline-flex items-center space-x-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Unduh File</span>
                      </a>
                    )}
                  </div>
                )}
              </div>

              <label
                className={`flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed cursor-pointer hover:border-blue-500 transition-colors ${
                  theme === 'dark' ? 'border-slate-700 bg-slate-800/40' : 'border-slate-300 bg-slate-50'
                }`}
              >
                <Upload className="w-6 h-6 text-blue-500 mb-1.5" />
                <span className="text-xs font-bold text-center">
                  {laporanFile
                    ? laporanFile.name
                    : laporanFileDisplayUrl
                    ? 'Ganti File Laporan / Presentasi'
                    : 'Klik untuk Unggah File Laporan atau Slide Presentasi'}
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5">
                  Format PDF, PPT, PPTX, DOC, atau DOCX (Maksimal 20 MB)
                </span>
                <input
                  type="file"
                  accept=".pdf,.ppt,.pptx,.doc,.docx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  onChange={(e) => handleFilePick(e, setLaporanFile)}
                />
              </label>

              {(laporanFile || laporanFileDisplayUrl || laporanLinkUrl.trim() !== (placement?.laporanLinkUrl || '')) && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-bold text-emerald-500 flex items-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {laporanFile
                        ? 'File laporan/presentasi siap diunggah'
                        : laporanFileDisplayUrl
                        ? 'File laporan/presentasi sudah tersimpan di server'
                        : 'Link laporan/flipbook siap disimpan'}
                    </span>
                  </div>
                </div>
              )}

              {/* Kolom URL Opsional untuk Laporan / Flipbook */}
              <div
                className={`p-4 rounded-2xl border space-y-2.5 ${
                  theme === 'dark' ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold">
                    Link Laporan / Flipbook (Opsional)
                  </label>
                  {placement?.laporanLinkUrl && (
                    <a
                      href={placement.laporanLinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-blue-500 hover:underline inline-flex items-center space-x-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Buka Link Tersimpan</span>
                    </a>
                  )}
                </div>
                <input
                  type="url"
                  value={laporanLinkUrl}
                  onChange={(e) => setLaporanLinkUrl(e.target.value)}
                  placeholder="https://heyzine.com/flip-book/... atau link Google Drive / Canva"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-blue-500 ${
                    theme === 'dark'
                      ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
                      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
                {(laporanFile || laporanLinkUrl.trim() !== (placement?.laporanLinkUrl || '')) && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingLaporan}
                      onClick={handleSaveLaporanOnly}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center space-x-1.5 cursor-pointer transition-colors"
                    >
                      {savingLaporan ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      <span>{savingLaporan ? 'Menyimpan...' : 'Simpan Laporan / Link Saja'}</span>
                    </button>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-400">
                File maupun link laporan/flipbook bersifat opsional dan terpisah — Anda dapat menyimpan sertifikat &amp; nilai terlebih dahulu, lalu mengunggah file atau menempelkan link laporan/flipbook di lain waktu.
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold shadow-sm flex items-center space-x-2 cursor-pointer transition-colors"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>
                  {submitting
                    ? 'Menyimpan...'
                    : laporanFile
                    ? 'Simpan Sertifikat, Nilai & Laporan'
                    : 'Simpan Sertifikat & Nilai'}
                </span>
              </button>
            </div>
          </form>
        </>
      )}

      {/* 🎉 POP-UP SELAMAT + BALON & PESTA SETELAH UPLOAD SERTIFIKAT */}
      {showCelebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-hidden">
          <style>{`
            @keyframes floatBalloon {
              0% { transform: translateY(110vh) rotate(-6deg); opacity: 0; }
              15% { opacity: 1; }
              50% { transform: translateY(35vh) rotate(6deg); }
              100% { transform: translateY(-25vh) rotate(-4deg); opacity: 0; }
            }
            @keyframes confettiFall {
              0% { transform: translateY(-10vh) rotate(0deg); opacity: 1; }
              100% { transform: translateY(105vh) rotate(720deg); opacity: 0.2; }
            }
            .balloon-float {
              animation: floatBalloon 4.8s ease-in-out infinite;
            }
            .confetti-fall {
              animation: confettiFall 3.6s linear infinite;
            }
          `}</style>

          {/* Dekorasi Balon & Confetti */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden">
            {[
              { left: '6%', delay: '0s', emoji: '🎈', size: 'text-5xl' },
              { left: '16%', delay: '0.7s', emoji: '🎉', size: 'text-4xl' },
              { left: '28%', delay: '1.2s', emoji: '🎈', size: 'text-6xl' },
              { left: '44%', delay: '0.4s', emoji: '🎊', size: 'text-4xl' },
              { left: '58%', delay: '1.5s', emoji: '🎈', size: 'text-5xl' },
              { left: '72%', delay: '0.2s', emoji: '✨', size: 'text-4xl' },
              { left: '84%', delay: '0.9s', emoji: '🎈', size: 'text-6xl' },
              { left: '92%', delay: '1.8s', emoji: '🥳', size: 'text-4xl' },
            ].map((b, i) => (
              <div
                key={i}
                style={{ left: b.left, animationDelay: b.delay }}
                className={`absolute bottom-0 ${b.size} balloon-float select-none`}
              >
                {b.emoji}
              </div>
            ))}
            {[
              { left: '10%', delay: '0s', color: 'bg-amber-400' },
              { left: '22%', delay: '0.5s', color: 'bg-rose-500' },
              { left: '35%', delay: '1.1s', color: 'bg-emerald-400' },
              { left: '48%', delay: '0.2s', color: 'bg-indigo-500' },
              { left: '63%', delay: '0.8s', color: 'bg-sky-400' },
              { left: '77%', delay: '0.3s', color: 'bg-pink-500' },
              { left: '89%', delay: '1.3s', color: 'bg-yellow-400' },
            ].map((c, i) => (
              <div
                key={`c-${i}`}
                style={{ left: c.left, animationDelay: c.delay }}
                className={`absolute top-0 w-3 h-3 rounded-sm ${c.color} confetti-fall`}
              />
            ))}
          </div>

          <div
            className={`relative z-10 w-full max-w-md rounded-2xl p-8 text-center border shadow-sm space-y-5 animate-in zoom-in-95 duration-300 ${
              theme === 'dark'
                ? 'bg-slate-900 border-amber-500/40 text-white'
                : 'bg-white border-amber-300 text-slate-900'
            }`}
          >
            <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm animate-bounce">
              <PartyPopper className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Prakerin Selesai!</span>
              </div>
              <h2 className="text-2xl font-semibold">Selamat! 🎉</h2>
              <p className={`text-sm leading-relaxed ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>
                Sertifikat PKL dan nilai akhir Anda di{' '}
                <strong className="text-indigo-500">{placement?.industry?.name || 'Industri Mitra'}</strong>{' '}
                berhasil disimpan. Anda telah menyelesaikan seluruh proses Prakerin!
              </p>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => router.push('/dashboard/students')}
                className="w-full py-3 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                Kembali ke Beranda ({redirectCountdown}s)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Preview */}
      {previewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div
            className={`w-full max-w-4xl rounded-2xl overflow-hidden border shadow-sm ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between p-4 border-b border-inherit">
              <h3 className="text-sm font-semibold">{previewModal.title}</h3>
              <div className="flex items-center space-x-2">
                <a
                  href={previewModal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-indigo-500/10 text-indigo-500 text-xs font-bold inline-flex items-center space-x-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka Tab Baru</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  className="p-1.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4 max-h-[75vh] overflow-auto flex items-center justify-center bg-slate-950/10">
              {previewModal.url.toLowerCase().endsWith('.pdf') ? (
                <iframe src={previewModal.url} className="w-full h-[65vh] rounded-xl border-0" />
              ) : (
                <img
                  src={previewModal.url}
                  alt={previewModal.title}
                  className="max-w-full max-h-[68vh] object-contain rounded-xl shadow"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
