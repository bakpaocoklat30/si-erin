'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import PokjaSubNav from '@/components/pokja-subnav';
import { useTheme } from '@/app/theme-provider';
import {
  UserCheck,
  Search,
  Loader2,
  AlertCircle,
  Users,
  Clock,
  CheckCircle2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Eye,
} from 'lucide-react';

type SortKey = 'name' | 'department' | 'students' | 'graded' | 'hours';

export default function PokjaGuruPembimbingPage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [teachers, setTeachers] = useState<any[]>([]);
  const [periods, setPeriods] = useState<{ id: string; name: string; isActive: boolean; coefficient: number }[]>([]);
  const [activePeriodId, setActivePeriodId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState('ALL');
  const [onlyWithStudents, setOnlyWithStudents] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('students');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    fetch('/api/pokja/teachers?withStats=true')
      .then((res) => res.json())
      .then((json) => {
        if (json.success) {
          setTeachers(json.data || []);
          setPeriods(json.periods || []);
          setActivePeriodId(json.activePeriodId || null);
        } else {
          setErrorMsg(json.error || 'Gagal memuat daftar guru pembimbing.');
        }
        setLoading(false);
      })
      .catch(() => {
        setErrorMsg('Koneksi ke server gagal.');
        setLoading(false);
      });
  }, []);

  const getTeacherMetrics = (t: any) => {
    if (periodFilter === 'ALL') {
      return {
        students: Number(t.totalStudents || 0),
        graded: Number(t.gradedCount || 0),
        tp: Number(t.tpCount || 0),
        hours: Number(t.activePeriodHours || 0),
      };
    }
    const pStat = t.byPeriod?.[periodFilter];
    return {
      students: Number(pStat?.totalStudents || 0),
      graded: Number(pStat?.gradedCount || 0),
      tp: Number(pStat?.tpCount || 0),
      hours: Number(pStat?.periodHours || 0),
    };
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'department' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 opacity-45 shrink-0" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-emerald-500 shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-emerald-500 shrink-0" />
    );
  };

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = teachers.filter((t) => {
      const m = getTeacherMetrics(t);
      if (onlyWithStudents && m.students === 0) return false;
      if (periodFilter !== 'ALL' && m.students === 0) return false;
      if (!q) return true;
      return (
        (t.name || '').toLowerCase().includes(q) ||
        (t.nip || '').toLowerCase().includes(q) ||
        (t.username || '').toLowerCase().includes(q) ||
        (t.department || '').toLowerCase().includes(q)
      );
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const ma = getTeacherMetrics(a);
      const mb = getTeacherMetrics(b);
      switch (sortKey) {
        case 'name':
          return (a.name || '').localeCompare(b.name || '', 'id') * dir;
        case 'department':
          return (a.department || '').localeCompare(b.department || '', 'id') * dir;
        case 'students':
          return (ma.students - mb.students) * dir || (a.name || '').localeCompare(b.name || '', 'id');
        case 'graded':
          return (ma.graded - mb.graded) * dir || (a.name || '').localeCompare(b.name || '', 'id');
        case 'hours':
          return (ma.hours - mb.hours) * dir || (a.name || '').localeCompare(b.name || '', 'id');
        default:
          return 0;
      }
    });
  }, [teachers, searchQuery, periodFilter, onlyWithStudents, sortKey, sortDir]);

  const summary = useMemo(() => {
    let activeMentors = 0;
    let totalStudents = 0;
    let totalGraded = 0;
    filteredTeachers.forEach((t) => {
      const m = getTeacherMetrics(t);
      if (m.students > 0) activeMentors += 1;
      totalStudents += m.students;
      totalGraded += m.graded;
    });
    return {
      totalTeachers: filteredTeachers.length,
      activeMentors,
      totalStudents,
      totalGraded,
    };
  }, [filteredTeachers, periodFilter]);

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const borderColor = isDark ? 'border-slate-800' : 'border-slate-200';
  const activePeriodName = periods.find((p) => p.id === activePeriodId)?.name || 'Periode Aktif';

  return (
    <div
      className={`min-h-screen p-4 sm:p-6 lg:p-8 pb-24 transition-colors duration-200 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <div className="max-w-7xl mx-auto space-y-5">
        <PokjaSubNav group="kelompok" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
                <UserCheck className="w-5 h-5" />
              </span>
              <span>Guru Pembimbing PKL</span>
            </h1>
            <p className={`text-xs mt-1 ${mutedText}`}>
              Klik nama guru untuk melihat profil lengkap, progres penilaian siswa, jam guru per periode, dan log aktivitas.
            </p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className={`p-4 rounded-2xl border ${cardSurface}`}>
            <div className={`flex items-center gap-1.5 ${mutedText}`}>
              <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Total Guru</span>
            </div>
            <div className="text-xl font-semibold tabular-nums mt-1">{summary.totalTeachers}</div>
          </div>
          <div className={`p-4 rounded-2xl border ${cardSurface}`}>
            <div className={`flex items-center gap-1.5 ${mutedText}`}>
              <Users className="w-3.5 h-3.5 text-blue-500" />
              <span>Membimbing Siswa</span>
            </div>
            <div className="text-xl font-semibold tabular-nums mt-1 text-blue-500">{summary.activeMentors}</div>
          </div>
          <div className={`p-4 rounded-2xl border ${cardSurface}`}>
            <div className={`flex items-center gap-1.5 ${mutedText}`}>
              <Users className="w-3.5 h-3.5 text-indigo-500" />
              <span>Total Siswa Dibimbing</span>
            </div>
            <div className="text-xl font-semibold tabular-nums mt-1">{summary.totalStudents}</div>
          </div>
          <div className={`p-4 rounded-2xl border ${cardSurface}`}>
            <div className={`flex items-center gap-1.5 ${mutedText}`}>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>Siswa Sudah Dinilai</span>
            </div>
            <div className="text-xl font-semibold tabular-nums mt-1 text-emerald-500">{summary.totalGraded}</div>
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Filter Bar */}
        <div className={`p-4 rounded-2xl border flex flex-wrap items-center gap-3 ${cardSurface}`}>
          <div className="relative flex-1 min-w-[220px]">
            <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama guru, NIP, username, jurusan..."
              className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            aria-label="Filter Periode Prakerin"
            className={`px-3 py-2 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
              isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          >
            <option value="ALL">Semua Periode Prakerin</option>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.isActive ? ' (Aktif)' : ''}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyWithStudents}
              onChange={(e) => setOnlyWithStudents(e.target.checked)}
              className="rounded border-slate-400 text-emerald-600 focus:ring-emerald-500"
            />
            <span>Hanya yang punya bimbingan</span>
          </label>
        </div>

        {/* Table */}
        <section className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
              <p className={`text-xs ${mutedText}`}>Memuat daftar guru pembimbing...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead
                  className={`border-b ${borderColor} ${
                    isDark ? 'bg-slate-950/60 text-slate-400' : 'bg-slate-50 text-slate-500'
                  }`}
                >
                  <tr>
                    <th className="py-3 px-4 font-medium w-10 text-center">No</th>
                    <th className="py-3 px-4 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-emerald-500 cursor-pointer"
                      >
                        <span>Nama Guru &amp; NIP</span>
                        {renderSortIcon('name')}
                      </button>
                    </th>
                    <th className="py-3 px-4 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('department')}
                        className="inline-flex items-center gap-1 hover:text-emerald-500 cursor-pointer"
                      >
                        <span>Jurusan / Jabatan</span>
                        {renderSortIcon('department')}
                      </button>
                    </th>
                    <th className="py-3 px-4 font-medium text-center">
                      <button
                        type="button"
                        onClick={() => handleSort('students')}
                        className="inline-flex items-center gap-1 hover:text-emerald-500 cursor-pointer"
                      >
                        <span>Siswa Bimbingan</span>
                        {renderSortIcon('students')}
                      </button>
                    </th>
                    <th className="py-3 px-4 font-medium text-center">
                      <button
                        type="button"
                        onClick={() => handleSort('graded')}
                        className="inline-flex items-center gap-1 hover:text-emerald-500 cursor-pointer"
                      >
                        <span>Dinilai / TP</span>
                        {renderSortIcon('graded')}
                      </button>
                    </th>
                    <th className="py-3 px-4 font-medium text-center">
                      <button
                        type="button"
                        onClick={() => handleSort('hours')}
                        className="inline-flex items-center gap-1 hover:text-emerald-500 cursor-pointer"
                      >
                        <span>Jam ({periodFilter === 'ALL' ? activePeriodName : 'Periode'})</span>
                        {renderSortIcon('hours')}
                      </button>
                    </th>
                    <th className="py-3 px-4 font-medium text-right">Profil</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                  {filteredTeachers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className={`py-12 text-center text-xs ${mutedText}`}>
                        Tidak ada guru pembimbing yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTeachers.map((t, idx) => {
                      const m = getTeacherMetrics(t);
                      return (
                        <tr
                          key={t.id}
                          className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}
                        >
                          <td className={`py-3 px-4 text-center font-mono tabular-nums ${mutedText}`}>
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4">
                            <Link
                              href={`/dashboard/pokja/pembimbing/${t.id}`}
                              className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline block"
                            >
                              {t.name}
                            </Link>
                            <span className={`text-[11px] font-mono ${mutedText}`}>
                              NIP: {t.nip || '-'} · {t.username}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium">{t.department || '-'}</div>
                            <div className={`text-[11px] ${mutedText}`}>{t.jobTitle || t.role}</div>
                          </td>
                          <td className="py-3 px-4 text-center font-semibold tabular-nums">
                            {m.students}
                          </td>
                          <td className="py-3 px-4 text-center tabular-nums">
                            <span className="text-emerald-500 font-semibold">{m.graded}</span>
                            <span className={`mx-1 ${mutedText}`}>/</span>
                            <span className="text-blue-500 font-semibold">{m.tp}</span>
                          </td>
                          <td className="py-3 px-4 text-center font-semibold text-blue-500 tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3 opacity-75" />
                              {m.hours} Jam
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Link
                              href={`/dashboard/pokja/pembimbing/${t.id}`}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                isDark
                                  ? 'border-slate-700 hover:border-emerald-500/50 hover:text-emerald-400'
                                  : 'border-slate-200 hover:border-emerald-500/50 hover:text-emerald-600'
                              }`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Detail</span>
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
