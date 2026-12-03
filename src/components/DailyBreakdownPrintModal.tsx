"use client";

import React, { useState, useMemo } from "react";
import { X, Printer, Sliders } from "lucide-react";
import { DailyBreakdownItem } from "../services/plantService";

interface DailyBreakdownPrintModalProps {
  item: DailyBreakdownItem | null;
  onClose: () => void;
}

interface SparepartRow {
  partNumber: string;
  description: string;
  qty: string;
  unit: string;
}

const INDO_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatIndoFullDate(dateStr?: string | null): string {
  if (!dateStr) {
    const now = new Date();
    return `${now.getDate()} ${INDO_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!m) return dateStr;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  return `${day} ${INDO_MONTHS[monthIdx] || m[2]} ${year}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatSiteLabel(jobSite?: string | null, location?: string | null): string {
  if (location && location.trim() !== "") return location.trim();
  if (jobSite === "Senyiur") return "Senyiur";
  if (jobSite === "MuaraPahu") return "Muara Pahu";
  return jobSite || "Muara Pahu";
}

export const DailyBreakdownPrintModal: React.FC<DailyBreakdownPrintModalProps> = ({
  item,
  onClose,
}) => {
  const [showOptions, setShowOptions] = useState(false);
  const [rootCause, setRootCause] = useState<string>(item?.notes || "");
  const [superintendent, setSuperintendent] = useState<string>("Fandi Achmad Akbar");
  const [spareparts, setSpareparts] = useState<SparepartRow[]>([
    { partNumber: "", description: "", qty: "", unit: "" },
    { partNumber: "", description: "", qty: "", unit: "" },
    { partNumber: "", description: "", qty: "", unit: "" },
  ]);

  const mechanicsList = useMemo(() => {
    const raw = (item?.mechanic || "")
      .split(/[,;/\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const rows: string[] = [];
    for (let i = 0; i < Math.max(4, raw.length); i++) {
      rows.push(raw[i] || "");
    }
    return rows;
  }, [item?.mechanic]);

  if (!item) return null;

  const siteLabel = formatSiteLabel(item.jobSite, item.location);
  const isClosed = item.status === "Close" || item.status === "Closed";
  const statusLabel = isClosed ? "CLOSED" : "OPEN";
  const brandLabel = item.unit?.brand || "-";
  const modelLabel = item.unitType || item.unit?.model || item.unit?.category || "-";
  const hmLabel = item.hm != null ? `${item.hm.toLocaleString("en-US")} Hours` : "-";
  const kmLabel = item.km != null ? `${item.km.toLocaleString("id-ID")} Km` : "-";
  const startLabel = item.startTime ? `${item.date}  ${item.startTime}` : item.date;
  const finishLabel = item.finishTime ? `${item.date}  ${item.finishTime}` : "-";
  const durationLabel =
    item.durationHours != null
      ? `${Number.isInteger(item.durationHours) ? item.durationHours : item.durationHours.toFixed(2)} Hrs`
      : "0 Hrs";
  const supervisorLabel = item.supervisor || "-";
  const issuedDateLabel = formatIndoFullDate(new Date().toISOString().slice(0, 10));

  const handleSparepartChange = (idx: number, field: keyof SparepartRow, value: string) => {
    setSpareparts((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handlePrint = () => {
    const printWin = window.open("", "_blank", "width=950,height=1100");
    if (!printWin) return;

    const sparepartRowsHtml = [0, 1, 2, 3, 4]
      .map((idx) => {
        const sp = spareparts[idx];
        const noLabel = idx < 3 ? String(idx + 1) : "";
        return `
          <tr>
            <td class="sp-no">${noLabel}</td>
            <td>${sp ? escapeHtml(sp.partNumber) : ""}</td>
            <td>${sp ? escapeHtml(sp.description) : ""}</td>
            <td class="sp-center">${sp ? escapeHtml(sp.qty) : ""}</td>
            <td class="sp-center">${sp ? escapeHtml(sp.unit) : ""}</td>
          </tr>
        `;
      })
      .join("");

    const mechanicRowsHtml = mechanicsList
      .map((mech, idx) => {
        const noLabel = mech || idx < 3 ? String(idx + 1) : "";
        return `
          <tr>
            <td class="mech-no">${noLabel}</td>
            <td>${escapeHtml(mech)}</td>
          </tr>
        `;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Work Order - ${escapeHtml(item.woNumber || item.unitCode)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 15mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #111827;
      font-size: 11px;
      line-height: 1.45;
      background: #ffffff;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 10px;
      border-bottom: 2.5px solid #111827;
      margin-bottom: 16px;
    }
    .company-name {
      font-size: 17px;
      font-weight: 800;
      letter-spacing: 0.2px;
      color: #0f172a;
    }
    .dept-name {
      font-size: 11px;
      color: #334155;
      margin-top: 2px;
    }
    .wo-right {
      text-align: right;
    }
    .wo-title {
      font-size: 14px;
      font-weight: 800;
      color: #2563eb;
    }
    .wo-number {
      font-family: "Courier New", Courier, monospace;
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
      margin-top: 2px;
    }
    .section-title {
      font-size: 11px;
      font-weight: 800;
      color: #1e293b;
      text-transform: uppercase;
      border-left: 4px solid #2563eb;
      padding-left: 8px;
      margin-bottom: 8px;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-bottom: 18px;
    }
    .meta-table {
      width: 100%;
      border-collapse: collapse;
    }
    .meta-table td {
      padding: 3px 4px;
      vertical-align: top;
      font-size: 11px;
    }
    .meta-label {
      width: 44%;
      font-weight: 700;
      color: #1e293b;
    }
    .meta-val {
      width: 56%;
      color: #0f172a;
    }
    .status-closed {
      color: #dc2626;
      font-weight: 700;
    }
    .status-open {
      color: #059669;
      font-weight: 700;
    }
    .box-section {
      margin-bottom: 16px;
    }
    .content-box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 12px;
      min-height: 54px;
      font-size: 11px;
      color: #0f172a;
      white-space: pre-wrap;
    }
    .sp-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 4px;
    }
    .sp-table th {
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      padding: 6px 8px;
      font-size: 10px;
      font-weight: 700;
      color: #1e293b;
      text-align: center;
      text-transform: uppercase;
    }
    .sp-table td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      height: 25px;
      font-size: 10.5px;
    }
    .sp-no {
      width: 48px;
      text-align: center;
      font-weight: 700;
    }
    .sp-center {
      text-align: center;
      width: 70px;
    }
    .digital-note {
      font-size: 10px;
      color: #334155;
      margin-top: 8px;
      margin-bottom: 14px;
    }
    .footer-grid {
      display: grid;
      grid-template-columns: 1.15fr 1fr 1fr;
      gap: 24px;
      align-items: end;
      margin-top: 6px;
    }
    .mech-title {
      font-size: 10.5px;
      font-weight: 600;
      margin-bottom: 6px;
    }
    .mech-table {
      width: 100%;
      border-collapse: collapse;
    }
    .mech-table th,
    .mech-table td {
      border: 1px solid #111827;
      padding: 3px 6px;
      font-size: 10.5px;
      height: 20px;
    }
    .mech-table th {
      text-align: left;
      font-weight: 700;
      background: #ffffff;
    }
    .mech-no {
      width: 30px;
      text-align: center;
    }
    .sig-col {
      text-align: center;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: 112px;
    }
    .sig-role {
      font-size: 10.5px;
      color: #1e293b;
    }
    .sig-line {
      border-top: 1px solid #64748b;
      padding-top: 5px;
      font-size: 10.5px;
      font-weight: 700;
      color: #0f172a;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="company-name">PT BATARA DHARMA PERSADA</div>
      <div class="dept-name">Plant &amp; Maintenance Department - ${escapeHtml(siteLabel)}</div>
    </div>
    <div class="wo-right">
      <div class="wo-title">WORK ORDER (WO)</div>
      <div class="wo-number">${escapeHtml(item.woNumber || "-")}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div>
      <div class="section-title">INFORMASI UNIT ALAT BERAT/SUPPORT</div>
      <table class="meta-table">
        <tr><td class="meta-label">Unit Number:</td><td class="meta-val">${escapeHtml(item.unitCode)}</td></tr>
        <tr><td class="meta-label">Brand / Merk:</td><td class="meta-val">${escapeHtml(brandLabel)}</td></tr>
        <tr><td class="meta-label">Model/ Tipe:</td><td class="meta-val">${escapeHtml(modelLabel)}</td></tr>
        <tr><td class="meta-label">Hour Meter (HM):</td><td class="meta-val">${escapeHtml(hmLabel)}</td></tr>
        <tr><td class="meta-label">Kilo Meter (KM):</td><td class="meta-val">${escapeHtml(kmLabel)}</td></tr>
        <tr><td class="meta-label">Status BD:</td><td class="meta-val ${isClosed ? "status-closed" : "status-open"}">${statusLabel}</td></tr>
      </table>
    </div>
    <div>
      <div class="section-title">JADWAL &amp; KLASIFIKASI PERBAIKAN</div>
      <table class="meta-table">
        <tr><td class="meta-label">Category:</td><td class="meta-val">${escapeHtml(item.category)}</td></tr>
        <tr><td class="meta-label">Component:</td><td class="meta-val">${escapeHtml(item.component || "-")}</td></tr>
        <tr><td class="meta-label">Start Time (B/D):</td><td class="meta-val">${escapeHtml(startLabel)}</td></tr>
        <tr><td class="meta-label">Finish Time(RFU):</td><td class="meta-val">${escapeHtml(finishLabel)}</td></tr>
        <tr><td class="meta-label">Duration:</td><td class="meta-val">${escapeHtml(durationLabel)}</td></tr>
        <tr><td class="meta-label">Leader /PIC:</td><td class="meta-val">${escapeHtml(supervisorLabel)}</td></tr>
      </table>
    </div>
  </div>

  <div class="box-section">
    <div class="section-title">DESKRIPSI KENDALA &amp; GEJALA KERUSAKAN</div>
    <div class="content-box">${escapeHtml(item.breakdownDescription || "-")}</div>
  </div>

  <div class="box-section">
    <div class="section-title">AKAR MASALAH (ROOT CAUSE ANALYSIS)/ ALASAN KERUSAKAN</div>
    <div class="content-box">${escapeHtml(rootCause || "-")}</div>
  </div>

  <div class="box-section">
    <div class="section-title">PENGGUNAAN SUKU CADANG &amp; PELUMAS (SPAREPARTS &amp; CONSUMABLES)</div>
    <table class="sp-table">
      <thead>
        <tr>
          <th style="width:48px;">NO</th>
          <th style="width:160px;">PART NUMBER</th>
          <th>NAMA BARANG / DESKRIPSI SPAREPART</th>
          <th style="width:70px;">QTY</th>
          <th style="width:76px;">SATUAN</th>
        </tr>
      </thead>
      <tbody>
        ${sparepartRowsHtml}
      </tbody>
    </table>
  </div>

  <div class="box-section">
    <div class="section-title">TINDAKAN PERBAIKAN &amp; CATATAN</div>
    <div class="content-box">${escapeHtml(item.detailActivity || "-")}</div>
  </div>

  <div class="digital-note">
    * Dokumen ini sah dan diterbitkan secara digital oleh Plant Maintenance System pada tanggal ${escapeHtml(issuedDateLabel)}.
  </div>

  <div class="footer-grid">
    <div>
      <div class="mech-title">List Mechanic</div>
      <table class="mech-table">
        <thead>
          <tr>
            <th class="mech-no">No</th>
            <th>Name of Mechanic</th>
          </tr>
        </thead>
        <tbody>
          ${mechanicRowsHtml}
        </tbody>
      </table>
    </div>
    <div class="sig-col">
      <div class="sig-role">Supervisor</div>
      <div class="sig-line">${escapeHtml(supervisorLabel)}</div>
    </div>
    <div class="sig-col">
      <div class="sig-role">Superintendent</div>
      <div class="sig-line">${escapeHtml(superintendent || "-")}</div>
    </div>
  </div>

  <script>
    window.onload = function () {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-slate-900">
              Preview Cetak Work Order (WO) &mdash; {item.woNumber || item.unitCode}
            </h3>
            <p className="text-[11px] text-slate-500">
              Unit {item.unitCode} &bull; {item.date} &bull; Format cetak A4 standar Plant &amp; Maintenance
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowOptions((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                showOptions
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
              }`}
            >
              <Sliders size={13} />
              <span>Lengkapi Data Cetak</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
            >
              <Printer size={14} />
              <span>Print Work Order</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
              aria-label="Tutup"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Optional Editable Fields Panel */}
        {showOptions && (
          <div className="px-5 py-4 bg-blue-50/50 border-b border-blue-100 space-y-3 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Akar Masalah (Root Cause Analysis)
                </label>
                <input
                  type="text"
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  placeholder="Contoh: Jadwal rutin berkala 250 jam..."
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Nama Superintendent
                </label>
                <input
                  type="text"
                  value={superintendent}
                  onChange={(e) => setSuperintendent(e.target.value)}
                  placeholder="Nama Superintendent"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Penggunaan Spareparts &amp; Consumables (Opsional)
              </label>
              <div className="space-y-1.5">
                {spareparts.map((sp, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      placeholder={`Part Number #${idx + 1}`}
                      value={sp.partNumber}
                      onChange={(e) => handleSparepartChange(idx, "partNumber", e.target.value)}
                      className="col-span-3 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px]"
                    />
                    <input
                      type="text"
                      placeholder="Nama Barang / Deskripsi Sparepart"
                      value={sp.description}
                      onChange={(e) => handleSparepartChange(idx, "description", e.target.value)}
                      className="col-span-5 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px]"
                    />
                    <input
                      type="text"
                      placeholder="Qty"
                      value={sp.qty}
                      onChange={(e) => handleSparepartChange(idx, "qty", e.target.value)}
                      className="col-span-2 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px]"
                    />
                    <input
                      type="text"
                      placeholder="Satuan"
                      value={sp.unit}
                      onChange={(e) => handleSparepartChange(idx, "unit", e.target.value)}
                      className="col-span-2 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* A4 Preview Canvas */}
        <div className="p-4 sm:p-6 overflow-y-auto bg-slate-100 flex-1">
          <div className="bg-white border border-slate-300 shadow-sm mx-auto max-w-[800px] p-6 sm:p-8 text-slate-900 text-[11px] leading-relaxed">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b-2 border-slate-900 mb-5">
              <div>
                <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900">
                  PT BATARA DHARMA PERSADA
                </h2>
                <p className="text-xs text-slate-600">
                  Plant &amp; Maintenance Department - {siteLabel}
                </p>
              </div>
              <div className="text-right">
                <div className="text-sm font-black text-blue-600">WORK ORDER (WO)</div>
                <div className="font-mono text-xs font-bold text-slate-900 mt-0.5">
                  {item.woNumber || "-"}
                </div>
              </div>
            </div>

            {/* 2-Column Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-5">
              <div>
                <div className="text-[11px] font-black uppercase text-slate-800 border-l-4 border-blue-600 pl-2 mb-2">
                  INFORMASI UNIT ALAT BERAT/SUPPORT
                </div>
                <table className="w-full text-[11px]">
                  <tbody className="divide-y divide-transparent">
                    <tr><td className="py-0.5 font-bold w-36">Unit Number:</td><td>{item.unitCode}</td></tr>
                    <tr><td className="py-0.5 font-bold">Brand / Merk:</td><td>{brandLabel}</td></tr>
                    <tr><td className="py-0.5 font-bold">Model/ Tipe:</td><td>{modelLabel}</td></tr>
                    <tr><td className="py-0.5 font-bold">Hour Meter (HM):</td><td>{hmLabel}</td></tr>
                    <tr><td className="py-0.5 font-bold">Kilo Meter (KM):</td><td>{kmLabel}</td></tr>
                    <tr>
                      <td className="py-0.5 font-bold">Status BD:</td>
                      <td className={`font-bold ${isClosed ? "text-red-600" : "text-emerald-600"}`}>
                        {statusLabel}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div>
                <div className="text-[11px] font-black uppercase text-slate-800 border-l-4 border-blue-600 pl-2 mb-2">
                  JADWAL &amp; KLASIFIKASI PERBAIKAN
                </div>
                <table className="w-full text-[11px]">
                  <tbody>
                    <tr><td className="py-0.5 font-bold w-36">Category:</td><td>{item.category}</td></tr>
                    <tr><td className="py-0.5 font-bold">Component:</td><td>{item.component || "-"}</td></tr>
                    <tr><td className="py-0.5 font-bold">Start Time (B/D):</td><td>{startLabel}</td></tr>
                    <tr><td className="py-0.5 font-bold">Finish Time(RFU):</td><td>{finishLabel}</td></tr>
                    <tr><td className="py-0.5 font-bold">Duration:</td><td>{durationLabel}</td></tr>
                    <tr><td className="py-0.5 font-bold">Leader /PIC:</td><td>{supervisorLabel}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Deskripsi Kendala */}
            <div className="mb-4">
              <div className="text-[11px] font-black uppercase text-slate-800 border-l-4 border-blue-600 pl-2 mb-2">
                DESKRIPSI KENDALA &amp; GEJALA KERUSAKAN
              </div>
              <div className="border border-slate-300 rounded-md p-3 min-h-[54px] whitespace-pre-wrap">
                {item.breakdownDescription || "-"}
              </div>
            </div>

            {/* Akar Masalah */}
            <div className="mb-4">
              <div className="text-[11px] font-black uppercase text-slate-800 border-l-4 border-blue-600 pl-2 mb-2">
                AKAR MASALAH (ROOT CAUSE ANALYSIS)/ ALASAN KERUSAKAN
              </div>
              <div className="border border-slate-300 rounded-md p-3 min-h-[54px] whitespace-pre-wrap">
                {rootCause || "-"}
              </div>
            </div>

            {/* Penggunaan Suku Cadang */}
            <div className="mb-4">
              <div className="text-[11px] font-black uppercase text-slate-800 border-l-4 border-blue-600 pl-2 mb-2">
                PENGGUNAAN SUKU CADANG &amp; PELUMAS (SPAREPARTS &amp; CONSUMABLES)
              </div>
              <table className="w-full border-collapse border border-slate-300 text-[10.5px]">
                <thead>
                  <tr className="bg-slate-50 text-slate-800 font-bold uppercase text-[10px]">
                    <th className="border border-slate-300 py-1.5 px-2 w-12 text-center">NO</th>
                    <th className="border border-slate-300 py-1.5 px-2 w-36 text-center">PART NUMBER</th>
                    <th className="border border-slate-300 py-1.5 px-2 text-center">NAMA BARANG / DESKRIPSI SPAREPART</th>
                    <th className="border border-slate-300 py-1.5 px-2 w-16 text-center">QTY</th>
                    <th className="border border-slate-300 py-1.5 px-2 w-20 text-center">SATUAN</th>
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2, 3, 4].map((idx) => {
                    const sp = spareparts[idx];
                    return (
                      <tr key={idx}>
                        <td className="border border-slate-300 py-1.5 px-2 text-center font-bold h-7">
                          {idx < 3 ? idx + 1 : ""}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 h-7">
                          {sp?.partNumber || ""}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 h-7">
                          {sp?.description || ""}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 text-center h-7">
                          {sp?.qty || ""}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 text-center h-7">
                          {sp?.unit || ""}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tindakan Perbaikan & Catatan */}
            <div className="mb-3">
              <div className="text-[11px] font-black uppercase text-slate-800 border-l-4 border-blue-600 pl-2 mb-2">
                TINDAKAN PERBAIKAN &amp; CATATAN
              </div>
              <div className="border border-slate-300 rounded-md p-3 min-h-[54px] whitespace-pre-wrap">
                {item.detailActivity || "-"}
              </div>
            </div>

            <p className="text-[10px] text-slate-600 mb-4">
              * Dokumen ini sah dan diterbitkan secara digital oleh Plant Maintenance System pada tanggal {issuedDateLabel}.
            </p>

            {/* Footer: List Mechanic + Supervisor + Superintendent */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-end">
              <div>
                <div className="text-[10.5px] font-semibold mb-1.5">List Mechanic</div>
                <table className="w-full border-collapse border border-slate-900 text-[10.5px]">
                  <thead>
                    <tr>
                      <th className="border border-slate-900 px-2 py-0.5 w-8 text-center">No</th>
                      <th className="border border-slate-900 px-2 py-0.5 text-left">Name of Mechanic</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mechanicsList.map((mech, idx) => (
                      <tr key={idx}>
                        <td className="border border-slate-900 px-2 py-0.5 text-center h-5">
                          {mech || idx < 3 ? idx + 1 : ""}
                        </td>
                        <td className="border border-slate-900 px-2 py-0.5 h-5">{mech}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="text-center flex flex-col justify-between h-28">
                <div className="text-[10.5px] text-slate-700">Supervisor</div>
                <div className="border-t border-slate-500 pt-1 text-[10.5px] font-bold">
                  {supervisorLabel}
                </div>
              </div>

              <div className="text-center flex flex-col justify-between h-28">
                <div className="text-[10.5px] text-slate-700">Superintendent</div>
                <div className="border-t border-slate-500 pt-1 text-[10.5px] font-bold">
                  {superintendent || "-"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
