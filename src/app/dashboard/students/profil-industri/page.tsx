'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  Compass,
  Briefcase,
  UserCheck,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Lock,
  Navigation,
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

export default function StudentProfilIndustriPage() {
  const { status } = useSession();
  const { theme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isDiterjunkan, setIsDiterjunkan] = useState(false);
  const [isCertUploaded, setIsCertUploaded] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);

  // 12 Identitas Industri
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [sector, setSector] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactPersonPhone, setContactPersonPhone] = useState('');
  const [contactPersonEmail, setContactPersonEmail] = useState('');
  const [lastUpdatedByName, setLastUpdatedByName] = useState<string | null>(null);
  const [lastUpdatedByRole, setLastUpdatedByRole] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchProfilIndustri = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/students/profil-industri?t=${Date.now()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setIsDiterjunkan(Boolean(json.isDiterjunkan));
        setIsCertUploaded(Boolean(json.isCertUploaded));
        setCanEdit(Boolean(json.canEdit));
        setCategories(json.data?.categories || []);

        const ind = json.data?.industry;
        if (ind) {
          setName(ind.name || '');
          setAddress(ind.address || '');
          setPhone(ind.phone || '');
          setEmail(ind.email || '');
          setWebsite(ind.website || '');
          setLatitude(ind.latitude || '');
          setLongitude(ind.longitude || '');
          setSector(ind.sector || '');
          setJobDescription(ind.jobDescription || '');
          setContactPerson(ind.contactPerson || '');
          setContactPersonPhone(ind.contactPersonPhone || '');
          setContactPersonEmail(ind.contactPersonEmail || '');
          setLastUpdatedByName(ind.lastUpdatedByName || null);
          setLastUpdatedByRole(ind.lastUpdatedByRole || null);
          setLastUpdatedAt(ind.lastUpdatedAt || ind.updatedAt || null);
        }
      } else {
        setErrorMsg(json.error || 'Gagal memuat profil industri.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat memuat data industri.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated') {
      fetchProfilIndustri();
    }
  }, [status]);

  const handleGetGps = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Browser tidak mendukung fitur GPS.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setSuccessMsg('Koordinat GPS lokasi saat ini berhasil diambil.');
      },
      () => {
        setErrorMsg('Gagal mengambil lokasi GPS. Pastikan izin lokasi diaktifkan.');
      }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (!name.trim()) {
      setErrorMsg('Nama Perusahaan wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/students/profil-industri', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          address: address.trim(),
          phone: phone.trim(),
          email: email.trim(),
          website: website.trim(),
          latitude: latitude.trim(),
          longitude: longitude.trim(),
          sector: sector.trim(),
          jobDescription: jobDescription.trim(),
          contactPerson: contactPerson.trim(),
          contactPersonPhone: contactPersonPhone.trim(),
          contactPersonEmail: contactPersonEmail.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        if (json.data) {
          setLastUpdatedByName(json.data.lastUpdatedByName || null);
          setLastUpdatedByRole(json.data.lastUpdatedByRole || null);
          setLastUpdatedAt(json.data.lastUpdatedAt || json.data.updatedAt || null);
        }
        setSuccessMsg(json.message || 'Profil & identitas industri berhasil diperbarui!');
      } else {
        setErrorMsg(json.error || 'Gagal memperbarui profil industri.');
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
        <p className="text-xs font-bold text-slate-400">Memuat data profil industri...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="space-y-1">
        <Link
          href="/dashboard/students"
          className="inline-flex items-center space-x-1.5 text-xs font-bold text-indigo-500 hover:text-indigo-400 mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Dashboard</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center space-x-2.5">
          <Building2 className="w-7 h-7 text-indigo-500" />
          <span>Profil Industri</span>
        </h1>
        <p className={`text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
          Perbaiki dan lengkapi identitas resmi perusahaan/instansi tempat Anda melaksanakan PKL (data awal berasal dari input Pokja).
        </p>
      </div>

      {!canEdit ? (
        <div
          className={`p-8 rounded-3xl border shadow-xl text-center space-y-4 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-extrabold">
            {isCertUploaded ? 'Menu Profil Industri Terkunci' : 'Menu Belum Tersedia'}
          </h2>
          <p className={`text-sm max-w-md mx-auto ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
            {isCertUploaded
              ? 'Menu Profil Industri telah dikunci secara otomatis karena Sertifikat Prakerin Anda sudah diunggah.'
              : 'Menu Profil Industri hanya muncul dan dapat diedit setelah Anda diterjunkan (Surat Penerjunan PKL diterbitkan).'}
          </p>
          <Link
            href="/dashboard/students"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Dashboard</span>
          </Link>
        </div>
      ) : (
        <>
          {/* Status Terakhir Diubah */}
          <div
            className={`px-5 py-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
              theme === 'dark' ? 'bg-slate-900/70 border-slate-800 text-slate-300' : 'bg-indigo-50/70 border-indigo-200/70 text-slate-700'
            }`}
          >
            <div className="flex items-center space-x-2">
              <UserCheck className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>
                Terakhir diubah oleh:{' '}
                <strong className="text-indigo-500">
                  {lastUpdatedByName ? `${lastUpdatedByName} (${lastUpdatedByRole || 'USER'})` : 'Input Awal Pokja'}
                </strong>
              </span>
            </div>
            {lastUpdatedAt && (
              <span className="text-[11px] text-slate-400 font-medium">
                {new Date(lastUpdatedAt).toLocaleString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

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
            className={`p-6 sm:p-8 rounded-3xl border shadow-xl space-y-6 ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            {/* 1. Identitas Umum Perusahaan */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2 border-b border-inherit pb-2.5">
                <Building2 className="w-4 h-4 text-indigo-500" />
                <h2 className="text-sm font-extrabold">1. Identitas Umum Perusahaan / Instansi</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Nama Perusahaan *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: PT Maju Teknologi Nusantara"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                      theme === 'dark'
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Jenis Industri</label>
                  <input
                    type="text"
                    list="industry-categories-list"
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    placeholder="Contoh: IT & Telekomunikasi / Otomotif / Manufaktur"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                      theme === 'dark'
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                  {categories.length > 0 && (
                    <datalist id="industry-categories-list">
                      {categories.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  )}
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <label className="block text-xs font-bold">Alamat Lengkap</label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <textarea
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Masukkan alamat lengkap perusahaan..."
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                        theme === 'dark'
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Telepon Perusahaan</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Contoh: (0283) 123456 / 0812..."
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                        theme === 'dark'
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Email Perusahaan</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Contoh: info@perusahaan.co.id"
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                        theme === 'dark'
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <label className="block text-xs font-bold">Website</label>
                  <div className="relative">
                    <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="Contoh: https://perusahaan.co.id"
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

            {/* 2. Koordinat & Deskripsi Pekerjaan */}
            <div className="space-y-4 pt-2 border-t border-inherit">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-inherit pb-2.5">
                <div className="flex items-center space-x-2">
                  <Compass className="w-4 h-4 text-indigo-500" />
                  <h2 className="text-sm font-extrabold">2. Titik Koordinat &amp; Deskripsi Pekerjaan</h2>
                </div>
                <button
                  type="button"
                  onClick={handleGetGps}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 inline-flex items-center space-x-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Ambil Koordinat GPS Saat Ini</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Latitude</label>
                  <input
                    type="text"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="Contoh: -6.932450"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                      theme === 'dark'
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Longitude</label>
                  <input
                    type="text"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="Contoh: 109.124560"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                      theme === 'dark'
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <label className="block text-xs font-bold">Deskripsi Pekerjaan</label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <textarea
                      rows={3}
                      value={jobDescription}
                      onChange={(e) => setJobDescription(e.target.value)}
                      placeholder="Jelaskan bidang kerja / aktivitas tugas siswa PKL di perusahaan ini..."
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

            {/* 3. Kontak Person */}
            <div className="space-y-4 pt-2 border-t border-inherit">
              <div className="flex items-center space-x-2 border-b border-inherit pb-2.5">
                <UserCheck className="w-4 h-4 text-indigo-500" />
                <h2 className="text-sm font-extrabold">3. Informasi Kontak Person Industri</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Nama Kontak Person</label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="Nama PIC / HRD"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                      theme === 'dark'
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Telepon Kontak Person</label>
                  <input
                    type="text"
                    value={contactPersonPhone}
                    onChange={(e) => setContactPersonPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                      theme === 'dark'
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Email Kontak Person</label>
                  <input
                    type="email"
                    value={contactPersonEmail}
                    onChange={(e) => setContactPersonEmail(e.target.value)}
                    placeholder="Contoh: hrd@perusahaan.co.id"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ${
                      theme === 'dark'
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-black shadow-lg shadow-indigo-600/30 flex items-center space-x-2 cursor-pointer transition-all"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{submitting ? 'Menyimpan...' : 'Simpan Perubahan Profil Industri'}</span>
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
