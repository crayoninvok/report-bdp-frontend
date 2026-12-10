"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  AlertTriangle,
  Plus,
  Search,
  Filter,
  FileSpreadsheet,
  RefreshCw,
  Building2,
  Calendar,
  Clock,
  User,
  CheckCircle2,
  Clock3,
  Eye,
  Pencil,
  Trash2,
  X,
  MapPin,
  UploadCloud,
  ZoomIn,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Truck,
  FileText,
} from "lucide-react";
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

interface IncidentFormState {
  jobSite: "MuaraPahu" | "Senyiur";
  tanggalKejadian: string;
  waktuKejadian: string;
  shift: string;
  lokasiKejadian: string;
  detailLokasi: string;
  kategoriInsiden: string;
  tingkatKeparahan: string;
  judulInsiden: string;
  kronologiKejadian: string;
  korbanTerlibat: string;
  unitTerlibat: string;
  departemenTerkait: string;
  namaPelapor: string;
  nrpPelapor: string;
  akarMasalah: string;
  tindakanSegera: string;
  tindakanPerbaikan: string;
  picPerbaikan: string;
  targetSelesai: string;
  status: string;
  kerugianEstimasi: string;
  dokumentasi: string;
  dokumentasiPerbaikan: string;
}

const createEmptyForm = (defaultSite: "MuaraPahu" | "Senyiur"): IncidentFormState => ({
  jobSite: defaultSite,
  tanggalKejadian: new Date().toISOString().slice(0, 10),
  waktuKejadian: new Date().toTimeString().slice(0, 5),
  shift: "Shift 1",
  lokasiKejadian: "",
  detailLokasi: "",
  kategoriInsiden: "Near Miss",
  tingkatKeparahan: "Ringan",
  judulInsiden: "",
  kronologiKejadian: "",
  korbanTerlibat: "",
  unitTerlibat: "",
  departemenTerkait: "Operation",
  namaPelapor: "",
  nrpPelapor: "",
  akarMasalah: "",
  tindakanSegera: "",
  tindakanPerbaikan: "",
  picPerbaikan: "",
  targetSelesai: "",
  status: "OPEN",
  kerugianEstimasi: "",
  dokumentasi: "",
  dokumentasiPerbaikan: "",
});

export const IncidentReportView: React.FC<IncidentReportViewProps> = ({ user }) => {
  const { confirm, showSuccess, showError } = useNotification();

  const defaultSite: "MuaraPahu" | "Senyiur" =
    user?.jobSite === "Senyiur" ? "Senyiur" : "MuaraPahu";

  const [incidents, setIncidents] = useState<IncidentReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSite, setSelectedSite] = useState<"MuaraPahu" | "Senyiur" | "ALL">(defaultSite);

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
  const [form, setForm] = useState<IncidentFormState>(() => createEmptyForm(defaultSite));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingBefore, setUploadingBefore] = useState(false);
  const [uploadingAfter, setUploadingAfter] = useState(false);

  // Manpower Autocomplete
  const [manpowerList, setManpowerList] = useState<MasterManpowerItem[]>([]);
  const [showPelaporDropdown, setShowPelaporDropdown] = useState(false);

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

  const filteredPelapor = useMemo(() => {
    const q = form.namaPelapor.trim().toLowerCase();
    if (!q) return manpowerList.slice(0, 8);
    return manpowerList
      .filter(
        (m) =>
          (m.fullName || "").toLowerCase().includes(q) ||
          (m.employeeId || m.nik || "").toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [manpowerList, form.namaPelapor]);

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
          item.lokasiKejadian,
          item.kategoriInsiden,
          item.namaPelapor,
          item.nrpPelapor,
          item.korbanTerlibat,
          item.unitTerlibat,
          item.departemenTerkait,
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

  // Summary Stats
  const stats = useMemo(() => {
    const total = incidents.length;
    const openCount = incidents.filter((i) => i.status === "OPEN").length;
    const investigasiCount = incidents.filter((i) => i.status === "INVESTIGASI").length;
    const closedCount = incidents.filter((i) => i.status === "CLOSE").length;
    const seriousCount = incidents.filter((i) =>
      ["Lost Time Injury (LTI)", "Fatality", "Property Damage"].includes(i.kategoriInsiden)
    ).length;
    return { total, openCount, investigasiCount, closedCount, seriousCount };
  }, [incidents]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(createEmptyForm(selectedSite === "ALL" ? defaultSite : selectedSite));
    setIsFormOpen(true);
  };

  const openEditModal = (item: IncidentReportItem) => {
    setEditingItem(item);
    setForm({
      jobSite: item.jobSite === "Senyiur" ? "Senyiur" : "MuaraPahu",
      tanggalKejadian: item.tanggalKejadian || new Date().toISOString().slice(0, 10),
      waktuKejadian: item.waktuKejadian || "",
      shift: item.shift || "Shift 1",
      lokasiKejadian: item.lokasiKejadian || "",
      detailLokasi: item.detailLokasi || "",
      kategoriInsiden: item.kategoriInsiden || "Near Miss",
      tingkatKeparahan: item.tingkatKeparahan || "Ringan",
      judulInsiden: item.judulInsiden || "",
      kronologiKejadian: item.kronologiKejadian || "",
      korbanTerlibat: item.korbanTerlibat || "",
      unitTerlibat: item.unitTerlibat || "",
      departemenTerkait: item.departemenTerkait || "Operation",
      namaPelapor: item.namaPelapor || "",
      nrpPelapor: item.nrpPelapor || "",
      akarMasalah: item.akarMasalah || "",
      tindakanSegera: item.tindakanSegera || "",
      tindakanPerbaikan: item.tindakanPerbaikan || "",
      picPerbaikan: item.picPerbaikan || "",
      targetSelesai: item.targetSelesai || "",
      status: item.status || "OPEN",
      kerugianEstimasi: item.kerugianEstimasi || "",
      dokumentasi: item.dokumentasi || "",
      dokumentasiPerbaikan: item.dokumentasiPerbaikan || "",
    });
    setIsFormOpen(true);
  };

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "dokumentasi" | "dokumentasiPerbaikan"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const setBusy = target === "dokumentasi" ? setUploadingBefore : setUploadingAfter;
    setBusy(true);
    try {
      const res = await uploadHazardPhoto(file, "bdp-reportapp/she-incidents");
      setForm((prev) => ({ ...prev, [target]: res.secure_url }));
      showSuccess("Foto dokumentasi berhasil diunggah.");
    } catch (err: any) {
      showError(err.message || "Gagal mengunggah foto.");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.judulInsiden.trim()) {
      showError("Judul Insiden wajib diisi.");
      return;
    }
    if (!form.lokasiKejadian.trim()) {
      showError("Lokasi Kejadian wajib diisi.");
      return;
    }
    if (!form.namaPelapor.trim()) {
      showError("Nama Pelapor wajib diisi.");
      return;
    }
    if (!form.kronologiKejadian.trim()) {
      showError("Kronologi Kejadian wajib diisi.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingItem) {
        const updated = await incidentService.update(editingItem.id, form);
        setIncidents((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        showSuccess(`Incident Report ${updated.incidentNumber} berhasil diperbarui.`);
      } else {
        const created = await incidentService.create(form);
        setIncidents((prev) => [created, ...prev]);
        showSuccess(`Incident Report ${created.incidentNumber} berhasil disimpan.`);
      }
      setIsFormOpen(false);
    } catch (err: any) {
      showError(err.message || "Gagal menyimpan Incident Report.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (item: IncidentReportItem) => {
    confirm({
      title: "Hapus Incident Report?",
      message: `Data insiden ${item.incidentNumber} ("${item.judulInsiden}") akan dihapus permanen.`,
      confirmText: "Hapus",
      cancelText: "Batal",
      type: "danger",
      onConfirm: async () => {
        try {
          await incidentService.remove(item.id);
          setIncidents((prev) => prev.filter((x) => x.id !== item.id));
          showSuccess(`Incident Report ${item.incidentNumber} berhasil dihapus.`);
        } catch (err: any) {
          showError(err.message || "Gagal menghapus Incident Report.");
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
      "No. Insiden": item.incidentNumber,
      Site: item.jobSite === "Senyiur" ? "Senyiur" : "Muara Pahu",
      "Tanggal Kejadian": item.tanggalKejadian,
      Waktu: item.waktuKejadian || "-",
      Shift: item.shift || "-",
      Kategori: item.kategoriInsiden,
      "Tingkat Keparahan": item.tingkatKeparahan,
      "Judul Insiden": item.judulInsiden,
      "Lokasi Kejadian": item.lokasiKejadian,
      "Detail Lokasi": item.detailLokasi || "-",
      Departemen: item.departemenTerkait || "-",
      "Unit Terlibat": item.unitTerlibat || "-",
      "Korban Terlibat": item.korbanTerlibat || "-",
      Pelapor: item.namaPelapor,
      NRP: item.nrpPelapor || "-",
      Kronologi: item.kronologiKejadian,
      "Akar Masalah": item.akarMasalah || "-",
      "Tindakan Segera": item.tindakanSegera || "-",
      "Tindakan Perbaikan (CAPA)": item.tindakanPerbaikan || "-",
      PIC: item.picPerbaikan || "-",
      "Target Selesai": item.targetSelesai || "-",
      "Tanggal Selesai": item.tanggalSelesai || "-",
      Status: item.status,
      "Estimasi Kerugian": item.kerugianEstimasi || "-",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Incident Report");
    XLSX.writeFile(wb, `Incident_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showSuccess("File Excel Incident Report berhasil diunduh.");
  };

  const statusBadgeClass = (st: string) => {
    if (st === "CLOSE") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (st === "INVESTIGASI") return "bg-amber-50 text-amber-700 border-amber-200";
    return "bg-rose-50 text-rose-700 border-rose-200";
  };

  const severityBadgeClass = (sev: string) => {
    if (sev === "Kritis") return "bg-rose-600 text-white";
    if (sev === "Berat") return "bg-orange-100 text-orange-800 border border-orange-200";
    if (sev === "Sedang") return "bg-amber-100 text-amber-800 border border-amber-200";
    return "bg-slate-100 text-slate-700 border border-slate-200";
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
            <AlertTriangle size={22} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">
              Incident Report &amp; Investigation
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pencatatan, investigasi akar masalah (RCA), dan monitoring tindak lanjut insiden K3LH
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Site Filter */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80">
            {[
              { id: "MuaraPahu", label: "Muara Pahu" },
              { id: "Senyiur", label: "Senyiur" },
              { id: "ALL", label: "Semua Site" },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSite(s.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  selectedSite === s.id
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold transition-colors cursor-pointer"
          >
            <FileSpreadsheet size={14} />
            Export Excel
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#e95623] hover:bg-[#d14a1b] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={14} />
            Tambah Incident Report
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Total Insiden
            </span>
            <ShieldAlert size={16} className="text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">{stats.total}</div>
          <p className="text-[11px] text-slate-500 mt-0.5">Tercatat pada site terpilih</p>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200/80 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-rose-500 uppercase tracking-wider">
              Open / Investigasi
            </span>
            <Clock3 size={16} className="text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 mt-1">
            {stats.openCount + stats.investigasiCount}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {stats.openCount} Open &bull; {stats.investigasiCount} Investigasi
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
              Closed
            </span>
            <CheckCircle2 size={16} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1">{stats.closedCount}</div>
          <p className="text-[11px] text-slate-500 mt-0.5">Tindakan perbaikan selesai</p>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200/80 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">
              LTI / Fatality / Damage
            </span>
            <AlertTriangle size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-700 mt-1">{stats.seriousCount}</div>
          <p className="text-[11px] text-slate-500 mt-0.5">Insiden berdampak serius</p>
        </div>
      </div>

      {/* Filter Bar + Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          {/* Search */}
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari no. insiden, judul, lokasi, pelapor, korban, unit..."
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

          {/* Filter Pills & Selects */}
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
                  {st === "ALL" ? "Semua" : st}
                </button>
              ))}
            </div>

            <select
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              className="text-[11px] font-bold px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">Semua Kategori</option>
              {INCIDENT_CATEGORIES.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>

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

            {/* Date Range */}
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
                  title="Reset Filter Tanggal"
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={loadIncidents}
              className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Counter & Page Size */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2.5">
          <span>
            Menampilkan <strong className="text-slate-800">{paginatedItems.length}</strong> dari{" "}
            <strong className="text-slate-800">{totalRecords}</strong> laporan insiden
          </span>
          <div className="flex items-center gap-1.5">
            <span>Baris per halaman:</span>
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

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-3">No. Insiden / Tanggal</th>
                <th className="py-2.5 px-3">Kategori &amp; Keparahan</th>
                <th className="py-2.5 px-3">Judul &amp; Lokasi Kejadian</th>
                <th className="py-2.5 px-3">Pelapor / Unit / Korban</th>
                <th className="py-2.5 px-3">Dept &amp; PIC</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    <Loader2 size={20} className="animate-spin mx-auto mb-1.5 text-[#e95623]" />
                    Memuat data Incident Report...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Belum ada data Incident Report yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 align-top whitespace-nowrap">
                      <div className="font-extrabold text-slate-900">{item.incidentNumber}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Calendar size={11} />
                        {item.tanggalKejadian}
                        {item.waktuKejadian ? ` • ${item.waktuKejadian}` : ""}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-400 mt-0.5">
                        {item.jobSite === "Senyiur" ? "Senyiur" : "Muara Pahu"}
                        {item.shift ? ` • ${item.shift}` : ""}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 align-top">
                      <div className="font-bold text-slate-800">{item.kategoriInsiden}</div>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${severityBadgeClass(
                          item.tingkatKeparahan
                        )}`}
                      >
                        {item.tingkatKeparahan}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 align-top max-w-xs">
                      <div className="font-bold text-slate-900 line-clamp-2">
                        {item.judulInsiden}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin size={11} className="shrink-0 text-slate-400" />
                        <span className="truncate">
                          {item.lokasiKejadian}
                          {item.detailLokasi ? ` (${item.detailLokasi})` : ""}
                        </span>
                      </div>
                    </td>

                    <td className="py-2.5 px-3 align-top">
                      <div className="font-semibold text-slate-800 flex items-center gap-1">
                        <User size={11} className="text-slate-400" />
                        {item.namaPelapor}
                      </div>
                      {item.unitTerlibat && (
                        <div className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
                          <Truck size={11} className="text-slate-400" />
                          Unit: {item.unitTerlibat}
                        </div>
                      )}
                      {item.korbanTerlibat && (
                        <div className="text-[11px] text-rose-600 mt-0.5">
                          Korban: {item.korbanTerlibat}
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-3 align-top">
                      <div className="font-bold text-slate-700">
                        {item.departemenTerkait || "-"}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        PIC: {item.picPerbaikan || "-"}
                      </div>
                      {item.targetSelesai && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Target: {item.targetSelesai}
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-3 align-top text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${statusBadgeClass(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 align-top text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          title="Lihat Detail"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="Edit / Investigasi"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="Hapus"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-500">
              Halaman <strong>{safePage}</strong> dari <strong>{totalPages}</strong>
            </span>
            <div className="flex items-center gap-1">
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
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2">
                <AlertTriangle size={18} className="text-[#e95623]" />
                <h2 className="text-sm font-extrabold text-slate-900">
                  {editingItem
                    ? `Edit Incident Report • ${editingItem.incidentNumber}`
                    : "Tambah Incident Report Baru"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Job Site *</label>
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
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Kejadian *</label>
                  <input
                    type="date"
                    required
                    value={form.tanggalKejadian}
                    onChange={(e) => setForm((p) => ({ ...p, tanggalKejadian: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Waktu</label>
                  <input
                    type="time"
                    value={form.waktuKejadian}
                    onChange={(e) => setForm((p) => ({ ...p, waktuKejadian: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Shift</label>
                  <select
                    value={form.shift}
                    onChange={(e) => setForm((p) => ({ ...p, shift: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  >
                    <option value="Shift 1">Shift 1 (Siang)</option>
                    <option value="Shift 2">Shift 2 (Malam)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kategori Insiden *</label>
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
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tingkat Keparahan</label>
                  <select
                    value={form.tingkatKeparahan}
                    onChange={(e) => setForm((p) => ({ ...p, tingkatKeparahan: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  >
                    {INCIDENT_SEVERITIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  >
                    {INCIDENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Judul Insiden *</label>
                <input
                  type="text"
                  required
                  value={form.judulInsiden}
                  onChange={(e) => setForm((p) => ({ ...p, judulInsiden: e.target.value }))}
                  placeholder="Contoh: Unit DT tergelincir di KM 14 saat hujan"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Lokasi Kejadian *</label>
                  <input
                    type="text"
                    required
                    value={form.lokasiKejadian}
                    onChange={(e) => setForm((p) => ({ ...p, lokasiKejadian: e.target.value }))}
                    placeholder="Contoh: Hauling Road KM 14 / Workshop"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Detail Lokasi</label>
                  <input
                    type="text"
                    value={form.detailLokasi}
                    onChange={(e) => setForm((p) => ({ ...p, detailLokasi: e.target.value }))}
                    placeholder="Contoh: Tikungan tanjakan dekat pos 2"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Departemen Terkait</label>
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
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Unit Terlibat</label>
                  <input
                    type="text"
                    value={form.unitTerlibat}
                    onChange={(e) => setForm((p) => ({ ...p, unitTerlibat: e.target.value }))}
                    placeholder="Contoh: DT-045 / EX-012"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Korban / Pihak Terlibat</label>
                  <input
                    type="text"
                    value={form.korbanTerlibat}
                    onChange={(e) => setForm((p) => ({ ...p, korbanTerlibat: e.target.value }))}
                    placeholder="Nama / NRP (jika ada)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Pelapor Autocomplete */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Nama Pelapor *</label>
                  <input
                    type="text"
                    required
                    value={form.namaPelapor}
                    onFocus={() => setShowPelaporDropdown(true)}
                    onBlur={() => setTimeout(() => setShowPelaporDropdown(false), 180)}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, namaPelapor: e.target.value }));
                      setShowPelaporDropdown(true);
                    }}
                    placeholder="Ketik nama atau NRP karyawan..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                  {showPelaporDropdown && filteredPelapor.length > 0 && (
                    <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-44 overflow-y-auto">
                      {filteredPelapor.map((m) => (
                        <button
                          key={m.employeeId || m.id}
                          type="button"
                          onMouseDown={() => {
                            setForm((p) => ({
                              ...p,
                              namaPelapor: m.fullName,
                              nrpPelapor: m.employeeId || m.nik || "",
                            }));
                            setShowPelaporDropdown(false);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between border-b border-slate-100 last:border-b-0 cursor-pointer"
                        >
                          <span className="font-bold text-slate-800">{m.fullName}</span>
                          <span className="text-[11px] text-slate-400">
                            {m.employeeId || m.nik}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">NRP Pelapor</label>
                  <input
                    type="text"
                    value={form.nrpPelapor}
                    onChange={(e) => setForm((p) => ({ ...p, nrpPelapor: e.target.value }))}
                    placeholder="NRP"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Kronologi Kejadian *</label>
                <textarea
                  rows={3}
                  required
                  value={form.kronologiKejadian}
                  onChange={(e) => setForm((p) => ({ ...p, kronologiKejadian: e.target.value }))}
                  placeholder="Jelaskan urutan kejadian secara detail..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Akar Masalah (Root Cause Analysis)
                  </label>
                  <textarea
                    rows={2}
                    value={form.akarMasalah}
                    onChange={(e) => setForm((p) => ({ ...p, akarMasalah: e.target.value }))}
                    placeholder="Hasil analisa penyebab langsung & dasar..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tindakan Segera (Immediate Action)
                  </label>
                  <textarea
                    rows={2}
                    value={form.tindakanSegera}
                    onChange={(e) => setForm((p) => ({ ...p, tindakanSegera: e.target.value }))}
                    placeholder="Penanganan awal di lokasi kejadian..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Tindakan Perbaikan &amp; Pencegahan (CAPA)
                </label>
                <textarea
                  rows={2}
                  value={form.tindakanPerbaikan}
                  onChange={(e) => setForm((p) => ({ ...p, tindakanPerbaikan: e.target.value }))}
                  placeholder="Rencana perbaikan agar kejadian tidak terulang..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PIC Perbaikan</label>
                  <input
                    type="text"
                    value={form.picPerbaikan}
                    onChange={(e) => setForm((p) => ({ ...p, picPerbaikan: e.target.value }))}
                    placeholder="Nama PIC"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Selesai</label>
                  <input
                    type="date"
                    value={form.targetSelesai}
                    onChange={(e) => setForm((p) => ({ ...p, targetSelesai: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Estimasi Kerugian</label>
                  <input
                    type="text"
                    value={form.kerugianEstimasi}
                    onChange={(e) => setForm((p) => ({ ...p, kerugianEstimasi: e.target.value }))}
                    placeholder="Opsional (mis. Rp 5.000.000)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#e95623] focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Photo Uploads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <div className="font-bold text-slate-700 mb-2">Dokumentasi Kejadian</div>
                  {form.dokumentasi ? (
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-white">
                      <img
                        src={form.dokumentasi}
                        alt="Dokumentasi Kejadian"
                        className="w-full h-36 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, dokumentasi: "" }))}
                        className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/70 text-white hover:bg-slate-900 cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center h-28 rounded-xl border-2 border-dashed border-slate-300 bg-white hover:border-[#e95623] cursor-pointer transition-colors">
                      {uploadingBefore ? (
                        <Loader2 size={20} className="animate-spin text-[#e95623]" />
                      ) : (
                        <>
                          <UploadCloud size={20} className="text-slate-400 mb-1" />
                          <span className="text-[11px] font-semibold text-slate-600">
                            Unggah Foto Kejadian
                          </span>
                          <span className="text-[10px] text-slate-400">
                            Auto-compress jika &gt; 1.5 MB
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingBefore}
                        onChange={(e) => handlePhotoUpload(e, "dokumentasi")}
                      />
                    </label>
                  )}
                </div>

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <div className="font-bold text-slate-700 mb-2">Dokumentasi Perbaikan</div>
                  {form.dokumentasiPerbaikan ? (
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-white">
                      <img
                        src={form.dokumentasiPerbaikan}
                        alt="Dokumentasi Perbaikan"
                        className="w-full h-36 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, dokumentasiPerbaikan: "" }))}
                        className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/70 text-white hover:bg-slate-900 cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center h-28 rounded-xl border-2 border-dashed border-slate-300 bg-white hover:border-[#e95623] cursor-pointer transition-colors">
                      {uploadingAfter ? (
                        <Loader2 size={20} className="animate-spin text-[#e95623]" />
                      ) : (
                        <>
                          <UploadCloud size={20} className="text-slate-400 mb-1" />
                          <span className="text-[11px] font-semibold text-slate-600">
                            Unggah Foto Perbaikan
                          </span>
                          <span className="text-[10px] text-slate-400">
                            Auto-compress jika &gt; 1.5 MB
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingAfter}
                        onChange={(e) => handlePhotoUpload(e, "dokumentasiPerbaikan")}
                      />
                    </label>
                  )}
                </div>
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
                  disabled={isSubmitting || uploadingBefore || uploadingAfter}
                  className="px-5 py-2 rounded-xl bg-[#e95623] hover:bg-[#d14a1b] text-white font-bold shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 size={14} className="animate-spin" />}
                  {editingItem ? "Simpan Perubahan" : "Simpan Incident Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2">
                <FileText size={18} className="text-[#e95623]" />
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {detailItem.incidentNumber} &bull; {detailItem.kategoriInsiden}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {detailItem.jobSite === "Senyiur" ? "Senyiur" : "Muara Pahu"} &bull;{" "}
                    {detailItem.tanggalKejadian}{" "}
                    {detailItem.waktuKejadian ? `(${detailItem.waktuKejadian})` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${statusBadgeClass(
                    detailItem.status
                  )}`}
                >
                  {detailItem.status}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${severityBadgeClass(
                    detailItem.tingkatKeparahan
                  )}`}
                >
                  Keparahan: {detailItem.tingkatKeparahan}
                </span>
                {detailItem.departemenTerkait && (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                    Dept: {detailItem.departemenTerkait}
                  </span>
                )}
              </div>

              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">{detailItem.judulInsiden}</h3>
                <p className="text-slate-500 mt-0.5 flex items-center gap-1">
                  <MapPin size={12} />
                  {detailItem.lokasiKejadian}
                  {detailItem.detailLokasi ? ` — ${detailItem.detailLokasi}` : ""}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Pelapor</span>
                  <div className="font-bold text-slate-800">{detailItem.namaPelapor}</div>
                  {detailItem.nrpPelapor && (
                    <div className="text-[11px] text-slate-500">NRP: {detailItem.nrpPelapor}</div>
                  )}
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                    Unit Terlibat
                  </span>
                  <div className="font-bold text-slate-800">{detailItem.unitTerlibat || "-"}</div>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                    Korban / Pihak
                  </span>
                  <div className="font-bold text-slate-800">{detailItem.korbanTerlibat || "-"}</div>
                </div>
              </div>

              <div>
                <div className="font-bold text-slate-700 mb-1">Kronologi Kejadian</div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-700 whitespace-pre-wrap">
                  {detailItem.kronologiKejadian}
                </div>
              </div>

              {(detailItem.akarMasalah || detailItem.tindakanSegera || detailItem.tindakanPerbaikan) && (
                <div className="space-y-2.5">
                  {detailItem.akarMasalah && (
                    <div>
                      <div className="font-bold text-slate-700 mb-1">Akar Masalah (RCA)</div>
                      <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-100 text-slate-700 whitespace-pre-wrap">
                        {detailItem.akarMasalah}
                      </div>
                    </div>
                  )}
                  {detailItem.tindakanSegera && (
                    <div>
                      <div className="font-bold text-slate-700 mb-1">Tindakan Segera</div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-slate-700 whitespace-pre-wrap">
                        {detailItem.tindakanSegera}
                      </div>
                    </div>
                  )}
                  {detailItem.tindakanPerbaikan && (
                    <div>
                      <div className="font-bold text-slate-700 mb-1">
                        Tindakan Perbaikan (CAPA)
                      </div>
                      <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100 text-slate-700 whitespace-pre-wrap">
                        {detailItem.tindakanPerbaikan}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {(detailItem.dokumentasi || detailItem.dokumentasiPerbaikan) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {detailItem.dokumentasi && (
                    <div>
                      <div className="font-bold text-slate-700 mb-1">Dokumentasi Kejadian</div>
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(detailItem.dokumentasi!)}
                        className="relative group w-full rounded-xl overflow-hidden border border-slate-200 cursor-pointer"
                      >
                        <img
                          src={detailItem.dokumentasi}
                          alt="Foto Kejadian"
                          className="w-full h-40 object-cover"
                        />
                        <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/30 flex items-center justify-center transition-colors">
                          <ZoomIn className="text-white opacity-0 group-hover:opacity-100" size={20} />
                        </div>
                      </button>
                    </div>
                  )}
                  {detailItem.dokumentasiPerbaikan && (
                    <div>
                      <div className="font-bold text-slate-700 mb-1">Dokumentasi Perbaikan</div>
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(detailItem.dokumentasiPerbaikan!)}
                        className="relative group w-full rounded-xl overflow-hidden border border-slate-200 cursor-pointer"
                      >
                        <img
                          src={detailItem.dokumentasiPerbaikan}
                          alt="Foto Perbaikan"
                          className="w-full h-40 object-cover"
                        />
                        <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/30 flex items-center justify-center transition-colors">
                          <ZoomIn className="text-white opacity-0 group-hover:opacity-100" size={20} />
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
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
