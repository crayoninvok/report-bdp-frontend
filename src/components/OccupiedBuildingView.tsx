"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Building2,
  Plus,
  RefreshCw,
  Search,
  X,
  Trash2,
  Pencil,
  UploadCloud,
  Loader2,
  BedDouble,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ZoomIn,
  Image as ImageIcon,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LabelList,
} from "recharts";
import {
  occupiedBuildingService,
  OccupiedBuildingItem,
  OccupiedRoomItem,
  OccupiedRoomPicaItem,
} from "../services/occupiedBuildingService";
import { manpowerService, MasterManpowerItem } from "../services/manpowerService";
import { uploadHazardPhoto } from "../services/cloudinaryService";
import { useNotification } from "../context/NotificationContext";

interface OccupiedBuildingViewProps {
  user: any;
}

function formatDateID(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const clean = dateStr.slice(0, 10);
  const parts = clean.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
}

interface RoomFormState {
  jobSite: "MuaraPahu" | "Senyiur";
  namaKaryawan: string;
  nrp: string;
  departemenJabatan: string;
  statusKaryawan: string;
  noKamar: string;
  noBed: string;
  blokTipe: string;
  kapasitas: string;
  tglCheckIn: string;
  rencanaCutiOut: string;
  statusKamar: "Terisi" | "Tidak Terisi";
  readinessRoom: "Ready" | "Not Ready";
  remarkRoom: string;
}

const createEmptyRoomForm = (defaultSite: "MuaraPahu" | "Senyiur"): RoomFormState => ({
  jobSite: defaultSite,
  namaKaryawan: "",
  nrp: "",
  departemenJabatan: "",
  statusKaryawan: "Onsite",
  noKamar: "",
  noBed: "",
  blokTipe: "",
  kapasitas: "2",
  tglCheckIn: new Date().toISOString().slice(0, 10),
  rencanaCutiOut: "",
  statusKamar: "Terisi",
  readinessRoom: "Ready",
  remarkRoom: "",
});

interface PicaFormState {
  jobSite: "MuaraPahu" | "Senyiur";
  noKamar: string;
  issue: string;
  activity: string;
  tanggalDilaksanakan: string;
  picture: string;
  status: "Open" | "Close";
}

const createEmptyPicaForm = (defaultSite: "MuaraPahu" | "Senyiur"): PicaFormState => ({
  jobSite: defaultSite,
  noKamar: "",
  issue: "",
  activity: "",
  tanggalDilaksanakan: "",
  picture: "",
  status: "Open",
});

export const OccupiedBuildingView: React.FC<OccupiedBuildingViewProps> = ({ user }) => {
  const { confirm, showSuccess, showError } = useNotification();
  const defaultSite: "MuaraPahu" | "Senyiur" =
    user?.jobSite === "Senyiur" ? "Senyiur" : "MuaraPahu";

  const [selectedSite, setSelectedSite] = useState<"MuaraPahu" | "Senyiur" | "ALL">(defaultSite);
  const [activeTab, setActiveTab] = useState<"occupied" | "pica">("occupied");

  const [rooms, setRooms] = useState<OccupiedRoomItem[]>([]);
  const [picas, setPicas] = useState<OccupiedRoomPicaItem[]>([]);
  const [buildings, setBuildings] = useState<OccupiedBuildingItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Building Manager Modal
  const [isBuildingModalOpen, setIsBuildingModalOpen] = useState(false);
  const [buildingSite, setBuildingSite] = useState<"MuaraPahu" | "Senyiur">(defaultSite);
  const [buildingName, setBuildingName] = useState("");
  const [buildingCapacity, setBuildingCapacity] = useState("");
  const [isSavingBuilding, setIsSavingBuilding] = useState(false);

  // Filters for Occupied Room tab
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [readinessFilter, setReadinessFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Manpower Autocomplete
  const [manpowerList, setManpowerList] = useState<MasterManpowerItem[]>([]);
  const [showManpowerDropdown, setShowManpowerDropdown] = useState(false);

  // Room Modal
  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<OccupiedRoomItem | null>(null);
  const [roomForm, setRoomForm] = useState<RoomFormState>(() => createEmptyRoomForm(defaultSite));
  const [isSavingRoom, setIsSavingRoom] = useState(false);

  // PICA Modal
  const [isPicaModalOpen, setIsPicaModalOpen] = useState(false);
  const [editingPica, setEditingPica] = useState<OccupiedRoomPicaItem | null>(null);
  const [picaForm, setPicaForm] = useState<PicaFormState>(() => createEmptyPicaForm(defaultSite));
  const [isSavingPica, setIsSavingPica] = useState(false);
  const [uploadingPic, setUploadingPic] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [roomData, picaData, buildingData] = await Promise.all([
        occupiedBuildingService.getRooms(selectedSite),
        occupiedBuildingService.getPicas(selectedSite),
        occupiedBuildingService.getBuildings(selectedSite),
      ]);
      setRooms(roomData);
      setPicas(picaData);
      setBuildings(buildingData);
    } catch (err: any) {
      showError(err.message || "Gagal memuat data Occupied Building");
    } finally {
      setLoading(false);
    }
  }, [selectedSite, showError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    manpowerService
      .getSiteActiveManpower()
      .then((list) => setManpowerList(list))
      .catch(() => {});
  }, []);

  const filteredManpower = useMemo(() => {
    const q = roomForm.namaKaryawan.trim().toLowerCase();
    if (!q) return manpowerList.slice(0, 8);
    return manpowerList
      .filter(
        (m) =>
          (m.fullName || "").toLowerCase().includes(q) ||
          (m.employeeId || m.nik || "").toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [manpowerList, roomForm.namaKaryawan]);

  // KPI & Chart aggregations from dynamic per-jobsite buildings + rooms
  const { kpi, chartData } = useMemo(() => {
    const capMap = new Map<string, number>();
    for (const b of buildings) {
      capMap.set(b.namaBangunan, (capMap.get(b.namaBangunan) || 0) + (Number(b.kapasitas) || 0));
    }
    for (const r of rooms) {
      if (r.blokTipe && !capMap.has(r.blokTipe)) {
        capMap.set(r.blokTipe, 0);
      }
    }

    const totalCapacity = Array.from(capMap.values()).reduce((a, b) => a + b, 0);
    const occupiedRooms = rooms.filter((r) => r.statusKamar === "Terisi").length;
    const notReadyRooms = rooms.filter((r) => r.readinessRoom === "Not Ready").length;
    const readyRooms = Math.max(0, totalCapacity - notReadyRooms);

    const occupiedRate =
      totalCapacity > 0 ? Math.round((occupiedRooms / totalCapacity) * 100) : 0;
    const readinessPct =
      totalCapacity > 0 ? Number(((readyRooms / totalCapacity) * 100).toFixed(1)) : 0;

    const perBlock = Array.from(capMap.entries()).map(([blk, cap]) => {
      const blkRooms = rooms.filter((r) => r.blokTipe === blk);
      const occ = blkRooms.filter((r) => r.statusKamar === "Terisi").length;
      const notReady = blkRooms.filter((r) => r.readinessRoom === "Not Ready").length;
      const ready = Math.max(0, cap - notReady);
      return {
        name: blk,
        capacity: cap,
        occupied: occ,
        readiness: ready,
      };
    });

    return {
      kpi: {
        occupiedRate,
        occupiedRooms,
        readyRooms,
        notReadyRooms,
        readinessPct,
      },
      chartData: perBlock,
    };
  }, [buildings, rooms]);

  const handleSaveBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buildingName.trim()) {
      showError("Nama bangunan wajib diisi.");
      return;
    }
    setIsSavingBuilding(true);
    try {
      const saved = await occupiedBuildingService.saveBuilding({
        jobSite: buildingSite,
        namaBangunan: buildingName.trim(),
        kapasitas: Math.max(0, Number(buildingCapacity) || 0),
      });
      setBuildings((prev) => {
        const idx = prev.findIndex((b) => b.id === saved.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = saved;
          return copy;
        }
        return [...prev, saved];
      });
      setBuildingName("");
      setBuildingCapacity("");
      showSuccess(`Bangunan "${saved.namaBangunan}" berhasil disimpan.`);
    } catch (err: any) {
      showError(err.message || "Gagal menyimpan bangunan.");
    } finally {
      setIsSavingBuilding(false);
    }
  };

  const handleDeleteBuilding = (b: OccupiedBuildingItem) => {
    confirm({
      title: "Hapus Nama Bangunan?",
      message: `Bangunan "${b.namaBangunan}" (${b.jobSite === "Senyiur" ? "Senyiur" : "Muara Pahu"}) akan dihapus.`,
      confirmText: "Hapus",
      cancelText: "Batal",
      type: "danger",
      onConfirm: async () => {
        try {
          await occupiedBuildingService.deleteBuilding(b.id);
          setBuildings((prev) => prev.filter((x) => x.id !== b.id));
          showSuccess(`Bangunan "${b.namaBangunan}" berhasil dihapus.`);
        } catch (err: any) {
          showError(err.message || "Gagal menghapus bangunan.");
        }
      },
    });
  };

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (statusFilter !== "ALL" && r.statusKamar !== statusFilter) return false;
      if (readinessFilter !== "ALL" && r.readinessRoom !== readinessFilter) return false;
      if (dateFilter && (r.tglCheckIn || "").slice(0, 10) !== dateFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [
          r.namaKaryawan,
          r.nrp,
          r.noKamar,
          r.noBed,
          r.blokTipe,
          r.departemenJabatan,
          r.statusKamar,
          r.readinessRoom,
          r.remarkRoom,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rooms, statusFilter, readinessFilter, dateFilter, searchQuery]);

  // Handlers: Room
  const openCreateRoom = () => {
    setEditingRoom(null);
    setRoomForm(createEmptyRoomForm(selectedSite === "ALL" ? defaultSite : selectedSite));
    setIsRoomModalOpen(true);
  };

  const openEditRoom = (item: OccupiedRoomItem) => {
    setEditingRoom(item);
    setRoomForm({
      jobSite: item.jobSite === "Senyiur" ? "Senyiur" : "MuaraPahu",
      namaKaryawan: item.namaKaryawan || "",
      nrp: item.nrp || "",
      departemenJabatan: item.departemenJabatan || "",
      statusKaryawan: item.statusKaryawan || "Onsite",
      noKamar: item.noKamar || "",
      noBed: item.noBed || "",
      blokTipe: item.blokTipe || "",
      kapasitas: String(item.kapasitas || 2),
      tglCheckIn: item.tglCheckIn || "",
      rencanaCutiOut: item.rencanaCutiOut || "",
      statusKamar: item.statusKamar === "Tidak Terisi" ? "Tidak Terisi" : "Terisi",
      readinessRoom: item.readinessRoom === "Not Ready" ? "Not Ready" : "Ready",
      remarkRoom: item.remarkRoom || "",
    });
    setIsRoomModalOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomForm.noKamar.trim() || !roomForm.noBed.trim()) {
      showError("No. Kamar dan No. Bed wajib diisi.");
      return;
    }

    setIsSavingRoom(true);
    try {
      const payload = {
        ...roomForm,
        kapasitas: Number(roomForm.kapasitas) || 2,
      };
      if (editingRoom) {
        const updated = await occupiedBuildingService.updateRoom(editingRoom.id, payload);
        setRooms((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        showSuccess("Data kamar berhasil diperbarui.");
      } else {
        await occupiedBuildingService.createRoom(payload);
        await loadData();
        showSuccess("Data kamar berhasil ditambahkan.");
      }
      setIsRoomModalOpen(false);
    } catch (err: any) {
      showError(err.message || "Gagal menyimpan data kamar.");
    } finally {
      setIsSavingRoom(false);
    }
  };

  const handleDeleteRoom = (item: OccupiedRoomItem) => {
    confirm({
      title: "Hapus Data Bed / Kamar?",
      message: `Data kamar ${item.noKamar} (${item.noBed}) akan dihapus permanen.`,
      confirmText: "Hapus",
      cancelText: "Batal",
      type: "danger",
      onConfirm: async () => {
        try {
          await occupiedBuildingService.deleteRoom(item.id);
          setRooms((prev) => prev.filter((x) => x.id !== item.id));
          showSuccess("Data kamar berhasil dihapus.");
        } catch (err: any) {
          showError(err.message || "Gagal menghapus data kamar.");
        }
      },
    });
  };

  // Handlers: PICA Room
  const openCreatePica = () => {
    setEditingPica(null);
    setPicaForm(createEmptyPicaForm(selectedSite === "ALL" ? defaultSite : selectedSite));
    setIsPicaModalOpen(true);
  };

  const openEditPica = (item: OccupiedRoomPicaItem) => {
    setEditingPica(item);
    setPicaForm({
      jobSite: item.jobSite === "Senyiur" ? "Senyiur" : "MuaraPahu",
      noKamar: item.noKamar || "",
      issue: item.issue || "",
      activity: item.activity || "",
      tanggalDilaksanakan: item.tanggalDilaksanakan || "",
      picture: item.picture || "",
      status: item.status === "Close" ? "Close" : "Open",
    });
    setIsPicaModalOpen(true);
  };

  const handlePicaPictureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPic(true);
    try {
      const res = await uploadHazardPhoto(file, "bdp-reportapp/occupied-building-pica");
      setPicaForm((p) => ({ ...p, picture: res.secure_url }));
      showSuccess("Foto temuan kamar berhasil diunggah.");
    } catch (err: any) {
      showError(err.message || "Gagal mengunggah foto.");
    } finally {
      setUploadingPic(false);
      e.target.value = "";
    }
  };

  const handleSavePica = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!picaForm.noKamar.trim() || !picaForm.issue.trim()) {
      showError("No. Kamar dan Issue wajib diisi.");
      return;
    }

    setIsSavingPica(true);
    try {
      if (editingPica) {
        const updated = await occupiedBuildingService.updatePica(editingPica.id, picaForm);
        setPicas((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        showSuccess("Data PICA Room berhasil diperbarui.");
      } else {
        const created = await occupiedBuildingService.createPica(picaForm);
        setPicas((prev) => [created, ...prev]);
        showSuccess("Temuan kamar berhasil ditambahkan.");
      }
      setIsPicaModalOpen(false);
    } catch (err: any) {
      showError(err.message || "Gagal menyimpan PICA Room.");
    } finally {
      setIsSavingPica(false);
    }
  };

  const handleDeletePica = (item: OccupiedRoomPicaItem) => {
    confirm({
      title: "Hapus Temuan PICA Room?",
      message: `Temuan pada kamar ${item.noKamar} ("${item.issue}") akan dihapus permanen.`,
      confirmText: "Hapus",
      cancelText: "Batal",
      type: "danger",
      onConfirm: async () => {
        try {
          await occupiedBuildingService.deletePica(item.id);
          setPicas((prev) => prev.filter((x) => x.id !== item.id));
          showSuccess("Temuan PICA Room berhasil dihapus.");
        } catch (err: any) {
          showError(err.message || "Gagal menghapus PICA Room.");
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      {/* Dark Navy Banner matching Mockup Page 1 */}
      <div className="bg-linear-to-r from-[#0b1324] via-[#111c33] to-[#1a2744] rounded-2xl p-5 shadow-md text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center bg-white/10 p-1 rounded-xl border border-white/15">
            {[
              { id: "MuaraPahu", label: "Site Muara Pahu" },
              { id: "Senyiur", label: "Site Senyiur" },
              { id: "ALL", label: "Semua Site" },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSite(s.id as any)}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  selectedSite === s.id
                    ? "bg-[#e95623] text-white shadow-xs"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2.5">
            <Building2 size={20} className="text-[#e95623]" />
            <div>
              <h1 className="text-lg font-black tracking-tight">Occupied Room Dashboard</h1>
              <p className="text-xs text-slate-300">
                Monitoring ketersedian maupun kesiapan kamar untuk karyawan yang bekerja di site
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBuildingSite(selectedSite === "ALL" ? defaultSite : selectedSite);
              setIsBuildingModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold cursor-pointer"
          >
            <Building2 size={14} />
            Kelola Bangunan
          </button>
          <button
            type="button"
            onClick={openCreateRoom}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#e95623] hover:bg-[#d14a1b] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Plus size={14} />
            Input Occupied Room
          </button>
          <button
            type="button"
            onClick={loadData}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          {
            label: "Occupied Room Rate",
            value: `${kpi.occupiedRate} %`,
            color: "text-slate-900",
            bar: "bg-slate-800",
            icon: FileText,
            iconColor: "text-slate-400",
          },
          {
            label: "Occupied Room",
            value: `${kpi.occupiedRooms} Room`,
            color: "text-orange-600",
            bar: "bg-orange-500",
            icon: AlertTriangle,
            iconColor: "text-orange-400",
          },
          {
            label: "Room Readiness",
            value: `${kpi.readyRooms} Room`,
            color: "text-amber-600",
            bar: "bg-amber-500",
            icon: BedDouble,
            iconColor: "text-amber-400",
          },
          {
            label: "Room Need Follow Up",
            value: `${kpi.notReadyRooms} Room`,
            color: "text-pink-600",
            bar: "bg-pink-500",
            icon: AlertTriangle,
            iconColor: "text-pink-400",
          },
          {
            label: "Room Readiness %",
            value: `${String(kpi.readinessPct).replace(".", ",")}%`,
            color: "text-amber-600",
            bar: "bg-emerald-500",
            icon: CheckCircle2,
            iconColor: "text-emerald-500",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600">{card.label}</span>
                <Icon size={14} className={card.iconColor} />
              </div>
              <div className={`text-xl font-black mt-2 ${card.color}`}>{card.value}</div>
              <div className="w-full h-1 bg-slate-100 rounded-full mt-2.5 overflow-hidden">
                <div className={`h-full w-3/5 rounded-full ${card.bar}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* 2 Grouped Bar Charts (Page 1 Mockup) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={14} className="text-amber-500" />
            <h2 className="text-xs font-extrabold text-slate-800">
              Occupied Room &bull; Room Capacity vs. Occupied Rooms
            </h2>
          </div>
          <div className="h-64">
            {chartData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 gap-2">
                <span>Belum ada data bangunan untuk site ini.</span>
                <button
                  type="button"
                  onClick={() => {
                    setBuildingSite(selectedSite === "ALL" ? defaultSite : selectedSite);
                    setIsBuildingModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  + Tambah Nama Bangunan
                </button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 12, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="capacity" name="Capacity" fill="#94a3b8" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="capacity" position="top" style={{ fontSize: 10, fontWeight: 700 }} />
                  </Bar>
                  <Bar dataKey="occupied" name="Occupied Rooms" fill="#ea580c" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="occupied" position="top" style={{ fontSize: 10, fontWeight: 700 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
          <div className="flex items-center gap-2 mb-2">
            <BedDouble size={14} className="text-blue-500" />
            <h2 className="text-xs font-extrabold text-slate-800">
              Room Readiness &bull; Room Capacity vs. Room Readiness
            </h2>
          </div>
          <div className="h-64">
            {chartData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 gap-2">
                <span>Belum ada data bangunan untuk site ini.</span>
                <button
                  type="button"
                  onClick={() => {
                    setBuildingSite(selectedSite === "ALL" ? defaultSite : selectedSite);
                    setIsBuildingModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  + Tambah Nama Bangunan
                </button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 12, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="capacity" name="Capacity" fill="#475569" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="capacity" position="top" style={{ fontSize: 10, fontWeight: 700 }} />
                  </Bar>
                  <Bar dataKey="readiness" name="Room Readiness" fill="#10b981" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="readiness" position="top" style={{ fontSize: 10, fontWeight: 700 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-2xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab("occupied")}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "occupied"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Occupied Room ({rooms.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("pica")}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "pica"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            PICA Room ({picas.length})
          </button>
        </div>

        {activeTab === "pica" && (
          <button
            type="button"
            onClick={openCreatePica}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#e95623] hover:bg-[#d14a1b] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Plus size={14} />
            Tambah Temuan Kamar
          </button>
        )}
      </div>

      {/* TAB 1: OCCUPIED ROOM TABLE */}
      {activeTab === "occupied" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 focus:outline-hidden"
              />
              <button
                type="button"
                onClick={() => setDateFilter(new Date().toISOString().slice(0, 10))}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Hari Ini
              </button>
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter("")}
                  className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}

              <span className="text-[11px] font-bold text-slate-400 ml-1">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 focus:outline-hidden cursor-pointer"
              >
                <option value="ALL">Semua Status</option>
                <option value="Terisi">Terisi</option>
                <option value="Tidak Terisi">Tidak Terisi</option>
              </select>

              <span className="text-[11px] font-bold text-slate-400 ml-1">Ready:</span>
              <select
                value={readinessFilter}
                onChange={(e) => setReadinessFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 focus:outline-hidden cursor-pointer"
              >
                <option value="ALL">Semua Kategori</option>
                <option value="Ready">Ready</option>
                <option value="Not Ready">Not Ready</option>
              </select>
            </div>

            <div className="relative min-w-56">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari Nama, Kamar, Terisi, Ready..."
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#e95623]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-teal-600 text-white text-[11px] font-bold">
                  <th className="py-2.5 px-2.5 text-center">No</th>
                  <th className="py-2.5 px-2.5">No. Kamar</th>
                  <th className="py-2.5 px-2.5">No. Bed</th>
                  <th className="py-2.5 px-2.5">Blok &amp; Tipe</th>
                  <th className="py-2.5 px-2.5 text-center">Kapasitas</th>
                  <th className="py-2.5 px-2.5">Nama</th>
                  <th className="py-2.5 px-2.5">Departemen / Jabatan</th>
                  <th className="py-2.5 px-2.5">Status Karyawan</th>
                  <th className="py-2.5 px-2.5">Tgl Check-In</th>
                  <th className="py-2.5 px-2.5">Rencana Cuti/Out</th>
                  <th className="py-2.5 px-2.5 text-center">Status Kamar</th>
                  <th className="py-2.5 px-2.5 text-center">Readiness Room</th>
                  <th className="py-2.5 px-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={13} className="py-10 text-center text-slate-400">
                      <Loader2 size={20} className="animate-spin mx-auto mb-1.5 text-[#e95623]" />
                      Memuat data Occupied Room...
                    </td>
                  </tr>
                ) : filteredRooms.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="py-10 text-center text-slate-400">
                      Belum ada data kamar. Klik <strong>Input Occupied Room</strong> untuk menambah data.
                    </td>
                  </tr>
                ) : (
                  filteredRooms.map((r, idx) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2 px-2.5 text-center font-semibold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-2.5 font-bold text-slate-900">{r.noKamar}</td>
                      <td className="py-2 px-2.5 font-semibold text-slate-800">{r.noBed}</td>
                      <td className="py-2 px-2.5 text-slate-700">{r.blokTipe}</td>
                      <td className="py-2 px-2.5 text-center font-bold">{r.kapasitas}</td>
                      <td className="py-2 px-2.5 font-bold text-slate-900">
                        {r.namaKaryawan || "-"}
                      </td>
                      <td className="py-2 px-2.5 text-slate-600">{r.departemenJabatan || "-"}</td>
                      <td className="py-2 px-2.5 text-slate-700">{r.statusKaryawan}</td>
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        {formatDateID(r.tglCheckIn)}
                      </td>
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        {formatDateID(r.rencanaCutiOut)}
                      </td>
                      <td className="py-2 px-2.5 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            r.statusKamar === "Terisi"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {r.statusKamar}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            r.readinessRoom === "Ready"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {r.readinessRoom}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditRoom(r)}
                            className="px-2 py-1 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-[11px] font-bold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoom(r)}
                            className="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-[11px] font-bold cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PICA ROOM TABLE (Page 4 Mockup) */}
      {activeTab === "pica" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-teal-600 text-white text-[11px] font-bold">
                  <th className="py-2.5 px-3 text-center">No</th>
                  <th className="py-2.5 px-3">No. Kamar</th>
                  <th className="py-2.5 px-3">Issue</th>
                  <th className="py-2.5 px-3">Activity</th>
                  <th className="py-2.5 px-3">Tanggal dilaksanakan</th>
                  <th className="py-2.5 px-3 text-center">Picture</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      <Loader2 size={20} className="animate-spin mx-auto mb-1.5 text-[#e95623]" />
                      Memuat data PICA Room...
                    </td>
                  </tr>
                ) : picas.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      Belum ada temuan kamar. Klik <strong>Tambah Temuan Kamar</strong> untuk menambah.
                    </td>
                  </tr>
                ) : (
                  picas.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 text-center font-semibold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-extrabold text-slate-900">{p.noKamar}</td>
                      <td className="py-2.5 px-3 text-slate-800">{p.issue}</td>
                      <td className="py-2.5 px-3 text-slate-600">{p.activity || "-"}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {formatDateID(p.tanggalDilaksanakan)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {p.picture ? (
                          <button
                            type="button"
                            onClick={() => setLightboxUrl(p.picture!)}
                            className="inline-block relative group rounded-lg overflow-hidden border border-slate-200 cursor-pointer"
                          >
                            <img
                              src={p.picture}
                              alt="Foto Temuan"
                              className="w-16 h-11 object-cover"
                            />
                            <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/30 flex items-center justify-center">
                              <ZoomIn
                                size={14}
                                className="text-white opacity-0 group-hover:opacity-100"
                              />
                            </span>
                          </button>
                        ) : (
                          <span className="inline-flex flex-col items-center text-[10px] text-slate-400">
                            <ImageIcon size={16} />
                            No Photo
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-3 py-0.5 rounded-full text-[10px] font-bold text-white ${
                            p.status === "Close" ? "bg-emerald-600" : "bg-rose-700"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditPica(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Pencil size={11} />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePica(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Trash2 size={11} />
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Input / Edit Occupied Room (Page 3 Mockup) */}
      {isRoomModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                  <BedDouble size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {editingRoom ? "Edit Occupied Room" : "Input Occupied Room"}
                  </h3>
                  <p className="text-[11px] text-slate-500">Masukan data penghuni kamar</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRoomModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveRoom} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative">
                  <label className="block font-bold text-slate-700 mb-1">Nama (Autofill)</label>
                  <input
                    type="text"
                    value={roomForm.namaKaryawan}
                    onFocus={() => setShowManpowerDropdown(true)}
                    onBlur={() => setTimeout(() => setShowManpowerDropdown(false), 180)}
                    onChange={(e) => {
                      setRoomForm((p) => ({ ...p, namaKaryawan: e.target.value }));
                      setShowManpowerDropdown(true);
                    }}
                    placeholder="Ketik nama / NRP..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#e95623]"
                  />
                  {showManpowerDropdown && filteredManpower.length > 0 && (
                    <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-44 overflow-y-auto">
                      {filteredManpower.map((m) => (
                        <button
                          key={m.employeeId || m.id}
                          type="button"
                          onMouseDown={() => {
                            setRoomForm((p) => ({
                              ...p,
                              namaKaryawan: m.fullName,
                              nrp: m.employeeId || m.nik || "",
                              departemenJabatan: [m.organization, m.jobPosition]
                                .filter(Boolean)
                                .join(" / "),
                            }));
                            setShowManpowerDropdown(false);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-slate-50 border-b border-slate-100 last:border-b-0 cursor-pointer"
                        >
                          <div className="font-bold text-slate-800">{m.fullName}</div>
                          <div className="text-[10px] text-slate-400">
                            {m.employeeId || m.nik} &bull; {m.organization || "-"}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    value={roomForm.departemenJabatan}
                    onChange={(e) =>
                      setRoomForm((p) => ({ ...p, departemenJabatan: e.target.value }))
                    }
                    placeholder="Dept / Jabatan"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#e95623]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status Karyawan</label>
                  <select
                    value={roomForm.statusKaryawan}
                    onChange={(e) =>
                      setRoomForm((p) => ({ ...p, statusKaryawan: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  >
                    <option value="Onsite">Onsite</option>
                    <option value="Cuti">Cuti</option>
                    <option value="Kosong">Kosong</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">No. Kamar *</label>
                  <input
                    type="text"
                    required
                    value={roomForm.noKamar}
                    onChange={(e) => setRoomForm((p) => ({ ...p, noKamar: e.target.value }))}
                    placeholder="e.g. S.1"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#e95623]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">No. Bed *</label>
                  <input
                    type="text"
                    required
                    value={roomForm.noBed}
                    onChange={(e) => setRoomForm((p) => ({ ...p, noBed: e.target.value }))}
                    placeholder="e.g. S.1A"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#e95623]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Blok &amp; Tipe / Bangunan</label>
                  <input
                    type="text"
                    list="occupied-building-list"
                    value={roomForm.blokTipe}
                    onChange={(e) => setRoomForm((p) => ({ ...p, blokTipe: e.target.value }))}
                    placeholder="Pilih atau ketik nama bangunan..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#e95623]"
                  />
                  <datalist id="occupied-building-list">
                    {buildings
                      .filter((b) => b.jobSite === roomForm.jobSite)
                      .map((b) => (
                        <option key={b.id} value={b.namaBangunan} />
                      ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kapasitas</label>
                  <input
                    type="number"
                    min={1}
                    value={roomForm.kapasitas}
                    onChange={(e) => setRoomForm((p) => ({ ...p, kapasitas: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Check In</label>
                  <input
                    type="date"
                    value={roomForm.tglCheckIn}
                    onChange={(e) => setRoomForm((p) => ({ ...p, tglCheckIn: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Rencana Cuti / Out</label>
                  <input
                    type="date"
                    value={roomForm.rencanaCutiOut}
                    onChange={(e) =>
                      setRoomForm((p) => ({ ...p, rencanaCutiOut: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status Kamar</label>
                  <select
                    value={roomForm.statusKamar}
                    onChange={(e) =>
                      setRoomForm((p) => ({
                        ...p,
                        statusKamar: e.target.value as "Terisi" | "Tidak Terisi",
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  >
                    <option value="Terisi">Terisi</option>
                    <option value="Tidak Terisi">Tidak Terisi</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Readiness Room</label>
                  <select
                    value={roomForm.readinessRoom}
                    onChange={(e) =>
                      setRoomForm((p) => ({
                        ...p,
                        readinessRoom: e.target.value as "Ready" | "Not Ready",
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  >
                    <option value="Ready">Ready</option>
                    <option value="Not Ready">Not Ready</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Site</label>
                  <select
                    value={roomForm.jobSite}
                    onChange={(e) =>
                      setRoomForm((p) => ({
                        ...p,
                        jobSite: e.target.value as "MuaraPahu" | "Senyiur",
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  >
                    <option value="MuaraPahu">Muara Pahu</option>
                    <option value="Senyiur">Senyiur</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Remark Room</label>
                <input
                  type="text"
                  value={roomForm.remarkRoom}
                  onChange={(e) => setRoomForm((p) => ({ ...p, remarkRoom: e.target.value }))}
                  placeholder="Contoh: Lantai kamar bocor"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#e95623]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRoomModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingRoom}
                  className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {isSavingRoom && <Loader2 size={14} className="animate-spin" />}
                  + Tambah / Simpan Data Bed
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit PICA Room */}
      {isPicaModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingPica ? "Edit Temuan Kamar (PICA)" : "Tambah Temuan Kamar (PICA)"}
              </h3>
              <button
                type="button"
                onClick={() => setIsPicaModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSavePica} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Site</label>
                  <select
                    value={picaForm.jobSite}
                    onChange={(e) =>
                      setPicaForm((p) => ({
                        ...p,
                        jobSite: e.target.value as "MuaraPahu" | "Senyiur",
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  >
                    <option value="MuaraPahu">Muara Pahu</option>
                    <option value="Senyiur">Senyiur</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">No. Kamar *</label>
                  <input
                    type="text"
                    required
                    value={picaForm.noKamar}
                    onChange={(e) => setPicaForm((p) => ({ ...p, noKamar: e.target.value }))}
                    placeholder="e.g. S1.2"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Issue *</label>
                <input
                  type="text"
                  required
                  value={picaForm.issue}
                  onChange={(e) => setPicaForm((p) => ({ ...p, issue: e.target.value }))}
                  placeholder="e.g. Lantai Kamar Bocor"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Activity Perbaikan</label>
                <input
                  type="text"
                  value={picaForm.activity}
                  onChange={(e) => setPicaForm((p) => ({ ...p, activity: e.target.value }))}
                  placeholder="e.g. Perbaikan lantai"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tanggal Dilaksanakan
                  </label>
                  <input
                    type="date"
                    value={picaForm.tanggalDilaksanakan}
                    onChange={(e) =>
                      setPicaForm((p) => ({ ...p, tanggalDilaksanakan: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={picaForm.status}
                    onChange={(e) =>
                      setPicaForm((p) => ({ ...p, status: e.target.value as "Open" | "Close" }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                  >
                    <option value="Open">Open</option>
                    <option value="Close">Close</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Picture</label>
                {picaForm.picture ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200">
                    <img
                      src={picaForm.picture}
                      alt="Temuan"
                      className="w-full h-36 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPicaForm((p) => ({ ...p, picture: "" }))}
                      className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/70 text-white cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:border-[#e95623] cursor-pointer text-slate-600">
                    {uploadingPic ? (
                      <Loader2 size={16} className="animate-spin text-[#e95623]" />
                    ) : (
                      <UploadCloud size={16} className="text-slate-400" />
                    )}
                    <span className="font-semibold">
                      {uploadingPic ? "Mengunggah..." : "Unggah Foto (Auto-compress > 1.5 MB)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingPic}
                      onChange={handlePicaPictureUpload}
                    />
                  </label>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPicaModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingPica || uploadingPic}
                  className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {isSavingPica && <Loader2 size={14} className="animate-spin" />}
                  Simpan Temuan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kelola Bangunan per Jobsite */}
      {isBuildingModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Building2 size={18} className="text-[#e95623]" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Kelola Nama Bangunan &amp; Kapasitas
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Input daftar bangunan sesuai jobsite masing-masing
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBuildingModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <form onSubmit={handleSaveBuilding} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <select
                  value={buildingSite}
                  onChange={(e) => setBuildingSite(e.target.value as "MuaraPahu" | "Senyiur")}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white focus:outline-hidden"
                >
                  <option value="MuaraPahu">Muara Pahu</option>
                  <option value="Senyiur">Senyiur</option>
                </select>
                <input
                  type="text"
                  required
                  value={buildingName}
                  onChange={(e) => setBuildingName(e.target.value)}
                  placeholder="Nama Bangunan (e.g. Mess Staff)"
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-[#e95623]"
                />
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={buildingCapacity}
                    onChange={(e) => setBuildingCapacity(e.target.value)}
                    placeholder="Kap."
                    className="w-20 px-2.5 py-2 rounded-xl border border-slate-200 bg-white focus:outline-hidden"
                  />
                  <button
                    type="submit"
                    disabled={isSavingBuilding}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#e95623] hover:bg-[#d14a1b] text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isSavingBuilding ? "..." : "Simpan"}
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-[11px] font-bold text-slate-600">
                      <th className="py-2 px-3">Jobsite</th>
                      <th className="py-2 px-3">Nama Bangunan</th>
                      <th className="py-2 px-3 text-center">Kapasitas</th>
                      <th className="py-2 px-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {buildings.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-slate-400">
                          Belum ada nama bangunan terdaftar.
                        </td>
                      </tr>
                    ) : (
                      buildings.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-semibold text-slate-600">
                            {b.jobSite === "Senyiur" ? "Senyiur" : "Muara Pahu"}
                          </td>
                          <td className="py-2 px-3 font-bold text-slate-900">{b.namaBangunan}</td>
                          <td className="py-2 px-3 text-center font-bold">{b.kapasitas}</td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteBuilding(b)}
                              className="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-[11px] font-bold cursor-pointer"
                            >
                              Hapus
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-60 bg-slate-950/85 flex items-center justify-center p-4 cursor-pointer"
        >
          <img
            src={lightboxUrl}
            alt="Preview"
            className="max-w-full max-h-[90vh] rounded-xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
