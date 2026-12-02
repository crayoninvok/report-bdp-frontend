"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Download,
  Calendar,
  Clock,
  CheckCircle,
  AlertCircle,
  Edit2,
  Trash2,
  MapPin,
  Wrench,
  Truck,
  Check,
  ShieldCheck,
  Radio,
  Sparkles,
  Database,
  BarChart3,
  Table2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Layers,
  Activity,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  DailyBreakdownItem,
  DailyBreakdownSummary,
  MasterUnit,
  PlantBreakdownParetoData,
  plantService,
} from "../services/plantService";
import { useNotification } from "../context/NotificationContext";
import { DailyBreakdownModal, BREAKDOWN_CATEGORIES } from "./DailyBreakdownModal";
import { PlantParetoProblemSection } from "./PlantParetoProblemSection";

interface DailyBreakdownReportViewProps {
  onNavigateToMasterUnit?: () => void;
}

export const DailyBreakdownReportView: React.FC<DailyBreakdownReportViewProps> = ({
  onNavigateToMasterUnit,
}) => {
  const { showSuccess, showError, confirm } = useNotification();

  // Filter States
  const [selectedSite, setSelectedSite] = useState<"MuaraPahu" | "Senyiur">("MuaraPahu");
  const [onlineCount, setOnlineCount] = useState<number>(70);

  // Fetch telemetry online count when site changes
  useEffect(() => {
    plantService
      .getPmRadar(selectedSite)
      .then((res) => {
        if (res?.telemetryMeta?.onlineCount !== undefined) {
          setOnlineCount(res.telemetryMeta.onlineCount);
        }
      })
      .catch(() => {});
  }, [selectedSite]);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Data States
  const [breakdownList, setBreakdownList] = useState<DailyBreakdownItem[]>([]);
  const [summary, setSummary] = useState<DailyBreakdownSummary | null>(null);
  const [masterUnits, setMasterUnits] = useState<MasterUnit[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Tab & Pagination States
  const [activeTab, setActiveTab] = useState<"dashboard" | "table">("dashboard");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(25);

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [itemToEdit, setItemToEdit] = useState<DailyBreakdownItem | null>(null);

  // Load Breakdown Data
  const loadData = useCallback(
    async (isBackground = false) => {
      try {
        if (!isBackground) setIsLoading(true);
        else setIsRefreshing(true);

        const res = await plantService.getDailyBreakdownList({
          site: selectedSite,
          date: selectedDate || undefined,
          status: statusFilter,
          category: categoryFilter,
          search: searchQuery.trim() || undefined,
        });

        if (res.success) {
          setBreakdownList(res.data || []);
          setSummary(res.summary || null);
        }
      } catch (err: any) {
        console.error("Gagal memuat Daily Breakdown Report:", err);
        showError(err.message || "Gagal memuat data Daily Breakdown Report");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [selectedSite, selectedDate, statusFilter, categoryFilter, searchQuery, showError]
  );

  // Load Master Units for the picker in modal
  const loadMasterUnits = useCallback(async () => {
    try {
      const res = await plantService.getMasterUnits({ withTrailers: true });
      if (res.success) {
        setMasterUnits(res.data || []);
      }
    } catch (err) {
      console.warn("Gagal memuat master unit:", err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    loadMasterUnits();
  }, [loadMasterUnits]);

  // Reset to page 1 when filters or page size change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSite, selectedDate, statusFilter, categoryFilter, searchQuery, rowsPerPage]);

  // Pagination derived values
  const effectiveRowsPerPage = rowsPerPage <= 0 ? Math.max(1, breakdownList.length) : rowsPerPage;
  const totalPages = Math.max(1, Math.ceil(breakdownList.length / effectiveRowsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * effectiveRowsPerPage;
  const endIndex = Math.min(startIndex + effectiveRowsPerPage, breakdownList.length);
  const paginatedList = useMemo(
    () => breakdownList.slice(startIndex, endIndex),
    [breakdownList, startIndex, endIndex]
  );

  // Dashboard Analytics computed from breakdownList
  const dashboardAnalytics = useMemo(() => {
    const unitSet = new Set<string>();
    const dailyMap = new Map<
      string,
      { date: string; label: string; incidents: number; durationHours: number; openCount: number; closeCount: number }
    >();
    const categoryColors: Record<string, { label: string; color: string; bg: string }> = {
      SCM: { label: "Scheduled Corrective", color: "#2563eb", bg: "bg-blue-500" },
      USM: { label: "Unscheduled Corrective", color: "#e11d48", bg: "bg-rose-500" },
      TSM: { label: "Tyre Scheduled", color: "#9333ea", bg: "bg-purple-500" },
      TUM: { label: "Tyre Unscheduled", color: "#d97706", bg: "bg-amber-500" },
      ICM: { label: "Inspection Corrective", color: "#059669", bg: "bg-emerald-500" },
    };
    const catMap = new Map<string, { category: string; label: string; count: number; durationHours: number; color: string }>();
    const unitMap = new Map<
      string,
      { unitCode: string; unitType: string; count: number; durationHours: number; openCount: number }
    >();
    const compMap = new Map<string, { component: string; count: number; durationHours: number }>();

    let totalHours = 0;

    for (const item of breakdownList) {
      const dur = Number(item.durationHours) || 0;
      totalHours += dur;
      if (item.unitCode) unitSet.add(item.unitCode);

      // Daily trend
      if (item.date) {
        if (!dailyMap.has(item.date)) {
          const parts = item.date.split("-");
          const shortLabel = parts.length === 3 ? `${parts[2]}/${parts[1]}` : item.date;
          dailyMap.set(item.date, {
            date: item.date,
            label: shortLabel,
            incidents: 0,
            durationHours: 0,
            openCount: 0,
            closeCount: 0,
          });
        }
        const dEntry = dailyMap.get(item.date)!;
        dEntry.incidents += 1;
        dEntry.durationHours = Math.round((dEntry.durationHours + dur) * 100) / 100;
        if (item.status === "Close") dEntry.closeCount += 1;
        else dEntry.openCount += 1;
      }

      // Category breakdown
      const catKey = (item.category || "SCM").toUpperCase();
      if (!catMap.has(catKey)) {
        const meta = categoryColors[catKey] || { label: catKey, color: "#64748b" };
        catMap.set(catKey, {
          category: catKey,
          label: meta.label,
          count: 0,
          durationHours: 0,
          color: meta.color,
        });
      }
      const cEntry = catMap.get(catKey)!;
      cEntry.count += 1;
      cEntry.durationHours = Math.round((cEntry.durationHours + dur) * 100) / 100;

      // Unit Pareto
      const uKey = item.unitCode || "Unknown";
      if (!unitMap.has(uKey)) {
        unitMap.set(uKey, {
          unitCode: uKey,
          unitType: item.unitType || item.unit?.model || "-",
          count: 0,
          durationHours: 0,
          openCount: 0,
        });
      }
      const uEntry = unitMap.get(uKey)!;
      uEntry.count += 1;
      uEntry.durationHours = Math.round((uEntry.durationHours + dur) * 100) / 100;
      if (item.status !== "Close") uEntry.openCount += 1;

      // Component Pareto
      const compKey = (item.component || "Lainnya").trim() || "Lainnya";
      if (!compMap.has(compKey)) {
        compMap.set(compKey, { component: compKey, count: 0, durationHours: 0 });
      }
      const cmpEntry = compMap.get(compKey)!;
      cmpEntry.count += 1;
      cmpEntry.durationHours = Math.round((cmpEntry.durationHours + dur) * 100) / 100;
    }

    const dailyTrend = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    const categoryBreakdown = Array.from(catMap.values()).sort((a, b) => b.count - a.count);
    const topUnits = Array.from(unitMap.values())
      .sort((a, b) => b.durationHours - a.durationHours || b.count - a.count)
      .slice(0, 10);
    const topComponents = Array.from(compMap.values())
      .sort((a, b) => b.count - a.count || b.durationHours - a.durationHours)
      .slice(0, 8);

    const avgDurationHours =
      breakdownList.length > 0 ? Math.round((totalHours / breakdownList.length) * 100) / 100 : 0;
    const closeCount = summary?.close ?? breakdownList.filter((i) => i.status === "Close").length;
    const completionRate =
      breakdownList.length > 0 ? Math.round((closeCount / breakdownList.length) * 100) : 100;

    return {
      uniqueUnitCount: unitSet.size,
      avgDurationHours,
      completionRate,
      dailyTrend,
      categoryBreakdown,
      topUnits,
      topComponents,
    };
  }, [breakdownList, summary]);

  // Pareto Problem & Major Breakdown (Papan Catur - Hours & Frequency) computed from breakdownList
  const breakdownPareto: PlantBreakdownParetoData = useMemo(() => {
    const REGISTERED_COMPONENTS = [
      "Engine",
      "Hydraulic",
      "Others",
      "Transmission",
      "Undercarriage",
      "Electrical",
      "Steering",
      "Brake",
      "Travel Drive",
    ];

    const normalizeBreakdownComp = (raw?: string | null): string => {
      if (!raw) return "Others";
      const s = raw.trim().toLowerCase();
      if (s.includes("engine")) return "Engine";
      if (s.includes("hydraul")) return "Hydraulic";
      if (s.includes("transmi") || s.includes("clutch")) return "Transmission";
      if (
        s.includes("undercarriage") ||
        s.includes("track") ||
        s.includes("suspension") ||
        s.includes("axle")
      )
        return "Undercarriage";
      if (s.includes("electr") || s.includes("generator")) return "Electrical";
      if (s.includes("steering")) return "Steering";
      if (s.includes("brake") || s.includes("pneumat")) return "Brake";
      if (s.includes("travel") || s.includes("final drive")) return "Travel Drive";
      return "Others";
    };

    const compMap = new Map<
      string,
      { component: string; durationHours: number; frequency: number; wos: string[] }
    >();

    for (const comp of REGISTERED_COMPONENTS) {
      compMap.set(comp, { component: comp, durationHours: 0, frequency: 0, wos: [] });
    }

    for (const item of breakdownList) {
      const comp = normalizeBreakdownComp(item.component);
      const entry = compMap.get(comp)!;
      const dur = Number(item.durationHours || 0);
      entry.durationHours += dur;
      entry.frequency += 1;
      if (item.woNumber) entry.wos.push(item.woNumber);
    }

    const totalParetoHours =
      Math.round(
        Array.from(compMap.values()).reduce((sum, c) => sum + c.durationHours, 0) * 10
      ) / 10;
    const totalParetoFrequency = Array.from(compMap.values()).reduce(
      (sum, c) => sum + c.frequency,
      0
    );

    const byHours = Array.from(compMap.values())
      .map((c) => ({
        component: c.component,
        durationHours: Math.round(c.durationHours * 10) / 10,
        frequency: c.frequency,
        percentageHours:
          totalParetoHours > 0
            ? Math.round((c.durationHours / totalParetoHours) * 1000) / 10
            : 0,
        percentageFreq:
          totalParetoFrequency > 0
            ? Math.round((c.frequency / totalParetoFrequency) * 1000) / 10
            : 0,
        wos: c.wos.slice(0, 10),
      }))
      .sort((a, b) => b.durationHours - a.durationHours || b.frequency - a.frequency)
      .map((c, idx) => ({
        ...c,
        rank: idx + 1,
        isHighestDowntime: idx === 0,
      }));

    const byFrequency = Array.from(compMap.values())
      .map((c) => ({
        component: c.component,
        durationHours: Math.round(c.durationHours * 10) / 10,
        frequency: c.frequency,
        percentageHours:
          totalParetoHours > 0
            ? Math.round((c.durationHours / totalParetoHours) * 1000) / 10
            : 0,
        percentageFreq:
          totalParetoFrequency > 0
            ? Math.round((c.frequency / totalParetoFrequency) * 1000) / 10
            : 0,
        wos: c.wos.slice(0, 10),
      }))
      .sort((a, b) => b.frequency - a.frequency || b.durationHours - a.durationHours)
      .map((c, idx) => ({
        ...c,
        rank: idx + 1,
        isMostFrequent: idx === 0,
      }));

    return {
      totalHours: totalParetoHours,
      totalFrequency: totalParetoFrequency,
      byHours,
      byFrequency,
      records: breakdownList.map((r) => ({
        id: r.id,
        unitCode: r.unitCode,
        woNumber: r.woNumber,
        component: r.component,
        durationHours: r.durationHours,
        date: r.date,
        status: r.status,
        breakdownDescription: r.breakdownDescription,
        jobSite: r.jobSite,
      })),
    };
  }, [breakdownList]);

  const hasActiveFilters =
    Boolean(selectedDate) ||
    statusFilter !== "All" ||
    categoryFilter !== "All" ||
    searchQuery.trim() !== "";

  const handleResetAllFilters = () => {
    setSelectedDate("");
    setStatusFilter("All");
    setCategoryFilter("All");
    setSearchQuery("");
  };

  // Handle Quick Date Filters
  const handleSetQuickDate = (mode: "today" | "all") => {
    if (mode === "today") {
      const todayIso = new Date().toISOString().split("T")[0];
      setSelectedDate(todayIso);
    } else {
      setSelectedDate("");
    }
  };

  // Toggle Status directly from table (Open <-> Close)
  const handleToggleStatus = async (item: DailyBreakdownItem) => {
    const nextStatus = item.status === "Close" ? "Open" : "Close";
    try {
      await plantService.updateDailyBreakdown(item.id, { status: nextStatus });
      showSuccess(`Status breakdown unit ${item.unitCode} diubah menjadi ${nextStatus}.`);
      loadData(true);
    } catch (err: any) {
      showError(err.message || "Gagal memperbarui status breakdown");
    }
  };

  // Delete Breakdown
  const handleDeleteItem = (item: DailyBreakdownItem) => {
    confirm({
      title: "Hapus Data Breakdown?",
      message: `Apakah Anda yakin ingin menghapus data breakdown unit ${item.unitCode} (${item.breakdownDescription}) pada tanggal ${formatIndoDate(item.date)}?`,
      confirmText: "Hapus",
      cancelText: "Batal",
      type: "danger",
      onConfirm: async () => {
        try {
          await plantService.deleteDailyBreakdown(item.id);
          showSuccess(`Data breakdown unit ${item.unitCode} berhasil dihapus.`);
          loadData(true);
        } catch (err: any) {
          showError(err.message || "Gagal menghapus data breakdown");
        }
      },
    });
  };

  // Export to Excel matching the exact columns of the spreadsheet image
  const handleExportExcel = () => {
    if (breakdownList.length === 0) {
      showError("Tidak ada data breakdown untuk diexport.");
      return;
    }

    const rows = breakdownList.map((item, idx) => ({
      No: idx + 1,
      Tanggal: formatIndoDate(item.date),
      "Vechicle Number": item.unitCode,
      Type: item.unitType || item.unit?.model || "-",
      "No WO": item.woNumber || "-",
      HM: item.hm != null ? item.hm : "-",
      KM: item.km != null ? item.km : "-",
      "Category Breakdown": item.category,
      "Start Breakdown": item.startTime || "-",
      "Finish Breakdown": item.finishTime || "-",
      Durasi: item.durationHours != null ? item.durationHours.toFixed(2).replace(".", ",") : "0,00",
      "Breakdown Description": item.breakdownDescription,
      "Detail Activity": item.detailActivity || "-",
      Component: item.component || "-",
      Mechanic: item.mechanic || "-",
      Supervisor: item.supervisor || "-",
      Location: item.location || "-",
      Status: item.status,
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Daily Breakdown");

    const dateTag = selectedDate ? selectedDate : "Semua_Tanggal";
    const fileName = `Daily_Breakdown_Report_${selectedSite}_${dateTag}.xlsx`;
    XLSX.writeFile(workbook, fileName);
    showSuccess(`File Excel ${fileName} berhasil didownload.`);
  };

  const getCategoryBadge = (cat: string) => {
    const found = BREAKDOWN_CATEGORIES.find((c) => c.value === cat.toUpperCase());
    return found ? found.badge : "bg-slate-100 text-slate-800 border-slate-200";
  };

  return (
    <div className="p-3 sm:p-5 lg:p-6 w-full max-w-[1920px] mx-auto space-y-6 animate-in fade-in duration-300 pb-24">
      {/* 0. Hero Section Header matching Periodic Service / Maintenance */}
      <div className="relative rounded-3xl overflow-hidden border border-slate-800 shadow-xl">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/bg-plantmaintenance.jpeg')" }}
        />
        <div className="absolute inset-0 bg-linear-to-r from-slate-950/95 via-slate-900/88 to-slate-900/70" />

        <div className="relative z-10 p-6 sm:p-8 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-[#e95623] text-white shadow-xs">
                <ShieldCheck size={13} />
                PLANT &amp; MAINTENANCE • DAILY BREAKDOWN
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                <Radio size={12} className="animate-pulse text-emerald-300" />
                Volvo Live: {onlineCount} Unit Online
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-200 border border-rose-400/30">
                <AlertTriangle size={12} className="text-rose-300" />
                Breakdown &amp; Downtime Monitoring
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Daily Breakdown Report
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Pencatatan dan pemantauan data harian breakdown unit armada, rincian aktivitas perbaikan, durasi downtime, jam kerja (HM/KM), serta status perbaikan operasional.
            </p>
          </div>

          {/* Action Strip: Site Switcher & Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Site Switcher */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="inline-flex p-1 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15">
                {(["MuaraPahu", "Senyiur"] as const).map((site) => (
                  <button
                    key={site}
                    type="button"
                    onClick={() => setSelectedSite(site)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      selectedSite === site
                        ? "bg-[#e95623] text-white shadow-md"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {site === "MuaraPahu" ? "Site Muara Pahu" : "Site Senyiur"}
                  </button>
                ))}
              </div>

              {/* Refresh button under site buttons as in image */}
              <button
                type="button"
                onClick={() => loadData(true)}
                disabled={isLoading || isRefreshing}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                title="Refresh Data Breakdown"
              >
                <RefreshCw size={11} className={isRefreshing ? "animate-spin text-[#e95623]" : ""} />
                <span>Refresh</span>
              </button>
            </div>

            {/* Export Excel Button */}
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={breakdownList.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold bg-white text-slate-900 hover:bg-slate-100 shadow-md transition-all cursor-pointer disabled:opacity-50"
              title="Download format Spreadsheet Excel"
            >
              <Download size={15} className="text-emerald-600" />
              <span>Export Excel</span>
            </button>

            {/* Input Breakdown Baru Button */}
            <button
              type="button"
              onClick={() => {
                setItemToEdit(null);
                setIsModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold bg-[#e95623] hover:bg-[#d84818] text-white shadow-md transition-all cursor-pointer"
            >
              <Plus size={15} />
              <span>Input Breakdown Baru</span>
            </button>

            {/* Target Metric Badge */}
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold bg-white/12 text-white border border-white/20 select-none">
              <Sparkles size={15} className="text-orange-300" />
              <span>Target: 4 Unit/Hari</span>
            </div>

            {/* Master Unit link if available */}
            {onNavigateToMasterUnit && (
              <button
                type="button"
                onClick={onNavigateToMasterUnit}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold bg-white/10 hover:bg-white/20 text-slate-200 border border-white/15 transition-all cursor-pointer"
              >
                <Database size={14} />
                <span>Master Unit</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 1. 2-Tab Navigation Switcher */}
      <div className="bg-white rounded-3xl p-2 sm:p-2.5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "dashboard"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <BarChart3 size={15} className={activeTab === "dashboard" ? "text-[#e95623]" : "text-slate-400"} />
            <span>Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("table")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "table"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Table2 size={15} className={activeTab === "table" ? "text-[#1e40af]" : "text-slate-400"} />
            <span>Data List Tabel</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === "table"
                  ? "bg-blue-100 text-blue-800"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {breakdownList.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-2 text-[11px] font-semibold text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={12} className="text-[#e95623]" />
            <span>
              Site Aktif:{" "}
              <strong className="text-slate-800">
                {selectedSite === "MuaraPahu" ? "Muara Pahu" : "Senyiur"}
              </strong>
            </span>
          </span>
          <span className="text-slate-300">•</span>
          <span>
            Unit Terdampak: <strong className="text-slate-800">{dashboardAnalytics.uniqueUnitCount} Unit</strong>
          </span>
          {hasActiveFilters && (
            <>
              <span className="text-slate-300">•</span>
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="text-[#e95623] hover:underline font-bold cursor-pointer"
              >
                Reset Semua Filter
              </button>
            </>
          )}
        </div>
      </div>

      {/* 2. Shared Filters & Search Strip */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-4">
        {/* Left Side: Filter inputs */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Tanggal Picker & Quick Buttons */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white focus:outline-hidden focus:ring-2 focus:ring-orange-400"
              />
            </div>
            <button
              type="button"
              onClick={() => handleSetQuickDate("today")}
              className={`h-9 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                selectedDate === new Date().toISOString().split("T")[0]
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Hari Ini
            </button>
            {selectedDate && (
              <button
                type="button"
                onClick={() => handleSetQuickDate("all")}
                className="h-9 px-2.5 rounded-xl text-xs font-bold text-[#e95623] hover:bg-orange-50 cursor-pointer"
              >
                Reset Tanggal
              </button>
            )}
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 pl-0 sm:pl-2 border-l-0 sm:border-l border-slate-200">
            <span className="text-xs font-bold text-slate-400">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-hidden cursor-pointer"
            >
              <option value="All">Semua Status</option>
              <option value="Open">Open</option>
              <option value="Close">Close</option>
            </select>
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-1.5 pl-0 sm:pl-2 border-l-0 sm:border-l border-slate-200">
            <span className="text-xs font-bold text-slate-400">Kategori:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-hidden cursor-pointer"
            >
              <option value="All">Semua Kategori</option>
              {BREAKDOWN_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.value}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right Side: Search Box */}
        <div className="w-full sm:w-72 relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari Unit, WO, Komponen, Mekanik..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-orange-400"
          />
        </div>
      </div>

      {/* ========================================================
          TAB 1: DASHBOARD ANALITIK BREAKDOWN
         ======================================================== */}
      {activeTab === "dashboard" ? (
        <div className="space-y-6">
          {/* KPI Summary Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Total Breakdown */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
                  <AlertTriangle size={20} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                  Total Insiden
                </span>
              </div>
              <div className="mt-3">
                <span className="text-2xl sm:text-3xl font-black text-slate-900">
                  {summary?.total ?? 0}
                </span>
                <span className="text-xs text-slate-400 font-bold ml-1.5">Insiden</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 font-medium">
                Melibatkan <strong className="text-slate-700">{dashboardAnalytics.uniqueUnitCount} unit</strong> armada
              </p>
            </div>

            {/* Card 2: Open Breakdown */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shadow-xs">
                  <AlertCircle size={20} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                  Perlu Perhatian
                </span>
              </div>
              <div className="mt-3">
                <span className="text-2xl sm:text-3xl font-black text-rose-600">
                  {summary?.open ?? 0}
                </span>
                <span className="text-xs text-rose-400 font-bold ml-1.5">Unit Open</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-medium">
                Sedang dalam perbaikan / belum selesai
              </p>
            </div>

            {/* Card 3: Close Breakdown */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shadow-xs">
                  <CheckCircle size={20} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                  {dashboardAnalytics.completionRate}% Selesai
                </span>
              </div>
              <div className="mt-3">
                <span className="text-2xl sm:text-3xl font-black text-emerald-600">
                  {summary?.close ?? 0}
                </span>
                <span className="text-xs text-emerald-500 font-bold ml-1.5">Unit Close</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-medium">
                Telah kembali beroperasi normal
              </p>
            </div>

            {/* Card 4: Total Downtime Duration */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-2xl bg-orange-50 text-[#e95623] border border-orange-200 flex items-center justify-center shadow-xs">
                  <Clock size={20} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-100 text-[#e95623]">
                  Rata-rata {dashboardAnalytics.avgDurationHours} Jam
                </span>
              </div>
              <div className="mt-3">
                <span className="text-2xl sm:text-3xl font-black text-slate-900">
                  {(summary?.totalDurationHours ?? 0).toLocaleString("id-ID")}
                </span>
                <span className="text-xs text-slate-400 font-bold ml-1.5">Jam</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-medium">
                Akumulasi waktu henti breakdown unit
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-16 flex flex-col items-center justify-center gap-3">
              <div className="w-8 h-8 border-3 border-[#e95623]/20 border-t-[#e95623] rounded-full animate-spin" />
              <span className="font-bold text-xs text-slate-500">Menyiapkan Dashboard Daily Breakdown...</span>
            </div>
          ) : breakdownList.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-14 text-center space-y-2">
              <AlertTriangle size={28} className="text-[#e95623] mx-auto" />
              <h3 className="font-black text-slate-800 text-sm">Belum Ada Data untuk Ditampilkan di Dashboard</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Tidak ditemukan catatan breakdown pada filter saat ini. Silakan ubah filter atau catat data breakdown baru.
              </p>
            </div>
          ) : (
            <>
              {/* Chart Row 1: Tren Harian & Distribusi Kategori */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                {/* Tren Breakdown & Downtime Harian */}
                <div className="xl:col-span-2 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Activity size={16} className="text-[#e95623]" />
                        <h3 className="text-sm sm:text-base font-black text-slate-900">
                          Tren Breakdown &amp; Durasi Downtime Harian
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Perbandingan jumlah kejadian breakdown harian (batang) dan akumulasi jam downtime (garis).
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#1e40af] inline-block" />
                        Insiden
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-[#e95623] inline-block" />
                        Downtime (Jam)
                      </span>
                    </div>
                  </div>

                  <div className="w-full h-76">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <ComposedChart
                        data={dashboardAnalytics.dailyTrend}
                        margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          axisLine={{ stroke: "#e2e8f0" }}
                          tickLine={false}
                        />
                        <YAxis
                          yAxisId="left"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={false}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `${v}j`}
                        />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const row = payload[0].payload;
                              return (
                                <div className="bg-slate-900/95 text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-44">
                                  <div className="font-black text-orange-300 border-b border-slate-700 pb-1">
                                    Tanggal: {formatIndoDate(row.date)}
                                  </div>
                                  <div className="flex items-center justify-between gap-4">
                                    <span className="text-slate-300">Jumlah Insiden:</span>
                                    <span className="font-bold text-blue-300">{row.incidents} Unit</span>
                                  </div>
                                  <div className="flex items-center justify-between gap-4">
                                    <span className="text-slate-300">Total Downtime:</span>
                                    <span className="font-mono font-bold text-amber-300">{row.durationHours} Jam</span>
                                  </div>
                                  <div className="flex items-center justify-between gap-4 text-[10px] text-slate-400 pt-1 border-t border-slate-800">
                                    <span>Close: {row.closeCount}</span>
                                    <span>Open: {row.openCount}</span>
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Bar
                          yAxisId="left"
                          dataKey="incidents"
                          fill="#1e40af"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={32}
                          name="Insiden"
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="durationHours"
                          stroke="#e95623"
                          strokeWidth={2.5}
                          dot={{ r: 3.5, fill: "#e95623", stroke: "#fff", strokeWidth: 1.5 }}
                          activeDot={{ r: 5 }}
                          name="Durasi (Jam)"
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Distribusi Kategori Breakdown */}
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Layers size={16} className="text-blue-600" />
                      <h3 className="text-sm sm:text-base font-black text-slate-900">
                        Komposisi Kategori Breakdown
                      </h3>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Proporsi SCM, USM, TSM, TUM, dan ICM berdasarkan jumlah insiden.
                    </p>
                  </div>

                  <div className="w-full h-48">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <PieChart>
                        <Pie
                          data={dashboardAnalytics.categoryBreakdown}
                          dataKey="count"
                          nameKey="category"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={76}
                          paddingAngle={3}
                        >
                          {dashboardAnalytics.categoryBreakdown.map((entry) => (
                            <Cell key={entry.category} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: any, name: any, props: any) => [
                            `${value} Insiden (${props?.payload?.durationHours ?? 0} Jam)`,
                            name,
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-2">
                    {dashboardAnalytics.categoryBreakdown.map((cat) => {
                      const pct =
                        breakdownList.length > 0
                          ? Math.round((cat.count / breakdownList.length) * 100)
                          : 0;
                      return (
                        <button
                          key={cat.category}
                          type="button"
                          onClick={() => {
                            setCategoryFilter(cat.category);
                            setActiveTab("table");
                          }}
                          className="w-full flex items-center justify-between p-2 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors text-xs cursor-pointer"
                          title={`Klik untuk melihat data ${cat.category} di tabel`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="font-extrabold text-slate-800">{cat.category}</span>
                            <span className="text-[10px] text-slate-500 truncate">{cat.label}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 font-mono">
                            <span className="font-bold text-slate-900">{cat.count} ({pct}%)</span>
                            <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded">
                              {cat.durationHours}j
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Section: Pareto Problem & Major Breakdown by Hours / Frequency (Papan Catur) */}
              <PlantParetoProblemSection
                pareto={breakdownPareto}
                site={selectedSite}
              />

              {/* Chart Row 2: Top 10 Unit Downtime & Pareto Komponen */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Top 10 Unit Breakdown Tertinggi */}
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Truck size={16} className="text-[#e95623]" />
                        <h3 className="text-sm sm:text-base font-black text-slate-900">
                          Top 10 Unit dengan Downtime Tertinggi
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Klik baris unit untuk langsung melihat rincian perbaikannya di Tab Data List Tabel.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {dashboardAnalytics.topUnits.map((u, idx) => {
                      const maxDur = dashboardAnalytics.topUnits[0]?.durationHours || 1;
                      const pct = Math.min(100, Math.round((u.durationHours / maxDur) * 100));
                      return (
                        <button
                          key={u.unitCode}
                          type="button"
                          onClick={() => {
                            setSearchQuery(u.unitCode);
                            setActiveTab("table");
                          }}
                          className="w-full text-left p-2.5 rounded-2xl border border-slate-100 hover:border-orange-300 hover:bg-orange-50/30 transition-all cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                                  idx === 0
                                    ? "bg-rose-600 text-white"
                                    : idx === 1
                                    ? "bg-orange-500 text-white"
                                    : idx === 2
                                    ? "bg-amber-400 text-amber-950"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <span className="font-black text-slate-900 group-hover:text-[#e95623] transition-colors">
                                {u.unitCode}
                              </span>
                              <span className="text-[11px] font-semibold text-slate-500 truncate">
                                {u.unitType}
                              </span>
                              {u.openCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                                  {u.openCount} Open
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                                {u.count}x BD
                              </span>
                              <span className="font-mono font-black text-[#e95623]">
                                {u.durationHours.toLocaleString("id-ID")} Jam
                              </span>
                            </div>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
                            <div
                              className="bg-linear-to-r from-[#e95623] to-amber-500 h-full rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Top Komponen Bermasalah */}
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Wrench size={16} className="text-[#1e40af]" />
                      <h3 className="text-sm sm:text-base font-black text-slate-900">
                        Pareto Komponen Breakdown Terbanyak
                      </h3>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Distribusi komponen yang paling sering mengalami kerusakan beserta total durasi downtime.
                    </p>
                  </div>

                  <div className="w-full h-64">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <BarChart
                        data={dashboardAnalytics.topComponents}
                        layout="vertical"
                        margin={{ top: 0, right: 20, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                        <XAxis
                          type="number"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          dataKey="component"
                          type="category"
                          width={100}
                          tick={{ fontSize: 11, fill: "#334155", fontWeight: 700 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          formatter={(value: any, _name: any, props: any) => [
                            `${value} Insiden (${props?.payload?.durationHours ?? 0} Jam)`,
                            "Frekuensi",
                          ]}
                        />
                        <Bar
                          dataKey="count"
                          fill="#1e40af"
                          radius={[0, 6, 6, 0]}
                          maxBarSize={22}
                          cursor="pointer"
                          onClick={(data: any) => {
                            if (data?.component) {
                              setSearchQuery(data.component);
                              setActiveTab("table");
                            }
                          }}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {dashboardAnalytics.topComponents.slice(0, 4).map((c) => (
                      <button
                        key={c.component}
                        type="button"
                        onClick={() => {
                          setSearchQuery(c.component);
                          setActiveTab("table");
                        }}
                        className="p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-100 hover:border-blue-200 text-left transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-extrabold text-slate-800 truncate">{c.component}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
                          <span>{c.count} Insiden</span>
                          <span className="font-mono font-bold text-[#e95623]">{c.durationHours}j</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Quick CTA to Table Tab */}
              <div className="bg-linear-to-r from-slate-900 to-slate-800 rounded-3xl p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
                    <Table2 size={18} className="text-orange-300" />
                  </div>
                  <div>
                    <div className="text-sm font-black">Lihat Data List Tabel Lengkap</div>
                    <div className="text-xs text-slate-300">
                      Tersedia <strong>{breakdownList.length}</strong> data catatan breakdown lengkap dengan pagination &amp; kontrol status Open/Close.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("table")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#e95623] hover:bg-[#d84818] text-white text-xs font-extrabold shadow-md transition-all cursor-pointer self-start sm:self-auto shrink-0"
                >
                  <span>Buka Data List Tabel</span>
                  <ChevronRight size={15} />
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        /* ========================================================
           TAB 2: DATA LIST TABEL DENGAN PAGINATION
           ======================================================== */
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs text-left">
              <thead>
                <tr className="bg-[#1e40af] text-white font-extrabold uppercase text-[10px] tracking-wider border-b border-blue-900">
                  <th className="py-3 px-3 text-center w-12">No</th>
                  <th className="py-3 px-3 whitespace-nowrap">Tanggal</th>
                  <th className="py-3 px-3 whitespace-nowrap">Vehicle Number</th>
                  <th className="py-3 px-3 whitespace-nowrap">Type</th>
                  <th className="py-3 px-3 whitespace-nowrap">No WO</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">HM</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">KM</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Category Breakdown</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Start Breakdown</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Finish Breakdown</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Durasi (Jam)</th>
                  <th className="py-3 px-4 min-w-45">Breakdown Description</th>
                  <th className="py-3 px-4 min-w-45">Detail Activity</th>
                  <th className="py-3 px-3 whitespace-nowrap">Component</th>
                  <th className="py-3 px-3 whitespace-nowrap">Mechanic</th>
                  <th className="py-3 px-3 whitespace-nowrap">Supervisor</th>
                  <th className="py-3 px-3 whitespace-nowrap">Location</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Status</th>
                  <th className="py-3 px-3 text-center w-20">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {isLoading ? (
                  <tr>
                    <td colSpan={19} className="py-16 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-7 h-7 border-3 border-[#e95623]/20 border-t-[#e95623] rounded-full animate-spin" />
                        <span className="font-bold text-xs text-slate-500">Memuat data Daily Breakdown Report...</span>
                      </div>
                    </td>
                  </tr>
                ) : breakdownList.length === 0 ? (
                  <tr>
                    <td colSpan={19} className="py-16 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                        <div className="w-12 h-12 rounded-2xl bg-orange-50 text-[#e95623] flex items-center justify-center border border-orange-200">
                          <AlertTriangle size={24} />
                        </div>
                        <h3 className="font-black text-slate-800 text-sm mt-1">Tidak Ada Data Breakdown</h3>
                        <p className="text-xs text-slate-400">
                          Tidak ditemukan catatan breakdown pada kriteria filter saat ini.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setItemToEdit(null);
                            setIsModalOpen(true);
                          }}
                          className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#e95623] text-white font-bold text-xs cursor-pointer shadow-xs"
                        >
                          <Plus size={13} />
                          <span>Input Breakdown Baru</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedList.map((item, index) => {
                    const categoryBadge = getCategoryBadge(item.category);
                    const isClose = item.status === "Close";

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/80 transition-colors group text-xs"
                      >
                        {/* No */}
                        <td className="py-3 px-3 text-center font-bold text-slate-400">
                          {startIndex + index + 1}
                        </td>

                        {/* Tanggal */}
                        <td className="py-3 px-3 whitespace-nowrap font-bold text-slate-900">
                          {formatIndoDate(item.date)}
                        </td>

                        {/* Vehicle Number */}
                        <td className="py-3 px-3 whitespace-nowrap font-black text-slate-900">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                            {item.unitCode}
                          </span>
                        </td>

                        {/* Type */}
                        <td className="py-3 px-3 whitespace-nowrap font-semibold text-slate-600">
                          {item.unitType || item.unit?.model || "-"}
                        </td>

                        {/* No WO */}
                        <td className="py-3 px-3 whitespace-nowrap font-mono text-slate-600">
                          {item.woNumber || "-"}
                        </td>

                        {/* HM */}
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                          {item.hm != null ? item.hm.toLocaleString("id-ID") : "-"}
                        </td>

                        {/* KM */}
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                          {item.km != null ? item.km.toLocaleString("id-ID") : "-"}
                        </td>

                        {/* Category Breakdown */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-md font-black text-[10px] border ${categoryBadge}`}
                          >
                            {item.category}
                          </span>
                        </td>

                        {/* Start Breakdown */}
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-700">
                          {item.startTime || "-"}
                        </td>

                        {/* Finish Breakdown */}
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-700">
                          {item.finishTime || "-"}
                        </td>

                        {/* Durasi Jam */}
                        <td className="py-3 px-3 text-right font-mono font-black text-orange-600">
                          {item.durationHours != null ? item.durationHours.toFixed(2).replace(".", ",") : "0,00"}
                        </td>

                        {/* Breakdown Description */}
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {item.breakdownDescription}
                        </td>

                        {/* Detail Activity */}
                        <td className="py-3 px-4 text-slate-600">
                          {item.detailActivity || "-"}
                        </td>

                        {/* Component */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200/60">
                            {item.component || "-"}
                          </span>
                        </td>

                        {/* Mechanic */}
                        <td className="py-3 px-3 whitespace-nowrap font-medium text-slate-700">
                          {item.mechanic || "-"}
                        </td>

                        {/* Supervisor */}
                        <td className="py-3 px-3 whitespace-nowrap font-medium text-slate-700">
                          {item.supervisor || "-"}
                        </td>

                        {/* Location */}
                        <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                          {item.location || "-"}
                        </td>

                        {/* Status */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(item)}
                            title="Klik untuk mengubah status (Open / Close)"
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black border transition-all cursor-pointer shadow-2xs ${
                              isClose
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                            }`}
                          >
                            {isClose ? <Check size={11} /> : <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />}
                            <span>{item.status}</span>
                          </button>
                        </td>

                        {/* Aksi */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => {
                                setItemToEdit(item);
                                setIsModalOpen(true);
                              }}
                              title="Edit data breakdown"
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200/80 transition-colors cursor-pointer"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              title="Hapus breakdown"
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination & Footer Controls */}
          <div className="px-4 py-3.5 bg-slate-50/70 border-t border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-slate-600">
              <div className="flex items-center gap-1.5">
                <span>Tampilkan:</span>
                <select
                  value={rowsPerPage}
                  onChange={(e) => setRowsPerPage(Number(e.target.value))}
                  className="px-2 py-1 rounded-lg border border-slate-300 text-xs font-bold bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-orange-400 cursor-pointer"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={-1}>Semua ({breakdownList.length})</option>
                </select>
                <span>per halaman</span>
              </div>
              <span className="text-slate-300 hidden sm:inline">|</span>
              <div>
                {breakdownList.length > 0 ? (
                  <>
                    Menampilkan{" "}
                    <strong className="text-slate-900">{startIndex + 1}</strong> -{" "}
                    <strong className="text-slate-900">{endIndex}</strong> dari{" "}
                    <strong className="text-slate-900">{breakdownList.length}</strong> data breakdown (Site{" "}
                    <strong>{selectedSite === "MuaraPahu" ? "Muara Pahu" : "Senyiur"}</strong>)
                  </>
                ) : (
                  <span>0 data ditemukan</span>
                )}
              </div>
            </div>

            {breakdownList.length > 0 && (
              <div className="flex items-center gap-1 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={safeCurrentPage === 1}
                  title="Halaman Pertama"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition-colors enabled:cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safeCurrentPage === 1}
                  title="Halaman Sebelumnya"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition-colors enabled:cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <div className="flex items-center gap-1 px-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(
                      (page) =>
                        page === 1 ||
                        page === totalPages ||
                        Math.abs(page - safeCurrentPage) <= 1
                    )
                    .map((page, idx, arr) => {
                      const prev = arr[idx - 1];
                      const showEllipsis = prev && page - prev > 1;
                      return (
                        <React.Fragment key={page}>
                          {showEllipsis && (
                            <span className="px-1 text-slate-400 font-bold select-none">...</span>
                          )}
                          <button
                            type="button"
                            onClick={() => setCurrentPage(page)}
                            className={`min-w-7 h-7 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              safeCurrentPage === page
                                ? "bg-[#1e40af] text-white shadow-xs"
                                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            {page}
                          </button>
                        </React.Fragment>
                      );
                    })}
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safeCurrentPage === totalPages}
                  title="Halaman Berikutnya"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition-colors enabled:cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={safeCurrentPage === totalPages}
                  title="Halaman Terakhir"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition-colors enabled:cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Modal Input / Edit Breakdown */}
      <DailyBreakdownModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setItemToEdit(null);
        }}
        onSuccess={() => loadData(true)}
        itemToEdit={itemToEdit}
        defaultSite={selectedSite}
        masterUnits={masterUnits}
      />
    </div>
  );
};

function formatIndoDate(isoDate: string): string {
  if (!isoDate) return "-";
  const parts = isoDate.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoDate;
}

export default DailyBreakdownReportView;
