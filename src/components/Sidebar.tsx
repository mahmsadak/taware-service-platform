import React from "react";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  ShieldAlert,
  UploadCloud,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useDisasterContext } from "../context/DisasterContext";
import { NavigationView } from "../types/disaster";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavigationView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "upload", label: "Data Upload", icon: UploadCloud },
  { id: "monitoring", label: "Live Monitoring", icon: Activity },
  { id: "analysis", label: "AI Analysis", icon: Cpu },
  { id: "map", label: "Disaster Map", icon: MapIcon },
  { id: "planner", label: "Response Planner", icon: ShieldAlert },
  { id: "reports", label: "Reports", icon: FileBarChart2 },
  { id: "admin", label: "User Management", icon: Users },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { activeView, setActiveView, isDemoMode, setIsDemoMode, apiStatus } =
    useDisasterContext();
  const { profile, hasViewPermission, logout } = useAuth();

  const visibleNavItems = NAV_ITEMS.filter((item) => hasViewPermission(item.id));

  const handleSelect = (id: NavigationView) => {
    setActiveView(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B111C] border-r border-slate-800/80 select-none">
      {/* Brand Lockup */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-800/80">
        <button
          type="button"
          onClick={() => handleSelect("dashboard")}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-md"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-[#080C14]">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
              <circle cx="12" cy="12" r="3" />
              <path d="M12 6v2M12 16v2M6 12h2M16 12h2" />
            </svg>
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-baseline gap-2 whitespace-nowrap">
                <span className="text-base font-bold tracking-tight text-slate-100">
                  TAWARE AI
                </span>
                <span
                  className="text-sm font-bold text-amber-400"
                  dir="rtl"
                  lang="ar"
                >
                  طوارئ
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Disaster Intelligence
              </p>
            </div>
          )}
        </button>

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Desktop collapse button */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Navigation Links (filtered by RBAC role) */}
      <nav
        aria-label="Primary Navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isActive
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                  : "text-slate-300 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? "text-amber-400" : "text-slate-400"
                }`}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Engine Mode Switch + Authenticated User Footer */}
      <div className="p-3 border-t border-slate-800/80 space-y-2.5">
        {collapsed ? (
          <>
            <button
              type="button"
              onClick={() => setIsDemoMode(!isDemoMode)}
              title={
                isDemoMode
                  ? "Demo Mode active (click to switch)"
                  : "Live Gemini AI active (click to switch)"
              }
              className={`w-full flex items-center justify-center py-2 rounded-lg border text-xs font-medium transition-colors ${
                isDemoMode
                  ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300"
              }`}
            >
              {isDemoMode ? "DEMO" : "LIVE"}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              title="Sign Out"
              aria-label="Sign Out"
              className="w-full flex items-center justify-center py-2 rounded-lg border border-slate-800 text-slate-400 hover:text-red-300 hover:border-red-500/40"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </>
        ) : (
          <>
            <div className="rounded-lg border border-slate-800 bg-[#0F1622] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">
                  Analysis Engine
                </span>
                <span
                  className={`text-[11px] font-mono ${
                    apiStatus.geminiConfigured ? "text-emerald-400" : "text-amber-400"
                  }`}
                >
                  {apiStatus.checked
                    ? apiStatus.geminiConfigured
                      ? "API Key Ready"
                      : "API Unavailable"
                    : "Checking..."}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#080C14] border border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setIsDemoMode(false)}
                  disabled={!apiStatus.geminiConfigured}
                  title={
                    apiStatus.geminiConfigured
                      ? "Use live Gemini multimodal API"
                      : "Configure GEMINI_API_KEY in Secrets to enable Live AI"
                  }
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    !isDemoMode && apiStatus.geminiConfigured
                      ? "bg-amber-500 text-[#080C14]"
                      : "text-slate-400 hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed"
                  }`}
                >
                  Live Gemini
                </button>
                <button
                  type="button"
                  onClick={() => setIsDemoMode(true)}
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    isDemoMode
                      ? "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Demo Mode
                </button>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-400">
                {isDemoMode
                  ? "Simulated results active. Sample & demo outputs are labeled."
                  : "Requests run server-side on Gemini multimodal vision."}
              </p>
            </div>

            {profile && (
              <div className="rounded-lg border border-slate-800 bg-[#0F1622] p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100 truncate">
                    {profile.displayName}
                  </p>
                  <p className="text-[11px] text-amber-400 truncate">
                    {profile.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title="Sign Out"
                  aria-label="Sign Out"
                  className="p-2 rounded-lg border border-slate-800 text-slate-400 hover:text-red-300 hover:border-red-500/40 transition-colors shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? "w-[72px]" : "w-[256px]"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
