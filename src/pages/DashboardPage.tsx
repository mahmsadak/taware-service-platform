import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Cpu,
  MapPin,
  ShieldAlert,
  UploadCloud,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useDisasterContext } from "../context/DisasterContext";
import { DisasterType, SeverityLevel } from "../types/disaster";
import {
  formatDataSourceLabel,
  formatModalityLabel,
  formatUtcTimestamp,
  getSeverityColorClasses,
} from "../utils/formatters";

export function DashboardPage() {
  const {
    missions,
    activityLog,
    selectMissionAndNavigate,
    setActiveView,
    selectedMissionId,
  } = useDisasterContext();
  const { permissions, hasViewPermission } = useAuth();

  const [typeFilter, setTypeFilter] = useState<"all" | DisasterType>("all");
  const [severityFilter, setSeverityFilter] = useState<"all" | SeverityLevel>("all");

  const stats = useMemo(() => {
    const totalDetections = missions.reduce((acc, m) => acc + m.detections.length, 0);
    const totalAreaSqKm = missions.reduce(
      (acc, m) =>
        acc + m.affectedZones.reduce((zAcc, z) => zAcc + z.estimatedAreaSqKm, 0),
      0
    );
    const totalPopAffected = missions.reduce(
      (acc, m) =>
        acc +
        m.affectedZones.reduce((zAcc, z) => zAcc + z.estimatedPopulationAffected, 0),
      0
    );
    const dispatchedCount = missions.reduce((acc, m) => {
      const recs = m.responsePlan?.agents.resourcePlanningAgent.recommendations ?? [];
      return acc + recs.filter((r) => r.status === "Dispatched" || r.status === "En Route").length;
    }, 0);
    const criticalCount = missions.filter((m) => m.overallSeverity === "Critical").length;

    return {
      incidentCount: missions.length,
      criticalCount,
      totalDetections,
      totalAreaSqKm,
      totalPopAffected,
      dispatchedCount,
    };
  }, [missions]);

  const filteredMissions = useMemo(() => {
    return missions.filter((m) => {
      if (typeFilter !== "all" && m.disasterType !== typeFilter) return false;
      if (severityFilter !== "all" && m.overallSeverity !== severityFilter) return false;
      return true;
    });
  }, [missions, typeFilter, severityFilter]);

  const allAffectedZones = useMemo(() => {
    return missions.flatMap((m) =>
      m.affectedZones.map((z) => ({
        ...z,
        missionId: m.id,
        missionTitle: m.title,
        sectorName: m.sectorName,
      }))
    );
  }, [missions]);

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-[1440px] mx-auto">
      {/* Hero / Command Overview */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0F1622] p-5 lg:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-amber-400">
            TAWARE AI (طوارئ) · Aerospace Disaster Intelligence
          </p>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-50 [text-wrap:balance]">
            Satellite &amp; UAV Disaster Assessment Command
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Ingest Earth observation or drone imagery, detect stranded persons, damaged
            structures, and blocked corridors with Gemini AI, map hazard zones, and
            coordinate multi-agent emergency dispatch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {permissions.canUpload && (
            <button
              type="button"
              onClick={() => setActiveView("upload")}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-[#080C14] hover:bg-amber-400 transition-colors whitespace-nowrap"
            >
              <UploadCloud className="h-4 w-4" />
              <span>Upload New Imagery</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => selectMissionAndNavigate(selectedMissionId, "analysis")}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#080C14] px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-amber-500/50 hover:text-amber-300 transition-colors whitespace-nowrap"
          >
            <Cpu className="h-4 w-4" />
            <span>Open AI Analysis</span>
          </button>
        </div>
      </section>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4">
          <p className="text-xs text-slate-400">Active Incidents</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-50">
            {stats.incidentCount}
          </p>
          <p className="mt-1 text-xs text-red-400 tabular-nums">
            {stats.criticalCount} Critical priority
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4">
          <p className="text-xs text-slate-400">Logged Detections</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-50">
            {stats.totalDetections}
          </p>
          <p className="mt-1 text-xs text-slate-400">Across all imagery frames</p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4">
          <p className="text-xs text-slate-400">Est. Area Impacted</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-400">
            {stats.totalAreaSqKm.toFixed(1)} km²
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {allAffectedZones.length} mapped hazard zones
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4">
          <p className="text-xs text-slate-400">Est. Population Exposed</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-50">
            {stats.totalPopAffected.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-400">Scene footprint estimate</p>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-xl border border-slate-800/80 bg-[#0F1622] p-4">
          <p className="text-xs text-slate-400">Units Dispatched</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-400">
            {stats.dispatchedCount}
          </p>
          <p className="mt-1 text-xs text-slate-400">Active response orders</p>
        </div>
      </section>

      {/* Active Incidents & Filters */}
      <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
        <div className="p-4 lg:p-5 border-b border-slate-800/80 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Active Disaster Incidents
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Initial scenarios are pre-loaded sample datasets; uploaded analyses run via Gemini AI or Demo Mode.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080C14] border border-slate-800">
              {(["all", "flood", "earthquake", "wildfire", "cyclone"] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors capitalize whitespace-nowrap ${
                      typeFilter === t
                        ? "bg-amber-500 text-[#080C14]"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {t}
                  </button>
                )
              )}
            </div>

            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) =>
                setSeverityFilter(e.target.value as "all" | SeverityLevel)
              }
              className="rounded-lg border border-slate-800 bg-[#080C14] px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            >
              <option value="all">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        {filteredMissions.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm text-slate-300">
              No incidents match the selected filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setTypeFilter("all");
                setSeverityFilter("all");
              }}
              className="text-xs font-medium text-amber-400 hover:text-amber-300"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {filteredMissions.map((mission) => {
              const sev = getSeverityColorClasses(mission.overallSeverity);
              const isSelected = mission.id === selectedMissionId;

              return (
                <div
                  key={mission.id}
                  className={`p-4 lg:p-5 flex flex-col lg:flex-row lg:items-center gap-4 transition-colors ${
                    isSelected ? "bg-amber-500/[0.04]" : "hover:bg-slate-800/30"
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="w-full lg:w-44 h-28 shrink-0 rounded-lg overflow-hidden border border-slate-800 bg-[#080C14] relative">
                    <img
                      src={mission.imageUrl}
                      alt={mission.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Metadata & Summary */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                      <span className={`font-semibold ${sev.text}`}>
                        {mission.overallSeverity} Severity
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{mission.disasterType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatModalityLabel(mission.modality)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          mission.dataSource === "live_gemini_ai"
                            ? "text-amber-300 font-medium"
                            : "text-sky-300"
                        }
                      >
                        {formatDataSourceLabel(mission.dataSource)}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-slate-100 truncate">
                      {mission.title}
                    </h3>

                    <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                      {mission.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 font-mono tabular-nums pt-1">
                      <span>{mission.sectorName}</span>
                      <span>
                        {mission.centerLat.toFixed(4)}, {mission.centerLon.toFixed(4)}
                      </span>
                      <span>{mission.detections.length} detections</span>
                      <span>{formatUtcTimestamp(mission.capturedAt)}</span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap lg:flex-col items-stretch gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => selectMissionAndNavigate(mission.id, "analysis")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      <span>Inspect AI</span>
                    </button>
                    <div className="flex items-center gap-2">
                      {hasViewPermission("map") && (
                        <button
                          type="button"
                          onClick={() => selectMissionAndNavigate(mission.id, "map")}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#080C14] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          <span>Map</span>
                        </button>
                      )}
                      {hasViewPermission("planner") && (
                        <button
                          type="button"
                          onClick={() => selectMissionAndNavigate(mission.id, "planner")}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#080C14] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          <span>Plan</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom 2-Column Split: Affected Areas & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Affected Zones Table */}
        <section className="lg:col-span-7 rounded-xl border border-slate-800/80 bg-[#0F1622] flex flex-col">
          <div className="p-4 border-b border-slate-800/80 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Mapped Affected Areas
              </h2>
              <p className="text-xs text-slate-400">
                Estimated hazard footprints across active incidents
              </p>
            </div>
            {hasViewPermission("map") && (
              <button
                type="button"
                onClick={() => setActiveView("map")}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
              >
                <span>Open Disaster Map</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800/80 text-slate-400">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Zone</th>
                  <th className="py-2.5 px-4 font-medium">Severity</th>
                  <th className="py-2.5 px-4 font-medium text-right">Area (km²)</th>
                  <th className="py-2.5 px-4 font-medium text-right">Est. Exposed</th>
                  <th className="py-2.5 px-4 font-medium text-right">Origin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {allAffectedZones.map((zone) => {
                  const sev = getSeverityColorClasses(zone.severity);
                  return (
                    <tr
                      key={zone.id}
                      onClick={() =>
                        selectMissionAndNavigate(
                          zone.missionId,
                          hasViewPermission("map") ? "map" : "analysis"
                        )
                      }
                      className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-200">{zone.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {zone.sectorName}
                        </div>
                      </td>
                      <td className={`py-2.5 px-4 font-medium ${sev.text}`}>
                        {zone.severity}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">
                        {zone.estimatedAreaSqKm.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">
                        {zone.estimatedPopulationAffected.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-400">
                        {zone.dataSource === "live_gemini_ai" ? "Gemini AI" : "Sample"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Activity Log */}
        <section className="lg:col-span-5 rounded-xl border border-slate-800/80 bg-[#0F1622] flex flex-col">
          <div className="p-4 border-b border-slate-800/80">
            <h2 className="text-sm font-semibold text-slate-100">
              Recent Operations Activity
            </h2>
            <p className="text-xs text-slate-400">
              Chronological audit log of uploads, AI scans, and dispatches
            </p>
          </div>
          <div className="divide-y divide-slate-800/60 overflow-y-auto max-h-[340px]">
            {activityLog.map((entry) => (
              <div
                key={entry.id}
                onClick={() => selectMissionAndNavigate(entry.missionId, "analysis")}
                className="p-3.5 hover:bg-slate-800/35 cursor-pointer transition-colors space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                  <span>{formatUtcTimestamp(entry.timestamp)}</span>
                  <span
                    className={
                      entry.dataSource === "live_gemini_ai"
                        ? "text-amber-300"
                        : "text-sky-300"
                    }
                  >
                    {entry.dataSource === "live_gemini_ai" ? "Live AI" : "Sample"}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-200">{entry.action}</p>
                <p className="text-[11px] text-slate-400 truncate">
                  {entry.missionTitle}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
