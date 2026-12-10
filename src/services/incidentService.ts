"use client";

import { API_BASE_URL } from "./apiConfig";

export const INCIDENT_CATEGORIES = [
  "Near Miss",
  "Property Damage",
  "First Aid (FAI)",
  "Medical Treatment (MTI)",
  "LTI",
  "Traffic",
  "Environmental",
  "Fatality",
] as const;

export const INCIDENT_SEVERITIES = [
  "Ringan",
  "Sedang",
  "Berat",
  "Kritis",
] as const;

export const INCIDENT_DEPARTMENTS = [
  "Operation",
  "Production",
  "Plant",
  "HSE",
  "HRGA",
  "Logistic",
  "Engineering",
  "Finance",
  "Kontraktor",
] as const;

export const INCIDENT_STATUSES = ["OPEN", "INVESTIGASI", "CLOSE"] as const;

export interface IncidentReportItem {
  id: string;
  incidentNumber: string;
  jobSite: "MuaraPahu" | "Senyiur" | string;
  tanggalKejadian: string;
  waktuKejadian?: string | null;
  shift?: string | null;
  lokasiKejadian: string;
  detailLokasi?: string | null;
  kategoriInsiden: string;
  tingkatKeparahan: string;
  judulInsiden: string;
  kronologiKejadian: string;
  korbanTerlibat?: string | null;
  unitTerlibat?: string | null;
  departemenTerkait?: string | null;
  namaPelapor: string;
  nrpPelapor?: string | null;
  akarMasalah?: string | null;
  penyebabLangsung?: string | null;
  penyebabTidakLangsung?: string | null;
  tindakanSegera?: string | null;
  tindakanPerbaikan?: string | null;
  picPerbaikan?: string | null;
  targetSelesai?: string | null;
  tanggalSelesai?: string | null;
  status: "OPEN" | "INVESTIGASI" | "CLOSE" | string;
  dokumentasi?: string | null;
  dokumentasiPerbaikan?: string | null;
  kerugianEstimasi?: string | null;
  totalCost?: number;
  hariKerjaHilang?: number;
  createdAt: string;
  updatedAt?: string;
}

export const incidentService = {
  async getAll(site: "MuaraPahu" | "Senyiur" | "ALL" = "ALL"): Promise<IncidentReportItem[]> {
    const query = site !== "ALL" ? `?site=${encodeURIComponent(site)}` : "";
    const res = await fetch(`${API_BASE_URL}/she/incidents${query}`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `Gagal mengambil data Incident Report (HTTP ${res.status})`);
    }
    return Array.isArray(json.data) ? json.data : [];
  },

  async create(payload: Partial<IncidentReportItem>): Promise<IncidentReportItem> {
    const res = await fetch(`${API_BASE_URL}/she/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.data) {
      throw new Error(json?.error || `Gagal menyimpan Incident Report (HTTP ${res.status})`);
    }
    return json.data;
  },

  async update(id: string, payload: Partial<IncidentReportItem>): Promise<IncidentReportItem> {
    const res = await fetch(`${API_BASE_URL}/she/incidents/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.data) {
      throw new Error(json?.error || `Gagal memperbarui Incident Report (HTTP ${res.status})`);
    }
    return json.data;
  },

  async remove(id: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/she/incidents/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `Gagal menghapus Incident Report (HTTP ${res.status})`);
    }
  },
};
