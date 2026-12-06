// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Menampilkan daftar siswa bimbingan lengkap dengan nama industri, nomor WhatsApp siswa (link langsung), dikelompokkan per kelas, dan kalkulasi jam real guru tersebut.
// ✨ Fitur Baru: Teacher Mentorship Dashboard with Real Hours, Industry, WhatsApp & Class Grouping Pipeline.
// 🎨 UI/UX Update: Header metric jam real vs alokasi asli, accordion kelas interaktif, pencarian cepat, tombol aksi WhatsApp langsung.
// 🚀 Inovasi: Ultra-Fast Lightweight Single-Query Mentorship Inspector.
// ----------------------------------------------------------------------

'use client';

import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { useState, useEffect, useMemo } from 'react';
import { 
  Users, Building2, BookOpen, ShieldCheck, AlertCircle, Loader2, 
  Clock, Phone, MessageSquare, Search, ChevronDown, ChevronUp, 
  MapPin, CheckCircle2, Calculator, ExternalLink, Award, Eye 
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';
import IndustryDistributionMap, { IndustryMapPoint, IndustryRegionStat } from '@/components/industry-distribution-map';

export default function TeacherDashboardPage() {
  const { data: session, status } = useSession();
  const { theme } = useTheme();

  const teacherName = session?.user?.name || 'Guru Pembimbing';
  const teacherRole = (session?.user as any)?.role || 'GURU';

  const [loading, setLoading] = useState(true);
  const [assignedClasses, setAssignedClasses] = useState<any[]>([]);
  const [periods, setPeriods] = useState<{ id: string; name: string; isActive: boolean }[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [totalRealHours, setTotalRealHours] = useState(0);
  const [totalAllocatedHours, setTotalAllocatedHours] = useState(0);
  const [coefficient, setCoefficient] = useState(1.0);
  const [errorMsg, setErrorMsg] = useState('');
  
  // State interaktif
  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [expandedClasses, setExpandedClasses] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    if (status === 'authenticated') {
      const timestamp = new Date().getTime();
      fetch(`/api/teacher/students?t=${timestamp}`)
        .then(res => res.json())
        .then(res => {
          if (res && res.success) {
            const classes = res.classes || [];
            setAssignedClasses(classes);
            setPeriods(res.periods || []);
            setTotalStudents(res.totalStudents || 0);
            setTotalRealHours(res.totalRealHours || 0);
            setTotalAllocatedHours(res.totalAllocatedHours || 0);
            setCoefficient(res.coefficient || 1.0);

            // Buka semua kelas secara default
            const initialExpanded: { [key: string]: boolean } = {};
            classes.forEach((c: any) => {
              initialExpanded[c.className] = true;
            });
            setExpandedClasses(initialExpanded);
          } else {
            setErrorMsg(res?.error || 'Gagal memuat data kelas bimbingan.');
          }
          setLoading(false);
        })
        .catch(err => {
          console.error('Error fetching teacher students:', err);
          setErrorMsg('Terjadi kesalahan jaringan saat memuat data bimbingan.');
          setLoading(false);
        });
    } else if (status === 'unauthenticated') {
      setLoading(false);
    }
  }, [status]);

  const toggleClassExpand = (className: string) => {
    setExpandedClasses(prev => ({
      ...prev,
      [className]: !prev[className]
    }));
  };

  // Format link WhatsApp Indonesia (+62)
  const formatWaLink = (rawPhone: string, studentName: string) => {
    if (!rawPhone) return null;
    let clean = rawPhone.replace(/\D/g, '');
    if (clean.startsWith('0')) {
      clean = '62' + clean.slice(1);
    } else if (!clean.startsWith('62')) {
      clean = '62' + clean;
    }
    const message = encodeURIComponent(`Halo ${studentName}, saya ${teacherName} selaku Guru Pembimbing PKL Anda.`);
    return `https://wa.me/${clean}?text=${message}`;
  };

  // Filter siswa berdasarkan pencarian nama, NIS, nomor WA, atau industri
  const filteredClasses = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return assignedClasses
      .filter(cls => classFilter === 'ALL' || cls.className === classFilter)
      .map(cls => {
        const matchingStudents = cls.students.filter((s: any) => {
          if (periodFilter !== 'ALL' && s.periodId !== periodFilter) return false;
          if (!q) return true;
          const nameMatch = s.name?.toLowerCase().includes(q);
          const nisMatch = s.nis?.toLowerCase().includes(q);
          const phoneMatch = s.phone?.includes(q);
          const indMatch = s.placement?.industry?.name?.toLowerCase().includes(q);
          return nameMatch || nisMatch || phoneMatch || indMatch;
        });
        return {
          ...cls,
          students: matchingStudents
        };
      })
      .filter(cls => cls.students.length > 0);
  }, [assignedClasses, searchQuery, periodFilter, classFilter]);

  const filteredMetrics = useMemo(() => {
    const students = filteredClasses.flatMap(cls => cls.students);
    const count = students.length;
    const uploadedCertCount = students.filter((s: any) => s.hasUploadedCert).length;
    const gradedCount = students.filter((s: any) => s.isGraded).length;
    const isUnfiltered = periodFilter === 'ALL' && classFilter === 'ALL' && !searchQuery.trim();
    const realHours = isUnfiltered
      ? totalRealHours
      : filteredClasses.reduce((sum, cls) => sum + (cls.realHours || 0), 0);

    return {
      totalStudents: count,
      uploadedCertCount,
      gradedCount,
      realHours
    };
  }, [filteredClasses, periodFilter, classFilter, searchQuery, totalRealHours]);

  const mentorshipMapData = useMemo(() => {
    const students = filteredClasses.flatMap(cls => cls.students || []);
    const uniqueIndustries = new Map<string, {
      id: string;
      name: string;
      sector: string | null;
      address: string | null;
      regency: string;
      phone: string | null;
      contactPerson: string | null;
      contactPersonPhone: string | null;
      workType: string | null;
      latitude: string | null;
      longitude: string | null;
      studentCount: number;
      studentNames: string[];
    }>();

    for (const st of students) {
      const ind = st.placement?.industry;
      if (!ind?.id) continue;
      const existing = uniqueIndustries.get(ind.id);
      if (existing) {
        existing.studentCount += 1;
        if (st.name) existing.studentNames.push(st.name);
      } else {
        uniqueIndustries.set(ind.id, {
          id: ind.id,
          name: ind.name || 'Mitra DUDI',
          sector: ind.sector || null,
          address: ind.address || null,
          regency: ind.regency?.trim() || ind.province?.trim() || 'Wilayah Lainnya',
          phone: ind.phone || null,
          contactPerson: ind.contactPerson || null,
          contactPersonPhone: ind.contactPersonPhone || null,
          workType: ind.workType || null,
          latitude: ind.latitude || null,
          longitude: ind.longitude || null,
          studentCount: 1,
          studentNames: st.name ? [st.name] : []
        });
      }
    }

    const regMap = new Map<string, number>();
    const points: IndustryMapPoint[] = [];

    for (const item of uniqueIndustries.values()) {
      regMap.set(item.regency, (regMap.get(item.regency) || 0) + 1);
      const lat = item.latitude ? parseFloat(item.latitude) : NaN;
      const lng = item.longitude ? parseFloat(item.longitude) : NaN;
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -11 && lat <= 6 && lng >= 95 && lng <= 141) {
        points.push({
          id: item.id,
          lat,
          lng,
          regency: item.regency,
          label: item.name,
          sector: item.sector,
          address: item.address,
          phone: item.phone,
          contactPerson: item.contactPerson,
          contactPersonPhone: item.contactPersonPhone,
          workType: item.workType,
          studentNames: item.studentNames,
          studentCount: item.studentCount
        });
      }
    }

    const sortedRegions = Array.from(regMap.entries()).sort((a, b) => b[1] - a[1]);
    const topRegions: IndustryRegionStat[] = sortedRegions.slice(0, 4).map(([label, count]) => ({ label, count }));
    const otherCount = sortedRegions.slice(4).reduce((sum, [, c]) => sum + c, 0);
    if (otherCount > 0) topRegions.push({ label: 'Lainnya', count: otherCount });

    return {
      regions: topRegions,
      mapPoints: points.slice(0, 40),
      totalIndustries: uniqueIndustries.size
    };
  }, [filteredClasses]);

  // Matriks Kesiapan Penarikan & Ujian per siswa bimbingan
  const readinessRows = useMemo(() => {
    const students = filteredClasses.flatMap(cls => cls.students || []);
    return students.map((st: any) => {
      const p = st.placement;
      const hasCert = Boolean(st.hasUploadedCert);
      const hasReport = Boolean(p?.laporanFileUrl || p?.laporanLinkUrl);
      const hasTp = Boolean(p?.tpUpdatedAt);
      const hasIndScore = p?.nilaiAkhirIndustri !== null && p?.nilaiAkhirIndustri !== undefined;
      const hasExamScore = Boolean(st.isGraded);
      const completed = [hasCert, hasReport, hasTp, hasIndScore, hasExamScore].filter(Boolean).length;
      return {
        id: st.id,
        name: st.name,
        className: st.className,
        hasCert,
        hasReport,
        hasTp,
        hasIndScore,
        hasExamScore,
        completed
      };
    });
  }, [filteredClasses]);

  if (status === 'loading' || loading) {
    return (
      <div className={`min-h-[80vh] p-8 flex flex-col justify-center items-center space-y-4 ${
        theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}>
        <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
        <p className={`text-xs font-semibold ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
          Memuat Dashboard Siswa Bimbingan & Alokasi Jam...
        </p>
      </div>
    );
  }

  return (
    <div className={`min-h-full p-6 sm:p-10 space-y-8 transition-colors duration-300 pb-28 ${
      theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-100/70 text-slate-900'
    }`}>
      
      {/* WELCOME BANNER GURU & RINGKASAN METRIK */}
      <div className={`p-8 rounded-2xl border shadow-sm relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${
        theme === 'dark' 
          ? 'bg-slate-900 border-white/10 text-white' 
          : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}>
        <div className="space-y-2 relative z-10">
          <div className={`inline-flex items-center space-x-2 px-3.5 py-1 rounded-full text-xs font-semibold border ${
            theme === 'dark' ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400' : 'bg-indigo-100 border-indigo-200 text-indigo-700'
          }`}>
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Portal Guru Pembimbing ({teacherRole})</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            Selamat Datang, <span className="text-indigo-600 dark:text-indigo-400">{teacherName}</span>! 👋
          </h1>
          <p className={`text-sm max-w-2xl ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
            Daftar siswa bimbingan PKL Anda beserta tempat industri, nomor WhatsApp, dan kalkulasi jam PKL aktual guru secara real-time.
          </p>
        </div>

        {/* STATISTIK CEPAT */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 relative z-10 shrink-0">
          <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center space-x-3">
            <Users className="w-6 h-6 text-indigo-500 shrink-0" />
            <div>
              <p className="text-[10px] font-bold text-slate-400">Siswa Bimbingan</p>
              <p className="text-xl font-semibold text-indigo-500">{filteredMetrics.totalStudents} <span className="text-xs font-normal">Siswa</span></p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center space-x-3">
            <CheckCircle2 className="w-6 h-6 text-amber-500 shrink-0" />
            <div>
              <p className="text-[10px] font-bold text-slate-400">Upload Sertifikat</p>
              <p className="text-xl font-semibold text-amber-500">
                {filteredMetrics.uploadedCertCount} <span className="text-xs font-normal text-slate-400">/ {filteredMetrics.totalStudents}</span>
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center space-x-3">
            <Award className="w-6 h-6 text-purple-500 shrink-0" />
            <div>
              <p className="text-[10px] font-bold text-slate-400">Sudah Dinilai</p>
              <p className="text-xl font-semibold text-purple-500">
                {filteredMetrics.gradedCount} <span className="text-xs font-normal text-slate-400">/ {filteredMetrics.totalStudents}</span>
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center space-x-3">
            <Clock className="w-6 h-6 text-emerald-500 shrink-0" />
            <div>
              <p className="text-[10px] font-bold text-slate-400">Jam PKL Real</p>
              <p className="text-xl font-semibold text-emerald-500">
                {filteredMetrics.realHours} <span className="text-xs font-normal">Jam</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Alokasi: {totalAllocatedHours} Jam (Koef: {coefficient})
              </p>
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* PETA SEBARAN INDUSTRI SISWA BIMBINGAN */}
      <div className={`p-5 sm:p-6 rounded-2xl border shadow-sm ${
        theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
      }`}>
        <IndustryDistributionMap
          title="Peta Sebaran Industri Siswa Bimbingan"
          subtitle={`Menampilkan ${mentorshipMapData.totalIndustries} lokasi DUDI dari ${filteredMetrics.totalStudents} siswa bimbingan Anda`}
          regions={mentorshipMapData.regions}
          mapPoints={mentorshipMapData.mapPoints}
          unitLabel="mitra"
          emptyMessage="Belum ada siswa bimbingan yang ditempatkan di industri."
          isDark={theme === 'dark'}
          compact
        />
      </div>

      {/* MATRIKS KESIAPAN PENARIKAN & UJIAN */}
      <section className={`p-5 sm:p-6 rounded-2xl border shadow-sm space-y-4 ${
        theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
      }`}>
        <div>
          <h3 className="text-sm font-semibold">Matriks Kesiapan Penarikan &amp; Ujian</h3>
          <p className="text-xs text-slate-400">Kelengkapan dokumen &amp; nilai per siswa bimbingan</p>
        </div>

        <div className="overflow-x-auto max-h-60 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className={`border-b text-[11px] ${theme === 'dark' ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                <th className="py-2 pr-3 font-medium">Siswa</th>
                <th className="py-2 px-2 font-medium text-center">Sertifikat</th>
                <th className="py-2 px-2 font-medium text-center">Laporan</th>
                <th className="py-2 px-2 font-medium text-center">TP</th>
                <th className="py-2 px-2 font-medium text-center">N. Ind</th>
                <th className="py-2 px-2 font-medium text-center">Ujian</th>
                <th className="py-2 pl-2 font-medium text-right">Skor</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${theme === 'dark' ? 'divide-slate-800' : 'divide-slate-200'}`}>
              {readinessRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Belum ada data siswa bimbingan.
                  </td>
                </tr>
              ) : (
                readinessRows.map(row => (
                  <tr key={row.id}>
                    <td className="py-2 pr-3">
                      <div className="font-medium truncate max-w-[200px]">{row.name}</div>
                      <div className="text-[10px] text-slate-400">{row.className}</div>
                    </td>
                    {[row.hasCert, row.hasReport, row.hasTp, row.hasIndScore, row.hasExamScore].map((ok, i) => (
                      <td key={i} className="py-2 px-2 text-center">
                        <span className={`inline-block w-5 h-5 leading-5 rounded-full text-[10px] font-bold ${
                          ok ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/10 text-slate-400'
                        }`}>
                          {ok ? '✓' : '–'}
                        </span>
                      </td>
                    ))}
                    <td className="py-2 pl-2 text-right font-semibold tabular-nums">
                      {row.completed}/5
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* SEARCH BAR & HEADER KELAS */}
      <div className={`p-6 sm:p-8 rounded-2xl border shadow-sm space-y-6 ${
        theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
      }`}>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b pb-4 border-inherit">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold flex items-center space-x-2">
              <BookOpen className="w-5 h-5 text-indigo-500" />
              <span>Daftar Siswa Bimbingan Per Kelas</span>
            </h3>
            <p className="text-xs text-slate-400">
              Daftar siswa dikelompokkan berdasarkan rombel kelas lengkap dengan nama DUDI/Industri, nomor WA, dan jam real.
            </p>
          </div>

          {/* INPUT SEARCH & FILTER */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">Semua Periode Prakerin</option>
              {periods.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.isActive ? '(Aktif)' : ''}
                </option>
              ))}
            </select>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">Semua Kelas ({assignedClasses.length})</option>
              {assignedClasses.map(c => (
                <option key={c.className} value={c.className}>
                  {c.className} ({c.students?.length || 0})
                </option>
              ))}
            </select>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, NIS, no WA, industri..."
              className={`w-full pl-9 pr-4 py-2.5 rounded-xl text-xs font-medium border outline-none transition-colors ${
                theme === 'dark' 
                  ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500' 
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-600'
              }`}
              />
            </div>
          </div>
        </div>

        {assignedClasses.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <Users className="w-12 h-12 text-slate-600 mx-auto opacity-50" />
            <p className="text-sm font-semibold text-slate-400">Belum ada siswa yang di-assign ke akun pembimbing Anda.</p>
            <p className="text-xs text-slate-500">Silakan hubungi Tim Pokja Prakerin untuk melakukan plotting siswa ke guru pembimbing.</p>
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="text-center py-10 space-y-2">
            <p className="text-sm font-semibold text-slate-400">Tidak ada siswa atau industri yang cocok dengan filter / kata kunci.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPeriodFilter('ALL');
                setClassFilter('ALL');
              }}
              className="text-xs text-indigo-500 hover:underline font-semibold"
            >
              Reset Filter & Pencarian
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredClasses.map((cls) => {
              const isExpanded = expandedClasses[cls.className] ?? true;
              const studentCount = cls.students.length;
              const classRealHours = cls.realHours ?? Number((studentCount * coefficient).toFixed(2));
              const classAllocatedHours = cls.allocatedHours ?? 0;

              return (
                <div 
                  key={cls.className}
                  className={`rounded-2xl border transition-colors overflow-hidden ${
                    theme === 'dark' ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50/80 border-slate-200 shadow-sm'
                  }`}
                >
                  {/* HEADER KELAS ACCORDION */}
                  <div 
                    onClick={() => toggleClassExpand(cls.className)}
                    className={`p-4 sm:p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 cursor-pointer select-none transition-colors ${
                      theme === 'dark' ? 'hover:bg-slate-900' : 'hover:bg-slate-100/70'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center font-semibold text-sm shrink-0 border border-indigo-500/20">
                        {cls.className.substring(0, 3)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                            Kelas {cls.className}
                          </h4>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                            {studentCount} Siswa
                          </span>
                          {cls.academicYear && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                              TA {cls.academicYear}
                            </span>
                          )}
                          {cls.periodName && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              {cls.periodName}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Jurusan: {cls.department || 'Teknik Komputer dan Jaringan'}
                        </p>
                      </div>
                    </div>

                    {/* BADGE JAM REAL KELAS */}
                    <div className="flex items-center space-x-3 w-full sm:w-auto justify-between sm:justify-end">
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Jam Real Guru:</span>
                        <span className="text-sm font-semibold text-emerald-500">
                          {classRealHours} Jam
                        </span>
                        <span className="text-[11px] text-slate-400 font-normal ml-1.5">
                          (Alokasi: {classAllocatedHours} Jam)
                        </span>
                      </div>
                      <div className={`p-2 rounded-lg text-slate-400 ${theme === 'dark' ? 'bg-slate-900' : 'bg-white'}`}>
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </div>
                  </div>

                  {/* DAFTAR SISWA KELAS */}
                  {isExpanded && (
                    <div className="border-t border-inherit">
                      {cls.students.length === 0 ? (
                        <p className="p-6 text-xs text-amber-500 text-center italic">
                          Belum ada siswa yang ditugaskan di kelas ini.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className={`border-b border-inherit uppercase text-[10px] font-bold ${
                              theme === 'dark' ? 'bg-slate-900/60 text-slate-400' : 'bg-slate-100 text-slate-600'
                            }`}>
                              <tr>
                                <th className="py-3 px-4 w-12">No</th>
                                <th className="py-3 px-4">Nama Siswa / NIS</th>
                                <th className="py-3 px-4">Tempat Industri / DUDI</th>
                                <th className="py-3 px-4">Nomor WhatsApp Siswa</th>
                                <th className="py-3 px-4 text-center w-28">Aksi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-inherit">
                              {cls.students.map((student: any, idx: number) => {
                                const industry = student.placement?.industry;
                                const waLink = formatWaLink(student.phone, student.name);

                                return (
                                  <tr 
                                    key={student.id}
                                    className={`transition-colors ${
                                      theme === 'dark' ? 'hover:bg-slate-900/40' : 'hover:bg-indigo-50/30'
                                    }`}
                                  >
                                    <td className="py-3.5 px-4 font-mono text-slate-400">
                                      {idx + 1}
                                    </td>
                                    
                                    {/* NAMA SISWA & NIS */}
                                    <td className="py-3.5 px-4">
                                      <p className="font-bold text-slate-900 dark:text-white">
                                        {student.name}
                                      </p>
                                      <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                                        NIS: {student.nis}
                                      </p>
                                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                        {student.placement && (
                                          student.isWithdrawn ? (
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                              {student.pklCategory === 'SELESAI_PKL' ? 'Selesai PKL' : 'Sudah Ditarik'}
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                                              Sedang Berlangsung PKL
                                            </span>
                                          )
                                        )}
                                        {student.hasUploadedCert && (
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                            Sertifikat ✓
                                          </span>
                                        )}
                                        {student.isGraded && (
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                                            Nilai: {student.placement?.nilaiUjian}
                                          </span>
                                        )}
                                      </div>
                                    </td>

                                    {/* INDUSTRI PENEMPATAN */}
                                    <td className="py-3.5 px-4">
                                      {industry ? (
                                        <div className="space-y-0.5">
                                          <p className="font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                                            <Building2 className="w-3.5 h-3.5 shrink-0" />
                                            <span>{industry.name}</span>
                                          </p>
                                          {industry.address && (
                                            <p className="text-[11px] text-slate-400 line-clamp-1 flex items-center gap-1">
                                              <MapPin className="w-3 h-3 shrink-0" />
                                              <span>{industry.address}</span>
                                            </p>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="text-amber-500 italic text-[11px] font-medium">
                                          Belum Terplot Industri
                                        </span>
                                      )}
                                    </td>

                                    {/* NOMOR WHATSAPP SISWA */}
                                    <td className="py-3.5 px-4">
                                      {student.phone ? (
                                        <div className="flex items-center space-x-2">
                                          <Phone className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                          <span className="font-mono text-slate-700 dark:text-slate-300">
                                            {student.phone}
                                          </span>
                                        </div>
                                      ) : (
                                        <span className="text-slate-400 italic text-[11px]">
                                          Tidak ada nomor
                                        </span>
                                      )}
                                    </td>

                                    {/* AKSI DETAIL & CHAT WHATSAPP */}
                                    <td className="py-3.5 px-4 text-center">
                                      <div className="inline-flex items-center space-x-1.5">
                                        <Link
                                          href={`/dashboard/pembimbing/siswa/${student.id}`}
                                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors shadow-sm"
                                          title={`Lihat detail PKL, dokumen & foto kegiatan ${student.name}`}
                                        >
                                          <Eye className="w-3.5 h-3.5" />
                                          <span>Detail</span>
                                        </Link>
                                        {waLink ? (
                                          <a
                                            href={waLink}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors shadow-sm cursor-pointer"
                                            title={`Kirim pesan WhatsApp ke ${student.name}`}
                                          >
                                            <MessageSquare className="w-3.5 h-3.5" />
                                            <span>WA</span>
                                          </a>
                                        ) : null}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}