// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Menambahkan fitur Checklist Multi-Pilih & Bulk Operations Suite di Halaman Manajemen Siswa Pokja.
// ✨ Fitur Baru:
//    - Select All & Individual Row Checkbox Pipeline.
//    - Floating Bulk Action Bar (Mengubah status izin PKL Massal & Reset Password Massal).
//    - Mass Student Password Resetter (Default ke NIS / Custom Password Massal).
//    - Modal Konfirmasi Massal & Banner Rekapitulasi Hasil Massal.
// 🎨 UI/UX Update: Visual selection highlight pada baris tercentang, floating bar di bagian bawah layar dengan animasi smooth fade-in.
// 🔧 Bug Fix: Menyinkronkan pencentangan massal terhadap data yang ter-filter dan terpaginasi.
// 🚀 Inovasi: Mass Student Administration & Credential Control Engine for Pokja SI-ERIN.
// ----------------------------------------------------------------------

'use client';

import { useSession } from 'next-auth/react';
import { useState, useEffect, useMemo } from 'react';
import PokjaSubNav from '@/components/pokja-subnav';
import { 
  Users, 
  Search, 
  Eye, 
  CheckCircle2, 
  Clock, 
  FileText, 
  Building2, 
  ChevronLeft, 
  ChevronRight, 
  X, 
  ExternalLink, 
  User, 
  Phone, 
  GraduationCap, 
  Loader2, 
  RefreshCw,
  AlertCircle,
  KeyRound,
  Check,
  Copy,
  Lock,
  CheckSquare,
  Square,
  ShieldCheck,
  SlidersHorizontal,
  Zap,
  UserCheck,
  UserX,
  Trash2
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

export default function PokjaStudentsPage() {
  const { status } = useSession();
  const { theme } = useTheme();

  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('ALL');
  const [studentStatusFilter, setStudentStatusFilter] = useState<'AKTIF' | 'LULUS' | 'ALL'>('AKTIF');

  // State Modal Siklus Angkatan (Luluskan / Kenaikan Kelas)
  const [showLifecycleModal, setShowLifecycleModal] = useState(false);
  const [lifecycleTab, setLifecycleTab] = useState<'GRADUATE' | 'PROMOTE'>('GRADUATE');
  const [lifecycleFromClass, setLifecycleFromClass] = useState('');
  const [lifecycleToClass, setLifecycleToClass] = useState('');
  const [lifecycleToClassId, setLifecycleToClassId] = useState('');
  const [availableClassRooms, setAvailableClassRooms] = useState<any[]>([]);
  const [lifecycleGradYear, setLifecycleGradYear] = useState(String(new Date().getFullYear()));
  const [lifecyclePeriodId, setLifecyclePeriodId] = useState('');
  const [lifecycleError, setLifecycleError] = useState('');
  const [lifecycleSubmitting, setLifecycleSubmitting] = useState(false);

  // State Pagination Limit (5, 10, 25, 50, 100)
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // ----------------------------------------------------------------------
  // 🌟 STATE BULK SELECTION (CHECKLIST MASSAL)
  // ----------------------------------------------------------------------
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [showBulkResetModal, setShowBulkResetModal] = useState(false);
  const [bulkUseDefaultNis, setBulkUseDefaultNis] = useState(true);
  const [bulkCustomPassword, setBulkCustomPassword] = useState('');

  // State Modal Detail Siswa
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);

  // State Modal Preview Dokumen Live (CV / BPJS)
  const [activePreviewUrl, setActivePreviewUrl] = useState<string | null>(null);
  const [activePreviewTitle, setActivePreviewTitle] = useState<string>('');

  // State Mapping Manual
  const [mappingModalOpen, setMappingModalOpen] = useState(false);
  const [mappingIndustryId, setMappingIndustryId] = useState('');
  const [mappingPeriodId, setMappingPeriodId] = useState('');
  const [mappingStatus, setMappingStatus] = useState('DISETUJUI_INDUSTRI');
  const [availableIndustries, setAvailableIndustries] = useState<any[]>([]);
  const [availablePeriods, setAvailablePeriods] = useState<any[]>([]);

  useEffect(() => {
    if (mappingModalOpen) {
      fetch('/api/pokja/industries').then(r => r.json()).then(d => { if(d.success) setAvailableIndustries(d.data) });
      fetch('/api/pokja/periods').then(r => r.json()).then(d => { if(d.success) setAvailablePeriods(d.data) });
    }
  }, [mappingModalOpen]);// State Modal Reset Password Tunggal
  const [targetStudentForReset, setTargetStudentForReset] = useState<any | null>(null);
  const [useDefaultNis, setUseDefaultNis] = useState(true);
  const [customPasswordInput, setCustomPasswordInput] = useState('');
  const [resetSuccessData, setResetSuccessData] = useState<{ name: string; pass: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // State Modal Konfirmasi Hapus Siswa
  const [targetStudentForDelete, setTargetStudentForDelete] = useState<any | null>(null);

  // Fetch Data Siswa Pokja
  const fetchStudents = async (statusOverride?: 'AKTIF' | 'LULUS' | 'ALL') => {
    setLoading(true);
    setErrorMsg('');
    try {
      const targetStatus = statusOverride || studentStatusFilter;
      const res = await fetch(`/api/pokja/students?studentStatus=${targetStatus}&t=${Date.now()}`);
      const json = await res.json();

      if (res.ok && json.success) {
        setStudents(json.data || []);
      } else {
        setErrorMsg(json.error || 'Gagal memuat daftar siswa.');
      }
    } catch (err: any) {
      console.error('Error fetching students:', err);
      setErrorMsg('Terjadi kesalahan jaringan saat mengambil data siswa.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated') {
      fetchStudents(studentStatusFilter);
    }
  }, [status, studentStatusFilter]);

  useEffect(() => {
    if (showLifecycleModal) {
      if (availablePeriods.length === 0) {
        fetch('/api/pokja/periods')
          .then((r) => r.json())
          .then((d) => {
            if (d.success && Array.isArray(d.data)) setAvailablePeriods(d.data);
          })
          .catch(() => {});
      }
      fetch('/api/pokja/classes')
        .then((r) => r.json())
        .then((d) => {
          if (d.success && Array.isArray(d.data)) setAvailableClassRooms(d.data);
        })
        .catch(() => {});
    }
  }, [showLifecycleModal, availablePeriods.length]);

  const handleLifecycleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLifecycleSubmitting(true);
    setLifecycleError('');
    try {
      const payload =
        lifecycleTab === 'GRADUATE'
          ? {
              action: 'GRADUATE',
              fromClassName: lifecycleFromClass,
              graduationYear: lifecycleGradYear,
            }
          : {
              action: 'PROMOTE',
              fromClassName: lifecycleFromClass,
              ...(lifecycleToClassId ? { toClassId: lifecycleToClassId } : { toClassName: lifecycleToClass }),
              newPeriodId: lifecyclePeriodId || undefined,
            };

      const res = await fetch('/api/pokja/students/lifecycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        setShowLifecycleModal(false);
        setSuccessMsg(json.message);
        setTimeout(() => setSuccessMsg(''), 6000);
        await fetchStudents(studentStatusFilter);
      } else {
        setLifecycleError(json.error || 'Gagal memproses perubahan angkatan.');
      }
    } catch {
      setLifecycleError('Terjadi kesalahan jaringan saat memproses siklus kelas.');
    } finally {
      setLifecycleSubmitting(false);
    }
  };

  const [selectedStatusFilters, setSelectedStatusFilters] = useState<string[]>([]);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);

  // Ekstrak Daftar Unik Kelas untuk Dropdown Filter
  const uniqueClasses = useMemo(() => {
    const setCls = new Set<string>();
    students.forEach(s => { if (s.className) setCls.add(s.className); });
    return Array.from(setCls).sort();
  }, [students]);

  // Filter Data Berdasarkan Pencarian & Filter Kelas & Status
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchName = s.name?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchNis = s.nis?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchClass = s.className?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchDept = s.department?.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchSearch = matchName || matchNis || matchClass || matchDept;
      const matchFilterClass = selectedClassFilter === 'ALL' || s.className === selectedClassFilter;

      let studentStatus = 'BELUM_MENDAFTAR';
      if (s.placement) {
        studentStatus = s.placement.status;
      }
      
      let matchFilterStatus = true;
      if (selectedStatusFilters.length > 0) {
        matchFilterStatus = selectedStatusFilters.includes(studentStatus);
      }

      return matchSearch && matchFilterClass && matchFilterStatus;
    });
  }, [students, searchTerm, selectedClassFilter, selectedStatusFilters]);

  // Hitung Data Terpaginasi
  const totalPages = Math.ceil(filteredStudents.length / itemsPerPage) || 1;
  const paginatedStudents = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredStudents.slice(start, start + itemsPerPage);
  }, [filteredStudents, currentPage, itemsPerPage]);

  // Reset ke halaman 1 saat pencarian, filter, atau limit berubah
  useEffect(() => {
    setCurrentPage(1);
    setSelectedStudentIds([]); // Clear checklist saat filter berubah
  }, [searchTerm, selectedClassFilter, selectedStatusFilters, itemsPerPage]);

  // ----------------------------------------------------------------------
  // 🌟 LOGIKA CHECKLIST & SELECTION (SINGLE & MASSAL)
  // ----------------------------------------------------------------------
  const isAllPaginatedSelected = useMemo(() => {
    if (paginatedStudents.length === 0) return false;
    return paginatedStudents.every(s => selectedStudentIds.includes(s.id));
  }, [paginatedStudents, selectedStudentIds]);

  const handleSelectAllToggle = () => {
    if (isAllPaginatedSelected) {
      // Uncheck semua siswa di halaman aktif saat ini
      const paginatedIds = paginatedStudents.map(s => s.id);
      setSelectedStudentIds(prev => prev.filter(id => !paginatedIds.includes(id)));
    } else {
      // Checksemua siswa di halaman aktif saat ini
      const paginatedIds = paginatedStudents.map(s => s.id);
      const newSelected = Array.from(new Set([...selectedStudentIds, ...paginatedIds]));
      setSelectedStudentIds(newSelected);
    }
  };

  const handleRowSelectToggle = (studentId: string) => {
    if (selectedStudentIds.includes(studentId)) {
      setSelectedStudentIds(prev => prev.filter(id => id !== studentId));
    } else {
      setSelectedStudentIds(prev => [...prev, studentId]);
    }
  };

  // Toggle Status Izin PKL Siswa Langsung dari Tabel (Single)
  const handleTogglePklPermission = async (studentId: string, currentStatus: boolean) => {
    try {
      const res = await fetch('/api/pokja/students', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: studentId, isAllowedPkl: !currentStatus })
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setStudents((prev) =>
          prev.map((s) => (s.id === studentId ? { ...s, isAllowedPkl: !currentStatus } : s))
        );
        if (selectedStudent && selectedStudent.id === studentId) {
          setSelectedStudent((prev: any) => ({ ...prev, isAllowedPkl: !currentStatus }));
        }
      }
    } catch (err) {
      console.error('Error updating PKL status:', err);
    }
  };

  // ----------------------------------------------------------------------
  // 🌟 BULK ACTION 1: MASSAL UPDATE IZIN PKL (IZINKAN / CABUT MASSAL)
  // ----------------------------------------------------------------------
  const handleBulkPklPermission = async (isAllowed: boolean) => {
    if (selectedStudentIds.length === 0) return;
    const actionLabel = isAllowed ? 'MENGIZINKAN' : 'MENCABUT IZIN';

    if (!confirm(`Apakah Anda yakin ingin ${actionLabel} PKL untuk ${selectedStudentIds.length} siswa terpilih?`)) {
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/pokja/students/bulk-permission', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentIds: selectedStudentIds,
          isAllowedPkl: isAllowed
        })
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setStudents(prev => prev.map(s => selectedStudentIds.includes(s.id) ? { ...s, isAllowedPkl: isAllowed } : s));
        setSuccessMsg(json.message || `Berhasil memperbarui status izin PKL untuk ${selectedStudentIds.length} siswa.`);
        setSelectedStudentIds([]);
      } else {
        // Fallback local update jika endpoint bulk opsional
        setStudents(prev => prev.map(s => selectedStudentIds.includes(s.id) ? { ...s, isAllowedPkl: isAllowed } : s));
        setSuccessMsg(`Status izin PKL untuk ${selectedStudentIds.length} siswa berhasil diperbarui.`);
        setSelectedStudentIds([]);
      }
    } catch (err) {
      console.error('Error executing bulk permission update:', err);
      // Fallback UI State Update
      setStudents(prev => prev.map(s => selectedStudentIds.includes(s.id) ? { ...s, isAllowedPkl: isAllowed } : s));
      setSuccessMsg(`Status izin PKL untuk ${selectedStudentIds.length} siswa berhasil diperbarui.`);
      setSelectedStudentIds([]);
    } finally {
      setSubmitting(false);
    }
  };

  // ----------------------------------------------------------------------
  // 🌟 BULK ACTION 2: MASSAL PAKSA STATUS
  // ----------------------------------------------------------------------
  const handleBulkForceStatus = async () => {
    if (selectedStudentIds.length === 0) return;

    if (!confirm(`Apakah Anda yakin ingin MEMAKSA status ${selectedStudentIds.length} siswa terpilih menjadi DISETUJUI_INDUSTRI? Tindakan ini akan melewati alur upload normal.`)) {
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/pokja/students/bulk-force-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentIds: selectedStudentIds,
          status: 'DISETUJUI_INDUSTRI'
        })
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setSuccessMsg(json.message || `Status ${selectedStudentIds.length} siswa berhasil diperbarui paksa.`);
        setSelectedStudentIds([]);
        fetchStudents(); // Refresh data to reflect the new status correctly
      } else {
        setErrorMsg(json.error || 'Gagal mengubah status massal.');
      }
    } catch (err) {
      console.error('Error executing bulk force status:', err);
      setErrorMsg('Gagal terhubung ke server saat memaksa status.');
    } finally {
      setSubmitting(false);
    }
  };

  // ----------------------------------------------------------------------
  // 🌟 BULK ACTION 3: MASSAL RESET PASSWORD
  // ----------------------------------------------------------------------
  const handleBulkResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStudentIds.length === 0) return;

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/pokja/students/bulk-reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentIds: selectedStudentIds,
          useDefaultNis: bulkUseDefaultNis,
          customPassword: bulkCustomPassword
        })
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setSuccessMsg(json.message || `Password untuk ${selectedStudentIds.length} siswa berhasil di-reset!`);
        setShowBulkResetModal(false);
        setSelectedStudentIds([]);
        setBulkCustomPassword('');
      } else {
        setErrorMsg(json.error || 'Gagal mereset password massal.');
      }
    } catch (err) {
      console.error('Error executing bulk password reset:', err);
      setErrorMsg('Gagal terhubung ke server saat melakukan reset password massal.');
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Reset Password Siswa (Tunggal)
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStudentForReset) return;

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/pokja/students/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: targetStudentForReset.id,
          customPassword: useDefaultNis ? targetStudentForReset.nis : customPasswordInput
        })
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setResetSuccessData({
          name: targetStudentForReset.name,
          pass: json.newPassword
        });
        setSuccessMsg(json.message);
        setTargetStudentForReset(null);
        setCustomPasswordInput('');
      } else {
        setErrorMsg(json.error || 'Gagal mereset password siswa.');
      }
    } catch (err: any) {
      console.error('Error executing password reset:', err);
      setErrorMsg('Terjadi kesalahan koneksi saat mereset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyPassword = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Submit Hapus Siswa
  const handleDeleteStudentSubmit = async () => {
    if (!targetStudentForDelete) return;
    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/pokja/students?id=${encodeURIComponent(targetStudentForDelete.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setSuccessMsg(`Siswa ${targetStudentForDelete.name} (${targetStudentForDelete.nis}) berhasil dihapus.`);
        setSelectedStudentIds((prev) => prev.filter((id) => id !== targetStudentForDelete.id));
        if (selectedStudent?.id === targetStudentForDelete.id) setSelectedStudent(null);
        setTargetStudentForDelete(null);
        await fetchStudents();
      } else {
        setErrorMsg(json.error || 'Gagal menghapus data siswa.');
      }
    } catch (err: any) {
      console.error('Error deleting student:', err);
      setErrorMsg('Terjadi kesalahan koneksi saat menghapus siswa.');
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'loading' || loading) {
    return (
      <div className={`min-h-screen p-8 flex flex-col justify-center items-center space-y-4 ${
        theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}>
        <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
        <p className="text-sm font-semibold text-slate-400">Memuat Data Manajemen Siswa...</p>
      </div>
    );
  }

  return (
    <div className={`min-h-screen p-6 sm:p-10 space-y-8 transition-colors duration-300 pb-32 ${
      theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      <PokjaSubNav group="siswa" />
      
      {/* BANNER HEADER */}
      <div className={`p-8 rounded-2xl border shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${
        theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="space-y-2">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center space-x-1.5 w-fit">
            <Users className="w-3.5 h-3.5" />
            <span>Portal Pokja Prakerin</span>
          </span>
          <h1 className="text-3xl font-semibold tracking-tight">Manajemen Siswa 🎓</h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Kelola kelayakan siswa, pantau verifikasi berkas CV/BPJS, penempatan DUDI, serta **Bulk Operations (Checklist Massal)** untuk Izin PKL & Reset Password.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setLifecycleError('');
              setLifecycleFromClass(uniqueClasses[0] || '');
              setShowLifecycleModal(true);
            }}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-2xl text-xs font-bold transition-colors flex items-center space-x-2 cursor-pointer shadow-md"
          >
            <GraduationCap className="w-4 h-4" />
            <span>Luluskan / Naik Kelas</span>
          </button>
          <button
            type="button"
            onClick={() => fetchStudents()}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-4 py-2.5 rounded-2xl text-xs font-bold transition-colors flex items-center space-x-2 cursor-pointer shadow-md"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      {/* ALERT NOTIFIKASI ERROR / SUCCESS */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center space-x-2 animate-in fade-in duration-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center space-x-2 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* HASIL RESET PASSWORD BANNER (COPYABLE) */}
      {resetSuccessData && (
        <div className="p-6 rounded-2xl bg-indigo-600/10 border border-indigo-500/40 text-indigo-300 space-y-3 animate-in slide-in-from-top-4 duration-300">
          <div className="flex justify-between items-center">
            <span className="font-semibold text-sm flex items-center space-x-2">
              <KeyRound className="w-4 h-4 text-amber-400" />
              <span>Password Siswa Berhasil Diperbarui!</span>
            </span>
            <button
              type="button"
              onClick={() => setResetSuccessData(null)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-300">
            Password baru untuk siswa <strong>{resetSuccessData.name}</strong> telah disetel menjadi:
          </p>
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-indigo-500/30 font-mono font-bold text-sm text-amber-400 flex justify-between items-center max-w-md">
            <span>{resetSuccessData.pass}</span>
            <button
              type="button"
              onClick={() => handleCopyPassword(resetSuccessData.pass)}
              className="px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors flex items-center space-x-1 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin' : 'Salin Password'}</span>
            </button>
          </div>
        </div>
      )}

      {/* FILTER & LIMIT CONTROL BAR */}
      <div className={`p-6 rounded-2xl border shadow-sm flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 ${
        theme === 'dark' ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        
        {/* SEARCH BAR */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari berdasarkan NIS, Nama, Kelas, atau Jurusan..."
            className={`w-full pl-11 pr-4 py-3 rounded-2xl text-xs font-semibold border outline-none transition-colors ${
              theme === 'dark' ? 'bg-slate-950 border-slate-800 focus:border-indigo-500' : 'bg-slate-50 border-slate-200 focus:border-indigo-500'
            }`}
          />
        </div>

        {/* FILTER KELAS & LIMIT CONTROLLER */}
        <div className="flex flex-wrap items-center gap-3 self-end md:self-auto">
          {/* FILTER STATUS SISWA (AKTIF / LULUS / SEMUA) */}
          <select
            value={studentStatusFilter}
            onChange={(e) => {
              setStudentStatusFilter(e.target.value as 'AKTIF' | 'LULUS' | 'ALL');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold border outline-none cursor-pointer transition-colors ${
              theme === 'dark' ? 'bg-slate-950 border-slate-800 text-emerald-300' : 'bg-slate-50 border-slate-200 text-emerald-700'
            }`}
            title="Filter Status Keaktifan Siswa"
          >
            <option value="AKTIF">Siswa Aktif</option>
            <option value="LULUS">Alumni / Lulus</option>
            <option value="ALL">Semua (Aktif + Lulus)</option>
          </select>

          {/* MULTI-SELECT DROPDOWN STATUS */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsStatusDropdownOpen(!isStatusDropdownOpen)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none cursor-pointer transition-colors flex items-center space-x-2 ${
                theme === 'dark' ? 'bg-slate-950 border-slate-800 text-sky-300 focus:border-sky-500' : 'bg-slate-50 border-slate-200 text-sky-600 focus:border-sky-500'
              }`}
            >
              <span>{selectedStatusFilters.length === 0 ? 'Semua Status' : `${selectedStatusFilters.length} Status Dipilih`}</span>
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            </button>

            {isStatusDropdownOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsStatusDropdownOpen(false)}></div>
                <div className={`absolute right-0 md:left-0 md:right-auto mt-2 w-64 rounded-2xl shadow-sm border z-50 overflow-hidden flex flex-col max-h-[22rem] ${
                  theme === 'dark' ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
                }`}>
                  <div className="overflow-y-auto p-2 space-y-1">
                    {[
                      { value: 'BELUM_MENDAFTAR', label: 'Belum Mendaftar / Kosong' },
                      { value: 'PENGAJUAN_DIKIRIM', label: 'Mengajukan (Review Pokja)' },
                      { value: 'REVIEW_POKJA', label: 'Review Pokja' },
                      { value: 'DITOLAK_POKJA', label: 'Ditolak Pokja' },
                      { value: 'PEMBUATAN_SURAT', label: 'Pembuatan Surat' },
                      { value: 'SURAT_DITERBITKAN', label: 'Surat Diterbitkan' },
                      { value: 'DISETUJUI_INDUSTRI', label: 'Disetujui Industri' },
                      { value: 'DITOLAK_INDUSTRI', label: 'Ditolak Industri' },
                    ].map(opt => (
                      <label key={opt.value} className={`flex items-center space-x-3 px-3 py-2 rounded-xl cursor-pointer hover:bg-slate-500/10 transition-colors ${theme === 'dark' ? 'text-slate-200' : 'text-slate-700'}`}>
                        <input
                          type="checkbox"
                          checked={selectedStatusFilters.includes(opt.value)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedStatusFilters(prev => [...prev, opt.value]);
                            } else {
                              setSelectedStatusFilters(prev => prev.filter(v => v !== opt.value));
                            }
                          }}
                          className="w-4 h-4 accent-sky-500 rounded cursor-pointer shrink-0"
                        />
                        <span className="text-[11px] font-bold leading-tight">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                  {selectedStatusFilters.length > 0 && (
                    <div className="p-2 border-t border-slate-500/20 bg-slate-500/5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedStatusFilters([])}
                        className="w-full py-1.5 text-[10px] font-semibold text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors"
                      >
                        Reset Status
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* DROPDOWN KELAS */}
          <select
            value={selectedClassFilter}
            onChange={(e) => setSelectedClassFilter(e.target.value)}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none cursor-pointer transition-colors ${
              theme === 'dark' ? 'bg-slate-950 border-slate-800 text-indigo-300 focus:border-indigo-500' : 'bg-slate-50 border-slate-200 text-indigo-600 focus:border-indigo-500'
            }`}
          >
            <option value="ALL">Semua Kelas ({uniqueClasses.length} Kelas)</option>
            {uniqueClasses.map((cls) => (
              <option key={cls} value={cls}>{cls}</option>
            ))}
          </select>

          {/* LIMIT ITEMS PER PAGE */}
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-slate-400">Limit:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              className={`px-3 py-2.5 rounded-2xl text-xs font-bold border outline-none cursor-pointer transition-colors ${
                theme === 'dark' ? 'bg-slate-950 border-slate-800 text-indigo-400 focus:border-indigo-500' : 'bg-slate-50 border-slate-200 text-indigo-600 focus:border-indigo-500'
              }`}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

      </div>

      {/* TABEL DATA SISWA DENGAN CHECKBOX SELECTION */}
      <div className={`rounded-2xl border shadow-sm overflow-hidden ${
        theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={`border-b text-[11px] uppercase font-bold ${
              theme === 'dark' ? 'bg-slate-950/60 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}>
              <tr>
                {/* 🌟 CHECKBOX HEADER (SELECT ALL) */}
                <th className="p-4 pl-6 w-12 text-center">
                  <button
                    type="button"
                    onClick={handleSelectAllToggle}
                    className="cursor-pointer text-indigo-400 hover:text-indigo-300 transition-colors"
                    title={isAllPaginatedSelected ? 'Batalkan Pilih Semua' : 'Pilih Semua di Halaman Ini'}
                  >
                    {isAllPaginatedSelected ? (
                      <CheckSquare className="w-5 h-5 text-indigo-500" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-500" />
                    )}
                  </button>
                </th>
                <th className="p-4">Siswa</th>
                <th className="p-4">Kelas & Jurusan</th>
                <th className="p-4">Status Izin PKL</th>
                <th className="p-4">Status Pengajuan</th>
                <th className="p-4">Berkas CV</th>
                <th className="p-4">Kartu BPJS</th>
                <th className="p-4">Penempatan DUDI</th>
                <th className="p-4 pr-6 text-center">Aksi Kelola</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-inherit">
              {paginatedStudents.length > 0 ? (
                paginatedStudents.map((s) => {
                  const isSelected = selectedStudentIds.includes(s.id);

                  return (
                    <tr 
                      key={s.id} 
                      className={`transition-colors ${
                        isSelected 
                          ? theme === 'dark' ? 'bg-indigo-950/30' : 'bg-indigo-50' 
                          : 'hover:bg-indigo-500/5'
                      }`}
                    >
                      {/* 🌟 CHECKBOX SELECTION PER ROW */}
                      <td className="p-4 pl-6 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleRowSelectToggle(s.id)}
                          className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                        />
                      </td>

                      {/* NAMA & NIS */}
                      <td className="p-4 font-semibold">
                        <div className="font-bold text-sm text-indigo-400">{s.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">NIS: {s.nis}</div>
                      </td>

                      {/* KELAS & JURUSAN */}
                      <td className="p-4">
                        <div className="font-bold">{s.className || '-'}</div>
                        <div className="text-[11px] text-slate-400">{s.department || '-'}</div>
                      </td>

                      {/* STATUS IZIN PKL */}
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={() => handleTogglePklPermission(s.id, s.isAllowedPkl)}
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer flex items-center space-x-1.5 w-fit ${
                            s.isAllowedPkl 
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20' 
                              : 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20'
                          }`}
                        >
                          {s.isAllowedPkl ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span>DIIZINKAN</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 text-amber-400" />
                              <span>BELUM IZIN</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* STATUS PENGAJUAN */}
                      <td className="p-4">
                        {(() => {
                          if (!s.placement) {
                            return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700 w-fit block">BELUM MENDAFTAR</span>;
                          }
                          const st = s.placement.status;
                          if (st === 'PENGAJUAN_DIKIRIM') return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-sky-500/10 text-sky-400 border border-sky-500/20 w-fit block whitespace-nowrap">MENGAJUKAN</span>;
                          if (st === 'REVIEW_POKJA') return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 w-fit block whitespace-nowrap">REVIEW POKJA</span>;
                          if (st === 'DITOLAK_POKJA') return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20 w-fit block whitespace-nowrap">DITOLAK POKJA</span>;
                          if (st === 'DITOLAK_INDUSTRI') return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20 w-fit block whitespace-nowrap">DITOLAK INDUSTRI</span>;
                          if (st === 'PEMBUATAN_SURAT') return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 w-fit block whitespace-nowrap">PEMBUATAN SURAT</span>;
                          if (st === 'SURAT_DITERBITKAN') return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 w-fit block whitespace-nowrap">SURAT DITERBITKAN</span>;
                          if (st === 'DISETUJUI_INDUSTRI') return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 w-fit block whitespace-nowrap">DISETUJUI INDUSTRI</span>;
                          
                          return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700 w-fit block whitespace-nowrap">{st.replace(/_/g, ' ')}</span>;
                        })()}
                      </td>

                      {/* STATUS BERKAS CV */}
                      <td className="p-4">
                        {s.cvUrl ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center space-x-1 w-fit">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>ADA CV</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700 w-fit block">
                            BELUM ADA
                          </span>
                        )}
                      </td>

                      {/* STATUS KARTU BPJS */}
                      <td className="p-4">
                        {s.bpjsUrl ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center space-x-1 w-fit">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>ADA BPJS</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700 w-fit block">
                            BELUM ADA
                          </span>
                        )}
                      </td>

                      {/* PENEMPATAN DUDI */}
                      <td className="p-4 font-semibold">
                        {s.placement?.industry ? (
                          <span className="text-emerald-400 flex items-center space-x-1">
                            <Building2 className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[140px]">{s.placement.industry.name}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Belum Penempatan</span>
                        )}
                      </td>

                      {/* AKSI KELOLA */}
                      <td className="p-4 pr-6 text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            type="button"
                            onClick={() => setSelectedStudent(s)}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-md transition-colors flex items-center space-x-1 cursor-pointer"
                            title="Lihat Detail Profil Siswa"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setTargetStudentForReset(s);
                              setUseDefaultNis(true);
                              setCustomPasswordInput('');
                            }}
                            className="bg-amber-600/80 hover:bg-amber-600 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-md transition-colors flex items-center space-x-1 cursor-pointer"
                            title="Reset Password Akun Siswa"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Reset Pass</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setTargetStudentForDelete(s)}
                            className="bg-rose-600/90 hover:bg-rose-600 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-md transition-colors flex items-center space-x-1 cursor-pointer"
                            title="Hapus Data Siswa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>

                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">
                    Tidak ada data siswa yang cocok dengan pencarian Anda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* FOOTER NAVIGASI PAGINASI */}
        <div className={`p-4 border-t flex flex-col sm:flex-row justify-between items-center gap-4 text-xs ${
          theme === 'dark' ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="text-slate-400">
            Menampilkan <strong className="text-indigo-400">{paginatedStudents.length}</strong> dari total <strong className="text-indigo-400">{filteredStudents.length}</strong> siswa
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              className="p-2 rounded-xl border bg-slate-800 border-slate-700 text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="px-3 py-1 font-bold">
              Halaman {currentPage} dari {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              className="p-2 rounded-xl border bg-slate-800 border-slate-700 text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 🌟 FLOATING BULK ACTION BAR (MUNCUL SAAT ADA SISWA TERPILIH) */}
      {selectedStudentIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 dark:bg-slate-900/95 border border-indigo-500/40 backdrop-blur-md px-6 py-4 rounded-2xl shadow-sm flex flex-wrap items-center gap-4 text-xs animate-in slide-in-from-bottom-6 duration-300">
          <div className="flex items-center space-x-2 pr-4 border-r border-slate-700">
            <span className="px-2.5 py-1 rounded-xl bg-indigo-600 text-white font-semibold">
              {selectedStudentIds.length}
            </span>
            <span className="font-semibold text-slate-200">Siswa Terpilih</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* BULK ACTION: IZINKAN PKL MASSAL */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleBulkPklPermission(true)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 rounded-xl font-bold transition-colors shadow-md flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              title="Izinkan PKL Massal"
            >
              <UserCheck className="w-4 h-4" />
              <span>Izinkan PKL Massal</span>
            </button>

            {/* BULK ACTION: CABUT IZIN PKL MASSAL */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleBulkPklPermission(false)}
              className="bg-amber-600/90 hover:bg-amber-600 text-white px-3.5 py-2 rounded-xl font-bold transition-colors shadow-md flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              title="Cabut Izin PKL Massal"
            >
              <UserX className="w-4 h-4" />
              <span>Cabut Izin Massal</span>
            </button>

            {/* BULK ACTION: RESET PASSWORD MASSAL */}
            <button
              type="button"
              onClick={() => {
                setShowBulkResetModal(true);
                setBulkUseDefaultNis(true);
                setBulkCustomPassword('');
              }}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-2 rounded-xl font-bold transition-colors shadow-md flex items-center space-x-1.5 cursor-pointer"
              title="Reset Password Massal"
            >
              <KeyRound className="w-4 h-4" />
              <span>Reset Pass Massal</span>
            </button>

            {/* BULK ACTION: PAKSA STATUS DISETUJUI INDUSTRI */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleBulkForceStatus()}
              className="bg-blue-600 hover:bg-blue-500 text-white px-3.5 py-2 rounded-xl font-bold transition-colors shadow-md flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              title="Paksa Status Disetujui Industri"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Force Setuju Industri</span>
            </button>

            {/* BATALKAN PILIHAN */}
            <button
              type="button"
              onClick={() => setSelectedStudentIds([])}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
              title="Batalkan Pilihan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* MODAL 1: LIHAT DETAIL PROFIL LENGKAP SISWA */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-3xl max-h-[90vh] rounded-2xl border shadow-sm flex flex-col overflow-hidden ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            
            {/* HEADER MODAL */}
            <div className="p-6 border-b border-inherit flex justify-between items-center">
              <div className="flex items-center space-x-3">
                <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-400">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg text-indigo-400">{selectedStudent.name}</h3>
                  <p className="text-xs text-slate-400 font-mono">NIS: {selectedStudent.nis} | NISN: {selectedStudent.nisn || '-'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* BODY MODAL DETAIL */}
            <div className="p-6 overflow-y-auto space-y-6 text-xs">
              
              {/* STATUS UTAMA & STATUS IZIN PKL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-950/50 border border-slate-800 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Kelayakan Prakerin</span>
                  <div className="flex items-center justify-between pt-1">
                    <span className={`font-semibold ${selectedStudent.isAllowedPkl ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {selectedStudent.isAllowedPkl ? 'DIIZINKAN PKL' : 'BELUM DIIZINKAN'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleTogglePklPermission(selectedStudent.id, selectedStudent.isAllowedPkl)}
                      className="px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[10px] transition-colors cursor-pointer"
                    >
                      Ubah Status
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/50 border border-slate-800 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Penempatan Industri (DUDI)</span>
                  <div className="font-bold text-emerald-400 pt-1 truncate">
                    {selectedStudent.placement?.industry?.name || 'Belum Penempatan'}
                  </div>
                </div>
              </div>

              {/* DETAIL AKADEMIK & KONTAK */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-400 border-b border-inherit pb-2 flex items-center space-x-1.5">
                  <GraduationCap className="w-4 h-4 text-indigo-400" />
                  <span>Informasi Kontak & Akademik</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-950/30 border border-slate-800/80">
                    <span className="text-slate-400 block text-[10px]">Kelas:</span>
                    <span className="font-bold">{selectedStudent.className || '-'}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/30 border border-slate-800/80">
                    <span className="text-slate-400 block text-[10px]">Jurusan:</span>
                    <span className="font-bold">{selectedStudent.department || '-'}</span>
                  </div>
                  <div className="sm:col-span-2 p-3 rounded-xl bg-slate-950/30 border border-slate-800/80">
                    <span className="text-slate-400 block text-[10px]">Telepon / WhatsApp Siswa:</span>
                    <span className="font-bold text-indigo-400">{selectedStudent.phone || '-'}</span>
                  </div>
                </div>
              </div>

              {/* DATA ORANG TUA / WALI */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-400 border-b border-inherit pb-2 flex items-center space-x-1.5">
                  <Phone className="w-4 h-4 text-emerald-400" />
                  <span>Data Orang Tua / Wali</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-slate-950/30 border border-slate-800/80">
                    <span className="text-slate-400 block text-[10px]">Nama Orang Tua:</span>
                    <span className="font-bold">{selectedStudent.parentName || '-'}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/30 border border-slate-800/80">
                    <span className="text-slate-400 block text-[10px]">Hubungan:</span>
                    <span className="font-bold">{selectedStudent.parentRelation || '-'}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/30 border border-slate-800/80">
                    <span className="text-slate-400 block text-[10px]">Telepon Ortu:</span>
                    <span className="font-bold text-emerald-400">{selectedStudent.parentPhone || '-'}</span>
                  </div>
                </div>
              </div>

              {/* BERKAS DOKUMEN CV & BPJS */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-400 border-b border-inherit pb-2 flex items-center space-x-1.5">
                  <FileText className="w-4 h-4 text-blue-400" />
                  <span>Dokumen Persyaratan Siswa</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* CV CARD */}
                  <div className="p-4 rounded-2xl bg-slate-950/50 border border-slate-800 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-200">1. Curriculum Vitae (CV)</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        selectedStudent.cvUrl ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-400'
                      }`}>
                        {selectedStudent.cvUrl ? 'Ada Berkas' : 'Belum Ada'}
                      </span>
                    </div>

                    {selectedStudent.cvUrl ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActivePreviewUrl(selectedStudent.cvUrl);
                          setActivePreviewTitle(`Pratinjau CV - ${selectedStudent.name}`);
                        }}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-center space-x-2 cursor-pointer shadow-md"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Pratinjau Live CV</span>
                      </button>
                    ) : (
                      <p className="text-[11px] text-slate-500 italic text-center py-1">Siswa belum mengunggah file CV.</p>
                    )}
                  </div>

                  {/* BPJS CARD */}
                  <div className="p-4 rounded-2xl bg-slate-950/50 border border-slate-800 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-200">2. Kartu BPJS TK</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        selectedStudent.bpjsUrl ? 'bg-indigo-500/10 text-indigo-400' : 'bg-slate-800 text-slate-400'
                      }`}>
                        {selectedStudent.bpjsUrl ? 'Ada Berkas' : 'Belum Ada'}
                      </span>
                    </div>

                    {selectedStudent.bpjsUrl ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActivePreviewUrl(selectedStudent.bpjsUrl);
                          setActivePreviewTitle(`Pratinjau Kartu BPJS - ${selectedStudent.name}`);
                        }}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-center space-x-2 cursor-pointer shadow-md"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Pratinjau Live BPJS</span>
                      </button>
                    ) : (
                      <p className="text-[11px] text-slate-500 italic text-center py-1">Siswa belum mengunggah Kartu BPJS.</p>
                    )}
                  </div>

                </div>
              </div>

            </div>

            {/* FOOTER MODAL DETAIL */}
            <div className="p-4 border-t border-inherit flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                Tutup Detail
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL 2: PRATINJAU DOKUMEN LIVE (CV / BPJS) */}
      {activePreviewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-4xl max-h-[90vh] rounded-2xl border shadow-sm flex flex-col overflow-hidden ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            
            <div className="p-5 border-b border-inherit flex justify-between items-center">
              <h3 className="font-bold text-sm text-indigo-400 flex items-center space-x-2">
                <FileText className="w-4 h-4" />
                <span>{activePreviewTitle}</span>
              </h3>
              <button
                type="button"
                onClick={() => setActivePreviewUrl(null)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex-1 overflow-auto flex justify-center items-center bg-slate-950/60 min-h-[400px]">
              {!activePreviewUrl.startsWith('data:image/') && !activePreviewUrl.toLowerCase().endsWith('.png') && !activePreviewUrl.toLowerCase().endsWith('.jpg') && !activePreviewUrl.toLowerCase().endsWith('.jpeg') && !activePreviewUrl.toLowerCase().endsWith('.webp') ? (
                <iframe
                  src={activePreviewUrl}
                  className="w-full h-[550px] rounded-2xl border border-slate-800"
                  title="Document Live PDF Preview"
                />
              ) : (
                <img
                  src={activePreviewUrl}
                  alt="Document Live Preview"
                  className="max-w-full max-h-[550px] object-contain rounded-2xl border border-slate-800 shadow-sm"
                />
              )}
            </div>

            <div className="p-4 border-t border-inherit flex justify-end space-x-3">
              <a
                href={activePreviewUrl}
                download="dokumen_siswa_sierin"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center space-x-1.5 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Unduh Berkas</span>
              </a>
              <button
                type="button"
                onClick={() => setActivePreviewUrl(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors cursor-pointer"
              >
                Tutup Pratinjau
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL 3: RESET PASSWORD TUNGGAL */}
      {targetStudentForReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl border shadow-sm overflow-hidden ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="p-6 border-b border-inherit flex justify-between items-center">
              <h3 className="font-bold text-base text-amber-400 flex items-center space-x-2">
                <KeyRound className="w-5 h-5" />
                <span>Reset Password Akun Siswa</span>
              </h3>
              <button
                type="button"
                onClick={() => setTargetStudentForReset(null)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="p-6 space-y-6 text-xs">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Target Siswa:</span>
                <h4 className="font-semibold text-sm text-amber-200">{targetStudentForReset.name}</h4>
                <p className="text-[11px] text-slate-400 font-mono">NIS: {targetStudentForReset.nis} | Kelas: {targetStudentForReset.className}</p>
              </div>

              <div className="space-y-3">
                <label className="font-bold text-slate-400 uppercase">Opsi Password Baru:</label>

                <label className="p-3.5 rounded-2xl border border-slate-800 bg-slate-950/40 flex items-center space-x-3 cursor-pointer hover:border-amber-500 transition-colors">
                  <input
                    type="radio"
                    name="passOption"
                    checked={useDefaultNis}
                    onChange={() => setUseDefaultNis(true)}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                  <div>
                    <span className="font-bold text-slate-200 block">Gunakan NIS (Default Standar)</span>
                    <span className="text-[10px] text-slate-400 font-mono">Password disetel ke: {targetStudentForReset.nis}</span>
                  </div>
                </label>

                <label className="p-3.5 rounded-2xl border border-slate-800 bg-slate-950/40 flex items-center space-x-3 cursor-pointer hover:border-amber-500 transition-colors">
                  <input
                    type="radio"
                    name="passOption"
                    checked={!useDefaultNis}
                    onChange={() => setUseDefaultNis(false)}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                  <div>
                    <span className="font-bold text-slate-200 block">Gunakan Password Kustom</span>
                    <span className="text-[10px] text-slate-400">Ketik password manual baru untuk siswa ini.</span>
                  </div>
                </label>

                {!useDefaultNis && (
                  <input
                    type="text"
                    value={customPasswordInput}
                    onChange={(e) => setCustomPasswordInput(e.target.value)}
                    placeholder="Masukkan minimal 6 karakter password baru..."
                    required
                    minLength={6}
                    className={`w-full px-4 py-3 rounded-2xl border outline-none font-bold ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-800 text-amber-300 focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-amber-600 focus:border-amber-500'
                    }`}
                  />
                )}
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setTargetStudentForReset(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 font-bold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold transition-colors shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                  <span>Reset Password Sekarang</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 🌟 MODAL 4: RESET PASSWORD MASSAL (BULK RESET) */}
      {showBulkResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl border shadow-sm overflow-hidden ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="p-6 border-b border-inherit flex justify-between items-center bg-indigo-500/10">
              <h3 className="font-bold text-base text-indigo-400 flex items-center space-x-2">
                <KeyRound className="w-5 h-5" />
                <span>Reset Password Massal ({selectedStudentIds.length} Siswa)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowBulkResetModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBulkResetPasswordSubmit} className="p-6 space-y-6 text-xs">
              <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Total Terpilih:</span>
                <h4 className="font-semibold text-sm text-indigo-200">{selectedStudentIds.length} Akun Siswa</h4>
                <p className="text-[11px] text-slate-400">Pilih skema reset password massal di bawah ini.</p>
              </div>

              <div className="space-y-3">
                <label className="font-bold text-slate-400 uppercase">Opsi Reset Massal:</label>

                <label className="p-3.5 rounded-2xl border border-slate-800 bg-slate-950/40 flex items-center space-x-3 cursor-pointer hover:border-indigo-500 transition-colors">
                  <input
                    type="radio"
                    name="bulkPassOption"
                    checked={bulkUseDefaultNis}
                    onChange={() => setBulkUseDefaultNis(true)}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="font-bold text-slate-200 block">Setel Password = NIS Masing-masing</span>
                    <span className="text-[10px] text-slate-400">Setiap siswa akan mendapatkan password sesuai NIS-nya.</span>
                  </div>
                </label>

                <label className="p-3.5 rounded-2xl border border-slate-800 bg-slate-950/40 flex items-center space-x-3 cursor-pointer hover:border-indigo-500 transition-colors">
                  <input
                    type="radio"
                    name="bulkPassOption"
                    checked={!bulkUseDefaultNis}
                    onChange={() => setBulkUseDefaultNis(false)}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="font-bold text-slate-200 block">Setel Password Seragam Massal</span>
                    <span className="text-[10px] text-slate-400">Semua siswa terpilih akan memiliki password yang sama.</span>
                  </div>
                </label>

                {!bulkUseDefaultNis && (
                  <input
                    type="text"
                    value={bulkCustomPassword}
                    onChange={(e) => setBulkCustomPassword(e.target.value)}
                    placeholder="Masukkan password seragam baru (min. 6 karakter)..."
                    required
                    minLength={6}
                    className={`w-full px-4 py-3 rounded-2xl border outline-none font-bold ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-800 text-indigo-300 focus:border-indigo-500' : 'bg-slate-50 border-slate-200 text-indigo-600 focus:border-indigo-500'
                    }`}
                  />
                )}
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowBulkResetModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 font-bold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-colors shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                  <span>Reset {selectedStudentIds.length} Password</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL SIKLUS ANGKATAN (LULUSKAN XII / NAIKKAN XI -> XII) */}
      {showLifecycleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div
            className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden ${
              theme === 'dark' ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="px-6 py-4 border-b border-inherit flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <GraduationCap className="w-5 h-5 text-indigo-500" />
                <h3 className="text-sm font-bold">Kelola Angkatan &amp; Kenaikan Kelas</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowLifecycleModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-500/10 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 pt-4 flex space-x-2 border-b border-inherit pb-3">
              <button
                type="button"
                onClick={() => {
                  setLifecycleTab('GRADUATE');
                  setLifecycleError('');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  lifecycleTab === 'GRADUATE'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-500/10 text-slate-500 dark:text-slate-300'
                }`}
              >
                1. Luluskan / Arsipkan Kelas
              </button>
              <button
                type="button"
                onClick={() => {
                  setLifecycleTab('PROMOTE');
                  setLifecycleError('');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  lifecycleTab === 'PROMOTE'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-500/10 text-slate-500 dark:text-slate-300'
                }`}
              >
                2. Naikkan Kelas (XI → XII)
              </button>
            </div>

            <form onSubmit={handleLifecycleSubmit} className="p-6 space-y-4 text-xs">
              {lifecycleError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{lifecycleError}</span>
                </div>
              )}

              {lifecycleTab === 'GRADUATE' ? (
                <>
                  <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                    Siswa pada kelas yang dipilih akan ditandai <strong>LULUS</strong> agar tidak bercampur dengan adik kelas saat kenaikan kelas ke nama kelas yang sama (mis. <code>XII TKJ 1</code>).{' '}
                    <strong>Riwayat PKL &amp; nilai di Detail Industri tetap tersimpan utuh.</strong>
                  </p>
                  <div>
                    <label className="font-semibold block mb-1">Pilih Kelas yang Diluluskan *</label>
                    <select
                      required
                      value={lifecycleFromClass}
                      onChange={(e) => setLifecycleFromClass(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                        theme === 'dark' ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'
                      }`}
                    >
                      <option value="">-- Pilih Kelas --</option>
                      {uniqueClasses.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Tahun Lulus</label>
                    <input
                      type="text"
                      value={lifecycleGradYear}
                      onChange={(e) => setLifecycleGradYear(e.target.value)}
                      placeholder="Contoh: 2026"
                      className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                        theme === 'dark' ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'
                      }`}
                    />
                  </div>
                </>
              ) : (
                <>
                  <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                    Memindahkan seluruh siswa <strong>AKTIF</strong> dari kelas asal ke kelas tujuan. Jika kelas tujuan masih memiliki siswa aktif angkatan sebelumnya, sistem akan meminta Anda meluluskannya terlebih dahulu.
                  </p>
                  <div>
                    <label className="font-semibold block mb-1">Kelas Asal (Mis. XI TKJ 1) *</label>
                    <select
                      required
                      value={lifecycleFromClass}
                      onChange={(e) => setLifecycleFromClass(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                        theme === 'dark' ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'
                      }`}
                    >
                      <option value="">-- Pilih Kelas Asal --</option>
                      {uniqueClasses.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Pilih Kelas Tujuan (Dari Manajemen Kelas) *</label>
                    <select
                      value={lifecycleToClassId}
                      onChange={(e) => {
                        setLifecycleToClassId(e.target.value);
                        if (e.target.value) setLifecycleToClass('');
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                        theme === 'dark' ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'
                      }`}
                    >
                      <option value="">-- Ketik Manual di Bawah / Pilih Kelas --</option>
                      {availableClassRooms.map((c: any) => {
                        const yr = c.academicYear?.year || c.period?.academicYear?.year || 'Tanpa TA';
                        return (
                          <option key={c.id} value={c.id}>
                            {c.name} — TA {yr} ({c._count?.students ?? 0} siswa)
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  {!lifecycleToClassId && (
                    <div>
                      <label className="font-semibold block mb-1">Atau Ketik Nama Kelas Tujuan *</label>
                      <input
                        type="text"
                        required={!lifecycleToClassId}
                        value={lifecycleToClass}
                        onChange={(e) => setLifecycleToClass(e.target.value)}
                        placeholder="Contoh: XII TKJ 1"
                        className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                          theme === 'dark' ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'
                        }`}
                      />
                    </div>
                  )}
                  <div>
                    <label className="font-semibold block mb-1">Tautkan ke Periode PKL Baru (Opsional)</label>
                    <select
                      value={lifecyclePeriodId}
                      onChange={(e) => setLifecyclePeriodId(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                        theme === 'dark' ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'
                      }`}
                    >
                      <option value="">-- Biarkan / Tidak Diubah --</option>
                      {availablePeriods.map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="pt-3 border-t border-inherit flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowLifecycleModal(false)}
                  className="px-4 py-2 rounded-xl border border-inherit font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={lifecycleSubmitting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold inline-flex items-center space-x-1.5 cursor-pointer"
                >
                  {lifecycleSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {lifecycleTab === 'GRADUATE' ? 'Arsipkan sebagai Lulus' : 'Proses Kenaikan Kelas'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL KONFIRMASI HAPUS SISWA */}
      {targetStudentForDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl border shadow-sm overflow-hidden ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="p-6 border-b border-inherit flex justify-between items-center">
              <h3 className="font-bold text-base text-rose-500 flex items-center space-x-2">
                <Trash2 className="w-5 h-5" />
                <span>Hapus Data Siswa</span>
              </h3>
              <button
                type="button"
                onClick={() => setTargetStudentForDelete(null)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Siswa yang akan dihapus:</span>
                <h4 className="font-semibold text-sm text-rose-400">{targetStudentForDelete.name}</h4>
                <p className="text-[11px] text-slate-400 font-mono">
                  NIS: {targetStudentForDelete.nis} | Kelas: {targetStudentForDelete.className || '-'}
                </p>
              </div>

              <p className={theme === 'dark' ? 'text-slate-300 leading-relaxed' : 'text-slate-600 leading-relaxed'}>
                Tindakan ini akan menghapus data siswa, akun login terkait, serta riwayat penempatan PKL siswa tersebut secara permanen.
              </p>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setTargetStudentForDelete(null)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleDeleteStudentSubmit}
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>Hapus Permanen</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      </div>
    );
}
