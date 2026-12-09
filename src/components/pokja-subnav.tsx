'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FileSpreadsheet,
  Award,
  BarChart3,
  Users,
  ShieldCheck,
  Building2,
  Briefcase,
  GraduationCap,
  Layers,
  Calendar,
  Clock,
  UserCheck,
} from 'lucide-react';

export type PokjaSubNavGroup = 'rekap' | 'kelompok' | 'industri' | 'siswa' | 'pengaturan';

const GROUP_TITLES: Record<PokjaSubNavGroup, string> = {
  rekap: 'Rekapitulasi & Nilai',
  kelompok: 'Kelompok & Penempatan',
  industri: 'Industri Mitra PKL',
  siswa: 'Data Siswa & Kelas',
  pengaturan: 'Jam & Periode PKL',
};

const SUB_NAV_ITEMS: Record<
  PokjaSubNavGroup,
  Array<{ label: string; href: string; icon: any }>
> = {
  rekap: [
    { label: 'Rekapitulasi Kelas', href: '/dashboard/pokja/rekap-kelas', icon: FileSpreadsheet },
    { label: 'Nilai Siswa', href: '/dashboard/pokja/nilai', icon: Award },
    { label: 'Analytics & Ekspor', href: '/dashboard/pokja/analytics', icon: BarChart3 },
  ],
  kelompok: [
    { label: 'Kelompok & Pembimbing', href: '/dashboard/pokja/kelompok', icon: Users },
    { label: 'Penempatan Manual', href: '/dashboard/pokja/placements/manual', icon: ShieldCheck },
    { label: 'Guru Pembimbing', href: '/dashboard/pokja/pembimbing', icon: UserCheck },
  ],
  industri: [
    { label: 'Daftar Industri Mitra', href: '/dashboard/pokja/industries', icon: Building2 },
    { label: 'Kategori Industri', href: '/dashboard/pokja/categories', icon: Briefcase },
  ],
  siswa: [
    { label: 'Data Siswa', href: '/dashboard/pokja/students', icon: GraduationCap },
    { label: 'Kelas & Jurusan', href: '/dashboard/pokja/classes', icon: Layers },
  ],
  pengaturan: [
    { label: 'Periode PKL', href: '/dashboard/pokja/periods', icon: Calendar },
    { label: 'Alokasi Jam PKL', href: '/dashboard/pokja/hours', icon: Clock },
  ],
};

export default function PokjaSubNav({ group }: { group: PokjaSubNavGroup }) {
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
