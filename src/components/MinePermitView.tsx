"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import * as XLSX from "xlsx";
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  Building2,
  Briefcase,
  Filter,
  RefreshCw,
  Download,
  Edit2,
  X,
  Save,
  ShieldCheck,
  Calendar,
  FileText,
  ChevronLeft,
  ChevronRight,
  IdCard,
} from "lucide-react";
import {
  sheService,
  MinePermitEmployeeItem,
  MinePermitResponse,
  MINE_PERMIT_JENIS_OPTIONS,
} from "../services/sheService";
import { useNotification } from "../context/NotificationContext";
import { User } from "../types/auth";

interface MinePermitViewProps {
  user?: User | null;
}

function formatDmy(raw?: string | null): string {
  if (!raw || !raw.trim()) return "-";
  const s = raw.trim();
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  return s;
}

function getDaysColorClass(days: number | null): string {
  if (days === null) return "text-slate-400";
  if (days < 0) return "text-rose-600";
  if (days <= 45) return "text-rose-600";
  return "text-emerald-600";
}

/**
 * Board of Directors (BoD) tidak termasuk cakupan monitoring Mine Permit,
 * sehingga baris maupun opsi filter departemennya disaring juga di sisi klien.
 */
const BOD_DEPARTMENT_PATTERN = /^(b\.?\s*o\.?\s*d\.?|board\s+of\s+directors?)$/i;

function isBodDepartment(organization?: string | null): boolean {
  const value = (organization || "").trim();
  if (!value) return false;
  return BOD_DEPARTMENT_PATTERN.test(value);
}

export const MinePermitView: React.FC<MinePermitViewProps> = ({ user }) => {
  const { showSuccess, showError } = useNotification();

  const [selectedSite, setSelectedSite] = useState<"ALL" | "MuaraPahu" | "Senyiur">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [posFilter, setPosFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [rows, setRows] = useState<MinePermitEmployeeItem[]>([]);
  const [summary, setSummary] = useState<MinePermitResponse["summary"]>({
    totalKaryawan: 0,
    aktif: 0,
    h45Expired: 0,
    expired: 0,
    belumDiisi: 0,
  });
  const [departments, setDepartments] = useState<string[]>([]);
  const [positions, setPositions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Edit Modal State
  const [editingItem, setEditingItem] = useState<MinePermitEmployeeItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formMcu, setFormMcu] = useState("");
  const [formJenisPermit, setFormJenisPermit] = useState<string>("Mine Permit");
  const [formTerbitSks, setFormTerbitSks] = useState("");
  const [formExpiredSks, setFormExpiredSks] = useState("");
  const [formCatatanSks, setFormCatatanSks] = useState("");
  const [formExpiredPermit, setFormExpiredPermit] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await sheService.getMinePermits({
        site: selectedSite,
        department: deptFilter,
        position: posFilter,
        status: statusFilter,
        search: searchQuery.trim() || undefined,
      });
      const rawRows = res.data || [];
      const scopedRows = rawRows.filter((r) => !isBodDepartment(r.organization));
      const removedCount = rawRows.length - scopedRows.length;

      setRows(scopedRows);
      // Backend sudah mengecualikan BoD; penyesuaian ini hanya jaring pengaman
      // bila respons masih membawa baris BoD (mis. cache lama).
      setSummary(
        removedCount > 0
          ? (() => {
              const removed = rawRows.filter((r) => isBodDepartment(r.organization));
              const next = { ...res.summary };
              next.totalKaryawan = Math.max(0, next.totalKaryawan - removed.length);
              next.aktif = Math.max(0, next.aktif - removed.filter((r) => r.permitStatus === "AKTIF").length);
              next.h45Expired = Math.max(
                0,
                next.h45Expired - removed.filter((r) => r.permitStatus === "H45_EXPIRED").length
              );
              next.expired = Math.max(0, next.expired - removed.filter((r) => r.permitStatus === "EXPIRED").length);
              next.belumDiisi = Math.max(
                0,
                next.belumDiisi - removed.filter((r) => r.permitStatus === "BELUM_DIISI").length
              );
              return next;
            })()
          : res.summary
      );
      setDepartments((res.filters?.departments || []).filter((d) => !isBodDepartment(d)));
      setPositions(res.filters?.positions || []);
    } catch (err: any) {
      showError(err?.message || "Gagal memuat data Mine Permit.");
    } finally {
      setLoading(false);
    }
  }, [selectedSite, deptFilter, posFilter, statusFilter, searchQuery, showError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSite, deptFilter, posFilter, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const effectivePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (effectivePage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, effectivePage]);

  const handleOpenEdit = (item: MinePermitEmployeeItem) => {
    setEditingItem(item);
    setFormMcu(item.tanggalTerakhirMcu || "");
    setFormJenisPermit(item.jenisPermit || "Mine Permit");
    setFormTerbitSks(item.tanggalTerbitSks || "");
    setFormExpiredSks(item.tanggalExpiredSks || "");
    setFormCatatanSks(item.catatanSks || "");
    setFormExpiredPermit(item.tanggalExpiredPermit || "");
  };

  const handleSavePermit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    try {
      setIsSaving(true);
      await sheService.upsertMinePermit(editingItem.employeeId, {
        tanggalTerakhirMcu: formMcu || null,
        jenisPermit: formJenisPermit || null,
        tanggalTerbitSks: formTerbitSks || null,
        tanggalExpiredSks: formExpiredSks || null,
        catatanSks: formCatatanSks.trim() || null,
        tanggalExpiredPermit: formExpiredPermit || null,
        updatedBy: user?.name || user?.email || "HSE",
      });
      showSuccess(`Data Mine Permit ${editingItem.fullName} berhasil disimpan.`);
      setEditingItem(null);
      loadData();
    } catch (err: any) {
      showError(err?.message || "Gagal menyimpan data Mine Permit.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportExcel = () => {
    if (rows.length === 0) {
      showError("Tidak ada data Mine Permit untuk diexport.");
      return;
    }

    const excelRows = rows.map((r, idx) => ({
      No: idx + 1,
      NRP: r.employeeId,
      "Nama Karyawan": r.fullName,
      TTL: formatDmy(r.birthDate),
      Perusahaan: r.company,
      Departemen: r.organization,
      Jabatan: r.jobPosition,
      "Tanggal Terakhir MCU": formatDmy(r.tanggalTerakhirMcu),
      "Jenis Permit": r.jenisPermit || "-",
      "Tanggal Terbit SKS": formatDmy(r.tanggalTerbitSks),
      "Tanggal Expired SKS": formatDmy(r.tanggalExpiredSks),
      "Sisa SKS (Hari)": r.sisaSksHari !== null ? r.sisaSksHari : "-",
      "Catatan SKS": r.catatanSks || "-",
      "Tanggal Expired Mine Permit": formatDmy(r.tanggalExpiredPermit),
      "Sisa Permit (Hari)": r.sisaPermitHari !== null ? r.sisaPermitHari : "-",
      Status:
        r.permitStatus === "AKTIF"
          ? "Aktif"
          : r.permitStatus === "H45_EXPIRED"
          ? "H-45 Expired"
          : r.permitStatus === "EXPIRED"
          ? "Expired"
          : "Belum Diisi",
    }));

    const ws = XLSX.utils.json_to_sheet(excelRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Mine Permit");
    XLSX.writeFile(wb, `Mine_Permit_${selectedSite}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showSuccess("File Excel Mine Permit berhasil didownload.");
  };

  return (
    <div className="p-3 sm:p-5 lg:p-6 w-full max-w-[1920px] mx-auto space-y-5 animate-in fade-in duration-300 pb-24">
      {/* Header Banner */}
      <div className="bg-linear-to-r from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-5 sm:p-7 text-white shadow-xl flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-black uppercase tracking-wider bg-[#e95623] text-white">
              <ShieldCheck size={13} />
              SAFETY, HEALTH &amp; ENVIRONMENT &bull; MINE PERMIT
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-bold bg-white/10 text-slate-200 border border-white/15">
              <IdCard size={12} className="text-orange-300" />
              Sinkron Master Manpower
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Monitoring Mine Permit &amp; SKS Karyawan
          </h1>
          <p className="text-xs text-slate-300 max-w-2xl">
            Data identitas karyawan diambil langsung dari Master Manpower. Tim HSE dapat mengisi dan memperbarui data MCU, SKS, serta masa berlaku Mine Permit masing-masing karyawan.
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

      {/* 4 KPI Summary Cards (matching reference image) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border-l-4 border-l-blue-500 border border-slate-200/90 p-4 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block">
              TOTAL KARYAWAN
            </span>
            <span className="text-3xl font-black text-slate-900 mt-1 block">
              {summary.totalKaryawan.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Users size={22} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border-l-4 border-l-emerald-500 border border-slate-200/90 p-4 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block">
              STATUS AKTIF
            </span>
            <span className="text-3xl font-black text-slate-900 mt-1 block">
              {summary.aktif.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={22} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border-l-4 border-l-amber-400 border border-slate-200/90 p-4 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block">
              H-45 EXPIRED
            </span>
            <span className="text-3xl font-black text-slate-900 mt-1 block">
              {summary.h45Expired.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
            <AlertTriangle size={22} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border-l-4 border-l-rose-500 border border-slate-200/90 p-4 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block">
              SUDAH EXPIRED
            </span>
            <span className="text-3xl font-black text-slate-900 mt-1 block">
              {summary.expired.toLocaleString("id-ID")}
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
            <XCircle size={22} />
          </div>
        </div>
      </div>

      {/* Filter Strip (matching reference image) */}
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
          <Building2 size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
          <select
            disabled
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 focus:outline-hidden"
          >
            <option>Semua Perusahaan (PT BDP)</option>
          </select>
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
          <Filter size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30 cursor-pointer"
          >
            <option value="ALL">Semua Status</option>
            <option value="AKTIF">Aktif</option>
            <option value="H45_EXPIRED">H-45 Expired</option>
            <option value="EXPIRED">Expired</option>
            <option value="BELUM_DIISI">Belum Diisi</option>
          </select>
        </div>
      </div>

      {/* Main Data Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">IDENTITAS KARYAWAN</th>
                <th className="py-3.5 px-4">POSISI &amp; DEPT</th>
                <th className="py-3.5 px-4">DATA MEDICAL &amp; SKS</th>
                <th className="py-3.5 px-4">DATA PERMIT</th>
                <th className="py-3.5 px-4 text-center">STATUS</th>
                <th className="py-3.5 px-4 text-center w-28">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <RefreshCw size={22} className="animate-spin text-[#e95623]" />
                      <span className="text-xs font-bold text-slate-500">
                        Memuat data Mine Permit dari Master Manpower...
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
                    {/* IDENTITAS KARYAWAN */}
                    <td className="py-3.5 px-4">
                      <div className="font-extrabold text-slate-900 text-[13px]">
                        {item.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        NRP: {item.employeeId} &bull; TTL: {formatDmy(item.birthDate)}
                      </div>
                      <div className="text-[11px] font-bold text-blue-600 mt-0.5">
                        {item.company}
                      </div>
                    </td>

                    {/* POSISI & DEPT */}
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{item.jobPosition}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{item.organization}</div>
                    </td>

                    {/* DATA MEDICAL & SKS */}
                    <td className="py-3.5 px-4 space-y-0.5 text-[11px]">
                      <div className="text-slate-600">
                        MCU: <span className="font-semibold text-slate-800">{formatDmy(item.tanggalTerakhirMcu)}</span>
                      </div>
                      <div className="text-slate-600">
                        Terbit SKS: <span className="font-semibold text-slate-800">{formatDmy(item.tanggalTerbitSks)}</span>
                      </div>
                      <div className="text-slate-600">
                        Exp SKS: <span className="font-semibold text-slate-800">{formatDmy(item.tanggalExpiredSks)}</span>
                      </div>
                      <div className={`font-bold ${getDaysColorClass(item.sisaSksHari)}`}>
                        Sisa SKS: {item.sisaSksHari !== null ? `${item.sisaSksHari} Hari` : "-"}
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        Cat: {item.catatanSks || "-"}
                      </div>
                    </td>

                    {/* DATA PERMIT */}
                    <td className="py-3.5 px-4 space-y-0.5 text-[11px]">
                      <div className="font-bold text-slate-900">
                        {item.jenisPermit || "-"}
                      </div>
                      <div className="text-slate-600">
                        Exp: <span className="font-semibold text-slate-800">{formatDmy(item.tanggalExpiredPermit)}</span>
                      </div>
                      <div className={`font-bold ${getDaysColorClass(item.sisaPermitHari)}`}>
                        Sisa: {item.sisaPermitHari !== null ? `${item.sisaPermitHari} Hari` : "-"}
                      </div>
                    </td>

                    {/* STATUS */}
                    <td className="py-3.5 px-4 text-center">
                      {item.permitStatus === "AKTIF" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={11} /> Aktif
                        </span>
                      ) : item.permitStatus === "H45_EXPIRED" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <AlertTriangle size={11} /> H-45 Expired
                        </span>
                      ) : item.permitStatus === "EXPIRED" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle size={11} /> Expired
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                          Belum Diisi
                        </span>
                      )}
                    </td>

                    {/* AKSI */}
                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-[#e95623] text-slate-700 hover:text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <Edit2 size={12} />
                        <span>Isi / Edit</span>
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
              <strong className="text-slate-900">
                {(effectivePage - 1) * pageSize + 1}
              </strong>{" "}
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

      {/* Modal Input / Edit Data Medical & Permit (HSE) */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Input Data Medical &amp; Mine Permit (HSE)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {editingItem.fullName} &bull; NRP: {editingItem.employeeId} &bull; {editingItem.organization}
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

            <form onSubmit={handleSavePermit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                    <Calendar size={13} className="text-[#e95623]" />
                    <span>Tanggal Terakhir MCU</span>
                  </label>
                  <input
                    type="date"
                    value={formMcu}
                    onChange={(e) => setFormMcu(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                    <IdCard size={13} className="text-[#e95623]" />
                    <span>Jenis Permit</span>
                  </label>
                  <select
                    value={formJenisPermit}
                    onChange={(e) => setFormJenisPermit(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30 cursor-pointer"
                  >
                    {MINE_PERMIT_JENIS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                    <Calendar size={13} className="text-blue-600" />
                    <span>Tanggal Terbit SKS</span>
                  </label>
                  <input
                    type="date"
                    value={formTerbitSks}
                    onChange={(e) => setFormTerbitSks(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                    <Calendar size={13} className="text-rose-600" />
                    <span>Tanggal Expired SKS</span>
                  </label>
                  <input
                    type="date"
                    value={formExpiredSks}
                    onChange={(e) => setFormExpiredSks(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                  <Calendar size={13} className="text-emerald-600" />
                  <span>Tanggal Expired Mine Permit</span>
                </label>
                <input
                  type="date"
                  value={formExpiredPermit}
                  onChange={(e) => setFormExpiredPermit(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                  <FileText size={13} className="text-slate-500" />
                  <span>Catatan SKS</span>
                </label>
                <textarea
                  rows={3}
                  value={formCatatanSks}
                  onChange={(e) => setFormCatatanSks(e.target.value)}
                  placeholder="Contoh: FU: Caries, AU / PENYETARAAN BULAN LAHIR & RE MCU..."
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
                  <span>{isSaving ? "Menyimpan..." : "Simpan Data Permit"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
