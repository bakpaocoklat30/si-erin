'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Database,
  Layers,
  Building,
  MessageSquare,
  Key,
  Users,
  GraduationCap,
  FileSpreadsheet,
  Clock,
  UploadCloud,
  ShieldAlert,
} from 'lucide-react';

export type AdminSubNavGroup = 'master' | 'pengaturan' | 'pengguna' | 'siswa' | 'keamanan';

const GROUP_TITLES: Record<AdminSubNavGroup, string> = {
  master: 'Master Data & Kelas',
  pengaturan: 'Pengaturan & Integrasi',
  pengguna: 'Pengguna & Guru',
  siswa: 'Import & Reset Siswa',
  keamanan: 'Backup & Audit Keamanan',
};

const SUB_NAV_ITEMS: Record<
  AdminSubNavGroup,
  Array<{ label: string; href: string; icon: any }>
> = {
  master: [
    { label: 'Master Data', href: '/dashboard/admin/master', icon: Database },
    { label: 'Eksplorasi Jurusan & Kelas', href: '/dashboard/admin/departments', icon: Layers },
  ],
  pengaturan: [
    { label: 'Pengaturan Sekolah', href: '/dashboard/admin/settings/school', icon: Building },
    { label: 'WhatsApp Gateway (WAHA)', href: '/dashboard/admin/settings/whatsapp', icon: MessageSquare },
    { label: 'Integrasi API Eksternal', href: '/dashboard/admin/settings/api-key', icon: Key },
  ],
  pengguna: [
    { label: 'Kelola Pengguna', href: '/dashboard/admin/users', icon: Users },
    { label: 'Manajemen Guru', href: '/dashboard/admin/teachers', icon: GraduationCap },
  ],
  siswa: [
    { label: 'Import CSV Siswa', href: '/dashboard/admin/students/import', icon: FileSpreadsheet },
    { label: 'Reset Progress Siswa', href: '/dashboard/admin/students/reset', icon: Clock },
  ],
  keamanan: [
    { label: 'Pencadangan Google Drive', href: '/dashboard/admin/backup', icon: UploadCloud },
    { label: 'Audit Trail Logs', href: '/dashboard/admin/audit-logs', icon: ShieldAlert },
  ],
};

export default function AdminSubNav({ group }: { group: AdminSubNavGroup }) {
  const pathname = usePathname();
  const items = SUB_NAV_ITEMS[group] || [];
  const groupTitle = GROUP_TITLES[group];

  return (
    <div className="mb-6 rounded-2xl border-2 border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-slate-900 p-3 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center space-x-2 px-1">
          <span className="inline-block w-2 h-2 rounded-full bg-indigo-500" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {groupTitle}
          </span>
        </div>

        <nav className="flex flex-wrap items-center gap-2" aria-label={groupTitle}>
          {items.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname?.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs sm:text-[13px] font-semibold transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25 ring-2 ring-indigo-500/30'
                    : 'bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 hover:text-indigo-600 dark:hover:text-indigo-300 hover:border-indigo-300 dark:hover:border-indigo-500/40'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-indigo-500 dark:text-indigo-400'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
