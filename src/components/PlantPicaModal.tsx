"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Save,
  ClipboardList,
  Calendar,
  User,
  AlertCircle,
  CheckCircle2,
  Clock,
  Wrench,
} from "lucide-react";
import {
  PlantPicaItem,
  PlantPicaInput,
  PlantPersonnelItem,
  plantService,
} from "../services/plantService";
import { useNotification } from "../context/NotificationContext";

export const PICA_COMPONENT_GROUPS = [
  "Engine",
  "Hydraulic",
  "Electrical",
  "Transmission",
  "Undercarriage",
  "Steering",
  "Brake",
  "Travel Drive",
  "Others",
];

export const PICA_STATUS_OPTIONS = ["Not Started", "In Progress", "Completed"] as const;

export function getPicaStatusBadgeMeta(status: string, targetDate?: string | null) {
  const s = (status || "Not Started").toLowerCase();
  const isCompleted = s === "completed" || s === "closed" || s === "close";
  const todayIso = new Date().toISOString().split("T")[0];
  const isOverdue = Boolean(!isCompleted && targetDate && targetDate < todayIso);

  if (isCompleted) {
    return {
      label: "Completed",
      pillClass: "bg-blue-600 text-white",
      textClass: "bg-blue-50 text-blue-700 border-blue-200",
    };
  }
  if (isOverdue) {
    return {
      label: "Overdue",
      pillClass: "bg-rose-600 text-white",
      textClass: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (s === "in progress") {
    return {
      label: "In Progress",
      pillClass: "bg-amber-400 text-amber-950",
      textClass: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  return {
    label: "Not Started",
    pillClass: "bg-slate-400 text-white",
    textClass: "bg-slate-100 text-slate-700 border-slate-200",
  };
}

interface PlantPicaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  itemToEdit: PlantPicaItem | null;
  defaultSite: "MuaraPahu" | "Senyiur";
  defaultComponentGroup?: string;
}

export const PlantPicaModal: React.FC<PlantPicaModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  itemToEdit,
  defaultSite,
  defaultComponentGroup,
}) => {
  const { showSuccess, showError } = useNotification();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [jobSite, setJobSite] = useState<string>(defaultSite);
  const [date, setDate] = useState<string>("");
  const [componentGroup, setComponentGroup] = useState<string>("Engine");
  const [component, setComponent] = useState<string>("Engine");
  const [problem, setProblem] = useState<string>("");
  const [rootCauseAnalysis, setRootCauseAnalysis] = useState<string>("");
  const [immediateAction, setImmediateAction] = useState<string>("");
  const [correctivePreventive, setCorrectivePreventive] = useState<string>("");
  const [responsiblePerson, setResponsiblePerson] = useState<string>("");
  const [customPic, setCustomPic] = useState<string>("");
  const [targetDate, setTargetDate] = useState<string>("");
  const [status, setStatus] = useState<string>("Not Started");

  // HR Personnel options
  const [personnel, setPersonnel] = useState<PlantPersonnelItem[]>([]);
  const [loadingPersonnel, setLoadingPersonnel] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoadingPersonnel(true);
    plantService
      .getPlantPersonnel(jobSite)
      .then((res) => {
        if (res.success && res.data) {
          const merged = [...(res.data.supervisors || []), ...(res.data.mechanics || [])];
          const uniqueMap = new Map<string, PlantPersonnelItem>();
          for (const p of merged) {
            if (!uniqueMap.has(p.fullName)) uniqueMap.set(p.fullName, p);
          }
          setPersonnel(Array.from(uniqueMap.values()).sort((a, b) => a.fullName.localeCompare(b.fullName)));
        }
      })
      .catch(() => {})
      .finally(() => setLoadingPersonnel(false));
  }, [isOpen, jobSite]);

  useEffect(() => {
    if (!isOpen) return;
    const todayIso = new Date().toISOString().split("T")[0];
    if (itemToEdit) {
      setJobSite(itemToEdit.jobSite || defaultSite);
      setDate(itemToEdit.date || todayIso);
      setComponentGroup(itemToEdit.componentGroup || "Engine");
      setComponent(itemToEdit.component || itemToEdit.componentGroup || "Engine");
      setProblem(itemToEdit.problem || "");
      setRootCauseAnalysis(itemToEdit.rootCauseAnalysis || "");
      setImmediateAction(itemToEdit.immediateAction || "");
      setCorrectivePreventive(itemToEdit.correctivePreventive || "");
      setResponsiblePerson(itemToEdit.responsiblePerson || "");
      setCustomPic("");
      setTargetDate(itemToEdit.targetDate || "");
      setStatus(itemToEdit.status || "Not Started");
    } else {
      const grp = defaultComponentGroup || "Engine";
      setJobSite(defaultSite);
      setDate(todayIso);
      setComponentGroup(grp);
      setComponent(grp);
      setProblem("");
      setRootCauseAnalysis("");
      setImmediateAction("");
      setCorrectivePreventive("");
      setResponsiblePerson("");
      setCustomPic("");
      setTargetDate(todayIso);
      setStatus("Not Started");
    }
  }, [isOpen, itemToEdit, defaultSite, defaultComponentGroup]);

  const badgePreview = useMemo(
    () => getPicaStatusBadgeMeta(status, targetDate),
    [status, targetDate]
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!problem.trim()) {
      showError("Problem (Deskripsi Masalah) wajib diisi.");
      return;
    }

    const finalPic =
      responsiblePerson === "__CUSTOM__" ? customPic.trim() : responsiblePerson.trim();

    const payload: PlantPicaInput = {
      jobSite,
      date,
      componentGroup: componentGroup.trim() || "Engine",
      component: component.trim() || componentGroup.trim() || "Engine",
      problem: problem.trim(),
      rootCauseAnalysis: rootCauseAnalysis.trim() || undefined,
      immediateAction: immediateAction.trim() || undefined,
      correctivePreventive: correctivePreventive.trim() || undefined,
      responsiblePerson: finalPic || undefined,
      targetDate: targetDate || undefined,
      status,
    };

    try {
      setIsSubmitting(true);
      if (itemToEdit) {
        const res = await plantService.updatePicaAction(itemToEdit.id, payload);
        showSuccess(res.message || "Data PICA berhasil diperbarui.");
      } else {
        const res = await plantService.createPicaAction(payload);
        showSuccess(res.message || "Data PICA berhasil disimpan.");
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      showError(err.message || "Gagal menyimpan data PICA.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 flex items-center justify-center">
              <ClipboardList size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black tracking-tight">
                {itemToEdit ? "Edit Data PICA Action Item" : "Input PICA: Core Component Actions"}
              </h3>
              <p className="text-[11px] text-slate-400">
                Problem Identification &amp; Corrective Action — Site{" "}
                {jobSite === "MuaraPahu" ? "Muara Pahu" : "Senyiur"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {/* Top Row: Site, Date, Component Group, Specific Component */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Job Site
              </label>
              <select
                value={jobSite}
                onChange={(e) => setJobSite(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              >
                <option value="MuaraPahu">Muara Pahu</option>
                <option value="Senyiur">Senyiur</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Grup Komponen (Section) <span className="text-rose-500">*</span>
              </label>
              <select
                value={componentGroup}
                onChange={(e) => {
                  const val = e.target.value;
                  setComponentGroup(val);
                  if (!itemToEdit && (!component || PICA_COMPONENT_GROUPS.includes(component))) {
                    setComponent(val);
                  }
                }}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              >
                {PICA_COMPONENT_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Component / Sub-Komponen <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={component}
                onChange={(e) => setComponent(e.target.value)}
                placeholder="Contoh: Engine, Hydraulic, Fuel Pump..."
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              />
            </div>
          </div>

          {/* Problem & Immediate Action */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Problem (Deskripsi Masalah) <span className="text-rose-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                placeholder="Jelaskan deskripsi masalah atau temuan breakdown komponen..."
                className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Immediate Action (Tindakan Perbaikan Segera)
              </label>
              <textarea
                rows={3}
                value={immediateAction}
                onChange={(e) => setImmediateAction(e.target.value)}
                placeholder="Tindakan perbaikan cepat / sementara yang dilakukan saat kejadian..."
                className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              />
            </div>
          </div>

          {/* Root Cause Analysis & Corrective/Preventive Action */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Root Cause Analysis (Analisa Akar Penyebab - misal. 5 Whys)
              </label>
              <textarea
                rows={3}
                value={rootCauseAnalysis}
                onChange={(e) => setRootCauseAnalysis(e.target.value)}
                placeholder="Uraikan akar penyebab masalah (5 Whys / Fishbone)..."
                className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Corrective &amp; Preventive Action (Tindakan Korektif &amp; Pencegahan Jangka Panjang)
              </label>
              <textarea
                rows={3}
                value={correctivePreventive}
                onChange={(e) => setCorrectivePreventive(e.target.value)}
                placeholder="Langkah korektif & preventif agar masalah tidak terulang..."
                className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              />
            </div>
          </div>

          {/* Bottom Row: PIC, Target Date, Status, Status Indicator Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Responsible Person (PIC)
              </label>
              <select
                value={
                  responsiblePerson === "__CUSTOM__" ||
                  (responsiblePerson && !personnel.some((p) => p.fullName === responsiblePerson))
                    ? "__CUSTOM__"
                    : responsiblePerson
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "__CUSTOM__") {
                    setResponsiblePerson("__CUSTOM__");
                  } else {
                    setResponsiblePerson(val);
                    setCustomPic("");
                  }
                }}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              >
                <option value="">
                  {loadingPersonnel ? "Memuat personil..." : "-- Pilih PIC --"}
                </option>
                {personnel.map((p) => (
                  <option key={p.id} value={p.fullName}>
                    {p.fullName} {p.jobPosition ? `(${p.jobPosition})` : ""}
                  </option>
                ))}
                <option value="__CUSTOM__">+ Input Nama Manual...</option>
              </select>
              {(responsiblePerson === "__CUSTOM__" ||
                (responsiblePerson && !personnel.some((p) => p.fullName === responsiblePerson))) && (
                <input
                  type="text"
                  value={responsiblePerson === "__CUSTOM__" ? customPic : responsiblePerson}
                  onChange={(e) => {
                    if (responsiblePerson === "__CUSTOM__") setCustomPic(e.target.value);
                    else setResponsiblePerson(e.target.value);
                  }}
                  placeholder="Ketik nama PIC..."
                  className="mt-1.5 w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-800"
                />
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Target Date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              >
                {PICA_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Status Indicator (Badge)
              </label>
              <div className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center">
                <span
                  className={`inline-flex items-center justify-center px-4 py-1 rounded-full text-[11px] font-black shadow-2xs ${badgePreview.pillClass}`}
                >
                  {badgePreview.label}
                </span>
              </div>
            </div>
          </div>

          {/* Modal Actions matching screenshot blue buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-[#312e81] hover:bg-[#1e1b4b] text-white text-xs font-extrabold shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Save size={14} />
              <span>{isSubmitting ? "Menyimpan..." : "Simpan Data PICA"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PlantPicaModal;
