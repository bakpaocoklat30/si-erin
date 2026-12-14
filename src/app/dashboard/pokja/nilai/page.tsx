'use client';

import { useSession } from 'next-auth/react';
import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import PokjaSubNav from '@/components/pokja-subnav';
import {
  Award,
  Search,
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Users,
  FileCheck2,
  Calculator,
  Eye,
  X,
  Building2,
  UserCheck,
  BookOpen,
  Edit3,
  Save,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronDown,
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

export default function PokjaNilaiSiswaPage() {
  const { data: session, status } = useSession();
  const { theme } = useTheme();

  const userRole = (session?.user as any)?.role || 'POKJA';

  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<any[]>([]);
  const [periods, setPeriods] = useState<{ id: string; name: string; isActive: boolean }[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  // Filter & Sort state
  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState('ALL');
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [classDropdownOpen, setClassDropdownOpen] = useState(false);
  const classDropdownRef = useRef<HTMLDivElement>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<
    'student' | 'industry' | 'certScore' | 'examScore' | 'attendance' | 'tp' | 'pokjaStatus' | null
  >(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const handleSort = (
    key: 'student' | 'industry' | 'certScore' | 'examScore' | 'attendance' | 'tp' | 'pokjaStatus'
  ) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  // Preview modal sertifikat & TP
  const [previewModal, setPreviewModal] = useState<{ url: string; title: string; placement?: any } | null>(null);
  const [tpModalStudent, setTpModalStudent] = useState<any>(null);
  const [tpExportModalOpen, setTpExportModalOpen] = useState(false);
  const [selectedExportClasses, setSelectedExportClasses] = useState<string[]>([]);

  // Modal Penilaian Khusus Pokja (meskipun PKL belum selesai)
  const [gradeModalStudent, setGradeModalStudent] = useState<any>(null);
  const [gradeForm, setGradeForm] = useState({
    nilaiAkhirIndustri: '',
    nilaiUjian: '',
    kehadiranPersen: '',
    catatanPenilaian: '',
  });
  const [savingGrade, setSavingGrade] = useState(false);
  const [togglingEarlyId, setTogglingEarlyId] = useState<string | null>(null);
  const [gradeError, setGradeError] = useState('');
  const [gradeSuccessMsg, setGradeSuccessMsg] = useState('');

  const handleToggleEarlyGrading = async (student: any) => {
    const nextVal = !Boolean(student.placement?.allowEarlyGrading);
    setTogglingEarlyId(student.id);
    setErrorMsg('');
    try {
      const res = await fetch('/api/pokja/nilai', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.id,
          allowEarlyGrading: nextVal,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Gagal mengubah izin penilaian dini.');
      } else {
        setGradeSuccessMsg(
          nextVal
            ? `Penilaian dini untuk ${student.name} diaktifkan — Guru Pembimbing kini dapat mengisi nilai & TP.`
            : `Izin penilaian dini untuk ${student.name} dinonaktifkan.`
        );
        await fetchNilai();
        setTimeout(() => setGradeSuccessMsg(''), 4000);
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat mengubah izin penilaian dini.');
    } finally {
      setTogglingEarlyId(null);
    }
  };

  const openGradeModal = (student: any) => {
    const pl = student.placement;
    setGradeError('');
    setGradeModalStudent(student);
    setGradeForm({
      nilaiAkhirIndustri: pl?.nilaiAkhirIndustri !== null && pl?.nilaiAkhirIndustri !== undefined ? String(pl.nilaiAkhirIndustri) : '',
      nilaiUjian: pl?.nilaiUjian !== null && pl?.nilaiUjian !== undefined ? String(pl.nilaiUjian) : '',
      kehadiranPersen: pl?.kehadiranPersen !== null && pl?.kehadiranPersen !== undefined ? String(pl.kehadiranPersen) : '',
      catatanPenilaian: pl?.catatanPenilaian || '',
    });
  };

  const handleSaveSpecialGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeModalStudent) return;
    setSavingGrade(true);
    setGradeError('');
    try {
      const res = await fetch('/api/pokja/nilai', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: gradeModalStudent.id,
          nilaiAkhirIndustri: gradeForm.nilaiAkhirIndustri,
          nilaiUjian: gradeForm.nilaiUjian,
          kehadiranPersen: gradeForm.kehadiranPersen,
          catatanPenilaian: gradeForm.catatanPenilaian,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setGradeError(json.error || 'Gagal menyimpan nilai siswa.');
      } else {
        setGradeSuccessMsg(`Nilai khusus untuk ${gradeModalStudent.name} berhasil disimpan.`);
        setGradeModalStudent(null);
        await fetchNilai();
        setTimeout(() => setGradeSuccessMsg(''), 4000);
      }
    } catch {
      setGradeError('Terjadi kesalahan jaringan saat menyimpan nilai.');
    } finally {
      setSavingGrade(false);
    }
  };

  const fetchNilai = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/pokja/nilai?t=${Date.now()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setStudents(json.students || []);
        setPeriods(json.periods || []);
      } else {
        setErrorMsg(json.error || 'Gagal memuat data nilai siswa.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat memuat data nilai siswa.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated') {
      fetchNilai();
    }
  }, [status]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (classDropdownRef.current && !classDropdownRef.current.contains(e.target as Node)) {
        setClassDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const classList = useMemo(() => {
    const clsSet = new Set<string>();
    students.forEach((s) => {
      if (s.className) clsSet.add(s.className);
    });
    return Array.from(clsSet).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return students.filter((s) => {
      if (periodFilter !== 'ALL' && s.periodId !== periodFilter) return false;
      if (selectedClasses.length > 0 && !selectedClasses.includes(s.className)) return false;
      if (statusFilter === 'AKTIF_PKL' && (!s.placement || s.isNaturallyWithdrawn)) return false;
      if (statusFilter === 'BELUM_UPLOAD_LAPORAN' && (!s.isNaturallyWithdrawn || s.hasLaporan)) return false;
      if (statusFilter === 'SIAP_DIUJI' && (!s.isNaturallyWithdrawn || !s.hasLaporan)) return false;
      if (statusFilter === 'TP_NILAI_KURANG' && (!s.hasLaporan || (s.hasCustomTp && s.isGraded))) return false;
      if (statusFilter === 'SELESAI_PKL' && !(s.hasLaporan && s.hasUploadedCert && s.hasCustomTp && s.isGraded)) return false;

      if (q) {
        const match =
          s.name?.toLowerCase().includes(q) ||
          s.nis?.toLowerCase().includes(q) ||
          s.placement?.industry?.name?.toLowerCase().includes(q) ||
          s.teacher?.name?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [students, searchQuery, periodFilter, selectedClasses, statusFilter]);

  const sortedStudents = useMemo(() => {
    if (!sortKey) return filteredStudents;
    const dir = sortDir === 'asc' ? 1 : -1;

    const compareNullableNumber = (aVal: any, bVal: any) => {
      const aNum = aVal !== null && aVal !== undefined && !isNaN(Number(aVal)) ? Number(aVal) : null;
      const bNum = bVal !== null && bVal !== undefined && !isNaN(Number(bVal)) ? Number(bVal) : null;
      if (aNum === null && bNum === null) return 0;
      if (aNum === null) return 1;
      if (bNum === null) return -1;
      return (aNum - bNum) * dir;
    };

    return [...filteredStudents].sort((a, b) => {
      switch (sortKey) {
        case 'student':
          return (a.name || '').localeCompare(b.name || '', 'id') * dir;
        case 'industry':
          return (
            (a.placement?.industry?.name || '').localeCompare(
              b.placement?.industry?.name || '',
              'id'
            ) * dir
          );
        case 'certScore':
          return compareNullableNumber(
            a.placement?.nilaiAkhirIndustri,
            b.placement?.nilaiAkhirIndustri
          );
        case 'examScore':
          return compareNullableNumber(a.placement?.nilaiUjian, b.placement?.nilaiUjian);
        case 'attendance': {
          const getAttendanceMetric = (pl: any) => {
            if (!pl) return null;
            if (pl.kehadiranPersen !== null && pl.kehadiranPersen !== undefined && !isNaN(Number(pl.kehadiranPersen))) {
              return Number(pl.kehadiranPersen);
            }
            if (pl.sakitHari !== null || pl.izinHari !== null || pl.alpaHari !== null || pl.hadirHari !== null) {
              return -((pl.sakitHari ?? 0) + (pl.izinHari ?? 0) + (pl.alpaHari ?? 0));
            }
            return null;
          };
          return compareNullableNumber(
            getAttendanceMetric(a.placement),
            getAttendanceMetric(b.placement)
          );
        }
        case 'tp':
          return ((a.hasCustomTp ? 1 : 0) - (b.hasCustomTp ? 1 : 0)) * dir;
        case 'pokjaStatus': {
          const scoreA = a.isGraded ? 2 : a.placement?.allowEarlyGrading ? 1 : 0;
          const scoreB = b.isGraded ? 2 : b.placement?.allowEarlyGrading ? 1 : 0;
          return (scoreA - scoreB) * dir;
        }
        default:
          return 0;
      }
    });
  }, [filteredStudents, sortKey, sortDir]);

  const renderSortIcon = (
    key: 'student' | 'industry' | 'certScore' | 'examScore' | 'attendance' | 'tp' | 'pokjaStatus'
  ) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 opacity-45 shrink-0" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-indigo-500 shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-indigo-500 shrink-0" />
    );
  };

  const stats = useMemo(() => {
    const total = filteredStudents.length;
    const uploadedCert = filteredStudents.filter((s) => s.hasUploadedCert).length;
    const graded = filteredStudents.filter((s) => s.isGraded).length;

    const certScores = filteredStudents
      .map((s) => s.placement?.nilaiAkhirIndustri)
      .filter((v) => v !== null && v !== undefined && !isNaN(Number(v)))
      .map(Number);

    const examScores = filteredStudents
      .map((s) => s.placement?.nilaiUjian)
      .filter((v) => v !== null && v !== undefined && !isNaN(Number(v)))
      .map(Number);

    const avgCert =
      certScores.length > 0
        ? (certScores.reduce((a, b) => a + b, 0) / certScores.length).toFixed(1)
        : '-';
    const avgExam =
      examScores.length > 0
        ? (examScores.reduce((a, b) => a + b, 0) / examScores.length).toFixed(1)
        : '-';

    return { total, uploadedCert, graded, avgCert, avgExam };
  }, [filteredStudents]);

  const handleExportXlsx = () => {
    const params = new URLSearchParams({
      export: 'xlsx',
      periodId: periodFilter,
      className: selectedClasses.length === 1 ? selectedClasses[0] : 'ALL',
      ...(selectedClasses.length > 0 ? { classNames: selectedClasses.join(',') } : {}),
      status: statusFilter,
      q: searchQuery,
    });
    window.location.href = `/api/pokja/nilai?${params.toString()}`;
  };

  const toggleClassFilter = (clsName: string) => {
    setSelectedClasses((prev) =>
      prev.includes(clsName) ? prev.filter((c) => c !== clsName) : [...prev, clsName]
    );
  };

  const classExportOptions = useMemo(() => {
    const counts = new Map<string, number>();
    students.forEach((s) => {
      if (periodFilter !== 'ALL' && s.periodId !== periodFilter) return;
      if (!s.className) return;
      counts.set(s.className, (counts.get(s.className) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true }));
  }, [students, periodFilter]);

  const openTpExportModal = () => {
    if (selectedClasses.length > 0) {
      const validSet = new Set(classExportOptions.map((c) => c.name));
      setSelectedExportClasses(selectedClasses.filter((c) => validSet.has(c)));
    } else {
      setSelectedExportClasses([]);
    }
    setTpExportModalOpen(true);
  };

  const toggleExportClass = (clsName: string) => {
    setSelectedExportClasses((prev) =>
      prev.includes(clsName) ? prev.filter((c) => c !== clsName) : [...prev, clsName]
    );
  };

  const handleExportTpXlsx = () => {
    if (selectedExportClasses.length === 0) return;
    const params = new URLSearchParams({
      export: 'tp_xlsx',
      periodId: periodFilter,
      classNames: selectedExportClasses.join(','),
      status: statusFilter,
      q: searchQuery,
    });
    setTpExportModalOpen(false);
    window.location.href = `/api/pokja/nilai?${params.toString()}`;
  };

  const renderPreviewButtons = (pl: any, studentName: string) => {
    if (!pl) return null;
    const buttons: { label: string; url: string }[] = [];
    if (pl.sertifikatPdfUrl) {
      buttons.push({ label: 'PDF', url: pl.sertifikatPdfUrl });
    }
    if (pl.sertifikatDepanUrl) {
      buttons.push({ label: 'Depan', url: pl.sertifikatDepanUrl });
    }
    if (pl.sertifikatBelakangUrl) {
      buttons.push({ label: 'Belakang', url: pl.sertifikatBelakangUrl });
    }
    if (buttons.length === 0 && !pl.laporanFileUrl) return null;

    return (
      <div className="flex flex-wrap gap-1 mt-1.5">
        {buttons.map((b) => (
          <button
            key={b.label}
            type="button"
            onClick={() =>
              setPreviewModal({
                url: b.url,
                title: `Detail Sertifikat (${b.label}) - ${studentName}`,
                placement: pl,
              })
            }
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>{b.label}</span>
          </button>
        ))}
        {pl.laporanFileUrl && (
          pl.laporanFileUrl.toLowerCase().endsWith('.pdf') ? (
            <button
              type="button"
              onClick={() =>
                setPreviewModal({
                  url: pl.laporanFileUrl,
                  title: `Laporan / Presentasi - ${studentName}`,
                })
              }
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>Laporan/PPT</span>
            </button>
          ) : (
            <a
              href={pl.laporanFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors"
            >
              <Download className="w-3 h-3" />
              <span>Laporan/PPT</span>
            </a>
          )
        )}
      </div>
    );
  };

  if (status === 'loading' || loading) {
    return (
      <div
        className={`min-h-[70vh] flex items-center justify-center ${
          theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
        }`}
      >
        <div className="flex items-center space-x-3">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
          <span className="text-xs font-semibold">Memuat Rekap Nilai Siswa PKL...</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen p-6 sm:p-8 space-y-6 transition-colors duration-300 ${
        theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <PokjaSubNav group="rekap" />
      {/* Header Banner */}
      <div
        className={`border rounded-2xl p-6 sm:p-8 shadow-sm relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${
          theme === 'dark'
            ? 'bg-slate-900 border-white/10 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/10 border border-indigo-500/30 text-indigo-600 dark:text-indigo-400">
            <Award className="w-3.5 h-3.5" />
            <span>Portal Pokja Prakerin ({userRole})</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Rekap <span className="text-indigo-600 dark:text-indigo-400">Nilai Siswa PKL</span>
          </h1>
          <p className={`text-xs sm:text-sm max-w-2xl ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
            Pantau nilai sertifikat industri, nilai ujian pembimbing, kehadiran, serta status upload sertifikat seluruh siswa PKL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openTpExportModal}
            className="px-4 py-3 rounded-2xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors flex items-center space-x-2 shadow-sm cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Ekspor TP Siswa</span>
          </button>

          <button
            type="button"
            onClick={handleExportXlsx}
            className="px-5 py-3 rounded-2xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors flex items-center space-x-2 shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor XLSX</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          className={`p-4 rounded-2xl border flex items-center space-x-3.5 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-500">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400">Total Siswa</p>
            <p className="text-xl font-semibold text-indigo-600 dark:text-indigo-400">{stats.total}</p>
          </div>
        </div>

        <div
          className={`p-4 rounded-2xl border flex items-center space-x-3.5 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500">
            <FileCheck2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400">Upload Sertifikat</p>
            <p className="text-xl font-semibold text-amber-600 dark:text-amber-400">
              {stats.uploadedCert} <span className="text-xs font-normal text-slate-400">/ {stats.total}</span>
            </p>
          </div>
        </div>

        <div
          className={`p-4 rounded-2xl border flex items-center space-x-3.5 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400">Sudah Dinilai Ujian</p>
            <p className="text-xl font-semibold text-emerald-600 dark:text-emerald-400">
              {stats.graded} <span className="text-xs font-normal text-slate-400">/ {stats.total}</span>
            </p>
          </div>
        </div>

        <div
          className={`p-4 rounded-2xl border flex items-center space-x-3.5 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-500">
            <Calculator className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400">Rata-rata (Sertif / Ujian)</p>
            <p className="text-lg font-semibold text-purple-600 dark:text-purple-400">
              {stats.avgCert} <span className="text-slate-400 font-normal">/</span> {stats.avgExam}
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-bold flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {gradeSuccessMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{gradeSuccessMsg}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div
        className={`p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-12 gap-3 ${
          theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div className="sm:col-span-4 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari siswa, NIS, industri, pembimbing..."
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
              theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
            }`}
          />
        </div>

        <div className="sm:col-span-3">
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 ${
              theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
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

        <div className="sm:col-span-2 relative" ref={classDropdownRef}>
          <button
            type="button"
            onClick={() => setClassDropdownOpen((o) => !o)}
            className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 flex items-center justify-between gap-1.5 cursor-pointer ${
              theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
            }`}
          >
            <span className="truncate">
              {selectedClasses.length === 0
                ? `Semua Kelas (${classList.length})`
                : selectedClasses.length === 1
                  ? selectedClasses[0]
                  : `${selectedClasses.length} Kelas Dipilih`}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${classDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {classDropdownOpen && (
            <div
              className={`absolute left-0 right-0 sm:w-64 mt-1.5 z-30 rounded-2xl border shadow-lg p-3 space-y-2 ${
                theme === 'dark' ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSelectedClasses([])}
                  className="font-semibold text-slate-500 hover:text-indigo-500 cursor-pointer"
                >
                  Semua Kelas
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedClasses([...classList])}
                  className="font-semibold text-indigo-500 hover:underline cursor-pointer"
                >
                  Pilih Semua
                </button>
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1 pr-1 text-xs">
                {classList.map((c) => {
                  const checked = selectedClasses.includes(c);
                  return (
                    <label
                      key={c}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
                        checked
                          ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-semibold'
                          : theme === 'dark'
                            ? 'hover:bg-slate-800/70'
                            : 'hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleClassFilter(c)}
                        className="rounded border-slate-400 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="truncate">{c}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="sm:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 ${
              theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Status PKL &amp; Penilaian</option>
            <option value="AKTIF_PKL">Aktif PKL (Belum Ditarik)</option>
            <option value="BELUM_UPLOAD_LAPORAN">Belum Upload Laporan (Sudah Ditarik)</option>
            <option value="SIAP_DIUJI">Sudah Upload Laporan &amp; Sertifikat / Siap Diuji</option>
            <option value="TP_NILAI_KURANG">TP / Nilai Kurang</option>
            <option value="SELESAI_PKL">Selesai PKL (Berkas &amp; TP Lengkap)</option>
          </select>
        </div>
      </div>

      {/* Tabel Data Nilai */}
      <div
        className={`rounded-2xl border shadow-sm overflow-hidden ${
          theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr
                className={`text-[11px] font-semibold border-b ${
                  theme === 'dark' ? 'bg-slate-950/60 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                <th className="py-3.5 px-4">No</th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('student')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>Siswa &amp; Kelas</span>
                    {renderSortIcon('student')}
                  </button>
                </th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('industry')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>Industri &amp; Pembimbing</span>
                    {renderSortIcon('industry')}
                  </button>
                </th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('certScore')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>Sertifikat &amp; Nilai Industri</span>
                    {renderSortIcon('certScore')}
                  </button>
                </th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('examScore')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>Nilai Ujian</span>
                    {renderSortIcon('examScore')}
                  </button>
                </th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('attendance')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>Kehadiran</span>
                    {renderSortIcon('attendance')}
                  </button>
                </th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('tp')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>TP Siswa</span>
                    {renderSortIcon('tp')}
                  </button>
                </th>
                <th className="py-3.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('pokjaStatus')}
                    className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer ml-auto"
                  >
                    <span>Penilaian Pokja</span>
                    {renderSortIcon('pokjaStatus')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-xs">
              {sortedStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 font-semibold">
                    Tidak ada data nilai siswa yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                sortedStudents.map((s, idx) => {
                  const pl = s.placement;
                  const hasCertScore = pl && pl.nilaiAkhirIndustri !== null && pl.nilaiAkhirIndustri !== undefined;
                  const hasExamScore = pl && pl.nilaiUjian !== null && pl.nilaiUjian !== undefined;
                  const hasAttendancePercent = pl && pl.kehadiranPersen !== null && pl.kehadiranPersen !== undefined;
                  const hasAttendanceDays = Boolean(
                    pl &&
                      ((pl.hadirHari !== null && pl.hadirHari !== undefined) ||
                        (pl.sakitHari !== null && pl.sakitHari !== undefined) ||
                        (pl.izinHari !== null && pl.izinHari !== undefined) ||
                        (pl.alpaHari !== null && pl.alpaHari !== undefined))
                  );
                  const hasAttendance = Boolean(hasAttendancePercent || hasAttendanceDays);

                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors align-top"
                    >
                      <td className="py-3.5 px-4 font-mono text-slate-400">{idx + 1}</td>

                      <td className="py-3.5 px-4">
                        <Link
                          href={`/dashboard/pokja/rekap-kelas/${s.id}`}
                          className="font-bold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline transition-colors"
                          title={`Lihat detail profil ${s.name}`}
                        >
                          {s.name}
                        </Link>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                          NIS: {s.nis} • {s.className}
                        </p>
                        {s.periodName && (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {s.periodName}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 space-y-1">
                        <div className="flex items-start gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                          {pl?.industry?.id && pl?.industry?.name ? (
                            <Link
                              href={`/dashboard/pokja/industries/${pl.industry.id}`}
                              className="font-semibold text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline transition-colors"
                              title={`Lihat detail industri ${pl.industry.name}`}
                            >
                              {pl.industry.name}
                            </Link>
                          ) : (
                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                              {pl?.industry?.name || 'Belum Ditempatkan'}
                            </span>
                          )}
                        </div>
                        <div className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          {s.teacher?.id && s.teacher?.name ? (
                            <Link
                              href={`/dashboard/pokja/pembimbing/${s.teacher.id}`}
                              className="hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline font-medium"
                              title={`Lihat profil & log ${s.teacher.name}`}
                            >
                              {s.teacher.name}
                            </Link>
                          ) : (
                            <span>{s.teacher?.name || 'Belum Diplot Pembimbing'}</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {s.hasUploadedCert ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              Sertifikat ✓
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/10 text-slate-500 border border-slate-500/20">
                              Belum Upload
                            </span>
                          )}

                          {hasCertScore && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                              Nilai: {pl.nilaiAkhirIndustri}
                            </span>
                          )}
                        </div>
                        {renderPreviewButtons(pl, s.name)}
                      </td>

                      <td className="py-3.5 px-4">
                        {hasExamScore ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                            {pl.nilaiUjian}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Belum dinilai</span>
                        )}
                        {pl?.catatanPenilaian && (
                          <p className="text-[10px] text-slate-400 mt-1 max-w-[180px] line-clamp-2" title={pl.catatanPenilaian}>
                            {pl.catatanPenilaian}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {hasAttendance ? (
                          <div className="space-y-0.5">
                            {hasAttendancePercent && (
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400 block">
                                {pl.kehadiranPersen}%
                              </span>
                            )}
                            {hasAttendanceDays && (
                              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                                {pl.hadirHari !== null && pl.hadirHari !== undefined ? `H:${pl.hadirHari} ` : ''}
                                S:{pl.sakitHari ?? 0} I:{pl.izinHari ?? 0} A:{pl.alpaHari ?? 0}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {pl ? (
                          <div className="space-y-1.5">
                            {s.hasCustomTp ? (
                              <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                Diisi ✓
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/10 text-slate-500 border border-slate-500/20">
                                Default
                              </span>
                            )}
                            <div>
                              <button
                                type="button"
                                onClick={() => setTpModalStudent(s)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors cursor-pointer"
                              >
                                <BookOpen className="w-3 h-3" />
                                <span>Lihat TP</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {pl ? (
                          <div className="flex flex-col items-end gap-1.5">
                            {!s.isNaturallyWithdrawn && (
                              <button
                                type="button"
                                onClick={() => handleToggleEarlyGrading(s)}
                                disabled={togglingEarlyId === s.id}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                                  pl.allowEarlyGrading
                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/25'
                                    : theme === 'dark'
                                      ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                                }`}
                                title="Izinkan Guru Pembimbing menilai siswa ini meskipun PKL belum selesai"
                              >
                                {togglingEarlyId === s.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3 h-3" />
                                )}
                                <span>{pl.allowEarlyGrading ? 'Penilaian Dini Aktif ✓' : 'Izinkan Penilaian Dini'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => openGradeModal(s)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer whitespace-nowrap"
                              title="Input atau ubah nilai langsung oleh Pokja"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{s.isGraded ? 'Edit Nilai' : 'Input Nilai'}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Belum ada PKL</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Preview Sertifikat */}
      {previewModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className={`w-full max-w-4xl rounded-2xl border shadow-sm overflow-hidden flex flex-col max-h-[90vh] ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold truncate">{previewModal.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex-1 overflow-auto space-y-5">
              <div className="flex items-center justify-center bg-slate-950/30 rounded-2xl p-2">
                {previewModal.url.toLowerCase().endsWith('.pdf') ? (
                  <iframe src={previewModal.url} className="w-full h-[55vh] rounded-xl border border-slate-700" />
                ) : (
                  <img
                    src={previewModal.url}
                    alt={previewModal.title}
                    className="max-w-full max-h-[55vh] object-contain rounded-xl"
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

      {/* Modal Detail TP Siswa */}
      {tpModalStudent && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className={`w-full max-w-2xl rounded-2xl border shadow-sm overflow-hidden flex flex-col max-h-[85vh] ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Tujuan Pembelajaran (TP 1 - TP 6)</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {tpModalStudent.name} ({tpModalStudent.className}) • {tpModalStudent.placement?.industry?.name || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTpModalStudent(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto">
              {(tpModalStudent.placement?.tpList || []).map((tp: any) => (
                <div
                  key={tp.id}
                  className={`p-3.5 rounded-2xl border space-y-1 ${
                    theme === 'dark' ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                      {tp.kode}
                    </span>
                    {tp.capaian && (
                      <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Capaian: {tp.capaian}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed">{tp.tujuan}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Penilaian Khusus Pokja (meskipun PKL belum selesai) */}
      {gradeModalStudent && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className={`w-full max-w-lg rounded-2xl border shadow-sm overflow-hidden flex flex-col ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Penilaian Khusus Pokja</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {gradeModalStudent.name} ({gradeModalStudent.className})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGradeModalStudent(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSpecialGrade} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 leading-relaxed">
                Gunakan menu ini untuk memberikan atau memperbarui nilai siswa dalam kondisi khusus meskipun masa PKL belum selesai atau belum ditarik.
              </div>

              {gradeError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 font-semibold">
                  {gradeError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-500 dark:text-slate-400">
                    Nilai Industri (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    placeholder="Contoh: 88"
                    value={gradeForm.nilaiAkhirIndustri}
                    onChange={(e) => setGradeForm({ ...gradeForm, nilaiAkhirIndustri: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-500 dark:text-slate-400">
                    Nilai Ujian (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    placeholder="Contoh: 85"
                    value={gradeForm.nilaiUjian}
                    onChange={(e) => setGradeForm({ ...gradeForm, nilaiUjian: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-500 dark:text-slate-400">
                    Kehadiran (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    placeholder="Contoh: 95"
                    value={gradeForm.kehadiranPersen}
                    onChange={(e) => setGradeForm({ ...gradeForm, kehadiranPersen: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-500 dark:text-slate-400">
                  Catatan / Alasan Penilaian Khusus
                </label>
                <textarea
                  rows={3}
                  placeholder="Contoh: Siswa membutuhkan nilai lebih awal untuk keperluan administrasi kelulusan / kondisi khusus."
                  value={gradeForm.catatanPenilaian}
                  onChange={(e) => setGradeForm({ ...gradeForm, catatanPenilaian: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGradeModalStudent(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingGrade}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold cursor-pointer"
                >
                  {savingGrade ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{savingGrade ? 'Menyimpan...' : 'Simpan Nilai'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Pilih Kelas untuk Ekspor TP Per Siswa */}
      {tpExportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className={`w-full max-w-lg rounded-2xl border shadow-sm overflow-hidden flex flex-col max-h-[85vh] ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-500" />
                <h3 className="text-sm font-bold">Ekspor TP Per Siswa</h3>
              </div>
              <button
                type="button"
                onClick={() => setTpExportModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}>
                  Pilih kelas yang akan diekspor data TP 1–6 &amp; capaian per siswa:
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedExportClasses(classExportOptions.map((c) => c.name))}
                    className="px-2.5 py-1 rounded-lg font-semibold bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedExportClasses([])}
                    className="px-2.5 py-1 rounded-lg font-semibold bg-slate-500/10 text-slate-500 hover:bg-slate-500/20 cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              {classExportOptions.length === 0 ? (
                <div className="py-8 text-center text-slate-400">
                  Tidak ada kelas yang tersedia untuk periode ini.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                  {classExportOptions.map((cls) => {
                    const checked = selectedExportClasses.includes(cls.name);
                    return (
                      <label
                        key={cls.name}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500 dark:text-indigo-300'
                            : theme === 'dark'
                              ? 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                              : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-2 font-semibold truncate">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleExportClass(cls.name)}
                            className="rounded border-slate-400 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="truncate">{cls.name}</span>
                        </span>
                        <span className="text-[11px] font-mono opacity-75 shrink-0">{cls.count}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Terpilih: <strong>{selectedExportClasses.length}</strong> kelas (
                  <strong>
                    {classExportOptions
                      .filter((c) => selectedExportClasses.includes(c.name))
                      .reduce((sum, c) => sum + c.count, 0)}
                  </strong>{' '}
                  siswa)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTpExportModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-medium cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleExportTpXlsx}
                    disabled={selectedExportClasses.length === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download XLSX TP</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
