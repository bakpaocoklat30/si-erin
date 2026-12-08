'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  UserCheck,
  Phone,
  Building2,
  GraduationCap,
  Calendar,
  CheckCircle2,
  Clock,
  Activity,
  Search,
  Loader2,
  AlertCircle,
  Award,
  Briefcase,
  Shield
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

export default function TeacherProfileDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const teacherId = String(params?.teacherId || '');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [data, setData] = useState<any>(null);

  const [selectedPeriodId, setSelectedPeriodId] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!teacherId) return;
    setLoading(true);
    setErrorMsg('');
    fetch(`/api/pokja/teachers/${encodeURIComponent(teacherId)}?t=${Date.now()}`)
      .then(res => res.json())
      .then(json => {
        if (json.success && json.data) {
          setData(json.data);
        } else {
          setErrorMsg(json.error || 'Gagal memuat profil guru pembimbing.');
        }
        setLoading(false);
      })
      .catch(() => {
        setErrorMsg('Koneksi ke server gagal.');
        setLoading(false);
      });
  }, [teacherId]);

  const teacher = data?.teacher || null;
  const periodBreakdown: any[] = data?.periodBreakdown || [];
  const students: any[] = data?.students || [];
  const auditLogs: any[] = data?.auditLogs || [];

  const activePeriodStats = useMemo(() => {
    if (selectedPeriodId !== 'ALL') {
      return periodBreakdown.find(p => p.periodId === selectedPeriodId) || null;
    }
    return periodBreakdown.find(p => p.isActive) || periodBreakdown[0] || null;
  }, [periodBreakdown, selectedPeriodId]);

  const periodTeacherHours = activePeriodStats ? Number(activePeriodStats.periodHours || 0) : 0;

  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return students.filter(s => {
      if (selectedPeriodId !== 'ALL' && s.periodId !== selectedPeriodId) return false;
      if (!q) return true;
      return (
        (s.name || '').toLowerCase().includes(q) ||
        (s.nis || '').toLowerCase().includes(q) ||
        (s.className || '').toLowerCase().includes(q) ||
        (s.industryName || '').toLowerCase().includes(q)
      );
    });
  }, [students, selectedPeriodId, searchQuery]);

  if (loading) {
    return (
      <div className={`min-h-[75vh] flex flex-col items-center justify-center gap-3 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}>
        <Loader2 className="w-7 h-7 text-emerald-500 animate-spin" />
        <p className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          Memuat profil guru pembimbing...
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

  if (errorMsg || !teacher) {
    return (
      <div className={`min-h-screen p-6 sm:p-8 ${isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
        <div className="max-w-4xl mx-auto space-y-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-500 hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>
          <div className="p-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg || 'Profil guru tidak ditemukan.'}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen p-4 sm:p-6 lg:p-8 pb-24 transition-colors duration-200 ${
      isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      <div className="max-w-7xl mx-auto space-y-5">

        {/* Back & Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-500 hover:text-emerald-400 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>

          <span className={`px-3 py-1 rounded-full text-xs font-medium border ${
            isDark ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
          }`}>
            Profil Guru Pembimbing · {teacher.role}
          </span>
        </div>

        {/* 1. Identitas Guru & Ringkasan */}
        <section className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${cardSurface}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0">
                <UserCheck className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{teacher.name}</h1>
                <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${mutedText}`}>
                  <span>NIP: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{teacher.nip || '-'}</strong></span>
                  <span>Username: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{teacher.username}</strong></span>
                  {teacher.department && (
                    <span className="inline-flex items-center gap-1">
                      <GraduationCap className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{teacher.department}</span>
                    </span>
                  )}
                  {teacher.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-blue-500" />
                      <span>{teacher.phone}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-xs shrink-0">
              <div className={`p-3 rounded-xl border text-center ${subSurface}`}>
                <div className={mutedText}>Total Bimbingan</div>
                <div className="text-lg font-semibold tabular-nums mt-0.5">{students.length}</div>
              </div>
              <div className={`p-3 rounded-xl border text-center ${subSurface}`}>
                <div className={mutedText}>Sudah Dinilai</div>
                <div className="text-lg font-semibold text-emerald-500 tabular-nums mt-0.5">
                  {students.filter(s => s.isGraded).length}
                </div>
              </div>
              <div className={`p-3 rounded-xl border text-center ${subSurface}`}>
                <div className={mutedText}>
                  Jam Guru{activePeriodStats ? ` (${activePeriodStats.periodName})` : ''}
                </div>
                <div className="text-lg font-semibold text-blue-500 tabular-nums mt-0.5">
                  {periodTeacherHours} Jam
                </div>
              </div>
            </div>
          </div>

          {/* Detail Kepegawaian */}
          <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t text-xs ${borderColor}`}>
            <div className={`p-3 rounded-xl border ${subSurface}`}>
              <div className={`flex items-center gap-1.5 ${mutedText}`}>
                <Briefcase className="w-3.5 h-3.5" />
                <span>Jabatan</span>
              </div>
              <div className="font-semibold mt-1">{teacher.jobTitle || 'Guru Pembimbing'}</div>
            </div>
            <div className={`p-3 rounded-xl border ${subSurface}`}>
              <div className={`flex items-center gap-1.5 ${mutedText}`}>
                <Shield className="w-3.5 h-3.5" />
                <span>Status Pegawai</span>
              </div>
              <div className="font-semibold mt-1">{teacher.employeeType || '-'}</div>
            </div>
            <div className={`p-3 rounded-xl border ${subSurface}`}>
              <div className={`flex items-center gap-1.5 ${mutedText}`}>
                <Award className="w-3.5 h-3.5" />
                <span>Pangkat / Golongan</span>
              </div>
              <div className="font-semibold mt-1">
                {[teacher.rank, teacher.golongan].filter(Boolean).join(' · ') || '-'}
              </div>
            </div>
            <div className={`p-3 rounded-xl border ${subSurface}`}>
              <div className={`flex items-center gap-1.5 ${mutedText}`}>
                <Calendar className="w-3.5 h-3.5" />
                <span>Periode Dibimbing</span>
              </div>
              <div className="font-semibold mt-1 tabular-nums">{periodBreakdown.length} Periode</div>
            </div>
          </div>
        </section>

        {/* 2. Jumlah Bimbingan Tiap Periode */}
        <section className={`rounded-2xl border p-5 space-y-3 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Jumlah Bimbingan Tiap Periode</h2>
              <p className={`text-xs ${mutedText}`}>Klik kartu periode untuk menyaring daftar progres siswa di bawah</p>
            </div>
            {selectedPeriodId !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedPeriodId('ALL')}
                className="text-xs font-medium text-emerald-500 hover:underline cursor-pointer"
              >
                Tampilkan Semua Periode
              </button>
            )}
          </div>

          {periodBreakdown.length === 0 ? (
            <div className={`py-6 text-center text-xs ${mutedText}`}>
              Guru ini belum memiliki siswa bimbingan pada periode mana pun.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {periodBreakdown.map(p => {
                const active = selectedPeriodId === p.periodId;
                return (
                  <button
                    key={p.periodId}
                    type="button"
                    onClick={() => setSelectedPeriodId(active ? 'ALL' : p.periodId)}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-2 ${
                      active
                        ? 'border-emerald-500 ring-1 ring-emerald-500/40 bg-emerald-500/5'
                        : `${subSurface} ${isDark ? 'hover:border-slate-700' : 'hover:border-slate-300'}`
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold truncate">{p.periodName}</span>
                      {p.isActive && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-500 shrink-0">
                          Aktif
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-xl font-semibold tabular-nums">{p.totalStudents}</span>
                        <span className={`ml-1 ${mutedText}`}>siswa</span>
                      </div>
                      <span className="text-xs font-semibold text-blue-500 tabular-nums">
                        {p.periodHours} Jam
                      </span>
                    </div>
                    <div className={`flex items-center justify-between text-[11px] pt-1 border-t ${borderColor} ${mutedText}`}>
                      <span>Dinilai: <strong className="text-emerald-500 tabular-nums">{p.gradedCount}</strong></span>
                      <span>TP: <strong className="text-blue-500 tabular-nums">{p.tpCount}</strong></span>
                      {p.coefficient > 0 && (
                        <span>Koef: <strong className="tabular-nums">{p.coefficient}</strong></span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Progres Siswa Bimbingan (Dinilai / Belum) */}
        <section className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
          <div className={`p-4 sm:p-5 border-b flex flex-wrap items-center justify-between gap-3 ${borderColor}`}>
            <div>
              <h2 className="text-sm font-semibold">Progres Penilaian Siswa Bimbingan</h2>
              <p className={`text-xs ${mutedText}`}>
                Menampilkan {filteredStudents.length} siswa bimbingan
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <select
                value={selectedPeriodId}
                onChange={e => setSelectedPeriodId(e.target.value)}
                aria-label="Filter Periode Prakerin"
                className={`px-3 py-1.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                <option value="ALL">Semua Periode Prakerin ({students.length})</option>
                {periodBreakdown.map(p => (
                  <option key={p.periodId} value={p.periodId}>
                    {p.periodName}{p.isActive ? ' (Aktif)' : ''} ({p.totalStudents})
                  </option>
                ))}
              </select>

              <div className="relative flex-1 sm:w-64">
                <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, NIS, kelas, DUDI..."
                  className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className={`sticky top-0 z-10 ${isDark ? 'bg-slate-950 text-slate-400' : 'bg-slate-50 text-slate-500'} border-b ${borderColor}`}>
                <tr>
                  <th className="py-2.5 px-4 font-medium w-10 text-center">No</th>
                  <th className="py-2.5 px-4 font-medium">Siswa &amp; Kelas</th>
                  <th className="py-2.5 px-4 font-medium">Periode</th>
                  <th className="py-2.5 px-4 font-medium">Industri</th>
                  <th className="py-2.5 px-4 font-medium text-center">Nilai Ujian</th>
                  <th className="py-2.5 px-4 font-medium text-center">TP Siswa</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className={`py-10 text-center text-xs ${mutedText}`}>
                      Tidak ada siswa bimbingan yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((st, idx) => (
                    <tr key={st.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}>
                      <td className={`py-3 px-4 text-center tabular-nums ${mutedText}`}>{idx + 1}</td>
                      <td className="py-3 px-4">
                        <Link
                          href={`/dashboard/pokja/rekap-kelas/${st.id}`}
                          className="font-semibold hover:text-emerald-500 hover:underline block"
                        >
                          {st.name}
                        </Link>
                        <div className={`text-[11px] ${mutedText}`}>
                          NIS: {st.nis} · {st.className}
                        </div>
                      </td>
                      <td className="py-3 px-4">{st.periodName}</td>
                      <td className="py-3 px-4">
                        {st.industryName ? (
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <span>{st.industryName}</span>
                          </span>
                        ) : (
                          <span className={`${mutedText} italic`}>Belum ditempatkan</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {st.isGraded ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 tabular-nums">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Sudah Dinilai ({st.nilaiUjian})</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-500 border border-amber-500/20">
                            <Clock className="w-3 h-3" />
                            <span>Belum Dinilai</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {st.hasCustomTp ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-500 border border-blue-500/20">
                            Diisi ✓
                          </span>
                        ) : (
                          <span className={`px-2 py-0.5 rounded-full text-[11px] border ${subSurface} ${mutedText}`}>
                            Belum Diisi
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Log Aktivitas Guru (Scrollable Table) */}
        <section className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
          <div className={`p-4 sm:p-5 border-b flex items-center justify-between gap-2 ${borderColor}`}>
            <div>
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-500" />
                <span>Log Aktivitas Guru</span>
              </h2>
              <p className={`text-xs ${mutedText}`}>
                Riwayat aktivitas terbaru (maks. 100 entri) — gulir tabel untuk melihat lebih banyak
              </p>
            </div>
            <span className={`px-2.5 py-1 rounded-lg border text-xs font-medium tabular-nums ${subSurface} ${mutedText}`}>
              {auditLogs.length} log
            </span>
          </div>

          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className={`sticky top-0 z-10 ${isDark ? 'bg-slate-950 text-slate-400' : 'bg-slate-50 text-slate-500'} border-b ${borderColor}`}>
                <tr>
                  <th className="py-2.5 px-4 font-medium whitespace-nowrap">Waktu</th>
                  <th className="py-2.5 px-4 font-medium whitespace-nowrap">Aksi</th>
                  <th className="py-2.5 px-4 font-medium whitespace-nowrap">Modul</th>
                  <th className="py-2.5 px-4 font-medium">Detail Aktivitas</th>
                  <th className="py-2.5 px-4 font-medium whitespace-nowrap text-right">IP Address</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={`py-10 text-center text-xs ${mutedText}`}>
                      Belum ada catatan log aktivitas untuk guru ini.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map(log => (
                    <tr key={log.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}>
                      <td className={`py-2.5 px-4 whitespace-nowrap tabular-nums ${mutedText}`}>
                        {new Date(log.createdAt).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-500/10 text-blue-500 border border-blue-500/20">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap font-medium">{log.module}</td>
                      <td className="py-2.5 px-4">{log.details}</td>
                      <td className={`py-2.5 px-4 whitespace-nowrap text-right font-mono text-[11px] ${mutedText}`}>
                        {log.ipAddress || '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

      </div>
    </div>
  );
}
