import React from "react";
import { LogOut, Menu, Shield, UploadCloud } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useDisasterContext } from "../context/DisasterContext";
import { NavigationView } from "../types/disaster";

const VIEW_TITLES: Record<NavigationView, string> = {
  dashboard: "Command Dashboard",
  upload: "Imagery & Video Upload",
  monitoring: "Live Telemetry Monitoring",
  analysis: "AI Object & Damage Analysis",
  map: "Geospatial Disaster Map",
  planner: "Multi-Agent AI Response Planner",
  reports: "Mission Reports & Exports",
  admin: "User & Role Management",
};

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const {
    activeView,
    setActiveView,
    missions,
    selectedMissionId,
    setSelectedMissionId,
    isDemoMode,
  } = useDisasterContext();
  const { profile, permissions, logout } = useAuth();

  return (
    <header className="h-16 shrink-0 border-b border-slate-800/80 bg-[#0B111C]/95 px-4 lg:px-6 flex items-center justify-between gap-4">
      {/* Zone 1: Mobile trigger + Breadcrumb & Tagline */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-lg border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 truncate">
            <span>{VIEW_TITLES[activeView]}</span>
          </div>
          <p className="hidden sm:block text-xs text-slate-400 truncate">
            Detect Early. Respond Faster. Save Lives.
          </p>
        </div>
      </div>

      {/* Zone 2: Active Incident Selector */}
      <div className="hidden md:flex items-center gap-3 min-w-0">
        <label
          htmlFor="active-mission-select"
          className="text-xs text-slate-400 whitespace-nowrap"
        >
          Active Incident
        </label>
        <select
          id="active-mission-select"
          value={selectedMissionId}
          onChange={(e) => setSelectedMissionId(e.target.value)}
          className="max-w-[240px] rounded-lg border border-slate-800 bg-[#0F1622] px-3 py-1.5 text-xs font-medium text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/60"
        >
          {missions.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title} ({m.dataSource === "live_gemini_ai" ? "Live AI" : "Sample"})
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {isDemoMode ? "Demo Mode" : "Live AI Ready"}
        </span>
      </div>

      {/* Zone 3: Operator Role & Primary Action */}
      <div className="flex items-center gap-2.5 shrink-0">
        {profile && (
          <div className="hidden xl:flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0F1622] px-3 py-1.5 text-xs">
            <Shield className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="font-medium text-slate-200 max-w-[130px] truncate">
              {profile.displayName}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300 whitespace-nowrap">{profile.role}</span>
          </div>
        )}

        {permissions.canUpload && (
          <button
            type="button"
            onClick={() => setActiveView("upload")}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#080C14] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <UploadCloud className="h-4 w-4" />
            <span>Upload Data</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void logout()}
          title="Sign Out"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0F1622] px-3 py-2 text-xs font-medium text-slate-200 hover:border-red-500/50 hover:text-red-300 transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
