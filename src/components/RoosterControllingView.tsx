"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import * as XLSX from "xlsx";
import {
  Users,
  CheckCircle2,
  Clock,
  PlaneTakeoff,
  AlertTriangle,
  Search,
  Briefcase,
  Filter,
  RefreshCw,
  Download,
  Edit2,
  X,
  Save,
  CalendarDays,
  Calendar,
  MapPin,
  ChevronLeft,
  ChevronRight,
  FileText,
} from "lucide-react";
import {
  getRoosterList,
  upsertRoosterSchedule,
  RoosterEmployeeItem,
  RoosterListResponse,
  ROSTER_PATTERN_OPTIONS,
} from "../services/manpowerService";
import { useNotification } from "../context/NotificationContext";
import { User } from "../types/auth";

interface RoosterControllingViewProps {
  user?: User | null;
}

function formatDmy(raw?: string | null): string {
  if (!raw || !raw.trim()) return "-";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return raw;
}

function addDaysYmdClient(ymd: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd.trim());
  if (!m) return "";
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Roster Controlling hanya mencakup karyawan site, sehingga BoD (Board of Directors)
 * dan karyawan yang berlokasi di HO Jakarta disaring juga di sisi klien sebagai
 * jaring pengaman bila respons API masih membawa data lama.
 */
const BOD_DEPARTMENT_PATTERN = /^(b\.?\s*o\.?\s*d\.?|board\s+of\s+directors?)$/i;
const HEAD_OFFICE_BRANCH_PATTERN = /^(ho|h\.?o\.?|head\s*office)(\s*jakarta)?$/i;

function isBodDepartment(organization?: string | null): boolean {
  const value = (organization || "").trim();
  if (!value) return false;
  return BOD_DEPARTMENT_PATTERN.test(value);
}

function isHeadOfficeBranch(branchName?: string | null): boolean {
  const value = (branchName || "").trim();
  if (!value) return false;
  return HEAD_OFFICE_BRANCH_PATTERN.test(value);
}

function isExcludedFromRooster(row: {
  organization?: string | null;
  branchName?: string | null;
}): boolean {
  return isBodDepartment(row.organization) || isHeadOfficeBranch(row.branchName);
}

export const RoosterControllingView: React.FC<RoosterControllingViewProps> = ({ user }) => {
  const { showSuccess, showError } = useNotification();

  const [selectedSite, setSelectedSite] = useState<"ALL" | "MuaraPahu" | "Senyiur">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [posFilter, setPosFilter] = useState("ALL");
  const [pohFilter, setPohFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [rows, setRows] = useState<RoosterEmployeeItem[]>([]);
  const [summary, setSummary] = useState<RoosterListResponse["summary"]>({
    totalKaryawan: 0,
    onSite: 0,
    onLeave: 0,
    dueCuti: 0,
    overdueCuti: 0,
    belumDiatur: 0,
  });
  const [departments, setDepartments] = useState<string[]>([]);
  const [positions, setPositions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Edit Modal State
  const [editingItem, setEditingItem] = useState<RoosterEmployeeItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formPattern, setFormPattern] = useState("6:2");
  const [formWorkDays, setFormWorkDays] = useState(42);
  const [formOffDays, setFormOffDays] = useState(14);
  const [formPhase, setFormPhase] = useState("ON_SITE");
  const [formCycleStart, setFormCycleStart] = useState("");
  const [formNextLeave, setFormNextLeave] = useState("");
  const [formNextOnSite, setFormNextOnSite] = useState("");
  const [formShift, setFormShift] = useState("Shift 1");
  const [formNotes, setFormNotes] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getRoosterList({
        site: selectedSite,
        department: deptFilter,
        position: posFilter,
        poh: pohFilter,
        status: statusFilter,
        search: searchQuery.trim() || undefined,
      });
      const rawRows = res.data || [];
      const scopedRows = rawRows.filter((r) => !isExcludedFromRooster(r));
      const removedCount = rawRows.length - scopedRows.length;

      setRows(scopedRows);
      // Backend sudah mengecualikan BoD & HO Jakarta; penyesuaian ini hanya
      // jaring pengaman bila respons masih membawa baris tersebut (mis. cache lama).
      setSummary(
        removedCount > 0
          ? (() => {
              const removed = rawRows.filter((r) => isExcludedFromRooster(r));
              const next = { ...res.summary };
              next.totalKaryawan = Math.max(0, next.totalKaryawan - removed.length);
              next.onSite = Math.max(
                0,
                next.onSite -
                  removed.filter((r) => r.roosterStatus === "ON_SITE" || r.roosterStatus === "STAND_BY")
                    .length
              );
              next.onLeave = Math.max(
                0,
                next.onLeave - removed.filter((r) => r.roosterStatus === "ON_LEAVE").length
              );
              next.dueCuti = Math.max(
                0,
                next.dueCuti - removed.filter((r) => r.roosterStatus === "DUE_CUTI").length
              );
              next.overdueCuti = Math.max(
                0,
                next.overdueCuti - removed.filter((r) => r.roosterStatus === "OVERDUE_CUTI").length
              );
              next.belumDiatur = Math.max(
                0,
                next.belumDiatur - removed.filter((r) => r.roosterStatus === "BELUM_DIATUR").length
              );
              return next;
            })()
          : res.summary
      );
      setDepartments((res.filters?.departments || []).filter((d) => !isBodDepartment(d)));
      setPositions(res.filters?.positions || []);
    } catch (err: any) {
      showError(err?.message || "Gagal memuat data Rooster Controlling.");
    } finally {
      setLoading(false);
    }
  }, [selectedSite, deptFilter, posFilter, pohFilter, statusFilter, searchQuery, showError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSite, deptFilter, posFilter, pohFilter, statusFilter, searchQuery]);

  // Reset filter yang sudah tidak valid (mis. "BoD" yang kini dikecualikan)
  // agar dropdown tidak menampilkan pilihan kosong dan query tidak mengembalikan 0 baris.
  useEffect(() => {
    if (deptFilter !== "ALL" && !departments.includes(deptFilter)) {
      setDeptFilter("ALL");
    }
  }, [departments, deptFilter]);

  useEffect(() => {
    if (posFilter !== "ALL" && !positions.includes(posFilter)) {
      setPosFilter("ALL");
    }
  }, [positions, posFilter]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const effectivePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (effectivePage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, effectivePage]);

  const handleOpenEdit = (item: RoosterEmployeeItem) => {
    setEditingItem(item);
    const pat = item.rosterPattern || "6:2";
    const def = ROSTER_PATTERN_OPTIONS.find((p) => p.id === pat) || ROSTER_PATTERN_OPTIONS[0];
    setFormPattern(pat);
    setFormWorkDays(item.workDays ?? def.workDays);
    setFormOffDays(item.offDays ?? def.offDays);
    setFormPhase(item.currentPhase || "ON_SITE");
    setFormCycleStart(item.cycleStartDate || "");
    setFormNextLeave(item.nextLeaveDate || "");
    setFormNextOnSite(item.nextOnSiteDate || "");
    setFormShift(item.shiftGroup || "Shift 1");
    setFormNotes(item.notes || "");
  };

  const handlePatternChange = (nextPattern: string) => {
    setFormPattern(nextPattern);
    const found = ROSTER_PATTERN_OPTIONS.find((p) => p.id === nextPattern);
    if (found) {
      setFormWorkDays(found.workDays);
      setFormOffDays(found.offDays);
      if (formCycleStart) {
        const nextLeave = addDaysYmdClient(formCycleStart, found.workDays);
        setFormNextLeave(nextLeave);
        if (nextLeave) {
          setFormNextOnSite(addDaysYmdClient(nextLeave, found.offDays));
        }
      }
    }
  };

  const handleCycleStartChange = (dateVal: string) => {
    setFormCycleStart(dateVal);
    if (dateVal && formWorkDays > 0) {
      const nextLeave = addDaysYmdClient(dateVal, formWorkDays);
      setFormNextLeave(nextLeave);
      if (nextLeave && formOffDays > 0) {
        setFormNextOnSite(addDaysYmdClient(nextLeave, formOffDays));
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    try {
      setIsSaving(true);
      await upsertRoosterSchedule(editingItem.employeeId, {
        rosterPattern: formPattern,
        workDays: formWorkDays,
        offDays: formOffDays,
        currentPhase: formPhase,
        cycleStartDate: formCycleStart || null,
        nextLeaveDate: formNextLeave || null,
        nextOnSiteDate: formNextOnSite || null,
        shiftGroup: formShift,
        notes: formNotes.trim() || null,
        updatedBy: user?.name || user?.email || "HRD",
      });
      showSuccess(`Jadwal rooster ${editingItem.fullName} berhasil disimpan.`);
      setEditingItem(null);
      loadData();
    } catch (err: any) {
      showError(err?.message || "Gagal menyimpan jadwal rooster.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportExcel = () => {
    if (rows.length === 0) {
      showError("Tidak ada data rooster untuk diexport.");
      return;
    }

    const excelRows = rows.map((r, idx) => ({
      No: idx + 1,
      NRP: r.employeeId,
      "Nama Karyawan": r.fullName,
      Departemen: r.organization,
      Jabatan: r.jobPosition,
      Site: r.branchName,
      POH: r.pointOfHire,
      "Pola Rooster": r.rosterPattern || "-",
      Shift: r.shiftGroup || "-",
      "Mulai Site": formatDmy(r.cycleStartDate),
      "Jadwal Cuti": formatDmy(r.nextLeaveDate),
      "Kembali Site": formatDmy(r.nextOnSiteDate),
      "Sisa Hari Cuti": r.daysToLeave !== null ? r.daysToLeave : "-",
      Status: r.roosterStatus,
      Catatan: r.notes || "-",
    }));

    const ws = XLSX.utils.json_to_sheet(excelRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rooster Controlling");
    XLSX.writeFile(
      wb,
      `Rooster_Controlling_${selectedSite}_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    showSuccess("File Excel Rooster Controlling berhasil didownload.");
  };

  return (
    <div className="p-3 sm:p-5 lg:p-6 w-full max-w-[1920px] mx-auto space-y-5 animate-in fade-in duration-300 pb-24">
      {/* Header Banner */}
      <div className="bg-linear-to-r from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-5 sm:p-7 text-white shadow-xl flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-black uppercase tracking-wider bg-[#e95623] text-white">
              <CalendarDays size={13} />
              HUMAN RESOURCE &amp; DEVELOPMENT &bull; ROOSTER CONTROLLING
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-bold bg-white/10 text-slate-200 border border-white/15">
              <Users size={12} className="text-orange-300" />
              Sinkron Master Manpower
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Rooster Controlling &amp; Jadwal Cuti Site
          </h1>
          <p className="text-xs text-slate-300 max-w-2xl">
            Pemantauan siklus kerja (6:2, 8:2, 10:2, 5:2), jadwal cuti periodik, status On-Site vs On-Leave, dan kontrol rotasi karyawan per site.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 rounded-2xl bg-white/10 border border-white/15">
            {(
              [
                { id: "ALL", label: "Semua Site" },
                { id: "MuaraPahu", label: "Muara Pahu" },
                { id: "Senyiur", label: "Senyiur" },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSite(s.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  selectedSite === s.id
                    ? "bg-[#e95623] text-white shadow-sm"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-extrabold bg-white text-slate-900 hover:bg-slate-100 shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <Download size={14} className="text-emerald-600" />
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-all cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl border-l-4 border-l-blue-500 border border-slate-200/90 p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 block">
              TOTAL KARYAWAN
            </span>
            <span className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 block">
              {summary.totalKaryawan.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Users size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border-l-4 border-l-emerald-500 border border-slate-200/90 p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 block">
              ON SITE (KERJA)
            </span>
            <span className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 block">
              {summary.onSite.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border-l-4 border-l-amber-400 border border-slate-200/90 p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 block">
              JADWAL CUTI (H-7)
            </span>
            <span className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 block">
              {summary.dueCuti.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
            <Clock size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border-l-4 border-l-rose-500 border border-slate-200/90 p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 block">
              OVERDUE CUTI
            </span>
            <span className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 block">
              {summary.overdueCuti.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
            <AlertTriangle size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border-l-4 border-l-sky-500 border border-slate-200/90 p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 block">
              SEDANG CUTI (OFF)
            </span>
            <span className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 block">
              {summary.onLeave.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <PlaneTakeoff size={20} />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ketik Nama / NRP..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
          />
        </div>

        <div className="relative flex items-center">
          <Users size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30 cursor-pointer"
          >
            <option value="ALL">Semua Departemen</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="relative flex items-center">
          <Briefcase size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
          <select
            value={posFilter}
            onChange={(e) => setPosFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30 cursor-pointer"
          >
            <option value="ALL">Semua Jabatan</option>
            {positions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="relative flex items-center">
          <MapPin size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
          <select
            value={pohFilter}
            onChange={(e) => setPohFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30 cursor-pointer"
          >
            <option value="ALL">Semua POH (Lokal / Non Lokal)</option>
            <option value="Lokal">Lokal</option>
            <option value="Non Lokal">Non Lokal</option>
          </select>
        </div>

        <div className="relative flex items-center">
          <Filter size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30 cursor-pointer"
          >
            <option value="ALL">Semua Status Rooster</option>
            <option value="ON_SITE">On Site (Kerja)</option>
            <option value="DUE_CUTI">H-7 Cuti</option>
            <option value="OVERDUE_CUTI">Overdue Cuti</option>
            <option value="ON_LEAVE">Sedang Cuti (Off)</option>
            <option value="STAND_BY">Standby</option>
            <option value="BELUM_DIATUR">Belum Diatur</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">IDENTITAS KARYAWAN</th>
                <th className="py-3.5 px-4">POSISI &amp; DEPT</th>
                <th className="py-3.5 px-4">POLA &amp; SHIFT</th>
                <th className="py-3.5 px-4">SIKLUS KERJA &amp; CUTI</th>
                <th className="py-3.5 px-4 text-center">STATUS</th>
                <th className="py-3.5 px-4 text-center w-32">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <RefreshCw size={22} className="animate-spin text-[#e95623]" />
                      <span className="text-xs font-bold text-slate-500">
                        Memuat data Rooster Controlling...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400 font-semibold">
                    Tidak ada data karyawan yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((item) => (
                  <tr key={item.employeeId} className="hover:bg-slate-50/70 transition-colors align-top">
                    <td className="py-3.5 px-4">
                      <div className="font-extrabold text-slate-900 text-[13px]">
                        {item.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        NRP: {item.employeeId} &bull; POH: {item.pointOfHire}
                      </div>
                      <div className="text-[11px] font-bold text-blue-600 mt-0.5">
                        {item.branchName}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{item.jobPosition}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{item.organization}</div>
                    </td>

                    <td className="py-3.5 px-4 text-[11px]">
                      {item.rosterPattern ? (
                        <div className="space-y-0.5">
                          <span className="inline-block px-2 py-0.5 rounded-md font-black bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Pola {item.rosterPattern}
                          </span>
                          <div className="text-slate-500">
                            {item.workDays ?? 42}h Kerja / {item.offDays ?? 14}h Off
                          </div>
                          <div className="text-slate-600 font-semibold">{item.shiftGroup || "-"}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-[11px] space-y-0.5">
                      <div className="text-slate-600">
                        Mulai Site:{" "}
                        <span className="font-semibold text-slate-800">
                          {formatDmy(item.cycleStartDate)}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Jadwal Cuti:{" "}
                        <span className="font-semibold text-slate-800">
                          {formatDmy(item.nextLeaveDate)}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Kembali Site:{" "}
                        <span className="font-semibold text-slate-800">
                          {formatDmy(item.nextOnSiteDate)}
                        </span>
                      </div>
                      {item.daysToLeave !== null && item.roosterStatus !== "ON_LEAVE" && (
                        <div
                          className={`font-bold ${
                            item.daysToLeave < 0
                              ? "text-rose-600"
                              : item.daysToLeave <= 7
                              ? "text-amber-600"
                              : "text-emerald-600"
                          }`}
                        >
                          {item.daysToLeave < 0
                            ? `Overdue ${Math.abs(item.daysToLeave)} Hari`
                            : `Sisa ${item.daysToLeave} Hari ke Cuti`}
                        </div>
                      )}
                      {item.notes && (
                        <div className="text-[10.5px] text-slate-400">Cat: {item.notes}</div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {item.roosterStatus === "ON_SITE" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={11} /> On Site
                        </span>
                      ) : item.roosterStatus === "DUE_CUTI" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock size={11} /> H-7 Cuti
                        </span>
                      ) : item.roosterStatus === "OVERDUE_CUTI" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertTriangle size={11} /> Overdue Cuti
                        </span>
                      ) : item.roosterStatus === "ON_LEAVE" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                          <PlaneTakeoff size={11} /> Sedang Cuti
                        </span>
                      ) : item.roosterStatus === "STAND_BY" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                          Standby
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                          Belum Diatur
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-[#e95623] text-slate-700 hover:text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <Edit2 size={12} />
                        <span>Atur Rooster</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && rows.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div>
              Menampilkan{" "}
              <strong className="text-slate-900">{(effectivePage - 1) * pageSize + 1}</strong>{" "}
              &ndash;{" "}
              <strong className="text-slate-900">
                {Math.min(effectivePage * pageSize, rows.length)}
              </strong>{" "}
              dari <strong className="text-slate-900">{rows.length}</strong> karyawan
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={effectivePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="px-2.5 font-bold text-slate-800">
                Hal {effectivePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={effectivePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Atur Rooster */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Pengaturan Rooster Karyawan
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {editingItem.fullName} &bull; NRP: {editingItem.employeeId} &bull;{" "}
                  {editingItem.organization}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="h-8 w-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Pola Rooster</label>
                  <select
                    value={formPattern}
                    onChange={(e) => handlePatternChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30 cursor-pointer"
                  >
                    {ROSTER_PATTERN_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Status Saat Ini</label>
                  <select
                    value={formPhase}
                    onChange={(e) => setFormPhase(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30 cursor-pointer"
                  >
                    <option value="ON_SITE">On Site (Kerja)</option>
                    <option value="ON_LEAVE">Sedang Cuti (Off)</option>
                    <option value="STAND_BY">Standby</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Durasi Kerja (Hari)</label>
                  <input
                    type="number"
                    min={1}
                    value={formWorkDays}
                    onChange={(e) => setFormWorkDays(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Durasi Cuti/Off (Hari)</label>
                  <input
                    type="number"
                    min={0}
                    value={formOffDays}
                    onChange={(e) => setFormOffDays(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                    <Calendar size={13} className="text-[#e95623]" />
                    <span>Tanggal Mulai Site</span>
                  </label>
                  <input
                    type="date"
                    value={formCycleStart}
                    onChange={(e) => handleCycleStartChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                    <Calendar size={13} className="text-amber-600" />
                    <span>Jadwal Cuti Berikutnya</span>
                  </label>
                  <input
                    type="date"
                    value={formNextLeave}
                    onChange={(e) => setFormNextLeave(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                    <Calendar size={13} className="text-emerald-600" />
                    <span>Jadwal Kembali ke Site</span>
                  </label>
                  <input
                    type="date"
                    value={formNextOnSite}
                    onChange={(e) => setFormNextOnSite(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Shift Kerja</label>
                  <select
                    value={formShift}
                    onChange={(e) => setFormShift(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30 cursor-pointer"
                  >
                    <option value="Shift 1">Shift 1 (Siang)</option>
                    <option value="Shift 2">Shift 2 (Malam)</option>
                    <option value="Non-Shift">Non-Shift</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                  <FileText size={13} className="text-slate-500" />
                  <span>Catatan Rooster (Opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Contoh: Extend 1 minggu sesuai approval PM / jadwal tiket PP..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#e95623] hover:bg-[#d84818] text-white font-black shadow-sm cursor-pointer disabled:opacity-60"
                >
                  <Save size={14} />
                  <span>{isSaving ? "Menyimpan..." : "Simpan Rooster"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
