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
  Settings,
} from 'lucide-react';

export type PokjaSubNavGroup = 'rekap' | 'kelompok' | 'industri' | 'siswa' | 'pengaturan';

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
    { label: 'Pengaturan Akun', href: '/dashboard/settings', icon: Settings },
  ],
};

export default function PokjaSubNav({ group }: { group: PokjaSubNavGroup }) {
  const pathname = usePathname();
  const items = SUB_NAV_ITEMS[group] || [];

  return (
    <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 p-1.5">
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname?.startsWith(item.href + '/');
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              active
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
