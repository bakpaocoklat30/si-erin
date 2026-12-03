'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  UserCheck,
  Calendar,
  Users,
  Briefcase,
  Loader2,
  AlertCircle,
  ExternalLink,
  FileText,
  Edit3,
  X,
  Save,
  CheckCircle2,
  ClipboardList,
  Image as ImageIcon,
  FileCheck2,
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';
import { classifyPklStatus } from '@/lib/pkl-status';

function formatDateId(val?: string | Date | null) {
  if (!val) return '-';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function getStatusBadge(status?: string) {
  const cat = classifyPklStatus(status);
  if (cat === 'SELESAI_PKL') return { label: 'Selesai PKL', cls: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20' };
  if (cat === 'SUDAH_DITARIK') return { label: 'Sudah Ditarik', cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20' };
  if (cat === 'DITERIMA') return { label: 'Diterima / PKL', cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' };
  if (cat === 'MENUNGGU_BALASAN') return { label: 'Menunggu Balasan', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' };
  if (cat === 'MENGAJUKAN') return { label: 'Mengajukan', cls: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' };
  if (cat === 'DITOLAK') return { label: 'Ditolak', cls: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' };
  return { label: status || 'Belum Mendaftar', cls: 'bg-slate-500/10 text-slate-500 border-slate-500/20' };
}

export default function PokjaIndustryDetailPage() {
  const params = useParams();
  const industryId = String(params?.id || '');
  const { theme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [industry, setIndustry] = useState<any>(null);
  const [totalStudents, setTotalStudents] = useState(0);
  const [periodGroups, setPeriodGroups] = useState<any[]>([]);
  const [sppdAssignments, setSppdAssignments] = useState<any[]>([]);

  // Edit modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [editForm, setEditForm] = useState({
    name: '',
    nib: '',
    sector: 'Umum',
    npwp: '',
    province: '',
    regency: '',
    address: '',
    rt: '',
    rw: '',
    dusun: '',
    desaKelurahan: '',
    subDistrict: '',
    postalCode: '',
    latitude: '',
    longitude: '',
    contactPerson: '',
    phone: '',
    fax: '',
    email: '',
    website: '',
    workType: 'Onsite',
    jobDescription: '',
    totalQuota: '5',
    isUnlimited: false,
    department: 'Semua Jurusan',
  });

  const fetchDetail = useCallback(async () => {
    if (!industryId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/pokja/industries/${encodeURIComponent(industryId)}?t=${Date.now()}`);
      const json = await res.json();
      if (json.success && json.data) {
        setIndustry(json.data.industry);
        setTotalStudents(json.data.totalStudents || 0);
        setPeriodGroups(json.data.periodGroups || []);
        setSppdAssignments(json.data.sppdAssignments || []);
      } else {
        setErrorMsg(json.error || 'Gagal memuat detail industri.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat memuat detail industri.');
    } finally {
      setLoading(false);
    }
  }, [industryId]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleOpenEditModal = () => {
    if (!industry) return;
    const isUnlim = industry.totalQuota === -1;
    setEditForm({
      name: industry.name || '',
      nib: industry.nib || '',
      sector: industry.sector || 'Umum',
      npwp: industry.npwp || '',
      province: industry.province || '',
      regency: industry.regency || '',
      address: industry.address || '',
      rt: industry.rt || '',
      rw: industry.rw || '',
      dusun: industry.dusun || '',
      desaKelurahan: industry.desaKelurahan || '',
      subDistrict: industry.subDistrict || '',
      postalCode: industry.postalCode || '',
      latitude: industry.latitude || '',
      longitude: industry.longitude || '',
      contactPerson: industry.contactPerson || '',
      phone: industry.phone || '',
      fax: industry.fax || '',
      email: industry.email || '',
      website: industry.website || '',
      workType: industry.workType || 'Onsite',
      jobDescription: industry.jobDescription || '',
      totalQuota: isUnlim ? '5' : String(industry.totalQuota ?? '5'),
      isUnlimited: isUnlim,
      department: industry.department || 'Semua Jurusan',
    });
    setEditError('');
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.name.trim()) {
      setEditError('Nama DUDI/Industri wajib diisi!');
      return;
    }
    setSavingEdit(true);
    setEditError('');
    try {
      const res = await fetch('/api/pokja/industries', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: industry.id,
          ...editForm,
          totalQuota: editForm.isUnlimited ? -1 : parseInt(editForm.totalQuota, 10) || 5,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowEditModal(false);
        setSuccessMsg(json.message || 'Data industri berhasil diperbarui.');
        setTimeout(() => setSuccessMsg(''), 4000);
        await fetchDetail();
      } else {
        setEditError(json.error || 'Gagal memperbarui data industri.');
      }
    } catch {
      setEditError('Terjadi kesalahan jaringan saat menyimpan perubahan.');
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Memuat detail industri mitra</p>
      </div>
    );
  }

  if (errorMsg || !industry) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <Link
          href="/dashboard/pokja/industries"
          className="inline-flex items-center space-x-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4 stroke-[1.5]" />
          <span>Kembali ke Daftar Industri</span>
        </Link>
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg || 'Data industri tidak ditemukan.'}</span>
        </div>
      </div>
    );
  }

  const cardCls = `p-5 rounded-2xl border space-y-4 ${
    theme === 'dark' ? 'bg-slate-900 border-white/10 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
  }`;
  const labelCls = 'text-[11px] font-medium text-slate-500 dark:text-slate-400';

  const hasCoords =
    industry.latitude !== null &&
    industry.latitude !== undefined &&
    String(industry.latitude).trim() !== '' &&
    industry.longitude !== null &&
    industry.longitude !== undefined &&
    String(industry.longitude).trim() !== '';

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Navigasi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/pokja/industries"
          className="inline-flex items-center space-x-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4 stroke-[1.5]" />
          <span>Kembali ke Industri Mitra PKL</span>
        </Link>
        <Link
          href="/dashboard/pokja/rekap-kelas"
          className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
        >
          Ke Rekapitulasi Kelas →
        </Link>
      </div>

      {/* Banner Sukses Edit */}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Header Identitas Industri */}
      <div className={`${cardCls} flex flex-col md:flex-row md:items-center justify-between gap-4`}>
        <div className="flex items-start space-x-4">
          {industry.logoUrl ? (
            <img
              src={industry.logoUrl}
              alt={industry.name}
              className="w-14 h-14 rounded-xl object-contain border border-slate-200 dark:border-white/10 bg-white p-1 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Building2 className="w-7 h-7 stroke-[1.5]" />
            </div>
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {industry.sector && (
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                  {industry.sector}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Mode: {industry.workType || 'Onsite'}
              </span>
              {industry.department && (
                <span className="text-xs text-slate-500 dark:text-slate-400">Jurusan: {industry.department}</span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{industry.name}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kuota Maksimal:{' '}
              <strong className="tabular-nums">
                {industry.totalQuota === -1 ? 'Tidak Terbatas' : `${industry.totalQuota ?? 0} Siswa`}
              </strong>{' '}
              · Total Riwayat PKL: <strong className="tabular-nums">{totalStudents}</strong> Siswa ({periodGroups.length} Periode) ·
              Penugasan SPPD: <strong className="tabular-nums">{sppdAssignments.length}</strong> Kali
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center shrink-0">
          <button
            type="button"
            onClick={handleOpenEditModal}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center space-x-2 transition-colors shadow-sm cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>Edit Industri</span>
          </button>
        </div>
      </div>

      {/* Grid Detail Identitas Industri */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Legalitas, Kontak & PIC */}
        <div className={cardCls}>
          <h2 className="text-sm font-semibold flex items-center space-x-2 border-b border-inherit pb-2.5">
            <Briefcase className="w-4 h-4 stroke-[1.5] text-blue-500" />
            <span>Identitas, Kontak &amp; Penanggung Jawab</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <p className={labelCls}>NIB</p>
              <p className="font-mono font-medium mt-0.5 tabular-nums">{industry.nib || '-'}</p>
            </div>
            <div>
              <p className={labelCls}>NPWP</p>
              <p className="font-mono font-medium mt-0.5 tabular-nums">{industry.npwp || '-'}</p>
            </div>
            <div>
              <p className={labelCls}>Telepon Kantor</p>
              <p className="font-medium mt-0.5 flex items-center space-x-1.5 tabular-nums">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>{industry.phone || '-'}</span>
              </p>
            </div>
            <div>
              <p className={labelCls}>Fax</p>
              <p className="font-medium mt-0.5 tabular-nums">{industry.fax || '-'}</p>
            </div>
            <div>
              <p className={labelCls}>Email Industri</p>
              <p className="font-medium mt-0.5 flex items-center space-x-1.5 break-all">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{industry.email || '-'}</span>
              </p>
            </div>
            <div>
              <p className={labelCls}>Website</p>
              {industry.website ? (
                <a
                  href={industry.website.startsWith('http') ? industry.website : `https://${industry.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium mt-0.5 text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center space-x-1 break-all"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>{industry.website}</span>
                </a>
              ) : (
                <p className="font-medium mt-0.5">-</p>
              )}
            </div>
            <div className="sm:col-span-2 pt-2 border-t border-inherit grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <p className={labelCls}>Kontak Person (PIC)</p>
                <p className="font-semibold mt-0.5 flex items-center space-x-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>{industry.contactPerson || '-'}</span>
                </p>
              </div>
              <div>
                <p className={labelCls}>Telepon PIC</p>
                <p className="font-medium mt-0.5 tabular-nums">{industry.contactPersonPhone || '-'}</p>
              </div>
              <div>
                <p className={labelCls}>Email PIC</p>
                <p className="font-medium mt-0.5 break-all">{industry.contactPersonEmail || '-'}</p>
              </div>
            </div>
            {(industry.lastUpdatedByName || industry.lastUpdatedAt) && (
              <div className="sm:col-span-2 pt-2 border-t border-inherit text-[11px] text-slate-500 dark:text-slate-400">
                Terakhir diperbarui oleh <strong>{industry.lastUpdatedByName || '-'}</strong>{' '}
                {industry.lastUpdatedByRole ? `(${industry.lastUpdatedByRole})` : ''}{' '}
                {industry.lastUpdatedAt ? `pada ${formatDateId(industry.lastUpdatedAt)}` : ''}
              </div>
            )}
          </div>
        </div>

        {/* 2. Alamat Lengkap, Wilayah & Koordinat GPS */}
        <div className={cardCls}>
          <h2 className="text-sm font-semibold flex items-center space-x-2 border-b border-inherit pb-2.5">
            <MapPin className="w-4 h-4 stroke-[1.5] text-blue-500" />
            <span>Alamat Lengkap &amp; Koordinat GPS</span>
          </h2>
          <div className="space-y-3 text-xs">
            <div>
              <p className={labelCls}>Alamat Jalan</p>
              <p className="font-medium mt-0.5 leading-relaxed">{industry.address || '-'}</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <p className={labelCls}>RT / RW</p>
                <p className="font-medium mt-0.5">
                  {industry.rt || '-'} / {industry.rw || '-'}
                </p>
              </div>
              <div>
                <p className={labelCls}>Dusun</p>
                <p className="font-medium mt-0.5">{industry.dusun || '-'}</p>
              </div>
              <div>
                <p className={labelCls}>Desa / Kelurahan</p>
                <p className="font-medium mt-0.5">{industry.desaKelurahan || '-'}</p>
              </div>
              <div>
                <p className={labelCls}>Kode Pos</p>
                <p className="font-mono font-medium mt-0.5 tabular-nums">{industry.postalCode || '-'}</p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className={labelCls}>Kecamatan</p>
                <p className="font-medium mt-0.5">{industry.subDistrict || '-'}</p>
              </div>
              <div className="col-span-2 sm:col-span-2">
                <p className={labelCls}>Kabupaten / Kota</p>
                <p className="font-medium mt-0.5">{industry.regency || '-'}</p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className={labelCls}>Provinsi</p>
                <p className="font-medium mt-0.5">{industry.province || '-'}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-inherit flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className={labelCls}>Koordinat GPS Industri</p>
                <p className="font-mono font-medium mt-0.5 tabular-nums">
                  {hasCoords ? `${industry.latitude}, ${industry.longitude}` : 'Belum diisi'}
                </p>
              </div>
              {hasCoords && (
                <a
                  href={`https://www.google.com/maps?q=${industry.latitude},${industry.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center space-x-1.5 transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Buka Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {industry.jobDescription && (
              <div className="pt-2 border-t border-inherit">
                <p className={`${labelCls} flex items-center space-x-1.5`}>
                  <FileText className="w-3.5 h-3.5" />
                  <span>Deskripsi Pekerjaan / Kompetensi PKL</span>
                </p>
                <p className="mt-1 leading-relaxed whitespace-pre-line text-slate-600 dark:text-slate-300">
                  {industry.jobDescription}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* History Siswa PKL Dikelompokkan Per Periode */}
      <div className={cardCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-inherit pb-3">
          <h2 className="text-sm font-semibold flex items-center space-x-2">
            <Users className="w-4 h-4 stroke-[1.5] text-blue-500" />
            <span>Riwayat Siswa PKL Per Periode ({totalStudents} Siswa)</span>
          </h2>
        </div>

        {periodGroups.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            Belum ada siswa yang pernah ditempatkan di industri ini.
          </div>
        ) : (
          <div className="space-y-6">
            {periodGroups.map((grp) => (
              <div
                key={grp.periodId}
                className={`rounded-2xl border overflow-hidden ${
                  theme === 'dark' ? 'border-white/10 bg-slate-950/40' : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div
                  className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
                    theme === 'dark' ? 'border-white/10 bg-slate-950/70' : 'border-slate-200 bg-slate-100/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Calendar className="w-4 h-4 text-blue-500" />
                    <span className="text-xs font-semibold">{grp.periodName}</span>
                    {grp.academicYear && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">({grp.academicYear})</span>
                    )}
                    {grp.isActive && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        Aktif
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {grp.startDate ? `${formatDateId(grp.startDate)} – ${formatDateId(grp.endDate)} · ` : ''}
                    <strong>{grp.students.length}</strong> Siswa
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-inherit text-slate-500 dark:text-slate-400">
                        <th className="px-3 py-2.5 w-10 text-center">No</th>
                        <th className="px-3 py-2.5">Siswa &amp; Kelas</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Mode</th>
                        <th className="px-3 py-2.5">Pembimbing</th>
                        <th className="px-3 py-2.5 text-center">Nilai (Sertif / Rapor)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {grp.students.map((st: any, idx: number) => {
                        const badge = getStatusBadge(st.status);
                        return (
                          <tr key={st.placementId} className="hover:bg-slate-100/60 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="px-3 py-2.5 text-center tabular-nums text-slate-400">{idx + 1}</td>
                            <td className="px-3 py-2.5">
                              <Link
                                href={`/dashboard/pokja/rekap-kelas/${st.studentId}`}
                                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center space-x-1 group"
                                title="Lihat profil &amp; detail PKL siswa"
                              >
                                <span>{st.name}</span>
                                <ExternalLink className="w-3 h-3 opacity-60 group-hover:opacity-100 transition-opacity" />
                              </Link>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                <span className="font-mono tabular-nums">{st.nis}</span> · {st.className}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{st.pklType}</td>
                            <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{st.teacherName || '-'}</td>
                            <td className="px-3 py-2.5 text-center font-mono tabular-nums">
                              {st.nilaiAkhirIndustri ?? '-'} / {st.nilaiUjian ?? '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Riwayat Penugasan & SPPD Monitoring */}
      <div className={cardCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-inherit pb-3">
          <h2 className="text-sm font-semibold flex items-center space-x-2">
            <ClipboardList className="w-4 h-4 stroke-[1.5] text-indigo-500" />
            <span>Riwayat Penugasan / SPPD ke Industri Ini ({sppdAssignments.length} Penugasan)</span>
          </h2>
          <Link
            href="/dashboard/pokja/monitoring"
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Kelola SPPD &amp; Monitoring →
          </Link>
        </div>

        {sppdAssignments.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Belum ada catatan penugasan SPPD atau monitoring guru ke industri ini.
          </div>
        ) : (
          <div className="space-y-4">
            {sppdAssignments.map((sppd) => {
              const att = sppd.attachments || {};
              const photos: any[] = Array.isArray(att.activityPhotos) ? att.activityPhotos : [];
              const hasAnyDoc = Boolean(att.suratTugasUrl || att.sppdUrl || att.laporanUrl || photos.length > 0);
              const statusCls =
                sppd.status === 'SELESAI'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  : sppd.status === 'SELESAI_TTE' || sppd.status === 'TERBIT_TTE'
                  ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                  : sppd.status === 'DIBATALKAN'
                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';

              return (
                <div
                  key={sppd.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    theme === 'dark' ? 'border-white/10 bg-slate-950/40' : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-inherit pb-2.5">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold flex items-center space-x-1.5">
                          <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                          <span>
                            {formatDateId(sppd.monitoringDate)}
                            {sppd.returnDate ? ` s.d. ${formatDateId(sppd.returnDate)}` : ''}
                          </span>
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusCls}`}>
                          {sppd.status || 'TERJADWAL'}
                        </span>
                        {sppd.period?.name && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {sppd.period.name}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-0.5">
                        <span>
                          No. Surat Tugas: <strong className="font-mono">{sppd.letterNumber || '-'}</strong>
                        </span>
                        <span>
                          No. SPPD: <strong className="font-mono">{sppd.sppdNumber || '-'}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {/* Petugas yang Ditugaskan */}
                    <div className="space-y-1.5">
                      <p className={labelCls}>Petugas yang Ditugaskan</p>
                      <div className="p-2.5 rounded-xl border border-inherit bg-white/60 dark:bg-slate-900/60 space-y-1.5">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {sppd.teacher?.name || '-'}
                          </span>
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-medium">
                            Petugas Utama
                          </span>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {sppd.teacher?.nip ? `NIP: ${sppd.teacher.nip}` : 'NIP: -'}
                            {sppd.teacher?.jobTitle ? ` · ${sppd.teacher.jobTitle}` : ''}
                            {sppd.teacher?.phone ? ` · ${sppd.teacher.phone}` : ''}
                          </div>
                        </div>

                        {Array.isArray(sppd.companionTeachers) && sppd.companionTeachers.length > 0 && (
                          <div className="pt-1.5 border-t border-inherit space-y-1">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Pendamping ({sppd.companionTeachers.length})
                            </p>
                            {sppd.companionTeachers.map((comp: any, idx: number) => (
                              <div key={idx} className="text-[11px]">
                                <span className="font-medium text-slate-800 dark:text-slate-200">{comp.name}</span>
                                {comp.role && <span className="text-slate-500"> ({comp.role})</span>}
                                {comp.nip && <span className="text-slate-400 ml-1">· NIP {comp.nip}</span>}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Keperluan & Catatan */}
                    <div className="space-y-1.5">
                      <p className={labelCls}>Keperluan &amp; Keterangan</p>
                      <div className="p-2.5 rounded-xl border border-inherit bg-white/60 dark:bg-slate-900/60 space-y-1 text-[11px]">
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{sppd.purpose || '-'}</p>
                        {sppd.transportType && (
                          <p className="text-slate-500 dark:text-slate-400">Transportasi: {sppd.transportType}</p>
                        )}
                        {sppd.notes && (
                          <p className="text-slate-500 dark:text-slate-400 italic pt-1 border-t border-inherit">
                            Catatan: {sppd.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Lampiran Dokumen yang Sudah Diupload */}
                  <div className="pt-2 border-t border-inherit space-y-2">
                    <p className={labelCls}>Lampiran Dokumen &amp; Foto Kegiatan</p>
                    {!hasAnyDoc ? (
                      <p className="text-[11px] italic text-slate-400">Belum ada dokumen lampiran yang diupload.</p>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                          {att.suratTugasUrl && (
                            <a
                              href={att.suratTugasUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-xs font-medium transition-colors"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" />
                              <span>Surat Tugas</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {att.sppdUrl && (
                            <a
                              href={att.sppdUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-xs font-medium transition-colors"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" />
                              <span>Dokumen SPPD</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {att.laporanUrl && (
                            <a
                              href={att.laporanUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-medium transition-colors"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Laporan Monitoring</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>

                        {photos.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center space-x-1">
                              <ImageIcon className="w-3.5 h-3.5" />
                              <span>Foto Kegiatan ({photos.length})</span>
                            </p>
                            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                              {photos.map((photo: any, pIdx: number) => (
                                <a
                                  key={pIdx}
                                  href={photo.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="group relative aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-800 block"
                                  title={photo.caption || `Foto kegiatan ${pIdx + 1}`}
                                >
                                  <img
                                    src={photo.url}
                                    alt={photo.caption || `Foto kegiatan ${pIdx + 1}`}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Edit Data Industri */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div
            className={`w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden my-8 ${
              theme === 'dark' ? 'bg-slate-900 border-white/15 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="px-5 py-4 border-b border-inherit flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Edit3 className="w-4 h-4 text-indigo-500" />
                <h3 className="text-sm font-semibold">Edit Data Industri DUDI</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4 max-h-[78vh] overflow-y-auto text-xs">
              {editError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Nama DUDI / Industri *</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Bidang Usaha / Sektor</label>
                  <input
                    type="text"
                    value={editForm.sector}
                    onChange={(e) => setEditForm({ ...editForm, sector: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Jurusan Terkait</label>
                  <input
                    type="text"
                    value={editForm.department}
                    onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                    placeholder="Semua Jurusan"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>NIB</label>
                  <input
                    type="text"
                    value={editForm.nib}
                    onChange={(e) => setEditForm({ ...editForm, nib: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>NPWP</label>
                  <input
                    type="text"
                    value={editForm.npwp}
                    onChange={(e) => setEditForm({ ...editForm, npwp: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Mode Kerja PKL</label>
                  <select
                    value={editForm.workType}
                    onChange={(e) => setEditForm({ ...editForm, workType: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Onsite">Onsite</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Remote">Remote</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Kuota Maksimal Siswa</label>
                  <div className="mt-1 flex items-center space-x-3">
                    <input
                      type="number"
                      min={1}
                      disabled={editForm.isUnlimited}
                      value={editForm.totalQuota}
                      onChange={(e) => setEditForm({ ...editForm, totalQuota: e.target.value })}
                      className="w-28 px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <label className="inline-flex items-center space-x-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={editForm.isUnlimited}
                        onChange={(e) => setEditForm({ ...editForm, isUnlimited: e.target.checked })}
                        className="rounded border-slate-300"
                      />
                      <span>Tidak Terbatas</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-inherit grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Kontak Person (PIC)</label>
                  <input
                    type="text"
                    value={editForm.contactPerson}
                    onChange={(e) => setEditForm({ ...editForm, contactPerson: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Telepon Kantor</label>
                  <input
                    type="text"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Fax</label>
                  <input
                    type="text"
                    value={editForm.fax}
                    onChange={(e) => setEditForm({ ...editForm, fax: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Email Industri</label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Website</label>
                  <input
                    type="text"
                    value={editForm.website}
                    onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-inherit grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-3">
                  <label className={labelCls}>Alamat Jalan</label>
                  <input
                    type="text"
                    value={editForm.address}
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>RT</label>
                  <input
                    type="text"
                    value={editForm.rt}
                    onChange={(e) => setEditForm({ ...editForm, rt: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>RW</label>
                  <input
                    type="text"
                    value={editForm.rw}
                    onChange={(e) => setEditForm({ ...editForm, rw: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Dusun</label>
                  <input
                    type="text"
                    value={editForm.dusun}
                    onChange={(e) => setEditForm({ ...editForm, dusun: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Desa / Kelurahan</label>
                  <input
                    type="text"
                    value={editForm.desaKelurahan}
                    onChange={(e) => setEditForm({ ...editForm, desaKelurahan: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Kecamatan</label>
                  <input
                    type="text"
                    value={editForm.subDistrict}
                    onChange={(e) => setEditForm({ ...editForm, subDistrict: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Kode Pos</label>
                  <input
                    type="text"
                    value={editForm.postalCode}
                    onChange={(e) => setEditForm({ ...editForm, postalCode: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Kabupaten / Kota</label>
                  <input
                    type="text"
                    value={editForm.regency}
                    onChange={(e) => setEditForm({ ...editForm, regency: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Provinsi</label>
                  <input
                    type="text"
                    value={editForm.province}
                    onChange={(e) => setEditForm({ ...editForm, province: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Latitude</label>
                  <input
                    type="text"
                    value={editForm.latitude}
                    onChange={(e) => setEditForm({ ...editForm, latitude: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className={labelCls}>Longitude</label>
                  <input
                    type="text"
                    value={editForm.longitude}
                    onChange={(e) => setEditForm({ ...editForm, longitude: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-inherit">
                <label className={labelCls}>Deskripsi Pekerjaan / Kompetensi PKL</label>
                <textarea
                  rows={3}
                  value={editForm.jobDescription}
                  onChange={(e) => setEditForm({ ...editForm, jobDescription: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-inherit flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center space-x-1.5 cursor-pointer"
                >
                  {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
