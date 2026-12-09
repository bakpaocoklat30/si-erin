// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Relayout Dashboard Pokja ke desain V3 Bento Grid Modern dengan Command Bar, grafik tren SVG, progres per kelas, sebaran industri, dan filter pengajuan real-time.
// ✨ Fitur Baru: Bento Grid Modern Pokja Dashboard & Live Metrics Integration.
// ----------------------------------------------------------------------

'use client';

import { useSession } from 'next-auth/react';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  AlertCircle,
  ArrowRight,
  Clock,
  ShieldCheck,
  Building2,
  Users,
  UserCheck,
  CalendarRange,
  ClipboardCheck
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';
import IndustryDistributionMap, { IndustryMapPoint } from '@/components/industry-distribution-map';

type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED';

interface ClassProgressItem {
  name: string;
  total: number;
  placed: number;
  pct: number;
}

interface IndustryRegionItem {
  label: string;
  count: number;
}

interface ActivePeriodItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

interface ApplicationItem {
  id: string;
  status: string;
  student?: {
    name?: string;
    className?: string;
    department?: string;
  };
  industry?: {
    name?: string;
  };
}

const APPROVED_STATUSES = new Set([
  'DISETUJUI_INDUSTRI',
  'SURAT_DITERBITKAN',
  'MENUNGGU_PEMBERANGKATAN',
  'MENUNGGU_PENARIKAN',
  'APPROVED',
  'ACCEPTED',
  'DITERIMA',
  'DISETUJUI'
]);

const PENDING_STATUSES = new Set([
  'PENDING',
  'MENUNGGU',
  'SUBMITTED',
  'PENGAJUAN_DIKIRIM',
  'REVIEW_POKJA',
  'PEMBUATAN_SURAT'
]);

const REGION_COLORS = ['#3b82f6', '#10b981', '#94a3b8'];
const REGION_DOT_CLASSES = ['bg-blue-500', 'bg-emerald-500', 'bg-slate-400'];

function categorizeStatus(rawStatus: string): 'PENDING' | 'APPROVED' | 'REJECTED' {
  const upper = (rawStatus || '').toUpperCase();
  if (APPROVED_STATUSES.has(upper)) return 'APPROVED';
  if (PENDING_STATUSES.has(upper)) return 'PENDING';
  return 'REJECTED';
}

function formatStatusLabel(rawStatus: string): string {
  const map: Record<string, string> = {
    PENGAJUAN_DIKIRIM: 'Pengajuan Dikirim',
    REVIEW_POKJA: 'Review Pokja',
    PEMBUATAN_SURAT: 'Pembuatan Surat',
    SURAT_DITERBITKAN: 'Surat Diterbitkan',
    DISETUJUI_INDUSTRI: 'Disetujui Industri',
    MENUNGGU_PEMBERANGKATAN: 'Siap Berangkat',
    MENUNGGU_PENARIKAN: 'Sedang PKL',
    PENDING: 'Menunggu Verifikasi',
    APPROVED: 'Disetujui',
    REJECTED: 'Ditolak',
    DITOLAK: 'Ditolak'
  };
  const upper = (rawStatus || '').toUpperCase();
  return map[upper] || rawStatus || '-';
}

function buildTrendPaths(points: number[], width = 300, height = 72): { line: string; fill: string } {
  const safePoints = points.length >= 2 ? points : [0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(...safePoints, 1);
  const padTop = 8;
  const padBottom = 10;
  const usableHeight = height - padTop - padBottom;
  const stepX = width / (safePoints.length - 1);

  const coords = safePoints.map((val, idx) => {
    const x = Math.round(idx * stepX);
    const y = Math.round(height - padBottom - (val / maxVal) * usableHeight);
    return { x, y };
  });

  const line = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x},${pt.y}`).join(' ');
  const fill = `${line} L${width},${height} L0,${height} Z`;
  return { line, fill };
}

function computePeriodProgress(startDate: string, endDate: string): number {
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  const now = Date.now();
  return Math.min(100, Math.max(0, Math.round(((now - start) / (end - start)) * 100)));
}

export default function PokjaDashboardPage() {
  const { data: session, status } = useSession();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const userDepartment = (session?.user as any)?.department || 'Semua Jurusan';

  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [quickSearch, setQuickSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  useEffect(() => {
    if (status === 'authenticated') {
      const timestamp = Date.now();
      fetch(`/api/pokja/dashboard?t=${timestamp}`)
        .then(res => res.json())
        .then(res => {
          if (res.success) {
            setDashboardData(res.data);
          } else {
            setErrorMsg(res.error || 'Gagal memuat data sistem Pokja');
          }
          setLoading(false);
        })
        .catch(() => {
          setErrorMsg('Koneksi ke server gagal');
          setLoading(false);
        });
    }
  }, [status]);

  const stats = dashboardData?.stats || {
    totalStudents: 0,
    totalIndustries: 0,
    pendingVerifications: 0,
    approvedPlacements: 0,
    deltaThisWeek: 0
  };
  const classProgress: ClassProgressItem[] = dashboardData?.classProgress || [];
  const placementTrend: number[] = dashboardData?.placementTrend || [];
  const industryRegions: IndustryRegionItem[] = dashboardData?.industryRegions || [];
  const mapPoints: IndustryMapPoint[] = dashboardData?.mapPoints || [];
  const activePeriods: ActivePeriodItem[] = dashboardData?.activePeriods || [];
  const recentApplications: ApplicationItem[] = dashboardData?.recentApplications || [];
  const actionCenter = dashboardData?.actionCenter || {
    stalePendingCount: 0,
    nearFullIndustries: [],
    unplacedStudents: 0
  };
  const dudiHistorySummary: {
    id: string;
    name: string;
    regency: string;
    placed: number;
    totalQuota: number;
    avgScore: number | null;
  }[] = dashboardData?.dudiHistorySummary || [];

  const unplacedStudents = Math.max(0, stats.totalStudents - stats.approvedPlacements);
  const placementPercentage = stats.totalStudents > 0
    ? Math.round((stats.approvedPlacements / stats.totalStudents) * 100)
    : 0;

  const primaryPeriod = activePeriods[0] || null;
  const primaryWavePct = primaryPeriod
    ? computePeriodProgress(primaryPeriod.startDate, primaryPeriod.endDate)
    : 0;

  const trendPaths = useMemo(() => buildTrendPaths(placementTrend), [placementTrend]);

  const donutSegments = useMemo(() => {
    const circumference = 2 * Math.PI * 24;
    const total = industryRegions.reduce((sum, item) => sum + item.count, 0);
    if (total === 0) return [];
    let cumulative = 0;
    return industryRegions.map((item, idx) => {
      const fraction = item.count / total;
      const dashLength = fraction * circumference;
      const dashOffset = -cumulative;
      cumulative += dashLength;
      return {
        label: item.label,
        count: item.count,
        color: REGION_COLORS[idx % REGION_COLORS.length],
        dotClass: REGION_DOT_CLASSES[idx % REGION_DOT_CLASSES.length],
        strokeDasharray: `${dashLength} ${circumference}`,
        strokeDashoffset: dashOffset
      };
    });
  }, [industryRegions]);

  const filteredApplications = useMemo(() => {
    const q = quickSearch.toLowerCase().trim();
    return recentApplications.filter(app => {
      const category = categorizeStatus(app.status);
      if (statusFilter !== 'ALL' && category !== statusFilter) return false;
      if (!q) return true;
      const studentName = (app.student?.name || '').toLowerCase();
      const className = (app.student?.className || '').toLowerCase();
      const industryName = (app.industry?.name || '').toLowerCase();
      return studentName.includes(q) || className.includes(q) || industryName.includes(q);
    });
  }, [recentApplications, statusFilter, quickSearch]);

  if (status === 'loading' || loading) {
    return (
      <div className={`min-h-[70vh] flex items-center justify-center ${isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
        <div className="flex items-center space-x-3">
          <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold">Memuat Panel Pokja Prakerin...</span>
        </div>
      </div>
    );
  }

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const subSurface = isDark
    ? 'bg-slate-950/60 border-slate-800'
    : 'bg-slate-50 border-slate-200';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const secondaryActionBtn = isDark
    ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
    : 'border-slate-200 text-slate-700 hover:bg-slate-100';

  return (
    <div className={`min-h-screen p-4 sm:p-6 lg:p-8 space-y-5 transition-colors duration-200 ${isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>

      {/* 1. Command Bar & Header */}
      <header className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${cardSurface}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-medium border ${
                primaryPeriod
                  ? isDark
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : isDark
                    ? 'bg-slate-800 text-slate-400 border-slate-700'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{primaryPeriod ? `${primaryPeriod.name} · Aktif` : 'Belum Ada Gelombang Aktif'}</span>
              </span>
              <span className={mutedText}>Tim Pokja · {userDepartment}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
              Dashboard Kelompok Kerja PKL
            </h1>
          </div>

          {/* Command Input + Aksi Cepat */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`} />
              <input
                type="text"
                value={quickSearch}
                onChange={e => setQuickSearch(e.target.value)}
                placeholder="Cari siswa atau industri..."
                aria-label="Cari siswa atau industri"
                className={`w-48 sm:w-56 pl-8 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                  isDark
                    ? 'bg-slate-950 border-slate-800 text-slate-100 placeholder-slate-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                }`}
              />
            </div>

            <Link
              href="/dashboard/pokja/verifikasi"
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Verifikasi</span>
              <span className="px-1.5 py-0.5 rounded-md bg-white/20 tabular-nums text-[11px] leading-none">
                {stats.pendingVerifications}
              </span>
            </Link>
            <Link
              href="/dashboard/pokja/rekap-kelas"
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${secondaryActionBtn}`}
            >
              Rekap Kelas
            </Link>
            <Link
              href="/dashboard/pokja/kelompok"
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${secondaryActionBtn}`}
            >
              Kelompok
            </Link>
            <Link
              href="/dashboard/pokja/monitoring"
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${secondaryActionBtn}`}
            >
              SPPD
            </Link>
          </div>
        </div>
      </header>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 2. Bento Grid Row 1: Tren Penempatan (5) + Progres Kelas (4) + Sebaran Industri & Gelombang (3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

        {/* Bento Card A: Ringkasan Penempatan + SVG Area Chart */}
        <section className={`lg:col-span-5 rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${cardSurface}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className={`text-xs font-medium ${mutedText}`}>Siswa Ditempatkan</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-semibold tracking-tight tabular-nums">
                  {stats.approvedPlacements}
                </span>
                <span className={`text-xs tabular-nums ${mutedText}`}>
                  dari {stats.totalStudents} siswa
                </span>
              </div>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border tabular-nums ${
              isDark
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}>
              {placementPercentage}% Terpenuhi
            </span>
          </div>

          {/* SVG Area Sparkline Chart */}
          <div className="space-y-1.5">
            <div className={`flex items-center justify-between text-xs ${mutedText}`}>
              <span>Tren Penempatan (6 Minggu Terakhir)</span>
              <span className="text-emerald-500 font-medium tabular-nums">
                +{stats.deltaThisWeek || 0} minggu ini
              </span>
            </div>
            <div className={`w-full h-24 rounded-xl border p-2 ${subSurface}`}>
              <svg viewBox="0 0 300 72" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="pokjaAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={trendPaths.fill} fill="url(#pokjaAreaGrad)" />
                <path
                  d={trendPaths.line}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* 3 Compact Status Pills */}
          <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
            <div className={`p-2.5 rounded-xl border ${subSurface}`}>
              <div className={mutedText}>Menunggu</div>
              <div className="font-semibold text-amber-500 tabular-nums mt-0.5">
                {stats.pendingVerifications} siswa
              </div>
            </div>
            <div className={`p-2.5 rounded-xl border ${subSurface}`}>
              <div className={mutedText}>Belum Daftar</div>
              <div className="font-semibold text-rose-500 tabular-nums mt-0.5">
                {unplacedStudents} siswa
              </div>
            </div>
            <div className={`p-2.5 rounded-xl border ${subSurface}`}>
              <div className={mutedText}>Mitra DUDI</div>
              <div className="font-semibold text-indigo-500 tabular-nums mt-0.5">
                {stats.totalIndustries} mitra
              </div>
            </div>
          </div>
        </section>

        {/* Bento Card B: Progres Penempatan Per Kelas */}
        <section className={`lg:col-span-4 rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Progres Per Kelas</h2>
              <p className={`text-xs ${mutedText}`}>Persentase siswa diterima PKL</p>
            </div>
            <Link
              href="/dashboard/pokja/rekap-kelas"
              className="text-xs font-medium text-emerald-500 hover:text-emerald-400 inline-flex items-center gap-1"
            >
              <span>Rekap</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="space-y-3 flex-1">
            {classProgress.length === 0 ? (
              <div className={`py-8 text-center text-xs ${mutedText}`}>
                Belum ada data progres kelas.
              </div>
            ) : (
              classProgress.slice(0, 5).map(cls => (
                <div key={cls.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{cls.name}</span>
                    <span className={`${mutedText} tabular-nums`}>
                      {cls.placed}/{cls.total} ({cls.pct}%)
                    </span>
                  </div>
                  <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${cls.pct}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          <div className={`pt-2 border-t flex items-center justify-between text-xs ${isDark ? 'border-slate-800' : 'border-slate-200'} ${mutedText}`}>
            <span>Cakupan Kelas Aktif</span>
            <span className={`font-semibold tabular-nums ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
              {classProgress.length} Kelas Aktif
            </span>
          </div>
        </section>

        {/* Bento Card C: Sebaran Wilayah Industri & Gelombang */}
        <section className={`lg:col-span-3 rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${cardSurface}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Sebaran Industri Mitra</h2>
              <p className={`text-xs ${mutedText}`}>Lokasi penempatan siswa</p>
            </div>
            <Link
              href="/dashboard/pokja/industries"
              className={`p-1.5 rounded-lg border transition-colors ${secondaryActionBtn}`}
              title="Kelola Industri Mitra"
            >
              <Building2 className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Donut + Legend */}
          <div className="flex items-center gap-4">
            <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r="24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className={isDark ? 'text-slate-800' : 'text-slate-100'}
                />
                {donutSegments.map(seg => (
                  <circle
                    key={seg.label}
                    cx="32"
                    cy="32"
                    r="24"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="8"
                    strokeDasharray={seg.strokeDasharray}
                    strokeDashoffset={seg.strokeDashoffset}
                  />
                ))}
              </svg>
              <span className="absolute text-xs font-semibold tabular-nums">
                {stats.totalIndustries}
              </span>
            </div>

            <div className="space-y-1.5 text-xs min-w-0 flex-1">
              {donutSegments.length === 0 ? (
                <div className={mutedText}>Belum ada data wilayah</div>
              ) : (
                donutSegments.map(seg => (
                  <div key={seg.label} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${seg.dotClass}`} />
                      <span className="truncate">{seg.label}</span>
                    </span>
                    <span className={`font-medium tabular-nums shrink-0 ${mutedText}`}>
                      {seg.count} mitra
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Active Wave Window */}
          <div className={`p-3 rounded-xl border space-y-1.5 ${subSurface}`}>
            {primaryPeriod ? (
              <>
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold truncate">{primaryPeriod.name}</span>
                  <span className="text-emerald-500 font-medium tabular-nums shrink-0">
                    {primaryWavePct}%
                  </span>
                </div>
                <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                    style={{ width: `${primaryWavePct}%` }}
                  />
                </div>
                <p className={`text-xs tabular-nums ${mutedText}`}>
                  {new Date(primaryPeriod.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                  {' – '}
                  {new Date(primaryPeriod.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </>
            ) : (
              <div className={`text-xs ${mutedText}`}>
                Belum ada periode PKL aktif saat ini.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* 2.5 Peta Sebaran Industri Jurusan Pokja */}
      <section className={`rounded-2xl border p-5 ${cardSurface}`}>
        <IndustryDistributionMap
          title={`Peta Sebaran Industri (${userDepartment})`}
          subtitle={`Lokasi mitra DUDI penempatan siswa untuk cakupan ${userDepartment}`}
          regions={industryRegions}
          mapPoints={mapPoints}
          unitLabel="mitra"
          emptyMessage="Belum ada penempatan industri tercatat pada jurusan ini."
          isDark={isDark}
        />
      </section>

      {/* 2.8 Pusat Peringatan Dini & Rekam Jejak Mitra DUDI */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className={`lg:col-span-6 rounded-2xl border p-5 space-y-3 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Pusat Peringatan Dini</h2>
              <p className={`text-xs ${mutedText}`}>Hal mendesak yang perlu tindak lanjut Tim Pokja</p>
            </div>
            <Link
              href="/dashboard/pokja/verifikasi"
              className="text-xs font-medium text-emerald-500 hover:text-emerald-400"
            >
              Buka Verifikasi →
            </Link>
          </div>

          <div className="space-y-2 text-xs">
            <div className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${subSurface}`}>
              <span>Pengajuan tertunda &gt; 3 hari</span>
              <span className={`px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                actionCenter.stalePendingCount > 0 ? 'bg-amber-500/15 text-amber-500' : 'bg-emerald-500/10 text-emerald-500'
              }`}>
                {actionCenter.stalePendingCount} antrean
              </span>
            </div>

            <div className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${subSurface}`}>
              <span>Siswa aktif belum memiliki penempatan</span>
              <Link
                href="/dashboard/pokja/rekap-kelas"
                className="px-2 py-0.5 rounded-full font-semibold tabular-nums bg-rose-500/15 text-rose-500 hover:underline"
              >
                {actionCenter.unplacedStudents} siswa
              </Link>
            </div>

            <div className={`p-3 rounded-xl border space-y-1.5 ${subSurface}`}>
              <div className="flex items-center justify-between">
                <span>DUDI kuota &ge; 80% terisi</span>
                <span className={`font-semibold tabular-nums ${mutedText}`}>
                  {actionCenter.nearFullIndustries.length} mitra
                </span>
              </div>
              {actionCenter.nearFullIndustries.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {actionCenter.nearFullIndustries.map((ind: any) => (
                    <Link
                      key={ind.id}
                      href={`/dashboard/pokja/industries/${ind.id}`}
                      className={`px-2 py-0.5 rounded-md border text-[11px] hover:border-emerald-500/40 ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      {ind.name} ({ind.placed}/{ind.totalQuota})
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className={`lg:col-span-6 rounded-2xl border p-5 space-y-3 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Rekam Jejak Mitra DUDI</h2>
              <p className={`text-xs ${mutedText}`}>Penempatan aktif &amp; rata-rata nilai industri</p>
            </div>
            <Link
              href="/dashboard/pokja/industries"
              className="text-xs font-medium text-emerald-500 hover:text-emerald-400"
            >
              Semua DUDI →
            </Link>
          </div>

          <div className="space-y-2 text-xs">
            {dudiHistorySummary.length === 0 ? (
              <div className={`py-8 text-center ${mutedText}`}>
                Belum ada rekam jejak penempatan mitra DUDI.
              </div>
            ) : (
              dudiHistorySummary.map(ind => (
                <Link
                  key={ind.id}
                  href={`/dashboard/pokja/industries/${ind.id}`}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${subSurface} ${
                    isDark ? 'hover:border-slate-700' : 'hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{ind.name}</div>
                    <div className={`${mutedText} truncate`}>{ind.regency}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-500 font-medium">
                      {ind.placed}{ind.totalQuota > 0 ? `/${ind.totalQuota}` : ''} siswa
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 font-semibold">
                      {ind.avgScore !== null ? `Nilai ${ind.avgScore}` : 'Belum ada nilai'}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>

      {/* 3. Bento Grid Row 2: Tabel Aktivitas (8) + Akses Cepat Operasional (4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

        {/* Bento Card D: Aktivitas Pengajuan Terbaru */}
        <section className={`lg:col-span-8 rounded-2xl border overflow-hidden flex flex-col ${cardSurface}`}>
          <div className={`p-4 border-b flex flex-wrap items-center justify-between gap-2 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
            <div>
              <h2 className="text-sm font-semibold">Aktivitas Pengajuan Terbaru</h2>
              <p className={`text-xs ${mutedText}`}>Pantau dan tindak lanjuti pengajuan siswa</p>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {([
                { key: 'ALL', label: 'Semua' },
                { key: 'PENDING', label: 'Menunggu' },
                { key: 'APPROVED', label: 'Disetujui' }
              ] as { key: StatusFilter; label: string }[]).map(tab => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer transition-colors ${
                      active
                        ? 'font-semibold bg-emerald-600 text-white'
                        : `font-medium ${mutedText} ${isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className={`border-b ${isDark ? 'border-slate-800 bg-slate-950/40 text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                  <th className="py-2.5 px-4 font-medium">Siswa &amp; Kelas</th>
                  <th className="py-2.5 px-4 font-medium">Industri Tujuan</th>
                  <th className="py-2.5 px-4 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                {filteredApplications.length === 0 ? (
                  <tr>
                    <td colSpan={3} className={`py-10 px-4 text-center text-xs ${mutedText}`}>
                      Tidak ada pengajuan yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredApplications.map(app => {
                    const cat = categorizeStatus(app.status);
                    const badgeCls =
                      cat === 'PENDING'
                        ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                        : cat === 'APPROVED'
                          ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                          : 'bg-rose-500/10 text-rose-500 border-rose-500/20';

                    return (
                      <tr
                        key={app.id}
                        className={`transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold">{app.student?.name || '-'}</div>
                          <div className={mutedText}>{app.student?.className || '-'}</div>
                        </td>
                        <td className="py-3 px-4">{app.industry?.name || 'Industri tidak diketahui'}</td>
                        <td className="py-3 px-4 text-right">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${badgeCls}`}>
                            {formatStatusLabel(app.status)}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bento Card E: Akses Cepat Operasional */}
        <aside className={`lg:col-span-4 rounded-2xl border p-5 space-y-4 flex flex-col ${cardSurface}`}>
          <div>
            <h2 className="text-sm font-semibold">Akses Cepat Operasional</h2>
            <p className={`text-xs ${mutedText}`}>Pintasan menu harian Tim Pokja</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 text-xs">
            <Link
              href="/dashboard/pokja/kelompok"
              className={`p-3 rounded-xl border flex items-center justify-between text-left transition-colors ${
                isDark
                  ? 'border-slate-800 hover:border-emerald-500/40 hover:bg-slate-800/50'
                  : 'border-slate-200 hover:border-emerald-500/50 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Users className="w-4 h-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold truncate">Kelompok &amp; Penempatan</div>
                  <div className={`${mutedText} truncate`}>Atur pembimbing &amp; plotting manual</div>
                </div>
              </div>
              <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${mutedText}`} />
            </Link>

            <Link
              href="/dashboard/pokja/pembimbing"
              className={`p-3 rounded-xl border flex items-center justify-between text-left transition-colors ${
                isDark
                  ? 'border-slate-800 hover:border-emerald-500/40 hover:bg-slate-800/50'
                  : 'border-slate-200 hover:border-emerald-500/50 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <UserCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold truncate">Guru Pembimbing</div>
                  <div className={`${mutedText} truncate`}>Profil, progres siswa, jam &amp; log</div>
                </div>
              </div>
              <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${mutedText}`} />
            </Link>

            <Link
              href="/dashboard/pokja/monitoring"
              className={`p-3 rounded-xl border flex items-center justify-between text-left transition-colors ${
                isDark
                  ? 'border-slate-800 hover:border-emerald-500/40 hover:bg-slate-800/50'
                  : 'border-slate-200 hover:border-emerald-500/50 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <CalendarRange className="w-4 h-4 text-blue-500 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold truncate">Jadwal Monitoring &amp; SPPD</div>
                  <div className={`${mutedText} truncate`}>Surat tugas, SPPD &amp; laporan</div>
                </div>
              </div>
              <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${mutedText}`} />
            </Link>

            <Link
              href="/dashboard/pokja/hours"
              className={`p-3 rounded-xl border flex items-center justify-between text-left transition-colors ${
                isDark
                  ? 'border-slate-800 hover:border-emerald-500/40 hover:bg-slate-800/50'
                  : 'border-slate-200 hover:border-emerald-500/50 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold truncate">Manajemen Jam &amp; Periode</div>
                  <div className={`${mutedText} truncate`}>Gelombang PKL &amp; jam guru</div>
                </div>
              </div>
              <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${mutedText}`} />
            </Link>

            <Link
              href="/dashboard/pokja/nilai"
              className={`p-3 rounded-xl border flex items-center justify-between text-left transition-colors ${
                isDark
                  ? 'border-slate-800 hover:border-emerald-500/40 hover:bg-slate-800/50'
                  : 'border-slate-200 hover:border-emerald-500/50 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <ClipboardCheck className="w-4 h-4 text-indigo-500 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold truncate">Rekapitulasi &amp; Nilai</div>
                  <div className={`${mutedText} truncate`}>Status kelas, nilai &amp; ekspor</div>
                </div>
              </div>
              <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${mutedText}`} />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
