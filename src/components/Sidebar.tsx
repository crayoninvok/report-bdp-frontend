"use client";

import React, { useState } from "react";
import { User, JobSite } from "../types/auth";
import {
  LayoutDashboard,
  FileText,
  TableProperties,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Building2,
  Users,
  Gauge,
  FileEdit,
  Waves,
  Fuel,
  Database,
  Wrench,
  ClipboardCheck,
  ShieldCheck,
  ShieldAlert,
  Disc,
  BarChart3,
  Scale,
  Table,
  Radio,
  TrendingUp,
  CalendarCheck,
  AlertTriangle,
  History,
  Droplets,
  X,
  ClipboardList,
  Eye,
  Construction,
  Ticket,
  IdCard,
  CalendarDays,
} from "lucide-react";

interface SidebarProps {
  user: User;
  activeMenu: string;
  onSelectMenu: (menu: string) => void;
  onLogout: () => void;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  activeMenu,
  onSelectMenu,
  onLogout,
  onCloseMobile,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const isSuperAdmin = user.role === "SuperAdmin";
  const allowedProfitCenterEmails = [
    "dzaky.athariqf@bataramining.com",
    "dellafajar@bataramining.com",
  ];
  const canAccessProfitCenter =
    !!user.email && allowedProfitCenterEmails.includes(user.email.trim().toLowerCase());

  interface NavItem {
    id: string;
    label: string;
    icon: any;
    badge?: string;
  }

  interface NavSection {
    title: string;
    badge?: string;
    items: NavItem[];
  }

  const navSections: NavSection[] = [
    {
      title: "Cost Analytics",
      items: [
        { id: "dashboard", label: "Dashboard Cost", icon: LayoutDashboard },
        { id: "dashboard-overall", label: "Dashboard Cost Overall", icon: BarChart3 },
        { id: "cost-drivers", label: "Cost Driver", icon: Gauge },
        { id: "input-cost", label: "Input Cost", icon: FileEdit },
        { id: "reports", label: "Laporan Cost", icon: FileText },
        { id: "summary", label: "Laporan Summary", icon: TableProperties },
        { id: "gl-data", label: "GL Raw Data", icon: Database },
        ...(canAccessProfitCenter
          ? [
              {
                id: "profit-center",
                label: "Profit Center",
                icon: TrendingUp,
                badge: "Special",
              },
            ]
          : []),
      ],
    },
    {
      title: "Coal Hauling",
      items: [
        {
          id: "coal-fuel-gl",
          label: "Konsumsi Fuel Operasional",
          icon: Fuel,
          badge: "Data GL",
        },
        {
          id: "assetfindr-dashboard",
          label: "AssetFindr Dashboard",
          icon: Scale,
        },
        {
          id: "assetfindr-data",
          label: "AssetFindr Data",
          icon: Table,
        },
        {
          id: "live-monitoring-unit",
          label: "Live Monitoring Unit",
          icon: Radio,
          badge: "Live",
        },
      ],
    },
    {
      title: "Plant & Maintenance",
      items: [
        {
          id: "plant-dashboard",
          label: "Dashboard Plant",
          icon: Wrench,
        },
        {
          id: "periodic-inspection",
          label: "Periodic Inspection",
          icon: ClipboardCheck,
        },
        {
          id: "preventive-maintenance",
          label: "Periodic Service",
          icon: ShieldCheck,
        },
        {
          id: "daily-pa-report",
          label: "Daily PA Report",
          icon: FileText,
        },
        {
          id: "daily-breakdown-report",
          label: "Daily Breakdown Report",
          icon: AlertTriangle,
        },
        {
          id: "mechanics-activity",
          label: "Mechanics Activity",
          icon: Construction,
          badge: "Development",
        },
        {
          id: "historical-component",
          label: "Historical Component",
          icon: History,
        },
        {
          id: "oil-analysis",
          label: "Oil Analysis",
          icon: Droplets,
        },
        {
          id: "tyre-rim-usage",
          label: "Tyre & Rim Usage",
          icon: Disc,
        },
        {
          id: "master-unit",
          label: "Master Data Unit",
          icon: Database,
        },
      ],
    },
    {
      title: "Human Resource & Development",
      items: [
        {
          id: "hr-dashboard",
          label: "Dashboard",
          icon: LayoutDashboard,
        },
        {
          id: "atr-dashboard",
          label: "ATR Dashboard",
          icon: CalendarCheck,
        },
        {
          id: "rooster-controlling",
          label: "Rooster Controlling",
          icon: CalendarDays,
        },
        {
          id: "ticket-plafon-controlling",
          label: "Ticket Plafon Controlling",
          icon: Ticket,
        },
        {
          id: "occupied-building",
          label: "Occupied Building",
          icon: Building2,
        },
        {
          id: "master-manpower",
          label: "Master Manpower Data",
          icon: Users,
        },
      ],
    },
    {
      title: "Safety Health & Environment",
      items: [
        {
          id: "she-dashboard",
          label: "Dashboard",
          icon: LayoutDashboard,
        },
        {
          id: "hazard-report",
          label: "Hazard Report",
          icon: ShieldAlert,
        },
        {
          id: "work-area-inspection",
          label: "Inspeksi Area Kerja",
          icon: ClipboardList,
        },
        {
          id: "she-observation",
          label: "Observasi",
          icon: Eye,
        },
        {
          id: "mine-permit",
          label: "Mine Permit",
          icon: IdCard,
        },
        {
          id: "incident-report",
          label: "Incident Report",
          icon: AlertTriangle,
        },
      ],
    },
    {
      title: "Water Depth",
      items: [
        {
          id: "river-journal",
          label: "River Journal",
          icon: Waves,
        },
      ],
    },
    ...(isSuperAdmin
      ? [
          {
            title: "Administrasi",
            items: [
              {
                id: "users",
                label: "Manajemen User",
                icon: Users,
              },
            ],
          },
        ]
      : []),
  ];

  const getSiteBadge = (site: JobSite) => {
    switch (site) {
      case "MuaraPahu":
        return {
          label: "Site Muara Pahu",
          bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
          dot: "bg-emerald-500",
        };
      case "Senyiur":
        return {
          label: "Site Senyiur",
          bg: "bg-amber-50 text-amber-700 border-amber-200",
          dot: "bg-amber-500",
        };
      case "HeadOffice":
        return {
          label: "Head Office",
          bg: "bg-blue-50 text-blue-700 border-blue-200",
          dot: "bg-blue-500",
        };
      default:
        return {
          label: site,
          bg: "bg-slate-100 text-slate-700 border-slate-200",
          dot: "bg-slate-400",
        };
    }
  };

  const siteInfo = getSiteBadge(user.jobSite);

  return (
    <aside
      className={`relative flex flex-col h-full min-h-0 bg-white border-r border-slate-200 transition-[width] duration-200 ease-in-out z-30 select-none shadow-sm ${
        isCollapsed ? "w-20" : "w-72"
      }`}
    >
      {/* Toggle button on the sidebar edge (Desktop/Laptop only) */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="hidden md:flex absolute -right-3.5 top-7 z-40 h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50 hover:text-[#e95623] transition-all cursor-pointer"
        title={isCollapsed ? "Buka Sidebar" : "Tutup Sidebar"}
        aria-label="Toggle Sidebar"
      >
        {isCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
      </button>

      {/* Header & Logo */}
      <div className="flex h-18 shrink-0 items-center justify-between px-4 border-b border-slate-100">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1 border border-slate-200 shadow-2xs">
            <img
              src="/coa-logo-bdp.png"
              alt="Report Management Portal PT Batara Dharma Persada"
              className="h-full w-full object-contain"
            />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-black tracking-tight text-slate-900 truncate">
                REPORT MANAGEMENT PORTAL
              </span>
              <span className="text-[10px] font-bold text-[#e95623] tracking-wide truncate">
                PT Batara Dharma Persada
              </span>
            </div>
          )}
        </div>

        {/* Mobile Close Button */}
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Tutup Menu Sidebar"
            title="Tutup Menu"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* User Profile Info Card */}
      <div className="p-3 shrink-0 border-b border-slate-100 bg-slate-50/60">
        <div
          className={`flex items-center gap-3 rounded-xl p-2.5 transition-colors ${
            isCollapsed ? "justify-center p-1.5" : "bg-white border border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="relative shrink-0 flex h-10 w-10 items-center justify-center rounded-full bg-batara-orange-50 text-[#e95623] font-black text-sm border border-batara-orange-200 shadow-xs">
            {(user?.name || "User").slice(0, 2).toUpperCase()}
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#18bebc] ring-2 ring-white" />
          </div>

          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-semibold text-slate-800 truncate" title={user.name}>
                  {user.name}
                </p>
              </div>
              <p className="text-[11px] text-slate-500 truncate" title={user.email}>
                {user.email}
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${siteInfo.bg}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${siteInfo.dot}`} />
                  {siteInfo.label}
                </span>
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                  {user.role}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3 space-y-3 touch-pan-y">
        {navSections.map((section, sIdx) => (
          <div key={section.title} className="space-y-1">
            {sIdx > 0 && (
              <div
                className={`border-t border-slate-200 ${
                  isCollapsed ? "my-2.5 mx-2" : "my-2.5 mx-1"
                }`}
              />
            )}
            {!isCollapsed && (
              <div className="px-2 mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>{section.title}</span>
                {section.badge && (
                  <span className="text-[8px] font-extrabold uppercase tracking-tight px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                    {section.badge}
                  </span>
                )}
              </div>
            )}

            {section.items.map((item) => {
              const isActive = activeMenu === item.id;
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  onClick={() => onSelectMenu(item.id)}
                  className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium transition-all ${
                    isActive
                      ? "bg-batara-orange-50 text-[#e95623] font-bold shadow-xs border-r-2 border-[#e95623]"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  } ${isCollapsed ? "justify-center px-0" : ""}`}
                  title={isCollapsed ? `${item.label}${item.badge ? ` (${item.badge})` : ""}` : undefined}
                >
                  <Icon
                    size={18}
                    className={`shrink-0 transition-colors ${
                      isActive
                        ? "text-[#e95623]"
                        : "text-slate-400 group-hover:text-slate-600"
                    }`}
                  />

                  {!isCollapsed && (
                    <>
                      <span className="flex-1 text-left truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`text-[8px] font-extrabold uppercase tracking-tight px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap ${
                            item.badge === "Under Development" ||
                            item.badge === "Maintenance" ||
                            item.badge === "Development"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-batara-orange-50 text-[#e95623] border border-batara-orange-200"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}

                  {isActive && !isCollapsed && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#e95623]" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer / System Status & Logout */}
      <div className="p-3 shrink-0 border-t border-slate-100 bg-slate-50/40 space-y-2">
        {!isCollapsed && (
          <div className="flex items-center justify-between px-2 py-1 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Sistem Aktif
            </span>
            <span className="text-[10px] text-slate-400">v1.2.0</span>
          </div>
        )}

        <button
          onClick={onLogout}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors ${
            isCollapsed ? "justify-center px-0" : ""
          }`}
          title="Keluar dari Akun"
        >
          <LogOut size={17} className="shrink-0 text-rose-500" />
          {!isCollapsed && <span>Keluar / Logout</span>}
        </button>
      </div>
    </aside>
  );
};
