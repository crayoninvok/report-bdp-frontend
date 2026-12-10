"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  AlertTriangle,
  Plus,
  Search,
  Filter,
  FileSpreadsheet,
  RefreshCw,
  Calendar,
  Eye,
  Pencil,
  Trash2,
  X,
  UploadCloud,
  ZoomIn,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  FileText,
  Clock3,
  CheckCircle2,
  Coins,
  Activity,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
  ComposedChart,
  Area,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import * as XLSX from "xlsx";
import {
  incidentService,
  IncidentReportItem,
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_DEPARTMENTS,
  INCIDENT_STATUSES,
} from "../services/incidentService";
import { manpowerService, MasterManpowerItem } from "../services/manpowerService";
import { uploadHazardPhoto } from "../services/cloudinaryService";
import { useNotification } from "../context/NotificationContext";

interface IncidentReportViewProps {
  user: any;
}

const CHART_COLORS = [
  "#2563eb",
  "#22c55e",
  "#f59e0b",
  "#14b8a6",
  "#e11d48",
  "#8b5cf6",
  "#ec4899",
  "#64748b",
];

const QUICK_DEPTS = ["Plant", "HRGA", "Operation", "Engineering", "HSE"] as const;
const QUICK_TYPES = [
  "Near Miss",
  "Property Damage",
  "First Aid (FAI)",
  "Medical Treatment (MTI)",
  "LTI",
  "Traffic",
] as const;

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount || 0).toLocaleString("id-ID")}`;
}

function formatShortCost(amount: number): string {
  if (!amount) return "Rp 0";
  if (amount >= 1_000_000) {
    const jt = amount / 1_000_000;
    return `Rp ${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1)} Juta`;
  }
  if (amount >= 1_000) {
    return `Rp ${Math.round(amount / 1_000)} Rb`;
  }
  return `Rp ${Math.round(amount)}`;
}

function formatDateID(dateStr?: string): string {
  if (!dateStr) return "-";
  const clean = dateStr.slice(0, 10);
  const parts = clean.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
}

interface IncidentFormState {
  jobSite: "MuaraPahu" | "Senyiur";
  tanggalKejadian: string;
  lokasiKejadian: string;
  departemenTerkait: string;
  kategoriInsiden: string;
  tingkatKeparahan: string;
  judulInsiden: string;
  kronologiKejadian: string;
  akarMasalah: string;
  penyebabLangsung: string;
  penyebabTidakLangsung: string;
  korbanTerlibat: string;
  unitTerlibat: string;
  namaPelapor: string;
  nrpPelapor: string;
  totalCost: string;
  hariKerjaHilang: string;
  status: string;
  tindakanSegera: string;
  tindakanPerbaikan: string;
  picPerbaikan: string;
  dokumentasi: string;
}

const createEmptyForm = (
  defaultSite: "MuaraPahu" | "Senyiur",
  defaultUser?: any
): IncidentFormState => ({
  jobSite: defaultSite,
  tanggalKejadian: new Date().toISOString().slice(0, 10),
  lokasiKejadian: "",
  departemenTerkait: "Operation",
  kategoriInsiden: "Near Miss",
  tingkatKeparahan: "Ringan",
  judulInsiden: "",
  kronologiKejadian: "",
  akarMasalah: "",
  penyebabLangsung: "",
  penyebabTidakLangsung: "",
  korbanTerlibat: "Nihil",
  unitTerlibat: "",
  namaPelapor: defaultUser?.name || "Admin SHE",
  nrpPelapor: defaultUser?.nik || "",
  totalCost: "",
  hariKerjaHilang: "0",
  status: "OPEN",
  tindakanSegera: "",
  tindakanPerbaikan: "",
  picPerbaikan: "",
  dokumentasi: "",
});

export const IncidentReportView: React.FC<IncidentReportViewProps> = ({ user }) => {
  const { confirm, showSuccess, showError } = useNotification();

  const defaultSite: "MuaraPahu" | "Senyiur" =
    user?.jobSite === "Senyiur" ? "Senyiur" : "MuaraPahu";

  const [incidents, setIncidents] = useState<IncidentReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSite, setSelectedSite] = useState<"MuaraPahu" | "Senyiur" | "ALL">("ALL");
  const [totalJamKerja, setTotalJamKerja] = useState<number>(1_000_000);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [kategoriFilter, setKategoriFilter] = useState<string>("ALL");
  const [deptFilter, setDeptFilter] = useState<string>("ALL");
  const [startDateFilter, setStartDateFilter] = useState<string>("");
  const [endDateFilter, setEndDateFilter] = useState<string>("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<IncidentReportItem | null>(null);
  const [detailItem, setDetailItem] = useState<IncidentReportItem | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Form State
  const [form, setForm] = useState<IncidentFormState>(() => createEmptyForm(defaultSite, user));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Manpower for Korban selector
  const [manpowerList, setManpowerList] = useState<MasterManpowerItem[]>([]);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await incidentService.getAll(selectedSite);
      setIncidents(data);
    } catch (err: any) {
      showError(err.message || "Gagal memuat data Incident Report");
    } finally {
      setLoading(false);
    }
  }, [selectedSite, showError]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  useEffect(() => {
    manpowerService
      .getSiteActiveManpower()
      .then((list) => setManpowerList(list))
      .catch(() => {});
  }, []);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((item) => {
      if (statusFilter !== "ALL" && item.status.toUpperCase() !== statusFilter) return false;
      if (kategoriFilter !== "ALL" && item.kategoriInsiden !== kategoriFilter) return false;
      if (deptFilter !== "ALL" && (item.departemenTerkait || "") !== deptFilter) return false;

      if (startDateFilter || endDateFilter) {
        const d = (item.tanggalKejadian || "").slice(0, 10);
        if (startDateFilter && (!d || d < startDateFilter)) return false;
        if (endDateFilter && (!d || d > endDateFilter)) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [
          item.incidentNumber,
          item.judulInsiden,
          item.kronologiKejadian,
          item.lokasiKejadian,
          item.kategoriInsiden,
          item.akarMasalah,
          item.penyebabLangsung,
          item.penyebabTidakLangsung,
          item.korbanTerlibat,
          item.departemenTerkait,
          item.namaPelapor,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    incidents,
    statusFilter,
    kategoriFilter,
    deptFilter,
    startDateFilter,
    endDateFilter,
    searchQuery,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    statusFilter,
    kategoriFilter,
    deptFilter,
    startDateFilter,
    endDateFilter,
    selectedSite,
    pageSize,
  ]);

  const totalRecords = filteredIncidents.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredIncidents.slice(start, start + pageSize);
  }, [filteredIncidents, safePage, pageSize]);

  // 10 KPI Metrics
  const kpi = useMemo(() => {
    const total = incidents.length;
    const normCat = (s: string) => (s || "").toUpperCase();
    const fatality = incidents.filter((i) => normCat(i.kategoriInsiden).includes("FATALITY")).length;
    const lti = incidents.filter(
      (i) => normCat(i.kategoriInsiden) === "LTI" || normCat(i.kategoriInsiden).includes("LOST TIME")
    ).length;
    const mti = incidents.filter(
      (i) => normCat(i.kategoriInsiden).includes("MTI") || normCat(i.kategoriInsiden).includes("MEDICAL")
    ).length;
    const firstAid = incidents.filter(
      (i) => normCat(i.kategoriInsiden).includes("FIRST AID") || normCat(i.kategoriInsiden).includes("FAI") || normCat(i.kategoriInsiden).includes("FAC")
    ).length;
    const propDamage = incidents.filter((i) =>
      normCat(i.kategoriInsiden).includes("PROPERTY DAMAGE")
    ).length;
    const nearmiss = incidents.filter((i) => normCat(i.kategoriInsiden).includes("NEAR")).length;

    const totalHariHilang = incidents.reduce((acc, i) => acc + (Number(i.hariKerjaHilang) || 0), 0);
    const jam = totalJamKerja > 0 ? totalJamKerja : 1_000_000;
    const ltifr = Number(((lti / jam) * 1_000_000).toFixed(2));
    const ltisr = Number(((totalHariHilang / jam) * 1_000_000).toFixed(2));
    const totalCost = incidents.reduce((acc, i) => acc + (Number(i.totalCost) || 0), 0);

    return {
      total,
      fatality,
      lti,
      mti,
      firstAid,
      propDamage,
      nearmiss,
      ltifr,
      ltisr,
      totalCost,
    };
  }, [incidents, totalJamKerja]);

  // Chart 1 & 2: Yearly Trend (Incidents & Total Cost + Avg Cost)
  const yearlyTrend = useMemo(() => {
    const map = new Map<string, { year: string; count: number; totalCost: number }>();
    for (const item of incidents) {
      const yr = (item.tanggalKejadian || "").slice(0, 4) || String(new Date().getFullYear());
      const prev = map.get(yr) || { year: yr, count: 0, totalCost: 0 };
      prev.count += 1;
      prev.totalCost += Number(item.totalCost) || 0;
      map.set(yr, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => a.year.localeCompare(b.year))
      .map((r) => ({
        year: r.year,
        count: r.count,
        totalCost: r.totalCost,
        avgCost: r.count > 0 ? Math.round(r.totalCost / r.count) : 0,
      }));
  }, [incidents]);

  // Chart 3: By Departemen
  const deptBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; count: number; cost: number }>();
    for (const item of incidents) {
      const dept = item.departemenTerkait?.trim() || "Lainnya";
      const prev = map.get(dept) || { name: dept, count: 0, cost: 0 };
      prev.count += 1;
      prev.cost += Number(item.totalCost) || 0;
      map.set(dept, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [incidents]);

  // Chart 4: By Tipe Insiden
  const typeBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; count: number; cost: number }>();
    for (const item of incidents) {
      const tipe = item.kategoriInsiden?.trim() || "Lainnya";
      const prev = map.get(tipe) || { name: tipe, count: 0, cost: 0 };
      prev.count += 1;
      prev.cost += Number(item.totalCost) || 0;
      map.set(tipe, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [incidents]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(createEmptyForm(selectedSite === "ALL" ? defaultSite : selectedSite, user));
    setIsFormOpen(true);
  };

  const openEditModal = (item: IncidentReportItem) => {
    setEditingItem(item);
    setForm({
      jobSite: item.jobSite === "Senyiur" ? "Senyiur" : "MuaraPahu",
      tanggalKejadian: item.tanggalKejadian || new Date().toISOString().slice(0, 10),
      lokasiKejadian: item.lokasiKejadian || "",
      departemenTerkait: item.departemenTerkait || "Operation",
      kategoriInsiden: item.kategoriInsiden || "Near Miss",
      tingkatKeparahan: item.tingkatKeparahan || "Ringan",
      judulInsiden: item.judulInsiden || "",
      kronologiKejadian: item.kronologiKejadian || "",
      akarMasalah: item.akarMasalah || "",
      penyebabLangsung: item.penyebabLangsung || "",
      penyebabTidakLangsung: item.penyebabTidakLangsung || "",
      korbanTerlibat: item.korbanTerlibat || "Nihil",
      unitTerlibat: item.unitTerlibat || "",
      namaPelapor: item.namaPelapor || user?.name || "Admin SHE",
      nrpPelapor: item.nrpPelapor || "",
      totalCost: item.totalCost ? String(item.totalCost) : "",
      hariKerjaHilang: item.hariKerjaHilang ? String(item.hariKerjaHilang) : "0",
      status: item.status || "OPEN",
      tindakanSegera: item.tindakanSegera || "",
      tindakanPerbaikan: item.tindakanPerbaikan || "",
      picPerbaikan: item.picPerbaikan || "",
      dokumentasi: item.dokumentasi || "",
    });
    setIsFormOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const res = await uploadHazardPhoto(file, "bdp-reportapp/she-incidents");
      setForm((prev) => ({ ...prev, dokumentasi: res.secure_url }));
      showSuccess("Foto dokumentasi berhasil diunggah.");
    } catch (err: any) {
      showError(err.message || "Gagal mengunggah foto.");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.lokasiKejadian.trim()) {
      showError("Lokasi kejadian wajib diisi.");
      return;
    }
    if (!form.kronologiKejadian.trim() && !form.judulInsiden.trim()) {
      showError("Deskripsi insiden wajib diisi.");
      return;
    }

    const payload = {
      ...form,
      judulInsiden: form.judulInsiden.trim() || form.kronologiKejadian.trim().slice(0, 80),
      kronologiKejadian: form.kronologiKejadian.trim() || form.judulInsiden.trim(),
      totalCost: Number(String(form.totalCost).replace(/[^0-9.]/g, "")) || 0,
      hariKerjaHilang: Number(form.hariKerjaHilang) || 0,
    };

    setIsSubmitting(true);
    try {
      if (editingItem) {
        const updated = await incidentService.update(editingItem.id, payload);
        setIncidents((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        showSuccess(`Insiden ${updated.incidentNumber} berhasil diperbarui.`);
      } else {
        const created = await incidentService.create(payload);
        setIncidents((prev) => [created, ...prev]);
        showSuccess(`Insiden ${created.incidentNumber} berhasil disimpan.`);
      }
      setIsFormOpen(false);
    } catch (err: any) {
      showError(err.message || "Gagal menyimpan laporan insiden.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (item: IncidentReportItem) => {
    confirm({
      title: "Hapus Laporan Insiden?",
      message: `Data insiden ${item.incidentNumber} akan dihapus permanen dari database.`,
      confirmText: "Hapus",
      cancelText: "Batal",
      type: "danger",
      onConfirm: async () => {
        try {
          await incidentService.remove(item.id);
          setIncidents((prev) => prev.filter((x) => x.id !== item.id));
          showSuccess(`Insiden ${item.incidentNumber} berhasil dihapus.`);
        } catch (err: any) {
          showError(err.message || "Gagal menghapus insiden.");
        }
      },
    });
  };

  const handleExportExcel = () => {
    if (filteredIncidents.length === 0) {
      showError("Tidak ada data untuk diekspor.");
      return;
    }
    const rows = filteredIncidents.map((item, idx) => ({
      No: idx + 1,
      ID: item.incidentNumber,
      Tanggal: formatDateID(item.tanggalKejadian),
      Site: item.jobSite === "Senyiur" ? "Senyiur" : "Muara Pahu",
      Lokasi: item.lokasiKejadian,
      Departemen: item.departemenTerkait || "-",
      "Tipe Insiden": item.kategoriInsiden,
      "Deskripsi Insiden": item.kronologiKejadian || item.judulInsiden,
      Penyebab: item.akarMasalah || "-",
      "Korban (Victim)": item.korbanTerlibat || "Nihil",
      "Penyebab Langsung": item.penyebabLangsung || "-",
      "Penyebab Tidak Langsung": item.penyebabTidakLangsung || "-",
      "Total Cost (RP)": Number(item.totalCost) || 0,
      Status: item.status,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Insiden Report");
    XLSX.writeFile(wb, `Insiden_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showSuccess("File Excel Insiden Report berhasil diunduh.");
  };

  const statusLabel = (s: string) => {
    if (s === "CLOSE") return "Close";
    if (s === "INVESTIGASI") return "Investigasi";
    return "Open";
  };

  const statusBadgeClass = (s: string) => {
    if (s === "CLOSE") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (s === "INVESTIGASI") return "bg-amber-50 text-amber-700 border-amber-200";
    return "bg-rose-50 text-rose-700 border-rose-200";
  };

  return (
    <div className="space-y-4">
      {/* Dark Header Banner matching Mockup */}
      <div className="bg-linear-to-r from-[#0b1324] via-[#111c33] to-[#1a2744] rounded-2xl p-5 shadow-md text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold tracking-wider uppercase text-orange-300 mb-2">
            <ShieldAlert size={11} />
            SAFETY, HEALTH &amp; ENVIRONMENT &bull; INCIDENT REPORT
          </div>
          <h1 className="text-xl font-black tracking-tight">Insiden Report</h1>
          <p className="text-xs text-slate-300 mt-0.5">
            Kelola pelaporan insiden, klasifikasi tingkat keparahan, dan status investigasi di site
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white/10 p-1 rounded-xl border border-white/15">
            {[
              { id: "ALL", label: "Semua Site" },
              { id: "MuaraPahu", label: "Muara Pahu" },
              { id: "Senyiur", label: "Senyiur" },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSite(s.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  selectedSite === s.id
                    ? "bg-[#e95623] text-white shadow-xs"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-slate-800 hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer"
          >
            <FileSpreadsheet size={14} className="text-emerald-600" />
            Export Excel
          </button>

          <button
            type="button"
            onClick={loadIncidents}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#e95623] hover:bg-[#d14a1b] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={14} />
            Tambah Insiden
          </button>
        </div>
      </div>

      {/* 10 KPI Cards (2 rows x 5 cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          {
            label: "Total Insiden",
            value: `${kpi.total} Case`,
            color: "text-slate-900",
            bar: "bg-slate-800",
            icon: FileText,
            iconColor: "text-slate-400",
          },
          {
            label: "Fatality",
            value: `${kpi.fatality} Case`,
            color: "text-rose-600",
            bar: "bg-rose-500",
            icon: AlertTriangle,
            iconColor: "text-rose-400",
          },
          {
            label: "LTI",
            value: `${kpi.lti} Case`,
            color: "text-amber-600",
            bar: "bg-amber-500",
            icon: ShieldAlert,
            iconColor: "text-amber-400",
          },
          {
            label: "MTI",
            value: `${kpi.mti} Case`,
            color: "text-pink-600",
            bar: "bg-pink-500",
            icon: Activity,
            iconColor: "text-pink-400",
          },
          {
            label: "First Aid",
            value: `${kpi.firstAid} Case`,
            color: "text-emerald-600",
            bar: "bg-emerald-500",
            icon: CheckCircle2,
            iconColor: "text-emerald-400",
          },
          {
            label: "Property Damage",
            value: `${kpi.propDamage} Case`,
            color: "text-slate-900",
            bar: "bg-slate-800",
            icon: FileText,
            iconColor: "text-slate-400",
          },
          {
            label: "Nearmiss",
            value: `${kpi.nearmiss} Case`,
            color: "text-orange-600",
            bar: "bg-orange-500",
            icon: AlertTriangle,
            iconColor: "text-orange-400",
          },
          {
            label: "LTIFR",
            value: `${kpi.ltifr} Index`,
            color: "text-amber-600",
            bar: "bg-amber-500",
            icon: Clock3,
            iconColor: "text-amber-400",
          },
          {
            label: "LTISR",
            value: `${kpi.ltisr} Index`,
            color: "text-pink-600",
            bar: "bg-pink-500",
            icon: Activity,
            iconColor: "text-pink-400",
          },
          {
            label: "Total Cost",
            value: formatRupiah(kpi.totalCost),
            color: "text-amber-600",
            bar: "bg-emerald-500",
            icon: Coins,
            iconColor: "text-emerald-500",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600">{card.label}</span>
                <Icon size={14} className={card.iconColor} />
              </div>
              <div className={`text-xl font-black mt-2 ${card.color} truncate`}>{card.value}</div>
              <div className="w-full h-1 bg-slate-100 rounded-full mt-2.5 overflow-hidden">
                <div className={`h-full w-3/5 rounded-full ${card.bar}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Row 1 Charts: Tren Insiden Tahunan & Tren Total Cost */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={15} className="text-amber-500" />
            <h2 className="text-xs font-extrabold text-slate-800">
              Tren Insiden &bull; Grafik Tren Total Insiden Tahunan
            </h2>
          </div>
          <div className="h-60">
            {yearlyTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada data insiden untuk ditampilkan.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={yearlyTrend} margin={{ top: 20, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Jumlah Insiden" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={56}>
                    <LabelList dataKey="count" position="top" style={{ fontSize: 11, fontWeight: 700 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
          <div className="flex items-center gap-2 mb-3">
            <Coins size={15} className="text-blue-500" />
            <h2 className="text-xs font-extrabold text-slate-800">
              Total Cost &bull; Grafik Tren Total Biaya (Cost) Insiden Tahunan
            </h2>
          </div>
          <div className="h-60">
            {yearlyTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada data biaya insiden untuk ditampilkan.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={yearlyTrend} margin={{ top: 20, right: 16, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v) => formatShortCost(Number(v))}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v) => formatShortCost(Number(v))}
                  />
                  <Tooltip formatter={(v: any) => formatRupiah(Number(v))} />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="totalCost"
                    name="Total Biaya (Rp)"
                    fill="#93c5fd"
                    stroke="#2563eb"
                    fillOpacity={0.55}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="avgCost"
                    name="Biaya Rata-rata Per Insiden (Rp)"
                    stroke="#dc2626"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Row 2 Charts: Donut by Departemen & Donut by Tipe */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Donut Departemen */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={15} className="text-amber-500" />
            <h2 className="text-xs font-extrabold text-slate-800">Tren Insiden by Departemen</h2>
          </div>
          {deptBreakdown.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              Belum ada data departemen.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="relative h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={deptBreakdown}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={50}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {deptBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any, name: any) => [`${val} cases`, String(name)]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-bold text-slate-400">Total Cost</span>
                  <span className="text-xs font-black text-slate-800">
                    {formatShortCost(kpi.totalCost)}
                  </span>
                </div>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="grid grid-cols-3 font-bold text-slate-400 pb-1 border-b border-slate-100">
                  <span>Departemen</span>
                  <span className="text-right">Kasus</span>
                  <span className="text-right">Total Cost</span>
                </div>
                {deptBreakdown.slice(0, 6).map((d, idx) => (
                  <div key={d.name} className="grid grid-cols-3 items-center">
                    <span className="flex items-center gap-1.5 font-bold text-slate-700 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="truncate">{d.name}</span>
                    </span>
                    <span className="text-right text-slate-600">{d.count} cases</span>
                    <span className="text-right font-semibold text-slate-800">
                      {formatShortCost(d.cost)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Donut Tipe */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
          <div className="flex items-center gap-2 mb-3">
            <FileText size={15} className="text-blue-500" />
            <h2 className="text-xs font-extrabold text-slate-800">Trend Insiden by Tipe</h2>
          </div>
          {typeBreakdown.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              Belum ada data tipe insiden.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="relative h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={typeBreakdown}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={50}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {typeBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[(idx + 2) % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any, name: any) => [`${val} cases`, String(name)]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-bold text-slate-400">Total Cost</span>
                  <span className="text-xs font-black text-slate-800">
                    {formatShortCost(kpi.totalCost)}
                  </span>
                </div>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="grid grid-cols-3 font-bold text-slate-400 pb-1 border-b border-slate-100">
                  <span>Tipe</span>
                  <span className="text-right">Kasus</span>
                  <span className="text-right">Total Cost</span>
                </div>
                {typeBreakdown.slice(0, 6).map((t, idx) => (
                  <div key={t.name} className="grid grid-cols-3 items-center">
                    <span className="flex items-center gap-1.5 font-bold text-slate-700 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: CHART_COLORS[(idx + 2) % CHART_COLORS.length] }}
                      />
                      <span className="truncate">{t.name}</span>
                    </span>
                    <span className="text-right text-slate-600">{t.count} cases</span>
                    <span className="text-right font-semibold text-slate-800">
                      {formatShortCost(t.cost)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filter Bar + Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ID, lokasi, deskripsi, penyebab, korban..."
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-slate-400 mr-1 flex items-center gap-1">
                <Filter size={11} /> Status:
              </span>
              {["ALL", ...INCIDENT_STATUSES].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    statusFilter === st
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st === "ALL" ? "Semua" : statusLabel(st)}
                </button>
              ))}
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="text-[11px] font-bold px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">Semua Departemen</option>
              {INCIDENT_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              className="text-[11px] font-bold px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">Semua Tipe Insiden</option>
              {INCIDENT_CATEGORIES.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-[11px] font-bold text-slate-700">
              <Calendar size={12} className="text-slate-400 shrink-0" />
              <input
                type="date"
                value={startDateFilter}
                onChange={(e) => setStartDateFilter(e.target.value)}
                title="Dari Tanggal"
                className="bg-transparent text-[11px] font-bold text-slate-700 focus:outline-hidden cursor-pointer"
              />
              <span className="text-slate-400">-</span>
              <input
                type="date"
                value={endDateFilter}
                onChange={(e) => setEndDateFilter(e.target.value)}
                title="Sampai Tanggal"
                className="bg-transparent text-[11px] font-bold text-slate-700 focus:outline-hidden cursor-pointer"
              />
              {(startDateFilter || endDateFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDateFilter("");
                    setEndDateFilter("");
                  }}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Counter & Page Size */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2.5">
          <span>
            Menampilkan <strong className="text-slate-800">{paginatedItems.length}</strong> dari{" "}
            <strong className="text-slate-800">{totalRecords}</strong> data insiden
          </span>
          <div className="flex items-center gap-1.5">
            <span>Baris:</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-2 py-0.5 rounded-lg border border-slate-200 bg-white font-bold text-slate-700 focus:outline-hidden cursor-pointer"
            >
              {[15, 30, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table matching Page 3 Mockup */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-sky-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                <th className="py-2.5 px-2.5 text-center">No</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">ID</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Tanggal</th>
                <th className="py-2.5 px-2.5">Lokasi</th>
                <th className="py-2.5 px-2.5">Departemen</th>
                <th className="py-2.5 px-2.5">Tipe Insiden</th>
                <th className="py-2.5 px-2.5 min-w-[180px]">Deskripsi Insiden</th>
                <th className="py-2.5 px-2.5 min-w-[140px]">Penyebab</th>
                <th className="py-2.5 px-2.5">Korban (Victim)</th>
                <th className="py-2.5 px-2.5 min-w-[140px]">Penyebab Langsung</th>
                <th className="py-2.5 px-2.5 min-w-[140px]">Penyebab Tidak Langsung</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap text-right">Total Cost (RP)</th>
                <th className="py-2.5 px-2.5 text-center">Status</th>
                <th className="py-2.5 px-2.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px]">
              {loading ? (
                <tr>
                  <td colSpan={14} className="py-10 text-center text-slate-400">
                    <Loader2 size={20} className="animate-spin mx-auto mb-1.5 text-[#e95623]" />
                    Memuat data Insiden Report...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-10 text-center text-slate-400">
                    Belum ada data insiden. Klik <strong>+ Tambah Insiden</strong> untuk mencatat laporan baru.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2 px-2.5 text-center font-semibold text-slate-500">
                      {(safePage - 1) * pageSize + idx + 1}
                    </td>
                    <td className="py-2 px-2.5 font-extrabold text-slate-900 whitespace-nowrap">
                      {item.incidentNumber}
                    </td>
                    <td className="py-2 px-2.5 whitespace-nowrap text-slate-700">
                      {formatDateID(item.tanggalKejadian)}
                    </td>
                    <td className="py-2 px-2.5 text-slate-700">{item.lokasiKejadian}</td>
                    <td className="py-2 px-2.5 font-bold text-slate-700">
                      {item.departemenTerkait || "-"}
                    </td>
                    <td className="py-2 px-2.5 font-semibold text-slate-800">
                      {item.kategoriInsiden}
                    </td>
                    <td className="py-2 px-2.5 text-slate-700 max-w-xs">
                      <span className="line-clamp-2">
                        {item.kronologiKejadian || item.judulInsiden}
                      </span>
                    </td>
                    <td className="py-2 px-2.5 text-slate-600">
                      <span className="line-clamp-2">{item.akarMasalah || "-"}</span>
                    </td>
                    <td className="py-2 px-2.5 text-slate-700">
                      {item.korbanTerlibat || "Nihil"}
                    </td>
                    <td className="py-2 px-2.5 text-slate-600">
                      <span className="line-clamp-2">{item.penyebabLangsung || "-"}</span>
                    </td>
                    <td className="py-2 px-2.5 text-slate-600">
                      <span className="line-clamp-2">{item.penyebabTidakLangsung || "-"}</span>
                    </td>
                    <td className="py-2 px-2.5 text-right font-bold text-slate-800 whitespace-nowrap">
                      {formatRupiah(Number(item.totalCost) || 0)}
                    </td>
                    <td className="py-2 px-2.5 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadgeClass(
                          item.status
                        )}`}
                      >
                        {statusLabel(item.status)}
                      </span>
                    </td>
                    <td className="py-2 px-2.5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          title="Detail"
                          className="p-1 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="Edit"
                          className="p-1 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 cursor-pointer"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="Hapus"
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Formula Footer & Pagination */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
            <span>
              <strong>LTIFR</strong> = (Jumlah Kasus LTI / Total Jam Kerja) &times; 1.000.000
            </span>
            <span>
              <strong>LTISR</strong> = (Total Hari Kerja Hilang / Total Jam Kerja) &times; 1.000.000
            </span>
            <label className="inline-flex items-center gap-1.5 text-slate-500">
              <span>Total Jam Kerja:</span>
              <input
                type="number"
                min={1}
                step={10000}
                value={totalJamKerja}
                onChange={(e) => setTotalJamKerja(Math.max(1, Number(e.target.value) || 1_000_000))}
                className="w-28 px-2 py-0.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 font-bold focus:outline-hidden"
              />
            </label>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500 mr-1">
                Hal. <strong>{safePage}</strong> / <strong>{totalPages}</strong>
              </span>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
              >
                <ChevronLeft size={13} /> Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
              >
                Next <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modal Input / Edit (Page 4 Mockup) */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-600">
                  <AlertTriangle size={16} />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {editingItem
                      ? `Edit Insiden • ${editingItem.incidentNumber}`
                      : "Input Laporan & Investigasi Insiden"}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Site: {form.jobSite === "Senyiur" ? "Senyiur" : "Muara Pahu"} &bull; Pencatatan
                    &amp; Investigasi Kejadian Keselamatan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              {/* Site + Tanggal + Lokasi */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Site</label>
                  <select
                    value={form.jobSite}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        jobSite: e.target.value as "MuaraPahu" | "Senyiur",
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  >
                    <option value="MuaraPahu">Muara Pahu</option>
                    <option value="Senyiur">Senyiur</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={form.tanggalKejadian}
                    onChange={(e) => setForm((p) => ({ ...p, tanggalKejadian: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Lokasi *</label>
                  <input
                    type="text"
                    required
                    value={form.lokasiKejadian}
                    onChange={(e) => setForm((p) => ({ ...p, lokasiKejadian: e.target.value }))}
                    placeholder="e.g. Workshop Area B / Jalur Hauling KM 12"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Departemen quick pills + select */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Departemen</label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {QUICK_DEPTS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, departemenTerkait: d }))}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        form.departemenTerkait === d
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
                <select
                  value={form.departemenTerkait}
                  onChange={(e) => setForm((p) => ({ ...p, departemenTerkait: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                >
                  {INCIDENT_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tipe Insiden quick pills + select */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Tipe Insiden</label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {QUICK_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, kategoriInsiden: t }))}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        form.kategoriInsiden === t
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <select
                  value={form.kategoriInsiden}
                  onChange={(e) => setForm((p) => ({ ...p, kategoriInsiden: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                >
                  {INCIDENT_CATEGORIES.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>

              {/* Deskripsi Insiden */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Deskripsi Insiden *</label>
                <textarea
                  rows={2}
                  required
                  value={form.kronologiKejadian}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      kronologiKejadian: e.target.value,
                      judulInsiden: e.target.value.slice(0, 80),
                    }))
                  }
                  placeholder="e.g. Jelaskan kronologi singkat kejadian insiden..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                />
              </div>

              {/* Penyebab */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Penyebab</label>
                <input
                  type="text"
                  value={form.akarMasalah}
                  onChange={(e) => setForm((p) => ({ ...p, akarMasalah: e.target.value }))}
                  placeholder="e.g. Kerusakan instalasi / Kelalaian penempatan alat"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                />
              </div>

              {/* Penyebab Langsung & Tidak Langsung */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Penyebab Langsung</label>
                  <input
                    type="text"
                    value={form.penyebabLangsung}
                    onChange={(e) => setForm((p) => ({ ...p, penyebabLangsung: e.target.value }))}
                    placeholder="e.g. Kontak langsung sisi tajam"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Penyebab Tidak Langsung
                  </label>
                  <input
                    type="text"
                    value={form.penyebabTidakLangsung}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, penyebabTidakLangsung: e.target.value }))
                    }
                    placeholder="e.g. Tidak memakai APD sarung tangan"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Korban (Data HR) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">Korban (Victim)</label>
                  <span className="text-[10px] font-bold text-emerald-600">Data HR</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {form.korbanTerlibat && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-bold">
                      {form.korbanTerlibat}
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, korbanTerlibat: "" }))}
                        className="hover:text-emerald-200 cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  )}
                  <select
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val) setForm((p) => ({ ...p, korbanTerlibat: val }));
                    }}
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  >
                    <option value="">-- Pilih Nama Korban dari HR (atau Nihil) --</option>
                    <option value="Nihil">Nihil</option>
                    {manpowerList.map((m) => (
                      <option key={m.employeeId || m.id} value={m.fullName}>
                        {m.fullName} ({m.employeeId || m.nik})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status & Estimasi Biaya Insiden Grey Box */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-[11px] font-extrabold text-slate-700">
                  Status &amp; Estimasi Biaya Insiden
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      TOTAL COST (RP)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.totalCost}
                      onChange={(e) => setForm((p) => ({ ...p, totalCost: e.target.value }))}
                      placeholder="e.g. 8500000"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-[#e95623] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      HARI KERJA HILANG
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.hariKerjaHilang}
                      onChange={(e) => setForm((p) => ({ ...p, hariKerjaHilang: e.target.value }))}
                      placeholder="0"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-[#e95623] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      STATUS
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-[#e95623] focus:outline-hidden"
                    >
                      <option value="OPEN">Open</option>
                      <option value="INVESTIGASI">Investigasi</option>
                      <option value="CLOSE">Close</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Optional Foto Dokumentasi */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Foto Dokumentasi (Opsional)
                </label>
                {form.dokumentasi ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200">
                    <img
                      src={form.dokumentasi}
                      alt="Dokumentasi"
                      className="w-full h-36 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, dokumentasi: "" }))}
                      className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/70 text-white cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:border-[#e95623] cursor-pointer text-slate-600">
                    {uploadingPhoto ? (
                      <Loader2 size={16} className="animate-spin text-[#e95623]" />
                    ) : (
                      <UploadCloud size={16} className="text-slate-400" />
                    )}
                    <span className="font-semibold">
                      {uploadingPhoto ? "Mengunggah..." : "Unggah Foto Kejadian (Auto-compress > 1.5 MB)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingPhoto}
                      onChange={handlePhotoUpload}
                    />
                  </label>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || uploadingPhoto}
                  className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 size={14} className="animate-spin" />}
                  {editingItem ? "Simpan Perubahan" : "+ Simpan Insiden"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {detailItem.incidentNumber} &bull; {detailItem.kategoriInsiden}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {formatDateID(detailItem.tanggalKejadian)} &bull; {detailItem.lokasiKejadian} &bull;{" "}
                  {detailItem.departemenTerkait || "-"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadgeClass(
                    detailItem.status
                  )}`}
                >
                  {statusLabel(detailItem.status)}
                </span>
                <span className="font-extrabold text-slate-900">
                  Total Cost: {formatRupiah(Number(detailItem.totalCost) || 0)}
                </span>
              </div>

              <div>
                <div className="font-bold text-slate-700 mb-1">Deskripsi Insiden</div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-700 whitespace-pre-wrap">
                  {detailItem.kronologiKejadian || detailItem.judulInsiden}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Penyebab</div>
                  <div className="text-slate-800 mt-0.5">{detailItem.akarMasalah || "-"}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">
                    Korban (Victim)
                  </div>
                  <div className="text-slate-800 mt-0.5">{detailItem.korbanTerlibat || "Nihil"}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">
                    Penyebab Langsung
                  </div>
                  <div className="text-slate-800 mt-0.5">{detailItem.penyebabLangsung || "-"}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">
                    Penyebab Tidak Langsung
                  </div>
                  <div className="text-slate-800 mt-0.5">
                    {detailItem.penyebabTidakLangsung || "-"}
                  </div>
                </div>
              </div>

              {detailItem.dokumentasi && (
                <div>
                  <div className="font-bold text-slate-700 mb-1">Dokumentasi</div>
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(detailItem.dokumentasi!)}
                    className="relative group w-full rounded-xl overflow-hidden border border-slate-200 cursor-pointer"
                  >
                    <img
                      src={detailItem.dokumentasi}
                      alt="Dokumentasi"
                      className="w-full h-44 object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/30 flex items-center justify-center transition-colors">
                      <ZoomIn className="text-white opacity-0 group-hover:opacity-100" size={20} />
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-60 bg-slate-950/85 flex items-center justify-center p-4 cursor-pointer"
        >
          <img
            src={lightboxUrl}
            alt="Preview"
            className="max-w-full max-h-[90vh] rounded-xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
