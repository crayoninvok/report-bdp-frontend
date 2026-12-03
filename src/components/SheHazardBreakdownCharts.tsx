"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ClipboardList,
  TrendingUp,
  TrendingDown,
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
  Legend,
} from "recharts";
import { HazardReportItem } from "../services/sheService";

interface SheHazardBreakdownChartsProps {
  hazards: HazardReportItem[];
  timeGranularity: "monthly" | "weekly";
  showTrendline: boolean;
}

const DEPT_COLORS: Record<string, string> = {
  Operation: "#3b82f6",
  Production: "#f97316",
  Plant: "#94a3b8",
  HSE: "#eab308",
  HRGA: "#38bdf8",
  Logistik: "#10b981",
  Infras: "#8b5cf6",
  Management: "#ec4899",
};

const FALLBACK_COLORS = [
  "#3b82f6",
  "#f97316",
  "#94a3b8",
  "#eab308",
  "#38bdf8",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
];

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function normalizeDeptName(raw?: string | null): string {
  const s = (raw || "").trim().toUpperCase();
  if (!s) return "Lainnya";
  if (s.includes("PROD")) return "Production";
  if (s.includes("OPER")) return "Operation";
  if (s.includes("PLANT")) return "Plant";
  if (s.includes("HSE") || s.includes("SHE") || s.includes("K3")) return "HSE";
  if (s.includes("HR") || s.includes("GA")) return "HRGA";
  if (s.includes("LOG")) return "Logistik";
  if (s.includes("INFRA")) return "Infras";
  if (s.includes("MGMT") || s.includes("MANAGE")) return "Management";
  return raw!.trim();
}

function normalizePositionName(raw?: string | null): string {
  const s = (raw || "").trim();
  if (!s) return "Worker";
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function getIsoWeekInfo(dateStr: string): { sortKey: string; label: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const yr = d.getUTCFullYear();
  return {
    sortKey: `${yr}-W${String(weekNo).padStart(2, "0")}`,
    label: `W${weekNo}`,
  };
}

function getMonthInfo(dateStr: string): { sortKey: string; label: string } | null {
  const m = /^(\d{4})-(\d{2})/.exec(dateStr.trim());
  if (!m) return null;
  const monthIdx = Number(m[2]) - 1;
  return {
    sortKey: `${m[1]}-${m[2]}`,
    label: `${SHORT_MONTHS[monthIdx] || m[2]} ${m[1].slice(2)}`,
  };
}

function computeSimpleTrend(values: number[]) {
  const n = values.length;
  if (n === 0) {
    return { slope: 0, percentChange: 0, direction: "flat" as const, avgVal: 0, maxVal: 0 };
  }
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2 = 0;
  let maxVal = 0;

  for (let i = 0; i < n; i++) {
    const y = values[i] || 0;
    sumX += i;
    sumY += y;
    sumXY += i * y;
    sumX2 += i * i;
    if (y > maxVal) maxVal = y;
  }

  const avgVal = Math.round((sumY / n) * 10) / 10;
  const denom = n * sumX2 - sumX * sumX;
  const slope = n < 2 || denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
  const intercept = n < 2 ? sumY / n : (sumY - slope * sumX) / n;
  const startVal = intercept;
  const endVal = slope * (n - 1) + intercept;
  const percentChange =
    Math.abs(startVal) > 0.001
      ? Math.round(((endVal - startVal) / Math.abs(startVal)) * 1000) / 10
      : 0;
  const direction: "up" | "down" | "flat" =
    percentChange > 0.5 ? "up" : percentChange < -0.5 ? "down" : "flat";

  return { slope, percentChange, direction, avgVal, maxVal };
}

export const SheHazardBreakdownCharts: React.FC<SheHazardBreakdownChartsProps> = ({
  hazards,
  timeGranularity,
  showTrendline,
}) => {
  const [posMode, setPosMode] = useState<"all" | "latest">("all");
  const [selectedDept, setSelectedDept] = useState<string>("ALL");

  // Available departments list for dropdown
  const availableDepts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const h of hazards) {
      const dept = normalizeDeptName(h.departemenPelapor || h.reporterDept);
      counts.set(dept, (counts.get(dept) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [hazards]);

  const activeDept =
    selectedDept === "ALL" || availableDepts.includes(selectedDept) ? selectedDept : "ALL";

  // -----------------------------------------------------------------------
  // 1. Tren Pelaporan Hazard (KTA & TTA) By Department
  // -----------------------------------------------------------------------
  const { deptChartData, deptKeys, deptTrend, deptClosedPct } = useMemo(() => {
    const periodMap = new Map<
      string,
      {
        sortKey: string;
        label: string;
        total: number;
        kta: number;
        tta: number;
        closed: number;
        depts: Record<string, number>;
      }
    >();
    const deptTotals = new Map<string, number>();
    let scopedTotal = 0;
    let totalClosed = 0;

    for (const h of hazards) {
      const dept = normalizeDeptName(h.departemenPelapor || h.reporterDept);
      if (activeDept !== "ALL" && dept !== activeDept) continue;

      const rawDate = h.tanggalPelaporan || h.date || "";
      const pInfo =
        timeGranularity === "weekly" ? getIsoWeekInfo(rawDate) : getMonthInfo(rawDate);
      if (!pInfo) continue;

      scopedTotal++;
      deptTotals.set(dept, (deptTotals.get(dept) || 0) + 1);

      const isClosed = h.statusGForm === "CLOSE" || h.status === "Closed";
      if (isClosed) totalClosed++;

      const isKta = (h.jenisPelaporan || (h.category === "Unsafe Action" ? "TTA" : "KTA")) === "KTA";

      let bucket = periodMap.get(pInfo.sortKey);
      if (!bucket) {
        bucket = {
          sortKey: pInfo.sortKey,
          label: pInfo.label,
          total: 0,
          kta: 0,
          tta: 0,
          closed: 0,
          depts: {},
        };
        periodMap.set(pInfo.sortKey, bucket);
      }
      bucket.total += 1;
      if (isKta) bucket.kta += 1;
      else bucket.tta += 1;
      if (isClosed) bucket.closed += 1;
      bucket.depts[dept] = (bucket.depts[dept] || 0) + 1;
    }

    const sortedPeriods = Array.from(periodMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(timeGranularity === "weekly" ? -8 : -6);

    const topDepts = Array.from(deptTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name]) => name);

    const rows = sortedPeriods.map((p) => {
      const row: Record<string, any> = {
        period: p.label,
        sortKey: p.sortKey,
        total: p.total,
        kta: p.kta,
        tta: p.tta,
        closed: p.closed,
      };
      for (const d of topDepts) {
        row[d] = p.depts[d] || 0;
      }
      return row;
    });

    const trend = computeSimpleTrend(rows.map((r) => r.total));
    const rowsWithTrend = rows.map((r, i) => ({
      ...r,
      trendline:
        rows.length > 1
          ? Math.max(
              0,
              Math.round((trend.avgVal + trend.slope * (i - (rows.length - 1) / 2)) * 10) / 10
            )
          : r.total,
    }));

    const closedPct = scopedTotal > 0 ? Math.round((totalClosed / scopedTotal) * 100) : 0;

    return {
      deptChartData: rowsWithTrend,
      deptKeys: topDepts,
      deptTrend: trend,
      deptClosedPct: closedPct,
    };
  }, [hazards, timeGranularity, activeDept]);

  // -----------------------------------------------------------------------
  // 2. Tren Pelaporan Hazard (KTA & TTA) By Position
  // -----------------------------------------------------------------------
  const { posChartData, posStats, latestPeriodLabel } = useMemo(() => {
    // Find latest period key if posMode === "latest"
    let latestSortKey = "";
    let latestLabel = "Semua Periode";
    const datedHazards = hazards.map((h) => {
      const rawDate = h.tanggalPelaporan || h.date || "";
      const pInfo =
        timeGranularity === "weekly" ? getIsoWeekInfo(rawDate) : getMonthInfo(rawDate);
      if (pInfo && pInfo.sortKey > latestSortKey) {
        latestSortKey = pInfo.sortKey;
        latestLabel = pInfo.label;
      }
      return { h, pInfo };
    });

    const posMap = new Map<
      string,
      { position: string; count: number; kta: number; tta: number; closed: number }
    >();

    let scopedCount = 0;
    let scopedClosed = 0;

    for (const { h, pInfo } of datedHazards) {
      if (posMode === "latest" && latestSortKey && pInfo?.sortKey !== latestSortKey) {
        continue;
      }
      scopedCount++;
      const isClosed = h.statusGForm === "CLOSE" || h.status === "Closed";
      if (isClosed) scopedClosed++;

      const pos = normalizePositionName(h.jabatanPelapor || h.reporterJobTitle);
      const isKta = (h.jenisPelaporan || (h.category === "Unsafe Action" ? "TTA" : "KTA")) === "KTA";

      const existing = posMap.get(pos);
      if (existing) {
        existing.count += 1;
        if (isKta) existing.kta += 1;
        else existing.tta += 1;
        if (isClosed) existing.closed += 1;
      } else {
        posMap.set(pos, {
          position: pos,
          count: 1,
          kta: isKta ? 1 : 0,
          tta: isKta ? 0 : 1,
          closed: isClosed ? 1 : 0,
        });
      }
    }

    const sortedPositions = Array.from(posMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 18);

    const trend = computeSimpleTrend(sortedPositions.map((p) => p.count));
    const closedPct = scopedCount > 0 ? Math.round((scopedClosed / scopedCount) * 100) : 0;

    return {
      posChartData: sortedPositions,
      posStats: {
        avgVal: trend.avgVal,
        maxVal: trend.maxVal,
        closedPct,
        totalPositions: posMap.size,
        slope: trend.slope,
        direction: trend.direction,
        percentChange: trend.percentChange,
      },
      latestPeriodLabel: posMode === "latest" ? latestLabel : "Semua Periode",
    };
  }, [hazards, timeGranularity, posMode]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* LEFT CARD: Tren Pelaporan Hazard (KTA & TTA) By Department */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 flex flex-col justify-between space-y-3">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-orange-100 text-[#e95623]">
                <AlertTriangle size={15} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  Tren Pelaporan Hazard (KTA &amp; TTA) By Department
                </h3>
                <p className="text-[10.5px] text-slate-500">
                  Distribusi volume temuan bahaya per departemen ({timeGranularity === "weekly" ? "Mingguan" : "Bulanan"})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                aria-label="Pilih Departemen"
                className="px-2.5 py-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white text-[11px] font-bold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-[#e95623]/30 cursor-pointer"
              >
                <option value="ALL">Semua Departemen</option>
                {availableDepts.map((dept) => (
                  <option key={dept} value={dept}>
                    Dept: {dept}
                  </option>
                ))}
              </select>

              {showTrendline && (
                <div
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-black border flex items-center gap-1 ${
                    deptTrend.direction === "down"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : deptTrend.direction === "up"
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  {deptTrend.direction === "down" ? (
                    <>
                      <TrendingDown size={13} className="text-emerald-600" />
                      <span>Tren Turun {Math.abs(deptTrend.percentChange)}%</span>
                    </>
                  ) : deptTrend.direction === "up" ? (
                    <>
                      <TrendingUp size={13} className="text-rose-600" />
                      <span>Tren Naik +{deptTrend.percentChange}%</span>
                    </>
                  ) : (
                    <span>Tren Stabil (0%)</span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="w-full h-72 mt-3">
            {deptChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada data pelaporan hazard per departemen.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={deptChartData}
                  margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 10.5, fill: "#475569", fontWeight: 600 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748b" }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "12px",
                      fontSize: "11px",
                      color: "#fff",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "6px" }} iconType="square" />
                  {activeDept === "ALL" ? (
                    deptKeys.map((dept, idx) => (
                      <Bar
                        key={dept}
                        dataKey={dept}
                        name={dept}
                        fill={DEPT_COLORS[dept] || FALLBACK_COLORS[idx % FALLBACK_COLORS.length]}
                        radius={[3, 3, 0, 0]}
                        maxBarSize={22}
                      />
                    ))
                  ) : (
                    <>
                      <Bar
                        dataKey="kta"
                        name="KTA"
                        fill="#e95623"
                        stackId="deptStack"
                        radius={[0, 0, 0, 0]}
                        maxBarSize={32}
                      />
                      <Bar
                        dataKey="tta"
                        name="TTA"
                        fill="#f59e0b"
                        stackId="deptStack"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={32}
                      />
                      <Line
                        type="monotone"
                        dataKey="closed"
                        name="Closed / Selesai"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: "#10b981" }}
                      />
                    </>
                  )}
                  {showTrendline && (
                    <Line
                      type="linear"
                      dataKey="trendline"
                      name="Tren Total"
                      stroke="#dc2626"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Bottom Metrics Pill */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-[10.5px]">
          <div className="p-2 rounded-lg bg-slate-50/70 border border-slate-100">
            <span className="text-slate-400 block font-medium">Rata-rata / Periode</span>
            <span className="font-mono font-black text-slate-800 text-xs">
              {deptTrend.avgVal.toLocaleString("id-ID")} Lap
            </span>
          </div>
          <div className="p-2 rounded-lg bg-slate-50/70 border border-slate-100">
            <span className="text-slate-400 block font-medium">Puncak Tertinggi</span>
            <span className="font-mono font-black text-[#e95623] text-xs">
              {deptTrend.maxVal.toLocaleString("id-ID")} Lap
            </span>
          </div>
          <div className="p-2 rounded-lg bg-slate-50/70 border border-slate-100">
            <span className="text-slate-400 block font-medium">Penyelesaian</span>
            <span className="font-mono font-black text-emerald-600 text-xs">
              {deptClosedPct}% Selesai
            </span>
          </div>
          <div className="p-2 rounded-lg bg-slate-50/70 border border-slate-100">
            <span className="text-slate-400 block font-medium">Slope Garis Tren</span>
            <span className="font-mono font-black text-slate-700 text-xs">
              m = {deptTrend.slope.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT CARD: Tren Pelaporan Hazard (KTA & TTA) By Position */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 flex flex-col justify-between space-y-3">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-sky-100 text-sky-600">
                <ClipboardList size={15} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  Tren Pelaporan Hazard (KTA &amp; TTA) By Position
                </h3>
                <p className="text-[10.5px] text-slate-500">
                  Sebaran pelaporan KTA &amp; TTA berdasarkan jabatan pelapor
                </p>
              </div>
            </div>

            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setPosMode("all")}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  posMode === "all"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setPosMode("latest")}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  posMode === "latest"
                    ? "bg-sky-600 text-white shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Terbaru
              </button>
            </div>
          </div>

          <div className="w-full h-72 mt-3">
            {posChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada data pelaporan hazard per jabatan.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={posChartData}
                  margin={{ top: 10, right: 10, left: -15, bottom: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="position"
                    tick={{ fontSize: 9.5, fill: "#475569" }}
                    angle={-35}
                    textAnchor="end"
                    height={70}
                    interval={0}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748b" }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "12px",
                      fontSize: "11px",
                      color: "#fff",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "2px" }} iconType="square" />
                  <Bar
                    dataKey="count"
                    name={latestPeriodLabel}
                    fill="#3b82f6"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Bottom Metrics Pill */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-[10.5px]">
          <div className="p-2 rounded-lg bg-slate-50/70 border border-slate-100">
            <span className="text-slate-400 block font-medium">Rata-rata / Jabatan</span>
            <span className="font-mono font-black text-slate-800 text-xs">
              {posStats.avgVal.toLocaleString("id-ID")} Lap
            </span>
          </div>
          <div className="p-2 rounded-lg bg-slate-50/70 border border-slate-100">
            <span className="text-slate-400 block font-medium">Puncak Tertinggi</span>
            <span className="font-mono font-black text-sky-600 text-xs">
              {posStats.maxVal.toLocaleString("id-ID")} Lap
            </span>
          </div>
          <div className="p-2 rounded-lg bg-slate-50/70 border border-slate-100">
            <span className="text-slate-400 block font-medium">Penyelesaian</span>
            <span className="font-mono font-black text-emerald-600 text-xs">
              {posStats.closedPct}% Selesai
            </span>
          </div>
          <div className="p-2 rounded-lg bg-slate-50/70 border border-slate-100">
            <span className="text-slate-400 block font-medium">Jabatan Aktif</span>
            <span className="font-mono font-black text-slate-700 text-xs">
              {posStats.totalPositions} Posisi
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
