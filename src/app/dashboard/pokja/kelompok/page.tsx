// ----------------------------------------------------------------------
// 📋 CHANGELOG:
// ✅ Perubahan: 
//    1. Mengintegrasikan Filter Periode PKL (dropdown selector) pada header dashboard Pokja.
//    2. Menambahkan fitur & modal konfirmasi "Hapus Kelompok" dan "Keluarkan Siswa" untuk mereset status siswa kembali awal.
// ✨ Fitur Baru:
//    - Period Filter Selector Engine.
//    - Interactive Group Deletion & Reset Student Status Workflow.
//    - Single Student Removal from Group.
// 🎨 UI/UX Update: Tombol hapus kelompok berwarna rose-500 dengan modal konfirmasi anti-overflow & badge periode.
// 🔧 Bug Fix: Menyelesaikan isu kelompok dummy/seed yang mengunci pendaftaran siswa.
// 🚀 Inovasi: Complete Group Lifecycle Management for Pokja SI-ERIN.
// ----------------------------------------------------------------------

'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import PokjaSubNav from '@/components/pokja-subnav';
import { useSession } from 'next-auth/react';
import { useTheme } from '@/app/theme-provider';

import {
  Users,
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  Upload, Send, Truck,
  Eye,
  Search,
  X,
  Loader2,
  Database,
  RefreshCw,
  User,
  Clock,
  SendHorizontal,
  FileCheck2,
  ExternalLink,
  AlertCircle,
  Hash,
  Award,
  GraduationCap,
  CalendarDays,
  ShieldCheck,
  Building,
  Download,
  Trash2,
  ShieldAlert,
  MessageCircle,
  UserCheck,
  Printer,
  FileSignature,
  Sparkles,
  Edit3,
  Check,
  Layers,
  Split,
  Archive,
  CheckSquare,
  Square,
  Undo2
} from 'lucide-react';
import { detectDateFromPdfSource } from '@/lib/pdf-date-detector';
import { parseSafeDate, toSafeIsoString, formatDateIndonesia, calculateDurationMonths } from '@/lib/date-utils';

interface TeacherItem {
  id: string;
  name: string;
  username?: string;
}

interface StudentItem {
  id?: string;
  placementId?: string;
  name?: string;
  studentName?: string;
  nis?: string;
  className?: string;
  department?: string;
  departmentName?: string;
  status?: string;
  teacher?: TeacherItem | null;
  teacherName?: string;
  startDate?: string;
  endDate?: string;
  letterNumber?: string;
  suratBalasanUrl?: string;
    suratPengantaranUrl?: string;
    suratPenarikanUrl?: string;
  student?: any;
}

interface GroupItem {
  groupId?: string;
  groupKey?: string;
  industryId?: string;
  industryName?: string;
  industryLogoUrl?: string | null;
  industryAddress?: string;
  rawAddress?: string;
  jalan?: string;
  rt?: string;
  rw?: string;
  dusun?: string;
  desaKelurahan?: string;
  subDistrict?: string;
  regency?: string;
  postalCode?: string;
  province?: string;
  fullAddress?: string;
  industryPhone?: string;
  departmentName?: string;
  periodId?: string;
  periodName?: string;
  startDate?: string;
  endDate?: string;
  suratTugasUrl?: string;
    suratPengantaranUrl?: string;
    suratPenarikanUrl?: string;
  suratBalasanUrl?: string;
  letterNumber?: string;
  letterUploadedBy?: string;
  letterUploadedAt?: string;
  students?: StudentItem[];
  placements?: StudentItem[];
}

interface PeriodItem {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  isActive?: boolean;
}

export default function PokjaKelompokPrakerinPage() {
  const { status, data: session } = useSession();
  const { theme } = useTheme();

  const userRole = (session?.user as any)?.role || 'POKJA';
  const pokjaDepartment = (session?.user as any)?.department || 'Teknik Komputer dan Jaringan';

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [periods, setPeriods] = useState<PeriodItem[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCompletedGroups, setShowCompletedGroups] = useState(false);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [isSubmittingBulkPenerjunan, setIsSubmittingBulkPenerjunan] = useState(false);
  const [isSubmittingBulkPenarikan, setIsSubmittingBulkPenarikan] = useState(false);
  const [activeTabMode, setActiveTabMode] = useState<'ALL' | 'PENERJUNAN' | 'PENARIKAN'>('ALL');
  const [showMassUploadModal, setShowMassUploadModal] = useState(false);
  const [massUploadFile, setMassUploadFile] = useState<File | null>(null);
  const [massUploadMappings, setMassUploadMappings] = useState<Record<string, {start: string, end: string}>>({});
  const toggleGroupSelection = (groupKey: string) => { setSelectedGroups(prev => prev.includes(groupKey) ? prev.filter(key => key !== groupKey) : [...prev, groupKey]); };

  // Target Kelompok untuk Upload Surat & Input Nomor Surat Pokja
  const [targetGroup, setTargetGroup] = useState<GroupItem | null>(null);
  const [inputLetterNumber, setInputLetterNumber] = useState<string>('');
  const [inputLetterDate, setInputLetterDate] = useState<string>('');
  const [dateDetectedNotice, setDateDetectedNotice] = useState<string>('');
  const [suratBase64, setSuratBase64] = useState<string>('');
  const [selectedFileName, setSelectedFileName] = useState<string>('');

  // Target Kelompok / Siswa untuk Dihapus (Reset Placement)
  const [deleteTargetGroup, setDeleteTargetGroup] = useState<GroupItem | null>(null);
  const [deleteTargetStudent, setDeleteTargetStudent] = useState<StudentItem | null>(null);

  // Target Kelompok untuk Upload Balasan Industri
  const [targetGroupBalasan, setTargetGroupBalasan] = useState<GroupItem | null>(null);
  const [balasanBase64, setBalasanBase64] = useState<string>('');
  const [balasanFileName, setBalasanFileName] = useState<string>('');
  
  // Target Kelompok untuk Gabung
  const [mergeSourceGroup, setMergeSourceGroup] = useState<GroupItem | null>(null);
  const [mergeTargetGroupId, setMergeTargetGroupId] = useState<string>('');

  // Target Kelompok untuk Pisah
  const [splitSourceGroup, setSplitSourceGroup] = useState<GroupItem | null>(null);
  const [selectedSplitStudentIds, setSelectedSplitStudentIds] = useState<string[]>([]);
  const [splitStartDate, setSplitStartDate] = useState<string>('');
  const [splitEndDate, setSplitEndDate] = useState<string>('');
  const [splitResetLetters, setSplitResetLetters] = useState<boolean>(true);


  // Target Kelompok untuk Edit Periode Prakerin
  const [editPeriodGroup, setEditPeriodGroup] = useState<GroupItem | null>(null);
  const [editStartDate, setEditStartDate] = useState<string>('');
  const [editEndDate, setEditEndDate] = useState<string>('');

  // Modal State untuk Pratinjau Dokumen & Detail Kelompok
  const [activePreviewUrl, setActivePreviewUrl] = useState<string | null>(null);
  const [activePreviewTitle, setActivePreviewTitle] = useState<string>('');
  const [detailModalGroup, setDetailModalGroup] = useState<GroupItem | null>(null);

  // 🌟 State Generator Lembar Konfirmasi Pengajuan PKL (Balasan DUDI)
  const [confirmationGroup, setConfirmationGroup] = useState<GroupItem | null>(null);
  const [confirmationForm, setConfirmationForm] = useState({
    letterNumber: '',
    letterDate: '',
    durationMonths: '……',
    startDate: '',
    endDate: '',
    competencies: 'Jaringan Komputer / Fiber Optik / Cloud Computing / Administrasi Server / Programming / Lainnya',
    city: 'Kabupaten Tegal',
    schoolName: 'SMKN 1 Adiwerna',
    isDateAutoDetected: false,
    detectingDate: false
  });

  // 🌟 State Persuratan Permohonan PKL (DOCX Generator & Preview)
  const [useTteMode, setUseTteMode] = useState<boolean>(true);
  const [docxPreviewGroup, setDocxPreviewGroup] = useState<GroupItem | null>(null);
  const [docxPreviewUseTte, setDocxPreviewUseTte] = useState<boolean>(true);

  const fileInputRef = useRef<HTMLInputElement>(null);


  const [loadingStage, setLoadingStage] = useState('Memuat awal...');

  // Fetch Data Kelompok dari API Pokja (Dukung query periodId)
  const fetchGroupsData = useCallback(async (periodId = selectedPeriodId) => {
    setLoading(true);
    setLoadingStage('Membangun koneksi ke server...');
    setErrorMsg('');
    try {
      const params = new URLSearchParams();
      if (periodId && periodId !== 'ALL') params.set('periodId', periodId);
      const queryString = params.toString();
      const url = queryString ? `/api/pokja/groups?${queryString}` : '/api/pokja/groups';

      setLoadingStage('Meminta data kelompok dari database...');
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      setLoadingStage('Mulai mengunduh data...');
      const contentLength = res.headers.get('content-length');
      const total = contentLength ? parseInt(contentLength, 10) : 0;
      
      const reader = res.body?.getReader();
      let json;
      
      if (!reader) {
        setLoadingStage('Memproses JSON (Stream tidak didukung)...');
        json = await res.json();
      } else {
        let receivedLength = 0;
        const chunks = [];
        
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          receivedLength += value.length;
          
          if (total) {
            const percent = Math.round((receivedLength / total) * 100);
            setLoadingStage(`Mengunduh data kelompok... ${percent}%`);
          } else {
            setLoadingStage(`Mengunduh data kelompok... ${(receivedLength / 1024 / 1024).toFixed(2)} MB`);
          }
        }
        
        setLoadingStage('Mengekstrak paket JSON...');
        const chunksAll = new Uint8Array(receivedLength);
        let position = 0;
        for (let chunk of chunks) {
          chunksAll.set(chunk, position);
          position += chunk.length;
        }
        
        const result = new TextDecoder("utf-8").decode(chunksAll);
        setLoadingStage('Parsing struktur data UI...');
        json = JSON.parse(result);
      }

      if (json.success) {
        setGroups(json.data || []);
        if (Array.isArray(json.periods)) {
          setPeriods(json.periods);
        }
      } else {
        setGroups([]);
        setErrorMsg(json.error || 'Gagal memuat data kelompok.');
      }
    } catch (err) {
      console.error('Error fetching Pokja groups:', err);
      setErrorMsg('Terjadi kesalahan koneksi saat mengambil data kelompok.');
    } finally {
      setLoading(false);
      setLoadingStage('Memuat awal...');
    }
  }, [selectedPeriodId]);

  useEffect(() => {
    fetchGroupsData();
  }, [fetchGroupsData]);

  // Handler Ganti Filter Periode & Status Tahap
  const handlePeriodChange = (newPeriodId: string) => {
    setSelectedPeriodId(newPeriodId);
    fetchGroupsData(newPeriodId);
  };

  const handleStatusChange = (newStatus: string) => {
    setSelectedStatus(newStatus);
  };

  // Cek kelayakan kelompok untuk Menu Penerjunan PKL:
  // Hanya tampilkan kelompok yang sudah mendapat balasan DITERIMA dari industri
  // dan BELUM diterbitkan surat penerjunannya (bukan status sudah diterjunkan / selesai, dan belum ada file surat pengantaran).
  const isGroupEligibleForPenerjunan = useCallback((g: GroupItem) => {
    const studentsList = g.students || g.placements || [];
    const placementsList = g.placements || [];
    const allItems = [...studentsList, ...placementsList];

    const ISSUED_OR_LATER_STATUSES = [
      'MENUNGGU_PEMBERANGKATAN',
      'PENGANTARAN_DITERBITKAN',
      'REQUEST_PENARIKAN',
      'MENUNGGU_PENARIKAN',
      'PENARIKAN_DITERBITKAN',
      'COMPLETED',
      'SELESAI_PKL',
    ];

    const hasIssuedPenerjunan =
      Boolean(g.suratPengantaranUrl) ||
      allItems.some((p: any) => Boolean(p?.suratPengantaranUrl)) ||
      allItems.some((p: any) =>
        ISSUED_OR_LATER_STATUSES.includes(String(p?.status || '').toUpperCase().trim())
      );

    if (hasIssuedPenerjunan) return false;

    const ACCEPTED_FOR_PENERJUNAN_STATUSES = [
      'DISETUJUI_INDUSTRI',
      'DITERIMA',
      'DITERIMA_INDUSTRI',
      'MENUNGGU_PENERJUNAN',
      'REQUEST_PENGANTARAN',
    ];

    return allItems.some((p: any) =>
      ACCEPTED_FOR_PENERJUNAN_STATUSES.includes(String(p?.status || '').toUpperCase().trim())
    );
  }, []);

  const isGroupEligibleForPenarikan = useCallback((g: GroupItem) => {
    const studentsList = g.students || g.placements || [];
    return studentsList.some((p: any) =>
      ['PENGANTARAN_DITERBITKAN', 'MENUNGGU_PEMBERANGKATAN', 'REQUEST_PENARIKAN', 'MENUNGGU_PENARIKAN', 'PENARIKAN_DITERBITKAN', 'TELAH_DITARIK', 'COMPLETED', 'SELESAI_PKL', 'DISETUJUI_INDUSTRI', 'DITERIMA'].includes(p.status)
    ) || Boolean(g.suratPengantaranUrl || g.suratPenarikanUrl);
  }, []);

  const penerjunanEligibleCount = useMemo(
    () => groups.filter(isGroupEligibleForPenerjunan).length,
    [groups, isGroupEligibleForPenerjunan]
  );

  const penarikanEligibleCount = useMemo(
    () => groups.filter(isGroupEligibleForPenarikan).length,
    [groups, isGroupEligibleForPenarikan]
  );

  const isGroupFullyCompleted = useCallback((g: any) => {
    const studentsList = g.students || g.placements || [];
    if (studentsList.length === 0) return false;
    return studentsList.every((p: any) => {
      const s = p.student || p;
      const statusUpper = String(s.status || p.status || '').toUpperCase();
      return (
        Boolean(s.isCompletedAll) ||
        statusUpper === 'COMPLETED' ||
        statusUpper === 'SELESAI_PKL' ||
        (Boolean(s.isGraded) && Boolean(s.hasCustomTp))
      );
    });
  }, []);

  const completedGroupsCount = useMemo(() => {
    return groups.filter(isGroupFullyCompleted).length;
  }, [groups, isGroupFullyCompleted]);

  const getGroupStageCategory = useCallback((g: any): 'SURAT' | 'PENERJUNAN' | 'AKTIF_PKL' | 'SUDAH_DITARIK' | 'SELESAI' => {
    if (isGroupFullyCompleted(g)) return 'SELESAI';
    const studentsList = g.students || g.placements || [];
    const placementsList = g.placements || [];
    const allItems = [...studentsList, ...placementsList];
    const statuses = allItems.map((p: any) => String((p.student || p).status || p.status || '').toUpperCase());

    const hasPenarikan =
      Boolean(g.suratPenarikanUrl) ||
      allItems.some((p: any) => Boolean(p.suratPenarikanUrl || p.nomorPenarikan)) ||
      statuses.some((st: string) => ['TELAH_DITARIK', 'SUDAH_DITARIK', 'PENARIKAN_DITERBITKAN'].includes(st));
    if (hasPenarikan) return 'SUDAH_DITARIK';

    const hasPengantaran =
      Boolean(g.suratPengantaranUrl) ||
      allItems.some((p: any) => Boolean(p.suratPengantaranUrl || p.nomorPengantaran)) ||
      statuses.some((st: string) => ['MENUNGGU_PEMBERANGKATAN', 'PENGANTARAN_DITERBITKAN', 'REQUEST_PENARIKAN', 'MENUNGGU_PENARIKAN'].includes(st));
    if (hasPengantaran) return 'AKTIF_PKL';

    const isAccepted =
      Boolean(g.suratBalasanUrl) ||
      allItems.some((p: any) => Boolean(p.suratBalasanUrl)) ||
      statuses.some((st: string) => ['DISETUJUI_INDUSTRI', 'REQUEST_PENGANTARAN', 'APPROVED', 'ACCEPTED'].includes(st));
    if (isAccepted) return 'PENERJUNAN';

    return 'SURAT';
  }, [isGroupFullyCompleted]);

  const stageCounts = useMemo(() => {
    let aktif = 0;
    let surat = 0;
    let penerjunan = 0;
    let aktifPkl = 0;
    let sudahDitarik = 0;
    let selesai = 0;

    groups.forEach((g) => {
      const stage = getGroupStageCategory(g);
      if (stage === 'SELESAI') {
        selesai++;
      } else {
        aktif++;
        if (stage === 'SURAT') surat++;
        else if (stage === 'PENERJUNAN') penerjunan++;
        else if (stage === 'AKTIF_PKL') aktifPkl++;
        else if (stage === 'SUDAH_DITARIK') sudahDitarik++;
      }
    });

    return {
      ALL: aktif,
      SURAT: surat,
      PENERJUNAN: penerjunan,
      AKTIF_PKL: aktifPkl,
      SUDAH_DITARIK: sudahDitarik,
      SELESAI: selesai
    };
  }, [groups, getGroupStageCategory]);

  // Filter Pencarian Berdasarkan Kata Kunci (Industri, Periode, Nomor Surat, Nama Siswa, NIS) & Tahap
  const filteredGroups = useMemo(() => {
    return groups.filter((g) => {
      const stage = getGroupStageCategory(g);

      if (selectedStatus === 'SELESAI') {
        if (stage !== 'SELESAI') return false;
      } else if (selectedStatus !== 'ALL') {
        if (stage !== selectedStatus) return false;
      } else if (!showCompletedGroups && stage === 'SELESAI') {
        return false;
      }

      // 🌟 Filter Tab Menu: Semua | Tahap Penerjunan | Tahap Penarikan
      const studentsList = g.students || g.placements || [];
      if (activeTabMode === 'PENERJUNAN') {
        if (!isGroupEligibleForPenerjunan(g)) return false;
      } else if (activeTabMode === 'PENARIKAN') {
        if (!isGroupEligibleForPenarikan(g)) return false;
      }

      const matchInd = g.industryName?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchPeriod = g.periodName?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchSurat = g.letterNumber?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchStudent = studentsList.some((p: any) => {
        const studentObj = p.student || p;
        const name = studentObj.name || studentObj.studentName || '';
        const nis = studentObj.nis || '';
        const className = studentObj.className || '';
        const teacherName = studentObj.teacher?.name || studentObj.teacherName || '';
        return (
          name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          nis.toLowerCase().includes(searchTerm.toLowerCase()) ||
          className.toLowerCase().includes(searchTerm.toLowerCase()) ||
          teacherName.toLowerCase().includes(searchTerm.toLowerCase())
        );
      });

      return matchInd || matchPeriod || matchSurat || matchStudent;
    });
  }, [groups, searchTerm, activeTabMode, showCompletedGroups, selectedStatus, getGroupStageCategory, isGroupEligibleForPenerjunan, isGroupEligibleForPenarikan]);

  // Kunci semua kelompok yang saat ini tampil di filter
  const allFilteredGroupKeys = useMemo(() => {
    return filteredGroups.map(g => g.groupKey || g.groupId || g.industryId || '').filter(Boolean);
  }, [filteredGroups]);

  const isAllSelected = allFilteredGroupKeys.length > 0 && allFilteredGroupKeys.every(k => selectedGroups.includes(k));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedGroups([]);
    } else {
      setSelectedGroups(allFilteredGroupKeys);
    }
  };

  // ----------------------------------------------------------------------
  // 🌟 FUNGSI EKSPOR CSV DATA KELOMPOK PRAKERIN
  // Format Kolom Lengkap: pembimbing, industri, jalan, rt, rw, kelurahan, kecamatan, kabupaten, kodepos, alamat lengkap, tanggal, siswa, nis, kelas, hp
  // ----------------------------------------------------------------------
  const handleExportCSV = () => {
    if (!filteredGroups || filteredGroups.length === 0) {
      setErrorMsg('Tidak ada data kelompok untuk diekspor!');
      return;
    }

    const headers = [
      'nama pembimbing',
      'nama industri',
      'jalan',
      'rt',
      'rw',
      'kelurahan',
      'kecamatan',
      'kabupaten',
      'kodepos',
      'alamat lengkap',
      'tanggal mulai',
      'tanggal selesai',
      'nama siswa',
      'nis',
      'kelas',
      'no hp'
    ];
    const rows: string[][] = [];

    filteredGroups.forEach((group) => {
      const industryName = group.industryName || '-';
      const jalan = group.jalan || group.rawAddress || group.industryAddress || '-';
      const rt = group.rt || '-';
      const rw = group.rw || '-';
      const kelurahan = group.desaKelurahan || '-';
      const kecamatan = group.subDistrict || '-';
      const kabupaten = group.regency || '-';
      const kodepos = group.postalCode || '-';
      const fullAddress = group.fullAddress || group.industryAddress || '-';
      const startDateFormatted = formatDateIndonesia(group.startDate);
      const endDateFormatted = formatDateIndonesia(group.endDate);
      const studentList = group.students || group.placements || [];

      studentList.forEach((item: StudentItem) => {
        const student = item.student || item;
        const studentName = student.name || student.studentName || '-';
        const nis = student.nis || '-';
        const className = student.className || '-';
        const phone = student.phone || student.parentPhone || '-';
        const teacherName = student.teacher?.name || student.teacherName || 'Belum Di-assign';

        rows.push([
          teacherName,
          industryName,
          jalan,
          rt,
          rw,
          kelurahan,
          kecamatan,
          kabupaten,
          kodepos,
          fullAddress,
          startDateFormatted,
          endDateFormatted,
          studentName,
          nis,
          className,
          phone
        ]);
      });
    });

    const csvContent = [
      headers.map(h => `"${h}"`).join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    const timeStamp = new Date().toISOString().slice(0, 10);
    const sanitizedDept = pokjaDepartment.replace(/[^a-zA-Z0-9]/g, '_');
    
    link.href = url;
    link.setAttribute('download', `Kelompok_Prakerin_${sanitizedDept}_${timeStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setSuccessMsg('Data kelompok prakerin dengan rincian alamat lengkap berhasil diekspor ke format CSV!');
  };

  // 🌟 EKSPOR 1 KELOMPOK KE TAB BARU (HTML TABLE UNTUK SPREADSHEET DENGAN ALAMAT LENGKAP)
  const handleExportGroupToNewTab = (group: GroupItem) => {
    const industryName = group.industryName || '-';
    const jalan = group.jalan || group.rawAddress || group.industryAddress || '-';
    const rt = group.rt || '-';
    const rw = group.rw || '-';
    const kelurahan = group.desaKelurahan || '-';
    const kecamatan = group.subDistrict || '-';
    const kabupaten = group.regency || '-';
    const kodepos = group.postalCode || '-';
    const fullAddress = group.fullAddress || group.industryAddress || '-';
    const periodName = group.periodName || '-';
    const studentList = group.students || group.placements || [];

    let tableRows = '';
    
    studentList.forEach((item: StudentItem) => {
      const student = item.student || item;
      const studentName = student.name || student.studentName || '-';
      const nis = student.nis || '-';
      const className = student.className || '-';
      const phone = student.phone || student.parentPhone || '-'; 
      const teacherName = student.teacher?.name || student.teacherName || 'Belum Di-assign';
      
      tableRows += `
        <tr>
          <td>${industryName}</td>
          <td>${jalan}</td>
          <td>&nbsp;${rt}</td>
          <td>&nbsp;${rw}</td>
          <td>${kelurahan}</td>
          <td>${kecamatan}</td>
          <td>${kabupaten}</td>
          <td>&nbsp;${kodepos}</td>
          <td>${fullAddress}</td>
          <td>${periodName}</td>
          <td>${studentName}</td>
          <td>&nbsp;${nis}</td>
          <td>${className}</td>
          <td>&nbsp;${phone}</td>
          <td>${teacherName}</td>
        </tr>
      `;
    });

    const htmlContent = `
      <html>
        <head>
          <title>Export Kelompok - ${industryName}</title>
          <style>
            body { padding: 24px; font-family: sans-serif; font-size: 13px; color: #0f172a; }
            h2 { margin-bottom: 4px; color: #1e293b; }
            .meta { margin-bottom: 16px; color: #475569; font-size: 13px; }
            table { border-collapse: collapse; width: 100%; margin-top: 15px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; }
            th { background-color: #f1f5f9; font-weight: 700; color: #334155; }
            tr:nth-child(even) { background-color: #f8fafc; }
            .tip { background: #e0f2fe; border: 1px solid #bae6fd; padding: 10px 14px; border-radius: 8px; color: #0369a1; margin-bottom: 16px; font-size: 12px; }
          </style>
        </head>
        <body>
          <h2>Data Kelompok Prakerin: ${industryName}</h2>
          <div class="meta">
            <p><strong>Alamat Lengkap:</strong> ${fullAddress}</p>
            <p><strong>Rincian Wilayah:</strong> Jalan: ${jalan} • RT/RW: ${rt}/${rw} • Kelurahan: ${kelurahan} • Kecamatan: ${kecamatan} • Kabupaten/Kota: ${kabupaten} • Kode Pos: ${kodepos}</p>
          </div>
          <div class="tip">
            💡 <strong>Petunjuk:</strong> Tekan <strong>Ctrl + A</strong> lalu <strong>Ctrl + C</strong> pada halaman ini, kemudian <strong>Paste (Ctrl + V)</strong> langsung ke Spreadsheet / Microsoft Excel Anda.
          </div>
          <table>
            <thead>
              <tr>
                <th>Nama Industri</th>
                <th>Jalan</th>
                <th>RT</th>
                <th>RW</th>
                <th>Kelurahan/Desa</th>
                <th>Kecamatan</th>
                <th>Kabupaten/Kota</th>
                <th>Kode Pos</th>
                <th>Alamat Lengkap</th>
                <th>Periode</th>
                <th>Nama Siswa</th>
                <th>NIS</th>
                <th>Kelas</th>
                <th>Nomor HP</th>
                <th>Guru Pembimbing</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
        </body>
      </html>
    `;

    const newWindow = window.open('', '_blank');
    if (newWindow) {
      newWindow.document.write(htmlContent);
      newWindow.document.close();
    }
  };

  // ----------------------------------------------------------------------
  // 🌟 HELPER & HANDLER PERSURATAN PERMOHONAN PKL (DOCX, PREVIEW & TTE)
  // Client-safe implementations (No Node.js 'fs' or 'adm-zip' imports)
  // ----------------------------------------------------------------------

  const formatIndustryAddress = (group: GroupItem): string => {
    const parts = [];
    if (group.desaKelurahan && group.desaKelurahan !== '-') parts.push(`Kel. ${group.desaKelurahan}`);
    if (group.subDistrict && group.subDistrict !== '-') parts.push(`Kec. ${group.subDistrict}`);
    if (group.regency && group.regency !== '-') parts.push(group.regency.toUpperCase());
    if (group.postalCode && group.postalCode !== '-') parts.push(`Kode Pos ${group.postalCode}`);
    if (parts.length > 0) return parts.join(', ');
    return group.fullAddress || group.industryAddress || '-';
  };

  // Unduh Single Surat Permohonan PKL (DOCX)
  const handleDownloadSingleDocx = (group: GroupItem, overrideTte?: boolean) => {
    const key = group.groupKey || group.groupId || '';
    if (!key && !group.industryId) {
      setErrorMsg('Kunci kelompok tidak valid.');
      return;
    }
    const tte = overrideTte !== undefined ? overrideTte : useTteMode;
    const params = new URLSearchParams();
    if (key) params.set('groupId', key);
    if (group.industryId) params.set('industryId', group.industryId);
    params.set('tte', String(tte));
    params.set('useTte', String(tte));
    const url = `/api/pokja/groups/download-docx?${params.toString()}`;
    window.open(url, '_blank');
  };

  // Unduh Draft Surat Penerjunan PKL (DOCX)
  const handleDownloadPenerjunanDocx = (group: GroupItem) => {
    const rawList = group.placements || group.students || [];
    const placementIds = rawList.map((p: any) => p.id || p.placementId).filter(Boolean);
    const pIds = placementIds.join(',');
    const params = new URLSearchParams();
    if (group.industryId) params.set('industryId', group.industryId);
    if (group.periodId) params.set('periodId', group.periodId);
    if (group.departmentName) params.set('department', group.departmentName);
    if (group.groupId) params.set('groupId', group.groupId);
    if (pIds) params.set('placementIds', pIds);
    const nomorSurat = (group.students && group.students[0]?.nomorPengantaran) || '';
    if (nomorSurat) params.set('nomorSurat', nomorSurat);

    const url = `/api/letters/penerjunan?${params.toString()}`;
    window.open(url, '_blank');
  };

  // Unduh Draft Surat Penarikan PKL (DOCX)
  const handleDownloadPenarikanDocx = (group: GroupItem) => {
    const rawList = group.placements || group.students || [];
    const placementIds = rawList.map((p: any) => p.id || p.placementId).filter(Boolean);
    const pIds = placementIds.join(',');
    const params = new URLSearchParams();
    if (group.industryId) params.set('industryId', group.industryId);
    if (group.periodId) params.set('periodId', group.periodId);
    if (group.departmentName) params.set('department', group.departmentName);
    if (group.groupId) params.set('groupId', group.groupId);
    if (pIds) params.set('placementIds', pIds);
    const nomorSurat = (group.students && group.students[0]?.nomorPenarikan) || '';
    if (nomorSurat) params.set('nomorSurat', nomorSurat);

    const url = `/api/letters/penarikan?${params.toString()}`;
    window.open(url, '_blank');
  };

  // Buka Modal Pratinjau Surat Permohonan DOCX
  const handleOpenDocxPreview = (group: GroupItem) => {
    setDocxPreviewGroup(group);
    setDocxPreviewUseTte(useTteMode);
  };

  // Generator HTML Surat Permohonan PKL untuk Preview Modal & Cetak A4
  const generateSuratPermohonanHtml = (group: GroupItem, useTte: boolean): string => {
    const letterNo = group.letterNumber && group.letterNumber.trim() !== ''
      ? group.letterNumber.trim()
      : (useTte ? '\${nomor_naskah}' : '400.14.5.4 / 1068 / 2026');
    
    const letterDate = group.letterUploadedAt 
      ? formatDateIndonesia(group.letterUploadedAt) 
      : formatDateIndonesia(new Date().toISOString());
    const dateStr = useTte ? '\${tanggal_naskah}' : letterDate;

    const indName = group.industryName || 'Pimpinan DUDI Mitra';
    const indAddress = formatIndustryAddress(group);

    const startStr = group.startDate ? formatDateIndonesia(group.startDate) : '1 Desember 2026';
    const endStr = group.endDate ? formatDateIndonesia(group.endDate) : '31 Maret 2027';
    const dateRangeStr = `${startStr} – ${endStr}`;
    const duration = calculateDurationMonths(group.startDate, group.endDate);

    const rawStudents = group.students || group.placements || [];
    const students = rawStudents.map((item: any) => {
      const s = item.student || item;
      return {
        name: (s.name || s.studentName || '-').toUpperCase(),
        nis: s.nis || '-',
        className: s.className || '-',
        phone: s.phone || s.parentPhone || '-'
      };
    });

    const studentRows = students.map((std, idx) => `
      <tr>
        <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${idx + 1}.</td>
        <td style="border: 1px solid #000; padding: 4px 8px; text-align: left;">${std.name}</td>
        <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${std.nis}</td>
        <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${std.className}</td>
        <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${std.phone}</td>
      </tr>
    `).join('');

    const tteSignatureHtml = useTte ? `
      <div style="margin-top: 0;">\${jabatan_pengirim}</div>
      <div style="height: 20px;"></div>
      <div style="height: 20px;"></div>
      <div style="height: 20px;"></div>
      <div style="height: 60px; line-height: 60px;">\${ttd_pengirim}</div>
      <div style="height: 20px;"></div>
      <div style="height: 20px;"></div>
      <div style="height: 20px;"></div>
      <div style="font-weight: bold; margin-top: 2px;">\${nama_pengirim}</div>
      <div>Pembina Utama Muda. IV/c</div>
      <div>NIP \${nip_pengirim}</div>
    ` : `
      <div>Kepala SMK Negeri 1 Adiwerna</div>
      <div style="height: 65px;"></div>
      <div style="font-weight: bold; margin-top: 2px;">Joko Pramono, S.Pd., M.Ds.</div>
      <div>Pembina Utama Muda. IV/c</div>
      <div>NIP 196903171998021004</div>
    `;

    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Surat Permohonan PKL - ${indName}</title>
  <style>
    @page {
      size: 215.9mm 330.2mm;
      margin: 10mm 15mm 10mm 15mm;
    }
    * { box-sizing: border-box; }
    body {
      font-family: 'Times New Roman', Times, serif;
      font-size: 12pt;
      line-height: 1.35;
      color: #000;
      background: #fff;
      margin: 0 auto;
      padding: 10mm 15mm;
      max-width: 210mm;
    }
    .text-center { text-align: center; }
    .text-justify { text-align: justify; text-justify: inter-word; }
    .font-bold { font-weight: bold; }
    table { border-collapse: collapse; width: 100%; }
    @media print {
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
        padding: 0;
        max-width: 100%;
      }
    }
  </style>
</head>
<body>
  <!-- KOP SURAT RESMI (Sama persis dengan Penerjunan) -->
  <div style="text-align: center; margin-bottom: 20px;">
    <img src="/images/kop-surat-tugas.png" alt="Kop Surat" style="width: 100%; height: auto; object-fit: contain; display: block; margin: 0 auto;" />
  </div>

  <!-- NOMOR & TANGGAL SURAT -->
  <table style="width: 100%; margin-bottom: 12px; border: none; font-size: 12pt;">
    <tr>
      <td style="width: 60%; vertical-align: top; border: none; padding: 0;">
        <div>Nomor : ${letterNo}</div>
        <div>Hal.    : <strong><em>Permohonan Praktek Kerja Lapangan (PKL)</em></strong></div>
      </td>
      <td style="width: 40%; vertical-align: top; text-align: right; border: none; padding: 0;">
        Adiwerna, ${dateStr}
      </td>
    </tr>
  </table>

  <!-- KEPADA INDUSTRI -->
  <div style="margin-bottom: 12px; font-size: 12pt; line-height: 1.3;">
    <div style="font-weight: bold;">Kepada</div>
    <div style="font-weight: bold;">Yth.Pimpinan ${indName}</div>
    <div>${indAddress}</div>
  </div>

  <!-- ISI SURAT -->
  <div style="margin-bottom: 6px; font-size: 12pt;">Dengan hormat,</div>
  <p class="text-justify" style="margin: 0 0 8px 0; font-size: 12pt; text-indent: 0; line-height: 1.38;">
    Sebagai upaya peningkatan mutu lulusan Sekolah Menengah Kejuruan (SMK) yang relevan dengan kebutuhan industri, serta merujuk pada Kurikulum Merdeka yang mewajibkan siswa terjun langsung ke dunia kerja melalui Praktik Kerja Lapangan (PKL), maka dengan ini kami bermaksud mengajukan permohonan untuk menempatkan siswa/siswi kami guna melaksanakan PKL di perusahaan yang Bapak/Ibu pimpin.
  </p>
  <p class="text-justify" style="margin: 0 0 8px 0; font-size: 12pt; text-indent: 0; line-height: 1.38;">
    Sehubungan dengan hal tersebut, kami memohon kesediaan Bapak/Ibu untuk menerima siswa kami melaksanakan PKL yang dijadwalkan akan dimulai pada tanggal <strong><em>${dateRangeStr}</em></strong>, atau Selama <strong>${duration.months} ( ${duration.text} )</strong> bulan.
  </p>
  <div style="margin-bottom: 8px; font-size: 12pt;">
    Adapun daftar siswa kami sebagai berikut :
  </div>

  <!-- TABEL SISWA -->
  <table style="width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 12pt;">
    <thead>
      <tr style="background-color: #f8fafc;">
        <th style="border: 1px solid #000; padding: 5px 6px; width: 6%; text-align: center; font-weight: bold;">No.</th>
        <th style="border: 1px solid #000; padding: 5px 8px; width: 38%; text-align: center; font-weight: bold;">Nama Siswa</th>
        <th style="border: 1px solid #000; padding: 5px 6px; width: 16%; text-align: center; font-weight: bold;">NIS</th>
        <th style="border: 1px solid #000; padding: 5px 6px; width: 18%; text-align: center; font-weight: bold;">Kelas</th>
        <th style="border: 1px solid #000; padding: 5px 6px; width: 22%; text-align: center; font-weight: bold;">No Hp</th>
      </tr>
    </thead>
    <tbody>
      ${studentRows}
    </tbody>
  </table>

  <!-- PENUTUP -->
  <p style="margin: 0 0 14px 0; font-size: 12pt; line-height: 1.35;">
    Demikian permohonan kami, atas perhatian dan kerjasamanya kami sampaikan terimakasih.
  </p>

  <!-- TANDA TANGAN -->
  <table style="width: 100%; border: none; margin-top: 10px; font-size: 12pt;">
    <tr>
      <td style="width: 52%; border: none;"></td>
      <td style="width: 48%; border: none; vertical-align: top; text-align: left;">
        ${tteSignatureHtml}
      </td>
    </tr>
  </table>
</body>
</html>`;
  };

  // Cetak Dokumen Surat Permohonan PKL
  
    const handleOpenPdf = (dataUrl: string | null, title: string) => {
      if (!dataUrl) return;
      if (dataUrl.startsWith('data:')) {
        try {
          const [header, base64] = dataUrl.split(',');
          const mime = header.split(':')[1].split(';')[0];
          const binary = atob(base64);
          const array = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) array[i] = binary.charCodeAt(i);
          const blob = new Blob([array], { type: mime });
          const blobUrl = URL.createObjectURL(blob);
          setActivePreviewUrl(blobUrl);
        } catch (err) {
          setActivePreviewUrl(dataUrl);
        }
      } else {
        setActivePreviewUrl(dataUrl);
      }
      setActivePreviewTitle(title);
    };
  
    const handlePrintDocxPreview = (group: GroupItem, useTte: boolean) => {
    const html = generateSuratPermohonanHtml(group, useTte);
    const printWin = window.open('', '_blank');
    if (printWin) {
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
      printWin.focus();
      setTimeout(() => {
        printWin.print();
      }, 400);
    }
  };

  // Buka Surat Permohonan di Tab Baru
  const handleOpenDocxPreviewInNewTab = (group: GroupItem, useTte: boolean) => {
    const html = generateSuratPermohonanHtml(group, useTte);
    const newWin = window.open('', '_blank');
    if (newWin) {
      newWin.document.open();
      newWin.document.write(html);
      newWin.document.close();
    }
  };

  // Picker Berkas Surat dengan Auto-Detection Tanggal Resmi dari PDF
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Ukuran file maksimal adalah 5MB!');
      return;
    }

    setSelectedFileName(file.name);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const b64 = event.target?.result as string;
      setSuratBase64(b64);

      // Coba auto-detect tanggal jika berkas berupa PDF
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        try {
          const detected = await detectDateFromPdfSource(b64);
          if (detected.isDetected && detected.dateStr) {
            setInputLetterDate(detected.dateStr);
            setDateDetectedNotice(`✨ Tanggal surat terdeteksi otomatis dari PDF: ${detected.dateStr}`);
          }
        } catch (err) {
          console.warn('Gagal membaca tanggal dari PDF:', err);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // Submit Upload Surat & SIMPAN NOMOR SURAT (`letterNumber`) & TANGGAL KE PRISMA DB
  const handleRequestPenerjunan = async (group: GroupItem) => {
    if (!confirm('Apakah Anda yakin ingin request penerjunan untuk kelompok ini ke Tata Usaha?')) return;
    
    const rawList = group.placements || group.students || [];
    const placementIds = rawList.map((p: any) => p.id || p.placementId).filter(Boolean);

    try {
      const res = await fetch('/api/pokja/groups', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placementIds: placementIds,
          status: 'REQUEST_PENGANTARAN'
        })
      });
      if (res.ok) {
        alert('Berhasil mengirim request penerjunan ke Tata Usaha!');
        fetchGroupsData(selectedPeriodId, selectedStatus);
      } else {
        alert('Gagal request penerjunan');
      }
    } catch (e) {
      alert('Terjadi kesalahan jaringan');
    }
  };

  // 🚀 Aksi Massal: Bulk Request Penerjunan ke Tata Usaha
  const handleBulkRequestPenerjunan = async () => {
    const selectedGroupItems = filteredGroups.filter(g => {
      const key = g.groupKey || g.groupId || g.industryId || '';
      return selectedGroups.includes(key);
    });

    if (selectedGroupItems.length === 0) {
      alert('Pilih setidaknya satu kelompok terlebih dahulu.');
      return;
    }

    // Ambil seluruh placement ID dari kelompok-kelompok yang dipilih
    const placementIds: string[] = [];
    selectedGroupItems.forEach(group => {
      const rawList = group.placements || group.students || [];
      rawList.forEach((p: any) => {
        const pid = p.id || p.placementId;
        if (pid && !placementIds.includes(pid)) {
          placementIds.push(pid);
        }
      });
    });

    if (placementIds.length === 0) {
      alert('Tidak ditemukan data penempatan siswa pada kelompok yang dipilih.');
      return;
    }

    const confirmMsg = `Kirim request penerjunan untuk ${selectedGroupItems.length} kelompok terpilih (${placementIds.length} siswa) ke Tata Usaha?\n\nSetelah dikirim, data kelompok akan otomatis diteruskan dan muncul di menu Tata Usaha (Surat Penerjunan) untuk diproses penerbitan surat tugasnya.`;
    if (!confirm(confirmMsg)) return;

    setIsSubmittingBulkPenerjunan(true);
    try {
      const res = await fetch('/api/pokja/groups', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placementIds: placementIds,
          status: 'REQUEST_PENGANTARAN'
        })
      });

      const data = await res.json().catch(() => null);

      if (res.ok && (data?.success || data?.count !== undefined)) {
        alert(`✅ Berhasil! Request penerjunan untuk ${selectedGroupItems.length} kelompok (${placementIds.length} siswa) telah dikirim ke Tata Usaha.\n\nKelompok ini sekarang berstatus "Menunggu Surat Penerjunan" dan sudah tampil di menu Tata Usaha.`);
        setSelectedGroups([]);
        fetchGroupsData(selectedPeriodId, selectedStatus);
      } else {
        alert('Gagal request penerjunan massal: ' + (data?.error || 'Terjadi kesalahan sistem'));
      }
    } catch (e) {
      console.error('Error bulk request penerjunan:', e);
      alert('Terjadi kesalahan jaringan saat request penerjunan massal.');
    } finally {
      setIsSubmittingBulkPenerjunan(false);
    }
  };

  const handleOpenSplitModal = (group: GroupItem) => {
    setSplitSourceGroup(group);
    setSelectedSplitStudentIds([]);
    const sDate = group.startDate ? toSafeIsoString(group.startDate).split('T')[0] : '';
    const eDate = group.endDate ? toSafeIsoString(group.endDate).split('T')[0] : '';
    setSplitStartDate(sDate);
    setSplitEndDate(eDate);
    setSplitResetLetters(true);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleToggleSplitStudent = (placementId: string) => {
    setSelectedSplitStudentIds(prev =>
      prev.includes(placementId)
        ? prev.filter(id => id !== placementId)
        : [...prev, placementId]
    );
  };

  const handleSplitGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!splitSourceGroup) return;

    const allStudents = splitSourceGroup.students || splitSourceGroup.placements || [];
    const allPlacementIds = allStudents.map((s: any) => s.placementId || s.id).filter(Boolean);

    if (selectedSplitStudentIds.length === 0) {
      alert('Pilih minimal 1 siswa yang akan dipisahkan ke kelompok baru.');
      return;
    }

    if (selectedSplitStudentIds.length >= allPlacementIds.length) {
      alert('Tidak dapat memisahkan semua siswa. Sisakan minimal 1 siswa di kelompok asal. Jika ingin mengubah tanggal seluruh siswa, silakan gunakan tombol "Edit Periode".');
      return;
    }

    if (splitStartDate && splitEndDate && new Date(splitStartDate) > new Date(splitEndDate)) {
      alert('Tanggal mulai tidak boleh melebihi tanggal selesai!');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/pokja/groups/split', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourcePlacementIds: selectedSplitStudentIds,
          originalGroupPlacementIds: allPlacementIds,
          startDate: splitStartDate,
          endDate: splitEndDate,
          resetLetters: splitResetLetters
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memisahkan kelompok');

      setSuccessMsg(`Berhasil memisahkan ${selectedSplitStudentIds.length} siswa ke dalam kelompok baru!`);
      alert(`Berhasil memisahkan ${selectedSplitStudentIds.length} siswa ke dalam kelompok baru!`);
      setSplitSourceGroup(null);
      setSelectedSplitStudentIds([]);
      fetchGroupsData(selectedPeriodId, selectedStatus);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal memisahkan kelompok');
      alert(err.message || 'Gagal memisahkan kelompok');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMergeGroup = async () => {
    if (!mergeSourceGroup || !mergeTargetGroupId) return;
    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const sourcePlacementIds = mergeSourceGroup.placements?.map(p => p.placementId).filter(Boolean) || [];
      const res = await fetch('/api/pokja/groups/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourcePlacementIds,
          targetPlacementId: mergeTargetGroupId
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menggabungkan kelompok');
      
      setSuccessMsg('Kelompok berhasil digabung!');
      setMergeSourceGroup(null);
      setMergeTargetGroupId('');
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error: any) {
      setErrorMsg(error.message);
    } finally {
      setSubmitting(false);
    }
  };


    const handleRequestPenarikan = async (group: GroupItem) => {
      if (!confirm('Apakah Anda yakin ingin request penarikan untuk kelompok ini ke Tata Usaha?')) return;
      
      const rawList = group.placements || group.students || [];
      const placementIds = rawList.map((p: any) => p.id || p.placementId).filter(Boolean);
  
      try {
        const res = await fetch('/api/pokja/groups', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            placementIds: placementIds,
            status: 'REQUEST_PENARIKAN'
          })
        });
        if (res.ok) {
          alert('Berhasil mengirim request penarikan ke Tata Usaha!');
          fetchGroupsData(selectedPeriodId, selectedStatus);
        } else {
          alert('Gagal request penarikan');
        }
      } catch (e) {
        alert('Terjadi kesalahan jaringan');
      }
    };

    const handleCancelRequestPenarikan = async (group: GroupItem) => {
      if (!confirm('Apakah Anda yakin ingin membatalkan request penarikan untuk kelompok ini?\n\nStatus kelompok akan dikembalikan ke status sebelumnya (sebelum request penarikan).')) return;
      
      const rawList = group.placements || group.students || [];
      const placementIds = rawList.map((p: any) => p.id || p.placementId).filter(Boolean);

      if (placementIds.length === 0) {
        alert('Tidak ditemukan data penempatan siswa.');
        return;
      }

      // Cek apakah sudah pernah ada surat penerjunan untuk menentukan status pengembalian
      const hasPengantaran = Boolean(group.suratPengantaranUrl) || rawList.some((p: any) => Boolean(p.suratPengantaranUrl || p.nomorPengantaran));
      const revertedStatus = hasPengantaran ? 'PENGANTARAN_DITERBITKAN' : 'DISETUJUI_INDUSTRI';

      try {
        const res = await fetch('/api/pokja/groups', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            placementIds: placementIds,
            status: revertedStatus
          })
        });
        if (res.ok) {
          alert('Request penarikan berhasil dibatalkan. Status kelompok telah dikembalikan.');
          fetchGroupsData(selectedPeriodId, selectedStatus);
        } else {
          const err = await res.json().catch(() => null);
          alert('Gagal membatalkan request penarikan: ' + (err?.error || 'Kesalahan sistem'));
        }
      } catch (e) {
        alert('Terjadi kesalahan jaringan');
      }
    };

    // 🚀 Aksi Massal: Bulk Request Penarikan ke Tata Usaha
    const handleBulkRequestPenarikan = async () => {
      const selectedGroupItems = filteredGroups.filter(g => {
        const key = g.groupKey || g.groupId || g.industryId || '';
        return selectedGroups.includes(key);
      });

      if (selectedGroupItems.length === 0) {
        alert('Pilih setidaknya satu kelompok terlebih dahulu.');
        return;
      }

      // Ambil seluruh placement ID dari kelompok-kelompok yang dipilih
      const placementIds: string[] = [];
      selectedGroupItems.forEach(group => {
        const rawList = group.placements || group.students || [];
        rawList.forEach((p: any) => {
          const pid = p.id || p.placementId;
          if (pid && !placementIds.includes(pid)) {
            placementIds.push(pid);
          }
        });
      });

      if (placementIds.length === 0) {
        alert('Tidak ditemukan data penempatan siswa pada kelompok yang dipilih.');
        return;
      }

      const confirmMsg = `Kirim request penarikan untuk ${selectedGroupItems.length} kelompok terpilih (${placementIds.length} siswa) ke Tata Usaha?\n\nSetelah dikirim, data kelompok akan otomatis diteruskan dan muncul di menu Tata Usaha (Surat Penarikan) untuk diproses penerbitan surat penarikannya.`;
      if (!confirm(confirmMsg)) return;

      setIsSubmittingBulkPenarikan(true);
      try {
        const res = await fetch('/api/pokja/groups', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            placementIds: placementIds,
            status: 'REQUEST_PENARIKAN'
          })
        });

        const data = await res.json().catch(() => null);

        if (res.ok && (data?.success || data?.count !== undefined)) {
          alert(`✅ Berhasil! Request penarikan untuk ${selectedGroupItems.length} kelompok (${placementIds.length} siswa) telah dikirim ke Tata Usaha.\n\nKelompok ini sekarang berstatus "Menunggu di TU" dan sudah tampil di menu Tata Usaha -> Surat Penarikan.`);
          setSelectedGroups([]);
          fetchGroupsData(selectedPeriodId, selectedStatus);
        } else {
          alert('Gagal request penarikan massal: ' + (data?.error || 'Terjadi kesalahan sistem'));
        }
      } catch (e) {
        console.error('Error bulk request penarikan:', e);
        alert('Terjadi kesalahan jaringan saat request penarikan massal.');
      } finally {
        setIsSubmittingBulkPenarikan(false);
      }
    };
    

  const handleUploadSuratGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetGroup) return;

    if (!inputLetterNumber.trim()) {
      setErrorMsg('Silakan masukkan Nomor Surat resmi terlebih dahulu!');
      return;
    }

    if (!suratBase64) {
      setErrorMsg('Silakan pilih berkas Surat (PDF/Gambar)!');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    const rawList = targetGroup.placements || targetGroup.students || [];
    const placementIds = rawList.map((p: any) => p.placementId || p.id).filter(Boolean);

    try {
      const res = await fetch('/api/pokja/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId: targetGroup.groupId,
          industryId: targetGroup.industryId,
          placementIds: placementIds,
          letterNumber: inputLetterNumber.trim(),
          letterDate: inputLetterDate.trim(),
          suratTugasUrl: suratBase64 
        })
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setGroups(prev => prev.map(item => (item.groupId === targetGroup.groupId || item.groupKey === targetGroup.groupKey) ? { 
          ...item, 
          suratTugasUrl: json.suratTugasUrl || suratBase64,
          letterNumber: inputLetterNumber.trim(),
          letterUploadedAt: toSafeIsoString(inputLetterDate)
        } : item));

        setSuccessMsg(json.message || `Surat No. ${inputLetterNumber} berhasil diperbarui & tersimpan di database!`);
        setTargetGroup(null);
        setSuratBase64('');
        setInputLetterNumber('');
        setInputLetterDate('');
        setDateDetectedNotice('');
        setSelectedFileName('');
        fetchGroupsData();
      } else {
        setErrorMsg(json.error || 'Gagal menyimpan Nomor Surat ke database.');
      }
    } catch (err) {
      console.error('Error uploading group letter:', err);
      setErrorMsg('Terjadi kesalahan koneksi saat menyimpan berkas ke database.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadBalasanGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetGroupBalasan) return;

    if (!balasanBase64) {
      setErrorMsg('Silakan pilih berkas Surat Balasan (PDF/Gambar)!');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    const rawList = targetGroupBalasan.placements || targetGroupBalasan.students || [];
    const placementIds = rawList.map((p: any) => p.placementId || p.id).filter(Boolean);

    try {
      const res = await fetch('/api/pokja/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placementIds: placementIds,
          suratBalasanUrl: balasanBase64
        })
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setGroups(prev => prev.map(item => (item.groupId === targetGroupBalasan.groupId || item.groupKey === targetGroupBalasan.groupKey) ? { 
          ...item, 
          suratBalasanUrl: json.suratBalasanUrl || balasanBase64,
        } : item));

        setSuccessMsg('Surat Balasan berhasil diunggah!');
        setTimeout(() => {
          setTargetGroupBalasan(null);
          setBalasanBase64('');
          setBalasanFileName('');
          fetchGroupsData();
        }, 1500);
      } else {
        setErrorMsg(json.error || 'Gagal mengunggah surat balasan');
      }
    } catch (error) {
      console.error('Error uploading balasan:', error);
      setErrorMsg('Terjadi kesalahan jaringan');
    } finally {
      setSubmitting(false);
    }
  };


  const handleSavePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPeriodGroup) return;

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');
    
    try {
      const rawList = editPeriodGroup.placements || editPeriodGroup.students || [];
      const placementIds = rawList.map((p: any) => p.placementId || p.id).filter(Boolean);

      const res = await fetch('/api/pokja/groups/period', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placementIds,
          startDate: editStartDate,
          endDate: editEndDate,
        })
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setSuccessMsg('Periode Prakerin berhasil diperbarui!');
        setEditPeriodGroup(null);
        fetchGroupsData();
      } else {
        setErrorMsg(json.error || 'Gagal memperbarui periode prakerin.');
      }
    } catch (err) {
      console.error('Error updating period:', err);
      setErrorMsg('Terjadi kesalahan saat memperbarui periode.');
    } finally {
      setSubmitting(false);
    }
  };

  // ----------------------------------------------------------------------
  // 🌟 GENERATOR LEMBAR KONFIRMASI PENGAJUAN PKL (BALASAN DUDI)
  // ----------------------------------------------------------------------
  const handleOpenConfirmationModal = async (group: GroupItem) => {
    setConfirmationGroup(group);

    // 1. Nomor Surat Permohonan
    const lNumber = group.letterNumber || '400.14.5.4 / 420 / 2026';

    // 2. Default Tanggal Surat dari database atau hari ini
    let initialDate = formatDateIndonesia(group.letterUploadedAt);
    if (!initialDate || initialDate === '-') {
      initialDate = formatDateIndonesia(new Date().toISOString());
    }

    // 3. Durasi Bulan Pelaksanaan & Tanggal Mulai/Selesai: Dibiarkan kosong (titik-titik) agar fleksibel diisi industri
    const defaultMonths = '……';
    const defaultStartDate = '………………………….';
    const defaultEndDate = '……………………..';

    // 4. Kota Penandatangan (Ambil Kabupaten dari industri atau fallback Kabupaten Tegal)
    let citySign = group.regency || '';
    if (!citySign || citySign === '-') {
      citySign = 'Kabupaten Tegal';
    }

    // 5. Keilmuan / Materi Default (sesuai jurusan Pokja TKJ)
    const competenciesDefault = 'Jaringan Komputer / Fiber Optik / Cloud Computing / Administrasi Server / Programming / Lainnya';

    setConfirmationForm({
      letterNumber: lNumber,
      letterDate: initialDate,
      durationMonths: defaultMonths,
      startDate: defaultStartDate,
      endDate: defaultEndDate,
      competencies: competenciesDefault,
      city: citySign,
      schoolName: 'SMKN 1 Adiwerna',
      isDateAutoDetected: false,
      detectingDate: Boolean(group.suratTugasUrl)
    });

    // 7. 🌟 DETEKSI OTOMATIS TANGGAL DARI PDF SURAT PENGAJUAN (JIKA ADA TEXT LAYER)
    if (group.suratTugasUrl) {
      try {
        const detected = await detectDateFromPdfSource(group.suratTugasUrl);
        if (detected.isDetected && detected.dateStr) {
          setConfirmationForm(prev => ({
            ...prev,
            letterDate: detected.dateStr!,
            isDateAutoDetected: true,
            detectingDate: false
          }));
          return;
        }
      } catch (err) {
        console.warn('Gagal membaca tanggal dari PDF surat pengajuan:', err);
      }
    }

    setConfirmationForm(prev => ({
      ...prev,
      detectingDate: false
    }));
  };

  // Helper Pembuat Template HTML Standalone Kertas A4 yang Presisi
  const getConfirmationLetterHtml = (group: GroupItem, form: typeof confirmationForm) => {
    const studentList = group.students || group.placements || [];
    const studentRows = studentList.map((item, idx) => {
      const student = item.student || item;
      const nis = student.nis || '-';
      const name = (student.name || student.studentName || '-').toUpperCase();
      return `
        <tr>
          <td style="border: 1px solid #000; padding: 6px 8px; text-align: center; font-size: 11pt;">${idx + 1}</td>
          <td style="border: 1px solid #000; padding: 6px 8px; text-align: center; font-size: 11pt;">${nis}</td>
          <td style="border: 1px solid #000; padding: 6px 8px; text-align: left; font-size: 11pt; font-weight: 500;">${name}</td>
          <td style="border: 1px solid #000; padding: 6px 8px; text-align: center; font-size: 11pt; white-space: nowrap;">Diterima / Ditolak *</td>
        </tr>
      `;
    }).join('');

    const currentYear = new Date().getFullYear();

    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Konfirmasi Pengajuan PKL - ${group.industryName}</title>
  <style>
    @page {
      size: 215.9mm 330.2mm;
      margin: 18mm 20mm 15mm 20mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      font-family: 'Times New Roman', Times, serif;
      font-size: 12pt;
      line-height: 1.5;
      color: #000000;
      background-color: #ffffff;
      margin: 0;
      padding: 0;
    }
    .a4-page {
      width: 100%;
      max-width: 170mm;
      margin: 0 auto;
      padding: 0;
    }
    .title-block {
      text-align: center;
      margin-bottom: 24px;
    }
    .title-block h1 {
      font-size: 14pt;
      font-weight: bold;
      margin: 0;
      letter-spacing: 0.5px;
    }
    .title-block h2 {
      font-size: 12.5pt;
      font-weight: bold;
      margin: 4px 0 0 0;
      letter-spacing: 0.2px;
    }
    .recipient-block {
      margin-left: 55%;
      margin-bottom: 22px;
      line-height: 1.35;
      font-size: 12pt;
    }
    .paragraph {
      text-align: justify;
      line-height: 1.6;
      margin-bottom: 16px;
      text-justify: inter-word;
    }
    .students-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      margin-bottom: 16px;
    }
    .students-table th {
      border: 1px solid #000;
      padding: 6px 8px;
      font-weight: bold;
      text-align: center;
      font-size: 11pt;
      background-color: #fafafa;
    }
    .students-table td {
      border: 1px solid #000;
      padding: 6px 8px;
    }
    .competency-block {
      text-align: justify;
      line-height: 1.6;
      margin-bottom: 16px;
    }
    .closing-block {
      text-align: justify;
      line-height: 1.6;
      margin-bottom: 24px;
    }
    .signature-block {
      margin-left: 55%;
      text-align: left;
      line-height: 1.4;
      margin-bottom: 20px;
      page-break-inside: avoid;
    }
    .signature-space {
      height: 70px;
    }
    .signature-line {
      border-bottom: 1px solid #000;
      width: 220px;
      margin-bottom: 4px;
    }
    .footnote-block {
      font-size: 9pt;
      font-style: italic;
      line-height: 1.4;
      margin-top: 15px;
      border-top: 1px dashed #ccc;
      padding-top: 8px;
      page-break-inside: avoid;
    }
    @media print {
      body {
        background: transparent;
        padding: 0;
      }
      .a4-page {
        max-width: 100%;
      }
      .footnote-block {
        border-top: none;
      }
    }
  </style>
</head>
<body>
  <div class="a4-page">
    <div class="title-block">
      <h1>KONFIRMASI</h1>
      <h2>PENGAJUAN KEGIATAN PRAKTEK KERJA LAPANGAN(PKL)</h2>
    </div>

    <div class="recipient-block">
      <div>Kepada Yth.</div>
      <div style="font-weight: bold;">Kepala ${form.schoolName}</div>
      <div>di _</div>
      <div style="padding-left: 24px;">Tempat</div>
    </div>

    <div class="paragraph">
      Berdasarkan dengan surat permohonan Prakerin dari ${form.schoolName} sesuai dengan nomor ajuan <strong>${form.letterNumber}</strong> tanggal <strong>${form.letterDate}</strong>. Maka dengan ini kami <strong>MENERIMA / MENOLAK *</strong> untuk melaksanakan kegiatan tersebut sesuai dengan syarat dan ketentuan yang berlaku di Perusahaan/Instansi <strong>${group.industryName}</strong> selama <strong>${form.durationMonths}</strong> bulan dan terhitung mulai <strong>${form.startDate}</strong> sampai <strong>${form.endDate}</strong>.
    </div>

    <div style="margin-bottom: 6px;">
      Adapun peserta dalam kegiatan PKL di Instansi/Perusahan kami adalah:
    </div>

    <table class="students-table">
      <thead>
        <tr>
          <th style="width: 40px;">No</th>
          <th style="width: 120px;">NIS</th>
          <th>Nama</th>
          <th style="width: 170px;">Status</th>
        </tr>
      </thead>
      <tbody>
        ${studentRows}
      </tbody>
    </table>

    <div class="competency-block">
      Dengan bidang keilmuan / materi selama kegiatan Prakerin adalah di bidang <strong>${form.competencies}</strong><br/>
      …………………………………………………………………… *
    </div>

    <div class="closing-block">
      Demikian surat keteragan ini kami buat atas perhatian dan kerjasamanya kami ucapakan terimakasih.
    </div>

    <div class="signature-block">
      <div>…………….., ……………….. ${currentYear}</div>
      <div style="font-weight: bold; margin-top: 2px;">a.n ${group.industryName}</div>
      <div class="signature-space"></div>
      <div class="signature-line"></div>
      <div>Jabatan:</div>
    </div>

    <div class="footnote-block">
      <div>*) Coret yang tidak perlu</div>
      <div>**) Jumlah siswa yang di terima menyesuaikan kebijakan Instansi/Perusahaan</div>
    </div>
  </div>
</body>
</html>`;
  };

  // Handler Print Langsung Lembar Konfirmasi A4
  const handlePrintConfirmationLetter = () => {
    if (!confirmationGroup) return;
    const html = getConfirmationLetterHtml(confirmationGroup, confirmationForm);
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 350);
    }
  };

  // Handler Buka di Tab Baru Standalone HTML
  const handleOpenConfirmationInNewTab = () => {
    if (!confirmationGroup) return;
    const html = getConfirmationLetterHtml(confirmationGroup, confirmationForm);
    const newWindow = window.open('', '_blank');
    if (newWindow) {
      newWindow.document.open();
      newWindow.document.write(html);
      newWindow.document.close();
    }
  };

  // ----------------------------------------------------------------------
  // 🌟 EKSEKUSI HAPUS KELOMPOK (RESET STATUS PENEMPATAN ANGGOTA KELOMPOK)
  // ----------------------------------------------------------------------
  const confirmDeleteGroup = async () => {
    if (!deleteTargetGroup) return;

    setDeleting(true);
    setErrorMsg('');
    setSuccessMsg('');

    const rawList = deleteTargetGroup.placements || deleteTargetGroup.students || [];
    const placementIds = rawList.map((p: any) => p.placementId || p.id).filter(Boolean);

    try {
      let queryParam = '';
      if (placementIds.length > 0) {
        queryParam = `placementIds=${encodeURIComponent(placementIds.join(','))}`;
      } else if (deleteTargetGroup.industryId) {
        queryParam = `industryId=${encodeURIComponent(deleteTargetGroup.industryId)}`;
      }

      const res = await fetch(`/api/pokja/groups?${queryParam}`, {
        method: 'DELETE'
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setSuccessMsg(json.message || 'Kelompok berhasil dihapus. Status siswa telah di-reset!');
        setDeleteTargetGroup(null);
        fetchGroupsData();
      } else {
        setErrorMsg(json.error || 'Gagal menghapus kelompok.');
      }
    } catch (err) {
      console.error('Error deleting group:', err);
      setErrorMsg('Terjadi kesalahan koneksi saat menghapus kelompok.');
    } finally {
      setDeleting(false);
    }
  };

  // ----------------------------------------------------------------------
  // 🌟 EKSEKUSI HAPUS SISWA INDIVIDUAL DARI KELOMPOK
  // ----------------------------------------------------------------------
  const confirmDeleteStudent = async () => {
    if (!deleteTargetStudent) return;

    setDeleting(true);
    setErrorMsg('');
    setSuccessMsg('');

    const targetPlacementId = deleteTargetStudent.placementId || deleteTargetStudent.id;

    if (!targetPlacementId) {
      setErrorMsg('ID Penempatan siswa tidak valid.');
      setDeleting(false);
      return;
    }

    try {
      const res = await fetch(`/api/pokja/groups?placementId=${encodeURIComponent(targetPlacementId)}`, {
        method: 'DELETE'
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setSuccessMsg(json.message || 'Siswa berhasil dikeluarkan dari kelompok & statusnya di-reset.');
        setDeleteTargetStudent(null);
        fetchGroupsData();
      } else {
        setErrorMsg(json.error || 'Gagal mengeluarkan siswa dari kelompok.');
      }
    } catch (err) {
      console.error('Error deleting student placement:', err);
      setErrorMsg('Terjadi kesalahan koneksi saat mengeluarkan siswa.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className={`min-h-screen p-8 flex flex-col justify-center items-center space-y-4 ${
        theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}>
        <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
        <div className="flex flex-col items-center">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-300">
            {loadingStage}
          </p>
          <p className="text-xs text-slate-500 mt-1 text-center max-w-sm">
            Harap tunggu, sistem sedang memproses data kelompok dan surat Pokja...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen p-6 sm:p-10 space-y-8 transition-colors duration-300 pb-28 ${
      theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-100/80 text-slate-900'
    }`}>
      <PokjaSubNav group="kelompok" />

      {/* HEADER BANNER - BADGE JURUSAN & TOMBOL ACTION */}
      <div className={`p-8 rounded-2xl border shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${
        theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
      }`}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/30">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Modul Pokja Prakerin — {userRole}</span>
            </span>

            {/* BADGE JURUSAN TERIKAT */}
            <span className="inline-flex items-center space-x-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/30">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Jurusan: {pokjaDepartment}</span>
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Kelompok Prakerin & Pembimbing Industri 👥
          </h1>
          <p className="text-xs text-slate-700 dark:text-slate-400 max-w-2xl font-medium">
            Halaman ini menampilkan kelompok siswa terverifikasi khusus untuk <strong>{pokjaDepartment}</strong>. Kelola pembimbing industri, nomor surat permohonan, filter periode, serta hapus kelompok dummy jika diperlukan.
          </p>
        </div>

        {/* GROUP ACTION BUTTONS */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* 🌟 TOGGLE MODE TTE RESMI */}
          <button
            type="button"
            onClick={() => setUseTteMode(!useTteMode)}
            className={`px-4 py-2.5 rounded-2xl text-xs font-semibold transition-colors flex items-center space-x-2 border shadow-md cursor-pointer ${
              useTteMode
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-500/40'
                : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
            }`}
            title="Aktifkan / Nonaktifkan QR Code TTE Resmi BSSN pada Surat Permohonan PKL"
          >
            <ShieldCheck className={`w-4 h-4 ${useTteMode ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
            <span>TTE: {useTteMode ? 'AKTIF (QR)' : 'CETAK LANGSUNG'}</span>
          </button>


          {/* 🌟 TOMBOL EKSPOR CSV */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-4 py-2.5 rounded-2xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors flex items-center space-x-2 shadow-sm cursor-pointer border border-emerald-500/30"
            title="Ekspor Data Kelompok ke Format CSV Excel"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </button>

          <button
            type="button"
            onClick={() => fetchGroupsData()}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-colors flex items-center space-x-2 cursor-pointer border shadow-md ${
              theme === 'dark'
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ALERT NOTIFIKASI */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-400 text-xs font-bold flex items-center space-x-2 animate-in fade-in duration-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-400 text-xs font-bold flex items-center space-x-2 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 🌟 NAVIGASI TAB MENU: SEMUA | TAHAP PENERJUNAN | TAHAP PENARIKAN */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            setActiveTabMode('ALL');
            setSelectedGroups([]);
          }}
          className={`px-4 py-2.5 rounded-2xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer border ${
            activeTabMode === 'ALL'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
              : theme === 'dark'
              ? 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 shadow-sm'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Semua Kelompok</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${activeTabMode === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
            {groups.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTabMode('PENERJUNAN');
            setSelectedGroups([]);
          }}
          className={`px-4 py-2.5 rounded-2xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer border ${
            activeTabMode === 'PENERJUNAN'
              ? 'bg-teal-600 text-white border-teal-600 shadow-md'
              : theme === 'dark'
              ? 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 shadow-sm'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>Menu Penerjunan PKL</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${activeTabMode === 'PENERJUNAN' ? 'bg-white/20 text-white' : 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400'}`}>
            {penerjunanEligibleCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTabMode('PENARIKAN');
            setSelectedGroups([]);
          }}
          className={`px-4 py-2.5 rounded-2xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer border ${
            activeTabMode === 'PENARIKAN'
              ? 'bg-purple-600 text-white border-purple-600 shadow-md'
              : theme === 'dark'
              ? 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 shadow-sm'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Menu Penarikan PKL</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${activeTabMode === 'PENARIKAN' ? 'bg-white/20 text-white' : 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400'}`}>
            {penarikanEligibleCount}
          </span>
        </button>
      </div>

      {activeTabMode === 'PENERJUNAN' && (
        <div className={`px-4 py-2.5 rounded-2xl border text-xs flex items-center gap-2.5 ${
          theme === 'dark'
            ? 'bg-teal-950/40 border-teal-800/60 text-teal-200'
            : 'bg-teal-50 border-teal-200 text-teal-800'
        }`}>
          <Truck className="w-4 h-4 shrink-0 text-teal-600 dark:text-teal-400" />
          <span>
            Menampilkan kelompok yang <strong>sudah mendapat balasan diterima dari industri</strong> dan <strong>belum terbit surat penerjunannya</strong>.
          </span>
        </div>
      )}

      {/* SEARCH BAR & FILTER PERIODE/STATUS SECTION */}
      <div className={`p-6 rounded-2xl border shadow-sm flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4 transition-colors ${
        theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'
      }`}>
        {/* 🌟 DROPDOWN FILTER PERIODE PKL & STATUS */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          {/* FILTER PERIODE */}
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-400">
              Periode:
            </span>
            <select
              value={selectedPeriodId}
              onChange={(e) => handlePeriodChange(e.target.value)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-semibold border outline-none cursor-pointer transition-colors ${
                theme === 'dark'
                  ? 'bg-slate-950 border-slate-800 text-indigo-300 focus:border-indigo-500'
                  : 'bg-slate-50 border-slate-300 text-indigo-900 focus:border-indigo-600 shadow-sm'
              }`}
            >
              <option value="ALL">Semua Periode</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.isActive ? '(AKTIF)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* PILLS 5 TAHAP UTAMA + COUNTER */}
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { key: 'ALL', label: 'Semua Aktif', count: stageCounts.ALL },
              { key: 'SURAT', label: '1. Permohonan & Balasan', count: stageCounts.SURAT },
              { key: 'PENERJUNAN', label: '2. Siap Penerjunan', count: stageCounts.PENERJUNAN },
              { key: 'AKTIF_PKL', label: '3. Sudah Penerjunan', count: stageCounts.AKTIF_PKL },
              { key: 'SUDAH_DITARIK', label: '4. Sudah Ditarik', count: stageCounts.SUDAH_DITARIK },
              { key: 'SELESAI', label: '5. Selesai', count: stageCounts.SELESAI }
            ] as const).map((pill) => {
              const active = selectedStatus === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => handleStatusChange(pill.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : theme === 'dark'
                        ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{pill.label}</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums leading-none ${
                    active
                      ? 'bg-white/20 text-white'
                      : theme === 'dark'
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-slate-200/80 text-slate-700'
                  }`}>
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SEARCH BAR */}
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari Industri, Periode, No Surat, Siswa..."
            className={`w-full pl-10 pr-4 py-2.5 rounded-2xl text-xs font-semibold border outline-none transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 ${
              theme === 'dark' 
                ? 'bg-slate-950 border-slate-800 text-slate-100 focus:border-indigo-500' 
                : 'bg-white border-slate-300 text-slate-900 focus:border-indigo-600 shadow-sm'
            }`}
          />
        </div>
      </div>

      {/* STATISTIK KELOMPOK & PILIH SEMUA */}
      <div className="flex flex-wrap justify-between items-center gap-3 text-xs font-semibold text-slate-700 dark:text-slate-300 px-2">
        <div className="flex items-center gap-3">
          {filteredGroups.length > 0 && (
            <label className="inline-flex items-center gap-2 cursor-pointer select-none bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={toggleSelectAll}
                className="w-4 h-4 rounded cursor-pointer accent-indigo-600"
              />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {isAllSelected ? 'Batal Pilih Semua' : 'Pilih Semua'}
              </span>
            </label>
          )}
          <span>Menampilkan <strong>{filteredGroups.length}</strong> Kelompok Terverifikasi ({pokjaDepartment})</span>
          {completedGroupsCount > 0 && selectedStatus === 'ALL' && (
            <button
              type="button"
              onClick={() => setShowCompletedGroups(prev => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                showCompletedGroups
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                  : theme === 'dark'
                    ? 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>
                {showCompletedGroups
                  ? `Sembunyikan Kelompok Selesai (${completedGroupsCount})`
                  : `Tampilkan Kelompok Selesai (${completedGroupsCount})`}
              </span>
            </button>
          )}
        </div>
        <span>Total Siswa Terverifikasi: <strong>{filteredGroups.reduce((acc, g) => acc + (g.students || g.placements || []).length, 0)}</strong> Orang</span>
      </div>

      {/* INPUT FILE HIDDEN UNTUK PICKER */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".pdf,image/*"
        className="hidden"
      />

      {/* MASS ACTION BAR */}
      {selectedGroups.length > 0 && (
        <div className="sticky top-4 z-40 mb-6 p-4 rounded-2xl shadow-sm bg-indigo-600 border border-indigo-500 text-white flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center space-x-3">
            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-white/20 font-bold">{selectedGroups.length}</span>
            <span className="font-bold">Kelompok Terpilih</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* BULK REQUEST PENERJUNAN BUTTON */}
            <button
              type="button"
              disabled={isSubmittingBulkPenerjunan}
              onClick={handleBulkRequestPenerjunan}
              className="px-4 py-2 bg-teal-500 hover:bg-teal-400 active:bg-teal-600 disabled:opacity-60 text-white font-bold rounded-xl text-sm flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
              title="Kirim Request Penerjunan ke Tata Usaha untuk kelompok terpilih"
            >
              {isSubmittingBulkPenerjunan ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Truck className="w-4 h-4" />
              )}
              <span>Request Penerjunan ({selectedGroups.length})</span>
            </button>

            {/* BULK REQUEST PENARIKAN BUTTON */}
            <button
              type="button"
              disabled={isSubmittingBulkPenarikan}
              onClick={handleBulkRequestPenarikan}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 disabled:opacity-60 text-white font-bold rounded-xl text-sm flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
              title="Kirim Request Penarikan ke Tata Usaha untuk kelompok terpilih"
            >
              {isSubmittingBulkPenarikan ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Award className="w-4 h-4" />
              )}
              <span>Request Penarikan ({selectedGroups.length})</span>
            </button>

            <button
              onClick={async () => {
                if (selectedGroups.length === 0) {
                  alert('Pilih minimal satu kelompok terlebih dahulu.');
                  return;
                }
                try {
                  const res = await fetch('/api/pokja/groups/download-docx', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ groupIds: selectedGroups, format: 'merged' })
                  });
                  if (!res.ok) {
                    const err = await res.json().catch(() => null);
                    throw new Error(err?.error || 'Gagal download');
                  }
                  const blob = await res.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'Laporan_Massal_Permohonan.docx';
                  a.click();
                  URL.revokeObjectURL(url);
                } catch(e: any) { alert(e?.message || 'Gagal mendownload'); }
              }}
              className="px-4 py-2 bg-white text-indigo-600 hover:bg-indigo-50 font-bold rounded-xl text-sm flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Massal (Gabungan)</span>
            </button>
            <button
              onClick={() => setShowMassUploadModal(true)}
              className="px-4 py-2 bg-emerald-500 text-white hover:bg-emerald-400 font-bold rounded-xl text-sm flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Unggah Massal Laporan</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedGroups([])}
              className="px-3 py-2 bg-indigo-700/60 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              title="Batalkan seleksi kelompok"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* DAFTAR KARTU KELOMPOK SISWA PER INDUSTRI */}
      <div className="space-y-6">
        {filteredGroups.length > 0 ? (
          filteredGroups.map((group) => {
            const groupKey = group.groupKey || group.groupId || group.industryId || '';
            const isPendingGroup = !group.suratTugasUrl || group.placements?.some((p: any) => p.status === 'PEMBUATAN_SURAT' || p.status === 'DISETUJUI');
            const hasSurat = Boolean(group.suratTugasUrl || group.letterNumber) && !isPendingGroup;
            const isTelahDitarik = Boolean(group.suratPenarikanUrl) || Boolean(group.placements?.some((p: any) => Boolean(p.suratPenarikanUrl) || ['TELAH_DITARIK', 'MENUNGGU_PENARIKAN', 'PENARIKAN_DITERBITKAN'].includes(p.status)));
            const studentList = group.students || group.placements || [];
            const groupDeptName = group.departmentName || pokjaDepartment;
            const rawLogo = typeof group.industryLogoUrl === 'string' ? group.industryLogoUrl.trim() : '';
            const logoSrc =
              rawLogo && rawLogo.toLowerCase() !== 'null' && rawLogo.toLowerCase() !== 'undefined'
                ? rawLogo.startsWith('http://') || rawLogo.startsWith('https://') || rawLogo.startsWith('data:') || rawLogo.startsWith('/')
                  ? rawLogo.replace(/\\/g, '/')
                  : `/${rawLogo.replace(/\\/g, '/')}`
                : null;

            return (
              <div
                key={groupKey}
                className={`relative overflow-hidden p-6 sm:p-8 rounded-2xl border shadow-sm space-y-6 transition-colors ${
                  theme === 'dark'
                    ? 'bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800/80 border-slate-800 hover:border-slate-700'
                    : 'bg-gradient-to-br from-white via-white to-slate-50 border-slate-200/90 hover:border-indigo-300'
                }`}
              >
                {/* SILUET LOGO PERUSAHAAN DI LATAR BELAKANG */}
                {logoSrc && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute -right-4 -top-4 w-44 h-44 sm:w-56 sm:h-56 opacity-[0.22] dark:opacity-[0.24] flex items-center justify-center"
                  >
                    <img
                      src={logoSrc}
                      alt=""
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        const img = e.currentTarget as HTMLImageElement;
                        const cur = img.getAttribute('src') || '';
                        if (cur.startsWith('/uploads/') && !img.dataset.retried) {
                          img.dataset.retried = '1';
                          img.src = `/api/uploads/${cur.slice('/uploads/'.length)}`;
                          return;
                        }
                        img.style.display = 'none';
                      }}
                    />
                  </div>
                )}

                {/* HEADER KELOMPOK INDUSTRI */}
                <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-inherit pb-5">
                  <div className="flex items-start gap-3.5">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <input type="checkbox" checked={selectedGroups.includes(groupKey)} onChange={() => toggleGroupSelection(groupKey)} className="w-5 h-5 rounded cursor-pointer accent-indigo-600 shrink-0" />
                        {logoSrc ? (
                          <div className={`w-9 h-9 rounded-xl border p-1 flex items-center justify-center shrink-0 overflow-hidden ${
                            theme === 'dark' ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                          }`}>
                            <img
                              src={logoSrc}
                              alt={`Logo ${group.industryName || 'Industri'}`}
                              className="max-w-full max-h-full object-contain"
                              onError={(e) => {
                                const img = e.currentTarget as HTMLImageElement;
                                const cur = img.getAttribute('src') || '';
                                if (cur.startsWith('/uploads/') && !img.dataset.retried) {
                                  img.dataset.retried = '1';
                                  img.src = `/api/uploads/${cur.slice('/uploads/'.length)}`;
                                  return;
                                }
                                img.style.display = 'none';
                                const fallback = img.nextElementSibling as HTMLElement | null;
                                if (fallback) fallback.style.display = 'flex';
                              }}
                            />
                            <span className="hidden items-center justify-center w-full h-full text-xs font-bold text-indigo-600 dark:text-indigo-400">
                              {group.industryName?.[0]?.toUpperCase() || 'D'}
                            </span>
                          </div>
                        ) : (
                          <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        )}
                        <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                          {group.industryName}
                        </h3>

                      {/* BADGE JURUSAN */}
                      <span className="px-3 py-1 rounded-xl text-xs font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/30 flex items-center space-x-1.5">
                        <GraduationCap className="w-3.5 h-3.5" />
                        <span>{groupDeptName}</span>
                      </span>

                      {group.periodName && (
                        <span className="px-2.5 py-1 rounded-xl text-[10px] font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/30 flex items-center space-x-1">
                          <Calendar className="w-3 h-3" />
                          <span>{group.periodName}</span>
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-bold text-slate-700 dark:text-slate-400">
                      {group.industryAddress || 'Alamat Industri Terdaftar di Sistem Pokja'}
                    </p>

                    {/* 🌟 PENAMPILAN PERIODE PRAKERIN KELOMPOK (TERSAMPAN SAAT INI) */}
                    <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-2xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 text-xs">
                      <div className="flex items-center space-x-1.5 font-bold text-indigo-950 dark:text-indigo-200">
                        <CalendarDays className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span>Periode Prakerin Kelompok (Tersimpan):</span>
                      </div>
                      {group.startDate && group.endDate ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 px-3 py-1 rounded-xl border border-indigo-100 dark:border-indigo-900 shadow-xs">
                            {formatDateIndonesia(group.startDate)} s/d {formatDateIndonesia(group.endDate)}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 border border-emerald-500/30">
                            ✓ Tersimpan Saat Ini
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-amber-700 dark:text-amber-400 italic">
                            Belum diatur khusus (Gunakan tombol "Edit Periode" di samping)
                          </span>
                        </div>
                      )}
                    </div>

                    {/* PENAMPILAN NOMOR SURAT RESMI (letterNumber) YANG DI-INPUT TATA USAHA / POKJA */}
                    {group.letterNumber ? (
                      <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold">
                        <Hash className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>No. Surat Resmi (TU/Pokja): <strong className="font-mono text-emerald-950 dark:text-emerald-300">{group.letterNumber}</strong></span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-amber-500/10 text-amber-800 dark:text-amber-400 border border-amber-500/30 text-xs font-bold">
                        <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 animate-pulse" />
                        <span>Nomor Surat: <strong>Belum Di-input (Menunggu Penerbitan TU/Pokja)</strong></span>
                      </div>
                    )}
                  </div>
                </div>

                {/* STATUS & TOMBOL AKSI UTAMA POKJA */}
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <span className={`px-3.5 py-1.5 rounded-2xl text-xs font-semibold border flex items-center space-x-1.5 ${
                      isTelahDitarik
                        ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30'
                        : hasSurat
                          ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-800 dark:text-amber-400 border-amber-500/30'
                    }`}>
                      {isTelahDitarik ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                          <span>Telah Ditarik</span>
                        </>
                      ) : hasSurat ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-500" />
                          <span>Surat Permohonan Terbit</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-4 h-4 text-amber-600 dark:text-amber-500 animate-pulse" />
                          <span>Menunggu Unggah Surat</span>
                        </>
                      )}
                    </span>

                    {hasSurat && group.suratTugasUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenPdf(group.suratTugasUrl || null, `Surat Permohonan PKL (No: ${group.letterNumber || '-'}) - ${group.industryName}`);
                        }}
                        className={`p-2.5 rounded-2xl border transition-colors cursor-pointer ${
                          theme === 'dark'
                            ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                            : 'bg-white hover:bg-slate-100 text-slate-900 border-slate-300 shadow-sm'
                        }`}
                        title="Pratinjau Surat Permohonan"
                      >
                        <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      </button>
                    )}

                    {(group.suratBalasanUrl || (group.placements && group.placements.some(p => p.suratBalasanUrl))) && (() => {
                      const balasanUrl = group.suratBalasanUrl || group.placements?.find(p => p.suratBalasanUrl)?.suratBalasanUrl;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            handleOpenPdf(balasanUrl || null, `Surat Balasan Industri - ${group.industryName}`);
                          }}
                          className={`p-2.5 rounded-2xl border transition-colors cursor-pointer ${
                            theme === 'dark'
                              ? 'bg-sky-900/30 hover:bg-sky-800/40 text-sky-400 border-sky-800'
                              : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200 shadow-sm'
                          }`}
                          title="Pratinjau Surat Balasan Industri"
                        >
                          <FileCheck2 className="w-4 h-4 text-sky-600 dark:text-sky-500" />
                        </button>
                        );
                      })()}
                      
                      
                  </div>
                </div>

                {/* ANGGOTA KELOMPOK SISWA & GURU PEMBIMBING */}
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold flex items-center space-x-1.5 text-slate-800 dark:text-slate-400">
                    <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Daftar Anggota Siswa Kelompok ({studentList.length} Orang):</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {studentList.map((item: StudentItem, idx: number) => {
                      const student = item.student || item;
                      const teacherName = student.teacher?.name || student.teacherName || null;

                      return (
                        <div
                          key={item.id || item.placementId || idx}
                          className={`p-4 rounded-2xl border transition-colors space-y-3 flex flex-col justify-between relative group ${
                            theme === 'dark'
                              ? 'bg-slate-950/60 border-slate-800'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="space-y-1.5 overflow-hidden pr-6">
                            {student.id ? (
                              <Link
                                href={`/dashboard/pokja/rekap-kelas/${student.id}`}
                                className="font-semibold text-xs text-slate-900 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline block truncate"
                                title={`Lihat detail profil ${student.name || student.studentName || 'Siswa'}`}
                              >
                                {student.name || student.studentName || 'Nama Siswa'}
                              </Link>
                            ) : (
                              <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 block truncate">
                                {student.name || student.studentName || 'Nama Siswa'}
                              </span>
                            )}
                            <p className="text-[11px] text-slate-700 dark:text-slate-400 font-bold">
                              NIS: {student.nis || '-'} • {student.className || '-'}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span className="text-[10px] text-indigo-700 dark:text-indigo-400 font-semibold truncate max-w-[120px]">
                                {student.department || student.departmentName || groupDeptName}
                              </span>
                              {(() => {
                                const st = (student as any).status || (item as any).status;
                                if (st === 'TELAH_DITARIK' || st === 'MENUNGGU_PENARIKAN' || st === 'PENARIKAN_DITERBITKAN' || (item as any)?.suratPenarikanUrl || (student as any)?.suratPenarikanUrl) {
                                  return (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 whitespace-nowrap">
                                      TELAH DITARIK
                                    </span>
                                  );
                                }
                                if (st === 'REQUEST_PENARIKAN') {
                                  return (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 whitespace-nowrap">
                                      MENUNGGU DI TU
                                    </span>
                                  );
                                }
                                if (st === 'PEMBUATAN_SURAT') {
                                  return (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 whitespace-nowrap">
                                      SIAP SURAT
                                    </span>
                                  );
                                }
                                if (st === 'SURAT_DITERBITKAN' || st === 'LETTER_ISSUED') {
                                  return (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 whitespace-nowrap">
                                      SURAT TERBIT
                                    </span>
                                  );
                                }
                                if (st === 'DISETUJUI_INDUSTRI' || st === 'DITERIMA' || st === 'DITERIMA_INDUSTRI') {
                                  return (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/30 whitespace-nowrap">
                                      DISETUJUI DUDI
                                    </span>
                                  );
                                }
                                if (st) {
                                  return (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/30 whitespace-nowrap">
                                      {st.replace(/_/g, ' ')}
                                    </span>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          </div>

                          {/* TOMBOL KELUARKAN SISWA INDIVIDUAL */}
                          <button
                            type="button"
                            onClick={() => setDeleteTargetStudent(item)}
                            className="absolute top-3 right-3 p-1 rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            title="Keluarkan Siswa dari Kelompok ini"
                          >
                            <X className="w-4 h-4" />
                          </button>

                          {/* TOMBOL WHATSAPP SISWA */}
                          {student.phone && (
                            <a
                              href={`https://wa.me/${student.phone.replace(/\D/g, '').replace(/^0/, '62')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="absolute top-3 right-10 p-1 rounded-xl text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                              title={`Hubungi ${student.name || 'Siswa'} via WhatsApp`}
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}

                          {/* GURU PEMBIMBING ASSIGNMENT */}
                          <div className="pt-2.5 border-t border-slate-300 dark:border-slate-800 flex items-center justify-between text-[11px]">
                            <span className="text-[10px] text-slate-700 dark:text-slate-400 font-bold uppercase">Pembimbing:</span>
                            {student.teacher?.id && teacherName ? (
                              <Link
                                href={`/dashboard/pokja/pembimbing/${student.teacher.id}`}
                                className="font-bold px-2 py-0.5 rounded-lg text-[10px] flex items-center space-x-1 truncate max-w-[130px] bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 hover:underline"
                                title={`Lihat profil & log ${teacherName}`}
                              >
                                <User className="w-3 h-3 shrink-0" />
                                <span className="truncate">{teacherName}</span>
                              </Link>
                            ) : (
                              <span className={`font-bold px-2 py-0.5 rounded-lg text-[10px] flex items-center space-x-1 truncate max-w-[130px] ${
                                teacherName
                                  ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 border border-emerald-500/30'
                                  : 'bg-amber-500/10 text-amber-800 dark:text-amber-400 border border-amber-500/30'
                              }`} title={teacherName || 'Belum Di-assign'}>
                                <User className="w-3 h-3 shrink-0" />
                                <span className="truncate">{teacherName || 'Belum Di-assign'}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}                    </div>
                  </div>

                  {/* TOMBOL REQUEST FOOTER RESTRUCTURED */}
                  <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 flex flex-col gap-4 rounded-b-3xl mt-0">
                    
                    {/* SECTION 1: AKSI KELOMPOK */}
                    <div className="w-full flex flex-col gap-2">
                      <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        <span>Aksi Kelompok & Kelola</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Detail */}
                        <button
                          type="button"
                          onClick={() => setDetailModalGroup(group)}
                          className={`px-4 py-2.5 rounded-2xl border text-xs font-bold transition-colors flex items-center space-x-1.5 cursor-pointer ${
                            theme === 'dark'
                              ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-300'
                          }`}
                        >
                          <Eye className="w-4 h-4 text-indigo-600 dark:text-indigo-500" />
                          <span>Detail</span>
                        </button>

                        {/* Export */}
                        <button
                          type="button"
                          onClick={() => handleExportGroupToNewTab(group)}
                          className={`px-4 py-2.5 rounded-2xl border text-xs font-bold transition-colors flex items-center space-x-1.5 cursor-pointer ${
                            theme === 'dark'
                              ? 'bg-emerald-900/30 hover:bg-emerald-800/40 text-emerald-400 border-emerald-800'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                          }`}
                          title="Export Kelompok ke Spreadsheet"
                        >
                          <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-500" />
                          <span>Export</span>
                        </button>

                        {/* Edit Periode */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditPeriodGroup(group);
                            setEditStartDate(group.startDate ? toSafeIsoString(group.startDate).split('T')[0] : '');
                            setEditEndDate(group.endDate ? toSafeIsoString(group.endDate).split('T')[0] : '');
                          }}
                          className={`px-4 py-2.5 rounded-2xl border text-xs font-bold transition-colors flex items-center space-x-1.5 cursor-pointer ${
                            theme === 'dark'
                              ? 'bg-orange-900/30 hover:bg-orange-800/40 text-orange-400 border-orange-800'
                              : 'bg-orange-50 hover:bg-orange-100 text-orange-700 border-orange-200'
                          }`}
                          title="Edit Periode Prakerin"
                        >
                          <Edit3 className="w-4 h-4 text-orange-600 dark:text-orange-500" />
                          <span>Edit Periode</span>
                        </button>

                        {/* Pisah Kelompok */}
                        <button
                          type="button"
                          onClick={() => handleOpenSplitModal(group)}
                          disabled={(group.students || group.placements || []).length <= 1}
                          className={`px-4 py-2.5 rounded-2xl border text-xs font-semibold transition-colors flex items-center space-x-1.5 ${
                            (group.students || group.placements || []).length > 1
                              ? 'cursor-pointer bg-purple-600 hover:bg-purple-500 text-white shadow-sm border-purple-500 active:scale-95'
                              : 'opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700'
                          }`}
                          title={
                            (group.students || group.placements || []).length > 1
                              ? "Pisahkan siswa tertentu ke kelompok baru (misal: jika tanggal berangkat berbeda)"
                              : "Minimal 2 siswa dalam kelompok untuk dapat dipisahkan"
                          }
                        >
                          <Split className="w-4 h-4" />
                          <span>Pisah Kelompok</span>
                        </button>

                        {/* Gabung Kelompok */}
                        <button
                          type="button"
                          onClick={() => setMergeSourceGroup(group)}
                          className="px-4 py-2.5 rounded-2xl border text-xs font-semibold transition-colors flex items-center space-x-1.5 cursor-pointer bg-blue-600 hover:bg-blue-500 text-white shadow-sm border-blue-500"
                          title="Gabungkan kelompok ini ke kelompok lain"
                        >
                          <Layers className="w-4 h-4" />
                          <span>Gabung Kelompok</span>
                        </button>

                        {/* Hapus Kelompok */}
                        <button
                          type="button"
                          onClick={() => setDeleteTargetGroup(group)}
                          className="px-4 py-2.5 rounded-2xl text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500 hover:text-white transition-colors cursor-pointer flex items-center space-x-1.5 shadow-sm"
                          title="Hapus Kelompok & Reset Status Penempatan Siswa"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Hapus Kelompok</span>
                        </button>
                      </div>
                    </div>

                    {/* SECTION 2: DOKUMEN & PERSURATAN LIST */}
                    <div className="w-full flex flex-col gap-3 pt-3 border-t border-slate-200 dark:border-slate-800/60">
                      <div className="text-[10px] font-bold text-indigo-500 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        <span>Daftar Dokumen & Persuratan</span>
                      </div>

                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                        {/* 1. Surat Permohonan */}
                        <div className="flex flex-col gap-2 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300">1. Surat Permohonan PKL</h5>
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Surat Permohonan (DOCX) */}
                            <button
                              type="button"
                              onClick={() => handleDownloadSingleDocx(group)}
                              className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-blue-600 hover:bg-blue-500 text-white shadow-sm border-blue-500"
                              title="Generate & Unduh DOCX"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>DOCX</span>
                            </button>

                            {/* Preview Surat (DOCX) */}
                            <button
                              type="button"
                              onClick={() => handleOpenDocxPreview(group)}
                              className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm border-indigo-500"
                              title="Preview Surat Permohonan"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Preview</span>
                            </button>

                            {/* Hasil TTE / Upload */}
                              {hasSurat && group.suratTugasUrl && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdf(group.suratTugasUrl || null, `Surat Permohonan PKL (No: ${group.letterNumber || '-'}) - ${group.industryName}`)}
                                  className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm border-emerald-500"
                                >
                                  <FileCheck2 className="w-3.5 h-3.5" />
                                  <span>Hasil TTE / PDF</span>
                                </button>
                              )}

                              {/* Upload / Ganti */}
                              <button
                                type="button"
                                onClick={() => {
                                  setTargetGroup(group);
                                  setInputLetterNumber(group.letterNumber || '');
                                  setInputLetterDate(formatDateIndonesia(group.letterUploadedAt) !== '-' ? formatDateIndonesia(group.letterUploadedAt) : formatDateIndonesia(new Date().toISOString()));
                                  setDateDetectedNotice('');
                                  setSuratBase64('');
                                  setSelectedFileName('');
                                }}
                                className={`px-3 py-2 rounded-xl text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer border ${
                                  theme === 'dark' ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-slate-100 text-slate-700 border-slate-300'
                                }`}
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>{hasSurat ? 'Ganti' : 'Upload'}</span>
                              </button>
                            </div>
                        </div>

                        {/* 2. Surat Balasan Industri */}
                        <div className="flex flex-col gap-2 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300">2. Surat Balasan Industri</h5>
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Format Balasan DUDI */}
                            {hasSurat && (
                              <button
                                type="button"
                                onClick={() => handleOpenConfirmationModal(group)}
                                className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-purple-600 hover:bg-purple-500 text-white shadow-sm border-purple-500"
                              >
                                <FileSignature className="w-3.5 h-3.5" />
                                <span>Format Balasan</span>
                              </button>
                            )}
                            
                            {/* Preview Balasan */}
                            {(group.suratBalasanUrl || (group.placements && group.placements.some(p => p.suratBalasanUrl))) && (() => {
                              const balasanUrl = group.suratBalasanUrl || group.placements?.find(p => p.suratBalasanUrl)?.suratBalasanUrl;
                              return (
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdf(balasanUrl || null, `Surat Balasan Industri - ${group.industryName}`)}
                                  className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm border-indigo-500"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Preview</span>
                                </button>
                              );
                            })()}

                            {/* Upload Balasan */}
                            <button
                              type="button"
                              onClick={() => {
                                setTargetGroupBalasan(group);
                                setBalasanBase64('');
                                setBalasanFileName('');
                              }}
                              className={`px-3 py-2 rounded-xl text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer border ${
                                theme === 'dark' ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-slate-100 text-slate-700 border-slate-300'
                              }`}
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>{group.suratBalasanUrl ? 'Ganti Balasan' : 'Upload'}</span>
                            </button>
                          </div>
                        </div>

                        {/* 3. Surat Penerjunan */}
                        <div className="flex flex-col gap-2 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300">3. Surat Penerjunan</h5>
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Request Penerjunan */}
                            {group.placements?.some(p => ['DISETUJUI_INDUSTRI', 'MENUNGGU_PENERJUNAN', 'DITERIMA', 'DITERIMA_INDUSTRI'].includes(p.status) || group.suratBalasanUrl) && !group.placements?.some(p => ['REQUEST_PENGANTARAN', 'MENUNGGU_PEMBERANGKATAN', 'PENGANTARAN_DITERBITKAN'].includes(p.status)) && (
                              <button
                                type="button"
                                onClick={() => handleRequestPenerjunan(group)}
                                className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-teal-600 hover:bg-teal-500 text-white shadow-sm border-teal-500"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>Request</span>
                              </button>
                            )}
                            {group.placements?.some(p => p.status === 'REQUEST_PENGANTARAN') && (
                              <>
                                <span className="px-3 py-2 rounded-xl text-[11px] font-bold bg-teal-500/10 text-teal-600 border border-teal-500/20 flex items-center space-x-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Menunggu di TU</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadPenerjunanDocx(group)}
                                  className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-blue-600 hover:bg-blue-500 text-white shadow-sm border-blue-500"
                                  title="Unduh Cadangan Berkas DOCX Surat Penerjunan"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Unduh DOCX</span>
                                </button>
                              </>
                            )}
                            
                            {/* Preview / Download Penerjunan */}
                            {(group.suratPengantaranUrl || (group.placements && group.placements.some(p => p.suratPengantaranUrl))) && (() => {
                              const pengantaranUrl = group.suratPengantaranUrl || group.placements?.find(p => p.suratPengantaranUrl)?.suratPengantaranUrl;
                              return (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenPdf(pengantaranUrl || null, `Surat Penerjunan/Pengantaran - ${group.industryName}`)}
                                    className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm border-emerald-500"
                                  >
                                    <FileCheck2 className="w-3.5 h-3.5" />
                                    <span>Preview / Unduh</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadPenerjunanDocx(group)}
                                    className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 shadow-sm"
                                    title="Unduh Berkas DOCX Surat Penerjunan"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>DOCX</span>
                                  </button>
                                </>
                              );
                            })()}
                          </div>
                        </div>

                        {/* 4. Surat Penarikan */}
                        <div className="flex flex-col gap-2 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300">4. Surat Penarikan</h5>
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Request Penarikan */}
                            {!group.placements?.some(p => ['REQUEST_PENARIKAN', 'MENUNGGU_PENARIKAN', 'PENARIKAN_DITERBITKAN', 'TELAH_DITARIK'].includes(p.status)) && !group.suratPenarikanUrl && (
                              <button
                                type="button"
                                onClick={() => handleRequestPenarikan(group)}
                                className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-purple-600 hover:bg-purple-500 text-white shadow-sm border-purple-500"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>Request Penarikan</span>
                              </button>
                            )}
                            {group.placements?.some(p => p.status === 'REQUEST_PENARIKAN') && (
                              <>
                                <span className="px-3 py-2 rounded-xl text-[11px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 flex items-center space-x-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Menunggu di TU</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCancelRequestPenarikan(group)}
                                  className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-400 border-rose-200 dark:border-rose-800 shadow-sm"
                                  title="Batalkan Request Penarikan (Kembalikan Status Sebelumnya)"
                                >
                                  <Undo2 className="w-3.5 h-3.5" />
                                  <span>Batal Request</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadPenarikanDocx(group)}
                                  className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-blue-600 hover:bg-blue-500 text-white shadow-sm border-blue-500"
                                  title="Unduh Cadangan Berkas DOCX Surat Penarikan"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Unduh DOCX</span>
                                </button>
                              </>
                            )}
                            
                            {/* Preview / Download Penarikan */}
                            {(group.suratPenarikanUrl || (group.placements && group.placements.some(p => p.suratPenarikanUrl || ['MENUNGGU_PENARIKAN', 'PENARIKAN_DITERBITKAN', 'TELAH_DITARIK'].includes(p.status)))) && (() => {
                              const penarikanUrl = group.suratPenarikanUrl || group.placements?.find(p => p.suratPenarikanUrl)?.suratPenarikanUrl;
                              return (
                                <>
                                  <span className="px-3 py-2 rounded-xl text-[11px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 flex items-center space-x-1">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                                    <span>✓ Telah Ditarik</span>
                                  </span>
                                  {penarikanUrl && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenPdf(penarikanUrl || null, `Surat Penarikan - ${group.industryName}`)}
                                      className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm border-emerald-500"
                                    >
                                      <FileCheck2 className="w-3.5 h-3.5" />
                                      <span>Preview / Unduh</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadPenarikanDocx(group)}
                                    className="px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center space-x-1.5 cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 shadow-sm"
                                    title="Unduh Berkas DOCX Surat Penarikan"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>DOCX</span>
                                  </button>
                                </>
                              );
                            })()}
                          </div>
                        </div>

                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
          <div className={`p-12 text-center rounded-2xl border space-y-4 ${
            theme === 'dark' ? 'bg-slate-900/40 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-700'
          }`}>
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center border border-indigo-500/20">
              <Users className="w-7 h-7" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <p className="font-semibold text-base text-slate-900 dark:text-slate-200">
                Tidak Ada Kelompok Terverifikasi untuk {pokjaDepartment}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                Hanya siswa yang telah diverifikasi oleh Tim Pokja yang ditampilkan pada halaman ini. Siswa yang baru mengajukan tempat PKL dapat Anda tinjau dan setujui terlebih dahulu pada menu <strong>Verifikasi Pengajuan PKL</strong>.
              </p>
            </div>
            <div className="pt-2">
              <a
                href="/dashboard/pokja/verifikasi"
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-2xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>Buka Menu Verifikasi Pengajuan</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* 🌟 MODAL GABUNG KELOMPOK */}
      {mergeSourceGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl border shadow-sm overflow-hidden transition-colors ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="p-6 border-b border-inherit flex justify-between items-center bg-blue-500/10">
              <h3 className="font-semibold text-base text-blue-700 dark:text-blue-400 flex items-center space-x-2">
                <Layers className="w-5 h-5" />
                <span>Gabung Kelompok</span>
              </h3>
              <button onClick={() => setMergeSourceGroup(null)} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 mb-4">
                <p className="text-xs text-slate-500 mb-1">Kelompok yang akan digabung:</p>
                <p className="font-bold text-slate-900 dark:text-white">{mergeSourceGroup.industryName}</p>
                <p className="text-xs text-slate-500">{mergeSourceGroup.students?.length || 0} Siswa</p>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Pilih Kelompok Tujuan (Penerima):</label>
                <select
                  value={mergeTargetGroupId}
                  onChange={(e) => setMergeTargetGroupId(e.target.value)}
                  className={`w-full p-3 rounded-xl border transition-colors text-sm ${
                    theme === 'dark' ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-white border-slate-300 text-slate-900'
                  } focus:ring-2 focus:ring-blue-500/50 outline-none`}
                >
                  <option value="">-- Pilih Kelompok Tujuan --</option>
                  {groups.filter(g => g.groupKey !== mergeSourceGroup.groupKey && g.periodId === mergeSourceGroup.periodId).map(g => (
                    <option key={g.groupKey} value={g.placements?.[0]?.placementId || ''}>
                      {g.industryName} - {g.students?.length || 0} Siswa {g.letterNumber ? `(Surat: ${g.letterNumber})` : '(Belum ada surat)'}
                    </option>
                  ))}
                </select>
              </div>

              {errorMsg && <div className="p-3 mb-4 rounded-xl bg-rose-500/10 text-rose-600 text-sm">{errorMsg}</div>}
              {successMsg && <div className="p-3 mb-4 rounded-xl bg-emerald-500/10 text-emerald-600 text-sm">{successMsg}</div>}

              <div className="flex gap-3">
                <button
                  onClick={() => setMergeSourceGroup(null)}
                  disabled={submitting}
                  className="flex-1 px-4 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-colors disabled:opacity-50 text-sm"
                >
                  Batal
                </button>
                <button
                  onClick={handleMergeGroup}
                  disabled={submitting || !mergeTargetGroupId}
                  className="flex-1 px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm text-sm"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                  <span>Gabungkan</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🌟 MODAL PISAH KELOMPOK */}
      {splitSourceGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200 overflow-y-auto">
          <div className={`w-full max-w-2xl my-8 rounded-2xl border shadow-sm overflow-hidden transition-colors ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            {/* Header */}
            <div className="p-6 border-b border-inherit flex justify-between items-center bg-purple-500/10">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-purple-500 text-white rounded-xl shadow-md">
                  <Split className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-base text-purple-700 dark:text-purple-400">
                    Pisah Kelompok Prakerin
                  </h3>
                  <p className="text-xs text-slate-500">
                    {splitSourceGroup.industryName} • {(splitSourceGroup.students || splitSourceGroup.placements || []).length} Siswa Terdaftar
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setSplitSourceGroup(null)} 
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSplitGroupSubmit} className="p-6 space-y-5">
              {/* Info Tip */}
              <div className="p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/50 flex items-start gap-2.5 text-xs text-purple-900 dark:text-purple-300">
                <Sparkles className="w-4 h-4 shrink-0 text-purple-600 mt-0.5" />
                <span>
                  Gunakan fitur ini jika sebagian siswa di industri ini berangkat lebih awal atau memiliki tanggal pelaksanaan berbeda. Siswa yang Anda pilih akan dipisahkan menjadi kelompok baru yang memiliki tanggal dan dokumen surat tersendiri.
                </span>
              </div>

              {/* Step 1: Pilih Siswa */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-purple-600" />
                    <span>Pilih Siswa yang Akan Dipisahkan:</span>
                  </label>
                  <span className="text-xs font-bold text-slate-500">
                    Terpilih: <strong className="text-purple-600">{selectedSplitStudentIds.length}</strong> dari {(splitSourceGroup.students || splitSourceGroup.placements || []).length} siswa
                  </span>
                </div>

                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  {(splitSourceGroup.students || splitSourceGroup.placements || []).map((std: any) => {
                    const studentObj = std.student || std;
                    const pId = std.placementId || std.id;
                    const isSelected = selectedSplitStudentIds.includes(pId);

                    return (
                      <div
                        key={pId}
                        onClick={() => handleToggleSplitStudent(pId)}
                        className={`p-3 rounded-2xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-400 dark:border-purple-600 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors ${
                            isSelected 
                              ? 'bg-purple-600 border-purple-600 text-white' 
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                          }`}>
                            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                              {studentObj.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              NIS: {studentObj.nis || '-'} • Kelas: {studentObj.className || '-'}
                            </p>
                          </div>
                        </div>

                        {isSelected ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300">
                            Pindah Kelompok Baru
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold text-slate-400">
                            Tetap di Kelompok Asal
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {selectedSplitStudentIds.length === (splitSourceGroup.students || splitSourceGroup.placements || []).length && (
                  <p className="mt-2 text-xs font-bold text-rose-500">
                    ⚠️ Anda memilih semua siswa. Sisakan minimal 1 siswa di kelompok asal agar kelompok tidak kosong.
                  </p>
                )}
              </div>

              {/* Step 2: Atur Tanggal Kelompok Baru */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-purple-600" />
                  <span>Jadwal / Periode Kelompok Baru:</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Tanggal Mulai PKL
                    </label>
                    <input
                      type="date"
                      required
                      value={splitStartDate}
                      onChange={(e) => setSplitStartDate(e.target.value)}
                      className={`w-full p-2.5 rounded-xl border text-sm font-medium ${
                        theme === 'dark' ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-white border-slate-300 text-slate-900'
                      } outline-none focus:ring-2 focus:ring-purple-500/50`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Tanggal Selesai PKL
                    </label>
                    <input
                      type="date"
                      required
                      value={splitEndDate}
                      onChange={(e) => setSplitEndDate(e.target.value)}
                      className={`w-full p-2.5 rounded-xl border text-sm font-medium ${
                        theme === 'dark' ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-white border-slate-300 text-slate-900'
                      } outline-none focus:ring-2 focus:ring-purple-500/50`}
                    />
                  </div>
                </div>

                {splitStartDate && splitEndDate && (
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-bold">
                    Durasi: {calculateDurationMonths(splitStartDate, splitEndDate).months} Bulan ({formatDateIndonesia(splitStartDate)} s/d {formatDateIndonesia(splitEndDate)})
                  </p>
                )}
              </div>

              {/* Step 3: Opsi Reset Persuratan */}
              <div 
                onClick={() => setSplitResetLetters(!splitResetLetters)}
                className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
              >
                <div className={`mt-0.5 w-5 h-5 rounded-lg border flex items-center justify-center transition-colors ${
                  splitResetLetters 
                    ? 'bg-purple-600 border-purple-600 text-white' 
                    : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                }`}>
                  {splitResetLetters && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Reset nomor & berkas persuratan untuk kelompok baru
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Rekomendasi: Centang opsi ini agar kelompok baru dapat diterbitkan Surat Permohonan, Surat Penerjunan, dan Surat Penarikan baru secara terpisah.
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/10 text-rose-600 text-xs font-bold">
                  {errorMsg}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSplitSourceGroup(null)}
                  disabled={submitting}
                  className="flex-1 px-4 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-colors disabled:opacity-50 text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting || 
                    selectedSplitStudentIds.length === 0 || 
                    selectedSplitStudentIds.length >= (splitSourceGroup.students || splitSourceGroup.placements || []).length
                  }
                  className="flex-1 px-4 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm text-sm cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memproses...</span>
                    </>
                  ) : (
                    <>
                      <Split className="w-4 h-4" />
                      <span>Pisah ke Kelompok Baru ({selectedSplitStudentIds.length})</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 🌟 MODAL KONFIRMASI HAPUS SELURUH KELOMPOK */}
      {deleteTargetGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl border shadow-sm overflow-hidden transition-colors ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="p-6 border-b border-inherit flex justify-between items-center bg-rose-500/10">
              <h3 className="font-semibold text-base text-rose-700 dark:text-rose-400 flex items-center space-x-2">
                <ShieldAlert className="w-5 h-5" />
                <span>Konfirmasi Hapus Kelompok</span>
              </h3>
              <button
                type="button"
                onClick={() => setDeleteTargetGroup(null)}
                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                  theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="space-y-2 text-center">
                <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white mx-auto flex items-center justify-center shadow-sm">
                  <Trash2 className="w-6 h-6" />
                </div>
                <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Hapus Kelompok "{deleteTargetGroup.industryName}"?
                </h4>
                <p className="text-slate-600 dark:text-slate-400 text-xs font-medium leading-relaxed">
                  Tindakan ini akan menghapus data penempatan <strong>{(deleteTargetGroup.students || deleteTargetGroup.placements || []).length} Siswa</strong> pada kelompok ini.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-300 text-[11px] font-semibold flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>Status pendaftaran seluruh siswa di kelompok ini akan <strong>DI-RESET</strong>, sehingga mereka bisa memilih kembali DUDI lain di katalog siswa.</span>
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setDeleteTargetGroup(null)}
                  className={`px-4 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
                    theme === 'dark' ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteGroup}
                  disabled={deleting}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>Ya, Hapus Kelompok</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🌟 MODAL KONFIRMASI KELUARKAN SISWA INDIVIDUAL */}
      {deleteTargetStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl border shadow-sm overflow-hidden transition-colors ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="p-6 border-b border-inherit flex justify-between items-center bg-rose-500/10">
              <h3 className="font-semibold text-base text-rose-700 dark:text-rose-400 flex items-center space-x-2">
                <ShieldAlert className="w-5 h-5" />
                <span>Keluarkan Siswa dari Kelompok</span>
              </h3>
              <button
                type="button"
                onClick={() => setDeleteTargetStudent(null)}
                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                  theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="space-y-2 text-center">
                <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Keluarkan {deleteTargetStudent.student?.name || deleteTargetStudent.name || deleteTargetStudent.studentName}?
                </h4>
                <p className="text-slate-600 dark:text-slate-400 text-xs font-medium">
                  NIS: {deleteTargetStudent.student?.nis || deleteTargetStudent.nis || '-'} • Kelas: {deleteTargetStudent.student?.className || deleteTargetStudent.className || '-'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-300 text-[11px] font-semibold">
                Status siswa ini akan di-reset dari kelompok penempatan, dan siswa dapat mendaftar kembali di DUDI lain.
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setDeleteTargetStudent(null)}
                  className={`px-4 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
                    theme === 'dark' ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteStudent}
                  disabled={deleting}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>Keluarkan Siswa</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL KELOMPOK */}
      {detailModalGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-3xl max-h-[90vh] rounded-2xl border shadow-sm flex flex-col overflow-hidden ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="p-6 border-b border-inherit flex justify-between items-center bg-indigo-500/10">
              <div className="space-y-1">
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">Detail Informasi Kelompok & Tanggal Prakerin</span>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-white">{detailModalGroup.industryName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalGroup(null)}
                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                  theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800">
                <div className="space-y-1">
                  <span className="text-slate-700 dark:text-slate-400 font-bold block">Jurusan Kelompok:</span>
                  <p className="font-semibold text-indigo-700 dark:text-indigo-400 text-sm">{detailModalGroup.departmentName || pokjaDepartment}</p>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-700 dark:text-slate-400 font-bold block">Periode Pelaksanaan:</span>
                  <p className="font-bold text-slate-900 dark:text-slate-200">{detailModalGroup.periodName || 'Periode Standar'}</p>
                </div>

                <div className="space-y-1 sm:col-span-2 pt-2 border-t border-slate-300 dark:border-slate-800/60 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center space-x-2">
                    <CalendarDays className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-slate-800 dark:text-slate-400 font-bold">Jadwal Mulai s/d Selesai PKL:</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 font-mono font-bold text-xs border border-emerald-500/30">
                    {formatDateIndonesia(detailModalGroup.startDate)} s/d {formatDateIndonesia(detailModalGroup.endDate)}
                  </div>
                </div>

                {/* 🌟 RINCIAN ALAMAT LENGKAP INDUSTRI */}
                <div className="space-y-1.5 sm:col-span-2 pt-2 border-t border-slate-300 dark:border-slate-800/60">
                  <span className="text-slate-800 dark:text-slate-300 font-semibold block">Alamat Lengkap Industri:</span>
                  <p className="font-bold text-slate-900 dark:text-slate-100 leading-relaxed bg-slate-100 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    {detailModalGroup.fullAddress || detailModalGroup.industryAddress || '-'}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-slate-600 dark:text-slate-400">
                    <div>Jalan: <strong className="text-slate-900 dark:text-slate-200">{detailModalGroup.jalan || detailModalGroup.rawAddress || '-'}</strong></div>
                    <div>RT / RW: <strong className="text-slate-900 dark:text-slate-200">{detailModalGroup.rt || '-'}/{detailModalGroup.rw || '-'}</strong></div>
                    <div>Kelurahan/Desa: <strong className="text-slate-900 dark:text-slate-200">{detailModalGroup.desaKelurahan || '-'}</strong></div>
                    <div>Kecamatan: <strong className="text-slate-900 dark:text-slate-200">{detailModalGroup.subDistrict || '-'}</strong></div>
                    <div>Kabupaten/Kota: <strong className="text-slate-900 dark:text-slate-200">{detailModalGroup.regency || '-'}</strong></div>
                    <div>Kode Pos: <strong className="text-slate-900 dark:text-slate-200">{detailModalGroup.postalCode || '-'}</strong></div>
                  </div>
                </div>

                <div className="space-y-1 sm:col-span-2 pt-2 border-t border-slate-300 dark:border-slate-800/60 flex items-center justify-between">
                  <span className="text-slate-800 dark:text-slate-400 font-bold flex items-center space-x-1.5">
                    <Hash className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Nomor Surat Permohonan (letterNumber):</span>
                  </span>
                  {detailModalGroup.letterNumber ? (
                    <strong className="text-indigo-700 dark:text-indigo-400 font-mono text-sm px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
                      {detailModalGroup.letterNumber}
                    </strong>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-bold italic">Belum Di-input</span>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-semibold text-slate-900 dark:text-slate-200 text-sm flex items-center space-x-2">
                  <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Daftar Siswa Anggota Kelompok ({(detailModalGroup.students || detailModalGroup.placements || []).length} Siswa):</span>
                </h4>

                <div className="space-y-2.5">
                  {(detailModalGroup.students || detailModalGroup.placements || []).map((item: StudentItem, idx: number) => {
                    const student = item.student || item;
                    const teacherName = student.teacher?.name || student.teacherName || 'Belum Di-assign';

                    return (
                      <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div className="space-y-1">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm block">
                            {idx + 1}. {student.name || student.studentName}
                          </span>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-700 dark:text-slate-400 font-bold">
                            <span>NIS: <strong>{student.nis || '-'}</strong></span>
                            <span>•</span>
                            <span>Kelas: <strong>{student.className || '-'}</strong></span>
                            <span>•</span>
                            <span className="text-indigo-700 dark:text-indigo-400">{student.department || student.departmentName || pokjaDepartment}</span>
                          </div>
                        </div>

                        <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 text-xs font-bold border border-emerald-500/30 shrink-0">
                          Pembimbing: {teacherName}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-inherit flex justify-end">
              <button
                type="button"
                onClick={() => setDetailModalGroup(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold transition-colors cursor-pointer"
              >
                Tutup Detail
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL UPLOAD BALASAN INDUSTRI */}
      {targetGroupBalasan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl border shadow-sm overflow-hidden transition-colors ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="p-6 border-b border-inherit flex justify-between items-center bg-emerald-500/10">
              <h3 className="font-semibold text-base text-emerald-800 dark:text-emerald-400 flex items-center space-x-2">
                <FileCheck2 className="w-5 h-5" />
                <span>Upload Balasan Industri</span>
              </h3>
              <button
                type="button"
                onClick={() => setTargetGroupBalasan(null)}
                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                  theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUploadBalasanGroup} className="p-6 space-y-5">
              <div className={`p-4 rounded-2xl border ${
                theme === 'dark' ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <p className="text-xs font-semibold text-slate-500 mb-2 flex items-center space-x-1">
                  <Building className="w-3.5 h-3.5" />
                  <span>Target Industri:</span>
                </p>
                <p className="font-semibold text-sm text-slate-800 dark:text-white">{targetGroupBalasan.industryName}</p>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Berkas Balasan Industri
                </label>
                <div 
                  className={`w-full p-4 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-colors ${
                    balasanFileName 
                    ? 'border-emerald-500/50 bg-emerald-500/5 hover:bg-emerald-500/10' 
                    : theme === 'dark' ? 'border-slate-700 hover:border-slate-500' : 'border-slate-300 hover:border-slate-400'
                  }`}
                  onClick={() => {
                    const input = document.getElementById('balasanUploadInput');
                    input?.click();
                  }}
                >
                  <input
                    id="balasanUploadInput"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const maxSize = 2 * 1024 * 1024;
                      if (file.size > maxSize) {
                        alert('Ukuran file maksimal 2MB!');
                        return;
                      }
                      setBalasanFileName(file.name);
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setBalasanBase64(reader.result as string);
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                  {balasanFileName ? (
                    <div className="flex flex-col items-center space-y-2 text-emerald-600 dark:text-emerald-400">
                      <FileCheck2 className="w-8 h-8" />
                      <span className="text-xs font-semibold text-center">{balasanFileName}</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center space-y-2 text-slate-500">
                      <Upload className="w-8 h-8" />
                      <span className="text-xs font-semibold">Klik untuk pilih berkas (Max 2MB)</span>
                    </div>
                  )}
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center space-x-2 text-rose-600 dark:text-rose-400">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold leading-tight">{errorMsg}</span>
                </div>
              )}
              {successMsg && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center space-x-2 text-emerald-600 dark:text-emerald-400">
                  <CheckSquare className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold leading-tight">{successMsg}</span>
                </div>
              )}

              <div className="flex space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTargetGroupBalasan(null)}
                  disabled={submitting}
                  className={`flex-1 px-4 py-3 rounded-2xl text-xs font-bold transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || !balasanBase64}
                  className="flex-1 px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-xs font-semibold transition-colors flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Simpan Balasan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL UPLOAD SURAT DENGAN INPUT NOMOR SURAT POKJA */}
      {targetGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl border shadow-sm overflow-hidden transition-colors ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="p-6 border-b border-inherit flex justify-between items-center bg-indigo-500/10">
              <h3 className="font-semibold text-base text-indigo-800 dark:text-indigo-400 flex items-center space-x-2">
                <FileCheck2 className="w-5 h-5" />
                <span>Upload Surat & Input Nomor Surat</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setTargetGroup(null);
                  setSuratBase64('');
                  setInputLetterNumber('');
                  setSelectedFileName('');
                }}
                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                  theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadSuratGroup} className="p-6 space-y-5 text-xs">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-indigo-200">
                  Terbitkan / Perbarui Surat Permohonan Ke Industri
                </h4>
                <p className="text-slate-700 dark:text-slate-400 text-xs font-medium leading-relaxed">
                  Input nomor surat dan unggah berkas ke <strong>{targetGroup.industryName}</strong> untuk disimpan di database.
                </p>
              </div>

              {/* FIELD INPUT NOMOR SURAT RESMI POKJA */}
              <div className="space-y-2">
                <label className="font-semibold text-slate-800 dark:text-slate-300 uppercase flex items-center space-x-1.5">
                  <Hash className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Nomor Surat Resmi Permohonan PKL: *</span>
                </label>
                <input
                  type="text"
                  required
                  value={inputLetterNumber}
                  onChange={(e) => setInputLetterNumber(e.target.value)}
                  placeholder="Contoh: 421.5/450/SMK-2026"
                  className={`w-full px-4 py-3 rounded-2xl text-xs font-mono font-bold border outline-none transition-colors ${
                    theme === 'dark' 
                      ? 'bg-slate-950 border-slate-700 text-slate-100 focus:border-indigo-500' 
                      : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-600 shadow-sm'
                  }`}
                />
              </div>

              {/* FIELD INPUT TANGGAL SURAT RESMI */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="font-semibold text-slate-800 dark:text-slate-300 uppercase flex items-center space-x-1.5">
                    <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Tanggal Surat Permohonan:</span>
                  </label>
                  {dateDetectedNotice && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center space-x-1 animate-pulse">
                      <Sparkles className="w-3 h-3 text-amber-500" />
                      <span>{dateDetectedNotice}</span>
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={inputLetterDate}
                  onChange={(e) => setInputLetterDate(e.target.value)}
                  placeholder="Contoh: 29 April 2026 atau tanggal hari ini"
                  className={`w-full px-4 py-3 rounded-2xl text-xs font-bold border outline-none transition-colors ${
                    theme === 'dark' 
                      ? 'bg-slate-950 border-slate-700 text-slate-100 focus:border-indigo-500' 
                      : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-600 shadow-sm'
                  }`}
                />
                <p className="text-[10px] text-slate-600 dark:text-slate-400">
                  Tanggal ini otomatis mendeteksi dari PDF surat atau gunakan tanggal terbit resmi untuk konfirmasi DUDI.
                </p>
              </div>

              <div className={`p-4 rounded-2xl border space-y-2 font-medium ${
                theme === 'dark' ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400 font-bold">Industri Tujuan:</span>
                  <strong className="text-indigo-950 dark:text-indigo-300 font-semibold">{targetGroup.industryName}</strong>
                </div>
                {selectedFileName && (
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400 font-bold">Nama Berkas:</span>
                    <strong className="text-emerald-700 dark:text-emerald-400 truncate max-w-[200px]">{selectedFileName}</strong>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400 font-bold">Jumlah Siswa Penerima:</span>
                  <strong className="text-slate-950 dark:text-slate-200 font-semibold">
                    {(targetGroup.students || targetGroup.placements || []).length} Siswa
                  </strong>
                </div>
              </div>

              <div className="space-y-2">
                <label className="font-bold text-slate-700 dark:text-slate-400 uppercase">Pilih File Surat Permohonan (PDF / Gambar):</label>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 bg-slate-50 dark:bg-slate-950/40 text-center space-y-2 cursor-pointer transition-colors"
                >
                  <FileText className="w-7 h-7 mx-auto text-indigo-600 dark:text-indigo-400" />
                  <p className="font-bold text-slate-800 dark:text-slate-200">
                    {suratBase64 ? 'File Surat Berhasil Dipilih (Klik untuk mengganti)' : 'Klik di sini untuk memilih Surat Permohonan'}
                  </p>
                  <p className="text-[10px] text-slate-600 dark:text-slate-400 font-semibold">Format: PDF, PNG, JPG (Maksimal 5MB)</p>
                </button>
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setTargetGroup(null);
                    setSuratBase64('');
                    setInputLetterNumber('');
                    setSelectedFileName('');
                  }}
                  className={`px-4 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
                    theme === 'dark' ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || !suratBase64 || !inputLetterNumber.trim()}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-colors shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <SendHorizontal className="w-4 h-4" />}
                  <span>Simpan & Terbitkan Surat</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT PERIODE PRAKERIN */}
      {editPeriodGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl border shadow-sm overflow-hidden transition-colors ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="p-6 border-b border-inherit flex justify-between items-center bg-orange-500/10">
              <h3 className="font-semibold text-base text-orange-800 dark:text-orange-400 flex items-center space-x-2">
                <Edit3 className="w-5 h-5" />
                <span>Edit Periode Prakerin</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditPeriodGroup(null);
                  setEditStartDate('');
                  setEditEndDate('');
                }}
                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                  theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePeriod} className="p-6 space-y-5 text-xs">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-orange-200">
                  Ubah Tanggal Pelaksanaan
                </h4>
                <p className="text-slate-700 dark:text-slate-400 text-xs font-medium leading-relaxed">
                  Periode baru akan diterapkan pada kelompok tujuan <strong>{editPeriodGroup.industryName}</strong>.
                </p>
              </div>

              <div className="space-y-2">
                <label className="font-semibold text-slate-800 dark:text-slate-300 uppercase flex items-center space-x-1.5">
                  <Calendar className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  <span>Tanggal Mulai: *</span>
                </label>
                <input
                  type="date"
                  required
                  value={editStartDate}
                  onChange={(e) => setEditStartDate(e.target.value)}
                  className={`w-full px-4 py-3 rounded-2xl text-xs font-bold border outline-none transition-colors ${
                    theme === 'dark' 
                      ? 'bg-slate-950 border-slate-700 text-slate-100 focus:border-orange-500' 
                      : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-orange-600 shadow-sm'
                  }`}
                />
              </div>

              <div className="space-y-2">
                <label className="font-semibold text-slate-800 dark:text-slate-300 uppercase flex items-center space-x-1.5">
                  <Calendar className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  <span>Tanggal Selesai: *</span>
                </label>
                <input
                  type="date"
                  required
                  value={editEndDate}
                  onChange={(e) => setEditEndDate(e.target.value)}
                  className={`w-full px-4 py-3 rounded-2xl text-xs font-bold border outline-none transition-colors ${
                    theme === 'dark' 
                      ? 'bg-slate-950 border-slate-700 text-slate-100 focus:border-orange-500' 
                      : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-orange-600 shadow-sm'
                  }`}
                />
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditPeriodGroup(null);
                    setEditStartDate('');
                    setEditEndDate('');
                  }}
                  className={`px-4 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
                    theme === 'dark' ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || !editStartDate || !editEndDate}
                  className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold transition-colors shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <SendHorizontal className="w-4 h-4" />}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PRATINJAU DOKUMEN */}
      {activePreviewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-4xl max-h-[90vh] rounded-2xl border shadow-sm flex flex-col overflow-hidden ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="p-5 border-b border-inherit flex justify-between items-center">
              <h3 className="font-bold text-sm text-indigo-700 dark:text-indigo-400 flex items-center space-x-2">
                <FileText className="w-4 h-4" />
                <span>{activePreviewTitle}</span>
              </h3>
              <button
                type="button"
                onClick={() => setActivePreviewUrl(null)}
                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                  theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex-1 overflow-auto flex justify-center items-center bg-slate-950/60 min-h-[400px]">
              {activePreviewUrl.startsWith('data:image/') || 
               activePreviewUrl.toLowerCase().endsWith('.png') || 
               activePreviewUrl.toLowerCase().endsWith('.jpg') || 
               activePreviewUrl.toLowerCase().endsWith('.jpeg') || 
               activePreviewUrl.toLowerCase().endsWith('.webp') ? (
                <img src={activePreviewUrl} alt="Preview Document" className="max-w-full max-h-[550px] object-contain rounded-2xl border border-slate-800 shadow-sm" />
              ) : (
                <iframe src={activePreviewUrl} className="w-full h-[550px] rounded-2xl border border-slate-800 bg-white" title="Document Preview" />
              )}
            </div>

            <div className="p-4 border-t border-inherit flex justify-end space-x-3">
              <a
                href={activePreviewUrl}
                download="surat_permohonan_pkl_sierin"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center space-x-1.5 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Unduh Berkas</span>
              </a>
              <button
                type="button"
                onClick={() => setActivePreviewUrl(null)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-900'
                }`}
              >
                Tutup Pratinjau
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL GENERATOR LEMBAR KONFIRMASI PENGAJUAN PKL (BALASAN DUDI) */}
      {confirmationGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-2 sm:p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-6xl max-h-[96vh] rounded-2xl border shadow-sm flex flex-col overflow-hidden transition-colors ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* HEADER MODAL */}
            <div className="p-4 sm:p-6 border-b border-inherit flex flex-wrap justify-between items-center gap-4 bg-purple-500/10">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-600 text-white flex items-center space-x-1">
                    <FileSignature className="w-3 h-3" />
                    <span>Generator Surat Balasan DUDI</span>
                  </span>
                  {confirmationForm.isDateAutoDetected && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                      <Sparkles className="w-3 h-3 text-emerald-500" />
                      <span>Tanggal Terdeteksi Otomatis dari PDF</span>
                    </span>
                  )}
                </div>
                <h3 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white flex items-center space-x-2">
                  <span>Lembar Konfirmasi: {confirmationGroup.industryName}</span>
                </h3>
              </div>

              {/* ACTION BUTTONS HEADER */}
              <div className="flex items-center space-x-2.5">
                <button
                  type="button"
                  onClick={handleOpenConfirmationInNewTab}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center space-x-1.5 cursor-pointer ${
                    theme === 'dark' 
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' 
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                  }`}
                  title="Buka format cetak di tab browser baru"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-indigo-500" />
                  <span className="hidden sm:inline">Buka di Tab Baru</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintConfirmationLetter}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white shadow-sm transition-colors flex items-center space-x-1.5 cursor-pointer"
                  title="Cetak Langsung Lembar A4 (Print / Save PDF)"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Lembar Konfirmasi</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmationGroup(null)}
                  className={`p-2 rounded-xl transition-colors cursor-pointer ml-1 ${
                    theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* BODY: SPLIT VIEW (SETTINGS SIDEBAR & A4 LIVE PREVIEW) */}
            <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
              {/* SIDEBAR PENGATURAN KUSTOMISASI SURAT */}
              <div className={`w-full lg:w-[360px] border-b lg:border-b-0 lg:border-r border-inherit p-5 overflow-y-auto space-y-4 shrink-0 text-xs ${
                theme === 'dark' ? 'bg-slate-900/60' : 'bg-slate-50'
              }`}>
                <div className="flex items-center justify-between pb-2 border-b border-inherit">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5">
                    <Edit3 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Pengaturan Dokumen</span>
                  </span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 font-semibold">Live Updated</span>
                </div>

                {/* NOMOR SURAT */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1">
                    <Hash className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Nomor Surat Permohonan:</span>
                  </label>
                  <input
                    type="text"
                    value={confirmationForm.letterNumber}
                    onChange={(e) => setConfirmationForm({ ...confirmationForm, letterNumber: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                {/* TANGGAL SURAT DENGAN STATUS DETEKSI OTOMATIS */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1">
                      <Calendar className="w-3.5 h-3.5 text-purple-500" />
                      <span>Tanggal Surat Permohonan:</span>
                    </label>
                    {confirmationForm.detectingDate ? (
                      <span className="text-[10px] text-indigo-500 flex items-center space-x-1">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Mendeteksi PDF...</span>
                      </span>
                    ) : confirmationForm.isDateAutoDetected ? (
                      <span className="text-[10px] text-emerald-600 font-bold flex items-center space-x-0.5">
                        <Check className="w-3 h-3" />
                        <span>Auto-Detect</span>
                      </span>
                    ) : null}
                  </div>
                  <input
                    type="text"
                    value={confirmationForm.letterDate}
                    onChange={(e) => setConfirmationForm({ ...confirmationForm, letterDate: e.target.value, isDateAutoDetected: false })}
                    placeholder="Contoh: 29 April 2026"
                    className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                  <p className="text-[10px] text-slate-600 dark:text-slate-400 font-medium leading-tight">
                    {confirmationForm.isDateAutoDetected
                      ? '✨ Berhasil dideteksi langsung dari teks PDF surat permohonan.'
                      : 'Tanggal yang tertera pada surat permohonan sekolah ke industri.'}
                  </p>
                </div>

                {/* DURASI BULAN & JADWAL MULAI / SELESAI */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">Durasi (Bulan):</label>
                    <input
                      type="text"
                      value={confirmationForm.durationMonths}
                      onChange={(e) => setConfirmationForm({ ...confirmationForm, durationMonths: e.target.value })}
                      placeholder="Contoh: 6 atau ……"
                      className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none text-center ${
                        theme === 'dark' ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">Nama Sekolah:</label>
                    <input
                      type="text"
                      value={confirmationForm.schoolName}
                      onChange={(e) => setConfirmationForm({ ...confirmationForm, schoolName: e.target.value })}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                        theme === 'dark' ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Tanggal Mulai PKL:</label>
                  <input
                    type="text"
                    value={confirmationForm.startDate}
                    onChange={(e) => setConfirmationForm({ ...confirmationForm, startDate: e.target.value })}
                    placeholder="Contoh: 1 Juli 2026"
                    className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Tanggal Selesai PKL:</label>
                  <input
                    type="text"
                    value={confirmationForm.endDate}
                    onChange={(e) => setConfirmationForm({ ...confirmationForm, endDate: e.target.value })}
                    placeholder="Contoh: 31 Desember 2026"
                    className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                {/* BIDANG KEILMUAN / MATERI */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Bidang Keilmuan / Materi:</label>
                  <textarea
                    rows={3}
                    value={confirmationForm.competencies}
                    onChange={(e) => setConfirmationForm({ ...confirmationForm, competencies: e.target.value })}
                    className={`w-full p-2.5 rounded-xl text-xs font-semibold border outline-none ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                {/* KOTA PENANDATANGAN */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Kota Penandatangan DUDI:</label>
                  <input
                    type="text"
                    value={confirmationForm.city}
                    onChange={(e) => setConfirmationForm({ ...confirmationForm, city: e.target.value })}
                    placeholder="Contoh: Kabupaten Tegal"
                    className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                      theme === 'dark' ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handlePrintConfirmationLetter}
                    className="w-full py-3 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs shadow-sm flex items-center justify-center space-x-2 transition-colors cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Cetak Lembar Konfirmasi</span>
                  </button>
                </div>
              </div>

              {/* LIVE PREVIEW SIMULASI KERTAS A4 */}
              <div className="flex-1 bg-slate-300 dark:bg-slate-950 p-4 sm:p-8 overflow-y-auto flex justify-center">
                <div className="bg-white text-slate-950 shadow-sm p-8 sm:p-12 w-full max-w-[210mm] min-h-[297mm] font-serif text-[12pt] leading-relaxed border border-slate-400 select-text flex flex-col justify-between">
                  <div>
                    {/* JUDUL */}
                    <div className="text-center mb-6">
                      <h1 className="text-[14pt] font-semibold text-black m-0">KONFIRMASI</h1>
                      <h2 className="text-[12.5pt] font-bold uppercase tracking-tight text-black mt-1 mb-0">PENGAJUAN KEGIATAN PRAKTEK KERJA LAPANGAN(PKL)</h2>
                    </div>

                    {/* TUJUAN SURAT (SEBELAH KANAN) */}
                    <div className="flex justify-end mb-5">
                      <div className="w-64 text-left leading-normal text-[11.5pt] text-black">
                        <p className="m-0">Kepada Yth.</p>
                        <p className="m-0 font-bold">Kepala {confirmationForm.schoolName}</p>
                        <p className="m-0">di _</p>
                        <p className="m-0 pl-6">Tempat</p>
                      </div>
                    </div>

                    {/* PARAGRAF UTAMA */}
                    <p className="text-justify leading-relaxed mb-4 text-black indent-0 text-[11.5pt]">
                      Berdasarkan dengan surat permohonan Prakerin dari {confirmationForm.schoolName} sesuai dengan nomor ajuan <strong>{confirmationForm.letterNumber}</strong> tanggal <strong>{confirmationForm.letterDate}</strong>. Maka dengan ini kami <strong>MENERIMA / MENOLAK *</strong> untuk melaksanakan kegiatan tersebut sesuai dengan syarat dan ketentuan yang berlaku di Perusahaan/Instansi <strong>{confirmationGroup.industryName}</strong> selama <strong>{confirmationForm.durationMonths}</strong> bulan dan terhitung mulai <strong>{confirmationForm.startDate}</strong> sampai <strong>{confirmationForm.endDate}</strong>.
                    </p>

                    <p className="mb-2 text-black text-[11.5pt]">
                      Adapun peserta dalam kegiatan PKL di Instansi/Perusahan kami adalah:
                    </p>

                    {/* TABEL SISWA */}
                    <table className="w-full border-collapse mb-4 text-black text-[11pt]">
                      <thead>
                        <tr className="bg-slate-50">
                          <th className="border border-black p-1.5 text-center font-bold w-10">No</th>
                          <th className="border border-black p-1.5 text-center font-bold w-28">NIS</th>
                          <th className="border border-black p-1.5 text-left font-bold">Nama</th>
                          <th className="border border-black p-1.5 text-center font-bold w-40">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(confirmationGroup.students || confirmationGroup.placements || []).map((item, idx) => {
                          const student = item.student || item;
                          return (
                            <tr key={idx}>
                              <td className="border border-black p-1.5 text-center">{idx + 1}</td>
                              <td className="border border-black p-1.5 text-center">{student.nis || '-'}</td>
                              <td className="border border-black p-1.5 uppercase font-medium">{student.name || student.studentName || '-'}</td>
                              <td className="border border-black p-1.5 text-center whitespace-nowrap">Diterima / Ditolak *</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    {/* BIDANG KEILMUAN */}
                    <div className="leading-relaxed mb-4 text-black text-justify text-[11.5pt]">
                      Dengan bidang keilmuan / materi selama kegiatan Prakerin adalah di bidang <strong>{confirmationForm.competencies}</strong><br />
                      …………………………………………………………………… *
                    </div>

                    {/* PARAGRAF PENUTUP */}
                    <p className="leading-relaxed mb-6 text-black text-justify text-[11.5pt]">
                      Demikian surat keteragan ini kami buat atas perhatian dan kerjasamanya kami ucapakan terimakasih.
                    </p>

                    {/* BLOK TANDA TANGAN (SEBELAH KANAN) */}
                    <div className="flex justify-end mb-4">
                      <div className="w-72 text-left leading-snug text-black text-[11.5pt]">
                        <p className="m-0">…………….., ……………….. {new Date().getFullYear()}</p>
                        <p className="m-0 font-bold mt-0.5">a.n {confirmationGroup.industryName}</p>
                        <div className="h-20" />
                        <div className="border-b border-black w-56 mb-1" />
                        <p className="m-0">Jabatan:</p>
                      </div>
                    </div>
                  </div>

                  {/* CATATAN KAKI */}
                  <div className="text-[9.5pt] italic text-slate-800 border-t border-dashed border-slate-400 pt-2 leading-tight">
                    <p className="m-0">*) Coret yang tidak perlu</p>
                    <p className="m-0">**) Jumlah siswa yang di terima menyesuaikan kebijakan Instansi/Perusahaan</p>
                  </div>
                </div>
              </div>
            </div>

            {/* FOOTER MODAL */}
            <div className="p-4 border-t border-inherit flex flex-wrap justify-between items-center gap-3 bg-slate-50 dark:bg-slate-900/60">
              <span className="text-xs text-slate-700 dark:text-slate-400 font-medium">
                💡 Format cetak siap A4 portrait standar resmi. Siswa/Pokja tinggal menyerahkan lembar ini ke DUDI.
              </span>
              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  onClick={() => setConfirmationGroup(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    theme === 'dark' ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={handlePrintConfirmationLetter}
                  className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs shadow-sm flex items-center space-x-1.5 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Lembar Konfirmasi</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🌟 MODAL PRATINJAU SURAT PERMOHONAN (DOCX) */}
      {docxPreviewGroup && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setDocxPreviewGroup(null)}
        >
          <div
            className={`w-full max-w-5xl h-[95vh] flex flex-col rounded-2xl border shadow-sm overflow-hidden ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-inherit flex flex-wrap items-center justify-between gap-3 bg-slate-950/40">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
                  <FileText className="w-5 h-5 text-indigo-500" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                    <span>Pratinjau Surat Permohonan PKL (DOCX)</span>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Industri: <strong className="text-slate-900 dark:text-white">{docxPreviewGroup.industryName}</strong> • Jurusan:{' '}
                    <strong className="text-slate-900 dark:text-white">{docxPreviewGroup.departmentName || pokjaDepartment}</strong>
                  </p>
                </div>
              </div>

              {/* Action Buttons: Toggle TTE, Print, Unduh DOCX, Buka di Tab Baru, Tutup */}
              <div className="flex items-center space-x-2">
                {/* Switcher TTE Tag vs Normal */}
                <button
                  type="button"
                  onClick={() => setDocxPreviewUseTte(!docxPreviewUseTte)}
                  className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    docxPreviewUseTte
                      ? 'bg-indigo-600/20 text-indigo-400 border-indigo-500/30 shadow-inner'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                  title="Tag TTE Jateng mempertahankan format QR Code TTE dan ${nomor_naskah}"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{docxPreviewUseTte ? 'Mode TTE: AKTIF' : 'Mode Langsung'}</span>
                </button>

                {/* Print Button */}
                <button
                  type="button"
                  onClick={() => handlePrintDocxPreview(docxPreviewGroup, docxPreviewUseTte)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak A4</span>
                </button>

                {/* Download Real DOCX Button */}
                <button
                  type="button"
                  onClick={() => handleDownloadSingleDocx(docxPreviewGroup, docxPreviewUseTte)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
                  title="Unduh berkas resmi Microsoft Word (.docx)"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh DOCX</span>
                </button>

                {/* Open in New Tab */}
                <button
                  type="button"
                  onClick={() => handleOpenDocxPreviewInNewTab(docxPreviewGroup, docxPreviewUseTte)}
                  className="p-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-white transition-colors cursor-pointer"
                  title="Buka di Tab Baru"
                >
                  <ExternalLink className="w-4 h-4" />
                </button>

                {/* Prominent Header Close Button */}
                <button
                  type="button"
                  onClick={() => setDocxPreviewGroup(null)}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-600 dark:text-rose-300 hover:text-white text-xs font-bold border border-rose-500/30 transition-colors cursor-pointer shadow-sm ml-1"
                  title="Tutup Pratinjau (Esc)"
                >
                  <X className="w-4 h-4" />
                  <span>Tutup</span>
                </button>
              </div>
            </div>

            {/* Modal Body: Sandboxed HTML Iframe Preview */}
            <div className="flex-1 bg-slate-200/90 dark:bg-slate-950 p-4 overflow-hidden flex justify-center">
              <iframe
                title="Document Preview"
                srcDoc={generateSuratPermohonanHtml(docxPreviewGroup, docxPreviewUseTte)}
                className="w-full max-w-4xl h-full rounded-2xl bg-white shadow-sm border border-slate-300 dark:border-slate-800"
              />
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-inherit flex items-center justify-between bg-slate-50 dark:bg-slate-950/40">
              <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400">
                <FileText className="w-3.5 h-3.5 text-indigo-500" />
                <span>Format Dokumen Resmi SMK Negeri 1 Adiwerna • Presisi Standar 1 Halaman A4</span>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => handlePrintDocxPreview(docxPreviewGroup, docxPreviewUseTte)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak A4</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSingleDocx(docxPreviewGroup, docxPreviewUseTte)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh DOCX</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDocxPreviewGroup(null)}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
