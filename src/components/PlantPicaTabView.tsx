"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Search,
  Calendar,
  Edit2,
  Trash2,
  ClipboardList,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import {
  PlantPicaItem,
  PlantPicaSummary,
  plantService,
} from "../services/plantService";
import { useNotification } from "../context/NotificationContext";
import {
  PlantPicaModal,
  PICA_COMPONENT_GROUPS,
  PICA_STATUS_OPTIONS,
  getPicaStatusBadgeMeta,
} from "./PlantPicaModal";

interface PlantPicaTabViewProps {
  selectedSite: "MuaraPahu" | "Senyiur";
  onSummaryCountChange?: (total: number) => void;
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return "-";
  const parts = iso.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return iso;
}

export const PlantPicaTabView: React.FC<PlantPicaTabViewProps> = ({
  selectedSite,
  onSummaryCountChange,
}) => {
  const { showSuccess, showError, confirm } = useNotification();

  const [picaList, setPicaList] = useState<PlantPicaItem[]>([]);
  const [summary, setSummary] = useState<PlantPicaSummary>({
    total: 0,
    open: 0,
    inProgress: 0,
    closed: 0,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Filters
  const [filterDate, setFilterDate] = useState<string>("");
  const [filterGroup, setFilterGroup] = useState<string>("All");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(25);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [itemToEdit, setItemToEdit] = useState<PlantPicaItem | null>(null);
  const [defaultModalGroup, setDefaultModalGroup] = useState<string>("Engine");

  const loadPica = useCallback(
    async (isBackground = false) => {
      try {
        if (!isBackground) setIsLoading(true);
        else setIsRefreshing(true);

        const res = await plantService.getPicaList({
          site: selectedSite,
          date: filterDate || undefined,
          componentGroup: filterGroup,
          status: filterStatus,
          search: searchQuery.trim() || undefined,
        });

        if (res.success) {
          const rows = res.data || [];
          const sum = res.summary || { total: rows.length, open: 0, inProgress: 0, closed: 0 };
          setPicaList(rows);
          setSummary(sum);
          if (onSummaryCountChange) onSummaryCountChange(sum.total);
        }
      } catch (err: any) {
        showError(err.message || "Gagal memuat data PICA.");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [selectedSite, filterDate, filterGroup, filterStatus, searchQuery, showError, onSummaryCountChange]
  );

  useEffect(() => {
    loadPica();
  }, [loadPica]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSite, filterDate, filterGroup, filterStatus, searchQuery, rowsPerPage]);

  // Pagination derived data
  const effectiveRowsPerPage = rowsPerPage <= 0 ? Math.max(1, picaList.length) : rowsPerPage;
  const totalPages = Math.max(1, Math.ceil(picaList.length / effectiveRowsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * effectiveRowsPerPage;
  const endIndex = Math.min(startIndex + effectiveRowsPerPage, picaList.length);
  const paginatedList = useMemo(
    () => picaList.slice(startIndex, endIndex),
    [picaList, startIndex, endIndex]
  );

  // Group paginated items by componentGroup (preserving order like Engine, Electrical, Hydraulic...)
  const groupedSections = useMemo(() => {
    const map = new Map<string, PlantPicaItem[]>();
    for (const item of paginatedList) {
      const grp = item.componentGroup || "Others";
      if (!map.has(grp)) map.set(grp, []);
      map.get(grp)!.push(item);
    }
    return Array.from(map.entries());
  }, [paginatedList]);

  const handleQuickStatusChange = async (item: PlantPicaItem, nextStatus: string) => {
    try {
      await plantService.updatePicaAction(item.id, { status: nextStatus });
      showSuccess(`Status PICA ${item.component} diubah menjadi ${nextStatus}.`);
      loadPica(true);
    } catch (err: any) {
      showError(err.message || "Gagal memperbarui status PICA.");
    }
  };

  const handleDeletePica = (item: PlantPicaItem) => {
    confirm({
      title: "Hapus Data PICA?",
      message: `Apakah Anda yakin ingin menghapus action item PICA untuk komponen ${item.component} ("${item.problem}")?`,
      confirmText: "Hapus",
      cancelText: "Batal",
      type: "danger",
      onConfirm: async () => {
        try {
          await plantService.deletePicaAction(item.id);
          showSuccess(`Data PICA ${item.component} berhasil dihapus.`);
          loadPica(true);
        } catch (err: any) {
          showError(err.message || "Gagal menghapus data PICA.");
        }
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* 1. 4 PICA KPI Summary Cards matching screenshot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total PICA */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-300/80 shadow-xs flex flex-col justify-between">
          <div className="text-xs font-extrabold text-slate-600">Total PICA</div>
          <div className="flex items-baseline gap-2.5 mt-2">
            <span className="text-3xl font-black text-slate-900 tabular-nums">
              {summary.total}
            </span>
            <span className="text-xs font-semibold text-slate-500">Action Items</span>
          </div>
        </div>

        {/* Card 2: Open */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-amber-300 shadow-xs flex flex-col justify-between">
          <div className="text-xs font-extrabold text-amber-600">Open</div>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-3xl font-black text-amber-600 tabular-nums">
              {summary.open}
            </span>
            <div>
              <div className="text-xs font-extrabold text-amber-600 leading-tight">Open</div>
              <div className="text-[11px] font-medium text-slate-500">Open Actions</div>
            </div>
          </div>
        </div>

        {/* Card 3: In Progress */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-sky-300 shadow-xs flex flex-col justify-between">
          <div className="text-xs font-extrabold text-sky-700">In Progress</div>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-3xl font-black text-sky-700 tabular-nums">
              {summary.inProgress}
            </span>
            <div>
              <div className="text-xs font-extrabold text-sky-700 leading-tight">In Progress</div>
              <div className="text-[11px] font-medium text-slate-500">Actions in Progress</div>
            </div>
          </div>
        </div>

        {/* Card 4: Closed */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-emerald-300 shadow-xs flex flex-col justify-between">
          <div className="text-xs font-extrabold text-emerald-700">Closed</div>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-3xl font-black text-emerald-700 tabular-nums">
              {summary.closed}
            </span>
            <div>
              <div className="text-xs font-extrabold text-emerald-700 leading-tight">Closed</div>
              <div className="text-[11px] font-medium text-slate-500">Closed Actions</div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. PICA Header Bar, Filters & Grouped List Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Card Header matching screenshot ("PICA Input: Core Component Actions" + Date & Action Button) */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <ClipboardList size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
                PICA: Core Component Actions
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Daftar Problem Identification, Root Cause Analysis (5 Whys), Immediate &amp; Corrective Actions per Komponen
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Date filter matching screenshot Date badge */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 h-9 text-xs">
              <Calendar size={13} className="text-slate-400 shrink-0" />
              <span className="text-[11px] font-bold text-slate-500">Date:</span>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="text-xs font-bold text-slate-800 bg-transparent focus:outline-hidden cursor-pointer"
              />
              {filterDate && (
                <button
                  type="button"
                  onClick={() => setFilterDate("")}
                  className="text-[10px] font-bold text-[#e95623] hover:underline ml-1 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => loadPica(true)}
              disabled={isRefreshing}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Refresh Data PICA"
            >
              <RefreshCw size={13} className={isRefreshing ? "animate-spin text-[#e95623]" : ""} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setItemToEdit(null);
                setDefaultModalGroup(filterGroup !== "All" ? filterGroup : "Engine");
                setIsModalOpen(true);
              }}
              className="h-9 px-4 rounded-xl bg-[#312e81] hover:bg-[#1e1b4b] text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Plus size={14} />
              <span>Input PICA Baru</span>
            </button>
          </div>
        </div>

        {/* Sub-Filter Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-400">Komponen:</span>
              <select
                value={filterGroup}
                onChange={(e) => setFilterGroup(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-hidden cursor-pointer"
              >
                <option value="All">Semua Komponen</option>
                {PICA_COMPONENT_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-400">Status:</span>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-hidden cursor-pointer"
              >
                <option value="All">Semua Status</option>
                {PICA_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="w-full sm:w-72 relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari Problem, RCA, Action, PIC..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
            />
          </div>
        </div>

        {/* Grouped List Content matching screenshot */}
        <div className="p-4 sm:p-5 space-y-6">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
              <div className="w-7 h-7 border-3 border-indigo-200 border-t-indigo-700 rounded-full animate-spin" />
              <span className="text-xs font-bold text-slate-500">Memuat data PICA...</span>
            </div>
          ) : groupedSections.length === 0 ? (
            <div className="py-14 text-center space-y-2.5 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center mx-auto">
                <ClipboardList size={22} />
              </div>
              <h4 className="text-sm font-black text-slate-800">Belum Ada Data PICA</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Tambahkan catatan PICA untuk mendokumentasikan masalah komponen, analisa akar penyebab (5 Whys), immediate action, dan tindakan pencegahan jangka panjang.
              </p>
              <button
                type="button"
                onClick={() => {
                  setItemToEdit(null);
                  setDefaultModalGroup(filterGroup !== "All" ? filterGroup : "Engine");
                  setIsModalOpen(true);
                }}
                className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#312e81] hover:bg-[#1e1b4b] text-white text-xs font-extrabold shadow-xs cursor-pointer"
              >
                <Plus size={14} />
                <span>Input PICA Baru</span>
              </button>
            </div>
          ) : (
            groupedSections.map(([groupName, rows]) => (
              <div key={groupName} className="space-y-2">
                {/* Group Header (e.g. "Engine", "Electrical") + Quick Add for Group */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-black text-slate-900">{groupName}</h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 border border-slate-200">
                      {rows.length} Item
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setItemToEdit(null);
                      setDefaultModalGroup(groupName);
                      setIsModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-900 hover:underline cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Tambah di {groupName}</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-300">
                  <table className="w-full border-collapse text-xs text-left">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-extrabold text-[11px]">
                        <th className="py-2.5 px-3 border-r border-slate-200 whitespace-nowrap w-28">
                          Component
                        </th>
                        <th className="py-2.5 px-3 border-r border-slate-200 min-w-45">
                          Problem (Deskripsi Masalah)
                        </th>
                        <th className="py-2.5 px-3 border-r border-slate-200 min-w-52">
                          <div>Root Cause Analysis</div>
                          <div className="text-[10px] font-semibold text-slate-500">
                            (Analisa Akar Penyebab - misal. 5 Whys)
                          </div>
                        </th>
                        <th className="py-2.5 px-3 border-r border-slate-200 min-w-44">
                          <div>Immediate Action</div>
                          <div className="text-[10px] font-semibold text-slate-500">
                            (Tindakan Perbaikan Segera)
                          </div>
                        </th>
                        <th className="py-2.5 px-3 border-r border-slate-200 min-w-52">
                          <div>Corrective &amp; Preventive Action</div>
                          <div className="text-[10px] font-semibold text-slate-500">
                            (Tindakan Korektif &amp; Pencegahan Jangka Panjang)
                          </div>
                        </th>
                        <th className="py-2.5 px-3 border-r border-slate-200 whitespace-nowrap min-w-36">
                          Responsible Person (PIC)
                        </th>
                        <th className="py-2.5 px-3 border-r border-slate-200 whitespace-nowrap text-center w-28">
                          Target Date
                        </th>
                        <th className="py-2.5 px-3 border-r border-slate-200 whitespace-nowrap text-center w-32">
                          Status
                        </th>
                        <th className="py-2.5 px-3 border-r border-slate-200 whitespace-nowrap text-center w-32">
                          <div>Status Indicator</div>
                          <div className="text-[10px] font-semibold text-slate-500">(Badge)</div>
                        </th>
                        <th className="py-2.5 px-2.5 text-center w-20">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700 font-medium bg-white">
                      {rows.map((item) => {
                        const badge = getPicaStatusBadgeMeta(item.status, item.targetDate);
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/90 transition-colors align-top">
                            <td className="py-2.5 px-3 border-r border-slate-200 font-bold text-slate-900">
                              <div>{item.component}</div>
                              <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                {formatShortDate(item.date)}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-200 text-slate-900 font-semibold whitespace-pre-line">
                              {item.problem}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-200 text-slate-600 whitespace-pre-line">
                              {item.rootCauseAnalysis || "-"}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-200 text-slate-600 whitespace-pre-line">
                              {item.immediateAction || "-"}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-200 text-slate-600 whitespace-pre-line">
                              {item.correctivePreventive || "-"}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-200 font-semibold text-slate-800 whitespace-nowrap">
                              {item.responsiblePerson || "-"}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-200 text-center font-mono font-bold text-slate-700 whitespace-nowrap">
                              {formatShortDate(item.targetDate)}
                            </td>
                            <td className="py-2.5 px-2.5 border-r border-slate-200 text-center">
                              <select
                                value={item.status}
                                onChange={(e) => handleQuickStatusChange(item, e.target.value)}
                                className="w-full h-7 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-800 focus:outline-hidden cursor-pointer"
                              >
                                {PICA_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-200 text-center">
                              <span
                                className={`inline-flex items-center justify-center px-3 py-1 rounded-full text-[10px] font-black shadow-2xs min-w-22 ${badge.pillClass}`}
                              >
                                {badge.label}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setItemToEdit(item);
                                    setIsModalOpen(true);
                                  }}
                                  title="Edit PICA"
                                  className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePica(item)}
                                  title="Hapus PICA"
                                  className="h-7 w-7 rounded-lg flex items-center justify-center text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination Controls */}
        <div className="px-4 py-3.5 bg-slate-50/70 border-t border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-slate-600">
            <div className="flex items-center gap-1.5">
              <span>Tampilkan:</span>
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="px-2 py-1 rounded-lg border border-slate-300 text-xs font-bold bg-white text-slate-800 focus:outline-hidden cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={-1}>Semua ({picaList.length})</option>
              </select>
              <span>per halaman</span>
            </div>
            <span className="text-slate-300 hidden sm:inline">|</span>
            <div>
              {picaList.length > 0 ? (
                <>
                  Menampilkan <strong className="text-slate-900">{startIndex + 1}</strong> -{" "}
                  <strong className="text-slate-900">{endIndex}</strong> dari{" "}
                  <strong className="text-slate-900">{picaList.length}</strong> data PICA (Site{" "}
                  <strong>{selectedSite === "MuaraPahu" ? "Muara Pahu" : "Senyiur"}</strong>)
                </>
              ) : (
                <span>0 data PICA</span>
              )}
            </div>
          </div>

          {picaList.length > 0 && (
            <div className="flex items-center gap-1 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={safeCurrentPage === 1}
                title="Halaman Pertama"
                className={`p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition-colors ${
                  safeCurrentPage === 1 ? "cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safeCurrentPage === 1}
                title="Halaman Sebelumnya"
                className={`p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition-colors ${
                  safeCurrentPage === 1 ? "cursor-not-allowed" : "cursor-pointer"
                }`}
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
                              ? "bg-[#312e81] text-white shadow-xs"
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
                className={`p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition-colors ${
                  safeCurrentPage === totalPages ? "cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={safeCurrentPage === totalPages}
                title="Halaman Terakhir"
                className={`p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition-colors ${
                  safeCurrentPage === totalPages ? "cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modal Input / Edit PICA */}
      <PlantPicaModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setItemToEdit(null);
        }}
        onSuccess={() => loadPica(true)}
        itemToEdit={itemToEdit}
        defaultSite={selectedSite}
        defaultComponentGroup={defaultModalGroup}
      />
    </div>
  );
};

export default PlantPicaTabView;
