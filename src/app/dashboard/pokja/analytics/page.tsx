// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Relayout halaman Analitik Pokja ke desain Bento Modern yang bersih, kontras tinggi, dengan filter jurusan aktif, tooltip tema dinamis, dan panel audit bertab.
// ✨ Fitur Baru: Interactive Audit Tabs & Theme-Aware Recharts Visualization.
// ----------------------------------------------------------------------

'use client';

import { useState, useEffect, useMemo } from 'react';
import PokjaSubNav from '@/components/pokja-subnav';
import {
  BarChart as ReBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart as RePieChart,
  Pie,
  Cell
} from 'recharts';
import {
  BarChart3,
  RefreshCw,
  FileSpreadsheet,
  Users,
  CheckCircle2,
  Clock,
  Building2,
  TrendingUp,
  PieChart,
  Loader2,
  ShieldAlert,
  ArrowLeft,
  Check
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';
import Link from 'next/link';

type AuditTab = 'noCv' | 'noIndustry' | 'incompleteIndustry';

const PIE_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#06b6d4', '#6366f1', '#ec4899'];

export default function PokjaAnalyticsPage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<any>(null);
  const [filterDepartment, setFilterDepartment] = useState('ALL');
  const [exporting, setExporting] = useState(false);
  const [activeAuditTab, setActiveAuditTab] = useState<AuditTab>('noCv');

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/pokja/analytics?t=' + Date.now());
      const json = await res.json();
      if (json.success) {
        setAnalytics(json.analytics);
      }
    } catch (err) {
      console.error('Error fetching analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handleExportCSV = () => {
    if (!analytics?.exportData) return;

    setExporting(true);
    try {
      let filtered = analytics.exportData;
      if (filterDepartment !== 'ALL') {
        filtered = filtered.filter((d: any) => d.department === filterDepartment);
      }

      const headers = [
        'NIS',
        'NISN',
        'Nama Siswa',
        'Kelas',
        'Jurusan',
        'No Telepon',
        'Status BPJS',
        'Status CV',
        'Industri PKL',
        'Status Pengajuan',
        'Pembimbing'
      ];
      const rows = filtered.map((s: any) => [
        `"${s.nis || '-'}"`,
        `"${s.nisn || '-'}"`,
        `"${s.name || '-'}"`,
        `"${s.className || '-'}"`,
        `"${s.department || '-'}"`,
        `"${s.phone || '-'}"`,
        `"${s.bpjsStatus || '-'}"`,
        `"${s.cvStatus || '-'}"`,
        `"${s.industryName || '-'}"`,
        `"${s.placementStatus || '-'}"`,
        `"${s.teacherName || '-'}"`
      ]);

      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((e: string[]) => e.join(','))].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `LAPORAN_REKAP_PKL_SIERIN_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      alert('Gagal mengekspor data CSV.');
    } finally {
      setExporting(false);
    }
  };

  const metrics = analytics?.metrics || {};
  const departmentStats = analytics?.departmentStats || [];
  const topIndustries = analytics?.topIndustries || [];

  const statusChartData = useMemo(
    () => [
      { name: 'Diterima', count: metrics.statusDiterima || 0, fill: '#10b981' },
      { name: 'Proses/Menunggu', count: (metrics.statusPengajuan || 0) + (metrics.statusProses || 0), fill: '#f59e0b' },
      { name: 'Ditolak', count: metrics.statusDitolak || 0, fill: '#ef4444' }
    ],
    [metrics]
  );

  const issuesNoCv: string[] = analytics?.issues?.studentsNoCv || [];
  const issuesNoIndustry: string[] = analytics?.issues?.studentsNoIndustry || [];
  const issuesIncompleteInd: string[] = analytics?.issues?.incompleteIndustries || [];

  const auditTabs: { key: AuditTab; label: string; items: string[]; emptyLabel: string }[] = [
    {
      key: 'noCv',
      label: 'Belum CV',
      items: issuesNoCv,
      emptyLabel: 'Semua siswa sudah mengunggah CV.'
    },
    {
      key: 'noIndustry',
      label: 'Belum DUDI',
      items: issuesNoIndustry,
      emptyLabel: 'Seluruh siswa sudah memiliki penempatan DUDI.'
    },
    {
      key: 'incompleteIndustry',
      label: 'Profil DUDI',
      items: issuesIncompleteInd,
      emptyLabel: 'Semua profil mitra DUDI sudah lengkap.'
    }
  ];

  const currentAudit = auditTabs.find(t => t.key === activeAuditTab) || auditTabs[0];

  const acceptanceRate = metrics.totalStudents > 0
    ? Math.round(((metrics.statusDiterima || 0) / metrics.totalStudents) * 100)
    : 0;

  if (loading) {
    return (
      <div className={`min-h-[80vh] flex flex-col justify-center items-center gap-3 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}>
        <Loader2 className="w-7 h-7 text-emerald-500 animate-spin" />
        <p className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          Memuat analitik Pokja...
        </p>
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
  const borderColor = isDark ? 'border-slate-800' : 'border-slate-200';

  const tooltipStyle = {
    borderRadius: '12px',
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
    color: isDark ? '#f8fafc' : '#0f172a',
    fontSize: '12px'
  };

  return (
    <div className={`min-h-screen p-4 sm:p-6 lg:p-8 pb-24 transition-colors duration-200 ${
      isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      <div className="max-w-7xl mx-auto space-y-5">
        <PokjaSubNav group="rekap" />

        {/* Header Command Bar */}
        <header className={`rounded-2xl border p-5 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 ${cardSurface}`}>
          <div className="space-y-1">
            <Link
              href="/dashboard/pokja"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-500 hover:text-emerald-400"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Dashboard Pokja</span>
            </Link>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2.5">
              <BarChart3 className="w-5 h-5 text-emerald-500 shrink-0" />
              <span>Analitik &amp; Pusat Ekspor PKL</span>
            </h1>
            <p className={`text-xs ${mutedText}`}>
              Ringkasan statistik penempatan siswa, keterisian kuota mitra DUDI, dan audit kelengkapan data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            {departmentStats.length > 0 && (
              <select
                value={filterDepartment}
                onChange={e => setFilterDepartment(e.target.value)}
                aria-label="Filter Jurusan Ekspor"
                className={`px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                <option value="ALL">Ekspor: Semua Jurusan</option>
                {departmentStats.map((d: any) => (
                  <option key={d.department} value={d.department}>
                    {d.department} ({d.total})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={fetchAnalytics}
              className={`px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Muat Ulang</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={exporting}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{exporting ? 'Mengekspor...' : 'Ekspor Rekap CSV'}</span>
            </button>
          </div>
        </header>

        {/* Row 1: 4 KPI Bento Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className={`p-5 rounded-2xl border space-y-2 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${mutedText}`}>Total Siswa Aktif</span>
              <Users className="w-4 h-4 text-blue-500" />
            </div>
            <p className="text-3xl font-semibold tabular-nums">{metrics.totalStudents || 0}</p>
            <p className={`text-xs ${mutedText}`}>Terdaftar dalam database PKL</p>
          </div>

          <div className={`p-5 rounded-2xl border space-y-2 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${mutedText}`}>Pengajuan Diterima</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-semibold text-emerald-500 tabular-nums">{metrics.statusDiterima || 0}</p>
              <span className={`text-xs font-medium tabular-nums ${mutedText}`}>({acceptanceRate}%)</span>
            </div>
            <p className={`text-xs ${mutedText}`}>Siswa resmi diterima di DUDI</p>
          </div>

          <div className={`p-5 rounded-2xl border space-y-2 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${mutedText}`}>Menunggu Verifikasi</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-3xl font-semibold text-amber-500 tabular-nums">
              {(metrics.statusPengajuan || 0) + (metrics.statusProses || 0)}
            </p>
            <p className={`text-xs ${mutedText}`}>Dalam antrean Pokja / DUDI</p>
          </div>

          <div className={`p-5 rounded-2xl border space-y-2 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${mutedText}`}>Keterisian Kuota DUDI</span>
              <Building2 className="w-4 h-4 text-indigo-500" />
            </div>
            <p className="text-3xl font-semibold tabular-nums">{metrics.quotaPercentage || 0}%</p>
            <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
              <div
                className="h-full bg-emerald-500 rounded-full"
                style={{ width: `${Math.min(100, metrics.quotaPercentage || 0)}%` }}
              />
            </div>
            <p className={`text-xs tabular-nums ${mutedText}`}>
              {metrics.totalQuotaUsed || 0} dari {metrics.totalQuotaAvailable || 0} kuota terisi
            </p>
          </div>
        </div>

        {/* Row 2: Main Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className={`lg:col-span-7 p-5 rounded-2xl border space-y-4 ${cardSurface}`}>
            <div className={`border-b pb-3 ${borderColor}`}>
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
                <span>Grafik Status Penempatan PKL</span>
              </h2>
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                Perbandingan jumlah siswa berdasarkan status penerimaan saat ini.
              </p>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ReBarChart data={statusChartData} margin={{ top: 12, right: 20, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? '#1e293b' : '#f1f5f9' }}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="count" name="Jumlah Siswa" radius={[6, 6, 0, 0]} barSize={48}>
                    {statusChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </ReBarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className={`lg:col-span-5 p-5 rounded-2xl border space-y-4 ${cardSurface}`}>
            <div className={`border-b pb-3 ${borderColor}`}>
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <PieChart className="w-4 h-4 text-blue-500" />
                <span>Sebaran Siswa Per Jurusan</span>
              </h2>
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                Proporsi siswa aktif per kompetensi keahlian.
              </p>
            </div>

            <div className="h-64 w-full flex justify-center items-center">
              {departmentStats.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>Data jurusan belum tersedia.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <RePieChart>
                    <Pie
                      data={departmentStats}
                      dataKey="total"
                      nameKey="department"
                      cx="50%"
                      cy="46%"
                      outerRadius={76}
                      innerRadius={46}
                      paddingAngle={4}
                      label={({ percent }) => `${(percent * 100).toFixed(0)}%`}
                      labelLine={false}
                    >
                      {departmentStats.map((_: any, index: number) => (
                        <Cell key={`dept-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '11px' }} />
                  </RePieChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>
        </div>

        {/* Row 3: Top Industries (7) + Tabbed Audit Kelengkapan Data (5) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className={`lg:col-span-7 p-5 rounded-2xl border space-y-4 ${cardSurface}`}>
            <div className={`border-b pb-3 ${borderColor}`}>
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-500" />
                <span>Top Industri Mitra (Keterisian Kuota)</span>
              </h2>
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                Mitra DUDI dengan jumlah penempatan siswa terbanyak.
              </p>
            </div>

            <div className="h-64 w-full">
              {topIndustries.length === 0 ? (
                <div className={`h-full flex items-center justify-center text-xs ${mutedText}`}>
                  Belum ada data industri terdaftar.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ReBarChart
                    data={topIndustries}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} horizontal vertical={false} />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={150}
                      tick={{ fontSize: 11, fill: isDark ? '#cbd5e1' : '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? '#1e293b' : '#f1f5f9' }}
                      contentStyle={tooltipStyle}
                    />
                    <Bar dataKey="filled" name="Kuota Terisi" radius={[0, 6, 6, 0]} fill="#10b981" barSize={18} />
                  </ReBarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          <section className={`lg:col-span-5 p-5 rounded-2xl border space-y-4 flex flex-col ${cardSurface}`}>
            <div className={`border-b pb-3 space-y-3 ${borderColor}`}>
              <div>
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  <span>Audit Kelengkapan Data</span>
                </h2>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Daftar siswa atau DUDI yang perlu tindak lanjut.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {auditTabs.map(tab => {
                  const active = activeAuditTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveAuditTab(tab.key)}
                      className={`px-2.5 py-1 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-600 text-white font-semibold'
                          : `${mutedText} border ${borderColor} ${isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] tabular-nums leading-none ${
                        active ? 'bg-white/20 text-white' : isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {tab.items.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-56 overflow-y-auto pr-1 space-y-2 flex-1">
              {currentAudit.items.length > 0 ? (
                currentAudit.items.map((name: string, idx: number) => (
                  <div
                    key={`${currentAudit.key}-${idx}`}
                    className={`text-xs font-medium py-2 px-3 rounded-xl border truncate ${subSurface}`}
                    title={name}
                  >
                    {name}
                  </div>
                ))
              ) : (
                <div className={`h-full flex flex-col items-center justify-center gap-2 text-center ${mutedText}`}>
                  <Check className="w-6 h-6 text-emerald-500" />
                  <p className="text-xs">{currentAudit.emptyLabel}</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
