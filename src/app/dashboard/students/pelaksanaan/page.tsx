'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  Briefcase,
  UserCheck,
  Phone,
  Mail,
  MapPin,
  Laptop,
  Calendar,
  Clock,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Building2,
  Home,
  School,
  Navigation,
  Layers,
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

const ALL_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export default function PelaksanaanPklPage() {
  const { status } = useSession();
  const { theme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [student, setStudent] = useState<any>(null);
  const [placement, setPlacement] = useState<any>(null);

  const [pembimbingIndustriName, setPembimbingIndustriName] = useState('');
  const [pembimbingIndustriPhone, setPembimbingIndustriPhone] = useState('');
  const [pembimbingIndustriEmail, setPembimbingIndustriEmail] = useState('');
  const [pklType, setPklType] = useState<'On Site' | 'Remote' | 'Hybrid'>('On Site');
  const [jadwalHariAktif, setJadwalHariAktif] = useState<string[]>(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']);
  const [jadwalDetail, setJadwalDetail] = useState<Record<string, 'On Site' | 'WFH'>>({
    Senin: 'On Site',
    Selasa: 'On Site',
    Rabu: 'On Site',
    Kamis: 'On Site',
    Jumat: 'On Site',
  });
  const [wfhLocationType, setWfhLocationType] = useState<'RUMAH' | 'SEKOLAH'>('RUMAH');
  const [wfhLatitude, setWfhLatitude] = useState('');
  const [wfhLongitude, setWfhLongitude] = useState('');
  const [wfhAddress, setWfhAddress] = useState('');
  const [gettingGps, setGettingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState('');
  const [waktuMasukPkl, setWaktuMasukPkl] = useState('08:00');
  const [waktuPulangPkl, setWaktuPulangPkl] = useState('17:00');

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/students/pelaksanaan?t=${Date.now()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setStudent(json.data.student);
        setPlacement(json.data.placement);
        const pel = json.data.pelaksanaan;
        if (pel) {
          setPembimbingIndustriName(pel.pembimbingIndustriName || '');
          setPembimbingIndustriPhone(pel.pembimbingIndustriPhone || '');
          setPembimbingIndustriEmail(pel.pembimbingIndustriEmail || '');
          setPklType(
            pel.pklType === 'Hybrid' ? 'Hybrid' : pel.pklType === 'Remote' ? 'Remote' : 'On Site'
          );
          const days =
            Array.isArray(pel.jadwalHariAktif) && pel.jadwalHariAktif.length > 0
              ? pel.jadwalHariAktif
              : ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
          setJadwalHariAktif(days);
          if (pel.jadwalDetail && typeof pel.jadwalDetail === 'object') {
            setJadwalDetail(pel.jadwalDetail);
          } else {
            const initDetail: Record<string, 'On Site' | 'WFH'> = {};
            days.forEach((d: string) => {
              initDetail[d] = pel.pklType === 'Remote' ? 'WFH' : 'On Site';
            });
            setJadwalDetail(initDetail);
          }
          setWfhLocationType(pel.wfhLocationType === 'SEKOLAH' ? 'SEKOLAH' : 'RUMAH');
          setWfhLatitude(pel.wfhLatitude !== null && pel.wfhLatitude !== undefined ? String(pel.wfhLatitude) : '');
          setWfhLongitude(pel.wfhLongitude !== null && pel.wfhLongitude !== undefined ? String(pel.wfhLongitude) : '');
          setWfhAddress(pel.wfhAddress || '');
          setWaktuMasukPkl(pel.waktuMasukPkl || '08:00');
          setWaktuPulangPkl(pel.waktuPulangPkl || '17:00');
        }
      } else {
        setErrorMsg(json.error || 'Gagal memuat data pelaksanaan PKL.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat memuat data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated') {
      fetchData();
    }
  }, [status]);

  const toggleDay = (day: string) => {
    setJadwalHariAktif((prev) => {
      const exists = prev.includes(day);
      if (exists) {
        return prev.filter((d) => d !== day);
      }
      setJadwalDetail((dPrev) => ({
        ...dPrev,
        [day]: dPrev[day] || (pklType === 'Remote' ? 'WFH' : 'On Site'),
      }));
      return ALL_DAYS.filter((d) => prev.includes(d) || d === day);
    });
  };

  const toggleDayMode = (day: string) => {
    setJadwalDetail((prev) => ({
      ...prev,
      [day]: prev[day] === 'WFH' ? 'On Site' : 'WFH',
    }));
  };

  const handleGetGps = () => {
    setGpsNotice('');
    setErrorMsg('');
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setErrorMsg('Browser tidak mendukung fitur GPS.');
      return;
    }
    setGettingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setWfhLatitude(pos.coords.latitude.toFixed(6));
        setWfhLongitude(pos.coords.longitude.toFixed(6));
        setGpsNotice(`Koordinat GPS berhasil diambil (akurasi ±${Math.round(pos.coords.accuracy)} m).`);
        setGettingGps(false);
      },
      (err) => {
        setGettingGps(false);
        if (err.code === 1) {
          setErrorMsg('Izin lokasi ditolak. Pastikan akses lokasi diizinkan di browser (atau gunakan HTTPS).');
        } else {
          setErrorMsg('Gagal mengambil koordinat GPS. Anda dapat mengisi Latitude & Longitude secara manual.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!pembimbingIndustriName.trim()) {
      setErrorMsg('Nama pembimbing industri wajib diisi.');
      return;
    }
    if (!pembimbingIndustriPhone.trim()) {
      setErrorMsg('Nomor telepon pembimbing wajib diisi.');
      return;
    }
    if (jadwalHariAktif.length === 0) {
      setErrorMsg('Pilih minimal 1 hari kerja aktif (Senin–Minggu).');
      return;
    }
    if (pklType === 'Remote' || pklType === 'Hybrid') {
      const latNum = Number(wfhLatitude.replace(',', '.'));
      const lngNum = Number(wfhLongitude.replace(',', '.'));
      if (!wfhLatitude.trim() || !wfhLongitude.trim() || isNaN(latNum) || isNaN(lngNum)) {
        setErrorMsg('Koordinat Latitude dan Longitude lokasi WFH (Rumah/Sekolah) wajib diisi.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/students/pelaksanaan', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pembimbingIndustriName: pembimbingIndustriName.trim(),
          pembimbingIndustriPhone: pembimbingIndustriPhone.trim(),
          pembimbingIndustriEmail: pembimbingIndustriEmail.trim(),
          pklType,
          jadwalHariAktif,
          jadwalDetail,
          wfhLocationType,
          wfhLatitude: wfhLatitude.trim() ? Number(wfhLatitude.replace(',', '.')) : null,
          wfhLongitude: wfhLongitude.trim() ? Number(wfhLongitude.replace(',', '.')) : null,
          wfhAddress: wfhAddress.trim(),
          waktuMasukPkl,
          waktuPulangPkl,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setSuccessMsg(json.message || 'Data pelaksanaan PKL berhasil disimpan!');
      } else {
        setErrorMsg(json.error || 'Gagal menyimpan data pelaksanaan PKL.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat menyimpan data.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-xs font-bold text-slate-400">Memuat data pelaksanaan PKL...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="space-y-1">
        <Link
          href="/dashboard/students"
          className="inline-flex items-center space-x-1.5 text-xs font-bold text-indigo-500 hover:text-indigo-400 mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Dashboard</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight flex items-center space-x-2.5">
          <Briefcase className="w-7 h-7 text-indigo-500" />
          <span>Pelaksanaan PKL</span>
        </h1>
        <p className={`text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
          Lengkapi dan perbarui informasi pembimbing industri, tipe kerja (On Site/Remote), hari aktif, serta jam masuk &amp; pulang PKL Anda.
        </p>
      </div>

      {!placement ? (
        <div
          className={`p-8 rounded-2xl border text-center space-y-3 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <Building2 className="w-10 h-10 text-slate-400 mx-auto" />
          <h2 className="text-lg font-semibold">Belum Ada Penempatan PKL</h2>
          <p className={`text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
            Menu Pelaksanaan PKL aktif setelah Anda memiliki penempatan industri PKL.
          </p>
        </div>
      ) : (
        <>
          {/* Info Industri */}
          {placement.industry && (
            <div
              className={`p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                theme === 'dark' ? 'bg-slate-900/70 border-slate-800' : 'bg-indigo-50/60 border-indigo-200/70'
              }`}
            >
              <div className="flex items-center space-x-3.5">
                <div className="p-3 rounded-2xl bg-indigo-600 text-white shadow-md">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold text-indigo-500">
                    Industri Mitra PKL
                  </div>
                  <div className="text-base font-semibold">{placement.industry.name}</div>
                  <div className={`text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
                    {student?.name} ({student?.nis}) — {student?.className}
                  </div>
                </div>
              </div>
              <span className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 self-start sm:self-center">
                {pklType} • {jadwalHariAktif.length} Hari/Minggu
              </span>
            </div>
          )}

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

          <form
            onSubmit={handleSubmit}
            className={`p-6 sm:p-8 rounded-2xl border shadow-sm space-y-6 ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            {/* 1. Data Pembimbing Industri */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2 border-b border-inherit pb-2.5">
                <UserCheck className="w-4 h-4 text-indigo-500" />
                <h2 className="text-sm font-semibold">1. Informasi Pembimbing Industri</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Nama Pembimbing *</label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={pembimbingIndustriName}
                      onChange={(e) => setPembimbingIndustriName(e.target.value)}
                      placeholder="Contoh: Budi Santoso, S.T."
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                        theme === 'dark'
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Nomor Telepon Pembimbing *</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={pembimbingIndustriPhone}
                      onChange={(e) => setPembimbingIndustriPhone(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                        theme === 'dark'
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Email Pembimbing / Industri</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={pembimbingIndustriEmail}
                      onChange={(e) => setPembimbingIndustriEmail(e.target.value)}
                      placeholder="Contoh: pembimbing@perusahaan.com"
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                        theme === 'dark'
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Tipe PKL */}
            <div className="space-y-4 pt-2 border-t border-inherit">
              <label className="block text-sm font-semibold">2. Tipe Pelaksanaan PKL *</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setPklType('On Site')}
                  className={`p-4 rounded-2xl border text-left transition-colors flex items-start space-x-3 cursor-pointer ${
                    pklType === 'On Site'
                      ? 'bg-indigo-600/10 border-indigo-500 ring-2 ring-indigo-500/20'
                      : theme === 'dark'
                      ? 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <MapPin className={`w-5 h-5 mt-0.5 shrink-0 ${pklType === 'On Site' ? 'text-indigo-500' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-xs font-semibold">On Site</div>
                    <div className={`text-[11px] mt-0.5 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
                      Hadir langsung di lokasi industri mitra setiap hari kerja.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPklType('Remote')}
                  className={`p-4 rounded-2xl border text-left transition-colors flex items-start space-x-3 cursor-pointer ${
                    pklType === 'Remote'
                      ? 'bg-indigo-600/10 border-indigo-500 ring-2 ring-indigo-500/20'
                      : theme === 'dark'
                      ? 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Laptop className={`w-5 h-5 mt-0.5 shrink-0 ${pklType === 'Remote' ? 'text-indigo-500' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-xs font-semibold">Remote / WFH</div>
                    <div className={`text-[11px] mt-0.5 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
                      Melaksanakan PKL secara daring dari rumah atau sekolah.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPklType('Hybrid')}
                  className={`p-4 rounded-2xl border text-left transition-colors flex items-start space-x-3 cursor-pointer ${
                    pklType === 'Hybrid'
                      ? 'bg-indigo-600/10 border-indigo-500 ring-2 ring-indigo-500/20'
                      : theme === 'dark'
                      ? 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Layers className={`w-5 h-5 mt-0.5 shrink-0 ${pklType === 'Hybrid' ? 'text-indigo-500' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-xs font-semibold">Hybrid (Onsite &amp; WFH)</div>
                    <div className={`text-[11px] mt-0.5 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
                      Kombinasi On Site dan WFH yang dapat diatur manual per hari.
                    </div>
                  </div>
                </button>
              </div>

              {(pklType === 'Remote' || pklType === 'Hybrid') && (
                <div
                  className={`p-4 sm:p-5 rounded-2xl border space-y-4 ${
                    theme === 'dark' ? 'bg-slate-950/60 border-white/10' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold flex items-center space-x-1.5">
                        <Navigation className="w-4 h-4 text-blue-500" />
                        <span>Koordinat Lokasi Absen WFH (Rumah / Sekolah) *</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Digunakan sebagai titik lokasi absen saat jadwal hari kerja berstatus WFH.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={gettingGps}
                      onClick={handleGetGps}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center space-x-1.5 cursor-pointer transition-colors shrink-0"
                    >
                      {gettingGps ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
                      <span>{gettingGps ? 'Mengambil GPS...' : 'Ambil Lokasi GPS Saat Ini'}</span>
                    </button>
                  </div>

                  {gpsNotice && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-[11px] font-medium">
                      {gpsNotice}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setWfhLocationType('RUMAH')}
                      className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center space-x-2 cursor-pointer transition-colors ${
                        wfhLocationType === 'RUMAH'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : theme === 'dark'
                          ? 'bg-slate-900 border-slate-700 text-slate-300'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      <Home className="w-4 h-4" />
                      <span>Rumah</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWfhLocationType('SEKOLAH')}
                      className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center space-x-2 cursor-pointer transition-colors ${
                        wfhLocationType === 'SEKOLAH'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : theme === 'dark'
                          ? 'bg-slate-900 border-slate-700 text-slate-300'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      <School className="w-4 h-4" />
                      <span>Sekolah</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold">Latitude *</label>
                      <input
                        type="text"
                        required
                        value={wfhLatitude}
                        onChange={(e) => setWfhLatitude(e.target.value)}
                        placeholder="-6.938..."
                        className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500 ${
                          theme === 'dark' ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold">Longitude *</label>
                      <input
                        type="text"
                        required
                        value={wfhLongitude}
                        onChange={(e) => setWfhLongitude(e.target.value)}
                        placeholder="109.13..."
                        className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500 ${
                          theme === 'dark' ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold">Keterangan Lokasi (Opsional)</label>
                      <input
                        type="text"
                        value={wfhAddress}
                        onChange={(e) => setWfhAddress(e.target.value)}
                        placeholder={wfhLocationType === 'SEKOLAH' ? 'Contoh: Lab RPL SMKN 1' : 'Contoh: Rumah Jl. Merpati No. 5'}
                        className={`w-full px-3 py-2 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-blue-500 ${
                          theme === 'dark' ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Jadwal Kerja & Jam Masuk/Pulang */}
            <div className="space-y-4 pt-2 border-t border-inherit">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-indigo-500" />
                  <h2 className="text-sm font-semibold">3. Jadwal Kerja (Senin – Minggu) &amp; Jam PKL</h2>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setJadwalHariAktif(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'])}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 cursor-pointer"
                  >
                    Senin – Jumat
                  </button>
                  <button
                    type="button"
                    onClick={() => setJadwalHariAktif(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'])}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 cursor-pointer"
                  >
                    Senin – Sabtu
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <label className="block text-xs font-bold">Pilih Hari Kerja Aktif *</label>
                  {pklType === 'Hybrid' && (
                    <span className="text-[11px] text-blue-500 font-medium">
                      Mode Hybrid: klik tombol On Site / WFH di bawah setiap hari aktif untuk mengatur manual.
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                  {ALL_DAYS.map((day) => {
                    const active = jadwalHariAktif.includes(day);
                    const dayMode =
                      pklType === 'On Site'
                        ? 'On Site'
                        : pklType === 'Remote'
                        ? 'WFH'
                        : jadwalDetail[day] === 'WFH'
                        ? 'WFH'
                        : 'On Site';
                    return (
                      <div key={day} className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleDay(day)}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                              : theme === 'dark'
                              ? 'bg-slate-800/50 border-slate-700 text-slate-400 hover:border-slate-500'
                              : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-300'
                          }`}
                        >
                          {day}
                        </button>
                        {active && pklType === 'Hybrid' && (
                          <button
                            type="button"
                            onClick={() => toggleDayMode(day)}
                            className={`py-1 px-2 rounded-lg text-[10px] font-semibold border cursor-pointer transition-colors ${
                              dayMode === 'WFH'
                                ? 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
                                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {dayMode}
                          </button>
                        )}
                        {active && pklType !== 'Hybrid' && (
                          <span className="text-center text-[10px] text-slate-400 font-medium">
                            {dayMode}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Waktu Masuk PKL *</label>
                  <div className="relative">
                    <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="time"
                      required
                      value={waktuMasukPkl}
                      onChange={(e) => setWaktuMasukPkl(e.target.value)}
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 ${
                        theme === 'dark'
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Waktu Pulang PKL *</label>
                  <div className="relative">
                    <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="time"
                      required
                      value={waktuPulangPkl}
                      onChange={(e) => setWaktuPulangPkl(e.target.value)}
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 ${
                        theme === 'dark'
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold shadow-sm flex items-center space-x-2 cursor-pointer transition-colors"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{submitting ? 'Menyimpan...' : 'Simpan Data Pelaksanaan PKL'}</span>
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
