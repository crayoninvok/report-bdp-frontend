"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  FileSpreadsheet,
  Printer,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Info,
} from "lucide-react";
import * as XLSX from "xlsx";
import {
  MasterUnit,
  PeriodicInspectionItem,
  plantService,
  WeeklyScheduleData,
} from "../services/plantService";
import {
  buildPlanningRows,
  buildPlanningWorksheet,
  loadPlanningManualMap,
  MIDLIFE_KEYS,
  MidlifeKey,
  OVERHAUL_KEYS,
  OVERHAUL_LABELS,
  OverhaulKey,
  PlanningManualMap,
  savePlanningManualMap,
} from "../utils/pmPlanningHelpers";

interface PeriodicServicePlanningTabProps {
  mode: "weekly" | "monthly";
  selectedSite: string;
  masterUnits: MasterUnit[];
  scheduleData: WeeklyScheduleData | null;
  onShiftWeek?: (deltaDays: number) => void;
}

export const PeriodicServicePlanningTab: React.FC<PeriodicServicePlanningTabProps> = ({
  mode,
  selectedSite,
  masterUnits,
  scheduleData,
  onShiftWeek,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    (scheduleData?.weekRange?.startDate || new Date().toISOString().slice(0, 10)).slice(0, 7)
  );
  const [monthlyItems, setMonthlyItems] = useState<PeriodicInspectionItem[]>([]);
  const [isLoadingMonth, setIsLoadingMonth] = useState(false);

  // Fetch full-month Daily Planning items when in monthly mode
  useEffect(() => {
    if (mode !== "monthly") return;
    let active = true;
    const [yr, mo] = selectedMonth.split("-").map((n) => parseInt(n, 10));
    if (!yr || !mo) return;
    const startDate = `${yr}-${String(mo).padStart(2, "0")}-01`;
    const lastDay = new Date(yr, mo, 0).getDate();
    const endDate = `${yr}-${String(mo).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

    setIsLoadingMonth(true);
    plantService
      .getPmWeeklySchedule(undefined, selectedSite, startDate, endDate)
      .then((res) => {
        if (!active) return;
        const flat = (res.days || []).flatMap((d) => d.items || []);
        setMonthlyItems(flat);
      })
      .catch(() => {
        if (active) setMonthlyItems([]);
      })
      .finally(() => {
        if (active) setIsLoadingMonth(false);
      });

    return () => {
      active = false;
    };
  }, [mode, selectedMonth, selectedSite]);

  const periodKey = useMemo(() => {
    if (mode === "weekly") {
      return scheduleData?.weekRange?.startDate || new Date().toISOString().slice(0, 10);
    }
    return selectedMonth;
  }, [mode, scheduleData, selectedMonth]);

  const periodDays = useMemo(() => {
    if (mode === "weekly") return 7;
    const [yr, mo] = selectedMonth.split("-").map((n) => parseInt(n, 10));
    return yr && mo ? new Date(yr, mo, 0).getDate() : 30;
  }, [mode, selectedMonth]);

  const periodLabel = useMemo(() => {
    if (mode === "weekly") {
      return scheduleData?.weekRange?.formatted || periodKey;
    }
    const [yr, mo] = selectedMonth.split("-").map((n) => parseInt(n, 10));
    if (!yr || !mo) return selectedMonth;
    return new Date(yr, mo - 1, 1).toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
  }, [mode, scheduleData, periodKey, selectedMonth]);

  const [manualMap, setManualMap] = useState<PlanningManualMap>(() =>
    loadPlanningManualMap(mode, selectedSite, periodKey)
  );

  useEffect(() => {
    setManualMap(loadPlanningManualMap(mode, selectedSite, periodKey));
  }, [mode, selectedSite, periodKey]);

  const updateManualEntry = (
    rowKey: string,
    updater: (prev: PlanningManualMap[string]) => PlanningManualMap[string]
  ) => {
    setManualMap((prev) => {
      const next: PlanningManualMap = {
        ...prev,
        [rowKey]: updater(prev[rowKey] || {}),
      };
      savePlanningManualMap(mode, selectedSite, periodKey, next);
      return next;
    });
  };

  const sourceItems = useMemo(() => {
    if (mode === "weekly") {
      return (scheduleData?.days || []).flatMap((d) => d.items || []);
    }
    return monthlyItems;
  }, [mode, scheduleData, monthlyItems]);

  const { rows, totals } = useMemo(
    () =>
      buildPlanningRows({
        masterUnits,
        items: sourceItems,
        selectedSite,
        periodDays,
        manualMap,
      }),
    [masterUnits, sourceItems, selectedSite, periodDays, manualMap]
  );

  const siteLabel =
    selectedSite === "Senyiur"
      ? "SENYIUR"
      : selectedSite === "MuaraPahu"
      ? "MUARA PAHU"
      : "ALL SITE";

  const handleDownloadExcel = () => {
    const wb = XLSX.utils.book_new();
    const ws = buildPlanningWorksheet({
      mode,
      selectedSite,
      periodLabel,
      rows,
      totals,
    });
    const sheetName = mode === "weekly" ? "Weekly Planning" : "Monthly Planning";
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(
      wb,
      `Periodic_Service_${mode === "weekly" ? "Weekly" : "Monthly"}_Planning_${siteLabel.replace(
        /\s+/g,
        "_"
      )}_${periodKey}.xlsx`
    );
  };

  const handlePrintPdf = () => {
    const win = window.open("", "_blank", "width=1280,height=850");
    if (!win) return;
    const title =
      mode === "weekly"
        ? "Periodic Service - Weekly Planning Maintenance"
        : "Periodic Service - Monthly Planning Maintenance";
    const todayId = new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    const rowsHtml = rows
      .map(
        (r, i) => `
        <tr>
          <td style="text-align:center">${i + 1}</td>
          <td style="font-weight:700">${r.egiModel}</td>
          <td>${r.egiClass}</td>
          <td style="text-align:center;font-weight:700">${r.pop}</td>
          <td style="text-align:center">${r.ps1 || ""}</td>
          <td style="text-align:center">${r.ps2 || ""}</td>
          <td style="text-align:center">${r.ps3 || ""}</td>
          <td style="text-align:center">${r.ps4 || ""}</td>
          ${MIDLIFE_KEYS.map((k) => `<td style="text-align:center">${r.midlife[k] || ""}</td>`).join("")}
          ${OVERHAUL_KEYS.map((k) => `<td style="text-align:center">${r.overhaul[k] || ""}</td>`).join("")}
          <td style="text-align:right">${r.schBdEst.toFixed(2)}</td>
          <td style="text-align:right">${r.unschBdEst.toFixed(2)}</td>
          <td style="text-align:right;font-weight:700">${r.totalBd.toFixed(2)}</td>
          <td style="text-align:right;font-weight:700">${r.planPa.toFixed(2)}%</td>
          <td style="font-size:9px">${(r.remark || "").replace(/</g, "&lt;")}</td>
        </tr>`
      )
      .join("");

    win.document.write(`<!doctype html><html><head><title>${title}</title>
      <style>
        @page { size: A4 landscape; margin: 10mm; }
        body { font-family: Arial, sans-serif; color: #0f172a; font-size: 10px; }
        .hdr { display:flex; justify-content:space-between; align-items:flex-end; margin-bottom:10px; }
        .hdr h1 { margin:0; font-size:15px; }
        .hdr p { margin:2px 0 0; font-size:10px; color:#c2410c; font-weight:700; }
        table { width:100%; border-collapse:collapse; font-size:9px; }
        th, td { border:1px solid #334155; padding:3px 4px; }
        thead th { background:#0f2744; color:#fff; text-align:center; }
        tfoot td { background:#f1f5f9; font-weight:700; }
        .sigs { display:grid; grid-template-columns:repeat(6, 1fr); gap:10px; margin-top:18px; font-size:9px; }
        .sig-box { display:flex; flex-direction:column; justify-content:space-between; min-height:70px; }
      </style></head><body>
      <div class="hdr">
        <div>
          <h1>${title}</h1>
          <p>PT BATARA DHARMA PERSADA &bull; PLANT &amp; MAINTENANCE DEPARTMENT - ${siteLabel}</p>
          <div style="font-size:10px;color:#475569;margin-top:2px;">Periode: ${periodLabel}</div>
        </div>
        <div style="text-align:right;font-size:11px;font-weight:700;">
          Plan PA = (MOHH - Total BD) / MOHH
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th rowspan="2">NO</th>
            <th rowspan="2">EGI MODEL</th>
            <th rowspan="2">EGI CLASS</th>
            <th rowspan="2">POP</th>
            <th colspan="4">SERVICE*</th>
            <th colspan="4">MIDLIFE</th>
            <th colspan="9">OVERHAUL</th>
            <th rowspan="2">Sch B/D est</th>
            <th rowspan="2">Unsch B/D est</th>
            <th rowspan="2">Total B/D</th>
            <th rowspan="2">PLAN PA</th>
            <th rowspan="2">REMARK</th>
          </tr>
          <tr>
            <th>PS 1</th><th>PS 2</th><th>PS 3</th><th>PS 4</th>
            ${MIDLIFE_KEYS.map((k) => `<th>${k}</th>`).join("")}
            ${OVERHAUL_KEYS.map((k) => `<th>${OVERHAUL_LABELS[k]}</th>`).join("")}
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr>
            <td colspan="3" style="text-align:center">TOTAL</td>
            <td style="text-align:center">${totals.pop}</td>
            <td style="text-align:center">${totals.ps1}</td>
            <td style="text-align:center">${totals.ps2}</td>
            <td style="text-align:center">${totals.ps3}</td>
            <td style="text-align:center">${totals.ps4}</td>
            ${MIDLIFE_KEYS.map((k) => `<td style="text-align:center">${totals.midlife[k]}</td>`).join("")}
            ${OVERHAUL_KEYS.map((k) => `<td style="text-align:center">${totals.overhaul[k]}</td>`).join("")}
            <td style="text-align:right">${totals.schBdEst.toFixed(2)}</td>
            <td style="text-align:right">${totals.unschBdEst.toFixed(2)}</td>
            <td style="text-align:right">${totals.totalBd.toFixed(2)}</td>
            <td style="text-align:right">${totals.planPa.toFixed(2)}%</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
      <div style="margin-top:14px;font-size:10px;">${siteLabel}, ${todayId}</div>
      <div class="sigs">
        <div class="sig-box"><div>Dibuat Oleh :</div><div><strong>Maintenance Planner</strong></div></div>
        <div class="sig-box"><div>Disetujui Oleh :</div><div><strong>Maintenance Superintendent</strong></div></div>
        <div class="sig-box"><div>Disetujui Oleh :</div><div><strong>Logistic Superintendent</strong></div></div>
        <div class="sig-box"><div>Disetujui Oleh :</div><div><strong>Production Superintendent</strong></div></div>
        <div class="sig-box"><div>Diketahui Oleh :</div><div><strong>Deputy Project Manager</strong></div></div>
        <div class="sig-box"><div>Diketahui Oleh :</div><div><strong>Project Manager</strong></div></div>
      </div>
      </body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
      {/* Header matching Mockup Page 2 & 3 */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Periodic Service &ndash;{" "}
            {mode === "weekly"
              ? "Weekly Planning Maintenance"
              : "Monthly Planning Maintenance"}
          </h2>
          <p className="text-[11px] font-bold text-[#e95623] uppercase tracking-wide mt-0.5">
            PT BATARA DHARMA PERSADA &bull; PLANT &amp; MAINTENANCE DEPARTMENT - {siteLabel}
          </p>
          <div className="inline-flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-500">
            <Info size={12} className="text-blue-500 shrink-0" />
            <span>
              <strong>Qty Service (PS 1–PS 4)</strong> diambil otomatis dari Daily Planning.{" "}
              <strong>Qty Midlife &amp; Overhaul</strong> dapat diinput langsung di tabel.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "weekly" && onShiftWeek && (
            <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1">
              <button
                type="button"
                onClick={() => onShiftWeek(-7)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
                title="Minggu Sebelumnya"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="px-2 text-xs font-bold text-slate-800 whitespace-nowrap">
                {periodLabel}
              </span>
              <button
                type="button"
                onClick={() => onShiftWeek(7)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
                title="Minggu Berikutnya"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          {mode === "monthly" && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-hidden"
            />
          )}

          <div className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700">
            Plan PA = (MOHH &minus; Total BD) / MOHH
          </div>

          <button
            type="button"
            onClick={handleDownloadExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-xs font-bold cursor-pointer"
          >
            <FileSpreadsheet size={14} />
            Excel {mode === "weekly" ? "Weekly" : "Monthly"}
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            <Printer size={14} />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-300">
        {isLoadingMonth ? (
          <div className="py-12 text-center text-xs text-slate-400">
            <Loader2 size={20} className="animate-spin mx-auto mb-2 text-[#e95623]" />
            Memuat data Daily Planning bulan {periodLabel}...
          </div>
        ) : (
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-[#0f2744] text-white text-center font-bold">
                <th rowSpan={2} className="border border-slate-600 px-2 py-2">
                  NO
                </th>
                <th rowSpan={2} className="border border-slate-600 px-2.5 py-2 whitespace-nowrap">
                  EGI MODEL
                </th>
                <th rowSpan={2} className="border border-slate-600 px-2.5 py-2 whitespace-nowrap">
                  EGI CLASS
                </th>
                <th rowSpan={2} className="border border-slate-600 px-2 py-2">
                  POP
                </th>
                <th colSpan={4} className="border border-slate-600 px-2 py-1 bg-[#16365d]">
                  SERVICE*
                </th>
                <th colSpan={4} className="border border-slate-600 px-2 py-1 bg-[#1e40af]">
                  MIDLIFE
                </th>
                <th colSpan={9} className="border border-slate-600 px-2 py-1 bg-[#1e3a8a]">
                  OVERHAUL
                </th>
                <th rowSpan={2} className="border border-slate-600 px-2 py-2 whitespace-nowrap">
                  Sch B/D est
                </th>
                <th rowSpan={2} className="border border-slate-600 px-2 py-2 whitespace-nowrap">
                  Unsch B/D est
                </th>
                <th rowSpan={2} className="border border-slate-600 px-2 py-2 whitespace-nowrap">
                  Total B/D
                </th>
                <th rowSpan={2} className="border border-slate-600 px-2 py-2 whitespace-nowrap">
                  PLAN PA
                </th>
                <th rowSpan={2} className="border border-slate-600 px-3 py-2 min-w-44">
                  REMARK
                </th>
              </tr>
              <tr className="bg-[#16365d] text-white text-center text-[10px] font-bold">
                <th className="border border-slate-600 px-2 py-1.5">PS 1</th>
                <th className="border border-slate-600 px-2 py-1.5">PS 2</th>
                <th className="border border-slate-600 px-2 py-1.5">PS 3</th>
                <th className="border border-slate-600 px-2 py-1.5">PS 4</th>
                {MIDLIFE_KEYS.map((k) => (
                  <th key={k} className="border border-slate-600 px-2 py-1.5">
                    {k}
                  </th>
                ))}
                {OVERHAUL_KEYS.map((k) => (
                  <th key={k} className="border border-slate-600 px-1.5 py-1.5 whitespace-nowrap">
                    {OVERHAUL_LABELS[k]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={26} className="py-10 text-center text-slate-400">
                    Tidak ada unit pada Master Unit untuk site ini.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.key} className="hover:bg-slate-50">
                    <td className="border border-slate-200 px-2 py-1.5 text-center font-semibold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-1.5 font-extrabold text-slate-900 whitespace-nowrap">
                      {r.egiModel}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-1.5 text-slate-700 whitespace-nowrap">
                      {r.egiClass}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 text-center font-extrabold text-slate-900">
                      {r.pop}
                    </td>

                    {/* SERVICE* (auto from Daily Planning) */}
                    {[r.ps1, r.ps2, r.ps3, r.ps4].map((val, sIdx) => (
                      <td
                        key={sIdx}
                        className="border border-slate-200 px-2 py-1.5 text-center font-bold bg-sky-50/40 text-slate-800"
                      >
                        {val || ""}
                      </td>
                    ))}

                    {/* MIDLIFE (editable) */}
                    {MIDLIFE_KEYS.map((k: MidlifeKey) => (
                      <td key={k} className="border border-slate-200 p-0.5 text-center">
                        <input
                          type="number"
                          min={0}
                          value={r.midlife[k] || ""}
                          placeholder="0"
                          onChange={(e) => {
                            const num = Math.max(0, parseInt(e.target.value, 10) || 0);
                            updateManualEntry(r.key, (prev) => ({
                              ...prev,
                              midlife: { ...(prev.midlife || {}), [k]: num },
                            }));
                          }}
                          className="w-11 text-center py-1 rounded-sm bg-transparent hover:bg-slate-100 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#e95623] font-semibold"
                        />
                      </td>
                    ))}

                    {/* OVERHAUL (editable) */}
                    {OVERHAUL_KEYS.map((k: OverhaulKey) => (
                      <td key={k} className="border border-slate-200 p-0.5 text-center">
                        <input
                          type="number"
                          min={0}
                          value={r.overhaul[k] || ""}
                          placeholder="0"
                          onChange={(e) => {
                            const num = Math.max(0, parseInt(e.target.value, 10) || 0);
                            updateManualEntry(r.key, (prev) => ({
                              ...prev,
                              overhaul: { ...(prev.overhaul || {}), [k]: num },
                            }));
                          }}
                          className="w-11 text-center py-1 rounded-sm bg-transparent hover:bg-slate-100 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#e95623] font-semibold"
                        />
                      </td>
                    ))}

                    {/* Sch B/D est */}
                    <td className="border border-slate-200 p-0.5 text-right">
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={r.schBdEst}
                        onChange={(e) => {
                          const num = Math.max(0, parseFloat(e.target.value) || 0);
                          updateManualEntry(r.key, (prev) => ({
                            ...prev,
                            schBdEst: num,
                          }));
                        }}
                        className="w-16 text-right px-1.5 py-1 rounded-sm bg-transparent hover:bg-slate-100 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#e95623] font-semibold"
                      />
                    </td>

                    {/* Unsch B/D est */}
                    <td className="border border-slate-200 p-0.5 text-right">
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={r.unschBdEst}
                        onChange={(e) => {
                          const num = Math.max(0, parseFloat(e.target.value) || 0);
                          updateManualEntry(r.key, (prev) => ({
                            ...prev,
                            unschBdEst: num,
                          }));
                        }}
                        className="w-16 text-right px-1.5 py-1 rounded-sm bg-transparent hover:bg-slate-100 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#e95623] font-semibold"
                      />
                    </td>

                    <td className="border border-slate-200 px-2 py-1.5 text-right font-bold text-slate-900">
                      {r.totalBd.toFixed(2)}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 text-right font-extrabold text-emerald-700">
                      {r.planPa.toFixed(2)}%
                    </td>
                    <td className="border border-slate-200 p-0.5">
                      <input
                        type="text"
                        value={r.remark}
                        placeholder="Catatan unit..."
                        onChange={(e) => {
                          const val = e.target.value;
                          updateManualEntry(r.key, (prev) => ({
                            ...prev,
                            remark: val,
                          }));
                        }}
                        className="w-full px-2 py-1 rounded-sm bg-transparent hover:bg-slate-100 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#e95623] text-[11px]"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-extrabold text-slate-900">
                <td colSpan={3} className="border border-slate-300 px-2.5 py-2 text-center">
                  TOTAL
                </td>
                <td className="border border-slate-300 px-2 py-2 text-center">{totals.pop}</td>
                <td className="border border-slate-300 px-2 py-2 text-center">{totals.ps1}</td>
                <td className="border border-slate-300 px-2 py-2 text-center">{totals.ps2}</td>
                <td className="border border-slate-300 px-2 py-2 text-center">{totals.ps3}</td>
                <td className="border border-slate-300 px-2 py-2 text-center">{totals.ps4}</td>
                {MIDLIFE_KEYS.map((k) => (
                  <td key={k} className="border border-slate-300 px-2 py-2 text-center">
                    {totals.midlife[k]}
                  </td>
                ))}
                {OVERHAUL_KEYS.map((k) => (
                  <td key={k} className="border border-slate-300 px-2 py-2 text-center">
                    {totals.overhaul[k]}
                  </td>
                ))}
                <td className="border border-slate-300 px-2 py-2 text-right">
                  {totals.schBdEst.toFixed(1)}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-right">
                  {totals.unschBdEst.toFixed(1)}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-right">
                  {totals.totalBd.toFixed(1)}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-right text-emerald-700">
                  {totals.planPa.toFixed(2)}%
                </td>
                <td className="border border-slate-300 px-2 py-2" />
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {/* Signatures Block matching Mockup Page 2 & 3 */}
      <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-700 space-y-3">
        <div className="font-semibold">
          {siteLabel},{" "}
          {new Date().toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "long",
            year: "numeric",
          })}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { role: "Dibuat Oleh :", title: "Maintenance Planner" },
            { role: "Disetujui Oleh :", title: "Maintenance Superintendent" },
            { role: "Disetujui Oleh :", title: "Logistic Superintendent" },
            { role: "Disetujui Oleh :", title: "Production Superintendent" },
            { role: "Diketahui Oleh :", title: "Deputy Project Manager" },
            { role: "Diketahui Oleh :", title: "Project Manager" },
          ].map((sig) => (
            <div
              key={sig.title}
              className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between min-h-20"
            >
              <span className="text-[10px] text-slate-500">{sig.role}</span>
              <span className="font-extrabold text-slate-800">{sig.title}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
