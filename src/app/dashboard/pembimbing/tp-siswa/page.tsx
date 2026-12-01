'use client';

import { useState, useEffect, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  BookOpen,
  Building2,
  Plus,
  Trash2,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Search,
  Users,
  ArrowLeft,
  CopyCheck,
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

interface TpItem {
  id: string;
  tujuan: string;
  capaian?: string;
}

export default function PembimbingTpSiswaPage() {
  const { status } = useSession();
  const { theme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndustryFilter, setSelectedIndustryFilter] = useState('ALL');

  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [tpList, setTpList] = useState<TpItem[]>([{ id: 'tp-1', tujuan: '', capaian: '' }]);
  const [applyToSameIndustry, setApplyToSameIndustry] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchStudents = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/pembimbing/tp-siswa?t=${Date.now()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        const list = json.students || [];
        setStudents(list);
        if (selectedStudent) {
          const updated = list.find((s: any) => s.id === selectedStudent.id);
          if (updated) {
            setSelectedStudent(updated);
            const existingTp = updated.placement?.tpList || [];
            setTpList(existingTp.length > 0 ? existingTp : [{ id: 'tp-1', tujuan: '', capaian: '' }]);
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

  const industries = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((s) => {
      if (s.placement?.industry?.id) {
        map.set(s.placement.industry.id, s.placement.industry.name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (selectedIndustryFilter !== 'ALL' && s.placement?.industry?.id !== selectedIndustryFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match =
          s.name?.toLowerCase().includes(q) ||
          s.nis?.toLowerCase().includes(q) ||
          s.className?.toLowerCase().includes(q) ||
          s.placement?.industry?.name?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [students, searchQuery, selectedIndustryFilter]);

  const handleSelectStudent = (student: any) => {
    setSelectedStudent(student);
    setErrorMsg('');
    setSuccessMsg('');
    setApplyToSameIndustry(false);
    const existingTp = student.placement?.tpList || [];
    setTpList(existingTp.length > 0 ? existingTp : [{ id: `tp-${Date.now()}`, tujuan: '', capaian: '' }]);
  };

  const handleAddTpRow = () => {
    setTpList((prev) => [...prev, { id: `tp-${Date.now()}-${prev.length + 1}`, tujuan: '', capaian: '' }]);
  };

  const handleRemoveTpRow = (id: string) => {
    setTpList((prev) => (prev.length <= 1 ? [{ id: 'tp-1', tujuan: '', capaian: '' }] : prev.filter((item) => item.id !== id)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent?.placement?.id) return;
    setErrorMsg('');
    setSuccessMsg('');

    const validTp = tpList.filter((item) => item.tujuan.trim() !== '');
    if (validTp.length === 0) {
      setErrorMsg('Isi minimal satu Tujuan Pembelajaran (TP).');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/pembimbing/tp-siswa', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placementId: selectedStudent.placement.id,
          tpList: validTp,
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
        <p className="text-xs font-bold text-slate-400">Memuat daftar siswa bimbingan...</p>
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
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center space-x-2.5">
          <BookOpen className="w-7 h-7 text-indigo-500" />
          <span>TP Siswa (Tujuan Pembelajaran)</span>
        </h1>
        <p className={`text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
          Isi dan sesuaikan Tujuan Pembelajaran (TP) PKL untuk masing-masing siswa bimbingan sesuai bidang kerja di industrinya.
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
        {/* Daftar Siswa Bimbingan */}
        <div
          className={`lg:col-span-5 p-5 rounded-3xl border shadow-xl space-y-4 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, NIS, kelas, atau industri..."
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                  theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <select
              value={selectedIndustryFilter}
              onChange={(e) => setSelectedIndustryFilter(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 ${
                theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            >
              <option value="ALL">Semua Industri ({industries.length})</option>
              {industries.map((ind) => (
                <option key={ind.id} value={ind.id}>
                  {ind.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
            {filteredStudents.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Tidak ada siswa bimbingan yang cocok.
              </div>
            ) : (
              filteredStudents.map((s) => {
                const isSelected = selectedStudent?.id === s.id;
                const tpCount = s.placement?.tpList?.length || 0;
                const hasPlacement = Boolean(s.placement);
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!hasPlacement}
                    onClick={() => handleSelectStudent(s)}
                    className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed space-y-1.5 ${
                      isSelected
                        ? 'bg-indigo-600/10 border-indigo-500 ring-2 ring-indigo-500/20'
                        : theme === 'dark'
                        ? 'bg-slate-800/40 border-slate-800 hover:border-slate-700'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold truncate">{s.name}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                          !hasPlacement
                            ? 'bg-slate-500/15 text-slate-400'
                            : tpCount > 0
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-amber-500/15 text-amber-500'
                        }`}
                      >
                        {!hasPlacement ? 'Belum Ada DUDI' : tpCount > 0 ? `${tpCount} TP` : 'Belum Diisi'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center justify-between">
                      <span>
                        {s.nis} • {s.className}
                      </span>
                    </div>
                    {s.placement?.industry?.name && (
                      <div className="text-[11px] font-bold text-indigo-500 flex items-center space-x-1 truncate">
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{s.placement.industry.name}</span>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Editor TP Siswa */}
        <div
          className={`lg:col-span-7 p-6 rounded-3xl border shadow-xl ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          {!selectedStudent ? (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center space-y-3">
              <Users className="w-10 h-10 text-slate-400" />
              <h3 className="text-base font-extrabold">Pilih Siswa Bimbingan</h3>
              <p className="text-xs text-slate-400 max-w-sm">
                Klik salah satu siswa di daftar sebelah kiri untuk mengisi atau mengubah Tujuan Pembelajaran (TP) PKL sesuai industrinya.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-inherit pb-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">
                    {selectedStudent.placement?.industry?.name}
                  </div>
                  <h2 className="text-lg font-black">{selectedStudent.name}</h2>
                  <p className="text-xs text-slate-400">
                    NIS {selectedStudent.nis} • {selectedStudent.className}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddTpRow}
                  className="px-3.5 py-2 rounded-xl bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 text-xs font-extrabold inline-flex items-center space-x-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Baris TP</span>
                </button>
              </div>

              <div className="space-y-3">
                {tpList.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border space-y-2.5 ${
                      theme === 'dark' ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-indigo-500">Tujuan Pembelajaran #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTpRow(item.id)}
                        className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title="Hapus TP"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      required
                      value={item.tujuan}
                      onChange={(e) =>
                        setTpList((prev) =>
                          prev.map((row) => (row.id === item.id ? { ...row, tujuan: e.target.value } : row))
                        )
                      }
                      placeholder="Contoh: Siswa mampu melakukan instalasi, konfigurasi, dan troubleshooting jaringan LAN/MikroTik..."
                      className={`w-full px-3.5 py-2 rounded-xl border text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                        theme === 'dark' ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                    <input
                      type="text"
                      value={item.capaian || ''}
                      onChange={(e) =>
                        setTpList((prev) =>
                          prev.map((row) => (row.id === item.id ? { ...row, capaian: e.target.value } : row))
                        )
                      }
                      placeholder="Catatan / Indikator Capaian (opsional)"
                      className={`w-full px-3.5 py-2 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-indigo-500 ${
                        theme === 'dark' ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                ))}
              </div>

              {/* Opsi salin ke semua siswa di industri yang sama */}
              <label
                className={`flex items-start space-x-3 p-3.5 rounded-2xl border cursor-pointer ${
                  theme === 'dark' ? 'bg-indigo-950/20 border-indigo-500/30' : 'bg-indigo-50/70 border-indigo-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={applyToSameIndustry}
                  onChange={(e) => setApplyToSameIndustry(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
                <div className="text-xs">
                  <span className="font-extrabold flex items-center space-x-1.5">
                    <CopyCheck className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Terapkan TP ini ke semua siswa bimbingan di {selectedStudent.placement?.industry?.name}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    Memudahkan pengisian apabila ada beberapa siswa bimbingan Anda yang PKL di industri yang sama.
                  </span>
                </div>
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black shadow-lg shadow-indigo-600/30 flex items-center space-x-2 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{saving ? 'Menyimpan...' : 'Simpan TP Siswa'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
