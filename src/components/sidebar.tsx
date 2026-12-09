// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: Menghapus kelompok menu "Manajemen Persuratan PKL" dari navigasi Tim Pokja (`pokjaGroups`).
// ✨ Fitur Baru:
//    - Streamlined Pokja Workflow (Tim Pokja berfokus penuh pada Verifikasi, Pengelompokan, Pembimbing, dan Parameter Mitra).
//    - Menu persuratan tetap aktif & fokus pada role Tata Usaha & Admin.
//    - Pengaturan Akun & Password universal tetap tersedia untuk seluruh role.
// 🎨 UI/UX Update: Tampilan sidebar Pokja yang sangat ringkas, bersih, dan efisien.
// 🔧 Bug Fix: Mengeliminasi tumpang tindih tanggung jawab persuratan antara Pokja dan Tata Usaha.
// 🚀 Inovasi: Role-Focused Clean Navigation Suite for Pokja SI-ERIN.
// ----------------------------------------------------------------------

'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Users, 
  LogOut, 
  X, 
  UserCog, 
  Send, 
  Sun, 
  Moon, 
  Database, 
  FileSpreadsheet, 
  Building2,
  Briefcase,
  Layers,
  ChevronLeft,
  UserCheck,
  Calendar,
  UploadCloud,
  Clock,
  Building,
  BarChart3,
  ShieldAlert,
  FileText,
  BookOpen,
  Truck,
  Search,
  Award,
  Camera,
  ShieldCheck,
  Settings,
  GraduationCap,
  ClipboardCheck,
  MessageSquare,
  Key
} from 'lucide-react';
import { signOut, useSession } from 'next-auth/react';
import { useTheme } from '@/app/theme-provider';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  isCollapsed?: boolean;
  setIsCollapsed?: (collapsed: boolean) => void;
}

interface MenuItem {
  name: string;
  href: string;
  icon: any;
  matchPaths?: string[];
}

interface MenuGroup {
  groupLabel?: string;
  items: MenuItem[];
}

export default function Sidebar({ isOpen, setIsOpen, isCollapsed = false, setIsCollapsed }: SidebarProps) {
  const pathname = usePathname();
  
  const sessionState = useSession();
  const session = sessionState?.data;
  const status = sessionState?.status || 'loading';
  const update = sessionState?.update;

  const { theme, toggleTheme } = useTheme();
  
  const [mounted, setMounted] = useState(false);
  const [isClassAllowedPkl, setIsClassAllowedPkl] = useState(true);

  const rawRole = (session?.user as any)?.role || 'SISWA';
  const userRole = String(rawRole).toUpperCase().trim();
  const userClassName = (session?.user as any)?.className;
  
  const [isStudentAccepted, setIsStudentAccepted] = useState(false);
  const [hasActivePlacement, setHasActivePlacement] = useState(false);
  const [canEditProfilIndustri, setCanEditProfilIndustri] = useState(false);
  const [hasSuratPenarikan, setHasSuratPenarikan] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (userRole === 'SISWA') {
      if (userClassName) {
        fetch(`/api/students/permission?className=${encodeURIComponent(userClassName)}`)
          .then(res => res.json())
          .then(data => {
            if (data && data.success) {
              setIsClassAllowedPkl(data.isAllowedPkl);
            }
          })
          .catch(err => console.error('Error fetching class permission:', err));
      }
      
      // Cek status penempatan untuk memunculkan menu Lengkapi Data Industri, Profil Industri, Pelaksanaan PKL, Upload Foto, & Upload Sertifikat
      fetch('/api/students/apply')
        .then(res => res.json())
        .then(resData => {
          if (resData && resData.success && resData.data && resData.data.activePlacement) {
            const pl = resData.data.activePlacement;
            const st = String(pl.status || '').toUpperCase().trim();
            setHasActivePlacement(true);
            if (st === 'DISETUJUI_INDUSTRI' || st === 'PEMBUATAN_SURAT' || st === 'SURAT_DITERBITKAN') {
              setIsStudentAccepted(true);
            }
            const isDiterjunkan = Boolean(
              (pl.suratPengantaranUrl && String(pl.suratPengantaranUrl).trim() !== '') ||
              (pl.suratPenarikanUrl && String(pl.suratPenarikanUrl).trim() !== '') ||
              ['PENGANTARAN_DITERBITKAN', 'PENERJUNAN_DITERBITKAN', 'REQUEST_PENARIKAN', 'MENUNGGU_PENARIKAN', 'PENARIKAN_DITERBITKAN', 'TELAH_DITARIK', 'COMPLETED', 'SELESAI_PKL'].includes(st)
            );
            const isCertUploaded = Boolean(
              pl.sertifikatPdfUrl || (pl.sertifikatDepanUrl && pl.sertifikatBelakangUrl)
            );
            setCanEditProfilIndustri(isDiterjunkan && !isCertUploaded);

            if (
              (pl.suratPenarikanUrl && String(pl.suratPenarikanUrl).trim() !== '') ||
              ['PENARIKAN_DITERBITKAN', 'TELAH_DITARIK', 'COMPLETED', 'SELESAI_PKL', 'MENUNGGU_PENARIKAN'].includes(st)
            ) {
              setHasSuratPenarikan(true);
            }
          }
        })
        .catch(err => console.error('Error fetching student apply status:', err));
    }
  }, [userRole, userClassName]);

  // ----------------------------------------------------------------------
  // 1. SUBMENU MODUL PERSURATAN (KHUSUS TATA USAHA & ADMIN)
  // ----------------------------------------------------------------------
  const persuratanMenuItems: MenuItem[] = [
    { name: 'Surat Permohonan', href: '/dashboard/persuratan/permohonan', icon: FileText },
    { name: 'Surat Penerjunan', href: '/dashboard/persuratan/penerjunan', icon: Truck },
    { name: 'Surat Tugas & SPPD', href: '/dashboard/persuratan/sppd', icon: Search },
    { name: 'Surat Penarikan', href: '/dashboard/persuratan/penarikan', icon: Award },
    
    
  ];

  const pembimbingBimbinganGroup: MenuGroup = {
    groupLabel: 'Bimbingan & Penugasan',
    items: [
      {
        name: 'Siswa Bimbingan',
        href: '/dashboard/pembimbing',
        icon: Users,
        matchPaths: ['/dashboard/pembimbing/siswa'],
      },
      { name: 'TP Siswa', href: '/dashboard/pembimbing/tp-siswa', icon: BookOpen },
      { name: 'Nilai Ujian & Kehadiran', href: '/dashboard/pembimbing/penilaian', icon: Award },
      { name: 'Tugas Monitoring & SPPD', href: '/dashboard/pembimbing/penugasan', icon: ClipboardCheck },
    ]
  };

  // ----------------------------------------------------------------------
  // 2. NAVIGASI MENU TIM POKJA PRAKERIN (STREAMLINED - TANPA MANAJEMEN PERSURATAN)
  // ----------------------------------------------------------------------
  const pokjaGroups: MenuGroup[] = [
    {
      groupLabel: 'Utama & Pelaporan',
      items: [
        { name: 'Dashboard Pokja', href: '/dashboard', icon: LayoutDashboard },
        {
          name: 'Rekapitulasi & Nilai',
          href: '/dashboard/pokja/rekap-kelas',
          icon: FileSpreadsheet,
          matchPaths: ['/dashboard/pokja/rekap-kelas', '/dashboard/pokja/nilai', '/dashboard/pokja/analytics'],
        },
      ],
    },
    {
      groupLabel: 'Operasional PKL',
      items: [
        { name: 'Verifikasi Pengajuan', href: '/dashboard/pokja/verifikasi', icon: UserCheck },
        {
          name: 'Kelompok & Penempatan',
          href: '/dashboard/pokja/kelompok',
          icon: Users,
          matchPaths: ['/dashboard/pokja/kelompok', '/dashboard/pokja/placements'],
        },
        {
          name: 'Guru Pembimbing',
          href: '/dashboard/pokja/pembimbing',
          icon: UserCheck,
          matchPaths: ['/dashboard/pokja/pembimbing'],
        },
        {
          name: 'Manajemen Jam & Periode PKL',
          href: '/dashboard/pokja/periods',
          icon: Calendar,
          matchPaths: ['/dashboard/pokja/periods', '/dashboard/pokja/hours'],
        },
        { name: 'Monitoring & SPPD', href: '/dashboard/pokja/monitoring', icon: ClipboardCheck },
        { name: 'Perizinan Kegiatan', href: '/dashboard/pokja/events', icon: Clock },
      ],
    },
    pembimbingBimbinganGroup,
    {
      groupLabel: 'Master Data & Pengaturan',
      items: [
        {
          name: 'Industri Mitra PKL',
          href: '/dashboard/pokja/industries',
          icon: Building2,
          matchPaths: ['/dashboard/pokja/industries', '/dashboard/pokja/categories'],
        },
        {
          name: 'Data Siswa & Kelas',
          href: '/dashboard/pokja/students',
          icon: GraduationCap,
          matchPaths: ['/dashboard/pokja/students', '/dashboard/pokja/classes'],
        },
        {
          name: 'Pengaturan Akun & Password',
          href: '/dashboard/settings',
          icon: Settings,
        },
      ],
    },
  ];

  // ----------------------------------------------------------------------
  // 3. NAVIGASI MENU SISWA
  // ----------------------------------------------------------------------
  const studentGroups: MenuGroup[] = [
    {
      groupLabel: 'Utama',
      items: [
        { name: 'Dashboard Overview', href: '/dashboard', icon: LayoutDashboard },
        ...(isClassAllowedPkl ? [
          { name: 'Pengajuan Tempat PKL', href: '/dashboard/students/pengajuan', icon: Send }
        ] : []),
        ...(isStudentAccepted ? [
          { name: 'Lengkapi Data Industri', href: '/dashboard/students/industry-edit', icon: Building2 }
        ] : []),
        ...(canEditProfilIndustri ? [
          { name: 'Profil Industri', href: '/dashboard/students/profil-industri', icon: Building2 }
        ] : []),
        { name: 'Teman Satu Kelompok', href: '/dashboard/students/kelompok', icon: Users },
        { name: 'Dokumen Persuratan', href: '/dashboard/students/surat-izin', icon: FileText },
        ...(hasActivePlacement ? [
          { name: 'Pelaksanaan PKL', href: '/dashboard/students/pelaksanaan', icon: Briefcase },
          { name: 'Upload Foto Kegiatan', href: '/dashboard/students/foto-kegiatan', icon: Camera }
        ] : []),
        ...(hasSuratPenarikan ? [
          { name: 'Upload Portofolio', href: '/dashboard/students/sertifikat', icon: Award }
        ] : []),
      ]
    },
    {
      groupLabel: 'Akun & Keamanan',
      items: [
        { name: 'Update Profil Siswa', href: '/dashboard/students/profile', icon: UserCog },
        { name: 'Pengaturan Kata Sandi', href: '/dashboard/settings', icon: Settings },
      ]
    }
  ];

  // ----------------------------------------------------------------------
  // 4. NAVIGASI TERKELOMPOK TATA USAHA (TU) - FOKUS PERSURATAN & ANALYTICS
  // ----------------------------------------------------------------------
  const tataUsahaGroups: MenuGroup[] = [
    {
      groupLabel: 'Menu Utama',
      items: [
        { name: 'Dashboard Utama', href: '/dashboard', icon: LayoutDashboard },
      ]
    },
    {
      groupLabel: 'Manajemen Persuratan PKL',
      items: [
        { name: 'Surat Permohonan', href: '/dashboard/persuratan/permohonan', icon: FileText },
        { name: 'Surat Penerjunan', href: '/dashboard/persuratan/penerjunan', icon: Truck },
        { name: 'Surat Tugas & SPPD', href: '/dashboard/persuratan/sppd', icon: Search },
        { name: 'Surat Penarikan', href: '/dashboard/persuratan/penarikan', icon: Award },
      ]
    },
    {
      groupLabel: 'Pengaturan Akun',
      items: [
        { name: 'Ubah Sandi & Profil', href: '/dashboard/settings', icon: Settings },
      ]
    }
  ];

  // ----------------------------------------------------------------------
  // 5. NAVIGASI MENU GURU PEMBIMBING
  // ----------------------------------------------------------------------
  const pembimbingGroups: MenuGroup[] = [
    pembimbingBimbinganGroup,
    {
      groupLabel: 'Akun Saya',
      items: [
        { name: 'Pengaturan Akun & Password', href: '/dashboard/settings', icon: Settings },
      ]
    }
  ];

  // ----------------------------------------------------------------------
  // 6. NAVIGASI MENU ADMINISTRATOR
  // ----------------------------------------------------------------------
  const adminGroups: MenuGroup[] = [
    {
      groupLabel: 'Sistem & Konfigurasi',
      items: [
        { name: 'Dashboard Utama', href: '/dashboard', icon: LayoutDashboard },
        {
          name: 'Master Data & Kelas',
          href: '/dashboard/admin/master',
          icon: Database,
          matchPaths: ['/dashboard/admin/master', '/dashboard/admin/departments'],
        },
        {
          name: 'Pengaturan & Integrasi',
          href: '/dashboard/admin/settings/school',
          icon: Building,
          matchPaths: [
            '/dashboard/admin/settings/school',
            '/dashboard/admin/settings/whatsapp',
            '/dashboard/admin/settings/api-key',
          ],
        },
      ]
    },
    {
      groupLabel: 'Manajemen Persuratan PKL',
      items: [
        { name: 'Analytics Persuratan TU', href: '/dashboard/tata-usaha', icon: ShieldCheck },
        ...persuratanMenuItems,
      ]
    },
    {
      groupLabel: 'Pengguna, Siswa & Industri',
      items: [
        {
          name: 'Kelola Pengguna & Guru',
          href: '/dashboard/admin/users',
          icon: Users,
          matchPaths: ['/dashboard/admin/users', '/dashboard/admin/teachers'],
        },
        {
          name: 'Import & Reset Siswa',
          href: '/dashboard/admin/students/import',
          icon: FileSpreadsheet,
          matchPaths: ['/dashboard/admin/students/import', '/dashboard/admin/students/reset'],
        },
        { name: 'Industri Mitra (Read-Only)', href: '/dashboard/admin/industries', icon: Building2 },
      ]
    },
    {
      groupLabel: 'Keamanan, Backup & Akun',
      items: [
        {
          name: 'Backup & Audit Keamanan',
          href: '/dashboard/admin/backup',
          icon: UploadCloud,
          matchPaths: ['/dashboard/admin/backup', '/dashboard/admin/audit-logs'],
        },
        { name: 'Pengaturan Akun & Password', href: '/dashboard/settings', icon: Settings },
      ]
    }
  ];

  // SELEKSI GRUP MENU BERDASARKAN ROLE USER
  let menuGroups = studentGroups;

  if (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') {
    menuGroups = adminGroups;
  } else if (userRole === 'POKJA' || userRole === 'TIM_POKJA') {
    menuGroups = pokjaGroups;
  } else if (userRole === 'TATA_USAHA' || userRole === 'TU' || userRole === 'TATAUSAHA') {
    menuGroups = tataUsahaGroups;
  } else if (userRole === 'PEMBIMBING' || userRole === 'GURU' || userRole === 'TEACHER' || userRole === 'GURUPMB') {
    menuGroups = pembimbingGroups;
  }

  return (
    <>
      {/* MOBILE BACKDROP */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[99998] lg:hidden cursor-pointer transition-opacity"
        ></div>
      )}

      {/* SIDEBAR MAIN CONTAINER */}
      <aside
        className={`fixed inset-y-0 left-0 z-[99999] border-r flex flex-col justify-between transition-[width,transform] duration-200 ease-out pointer-events-auto ${
          isCollapsed ? 'w-20' : 'w-64'
        } ${
          theme === 'dark'
            ? 'bg-slate-950 border-white/10 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        } ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* SIDEBAR HEADER */}
        <div className={`h-14 px-4 border-b flex items-center justify-between shrink-0 ${
          theme === 'dark' ? 'border-white/10' : 'border-slate-200'
        }`}>
          <Link 
            href="/dashboard"
            onClick={() => setIsOpen(false)}
            className="flex items-center space-x-2.5 cursor-pointer overflow-hidden"
          >
            <div className="bg-blue-600 text-white w-8 h-8 rounded-lg font-semibold text-xs flex items-center justify-center shrink-0">
              SI
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <h1 className={`font-semibold text-sm leading-tight ${
                  theme === 'dark' ? 'text-white' : 'text-slate-900'
                }`}>
                  SI-ERIN
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                  Prakerin SMK
                </p>
              </div>
            )}
          </Link>

          <div className="flex items-center space-x-1">
            {setIsCollapsed && (
              <button
                type="button"
                onClick={() => setIsCollapsed(!isCollapsed)}
                className={`hidden lg:flex p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-900'
                }`}
                title={isCollapsed ? "Buka Sidebar" : "Sembunyikan Sidebar"}
              >
                <ChevronLeft className={`w-4 h-4 stroke-[1.5] transition-transform ${isCollapsed ? 'rotate-180' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className={`lg:hidden p-1.5 rounded-lg border transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-900'
              }`}
            >
              <X className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {/* SIDEBAR SCROLLABLE CONTENT */}
        <div className="flex-1 px-3 py-4 space-y-4 overflow-y-auto relative z-10 custom-scrollbar">
          {!mounted || status === 'loading' ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5, 6].map((s) => (
                <div key={s} className={`h-9 rounded-lg ${
                  theme === 'dark' ? 'bg-slate-900' : 'bg-slate-100'
                }`}></div>
              ))}
            </div>
          ) : (
            menuGroups.map((group, groupIdx) => (
              <div key={groupIdx} className="space-y-0.5">
                {/* GROUP SECTION LABEL */}
                {!isCollapsed && group.groupLabel && (
                  <div className="px-2.5 pt-2 pb-1.5">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {group.groupLabel}
                    </p>
                  </div>
                )}

                {/* GROUP ITEMS */}
                {group.items.map((item) => {
                  const IconComponent = item.icon || LayoutDashboard;
                  
                  const itemBaseHref = item.href.split('?')[0];
                  const isActive = pathname === item.href || (
                    itemBaseHref !== '/dashboard' &&
                    itemBaseHref !== '/dashboard/pembimbing' &&
                    itemBaseHref !== '/dashboard/pokja' &&
                    itemBaseHref !== '/dashboard/admin' &&
                    pathname?.startsWith(itemBaseHref + '/')
                  ) || (
                    itemBaseHref === '/dashboard/pembimbing' &&
                    pathname?.startsWith('/dashboard/pembimbing/classes')
                  ) || Boolean(
                    item.matchPaths?.some((p) => pathname === p || pathname?.startsWith(p + '/'))
                  );

                  return (
                    <Link
                      key={item.name + item.href}
                      href={item.href}
                      title={isCollapsed ? item.name : undefined}
                      onClick={() => { if (typeof window !== 'undefined' && window.innerWidth < 1024) setIsOpen(false); }}
                      className={`flex items-center space-x-2.5 h-9 px-2.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer relative z-20 ${
                        isActive
                          ? theme === 'dark'
                            ? 'bg-blue-500/15 text-blue-300 border border-blue-500/25'
                            : 'bg-blue-50 text-blue-700 border border-blue-200/80'
                          : theme === 'dark' 
                            ? 'text-slate-400 hover:bg-slate-900 hover:text-slate-100 border border-transparent' 
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      <IconComponent className={`w-4 h-4 stroke-[1.5] shrink-0 ${
                        isActive
                          ? theme === 'dark' ? 'text-blue-400' : 'text-blue-600'
                          : 'text-slate-400 dark:text-slate-500'
                      }`} />
                      {!isCollapsed && <span className="truncate">{item.name}</span>}
                    </Link>
                  );
                })}

                {/* DIVIDER ANTAR KELOMPOK */}
                {groupIdx < menuGroups.length - 1 && (
                  <div className={`my-2 border-b ${
                    theme === 'dark' ? 'border-white/5' : 'border-slate-100'
                  }`} />
                )}
              </div>
            ))
          )}

          {/* PREFERENSI TAMPILAN */}
          {!isCollapsed && (
            <div className={`space-y-1.5 pt-3 border-t ${theme === 'dark' ? 'border-white/10' : 'border-slate-200'}`}>
              <p className="px-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Tampilan
              </p>
              <button
                type="button"
                onClick={toggleTheme}
                className={`w-full flex items-center justify-between h-9 px-2.5 rounded-lg text-[13px] font-medium transition-colors border cursor-pointer relative z-20 ${
                  theme === 'dark' 
                    ? 'bg-slate-900 border-white/10 text-slate-200 hover:bg-slate-800' 
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center space-x-2.5">
                  {mounted && theme === 'dark' ? <Sun className="w-4 h-4 stroke-[1.5] text-slate-400" /> : <Moon className="w-4 h-4 stroke-[1.5] text-slate-500" />}
                  <span>{mounted && theme === 'dark' ? 'Mode terang' : 'Mode gelap'}</span>
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {mounted ? theme : '...'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* SIDEBAR FOOTER (LOGOUT) */}
        <div className={`p-3 border-t shrink-0 relative z-10 ${
          theme === 'dark' ? 'border-white/10 bg-slate-950' : 'border-slate-200 bg-slate-50/70'
        }`}>
          
          {session?.user?.isImpersonating && (
            <button
              type="button"
              onClick={async () => {
                await update({ revertImpersonation: true });
                window.location.href = '/dashboard/admin/users';
              }}
              title={isCollapsed ? "Kembali ke Akses Asli" : undefined}
              className="w-full bg-amber-500/10 hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25 h-9 px-3 rounded-lg text-xs font-medium transition-colors flex items-center justify-center space-x-2 cursor-pointer relative z-20 mb-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>
              {!isCollapsed && <span>Kembali ke asli</span>}
            </button>
          )}
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/login' })}
            title={isCollapsed ? "Keluar Sistem" : undefined}
            className="w-full bg-red-500/10 hover:bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/20 h-9 px-3 rounded-lg text-xs font-medium transition-colors flex items-center justify-center space-x-2 cursor-pointer relative z-20"
          >
            <LogOut className="w-4 h-4 stroke-[1.5] shrink-0" />
            {!isCollapsed && <span>Keluar sistem</span>}
          </button>
        </div>

      </aside>
    </>
  );
}
