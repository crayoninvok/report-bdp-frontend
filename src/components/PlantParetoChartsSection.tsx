"use client";

import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  LabelList,
  Cell,
} from "recharts";
import { BarChart2, Wrench } from "lucide-react";
import { PlantBreakdownParetoData } from "../services/plantService";

interface PlantParetoChartsSectionProps {
  pareto?: PlantBreakdownParetoData | null;
}

const HOURS_BAR_COLORS = [
  "#3730a3", // #1 deep indigo
  "#4338ca", // #2 indigo
  "#3b5bdb", // #3 royal blue
  "#2563eb", // #4 blue
  "#0284c7", // #5 sky-blue
  "#0ea5e9", // #6 bright blue
  "#2294e6", // #7 azure
  "#0ea5e9", // #8 sky
  "#0284c7", // #9 cerulean
];

const FREQ_BAR_COLORS = [
  "#0d9488", // #1 teal
  "#5b7890", // #2 slate blue
  "#0d9488", // #3 teal
  "#0f766e", // #4 dark teal
  "#0d9488", // #5 teal
  "#5b7890", // #6 slate blue
  "#5b7890", // #7 slate blue
  "#647d94", // #8 muted blue
  "#647d94", // #9 muted blue
];

export const PlantParetoChartsSection: React.FC<PlantParetoChartsSectionProps> = ({
  pareto,
}) => {
  const { hoursData, freqData, totalHours, totalFrequency } = useMemo(() => {
    const byHours = pareto?.byHours || [];
    const byFrequency = pareto?.byFrequency || [];
    const tHours = pareto?.totalHours || 0;
    const tFreq = pareto?.totalFrequency || 0;

    let cumHours = 0;
    const hRows = byHours.map((item, idx) => {
      cumHours += item.durationHours;
      const cumPct =
        tHours > 0 ? Math.min(100, Math.round((cumHours / tHours) * 1000) / 10) : 0;
      return {
        component: item.component,
        value: Number(item.durationHours.toFixed(1)),
        valueLabel: item.durationHours.toFixed(1),
        frequency: item.frequency,
        pctIndividual: item.percentageHours,
        cumPct,
        cumPctLabel: `${cumPct.toFixed(1)}%`,
        color: HOURS_BAR_COLORS[idx % HOURS_BAR_COLORS.length],
      };
    });

    let cumFreq = 0;
    const fRows = byFrequency.map((item, idx) => {
      cumFreq += item.frequency;
      const cumPct =
        tFreq > 0 ? Math.min(100, Math.round((cumFreq / tFreq) * 1000) / 10) : 0;
      return {
        component: item.component,
        value: item.frequency,
        valueLabel: String(item.frequency),
        durationHours: Number(item.durationHours.toFixed(1)),
        pctIndividual: item.percentageFreq,
        cumPct,
        cumPctLabel: `${cumPct.toFixed(1)}%`,
        color: FREQ_BAR_COLORS[idx % FREQ_BAR_COLORS.length],
      };
    });

    return {
      hoursData: hRows,
      freqData: fRows,
      totalHours: tHours,
      totalFrequency: tFreq,
    };
  }, [pareto]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* LEFT CARD: Pareto Breakdown by Hours */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
              <Wrench size={15} />
            </div>
            <h4 className="text-xs sm:text-sm font-black text-slate-900 tracking-tight">
              Pareto Breakdown by Hours
            </h4>
          </div>
          <div className="px-3 py-1 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-mono font-black">
            {totalHours.toLocaleString("id-ID", {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}{" "}
            Jam Total
          </div>
        </div>

        <div className="w-full h-80">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <ComposedChart
              data={hoursData}
              margin={{ top: 24, right: 16, left: 6, bottom: 28 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="component"
                interval={0}
                angle={-38}
                textAnchor="end"
                height={58}
                tick={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                axisLine={{ stroke: "#e2e8f0" }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: "#475569" }}
                axisLine={false}
                tickLine={false}
                label={{
                  value: "Hours",
                  angle: -90,
                  position: "insideLeft",
                  style: { fontSize: 11, fontWeight: 700, fill: "#334155" },
                }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 100]}
                ticks={[0, 20, 40, 60, 80, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 11, fill: "#475569" }}
                axisLine={false}
                tickLine={false}
                label={{
                  value: "Cumulative %",
                  angle: 90,
                  position: "insideRight",
                  style: { fontSize: 11, fontWeight: 700, fill: "#334155" },
                }}
              />
              <ReferenceLine
                yAxisId="right"
                y={80}
                stroke="#0f172a"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const row = payload[0].payload;
                    return (
                      <div className="bg-slate-900/95 text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-45">
                        <div className="font-black text-sky-300 border-b border-slate-700 pb-1">
                          {row.component} System
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-300">Durasi Downtime:</span>
                          <span className="font-mono font-bold text-amber-300">
                            {row.value.toLocaleString("id-ID")} Jam
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-300">Jumlah Kasus:</span>
                          <span className="font-bold text-white">{row.frequency} Kasus</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-300">Kontribusi:</span>
                          <span className="font-bold text-blue-300">{row.pctIndividual}%</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-800">
                          <span className="text-slate-300">Kumulatif %:</span>
                          <span className="font-mono font-black text-rose-300">{row.cumPctLabel}</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="value"
                radius={[4, 4, 0, 0]}
                maxBarSize={42}
                name="Bar (Nilai)"
              >
                {hoursData.map((entry) => (
                  <Cell key={entry.component} fill={entry.color} />
                ))}
                <LabelList
                  dataKey="valueLabel"
                  position="top"
                  style={{ fontSize: 10, fontWeight: 700, fill: "#1e293b" }}
                />
              </Bar>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="cumPct"
                stroke="#c85a40"
                strokeWidth={2}
                dot={{ r: 4, fill: "#c85a40", stroke: "#c85a40" }}
                activeDot={{ r: 6 }}
                name="Line (Kumulatif %)"
              >
                <LabelList
                  dataKey="cumPctLabel"
                  position="top"
                  offset={8}
                  style={{ fontSize: 10, fontWeight: 700, fill: "#1e293b" }}
                />
              </Line>
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Custom Legend matching screenshot */}
        <div className="flex items-center justify-center gap-5 pt-1 text-xs font-bold text-slate-700">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#3730a3] inline-block" />
            <span>Bar (Nilai)</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-flex items-center">
              <span className="w-3.5 h-0.5 bg-[#c85a40] inline-block" />
              <span className="w-2 h-2 rounded-full bg-[#c85a40] -ml-2 inline-block" />
              <span className="w-1.5 h-0.5 bg-[#c85a40] inline-block" />
            </span>
            <span>Line (Kumulatif %)</span>
          </span>
        </div>
      </div>

      {/* RIGHT CARD: Pareto Breakdown by Frequency */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
              <BarChart2 size={15} />
            </div>
            <h4 className="text-xs sm:text-sm font-black text-slate-900 tracking-tight">
              Pareto Breakdown by Frequency
            </h4>
          </div>
          <div className="px-3 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-mono font-black">
            {totalFrequency} Kasus Total
          </div>
        </div>

        <div className="w-full h-80">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <ComposedChart
              data={freqData}
              margin={{ top: 24, right: 16, left: 6, bottom: 28 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="component"
                interval={0}
                angle={-38}
                textAnchor="end"
                height={58}
                tick={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                axisLine={{ stroke: "#e2e8f0" }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#475569" }}
                axisLine={false}
                tickLine={false}
                label={{
                  value: "Kasus",
                  angle: -90,
                  position: "insideLeft",
                  style: { fontSize: 11, fontWeight: 700, fill: "#334155" },
                }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 100]}
                ticks={[0, 20, 40, 60, 80, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 11, fill: "#475569" }}
                axisLine={false}
                tickLine={false}
                label={{
                  value: "Cumulative %",
                  angle: 90,
                  position: "insideRight",
                  style: { fontSize: 11, fontWeight: 700, fill: "#334155" },
                }}
              />
              <ReferenceLine
                yAxisId="right"
                y={80}
                stroke="#0f172a"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const row = payload[0].payload;
                    return (
                      <div className="bg-slate-900/95 text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-45">
                        <div className="font-black text-teal-300 border-b border-slate-700 pb-1">
                          {row.component} System
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-300">Frekuensi Kasus:</span>
                          <span className="font-mono font-bold text-teal-300">
                            {row.value} Kasus
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-300">Total Downtime:</span>
                          <span className="font-bold text-amber-300">
                            {row.durationHours.toLocaleString("id-ID")} Jam
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-300">Kontribusi:</span>
                          <span className="font-bold text-blue-300">{row.pctIndividual}%</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-800">
                          <span className="text-slate-300">Kumulatif %:</span>
                          <span className="font-mono font-black text-rose-300">{row.cumPctLabel}</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="value"
                radius={[4, 4, 0, 0]}
                maxBarSize={42}
                name="Bar (Nilai)"
              >
                {freqData.map((entry) => (
                  <Cell key={entry.component} fill={entry.color} />
                ))}
                <LabelList
                  dataKey="valueLabel"
                  position="top"
                  style={{ fontSize: 10, fontWeight: 700, fill: "#1e293b" }}
                />
              </Bar>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="cumPct"
                stroke="#c85a40"
                strokeWidth={2}
                dot={{ r: 4, fill: "#c85a40", stroke: "#c85a40" }}
                activeDot={{ r: 6 }}
                name="Line (Kumulatif %)"
              >
                <LabelList
                  dataKey="cumPctLabel"
                  position="top"
                  offset={8}
                  style={{ fontSize: 10, fontWeight: 700, fill: "#1e293b" }}
                />
              </Line>
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Custom Legend matching screenshot */}
        <div className="flex items-center justify-center gap-5 pt-1 text-xs font-bold text-slate-700">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#0d9488] inline-block" />
            <span>Bar (Nilai)</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-flex items-center">
              <span className="w-3.5 h-0.5 bg-[#c85a40] inline-block" />
              <span className="w-2 h-2 rounded-full bg-[#c85a40] -ml-2 inline-block" />
              <span className="w-1.5 h-0.5 bg-[#c85a40] inline-block" />
            </span>
            <span>Line (Kumulatif %)</span>
          </span>
        </div>
      </div>
    </div>
  );
};

export default PlantParetoChartsSection;
