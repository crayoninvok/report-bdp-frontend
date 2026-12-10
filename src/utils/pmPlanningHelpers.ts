"use client";

import * as XLSX from "xlsx";
import { MasterUnit, PeriodicInspectionItem } from "../services/plantService";

export const MIDLIFE_KEYS = ["ALT", "STM", "TUR", "WTP"] as const;
export type MidlifeKey = (typeof MIDLIFE_KEYS)[number];

export const OVERHAUL_KEYS = [
  "ENGINE",
  "TM",
  "DIFF_CT",
  "DIFF_RR",
  "FD_FR_LH",
  "FD_FR_RH",
  "FD_RR_LH",
  "FD_RR_RH",
  "TYRE",
] as const;
export type OverhaulKey = (typeof OVERHAUL_KEYS)[number];

export const OVERHAUL_LABELS: Record<OverhaulKey, string> = {
  ENGINE: "ENGINE",
  TM: "T/M",
  DIFF_CT: "DIFF CT",
  DIFF_RR: "DIFF RR",
  FD_FR_LH: "FD FR LH",
  FD_FR_RH: "FD FR RH",
  FD_RR_LH: "FD RR LH",
  FD_RR_RH: "FD RR RH",
  TYRE: "TYRE",
};

export interface PlanningManualEntry {
  midlife?: Partial<Record<MidlifeKey, number>>;
  overhaul?: Partial<Record<OverhaulKey, number>>;
  schBdEst?: number | null;
  unschBdEst?: number | null;
  remark?: string;
}

export type PlanningManualMap = Record<string, PlanningManualEntry>;

export interface PlanningRow {
  key: string;
  egiModel: string;
  egiClass: string;
  pop: number;
  ps1: number;
  ps2: number;
  ps3: number;
  ps4: number;
  midlife: Record<MidlifeKey, number>;
  overhaul: Record<OverhaulKey, number>;
  schBdEst: number;
  unschBdEst: number;
  totalBd: number;
  mohh: number;
  planPa: number;
  remark: string;
}

export function getPlanningStorageKey(
  mode: "weekly" | "monthly",
  site: string,
  periodKey: string
): string {
  return `bdp_pm_planning_${mode}_${site}_${periodKey}`;
}

export function loadPlanningManualMap(
  mode: "weekly" | "monthly",
  site: string,
  periodKey: string
): PlanningManualMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(getPlanningStorageKey(mode, site, periodKey));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function savePlanningManualMap(
  mode: "weekly" | "monthly",
  site: string,
  periodKey: string,
  map: PlanningManualMap
): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(getPlanningStorageKey(mode, site, periodKey), JSON.stringify(map));
  } catch {}
}

function classifyPsBucket(serviceType?: string): "ps1" | "ps2" | "ps3" | "ps4" | null {
  const s = (serviceType || "").toUpperCase();
  if (!s) return null;
  if (s.includes("PS 1") || s.includes("PS1") || s.includes("250")) return "ps1";
  if (s.includes("PS 2") || s.includes("PS2") || s.includes("500")) return "ps2";
  if (s.includes("PS 3") || s.includes("PS3") || s.includes("1000")) return "ps3";
  if (s.includes("PS 4") || s.includes("PS4") || s.includes("2000") || s.includes("4000")) {
    return "ps4";
  }
  return "ps1";
}

export function buildPlanningRows(params: {
  masterUnits: MasterUnit[];
  items: PeriodicInspectionItem[];
  selectedSite: string;
  periodDays: number;
  manualMap: PlanningManualMap;
}): { rows: PlanningRow[]; totals: Omit<PlanningRow, "key" | "egiModel" | "egiClass" | "remark"> } {
  const { masterUnits, items, selectedSite, periodDays, manualMap } = params;

  const siteUnits = masterUnits.filter((u) => {
    if (!selectedSite || selectedSite === "ALL") return true;
    return (u.jobSite || "").toLowerCase() === selectedSite.toLowerCase();
  });

  const unitToModel = new Map<string, string>();
  const modelGroups = new Map<string, { egiModel: string; egiClass: string; pop: number }>();

  for (const u of siteUnits) {
    const egiModel = (u.model || u.brand || "OTHER").trim().toUpperCase();
    const egiClass = (u.category || "UNIT").trim().toUpperCase();
    const key = `${egiModel}__${egiClass}`;
    unitToModel.set((u.unitCode || "").trim().toUpperCase(), key);

    const existing = modelGroups.get(key);
    if (existing) {
      existing.pop += 1;
    } else {
      modelGroups.set(key, { egiModel, egiClass, pop: 1 });
    }
  }

  // Count PS1..PS4 from Daily Planning items
  const psCounts = new Map<string, { ps1: number; ps2: number; ps3: number; ps4: number }>();
  for (const item of items) {
    const code = (item.unitCode || "").trim().toUpperCase();
    let key = unitToModel.get(code);
    if (!key) {
      const fallbackModel = (item.category || "OTHER").trim().toUpperCase();
      key = `${fallbackModel}__${fallbackModel}`;
      if (!modelGroups.has(key)) {
        modelGroups.set(key, { egiModel: fallbackModel, egiClass: fallbackModel, pop: 1 });
      }
    }
    const bucket = classifyPsBucket(item.serviceType);
    if (!bucket) continue;
    const prev = psCounts.get(key) || { ps1: 0, ps2: 0, ps3: 0, ps4: 0 };
    prev[bucket] += 1;
    psCounts.set(key, prev);
  }

  const rows: PlanningRow[] = [];
  const sortedGroups = Array.from(modelGroups.entries()).sort((a, b) => b[1].pop - a[1].pop);

  for (const [key, grp] of sortedGroups) {
    const ps = psCounts.get(key) || { ps1: 0, ps2: 0, ps3: 0, ps4: 0 };
    const manual = manualMap[key] || {};

    const midlife: Record<MidlifeKey, number> = {
      ALT: Number(manual.midlife?.ALT) || 0,
      STM: Number(manual.midlife?.STM) || 0,
      TUR: Number(manual.midlife?.TUR) || 0,
      WTP: Number(manual.midlife?.WTP) || 0,
    };

    const overhaul: Record<OverhaulKey, number> = {
      ENGINE: Number(manual.overhaul?.ENGINE) || 0,
      TM: Number(manual.overhaul?.TM) || 0,
      DIFF_CT: Number(manual.overhaul?.DIFF_CT) || 0,
      DIFF_RR: Number(manual.overhaul?.DIFF_RR) || 0,
      FD_FR_LH: Number(manual.overhaul?.FD_FR_LH) || 0,
      FD_FR_RH: Number(manual.overhaul?.FD_FR_RH) || 0,
      FD_RR_LH: Number(manual.overhaul?.FD_RR_LH) || 0,
      FD_RR_RH: Number(manual.overhaul?.FD_RR_RH) || 0,
      TYRE: Number(manual.overhaul?.TYRE) || 0,
    };

    // Default scheduled B/D estimate: 3h per service + 12h per midlife + 24h per overhaul (editable)
    const defaultSch =
      (ps.ps1 + ps.ps2 + ps.ps3 + ps.ps4) * 3 +
      (midlife.ALT + midlife.STM + midlife.TUR + midlife.WTP) * 12 +
      (overhaul.ENGINE +
        overhaul.TM +
        overhaul.DIFF_CT +
        overhaul.DIFF_RR +
        overhaul.FD_FR_LH +
        overhaul.FD_FR_RH +
        overhaul.FD_RR_LH +
        overhaul.FD_RR_RH) *
        24 +
      overhaul.TYRE * 4;

    const schBdEst =
      manual.schBdEst !== undefined && manual.schBdEst !== null
        ? Number(manual.schBdEst)
        : defaultSch;
    const unschBdEst =
      manual.unschBdEst !== undefined && manual.unschBdEst !== null
        ? Number(manual.unschBdEst)
        : Number((grp.pop * 1.5).toFixed(2));
    const totalBd = Number((schBdEst + unschBdEst).toFixed(2));
    const mohh = grp.pop * 24 * Math.max(1, periodDays);
    const planPa = mohh > 0 ? Number((((mohh - totalBd) / mohh) * 100).toFixed(2)) : 100;

    rows.push({
      key,
      egiModel: grp.egiModel,
      egiClass: grp.egiClass,
      pop: grp.pop,
      ps1: ps.ps1,
      ps2: ps.ps2,
      ps3: ps.ps3,
      ps4: ps.ps4,
      midlife,
      overhaul,
      schBdEst,
      unschBdEst,
      totalBd,
      mohh,
      planPa,
      remark: manual.remark || "",
    });
  }

  const totalsMidlife: Record<MidlifeKey, number> = { ALT: 0, STM: 0, TUR: 0, WTP: 0 };
  const totalsOverhaul: Record<OverhaulKey, number> = {
    ENGINE: 0,
    TM: 0,
    DIFF_CT: 0,
    DIFF_RR: 0,
    FD_FR_LH: 0,
    FD_FR_RH: 0,
    FD_RR_LH: 0,
    FD_RR_RH: 0,
    TYRE: 0,
  };

  let pop = 0;
  let ps1 = 0;
  let ps2 = 0;
  let ps3 = 0;
  let ps4 = 0;
  let schBdEst = 0;
  let unschBdEst = 0;
  let totalBd = 0;
  let mohh = 0;

  for (const r of rows) {
    pop += r.pop;
    ps1 += r.ps1;
    ps2 += r.ps2;
    ps3 += r.ps3;
    ps4 += r.ps4;
    MIDLIFE_KEYS.forEach((k) => {
      totalsMidlife[k] += r.midlife[k];
    });
    OVERHAUL_KEYS.forEach((k) => {
      totalsOverhaul[k] += r.overhaul[k];
    });
    schBdEst += r.schBdEst;
    unschBdEst += r.unschBdEst;
    totalBd += r.totalBd;
    mohh += r.mohh;
  }

  const planPa = mohh > 0 ? Number((((mohh - totalBd) / mohh) * 100).toFixed(2)) : 100;

  return {
    rows,
    totals: {
      pop,
      ps1,
      ps2,
      ps3,
      ps4,
      midlife: totalsMidlife,
      overhaul: totalsOverhaul,
      schBdEst: Number(schBdEst.toFixed(2)),
      unschBdEst: Number(unschBdEst.toFixed(2)),
      totalBd: Number(totalBd.toFixed(2)),
      mohh,
      planPa,
    },
  };
}

export function buildPlanningWorksheet(params: {
  mode: "weekly" | "monthly";
  selectedSite: string;
  periodLabel: string;
  rows: PlanningRow[];
  totals: Omit<PlanningRow, "key" | "egiModel" | "egiClass" | "remark">;
}): XLSX.WorkSheet {
  const { mode, selectedSite, periodLabel, rows, totals } = params;
  const title =
    mode === "weekly"
      ? "Periodic Service - Weekly Planning Maintenance"
      : "Periodic Service - Monthly Planning Maintenance";
  const siteLabel =
    selectedSite === "Senyiur"
      ? "SENYIUR"
      : selectedSite === "MuaraPahu"
      ? "MUARA PAHU"
      : "ALL SITE";

  const aoa: (string | number)[][] = [
    [title, "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
    [
      `PT BATARA DHARMA PERSADA • PLANT & MAINTENANCE DEPARTMENT - ${siteLabel}`,
      "",
      "",
      "",
      `Periode: ${periodLabel}`,
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "Plan PA = (MOHH - Total BD) / MOHH",
    ],
    [],
    [
      "NO",
      "EGI MODEL",
      "EGI CLASS",
      "POP",
      "SERVICE*",
      "",
      "",
      "",
      "MIDLIFE",
      "",
      "",
      "",
      "OVERHAUL",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "Sch B/D est",
      "Unsch B/D est",
      "Total B/D",
      "PLAN PA",
      "REMARK",
    ],
    [
      "",
      "",
      "",
      "",
      "PS 1",
      "PS 2",
      "PS 3",
      "PS 4",
      "ALT",
      "STM",
      "TUR",
      "WTP",
      "ENGINE",
      "T/M",
      "DIFF CT",
      "DIFF RR",
      "FD FR LH",
      "FD FR RH",
      "FD RR LH",
      "FD RR RH",
      "TYRE",
      "",
      "",
      "",
      "",
      "",
    ],
  ];

  rows.forEach((r, idx) => {
    aoa.push([
      idx + 1,
      r.egiModel,
      r.egiClass,
      r.pop,
      r.ps1,
      r.ps2,
      r.ps3,
      r.ps4,
      r.midlife.ALT,
      r.midlife.STM,
      r.midlife.TUR,
      r.midlife.WTP,
      r.overhaul.ENGINE,
      r.overhaul.TM,
      r.overhaul.DIFF_CT,
      r.overhaul.DIFF_RR,
      r.overhaul.FD_FR_LH,
      r.overhaul.FD_FR_RH,
      r.overhaul.FD_RR_LH,
      r.overhaul.FD_RR_RH,
      r.overhaul.TYRE,
      r.schBdEst,
      r.unschBdEst,
      r.totalBd,
      `${r.planPa.toFixed(2)}%`,
      r.remark || "",
    ]);
  });

  aoa.push([
    "TOTAL",
    "",
    "",
    totals.pop,
    totals.ps1,
    totals.ps2,
    totals.ps3,
    totals.ps4,
    totals.midlife.ALT,
    totals.midlife.STM,
    totals.midlife.TUR,
    totals.midlife.WTP,
    totals.overhaul.ENGINE,
    totals.overhaul.TM,
    totals.overhaul.DIFF_CT,
    totals.overhaul.DIFF_RR,
    totals.overhaul.FD_FR_LH,
    totals.overhaul.FD_FR_RH,
    totals.overhaul.FD_RR_LH,
    totals.overhaul.FD_RR_RH,
    totals.overhaul.TYRE,
    totals.schBdEst,
    totals.unschBdEst,
    totals.totalBd,
    `${totals.planPa.toFixed(2)}%`,
    "",
  ]);

  aoa.push([]);
  aoa.push([
    `${siteLabel}, ${new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })}`,
  ]);
  aoa.push([
    "Dibuat Oleh :",
    "",
    "",
    "Disetujui Oleh :",
    "",
    "",
    "Disetujui Oleh :",
    "",
    "",
    "Disetujui Oleh :",
    "",
    "",
    "Diketahui Oleh :",
    "",
    "",
    "Diketahui Oleh :",
  ]);
  aoa.push([]);
  aoa.push([
    "Maintenance Planner",
    "",
    "",
    "Maintenance Superintendent",
    "",
    "",
    "Logistic Superintendent",
    "",
    "",
    "Production Superintendent",
    "",
    "",
    "Deputy Project Manager",
    "",
    "",
    "Project Manager",
  ]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!merges"] = [
    { s: { r: 3, c: 4 }, e: { r: 3, c: 7 } }, // SERVICE*
    { s: { r: 3, c: 8 }, e: { r: 3, c: 11 } }, // MIDLIFE
    { s: { r: 3, c: 12 }, e: { r: 3, c: 20 } }, // OVERHAUL
  ];
  ws["!cols"] = [
    { wch: 5 },
    { wch: 20 },
    { wch: 16 },
    { wch: 6 },
    ...Array(17).fill({ wch: 8 }),
    { wch: 11 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 28 },
  ];
  return ws;
}
