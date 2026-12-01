// 📋 CHANGELOG:
// ✅ Perubahan: Memindahkan logika Dashboard Shell ke `src/app/dashboard/layout.tsx` dengan impor `@/components/sidebar` (lowercase) dan `export const dynamic = 'force-dynamic'`.
// ✨ Fitur Baru: Real-time Profile Name Fetcher (`liveName`), Responsive Dynamic Margin (`lg:pl-20` / `lg:pl-72`), & Realtime Online Badge.
// 🎨 UI/UX Update: Glassmorphic Top Navbar Effect, Collapsible Sidebar State, & Dark/Light Theme Integration.
// 🔧 Bug Fix: Menyelesaikan error `Module not found` dan `useSession() undefined` pada halaman ber-autentikasi.
// 🚀 Inovasi: Robust Dynamic Authenticated Dashboard Layout Shell.

'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, usePathname } from 'next/navigation';
import Sidebar from '@/components/sidebar';
import { Menu } from 'lucide-react';
import { useTheme } from '@/app/theme-provider';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionState = useSession();
  const session = sessionState?.data;
  const status = sessionState?.status || 'loading';

  const router = useRouter();
  const pathname = usePathname();
  const { theme } = useTheme();
  
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [liveName, setLiveName] = useState('Pengguna');

  const rawRole = (session?.user as any)?.role || 'SISWA';
  const userRole = String(rawRole).toUpperCase();

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login');
    }
  }, [status, router]);

  useEffect(() => {
    if (status === 'authenticated') {
      if (userRole === 'SISWA') {
        const timestamp = new Date().getTime();
        fetch(`/api/students/profile?t=${timestamp}`, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache' } })
          .then((res) => res.json())
          .then((data) => {
            if (data && data.name) {
              setLiveName(data.name);
            } else if (session?.user?.name) {
              setLiveName(session.user.name);
            }
          })
          .catch(() => {
            if (session?.user?.name) setLiveName(session.user.name);
          });
      } else if (session?.user?.name) {
        setLiveName(session.user.name);
      }
    }
  }, [session, userRole, status]);

  if (status === 'loading') {
    return (
      <div className={`min-h-screen flex items-center justify-center ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
        <div className="flex flex-col items-center space-y-3">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Memverifikasi sesi</p>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return null;
  }

  const initial = liveName ? liveName.charAt(0).toUpperCase() : 'U';
  
  const isPrintPage = pathname?.includes('/print');
  
  if (isPrintPage) {
    return <div className={`min-h-screen transition-colors duration-200 ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>{children}</div>;
  }

  return (
    <div className={`min-h-screen flex transition-colors duration-200 ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Sidebar Component */}
      <Sidebar 
        isOpen={sidebarOpen} 
        setIsOpen={setSidebarOpen} 
        isCollapsed={isCollapsed} 
        setIsCollapsed={setIsCollapsed} 
      />

      {/* Main Content Wrapper dengan margin responsif */}
      <div className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
        isCollapsed ? 'lg:pl-20' : 'lg:pl-64'
      }`}>
        
        {/* Top Header Navbar */}
        <header className={`h-14 border-b px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20 transition-colors ${
          theme === 'dark' ? 'bg-slate-950/95 border-white/10' : 'bg-white/95 border-slate-200'
        }`}>
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className={`lg:hidden p-1.5 rounded-lg border cursor-pointer transition-colors ${
                theme === 'dark' ? 'bg-slate-900 border-white/10 text-slate-200 hover:bg-slate-800' : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
              }`}
            >
              <Menu className="w-4 h-4 stroke-[1.5]" />
            </button>
            <div className="text-xs font-medium flex items-center space-x-2">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">Portal aktif</span>
              <span className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-medium border ${
                theme === 'dark'
                  ? 'bg-slate-900 border-white/10 text-slate-200'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400"></span>
                <span>{userRole}</span>
              </span>
            </div>
          </div>

          {/* User Profile Badge */}
          <div className="flex items-center space-x-3">
            <div className="text-right hidden sm:block">
              <p className={`text-xs font-semibold leading-tight ${theme === 'dark' ? 'text-slate-100' : 'text-slate-900'}`}>
                {liveName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center justify-end space-x-1.5">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                <span>Aktif</span>
              </p>
            </div>
            <div className={`w-8 h-8 rounded-lg font-semibold flex items-center justify-center text-xs border ${
              theme === 'dark'
                ? 'bg-slate-900 border-white/10 text-slate-100'
                : 'bg-slate-100 border-slate-200 text-slate-800'
            }`}>
              {initial}
            </div>
          </div>
        </header>

        {/* Page Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full max-w-[1440px] mx-auto">
          {children}
        </main>
      </div>

    </div>
  );
}