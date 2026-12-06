export const PKL_STATUS_GROUPS = {
  BELUM_MENDAFTAR: ['BELUM_MENDAFTAR'],
  MENGAJUKAN: [
    'PENGAJUAN_DIKIRIM',
    'MENUNGGU_PERSETUJUAN_POKJA',
    'REVIEW_POKJA',
    'PEMBUATAN_SURAT',
    'SURAT_DITERBITKAN',
    'LETTER_ISSUED',
    'SURAT_TERBIT',
  ],
  MENUNGGU_BALASAN: ['KIRIM_SURAT', 'SENT_DUDI', 'DIPROSES_INDUSTRI'],
  DITERIMA: [
    'DITERIMA',
    'DISETUJUI_INDUSTRI',
    'DITERIMA_INDUSTRI',
    'REQUEST_PENGANTARAN',
    'MENUNGGU_PEMBERANGKATAN',
    'PENGANTARAN_DITERBITKAN',
    'PENERJUNAN_DITERBITKAN',
    'REQUEST_PENARIKAN',
    'MENUNGGU_PENARIKAN',
  ],
  SUDAH_DITARIK: ['PENARIKAN_DITERBITKAN', 'TELAH_DITARIK'],
  SELESAI_PKL: ['COMPLETED', 'SELESAI_PKL'],
  DITOLAK: ['DITOLAK', 'DITOLAK_INDUSTRI', 'DITOLAK_POKJA'],
} as const;

export type PklStatusCategory =
  | 'BELUM_MENDAFTAR'
  | 'MENGAJUKAN'
  | 'MENUNGGU_BALASAN'
  | 'DITERIMA'
  | 'SUDAH_DITARIK'
  | 'SELESAI_PKL'
  | 'DITOLAK';

export function classifyPklStatus(rawStatus?: string | null): PklStatusCategory {
  if (!rawStatus) return 'BELUM_MENDAFTAR';
  const s = String(rawStatus).toUpperCase().trim();
  if (!s || (PKL_STATUS_GROUPS.BELUM_MENDAFTAR as readonly string[]).includes(s)) return 'BELUM_MENDAFTAR';
  if ((PKL_STATUS_GROUPS.SELESAI_PKL as readonly string[]).includes(s)) return 'SELESAI_PKL';
  if ((PKL_STATUS_GROUPS.SUDAH_DITARIK as readonly string[]).includes(s)) return 'SUDAH_DITARIK';
  if ((PKL_STATUS_GROUPS.DITERIMA as readonly string[]).includes(s)) return 'DITERIMA';
  if ((PKL_STATUS_GROUPS.MENUNGGU_BALASAN as readonly string[]).includes(s)) return 'MENUNGGU_BALASAN';
  if ((PKL_STATUS_GROUPS.MENGAJUKAN as readonly string[]).includes(s)) return 'MENGAJUKAN';
  if ((PKL_STATUS_GROUPS.DITOLAK as readonly string[]).includes(s)) return 'DITOLAK';
  return 'BELUM_MENDAFTAR';
}

export function isPlacementWithdrawn(placement?: {
  status?: string | null;
  suratPenarikanUrl?: string | null;
  nomorPenarikan?: string | null;
  allowEarlyGrading?: boolean | null;
} | null): boolean {
  if (!placement) return false;
  if (placement.allowEarlyGrading) return true;
  if (placement.suratPenarikanUrl || placement.nomorPenarikan) return true;
  const cat = classifyPklStatus(placement.status);
  return cat === 'SUDAH_DITARIK' || cat === 'SELESAI_PKL';
}
