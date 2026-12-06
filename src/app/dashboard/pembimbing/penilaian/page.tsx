'use client';

import { useState, useEffect, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  Award,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Search,
  Building2,
  ArrowLeft,
  Eye,
  X,
  ExternalLink,
  ClipboardList,
  Lock,
  Edit3,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

interface ScoreDraft {
  nilaiUjian: string;
  kehadiranPersen: string;
  hadirHari: string;
  sakitHari: string;
  izinHari: string;
  alpaHari: string;
  catatanPenilaian: string;
}

export default function PembimbingPenilaianPage() {
  const { status } = useSession();
  const { theme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmSaveStudent, setConfirmSaveStudent] = useState<any | null>(null);
  const [editingIds, setEditingIds] = useState<Record<string, boolean>>({});
  const [selectedPlacementIds, setSelectedPlacementIds] = useState<string[]>([]);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [confirmBulkSave, setConfirmBulkSave] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [periods, setPeriods] = useState<{ id: string; name: string; isActive: boolean }[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ScoreDraft>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [previewModal, setPreviewModal] = useState<{ url: string; title: string; placement?: any } | null>(null);

  const fetchStudents = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/pembimbing/penilaian?t=${Date.now()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        const list = json.students || [];
        setStudents(list);
        setPeriods(json.periods || []);
        const initialDrafts: Record<string, ScoreDraft> = {};
        list.forEach((s: any) => {
          const pl = s.placement;
          if (pl) {
            initialDrafts[pl.id] = {
              nilaiUjian: pl.nilaiUjian !== null && pl.nilaiUjian !== undefined ? String(pl.nilaiUjian) : '',
              kehadiranPersen: pl.kehadiranPersen !== null && pl.kehadiranPersen !== undefined ? String(pl.kehadiranPersen) : '',
              hadirHari: pl.hadirHari !== null && pl.hadirHari !== undefined ? String(pl.hadirHari) : '',
              sakitHari: pl.sakitHari !== null && pl.sakitHari !== undefined ? String(pl.sakitHari) : '',
              izinHari: pl.izinHari !== null && pl.izinHari !== undefined ? String(pl.izinHari) : '',
              alpaHari: pl.alpaHari !== null && pl.alpaHari !== undefined ? String(pl.alpaHari) : '',
              catatanPenilaian: pl.catatanPenilaian || '',
            };
          }
        });
        setDrafts(initialDrafts);
      } else {
        setErrorMsg(json.error || 'Gagal memuat data penilaian siswa.');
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

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (periodFilter !== 'ALL' && s.periodId !== periodFilter) return false;
      if (classFilter !== 'ALL' && s.className !== classFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match =
          s.name?.toLowerCase().includes(q) ||
          s.nis?.toLowerCase().includes(q) ||
          s.placement?.industry?.name?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [students, searchQuery, periodFilter, classFilter]);

  const updateDraft = (placementId: string, field: keyof ScoreDraft, value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [placementId]: {
        ...(prev[placementId] || {
          nilaiUjian: '',
          kehadiranPersen: '',
          hadirHari: '',
          sakitHari: '',
          izinHari: '',
          alpaHari: '',
          catatanPenilaian: '',
        }),
        [field]: value,
      },
    }));
  };

  const handleSaveStudent = async (student: any) => {
    const pl = student.placement;
    if (!pl) return;
    const d = drafts[pl.id];
    if (!d) return;

    setErrorMsg('');
    setSuccessMsg('');
    setSavingId(pl.id);

    try {
      const res = await fetch('/api/pembimbing/penilaian', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placementId: pl.id,
          ...d,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        const savedAt = json.data?.nilaiUpdatedAt || new Date().toISOString();
        setStudents((prev) =>
          prev.map((item) =>
            item.id === student.id && item.placement
              ? {
                  ...item,
                  placement: {
                    ...item.placement,
                    nilaiUjian: json.data?.nilaiUjian ?? (d.nilaiUjian === '' ? null : Number(d.nilaiUjian)),
                    sakitHari: json.data?.sakitHari ?? (d.sakitHari === '' ? null : Number(d.sakitHari)),
                    izinHari: json.data?.izinHari ?? (d.izinHari === '' ? null : Number(d.izinHari)),
                    alpaHari: json.data?.alpaHari ?? (d.alpaHari === '' ? null : Number(d.alpaHari)),
                    catatanPenilaian: d.catatanPenilaian || null,
                    nilaiUpdatedAt: savedAt,
                  },
                }
              : item
          )
        );
        setEditingIds((prev) => {
          const next = { ...prev };
          delete next[pl.id];
          return next;
        });
        setSuccessMsg(json.message || `Penilaian ${student.name} berhasil disimpan!`);
      } else {
        setErrorMsg(json.error || 'Gagal menyimpan penilaian.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat menyimpan penilaian.');
    } finally {
      setSavingId(null);
    }
  };

  const gradableFilteredIds = useMemo(
    () =>
      filteredStudents
        .filter((s) => Boolean(s.placement?.id && s.isWithdrawn))
        .map((s) => s.placement.id as string),
    [filteredStudents]
  );

  const isAllSelected =
    gradableFilteredIds.length > 0 && gradableFilteredIds.every((id) => selectedPlacementIds.includes(id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedPlacementIds((prev) => prev.filter((id) => !gradableFilteredIds.includes(id)));
    } else {
      setSelectedPlacementIds((prev) => Array.from(new Set([...prev, ...gradableFilteredIds])));
    }
  };

  const toggleSelectOne = (placementId: string) => {
    setSelectedPlacementIds((prev) =>
      prev.includes(placementId) ? prev.filter((id) => id !== placementId) : [...prev, placementId]
    );
  };

  const handleBulkUnlockRevision = () => {
    setEditingIds((prev) => {
      const next = { ...prev };
      selectedPlacementIds.forEach((pid) => {
        next[pid] = true;
      });
      return next;
    });
  };

  const handleBulkSaveConfirmed = async () => {
    const items = selectedPlacementIds
      .map((pid) => {
        const d = drafts[pid];
        if (!d) return null;
        return { placementId: pid, ...d };
      })
      .filter(Boolean);

    if (items.length === 0) return;

    setBulkSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/pembimbing/penilaian', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        const updatedMap = new Map<string, any>(
          (Array.isArray(json.data) ? json.data : []).map((u: any) => [u.id, u])
        );
        const nowIso = new Date().toISOString();
        setStudents((prev) =>
          prev.map((item) => {
            const pid = item.placement?.id;
            if (!pid || !updatedMap.has(pid)) return item;
            const u = updatedMap.get(pid);
            return {
              ...item,
              placement: {
                ...item.placement,
                nilaiUjian: u.nilaiUjian,
                sakitHari: u.sakitHari,
                izinHari: u.izinHari,
                alpaHari: u.alpaHari,
                catatanPenilaian: u.catatanPenilaian,
                nilaiUpdatedAt: u.nilaiUpdatedAt || nowIso,
              },
            };
          })
        );
        setEditingIds((prev) => {
          const next = { ...prev };
          selectedPlacementIds.forEach((pid) => delete next[pid]);
          return next;
        });
        setSelectedPlacementIds([]);
        setSuccessMsg(json.message || `Berhasil menyimpan nilai untuk ${items.length} siswa!`);
      } else {
        setErrorMsg(json.error || 'Gagal menyimpan nilai massal.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat menyimpan nilai massal.');
    } finally {
      setBulkSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-xs font-bold text-slate-400">Memuat data penilaian &amp; nilai sertifikat...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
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
          <ClipboardList className="w-7 h-7 text-indigo-500" />
          <span>Input Nilai Rapor &amp; Kehadiran</span>
        </h1>
        <p className={`text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
          Input nilai rapor PKL dan rekap ketidakhadiran (Sakit / Izin / Alpa) siswa bimbingan. Nilai akhir dari sertifikat industri tampil otomatis di samping setiap siswa.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama siswa, NIS, atau industri..."
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
            }`}
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Periode Prakerin</option>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} {p.isActive ? '(Aktif)' : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Kelas ({students.length} Siswa)</option>
            {classList.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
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

      {/* Bulk Action Bar */}
      {gradableFilteredIds.length > 0 && (
        <div
          className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={toggleSelectAll}
            className="inline-flex items-center space-x-2 text-xs font-semibold hover:text-indigo-500 cursor-pointer"
          >
            {isAllSelected ? (
              <CheckSquare className="w-4 h-4 text-indigo-500" />
            ) : (
              <Square className="w-4 h-4 text-slate-400" />
            )}
            <span>
              {isAllSelected ? 'Batal Pilih Semua' : `Pilih Semua (${gradableFilteredIds.length} Siswa)`}
            </span>
          </button>

          {selectedPlacementIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-indigo-500">
                {selectedPlacementIds.length} dipilih
              </span>
              <button
                type="button"
                onClick={handleBulkUnlockRevision}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold inline-flex items-center space-x-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Revisi Massal ({selectedPlacementIds.length})</span>
              </button>
              <button
                type="button"
                disabled={bulkSaving}
                onClick={() => setConfirmBulkSave(true)}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center space-x-1.5 cursor-pointer"
              >
                {bulkSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Kirim &amp; Update Nilai ({selectedPlacementIds.length})</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Daftar Kartu Penilaian Per Siswa */}
      <div className="space-y-4">
        {filteredStudents.length === 0 ? (
          <div
            className={`p-10 rounded-2xl border text-center text-xs text-slate-400 ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            Tidak ada siswa bimbingan yang ditemukan.
          </div>
        ) : (
          filteredStudents.map((s) => {
            const pl = s.placement;
            const d = pl ? drafts[pl.id] : null;
            const hasCertScore = pl && pl.nilaiAkhirIndustri !== null && pl.nilaiAkhirIndustri !== undefined;
            const certFileUrl = pl?.sertifikatPdfUrl || pl?.sertifikatDepanUrl || pl?.nilaiAkhirFileUrl || null;
            const isGraded = Boolean(pl?.nilaiUpdatedAt) || (pl?.nilaiUjian !== null && pl?.nilaiUjian !== undefined);
            const isEditing = Boolean(pl && editingIds[pl.id]);
            const isLocked = Boolean(pl && isGraded && !isEditing);
            const isWithdrawn = Boolean(s.isWithdrawn);
            const isSelected = Boolean(pl && isWithdrawn && selectedPlacementIds.includes(pl.id));

            return (
              <div
                key={s.id}
                className={`p-5 sm:p-6 rounded-2xl border shadow-sm space-y-4 transition-colors ${
                  isSelected
                    ? 'border-indigo-500 ring-1 ring-indigo-500/40 ' + (theme === 'dark' ? 'bg-slate-900' : 'bg-indigo-50/30')
                    : theme === 'dark'
                    ? 'bg-slate-900 border-slate-800'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-inherit pb-4">
                  <div className="flex items-start space-x-3">
                    {pl && isWithdrawn && (
                      <button
                        type="button"
                        onClick={() => toggleSelectOne(pl.id)}
                        className="mt-0.5 cursor-pointer text-slate-400 hover:text-indigo-500"
                        title="Pilih untuk aksi massal"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-indigo-500" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold">{s.name}</h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/10 text-indigo-500">
                          {s.className}
                        </span>
                        <span className="text-xs text-slate-400">NIS: {s.nis}</span>
                        {pl && !isWithdrawn && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/25">
                            <span>Sedang Berlangsung PKL</span>
                          </span>
                        )}
                        {pl?.allowEarlyGrading && !(pl?.suratPenarikanUrl || pl?.nomorPenarikan) && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                            <span>Penilaian Dini (Pokja)</span>
                          </span>
                        )}
                        {isGraded && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                            <Lock className="w-2.5 h-2.5" />
                            <span>Sudah Dinilai</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-slate-500 flex items-center space-x-1.5">
                        <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                        <span>{pl?.industry?.name || 'Belum memiliki penempatan industri'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Badge Nilai dari Sertifikat */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className={`px-3.5 py-2 rounded-2xl border text-xs font-semibold flex items-center space-x-2 ${
                        hasCertScore
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-500/10 border-slate-500/20 text-slate-400'
                      }`}
                    >
                      <Award className="w-4 h-4" />
                      <span>
                        Nilai Sertifikat: {hasCertScore ? pl.nilaiAkhirIndustri : 'Belum Diunggah'}
                      </span>
                    </div>

                    {certFileUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewModal({ url: certFileUrl, title: `Detail Sertifikat - ${s.name}`, placement: pl })}
                        className="px-3 py-2 rounded-2xl bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 text-xs font-bold inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Detail Sertifikat</span>
                      </button>
                    )}
                    {pl?.sertifikatBelakangUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            url: pl.sertifikatBelakangUrl,
                            title: `Detail Sertifikat (Belakang) - ${s.name}`,
                            placement: pl,
                          })
                        }
                        className="px-3 py-2 rounded-2xl bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 text-xs font-bold inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Belakang</span>
                      </button>
                    )}
                    {pl?.laporanFileUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            url: pl.laporanFileUrl,
                            title: `Laporan / Presentasi Ujian - ${s.name}`,
                          })
                        }
                        className="px-3 py-2 rounded-2xl bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 text-xs font-bold inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Laporan/PPT</span>
                      </button>
                    )}
                    {pl?.laporanLinkUrl && (
                      <a
                        href={pl.laporanLinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-2xl bg-sky-500/10 text-sky-500 hover:bg-sky-500/20 text-xs font-bold inline-flex items-center space-x-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Link Flipbook/Laporan</span>
                      </a>
                    )}
                  </div>
                </div>

                {!pl || !d ? (
                  <div className="text-xs text-slate-400 italic">
                    Siswa belum memiliki data penempatan PKL aktif.
                  </div>
                ) : !isWithdrawn ? (
                  <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-600 dark:text-sky-400 text-xs font-medium">
                    Siswa ini masih <strong>Sedang Berlangsung PKL</strong>. Input nilai ujian &amp; kehadiran hanya aktif setelah siswa ditarik (Surat Penarikan diterbitkan).
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold">Nilai Rapor (0-100)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        disabled={isLocked}
                        value={d.nilaiUjian}
                        onChange={(e) => updateDraft(pl.id, 'nilaiUjian', e.target.value)}
                        placeholder="0 - 100"
                        className={`w-full px-3 py-2 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed ${
                          theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-400">Sakit / Izin / Alpa (Hari)</label>
                      <div className="grid grid-cols-3 gap-1">
                        <input
                          type="number"
                          min="0"
                          disabled={isLocked}
                          title="Sakit (Hari)"
                          value={d.sakitHari}
                          onChange={(e) => updateDraft(pl.id, 'sakitHari', e.target.value)}
                          placeholder="S"
                          className={`w-full px-2 py-2 rounded-xl border text-xs text-center outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed ${
                            theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                          }`}
                        />
                        <input
                          type="number"
                          min="0"
                          disabled={isLocked}
                          title="Izin (Hari)"
                          value={d.izinHari}
                          onChange={(e) => updateDraft(pl.id, 'izinHari', e.target.value)}
                          placeholder="I"
                          className={`w-full px-2 py-2 rounded-xl border text-xs text-center outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed ${
                            theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                          }`}
                        />
                        <input
                          type="number"
                          min="0"
                          disabled={isLocked}
                          title="Alpa (Hari)"
                          value={d.alpaHari}
                          onChange={(e) => updateDraft(pl.id, 'alpaHari', e.target.value)}
                          placeholder="A"
                          className={`w-full px-2 py-2 rounded-xl border text-xs text-center outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed ${
                            theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-1">
                      <label className="block text-[11px] font-bold text-slate-400">Catatan (Opsional)</label>
                      <input
                        type="text"
                        disabled={isLocked}
                        value={d.catatanPenilaian}
                        onChange={(e) => updateDraft(pl.id, 'catatanPenilaian', e.target.value)}
                        placeholder="Catatan ujian/kehadiran..."
                        className={`w-full px-3 py-2 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed ${
                          theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>

                    {isLocked ? (
                      <button
                        type="button"
                        onClick={() => setEditingIds((prev) => ({ ...prev, [pl.id]: true }))}
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-md flex items-center justify-center space-x-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Revisi Nilai</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={savingId === pl.id}
                          onClick={() => setConfirmSaveStudent(s)}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold shadow-md flex items-center justify-center space-x-1.5 cursor-pointer"
                        >
                          {savingId === pl.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                          <span>Simpan</span>
                        </button>
                        {isGraded && isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIds((prev) => {
                                const next = { ...prev };
                                delete next[pl.id];
                                return next;
                              });
                              setDrafts((prev) => ({
                                ...prev,
                                [pl.id]: {
                                  nilaiUjian: pl.nilaiUjian ?? '',
                                  kehadiranPersen: pl.kehadiranPersen ?? '',
                                  hadirHari: pl.hadirHari ?? '',
                                  sakitHari: pl.sakitHari ?? '',
                                  izinHari: pl.izinHari ?? '',
                                  alpaHari: pl.alpaHari ?? '',
                                  catatanPenilaian: pl.catatanPenilaian ?? '',
                                },
                              }));
                            }}
                            className="py-2.5 px-2.5 rounded-xl border border-inherit text-xs font-semibold hover:bg-slate-500/10 cursor-pointer"
                            title="Batalkan revisi"
                          >
                            Batal
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {pl?.nilaiUpdatedAt && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Terakhir dinilai pada{' '}
                    <strong className="font-medium">
                      {new Date(pl.nilaiUpdatedAt).toLocaleString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      WIB
                    </strong>
                  </p>
                )}
              </div>
            );
          })
        )}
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
                {!previewModal.url.startsWith('data:') && (
                  <a
                    href={previewModal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-indigo-500/10 text-indigo-500 text-xs font-bold inline-flex items-center space-x-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Tab Baru</span>
                  </a>
                )}
                <a
                  href={previewModal.url}
                  download={previewModal.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center space-x-1"
                >
                  <span>Unduh</span>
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
                {previewModal.url.startsWith('data:application/pdf') || previewModal.url.toLowerCase().endsWith('.pdf') ? (
                  <iframe src={previewModal.url} className="w-full h-[55vh] rounded-xl border-0 bg-white" />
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
                return (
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
                    {details.length > 0 ? (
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
                    ) : (
                      <p className="text-xs text-slate-400 italic">
                        Rincian deskripsi kompetensi per aspek belum diisi oleh siswa.
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Simpan Nilai */}
      {confirmSaveStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div
            className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
              theme === 'dark' ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="px-5 py-4 border-b border-inherit flex items-center justify-between">
              <h3 className="text-sm font-bold">Konfirmasi Penyimpanan Nilai</h3>
              <button
                type="button"
                onClick={() => setConfirmSaveStudent(null)}
                className="p-1 rounded-lg hover:bg-slate-500/10 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Apakah Anda yakin ingin menyimpan nilai ujian &amp; kehadiran untuk siswa{' '}
                <strong>{confirmSaveStudent.name}</strong> ({confirmSaveStudent.className})?
              </p>
              {confirmSaveStudent.placement && drafts[confirmSaveStudent.placement.id] && (
                <div className="p-3 rounded-xl border border-inherit bg-slate-500/5 space-y-1 text-[11px]">
                  <p>
                    Nilai Rapor: <strong>{drafts[confirmSaveStudent.placement.id].nilaiUjian || '-'}</strong>
                  </p>
                  <p>
                    Ketidakhadiran (S / I / A):{' '}
                    <strong>
                      {drafts[confirmSaveStudent.placement.id].sakitHari || 0} /{' '}
                      {drafts[confirmSaveStudent.placement.id].izinHari || 0} /{' '}
                      {drafts[confirmSaveStudent.placement.id].alpaHari || 0} hari
                    </strong>
                  </p>
                  {drafts[confirmSaveStudent.placement.id].catatanPenilaian && (
                    <p>Catatan: {drafts[confirmSaveStudent.placement.id].catatanPenilaian}</p>
                  )}
                </div>
              )}
              <p className="text-[11px] text-slate-400">
                Waktu penilaian akan tercatat otomatis pada sistem.
              </p>
            </div>
            <div className="px-5 py-3.5 border-t border-inherit flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setConfirmSaveStudent(null)}
                className="px-4 py-2 rounded-xl border border-inherit text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = confirmSaveStudent;
                  setConfirmSaveStudent(null);
                  await handleSaveStudent(target);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center space-x-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Ya, Simpan Nilai</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Bulk Simpan / Update Nilai */}
      {confirmBulkSave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div
            className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
              theme === 'dark' ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="px-5 py-4 border-b border-inherit flex items-center justify-between">
              <h3 className="text-sm font-bold">Konfirmasi Simpan Nilai Massal</h3>
              <button
                type="button"
                onClick={() => setConfirmBulkSave(false)}
                className="p-1 rounded-lg hover:bg-slate-500/10 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2 text-xs">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Apakah Anda yakin ingin mengirim dan memperbarui nilai untuk{' '}
                <strong>{selectedPlacementIds.length} siswa</strong> yang dipilih?
              </p>
              <p className="text-[11px] text-slate-400">
                Setelah disimpan, seluruh kolom nilai siswa tersebut akan otomatis dikunci dan waktu penilaian tercatat.
              </p>
            </div>
            <div className="px-5 py-3.5 border-t border-inherit flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setConfirmBulkSave(false)}
                className="px-4 py-2 rounded-xl border border-inherit text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmBulkSave(false);
                  await handleBulkSaveConfirmed();
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center space-x-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Ya, Simpan Massal</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
