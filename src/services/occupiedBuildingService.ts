"use client";

import { API_BASE_URL } from "./apiConfig";

export interface OccupiedBuildingItem {
  id: string;
  jobSite: "MuaraPahu" | "Senyiur" | string;
  namaBangunan: string;
  kapasitas: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface OccupiedRoomItem {
  id: string;
  jobSite: "MuaraPahu" | "Senyiur" | string;
  noKamar: string;
  noBed: string;
  blokTipe: string;
  kapasitas: number;
  namaKaryawan?: string | null;
  nrp?: string | null;
  departemenJabatan?: string | null;
  statusKaryawan: string;
  tglCheckIn?: string | null;
  rencanaCutiOut?: string | null;
  statusKamar: "Terisi" | "Tidak Terisi" | string;
  readinessRoom: "Ready" | "Not Ready" | string;
  remarkRoom?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface OccupiedRoomPicaItem {
  id: string;
  jobSite: "MuaraPahu" | "Senyiur" | string;
  noKamar: string;
  issue: string;
  activity?: string | null;
  tanggalDilaksanakan?: string | null;
  picture?: string | null;
  status: "Open" | "Close" | string;
  createdAt: string;
  updatedAt?: string;
}

export const occupiedBuildingService = {
  async getRooms(site: "MuaraPahu" | "Senyiur" | "ALL" = "ALL"): Promise<OccupiedRoomItem[]> {
    const query = site !== "ALL" ? `?site=${encodeURIComponent(site)}` : "";
    const res = await fetch(`${API_BASE_URL}/occupied-building/rooms${query}`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `Gagal mengambil data Occupied Room (HTTP ${res.status})`);
    }
    return Array.isArray(json.data) ? json.data : [];
  },

  async createRoom(payload: Partial<OccupiedRoomItem>): Promise<OccupiedRoomItem> {
    const res = await fetch(`${API_BASE_URL}/occupied-building/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.data) {
      throw new Error(json?.error || `Gagal menyimpan data kamar (HTTP ${res.status})`);
    }
    return json.data;
  },

  async updateRoom(id: string, payload: Partial<OccupiedRoomItem>): Promise<OccupiedRoomItem> {
    const res = await fetch(`${API_BASE_URL}/occupied-building/rooms/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.data) {
      throw new Error(json?.error || `Gagal memperbarui data kamar (HTTP ${res.status})`);
    }
    return json.data;
  },

  async deleteRoom(id: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/occupied-building/rooms/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `Gagal menghapus data kamar (HTTP ${res.status})`);
    }
  },

  async getPicas(site: "MuaraPahu" | "Senyiur" | "ALL" = "ALL"): Promise<OccupiedRoomPicaItem[]> {
    const query = site !== "ALL" ? `?site=${encodeURIComponent(site)}` : "";
    const res = await fetch(`${API_BASE_URL}/occupied-building/pica${query}`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `Gagal mengambil data PICA Room (HTTP ${res.status})`);
    }
    return Array.isArray(json.data) ? json.data : [];
  },

  async createPica(payload: Partial<OccupiedRoomPicaItem>): Promise<OccupiedRoomPicaItem> {
    const res = await fetch(`${API_BASE_URL}/occupied-building/pica`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.data) {
      throw new Error(json?.error || `Gagal menyimpan PICA Room (HTTP ${res.status})`);
    }
    return json.data;
  },

  async updatePica(
    id: string,
    payload: Partial<OccupiedRoomPicaItem>
  ): Promise<OccupiedRoomPicaItem> {
    const res = await fetch(`${API_BASE_URL}/occupied-building/pica/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.data) {
      throw new Error(json?.error || `Gagal memperbarui PICA Room (HTTP ${res.status})`);
    }
    return json.data;
  },

  async deletePica(id: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/occupied-building/pica/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `Gagal menghapus PICA Room (HTTP ${res.status})`);
    }
  },

  async getBuildings(site: "MuaraPahu" | "Senyiur" | "ALL" = "ALL"): Promise<OccupiedBuildingItem[]> {
    const query = site !== "ALL" ? `?site=${encodeURIComponent(site)}` : "";
    const res = await fetch(`${API_BASE_URL}/occupied-building/buildings${query}`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `Gagal mengambil data bangunan (HTTP ${res.status})`);
    }
    return Array.isArray(json.data) ? json.data : [];
  },

  async saveBuilding(payload: {
    jobSite: "MuaraPahu" | "Senyiur";
    namaBangunan: string;
    kapasitas: number;
  }): Promise<OccupiedBuildingItem> {
    const res = await fetch(`${API_BASE_URL}/occupied-building/buildings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.data) {
      throw new Error(json?.error || `Gagal menyimpan data bangunan (HTTP ${res.status})`);
    }
    return json.data;
  },

  async deleteBuilding(id: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/occupied-building/buildings/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `Gagal menghapus bangunan (HTTP ${res.status})`);
    }
  },
};
