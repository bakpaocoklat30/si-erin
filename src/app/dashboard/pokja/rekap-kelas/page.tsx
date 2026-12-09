'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import PokjaSubNav from '@/components/pokja-subnav';
import { useTheme } from '@/app/theme-provider';
import {
  Loader2,
  Search,
  AlertCircle,
  BarChart3,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  Eye,
  RotateCcw
} from 'lucide-react';
import { classifyPklStatus } from '@/lib/pkl-status';

type StatusCategory =
  | 'BELUM_MENDAFTAR'
  | 'MENGAJUKAN'
  | 'MENUNGGU_BALASAN'
  | 'DITERIMA'
  | 'SUDAH_DITARIK'
  | 'SELESAI_PKL'
  | 'DITOLAK';

const STATUS_META: {
  key: StatusCategory;
  label: string;
  barColor: string;
  dotColor: string;
  badgeLight: string;
  badgeDark: string;
}[] = [
  {
    key: 'SELESAI_PKL',
    label: 'Selesai PKL',
    barColor: 'bg-indigo-500',
    dotColor: 'bg-indigo-500',
    badgeLight: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    badgeDark: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
  },
  {
    key: 'SUDAH_DITARIK',
    label: 'Sudah Ditarik',
    barColor: 'bg-sky-500',
    dotColor: 'bg-sky-500',
    badgeLight: 'bg-sky-50 text-sky-700 border-sky-200',
    badgeDark: 'bg-sky-500/10 text-sky-400 border-sky-500/20'
  },
  {
    key: 'DITERIMA',
    label: 'Diterima Industri',
    barColor: 'bg-emerald-500',
    dotColor: 'bg-emerald-500',
    badgeLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    badgeDark: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
  },
  {
    key: 'MENUNGGU_BALASAN',
    label: 'Menunggu Balasan',
    barColor: 'bg-amber-500',
    dotColor: 'bg-amber-500',
    badgeLight: 'bg-amber-50 text-amber-700 border-amber-200',
    badgeDark: 'bg-amber-500/10 text-amber-400 border-amber-500/20'
  },
  {
    key: 'MENGAJUKAN',
    label: 'Mengajukan',
    barColor: 'bg-blue-500',
    dotColor: 'bg-blue-500',
    badgeLight: 'bg-blue-50 text-blue-700 border-blue-200',
    badgeDark: 'bg-blue-500/10 text-blue-400 border-blue-500/20'
  },
  {
    key: 'DITOLAK',
    label: 'Ditolak',
    barColor: 'bg-rose-500',
    dotColor: 'bg-rose-500',
    badgeLight: 'bg-rose-50 text-rose-700 border-rose-200',
    badgeDark: 'bg-rose-500/10 text-rose-400 border-rose-500/20'
  },
  {
    key: 'BELUM_MENDAFTAR',
    label: 'Belum Mendaftar',
    barColor: 'bg-slate-400 dark:bg-slate-600',
    dotColor: 'bg-slate-400',
    badgeLight: 'bg-slate-100 text-slate-600 border-slate-200',
    badgeDark: 'bg-slate-800 text-slate-400 border-slate-700'
  }
];

export default function PokjaRekapKelasPage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [students, setStudents] = useState<any[]>([]);
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [classRooms, setClassRooms] = useState<any[]>([]);

  const [selectedAcademicYear, setSelectedAcademicYear] = useState('ALL');
  const [selectedClassRoom, setSelectedClassRoom] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc' | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [exporting, setExporting] = useState<'csv' | 'excel' | null>(null);
  const [exportSuccessMsg, setExportSuccessMsg] = useState('');

  const handleSort = (field: string) => {
    if (sortField !== field) {
      setSortField(field);
      setSortDirection('asc');
    } else if (sortDirection === 'asc') {
      setSortDirection('desc');
    } else {
      setSortField(null);
      setSortDirection(null);
    }
  };

  useEffect(() => {
    fetchData(selectedAcademicYear, selectedClassRoom);
  }, [selectedAcademicYear, selectedClassRoom]);

  const fetchData = async (academicYearId: string, classId: string) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const params = new URLSearchParams();
      if (academicYearId && academicYearId !== 'ALL') params.set('academicYearId', academicYearId);
      if (classId && classId !== 'ALL') params.set('classId', classId);

      const res = await fetch(`/api/pokja/rekap-kelas?${params.toString()}`);
      const json = await res.json();

      if (res.ok && json.success) {
        setStudents(json.data || []);
        if (json.filters) {
          if (academicYears.length === 0) setAcademicYears(json.filters.academicYears || []);
          setClassRooms(json.filters.classRooms || []);
        }
      } else {
        setErrorMsg(json.error || 'Gagal memuat rekap kelas');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan koneksi');
    } finally {
      setLoading(false);
    }
  };

  const getEffectiveStatusCategory = (placement?: any): StatusCategory => {
    if (
      placement &&
      placement.nilaiUjian !== null &&
      placement.nilaiUjian !== undefined &&
      Boolean(placement.tpUpdatedAt)
    ) {
      return 'SELESAI_PKL';
    }
    return classifyPklStatus(placement?.status) as StatusCategory;
  };

  const formatStatus = (placement?: any) => {
    const cat = getEffectiveStatusCategory(placement);
    if (cat === 'BELUM_MENDAFTAR') return 'Belum Mendaftar PKL';
    if (cat === 'MENGAJUKAN') return 'Mengajukan PKL';
    if (cat === 'MENUNGGU_BALASAN') return 'Menunggu Balasan PKL';
    if (cat === 'DITERIMA') return 'Diterima Industri';
    if (cat === 'SUDAH_DITARIK') return 'Sudah Ditarik';
    if (cat === 'SELESAI_PKL') return 'Selesai PKL';
    if (cat === 'DITOLAK') return 'Ditolak';
    return String(placement?.status || '').replace(/_/g, ' ');
  };

  const getStatusBadgeClass = (placement?: any) => {
    const cat = getEffectiveStatusCategory(placement);
    const meta = STATUS_META.find(m => m.key === cat);
    if (!meta) return isDark ? 'bg-slate-800 text-slate-300 border-slate-700' : 'bg-slate-100 text-slate-700 border-slate-200';
    return isDark ? meta.badgeDark : meta.badgeLight;
  };

  const filteredClassRooms = useMemo(() => {
    if (selectedAcademicYear === 'ALL') return classRooms;
    return classRooms.filter(
      c => c.academicYearId === selectedAcademicYear || c.period?.academicYearId === selectedAcademicYear
    );
  }, [classRooms, selectedAcademicYear]);

  const filteredStudents = useMemo(() => {
    let result = students;

    if (selectedStatus !== 'ALL') {
      result = result.filter(s => getEffectiveStatusCategory(s.placement) === selectedStatus);
    }

    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      result = result.filter(s => {
        const nameMatch = s.name?.toLowerCase().includes(lowerSearch);
        const nisMatch = s.nis?.toLowerCase().includes(lowerSearch);
        const indMatch = s.placement?.industry?.name?.toLowerCase().includes(lowerSearch);
        const teacherMatch = s.teacher?.name?.toLowerCase().includes(lowerSearch);
        return Boolean(nameMatch || nisMatch || indMatch || teacherMatch);
      });
    }

    if (sortField && sortDirection) {
      result = [...result].sort((a, b) => {
        let valA = '';
        let valB = '';

        if (sortField === 'nis') {
          valA = a.nis || '';
          valB = b.nis || '';
        } else if (sortField === 'name') {
          valA = a.name || '';
          valB = b.name || '';
        } else if (sortField === 'className') {
          valA = a.className || '';
          valB = b.className || '';
        } else if (sortField === 'status') {
          valA = formatStatus(a.placement) || '';
          valB = formatStatus(b.placement) || '';
        } else if (sortField === 'industry') {
          valA = a.placement?.industry?.name || '';
          valB = b.placement?.industry?.name || '';
        } else if (sortField === 'teacher') {
          valA = a.teacher?.name || '';
          valB = b.teacher?.name || '';
        }

        const comp = valA.localeCompare(valB, 'id', { sensitivity: 'base', numeric: true });
        return sortDirection === 'asc' ? comp : -comp;
      });
    }

    return result;
  }, [students, selectedStatus, searchTerm, sortField, sortDirection]);

  const stats = useMemo(() => {
    const counts: Record<StatusCategory, number> = {
      BELUM_MENDAFTAR: 0,
      MENGAJUKAN: 0,
      MENUNGGU_BALASAN: 0,
      DITERIMA: 0,
      SUDAH_DITARIK: 0,
      SELESAI_PKL: 0,
      DITOLAK: 0
    };

    students.forEach(s => {
      const cat = getEffectiveStatusCategory(s.placement);
      if (cat in counts) counts[cat] += 1;
    });

    const total = students.length;
    const divisor = total || 1;
    const pct = (val: number) => (val / divisor) * 100;

    return {
      total,
      counts,
      pct
    };
  }, [students]);

  const getExportFilename = (extension: 'csv' | 'xls') => {
    const timestamp = new Date().toISOString().slice(0, 10);
    const parts = ['Rekap_Siswa_PKL'];

    if (selectedAcademicYear !== 'ALL') {
      const ay = academicYears.find(a => a.id === selectedAcademicYear);
      if (ay) parts.push(ay.year.replace(/[^a-zA-Z0-9]/g, '_'));
    }

    if (selectedClassRoom !== 'ALL') {
      parts.push(selectedClassRoom.replace(/[^a-zA-Z0-9]/g, '_'));
    }

    if (selectedStatus !== 'ALL') {
      parts.push(selectedStatus.toLowerCase());
    }

    parts.push(timestamp);
    return `${parts.join('_')}.${extension}`;
  };

  const handleExportCSV = () => {
    if (filteredStudents.length === 0) {
      alert('Tidak ada data siswa untuk diekspor.');
      return;
    }

    setExporting('csv');
    try {
      const headers = [
        'No',
        'NIS',
        'NISN',
        'Nama Siswa',
        'Kelas',
        'Jurusan',
        'No. Telepon',
        'Status Penempatan PKL',
        'Industri / Instansi Penempatan',
        'Guru Pembimbing'
      ];

      const rows = filteredStudents.map((s, idx) => [
        String(idx + 1),
        s.nis || '-',
        s.nisn || '-',
        s.name || '-',
        s.className || '-',
        s.department || '-',
        s.phone || '-',
        formatStatus(s.placement),
        s.placement?.industry?.name || 'Belum ada instansi',
        s.teacher?.name || 'Belum ada pembimbing'
      ]);

      const csvContent = [
        headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
        ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      ].join('\r\n');

      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', getExportFilename('csv'));
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportSuccessMsg(`Berhasil mengekspor ${filteredStudents.length} data siswa ke format CSV.`);
      setTimeout(() => setExportSuccessMsg(''), 4000);
    } catch {
      alert('Terjadi kesalahan saat mengekspor data CSV.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportExcel = () => {
    if (filteredStudents.length === 0) {
      alert('Tidak ada data siswa untuk diekspor.');
      return;
    }

    setExporting('excel');
    try {
      const academicYearLabel = selectedAcademicYear !== 'ALL'
        ? academicYears.find(a => a.id === selectedAcademicYear)?.year || selectedAcademicYear
        : 'Semua Tahun Pelajaran';
      const classLabel = selectedClassRoom !== 'ALL' ? selectedClassRoom : 'Semua Kelas';
      const statusLabel = selectedStatus !== 'ALL' ? formatStatus(selectedStatus) : 'Semua Status';
      const exportDate = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      let excelHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8"/>
          <style>
            .header-title { font-size: 16pt; font-weight: bold; color: #1E1B4B; text-align: center; }
            th { background-color: #059669; color: #FFFFFF; font-weight: bold; border: 1px solid #94A3B8; padding: 10px; font-size: 11pt; text-align: center; }
            td { border: 1px solid #CBD5E1; padding: 8px; font-size: 10pt; vertical-align: middle; }
            .center { text-align: center; }
            .text-num { mso-number-format:"\\@"; text-align: center; }
            .status-diterima { background-color: #D1FAE5; color: #065F46; font-weight: bold; text-align: center; }
            .status-menunggu { background-color: #FEF3C7; color: #92400E; font-weight: bold; text-align: center; }
            .status-mengajukan { background-color: #DBEAFE; color: #1E40AF; font-weight: bold; text-align: center; }
            .status-belum { background-color: #F1F5F9; color: #475569; font-weight: bold; text-align: center; }
          </style>
        </head>
        <body>
          <table style="width: 100%; margin-bottom: 20px;">
            <tr><td colspan="10" class="header-title">REKAPITULASI PROGRES PENEMPATAN SISWA PKL</td></tr>
            <tr><td colspan="10" style="text-align: center; font-size: 10pt; color: #64748B;">Sistem Informasi Prakerin (SI-ERIN)</td></tr>
            <tr><td colspan="10"></td></tr>
            <tr>
              <td colspan="2"><strong>Tahun Pelajaran:</strong></td><td colspan="3">${academicYearLabel}</td>
              <td colspan="2"><strong>Waktu Ekspor:</strong></td><td colspan="3">${exportDate}</td>
            </tr>
            <tr>
              <td colspan="2"><strong>Filter Kelas:</strong></td><td colspan="3">${classLabel}</td>
              <td colspan="2"><strong>Filter Status:</strong></td><td colspan="3">${statusLabel}</td>
            </tr>
            <tr>
              <td colspan="2"><strong>Total Siswa Terfilter:</strong></td>
              <td colspan="8"><strong>${filteredStudents.length} Siswa</strong> (Diterima: ${stats.counts.DITERIMA}, Menunggu: ${stats.counts.MENUNGGU_BALASAN}, Mengajukan: ${stats.counts.MENGAJUKAN}, Belum Mendaftar: ${stats.counts.BELUM_MENDAFTAR})</td>
            </tr>
          </table>
          <table border="1" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr>
                <th style="width: 40px;">No</th>
                <th style="width: 100px;">NIS</th>
                <th style="width: 110px;">NISN</th>
                <th style="width: 220px;">Nama Siswa</th>
                <th style="width: 100px;">Kelas</th>
                <th style="width: 180px;">Jurusan</th>
                <th style="width: 120px;">No. Telepon</th>
                <th style="width: 160px;">Status Penempatan PKL</th>
                <th style="width: 240px;">Industri / Instansi Penempatan</th>
                <th style="width: 200px;">Guru Pembimbing</th>
              </tr>
            </thead>
            <tbody>
      `;

      filteredStudents.forEach((s, idx) => {
        const cat = getEffectiveStatusCategory(s.placement);
        let statusClass = 'status-belum';
        if (cat === 'DITERIMA' || cat === 'SUDAH_DITARIK' || cat === 'SELESAI_PKL') statusClass = 'status-diterima';
        else if (cat === 'MENUNGGU_BALASAN') statusClass = 'status-menunggu';
        else if (cat === 'MENGAJUKAN') statusClass = 'status-mengajukan';

        const rowBg = idx % 2 === 1 ? 'style="background-color: #F8FAFC;"' : '';
        excelHtml += `
          <tr ${rowBg}>
            <td class="center">${idx + 1}</td>
            <td class="text-num">${s.nis || '-'}</td>
            <td class="text-num">${s.nisn || '-'}</td>
            <td><strong>${s.name || '-'}</strong></td>
            <td class="center">${s.className || '-'}</td>
            <td>${s.department || '-'}</td>
            <td class="text-num">${s.phone || '-'}</td>
            <td class="${statusClass}">${formatStatus(s.placement)}</td>
            <td>${s.placement?.industry?.name ? `<strong>${s.placement.industry.name}</strong>` : '<em>Belum ada instansi</em>'}</td>
            <td>${s.teacher?.name || '<em>Belum ada pembimbing</em>'}</td>
          </tr>
        `;
      });

      excelHtml += `</tbody></table></body></html>`;

      const blob = new Blob(['\uFEFF' + excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', getExportFilename('xls'));
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportSuccessMsg(`Berhasil mengekspor ${filteredStudents.length} data siswa ke format Excel.`);
      setTimeout(() => setExportSuccessMsg(''), 4000);
    } catch {
      alert('Terjadi kesalahan saat mengekspor data Excel.');
    } finally {
      setExporting(null);
    }
  };

  const hasActiveFilter =
    selectedAcademicYear !== 'ALL' ||
    selectedClassRoom !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    searchTerm.trim() !== '';

  const resetFilters = () => {
    setSelectedAcademicYear('ALL');
    setSelectedClassRoom('ALL');
    setSelectedStatus('ALL');
    setSearchTerm('');
  };

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const inputSurface = isDark
    ? 'bg-slate-950 border-slate-800 text-slate-100'
    : 'bg-slate-50 border-slate-200 text-slate-900';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const borderColor = isDark ? 'border-slate-800' : 'border-slate-200';

  const renderSortIcon = (field: string) => {
    if (sortField === field && sortDirection === 'asc') {
      return <ArrowUp className="w-3.5 h-3.5 text-emerald-500" />;
    }
    if (sortField === field && sortDirection === 'desc') {
      return <ArrowDown className="w-3.5 h-3.5 text-emerald-500" />;
    }
    return <ArrowUpDown className={`w-3.5 h-3.5 ${mutedText}`} />;
  };

  return (
    <div className={`min-h-screen p-4 sm:p-6 lg:p-8 pb-24 transition-colors duration-200 ${
      isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      <div className="max-w-7xl mx-auto space-y-5">
        <PokjaSubNav group="rekap" />

        {/* Header Command Bar */}
        <header className={`rounded-2xl border p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 ${cardSurface}`}>
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs">
              <span className={`px-2.5 py-0.5 rounded-full font-medium border ${
                isDark
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}>
                Rekapitulasi Kelas
              </span>
              <span className={`${mutedText} tabular-nums`}>
                {filteredStudents.length} dari {stats.total} siswa ditampilkan
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2.5">
              <BarChart3 className="w-5 h-5 text-emerald-500 shrink-0" />
              <span>Rekapitulasi Siswa Per Kelas</span>
            </h1>
            <p className={`text-xs ${mutedText}`}>
              Pantau progres penempatan PKL siswa berdasarkan tahun pelajaran, kelas, dan status terbaru.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredStudents.length === 0 || exporting !== null}
              className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              {exporting === 'excel' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
              <span>{exporting === 'excel' ? 'Mengekspor...' : 'Ekspor Excel'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filteredStudents.length === 0 || exporting !== null}
              className={`flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50 ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {exporting === 'csv' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{exporting === 'csv' ? 'Mengekspor...' : 'Ekspor CSV'}</span>
            </button>
          </div>
        </header>

        {exportSuccessMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 flex items-center gap-2 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{exportSuccessMsg}</span>
          </div>
        )}

        {/* Filter Bar */}
        <section className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Filter Data Rekapitulasi</span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500 hover:text-emerald-400 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filter</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className={`block text-xs font-medium mb-1 ${mutedText}`}>Tahun Pelajaran</label>
              <select
                value={selectedAcademicYear}
                onChange={e => {
                  setSelectedAcademicYear(e.target.value);
                  setSelectedClassRoom('ALL');
                }}
                className={`w-full px-3 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${inputSurface}`}
              >
                <option value="ALL">Semua Tahun Pelajaran</option>
                {academicYears.map(ay => (
                  <option key={ay.id} value={ay.id}>{ay.year}</option>
                ))}
              </select>
            </div>

            <div>
              <label className={`block text-xs font-medium mb-1 ${mutedText}`}>Kelas</label>
              <select
                value={selectedClassRoom}
                onChange={e => setSelectedClassRoom(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${inputSurface}`}
              >
                <option value="ALL">Semua Kelas</option>
                {filteredClassRooms.map(c => {
                  const yr = c.academicYear?.year || c.period?.academicYear?.year;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.name}{yr ? ` (${yr})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className={`block text-xs font-medium mb-1 ${mutedText}`}>Status PKL</label>
              <select
                value={selectedStatus}
                onChange={e => setSelectedStatus(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${inputSurface}`}
              >
                <option value="ALL">Semua Status</option>
                {STATUS_META.map(m => (
                  <option key={m.key} value={m.key}>{m.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className={`block text-xs font-medium mb-1 ${mutedText}`}>Cari Siswa / NIS / DUDI</label>
              <div className="relative">
                <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`} />
                <input
                  type="text"
                  placeholder="Nama, NIS, industri..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className={`w-full pl-8 pr-3 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${inputSurface}`}
                />
              </div>
            </div>
          </div>
        </section>

        {errorMsg && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 flex items-center gap-2 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loading ? (
          <div className={`rounded-2xl border p-14 flex flex-col items-center justify-center gap-3 ${cardSurface}`}>
            <Loader2 className="w-7 h-7 text-emerald-500 animate-spin" />
            <p className={`text-xs font-medium ${mutedText}`}>Memuat rekapitulasi kelas...</p>
          </div>
        ) : (
          <>
            {/* Bento Progress & Interactive Status Filter Cards */}
            <section className={`rounded-2xl border p-5 space-y-4 ${cardSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">Distribusi Status Penempatan ({stats.total} Siswa)</h2>
                  <p className={`text-xs ${mutedText}`}>Klik kartu status di bawah untuk menyaring tabel secara langsung</p>
                </div>
                {selectedStatus !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setSelectedStatus('ALL')}
                    className="text-xs font-medium text-emerald-500 hover:text-emerald-400 cursor-pointer"
                  >
                    Tampilkan Semua Status
                  </button>
                )}
              </div>

              <div className={`w-full h-3 rounded-full overflow-hidden flex border ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}>
                {STATUS_META.map(m => {
                  const width = stats.pct(stats.counts[m.key]);
                  if (width <= 0) return null;
                  return (
                    <div
                      key={m.key}
                      style={{ width: `${width}%` }}
                      className={`h-full ${m.barColor} transition-all duration-300`}
                      title={`${m.label}: ${stats.counts[m.key]} siswa (${width.toFixed(1)}%)`}
                    />
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                {STATUS_META.map(m => {
                  const count = stats.counts[m.key];
                  const pctVal = stats.pct(count).toFixed(1);
                  const isActive = selectedStatus === m.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setSelectedStatus(isActive ? 'ALL' : m.key)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'border-emerald-500 ring-1 ring-emerald-500/40 bg-emerald-500/5'
                          : isDark
                            ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${m.dotColor}`} />
                        <span className={`truncate font-medium ${mutedText}`}>{m.label}</span>
                      </div>
                      <div className="flex items-baseline gap-1.5 mt-1.5">
                        <span className="text-lg font-semibold tabular-nums">{count}</span>
                        <span className={`text-xs tabular-nums ${mutedText}`}>({pctVal}%)</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Operational Table */}
            <section className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className={`border-b ${borderColor} ${
                      isDark ? 'bg-slate-950/50 text-slate-400' : 'bg-slate-50 text-slate-500'
                    }`}>
                      <th className="px-4 py-3 font-medium w-12 text-center">No</th>
                      <th
                        onClick={() => handleSort('name')}
                        className="px-4 py-3 font-medium cursor-pointer select-none hover:text-emerald-500 transition-colors"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Siswa &amp; Kelas</span>
                          {renderSortIcon('name')}
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('status')}
                        className="px-4 py-3 font-medium cursor-pointer select-none hover:text-emerald-500 transition-colors"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Status</span>
                          {renderSortIcon('status')}
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('industry')}
                        className="px-4 py-3 font-medium cursor-pointer select-none hover:text-emerald-500 transition-colors"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Industri Penempatan</span>
                          {renderSortIcon('industry')}
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('teacher')}
                        className="px-4 py-3 font-medium cursor-pointer select-none hover:text-emerald-500 transition-colors"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Pembimbing</span>
                          {renderSortIcon('teacher')}
                        </div>
                      </th>
                      <th className="px-4 py-3 font-medium text-right w-24">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                    {filteredStudents.length > 0 ? (
                      filteredStudents.map((student, idx) => (
                        <tr
                          key={student.id}
                          className={`transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}
                        >
                          <td className={`px-4 py-3 text-center tabular-nums ${mutedText}`}>{idx + 1}</td>
                          <td className="px-4 py-3">
                            <Link
                              href={`/dashboard/pokja/rekap-kelas/${student.id}`}
                              className="font-semibold hover:text-emerald-500 hover:underline block leading-snug"
                            >
                              {student.name}
                            </Link>
                            <div className={`flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] ${mutedText}`}>
                              <span className="font-mono tabular-nums">{student.nis}</span>
                              <span>·</span>
                              <span>{student.className}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${getStatusBadgeClass(student.placement)}`}>
                              {formatStatus(student.placement)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {student.placement?.industry?.name ? (
                              student.placement?.industry?.id ? (
                                <Link
                                  href={`/dashboard/pokja/industries/${student.placement.industry.id}`}
                                  className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline leading-snug block"
                                >
                                  {student.placement.industry.name}
                                </Link>
                              ) : (
                                <span className="font-medium leading-snug block">{student.placement.industry.name}</span>
                              )
                            ) : (
                              <span className={`${mutedText} italic`}>Belum ada instansi</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {student.teacher?.name ? (
                              student.teacher?.id ? (
                                <Link
                                  href={`/dashboard/pokja/pembimbing/${student.teacher.id}`}
                                  className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline leading-snug block"
                                  title={`Lihat profil & log ${student.teacher.name}`}
                                >
                                  {student.teacher.name}
                                </Link>
                              ) : (
                                <span className="font-medium leading-snug block">{student.teacher.name}</span>
                              )
                            ) : (
                              <span className={`${mutedText} italic`}>Belum ada pembimbing</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              href={`/dashboard/pokja/rekap-kelas/${student.id}`}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                                isDark
                                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                  : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Detail</span>
                            </Link>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className={`px-4 py-12 text-center text-xs ${mutedText}`}>
                          Tidak ada data siswa yang sesuai filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
