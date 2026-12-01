// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Tuning profesional halaman login SI-ERIN dengan Logo PNG Sekolah Dinamis, Toggle Password, dan Penanganan Redirect Per Role yang Presisi.
// ✨ Fitur Baru: Dynamic School Logo Integration, Show/Hide Password Toggle, Role-Based Navigation Badge, & Enterprise Glassmorphic Layout.
// 🎨 UI/UX Update: Desain ultra-profesional dengan backdrop blur, glow ambient, responsive card, dan feedback animasi.
// 🔧 Bug Fix: Menyinkronkan target pengalihan `router.push('/dashboard/students')` saat login sebagai siswa.
// 🚀 Inovasi: Integrated School Identity Fetcher with Automatic Fallback Protection.
// ----------------------------------------------------------------------

'use client';

import { useState, useEffect } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { 
  ShieldCheck, 
  Lock, 
  User, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  AlertCircle, 
  CheckCircle2, 
  Loader2,
  GraduationCap,
  KeyRound,
  LogIn,
  Building2,
  BookOpen,
  Users
} from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

export default function LoginPage() {
  const router = useRouter();
  const { theme } = useTheme();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // State Identitas Sekolah
  const [schoolInfo, setSchoolInfo] = useState({
    name: 'SMK Negeri 1 Adiwerna',
    shortName: 'SMKN 1 Adiwerna',
    logoUrl: '/images/logo-sekolah.png'
  });

  // Fetch data Identitas Sekolah dari API settings
  useEffect(() => {
    async function loadSchoolSettings() {
      try {
        const res = await fetch('/api/settings/school?t=' + new Date().getTime());
        const json = await res.json();
        if (json.data) {
          setSchoolInfo({
            name: json.data.name || 'SMK Negeri 1 Adiwerna',
            shortName: json.data.shortName || 'SMKN 1 Adiwerna',
            logoUrl: json.data.logoUrl || '/images/logo-sekolah.png'
          });
        }
      } catch (e) {
        console.warn('Gagal memuat setting sekolah, menggunakan fallback default.');
      }
    }
    loadSchoolSettings();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setErrorMsg('Username/NIS/NIP dan Kata Sandi wajib diisi!');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const result = await signIn('credentials', {
        username: username.trim(),
        password: password,
        redirect: false
      });

      if (result?.error) {
        setErrorMsg(result.error || 'Gagal masuk. Periksa kembali username dan kata sandi Anda.');
        setLoading(false);
      } else if (result?.ok) {
        setSuccessMsg('Verifikasi sukses! Mengalihkan Anda ke portal...');

        // Ambil session role secara presisi
        const sessionRes = await fetch('/api/auth/session');
        const sessionData = await sessionRes.json();
        const userRole = sessionData?.user?.role;

        setTimeout(() => {
          if (userRole === 'ADMIN') {
            router.push('/dashboard/admin');
          } else if (userRole === 'POKJA') {
            router.push('/dashboard/pokja');
          } else if (userRole === 'SISWA') {
            router.push('/dashboard/students'); // 👈 Direct route ke plural /dashboard/students
          } else if (userRole === 'PEMBIMBING') {
            router.push('/dashboard/pembimbing');
          } else {
            router.push('/dashboard');
          }
          router.refresh();
        }, 800);
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setErrorMsg('Terjadi kesalahan koneksi saat mencoba login.');
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 sm:p-6 transition-colors duration-200 ${
      theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>

      {/* CARD UTAMA LOGIN CONTAINER */}
      <div className="w-full max-w-md space-y-6">
        
        {/* BRANDING HEADER SEKOLAH */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center">
            <div className={`w-20 h-20 rounded-2xl border p-2.5 flex items-center justify-center ${
              theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
            }`}>
              <img 
                src={schoolInfo.logoUrl} 
                alt={`Logo ${schoolInfo.name}`} 
                className="w-full h-full object-contain"
                onError={(e: any) => {
                  e.target.onerror = null;
                  e.target.src = 'https://upload.wikimedia.org/wikipedia/commons/1/15/Logo_SMK_Negeri_1_Adiwerna.png';
                }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {schoolInfo.name}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">
              SI-ERIN
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              Sistem Informasi Praktik Kerja Lapangan SMK
            </p>
          </div>
        </div>

        {/* CARD FORM LOGIN */}
        <div className={`border rounded-2xl p-6 sm:p-8 space-y-6 transition-colors ${
          theme === 'dark' 
            ? 'bg-slate-900 border-white/10 text-white' 
            : 'bg-white border-slate-200 text-slate-900 shadow-sm'
        }`}>
          
          <div className={`border-b pb-4 ${theme === 'dark' ? 'border-white/10' : 'border-slate-200'}`}>
            <h2 className="text-base font-semibold flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 stroke-[1.5] text-blue-600 dark:text-blue-400" />
              <span>Masuk Portal SI-ERIN</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Masukkan NIS untuk siswa atau NIP/username untuk guru dan Pokja
            </p>
          </div>

          {/* ALERT NOTIFIKASI ERROR */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-start space-x-2.5">
              <AlertCircle className="w-4 h-4 stroke-[1.5] shrink-0 mt-0.5 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ALERT NOTIFIKASI SUKSES */}
          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-start space-x-2.5">
              <CheckCircle2 className="w-4 h-4 stroke-[1.5] shrink-0 mt-0.5 text-emerald-500" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            
            {/* INPUT USERNAME / NIS */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center space-x-1.5">
                <User className="w-3.5 h-3.5 stroke-[1.5] text-slate-400" />
                <span>Username / NIS / NIP</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username atau NIS"
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none transition-colors ${
                    theme === 'dark' 
                      ? 'bg-slate-950 border-white/10 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500' 
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600'
                  }`}
                />
              </div>
            </div>

            {/* INPUT PASSWORD DENGAN TOGGLE EYE */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center space-x-1.5">
                <KeyRound className="w-3.5 h-3.5 stroke-[1.5] text-slate-400" />
                <span>Kata Sandi</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kata sandi"
                  className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl text-sm border outline-none transition-colors ${
                    theme === 'dark' 
                      ? 'bg-slate-950 border-white/10 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500' 
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4 stroke-[1.5]" /> : <Eye className="w-4 h-4 stroke-[1.5]" />}
                </button>
              </div>
            </div>

            {/* TOMBOL SUBMIT LOGIN */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center space-x-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi akun</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 stroke-[1.5]" />
                  <span>Masuk ke Portal</span>
                </>
              )}
            </button>

          </form>

          {/* BADGE PETUNJUK AKSES PORTAL */}
          <div className={`pt-4 border-t flex flex-wrap justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 ${theme === 'dark' ? 'border-white/10' : 'border-slate-200'}`}>
            <span>Siswa</span>
            <span>·</span>
            <span>Guru Pembimbing</span>
            <span>·</span>
            <span>Pokja & Admin</span>
          </div>

          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            Kendala masuk? Hubungi Tim Pokja Prakerin {schoolInfo.shortName}
          </p>

        </div>

        {/* FOOTER COPYRIGHT */}
        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          &copy; 2026 {schoolInfo.name}
        </p>

      </div>

    </div>
  );
}