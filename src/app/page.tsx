// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Relayout Landing Page (/) dengan desain modern bersih (tanpa ambient purple blur/gradient text), memperbaiki literal markdown ** dan kelas CSS yang rusak.
// ✨ Fitur Baru: Hero Split Asimetris dengan Kartu Identitas Sekolah & Ringkasan Alur PKL Terintegrasi.
// ----------------------------------------------------------------------

'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  GraduationCap,
  ShieldCheck,
  Building2,
  ArrowRight,
  LogIn,
  LayoutDashboard,
  BookOpen,
  Award,
  MapPin,
  Phone,
  Mail,
  Sun,
  Moon,
  ChevronRight,
  Shield,
  CheckCircle2
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

export default function LandingPage() {
  const { data: session, status } = useSession();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const [schoolInfo, setSchoolInfo] = useState({
    name: 'SMK Negeri 1 Adiwerna',
    shortName: 'SMKN 1 Adiwerna',
    logoUrl: '/images/logo-sekolah.png',
    address: 'Jl. Raya Adiwerna No. 15, Kabupaten Tegal',
    phone: '(0283) 442192',
    email: 'info@smkn1adiwerna.sch.id',
    headmaster: 'Drs. Joko Purnomo, M.Pd.',
    headmasterNip: '196805121994031004',
    accreditation: 'A (Unggul)'
  });

  useEffect(() => {
    async function loadSchoolSettings() {
      try {
        const res = await fetch('/api/settings/school?t=' + Date.now());
        const json = await res.json();
        if (json.data) {
          setSchoolInfo({
            name: json.data.name || 'SMK Negeri 1 Adiwerna',
            shortName: json.data.shortName || 'SMKN 1 Adiwerna',
            logoUrl: json.data.logoUrl || '/images/logo-sekolah.png',
            address: json.data.address || 'Jl. Raya Adiwerna No. 15, Kabupaten Tegal',
            phone: json.data.phone || '(0283) 442192',
            email: json.data.email || 'info@smkn1adiwerna.sch.id',
            headmaster: json.data.headmaster || 'Drs. Joko Purnomo, M.Pd.',
            headmasterNip: json.data.headmasterNip || '196805121994031004',
            accreditation: json.data.accreditation || 'A (Unggul)'
          });
        }
      } catch {
        console.warn('Gagal memuat identitas sekolah dari database, menggunakan fallback SMKN 1 Adiwerna.');
      }
    }
    loadSchoolSettings();
  }, []);

  const getUserDashboardRoute = () => {
    if (!session?.user) return '/login';
    const role = (session.user as any)?.role;
    if (role === 'ADMIN' || role === 'SUPER_ADMIN') return '/dashboard/admin';
    if (role === 'POKJA' || role === 'TIM_POKJA') return '/dashboard/pokja';
    if (role === 'PEMBIMBING' || role === 'TEACHER') return '/dashboard/pembimbing';
    if (role === 'SISWA' || role === 'STUDENT') return '/dashboard/students';
    return '/dashboard';
  };

  const pageBg = isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900';
  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const subSurface = isDark
    ? 'bg-slate-950/70 border-slate-800'
    : 'bg-slate-50 border-slate-200';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-600';
  const subtleBorder = isDark ? 'border-slate-800' : 'border-slate-200';

  const roles = [
    {
      title: 'Siswa PKL',
      desc: 'Pengajuan tempat PKL, melihat teman kelompok, cetak surat tugas, dan pembaruan berkas CV/BPJS.',
      badge: 'Login NIS / Password',
      icon: GraduationCap,
      iconBg: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
      accentText: 'text-blue-500'
    },
    {
      title: 'Guru Pembimbing',
      desc: 'Monitoring siswa bimbingan di industri, rekap jam bimbingan, TP siswa, dan verifikasi nilai ujian.',
      badge: 'Login NIP / Password',
      icon: BookOpen,
      iconBg: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
      accentText: 'text-emerald-500'
    },
    {
      title: 'Tim Pokja Hubin',
      desc: 'Verifikasi pengajuan PKL, kelola kuota mitra DUDI, manajemen periode, dan alokasi jam bimbingan.',
      badge: 'Akses Manajemen Pokja',
      icon: Building2,
      iconBg: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
      accentText: 'text-amber-500'
    },
    {
      title: 'Administrator',
      desc: 'Pengaturan identitas & logo sekolah, impor master data CSV, manajemen akun, dan sinkronisasi tahun ajaran.',
      badge: 'Kontrol Sistem Penuh',
      icon: ShieldCheck,
      iconBg: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
      accentText: isDark ? 'text-slate-300' : 'text-slate-700'
    }
  ];

  const workflows = [
    {
      step: '01',
      title: 'Pengajuan Online & Mandiri',
      desc: 'Siswa mengajukan lokasi PKL mitra DUDI secara cepat melalui portal dengan pengecekan kuota langsung.',
      accent: 'bg-blue-600 text-white'
    },
    {
      step: '02',
      title: 'Verifikasi Berjenjang Pokja',
      desc: 'Tim Pokja memverifikasi berkas, menerbitkan Surat Tugas resmi, dan merekap Surat Balasan dari industri.',
      accent: 'bg-emerald-600 text-white'
    },
    {
      step: '03',
      title: 'Monitoring Pembimbing & Nilai',
      desc: 'Guru pembimbing memantau progres penarikan, mengisi TP siswa, nilai ujian, dan alokasi jam bimbingan.',
      accent: 'bg-amber-600 text-white'
    }
  ];

  return (
    <div className={`min-h-screen transition-colors duration-200 font-sans relative overflow-x-hidden ${pageBg}`}>
      {/* Subtle architectural grid background */}
      <div
        className={`absolute inset-0 pointer-events-none opacity-[0.035] ${
          isDark
            ? 'bg-[radial-gradient(#ffffff_1px,transparent_1px)]'
            : 'bg-[radial-gradient(#0f172a_1px,transparent_1px)]'
        } [background-size:24px_24px]`}
      />

      {/* Sticky Top Navbar */}
      <header className={`sticky top-0 z-50 border-b backdrop-blur-md transition-colors ${
        isDark ? 'bg-slate-950/85 border-slate-800/80' : 'bg-white/85 border-slate-200/80'
      }`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl border p-1.5 flex items-center justify-center shrink-0 ${
              isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <img
                src={schoolInfo.logoUrl}
                alt={`Logo ${schoolInfo.name}`}
                className="max-w-full max-h-full object-contain"
                onError={(e: any) => {
                  e.target.onerror = null;
                  e.target.src = 'https://upload.wikimedia.org/wikipedia/commons/1/15/Logo_SMK_Negeri_1_Adiwerna.png';
                }}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-base tracking-tight leading-none">
                  SI-<span className="text-emerald-500">ERIN</span>
                </span>
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                  isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}>
                  Portal PKL
                </span>
              </div>
              <p className={`text-xs truncate max-w-[180px] sm:max-w-xs mt-0.5 ${mutedText}`}>
                {schoolInfo.name}
              </p>
            </div>
          </Link>

          <nav className={`hidden md:flex items-center gap-6 text-xs font-medium ${mutedText}`}>
            <a href="#peran" className="hover:text-emerald-500 transition-colors">Akses Pengguna</a>
            <a href="#fitur" className="hover:text-emerald-500 transition-colors">Alur Kerja</a>
            <a href="#kontak" className="hover:text-emerald-500 transition-colors">Kontak</a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-slate-900 border-slate-800 text-amber-400 hover:bg-slate-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
              title="Ganti Mode Tampilan"
              aria-label="Ganti Mode Tampilan"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {status === 'authenticated' ? (
              <Link
                href={getUserDashboardRoute()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-2 transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden sm:inline">Buka Dashboard</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-2 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk Portal</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section (Split 12-Col Layout) */}
      <section className="px-4 sm:px-6 pt-12 pb-16 sm:pt-16 sm:pb-20 relative z-10">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Headline & CTA */}
          <div className="lg:col-span-7 space-y-6">
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold ${
              isDark
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}>
              <Award className="w-3.5 h-3.5 text-emerald-500" />
              <span>Akreditasi {schoolInfo.accreditation} · {schoolInfo.shortName}</span>
            </div>

            <div className="space-y-4">
              <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.15]">
                Sistem Informasi Praktik Kerja Lapangan{' '}
                <span className="text-emerald-500">Digital &amp; Terintegrasi</span>
              </h1>
              <p className={`text-sm sm:text-base max-w-2xl leading-relaxed ${mutedText}`}>
                Portal resmi pengelolaan Praktik Kerja Lapangan (PKL/Prakerin){' '}
                <strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>
                  {schoolInfo.name}
                </strong>
                . Menghubungkan Siswa, Guru Pembimbing, Tim Pokja, dan Mitra Industri DUDI secara akurat dan transparan.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              {status === 'authenticated' ? (
                <Link
                  href={getUserDashboardRoute()}
                  className="px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Masuk ke Dashboard Saya</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Masuk ke Portal SI-ERIN</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}

              <a
                href="#fitur"
                className={`px-6 py-3.5 rounded-xl border font-semibold text-sm transition-colors flex items-center justify-center gap-2 ${
                  isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>Lihat Alur Kerja</span>
                <ChevronRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Right: Structured School Identity & Portal Summary Card */}
          <div className="lg:col-span-5">
            <div className={`rounded-2xl border p-6 space-y-5 ${cardSurface}`}>
              <div className="flex items-center gap-4">
                <div className={`w-16 h-16 rounded-2xl border p-2.5 flex items-center justify-center shrink-0 ${subSurface}`}>
                  <img
                    src={schoolInfo.logoUrl}
                    alt={`Logo ${schoolInfo.name}`}
                    className="max-w-full max-h-full object-contain"
                    onError={(e: any) => {
                      e.target.onerror = null;
                      e.target.src = 'https://upload.wikimedia.org/wikipedia/commons/1/15/Logo_SMK_Negeri_1_Adiwerna.png';
                    }}
                  />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-emerald-500">Instansi Penyelenggara</span>
                  <h2 className="text-base font-semibold truncate">{schoolInfo.name}</h2>
                  <p className={`text-xs flex items-center gap-1 mt-0.5 truncate ${mutedText}`}>
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span className="truncate">{schoolInfo.address}</span>
                  </p>
                </div>
              </div>

              <div className={`rounded-xl border p-4 space-y-2.5 text-xs ${subSurface}`}>
                <div className="font-semibold">Layanan Terpadu dalam Satu Portal</div>
                {[
                  'Pengajuan tempat PKL & cek kuota DUDI',
                  'Penerbitan surat tugas, pengantaran & penarikan',
                  'Monitoring pembimbing, TP siswa & nilai ujian'
                ].map(item => (
                  <div key={item} className={`flex items-center gap-2 ${mutedText}`}>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className={`pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs ${subtleBorder} ${mutedText}`}>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-blue-500" />
                  <span>{schoolInfo.phone}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-blue-500" />
                  <span>{schoolInfo.email}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Role Access Cards */}
      <section id="peran" className={`px-4 sm:px-6 py-14 relative z-10 border-t ${subtleBorder}`}>
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-emerald-500">Hak Akses Terintegrasi</span>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">Akses Pengguna SI-ERIN</h2>
            </div>
            <p className={`text-xs sm:text-sm max-w-md ${mutedText}`}>
              Pembagian portal sesuai peran dalam ekosistem PKL sekolah dan mitra industri.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {roles.map(role => {
              const Icon = role.icon;
              return (
                <Link
                  key={role.title}
                  href={status === 'authenticated' ? getUserDashboardRoute() : '/login'}
                  className={`p-5 rounded-2xl border space-y-4 flex flex-col justify-between transition-colors ${cardSurface} ${
                    isDark ? 'hover:border-slate-700' : 'hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-3">
                    <div className={`p-3 rounded-xl border w-fit ${role.iconBg}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold">{role.title}</h3>
                      <p className={`text-xs leading-relaxed ${mutedText}`}>{role.desc}</p>
                    </div>
                  </div>
                  <div className={`pt-3 border-t flex items-center justify-between text-xs font-semibold ${subtleBorder} ${role.accentText}`}>
                    <span>{role.badge}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Workflow Highlights */}
      <section id="fitur" className={`px-4 sm:px-6 py-14 relative z-10 border-t ${subtleBorder} ${
        isDark ? 'bg-slate-900/40' : 'bg-white/60'
      }`}>
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-emerald-500">Fitur Unggulan</span>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">Alur Kerja Praktis &amp; Transparan</h2>
            <p className={`text-xs sm:text-sm max-w-xl ${mutedText}`}>
              Meminimalkan administrasi manual dengan alur verifikasi digital yang terdokumentasi.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {workflows.map(wf => (
              <div key={wf.step} className={`p-6 rounded-2xl border space-y-3 ${cardSurface}`}>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-semibold text-sm tabular-nums ${wf.accent}`}>
                  {wf.step}
                </div>
                <h3 className="text-base font-semibold">{wf.title}</h3>
                <p className={`text-xs leading-relaxed ${mutedText}`}>{wf.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="kontak" className={`border-t relative z-10 ${
        isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-900 text-slate-300 border-slate-800'
      }`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-6 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700 p-1.5 flex items-center justify-center">
                  <img
                    src={schoolInfo.logoUrl}
                    alt="Logo Sekolah"
                    className="max-w-full max-h-full object-contain"
                    onError={(e: any) => {
                      e.target.onerror = null;
                      e.target.src = 'https://upload.wikimedia.org/wikipedia/commons/1/15/Logo_SMK_Negeri_1_Adiwerna.png';
                    }}
                  />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">{schoolInfo.name}</h3>
                  <p className="text-xs font-medium text-emerald-400">SI-ERIN · Sistem Informasi Prakerin</p>
                </div>
              </div>
              <p className="text-xs text-slate-400 max-w-md leading-relaxed">
                {schoolInfo.address}
              </p>
            </div>

            <div className="md:col-span-6 space-y-2 text-xs">
              <h4 className="text-xs font-semibold text-white">Kontak Resmi Sekolah</h4>
              <p className="flex items-center gap-2 text-slate-400">
                <Phone className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>{schoolInfo.phone}</span>
              </p>
              <p className="flex items-center gap-2 text-slate-400">
                <Mail className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>{schoolInfo.email}</span>
              </p>
              <p className="flex items-center gap-2 text-slate-400 pt-1">
                <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  Kepala Sekolah: <strong className="text-slate-200">{schoolInfo.headmaster}</strong> (NIP: {schoolInfo.headmasterNip})
                </span>
              </p>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-500 gap-2">
            <p>&copy; 2026 {schoolInfo.name}. All rights reserved.</p>
            <p className="font-medium text-slate-400">Powered by Tekad Dev {schoolInfo.shortName}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
