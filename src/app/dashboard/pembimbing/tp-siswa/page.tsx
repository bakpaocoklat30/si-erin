'use client';

import { useState, useEffect, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  BookOpen,
  Building2,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Search,
  Users,
  ArrowLeft,
  CopyCheck,
  Info,
  Eye,
  X,
  ExternalLink,
  Award,
  Briefcase,
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

interface TpItem {
  id: string;
  kode: string;
  tujuan: string;
  capaian?: string;
}

const DEFAULT_TPS: TpItem[] = [
  { id: 'tp-1', kode: 'TP 1', tujuan: 'Menerapkan soft skills yang dibutuhkan dalam dunia kerja', capaian: '' },
  { id: 'tp-2', kode: 'TP 2', tujuan: 'Menerapkan norma, POS, dan K3LH yang ada pada dunia kerja', capaian: '' },
  { id: 'tp-3', kode: 'TP 3', tujuan: 'Memahami alur bisnis dunia kerja tempat PKL dan wawasan wirausaha', capaian: '' },
  { id: 'tp-4', kode: 'TP 4', tujuan: 'Menerapkan kompetensi teknis pada ', capaian: '' },
  { id: 'tp-5', kode: 'TP 5', tujuan: 'Menerapkan kompetensi teknis pada ', capaian: '' },
  { id: 'tp-6', kode: 'TP 6', tujuan: 'Menerapkan kompetensi teknis pada ', capaian: '' },
];

export default function PembimbingTpSiswaPage() {
  const { status } = useSession();
  const { theme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [periods, setPeriods] = useState<{ id: string; name: string; isActive: boolean }[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');

  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [tpList, setTpList] = useState<TpItem[]>(DEFAULT_TPS);
  const [applyToSameIndustry, setApplyToSameIndustry] = useState(true);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [previewModal, setPreviewModal] = useState<{ url: string; title: string; placement?: any } | null>(null);

  const fetchStudents = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/pembimbing/tp-siswa?t=${Date.now()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        const list = json.students || [];
        setStudents(list);
        setPeriods(json.periods || []);
        if (selectedStudent) {
          const updated = list.find((s: any) => s.id === selectedStudent.id);
          if (updated) {
            setSelectedStudent(updated);
            setTpList(updated.placement?.tpList || DEFAULT_TPS);
          }
        }
      } else {
        setErrorMsg(json.error || 'Gagal memuat data siswa bimbingan.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat memuat data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated') {
      fetchStudents();
    }
  }, [status]);

  const classList = useMemo(() => {
    const setCls = new Set<string>();
    students.forEach((s) => {
      if (s.className) setCls.add(s.className);
    });
    return Array.from(setCls).sort();
  }, [students]);

  // Kelompokkan siswa per industri
  const industryGroups = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const map = new Map<string, { industryId: string; industryName: string; sector?: string; jobDescription?: string; students: any[] }>();

    students.forEach((s) => {
      if (periodFilter !== 'ALL' && s.periodId !== periodFilter) return;
      if (classFilter !== 'ALL' && s.className !== classFilter) return;

      const indId = s.placement?.industry?.id || 'NO_INDUSTRY';
      const indName = s.placement?.industry?.name || 'Belum Ada Penempatan Industri';

      if (q) {
        const match =
          s.name?.toLowerCase().includes(q) ||
          s.nis?.toLowerCase().includes(q) ||
          s.className?.toLowerCase().includes(q) ||
          indName.toLowerCase().includes(q);
        if (!match) return;
      }

      if (!map.has(indId)) {
        map.set(indId, {
          industryId: indId,
          industryName: indName,
          sector: s.placement?.industry?.sector,
          jobDescription: s.placement?.industry?.jobDescription,
          students: [],
        });
      }
      map.get(indId)!.students.push(s);
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.industryId === 'NO_INDUSTRY') return 1;
      if (b.industryId === 'NO_INDUSTRY') return -1;
      return a.industryName.localeCompare(b.industryName);
    });
  }, [students, searchQuery, periodFilter, classFilter]);

  const handleSelectStudent = (student: any, defaultApplyAll = true) => {
    setSelectedStudent(student);
    setErrorMsg('');
    setSuccessMsg('');
    setApplyToSameIndustry(defaultApplyAll);
    setTpList(student.placement?.tpList || DEFAULT_TPS);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent?.placement?.id) return;
    setErrorMsg('');
    setSuccessMsg('');

    const hasEmptyTp = tpList.some((tp) => !tp.tujuan.trim());
    if (hasEmptyTp) {
      setErrorMsg('Seluruh TP 1 sampai TP 6 wajib terisi.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/pembimbing/tp-siswa', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placementId: selectedStudent.placement.id,
          tpList,
          applyToSameIndustry,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setSuccessMsg(json.message || 'TP Siswa berhasil disimpan!');
        await fetchStudents();
      } else {
        setErrorMsg(json.error || 'Gagal menyimpan TP Siswa.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat menyimpan TP Siswa.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-xs font-bold text-slate-400">Memuat daftar industri &amp; siswa bimbingan...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="space-y-1">
        <Link
          href="/dashboard/pembimbing"
          className="inline-flex items-center space-x-1.5 text-xs font-bold text-indigo-500 hover:text-indigo-400 mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Siswa Bimbingan</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight flex items-center space-x-2.5">
          <BookOpen className="w-7 h-7 text-indigo-500" />
          <span>TP Siswa (Tujuan Pembelajaran)</span>
        </h1>
        <p className={`text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
          Dikelompokkan per industri mitra. TP 1–3 sudah terisi standar, sedangkan TP 4–6 diisi oleh pembimbing sesuai kompetensi industri/sertifikat PKL.
        </p>
      </div>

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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Panel Kiri: Kelompok Per Industri -> Siswa */}
        <div
          className={`lg:col-span-5 p-5 rounded-2xl border shadow-sm space-y-4 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 ${
                theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            >
              <option value="ALL">Semua Periode</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.isActive ? '(Aktif)' : ''}
                </option>
              ))}
            </select>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 ${
                theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            >
              <option value="ALL">Semua Kelas ({students.length})</option>
              {classList.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama industri, siswa, NIS, atau kelas..."
              className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            />
          </div>

          <div className="space-y-4 max-h-[68vh] overflow-y-auto pr-1">
            {industryGroups.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Tidak ada industri atau siswa bimbingan yang cocok.
              </div>
            ) : (
              industryGroups.map((grp) => (
                <div
                  key={grp.industryId}
                  className={`rounded-2xl border overflow-hidden ${
                    theme === 'dark' ? 'bg-slate-800/30 border-slate-800' : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  {/* Header Nama Industri */}
                  <div
                    className={`p-3.5 border-b border-inherit flex items-start justify-between gap-2 ${
                      theme === 'dark' ? 'bg-indigo-950/30' : 'bg-indigo-50/80'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center space-x-1.5 text-indigo-500">
                        <Building2 className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-semibold truncate">{grp.industryName}</span>
                      </div>
                      {grp.sector && (
                        <div className="text-[11px] text-slate-400 truncate pl-5">
                          Bidang: {grp.sector}
                        </div>
                      )}
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-500 shrink-0">
                      {grp.students.length} Siswa
                    </span>
                  </div>

                  {/* Daftar Siswa di Bawah Nama Industri */}
                  <div className="p-2 space-y-1.5">
                    {grp.students.map((s) => {
                      const isSelected = selectedStudent?.id === s.id;
                      const hasPlacement = Boolean(s.placement);
                      const isFilled = Boolean(s.placement?.hasCustomTp);

                      return (
                        <button
                          key={s.id}
                          type="button"
                          disabled={!hasPlacement}
                          onClick={() => handleSelectStudent(s, grp.students.length > 1)}
                          className={`w-full p-2.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                              : theme === 'dark'
                              ? 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                              : 'bg-white border-slate-200 hover:border-indigo-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{s.name}</div>
                            <div
                              className={`text-[10px] ${
                                isSelected ? 'text-indigo-100' : 'text-slate-400'
                              }`}
                            >
                              {s.nis} • {s.className}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : !hasPlacement
                                ? 'bg-slate-500/15 text-slate-400'
                                : isFilled
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-amber-500/15 text-amber-500'
                            }`}
                          >
                            {!hasPlacement ? 'Kosong' : !s.isWithdrawn ? 'Sedang PKL' : isFilled ? 'Sudah Diisi' : 'Default'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Panel Kanan: Editor TP 1 - TP 6 */}
        <div
          className={`lg:col-span-7 p-6 rounded-2xl border shadow-sm ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          {!selectedStudent ? (
            <div className="h-full min-h-[380px] flex flex-col items-center justify-center text-center space-y-3">
              <Users className="w-10 h-10 text-slate-400" />
              <h3 className="text-base font-semibold">Pilih Industri &amp; Siswa Bimbingan</h3>
              <p className="text-xs text-slate-400 max-w-sm">
                Klik nama siswa di bawah kelompok industri pada panel sebelah kiri untuk mengisi TP 1 – TP 6.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              {/* Info Siswa, Bidang Kerja & Sertifikat */}
              <div className="border-b border-inherit pb-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold text-indigo-500 flex items-center space-x-1">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>{selectedStudent.placement?.industry?.name}</span>
                    </div>
                    <h2 className="text-lg font-semibold">{selectedStudent.name}</h2>
                    <p className="text-xs text-slate-400">
                      NIS {selectedStudent.nis} • {selectedStudent.className}
                    </p>
                  </div>

                  {/* Tombol Lihat Sertifikat jika sudah diupload siswa */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedStudent.placement?.sertifikatPdfUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            url: selectedStudent.placement.sertifikatPdfUrl,
                            title: `Sertifikat PDF - ${selectedStudent.name}`,
                            placement: selectedStudent.placement,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 text-xs font-bold inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Sertifikat PDF</span>
                      </button>
                    )}
                    {selectedStudent.placement?.sertifikatDepanUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            url: selectedStudent.placement.sertifikatDepanUrl,
                            title: `Sertifikat Depan - ${selectedStudent.name}`,
                            placement: selectedStudent.placement,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 text-xs font-bold inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Sertifikat Depan</span>
                      </button>
                    )}
                    {selectedStudent.placement?.sertifikatBelakangUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            url: selectedStudent.placement.sertifikatBelakangUrl,
                            title: `Sertifikat Belakang - ${selectedStudent.name}`,
                            placement: selectedStudent.placement,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 text-xs font-bold inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>Sertifikat Belakang</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Bidang Kerja Industri */}
                {(selectedStudent.placement?.industry?.jobDescription || selectedStudent.placement?.industry?.sector) && (
                  <div
                    className={`p-3 rounded-xl border text-xs flex items-start space-x-2 ${
                      theme === 'dark' ? 'bg-slate-800/50 border-slate-700 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <Briefcase className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Bidang Kerja / Jenis Industri: </span>
                      <span>
                        {selectedStudent.placement.industry.jobDescription || selectedStudent.placement.industry.sector}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Petunjuk Pengisian */}
              <div
                className={`p-4 rounded-2xl border flex items-start space-x-3 text-xs ${
                  theme === 'dark'
                    ? 'bg-amber-950/30 border-amber-500/30 text-amber-300'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                <Info className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold">Petunjuk Pengisian TP 1 – TP 6:</div>
                  <p className="leading-relaxed opacity-90">
                    <strong>TP 1 sampai TP 3</strong> sudah terisi secara standar. Untuk{' '}
                    <strong>TP 4, TP 5, dan TP 6</strong>, silakan lengkapi kalimat{' '}
                    <em>&quot;Menerapkan kompetensi teknis pada ...&quot;</em> dengan melihat{' '}
                    <strong>Sertifikat Prakerin</strong> siswa (bagian belakang/nilai kompetensi) atau{' '}
                    <strong>Bidang Kerja Industri</strong> tempat siswa melaksanakan PKL.
                  </p>
                </div>
              </div>

              {/* Daftar TP 1 - TP 6 */}
              {!selectedStudent.isWithdrawn && (
                <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-600 dark:text-sky-400 text-xs font-medium">
                  Siswa ini masih <strong>Sedang Berlangsung PKL</strong>. Pengisian TP 1–6 hanya aktif setelah siswa ditarik (Surat Penarikan diterbitkan).
                </div>
              )}

              <div className="space-y-3">
                {tpList.map((item, idx) => {
                  const isStandard = idx < 3;
                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border space-y-2 ${
                        isStandard
                          ? theme === 'dark'
                            ? 'bg-slate-800/30 border-slate-800'
                            : 'bg-slate-50 border-slate-200'
                          : theme === 'dark'
                          ? 'bg-indigo-950/20 border-indigo-500/30'
                          : 'bg-indigo-50/40 border-indigo-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-semibold ${
                            isStandard ? 'text-slate-500 dark:text-slate-300' : 'text-indigo-500'
                          }`}
                        >
                          {item.kode}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isStandard
                              ? 'bg-slate-500/15 text-slate-500 dark:text-slate-400'
                              : 'bg-indigo-500/15 text-indigo-500'
                          }`}
                        >
                          {isStandard ? 'Isian Standar' : 'Diisi Pembimbing'}
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        required
                        disabled={!selectedStudent.isWithdrawn}
                        value={item.tujuan}
                        onChange={(e) =>
                          setTpList((prev) =>
                            prev.map((row) => (row.id === item.id ? { ...row, tujuan: e.target.value } : row))
                          )
                        }
                        placeholder="Menerapkan kompetensi teknis pada ..."
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed ${
                          theme === 'dark' ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Opsi terapkan ke semua siswa di industri yang sama */}
              <label
                className={`flex items-start space-x-3 p-3.5 rounded-2xl border cursor-pointer ${
                  theme === 'dark' ? 'bg-indigo-950/20 border-indigo-500/30' : 'bg-indigo-50/70 border-indigo-200'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!selectedStudent.isWithdrawn}
                  checked={applyToSameIndustry}
                  onChange={(e) => setApplyToSameIndustry(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
                />
                <div className="text-xs">
                  <span className="font-semibold flex items-center space-x-1.5">
                    <CopyCheck className="w-3.5 h-3.5 text-indigo-500" />
                    <span>
                      Terapkan TP 1–6 ini ke seluruh siswa bimbingan di {selectedStudent.placement?.industry?.name}
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    Karena TP per industri sama, centang opsi ini agar semua siswa di industri ini langsung terisi sekaligus.
                  </span>
                </div>
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving || !selectedStudent.isWithdrawn}
                  className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-sm flex items-center space-x-2 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{saving ? 'Menyimpan...' : 'Simpan TP 1–6'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Modal Preview Sertifikat */}
      {previewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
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
            <div className="p-4 max-h-[78vh] overflow-auto space-y-5">
              <div className="flex items-center justify-center bg-black/10 rounded-2xl p-2">
                {previewModal.url.toLowerCase().endsWith('.pdf') ? (
                  <iframe src={previewModal.url} className="w-full h-[55vh] rounded-xl border-0" />
                ) : (
                  <img
                    src={previewModal.url}
                    alt={previewModal.title}
                    className="max-w-full max-h-[55vh] object-contain rounded-xl shadow"
                  />
                )}
              </div>

              {previewModal.placement && (() => {
                const pl = previewModal.placement;
                let details: any[] = [];
                if (pl.nilaiIndustriDetail) {
                  try {
                    const parsed = typeof pl.nilaiIndustriDetail === 'string'
                      ? JSON.parse(pl.nilaiIndustriDetail)
                      : pl.nilaiIndustriDetail;
                    if (Array.isArray(parsed)) details = parsed;
                  } catch {}
                }
                if (details.length === 0 && (pl.nilaiAkhirIndustri === null || pl.nilaiAkhirIndustri === undefined)) {
                  return null;
                }
                return (
                  {!selectedStudent.isWithdrawn && (
                <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-600 dark:text-sky-400 text-xs font-medium">
                  Siswa ini masih <strong>Sedang Berlangsung PKL</strong>. Pengisian TP 1–6 hanya aktif setelah siswa ditarik (Surat Penarikan diterbitkan).
                </div>
              )}

              <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-400">
                        Rincian Nilai & Deskripsi Kompetensi Industri
                      </h4>
                      {pl.nilaiAkhirIndustri !== null && pl.nilaiAkhirIndustri !== undefined && (
                        <span className="px-3 py-1 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/30">
                          Nilai Akhir: {pl.nilaiAkhirIndustri}
                        </span>
                      )}
                    </div>
                    {details.length > 0 && (
                      <div className={`overflow-x-auto rounded-2xl border ${theme === 'dark' ? 'border-slate-800' : 'border-slate-200'}`}>
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className={`text-[11px] font-semibold border-b ${theme === 'dark' ? 'bg-slate-950/60 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                              <th className="py-2.5 px-3 w-10 text-center">No.</th>
                              <th className="py-2.5 px-3">Aspek Penilaian Kompetensi</th>
                              <th className="py-2.5 px-3 w-20 text-center">Nilai</th>
                              <th className="py-2.5 px-3">Deskripsi Kompetensi Penilaian</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {details.map((item: any, idx: number) => (
                              <tr key={idx}>
                                <td className="py-2.5 px-3 text-center font-bold text-slate-400">{item.no ?? idx + 1}.</td>
                                <td className="py-2.5 px-3 font-bold">{item.aspect}</td>
                                <td className="py-2.5 px-3 text-center font-semibold text-indigo-500">{item.score}</td>
                                <td className="py-2.5 px-3 text-slate-500 dark:text-slate-300">{item.description || '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
