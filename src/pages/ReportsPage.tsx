import React from "react";
import {
  AlertTriangle,
  Download,
  FileCode2,
  FileSpreadsheet,
  Globe,
  Printer,
} from "lucide-react";
import { useDisasterContext } from "../context/DisasterContext";
import { useAuth } from "../context/AuthContext";
import {
  downloadMissionCsv,
  downloadMissionGeoJson,
  downloadMissionJson,
} from "../utils/exportReports";
import {
  formatDataSourceLabel,
  formatDetectionClassLabel,
  formatModalityLabel,
  formatUtcTimestamp,
  getDetectionClassColor,
  getSeverityColorClasses,
} from "../utils/formatters";

export function ReportsPage() {
  const { missions, selectedMission, setSelectedMissionId } = useDisasterContext();
  const { permissions } = useAuth();
  const sev = getSeverityColorClasses(selectedMission.overallSeverity);
  const recommendations =
    selectedMission.responsePlan?.agents.resourcePlanningAgent.recommendations ??
    [];

  return (
    <div className="p-4 lg:p-6 max-w-[1440px] mx-auto space-y-6">
      {/* Header & Export Actions */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label
              htmlFor="report-mission-select"
              className="block text-[11px] text-slate-400 mb-1"
            >
              Mission Report Package
            </label>
            <select
              id="report-mission-select"
              value={selectedMission.id}
              onChange={(e) => setSelectedMissionId(e.target.value)}
              className="rounded-lg border border-slate-800 bg-[#080C14] px-3 py-1.5 text-sm font-medium text-slate-100"
            >
              {missions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>
          <div className="text-xs text-slate-400 pt-3 sm:pt-0">
            <span
              className={
                selectedMission.dataSource === "live_gemini_ai"
                  ? "text-amber-300 font-medium"
                  : "text-sky-300 font-medium"
              }
            >
              {formatDataSourceLabel(selectedMission.dataSource)}
            </span>
            <span className="mx-1.5">·</span>
            <span>{selectedMission.detections.length} detections</span>
            <span className="mx-1.5">·</span>
            <span>{selectedMission.affectedZones.length} hazard zones</span>
          </div>
        </div>

        {permissions.canExportReports && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadMissionJson(selectedMission)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#080C14] hover:bg-amber-400 transition-colors whitespace-nowrap"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Download JSON</span>
            </button>
            <button
              type="button"
              onClick={() => downloadMissionCsv(selectedMission)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080C14] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Download CSV</span>
            </button>
            <button
              type="button"
              onClick={() => downloadMissionGeoJson(selectedMission)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080C14] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 transition-colors whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Download GeoJSON</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080C14] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 transition-colors whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Brief</span>
            </button>
          </div>
        )}
      </div>

      {/* Mission Report Summary + Annotated Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">
              Annotated Imagery Record
            </span>
            <span className={sev.text}>{selectedMission.overallSeverity}</span>
          </div>

          <div className="relative bg-black">
            <img
              src={selectedMission.imageUrl}
              alt={selectedMission.title}
              referrerPolicy="no-referrer"
              className="w-full h-auto block"
            />
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              {selectedMission.detections.map((det) => {
                const [ymin, xmin, ymax, xmax] = det.bbox;
                const color = getDetectionClassColor(det.detectionClass);
                return (
                  <rect
                    key={det.id}
                    x={xmin}
                    y={ymin}
                    width={Math.max(10, xmax - xmin)}
                    height={Math.max(10, ymax - ymin)}
                    fill={`${color}14`}
                    stroke={color}
                    strokeWidth="2.5"
                  />
                );
              })}
            </svg>
          </div>

          <div className="p-4 space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
              <div>
                <span className="text-slate-400 block">Sector</span>
                <span className="text-slate-200">{selectedMission.sectorName}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Modality</span>
                <span className="text-slate-200">
                  {formatModalityLabel(selectedMission.modality)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Reference Center</span>
                <span className="text-slate-200">
                  {selectedMission.centerLat.toFixed(4)},{" "}
                  {selectedMission.centerLon.toFixed(4)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Captured</span>
                <span className="text-slate-200">
                  {formatUtcTimestamp(selectedMission.capturedAt)}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 pt-1">
              {selectedMission.coordinateSourceNote}
            </p>
          </div>
        </section>

        {/* Detections & Response Table */}
        <section className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100">
                Situation Summary
              </h2>
              {selectedMission.analyzedAt && (
                <span className="text-[11px] font-mono text-slate-400">
                  Analyzed {formatUtcTimestamp(selectedMission.analyzedAt)}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {selectedMission.summary}
            </p>
            {selectedMission.responsePlan && (
              <div className="pt-2.5 border-t border-slate-800/80 mt-2 space-y-1.5">
                <p className="text-xs font-medium text-amber-300">
                  AI Recommended Immediate Priority (Unconfirmed Proposal)
                </p>
                <p className="text-xs text-slate-200">
                  {
                    selectedMission.responsePlan.agents.resourcePlanningAgent
                      .immediatePriority
                  }
                </p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                Detection Ledger
              </h3>
              <button
                type="button"
                onClick={() => downloadMissionCsv(selectedMission)}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800/80 text-slate-400">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Object / Feature</th>
                    <th className="py-2.5 px-4 font-medium">Class</th>
                    <th className="py-2.5 px-4 font-medium text-right">Conf.</th>
                    <th className="py-2.5 px-4 font-medium">Severity</th>
                    <th className="py-2.5 px-4 font-medium text-right">
                      Est. Coordinates
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {selectedMission.detections.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-6 px-4 text-center text-slate-400"
                      >
                        No detections logged yet for this mission.
                      </td>
                    </tr>
                  ) : (
                    selectedMission.detections.map((d) => {
                      const dSev = getSeverityColorClasses(d.severity);
                      return (
                        <tr key={d.id} className="hover:bg-slate-800/30">
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-slate-200">
                              {d.label}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate max-w-[240px]">
                              {d.notes}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-slate-300 whitespace-nowrap">
                            {formatDetectionClassLabel(d.detectionClass)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">
                            {Math.round(d.confidence * 100)}%
                          </td>
                          <td className={`py-2.5 px-4 font-medium ${dSev.text}`}>
                            {d.severity}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {d.lat.toFixed(4)}, {d.lon.toFixed(4)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Response Recommendations Summary */}
          <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                Response Recommendations
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                <AlertTriangle className="h-3 w-3" />
                <span>AI Proposals — Require Command Confirmation</span>
              </span>
            </div>

            {recommendations.length === 0 ? (
              <p className="p-4 text-xs text-slate-400">
                No multi-agent response recommendations generated for this mission yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/60">
                {recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-amber-400">
                          {rec.priority}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="font-semibold text-slate-100">
                          {rec.unitType}
                        </span>
                      </div>
                      <p className="text-slate-300">{rec.rationale}</p>
                      <p className="text-[11px] font-mono text-slate-400">
                        Target: {rec.targetSector} · Est. ETA {rec.estimatedEtaMinutes}m
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] px-2.5 py-1 rounded bg-[#080C14] border border-slate-800 text-slate-200">
                      {rec.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
