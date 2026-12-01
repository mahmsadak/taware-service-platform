import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Cpu,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useDisasterContext } from "../context/DisasterContext";
import { DetectionClass } from "../types/disaster";
import {
  formatDataSourceLabel,
  formatDetectionClassLabel,
  formatModalityLabel,
  formatUtcTimestamp,
  getDetectionClassColor,
  getSeverityColorClasses,
} from "../utils/formatters";

export function AiAnalysisPage() {
  const {
    missions,
    selectedMission,
    setSelectedMissionId,
    runAiAnalysis,
    selectMissionAndNavigate,
    apiStatus,
    isDemoMode,
  } = useDisasterContext();
  const { permissions, hasViewPermission } = useAuth();

  const [showBoxes, setShowBoxes] = useState(true);
  const [classFilter, setClassFilter] = useState<"all" | DetectionClass>("all");
  const [activeDetectionId, setActiveDetectionId] = useState<string | null>(null);

  const uploadedMissions = useMemo(
    () => missions.filter((m) => m.id.startsWith("msn-usr-")),
    [missions]
  );
  const sampleMissions = useMemo(
    () => missions.filter((m) => !m.id.startsWith("msn-usr-")),
    [missions]
  );

  const visibleDetections = useMemo(() => {
    if (classFilter === "all") return selectedMission.detections;
    return selectedMission.detections.filter((d) => d.detectionClass === classFilter);
  }, [selectedMission.detections, classFilter]);

  const classCounts = useMemo(() => {
    const counts: Partial<Record<DetectionClass, number>> = {};
    selectedMission.detections.forEach((d) => {
      counts[d.detectionClass] = (counts[d.detectionClass] || 0) + 1;
    });
    return counts;
  }, [selectedMission.detections]);

  const dashboardMetrics = useMemo(() => {
    const dets = selectedMission.detections;
    const avgConfidence =
      dets.length > 0
        ? Math.round(
            (dets.reduce((sum, d) => sum + d.confidence, 0) / dets.length) * 100
          )
        : 0;
    const totalAreaSqKm = selectedMission.affectedZones.reduce(
      (sum, z) => sum + z.estimatedAreaSqKm,
      0
    );
    const peopleCount = classCounts.person ?? 0;
    const vehicleCount = classCounts.vehicle ?? 0;
    const buildingCount =
      (classCounts.building_damaged ?? 0) + (classCounts.building_intact ?? 0);
    const roadCount =
      (classCounts.road_blocked ?? 0) + (classCounts.road_clear ?? 0);
    const floodCount = classCounts.flood_zone ?? 0;
    const infraCount =
      (classCounts.damaged_infrastructure ?? 0) +
      (classCounts.infrastructure ?? 0);

    return {
      avgConfidence,
      totalAreaSqKm,
      peopleCount,
      vehicleCount,
      buildingCount,
      roadCount,
      floodCount,
      infraCount,
    };
  }, [selectedMission, classCounts]);

  const sev = getSeverityColorClasses(selectedMission.overallSeverity);
  const isAnalyzing = selectedMission.analysisStatus === "analyzing";
  const isLiveAi = selectedMission.dataSource === "live_gemini_ai";

  return (
    <div className="p-4 lg:p-6 max-w-[1440px] mx-auto space-y-6">
      {/* AI Estimate vs Verified Information Disclosure */}
      <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.05] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <div className="flex items-start sm:items-center gap-2.5 text-slate-200">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
          <span>
            <strong className="text-amber-300">AI Estimation Notice:</strong>{" "}
            {isLiveAi
              ? "Detections, damage severities, and scene-relative coordinates are Gemini AI visual estimates — verify with field reconnaissance before life-safety dispatch."
              : "Currently viewing Sample / Simulated demonstration outputs — not verified live field intelligence."}
          </span>
        </div>
        <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap shrink-0">
          {selectedMission.analyzedAt
            ? `Analyzed ${formatUtcTimestamp(selectedMission.analyzedAt)}`
            : "Pending AI Scan"}
        </span>
      </div>

      {/* Top Selector & Trigger Bar */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-[260px]">
            <label
              htmlFor="analysis-mission-picker"
              className="block text-[11px] text-slate-400 mb-1"
            >
              Select Uploaded File or Sample Imagery
            </label>
            <select
              id="analysis-mission-picker"
              value={selectedMission.id}
              onChange={(e) => {
                setSelectedMissionId(e.target.value);
                setActiveDetectionId(null);
                setClassFilter("all");
              }}
              className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3 py-1.5 text-sm font-medium text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            >
              {uploadedMissions.length > 0 && (
                <optgroup label="Uploaded Files">
                  {uploadedMissions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.fileName || "uploaded"})
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Sample Disaster Datasets">
                {sampleMissions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="text-xs text-slate-400 space-y-0.5">
            <div>
              <span className="text-slate-200 font-medium">
                {formatModalityLabel(selectedMission.modality)}
              </span>
              <span className="mx-1.5">·</span>
              <span>{selectedMission.sectorName}</span>
              <span className="mx-1.5">·</span>
              <span
                className={
                  isLiveAi
                    ? "text-amber-300 font-medium"
                    : "text-sky-300 font-medium"
                }
              >
                {formatDataSourceLabel(selectedMission.dataSource)}
              </span>
            </div>
            <div className="font-mono text-[11px]">
              {selectedMission.fileName || "sample_scene.jpg"} · Captured{" "}
              {formatUtcTimestamp(selectedMission.capturedAt)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {permissions.canRunAiAnalysis && (
            <>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => runAiAnalysis(selectedMission.id, false)}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#080C14] hover:bg-amber-400 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Cpu className="h-4 w-4" />
                )}
                <span>
                  {isAnalyzing
                    ? "Analyzing Imagery..."
                    : isDemoMode || !apiStatus.geminiConfigured
                      ? "Run Demo AI Scan"
                      : "Analyze with Gemini AI"}
                </span>
              </button>

              {apiStatus.geminiConfigured && !isDemoMode && (
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => runAiAnalysis(selectedMission.id, true)}
                  className="rounded-lg border border-slate-700 bg-[#080C14] px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-500 whitespace-nowrap"
                >
                  Run Demo Scan
                </button>
              )}
            </>
          )}

          {hasViewPermission("map") && (
            <button
              type="button"
              onClick={() => selectMissionAndNavigate(selectedMission.id, "map")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080C14] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 whitespace-nowrap"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Disaster Map</span>
            </button>
          )}

          {hasViewPermission("planner") && (
            <button
              type="button"
              onClick={() => selectMissionAndNavigate(selectedMission.id, "planner")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080C14] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 whitespace-nowrap"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Response Plan</span>
            </button>
          )}
        </div>
      </div>

      {/* Explicit Error Handling with Demo Mode Fallback */}
      {selectedMission.analysisStatus === "error" && selectedMission.analysisError && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-red-300">
              Gemini Imagery Analysis Error
            </p>
            <p className="text-xs text-red-200">{selectedMission.analysisError}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => runAiAnalysis(selectedMission.id, false)}
              className="rounded-lg border border-red-400/40 bg-[#080C14] px-3 py-1.5 text-xs font-medium text-slate-100 hover:border-amber-400 whitespace-nowrap"
            >
              Retry Live AI
            </button>
            <button
              type="button"
              onClick={() => runAiAnalysis(selectedMission.id, true)}
              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#080C14] hover:bg-amber-400 whitespace-nowrap"
            >
              Use Demo Mode
            </button>
          </div>
        </div>
      )}

      {/* AI Results Dashboard Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-3.5">
          <p className="text-[11px] text-slate-400">Est. Damage Severity</p>
          <p className={`mt-1 text-lg font-bold ${sev.text}`}>
            {selectedMission.overallSeverity}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {isLiveAi ? "Gemini AI estimate" : "Simulated estimate"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-3.5">
          <p className="text-[11px] text-slate-400">Mean Confidence</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-100">
            {dashboardMetrics.avgConfidence}%
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {selectedMission.detections.length} objects scored
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-3.5">
          <p className="text-[11px] text-slate-400">People &amp; Vehicles</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-amber-300">
            {dashboardMetrics.peopleCount} / {dashboardMetrics.vehicleCount}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Life-safety targets</p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-3.5">
          <p className="text-[11px] text-slate-400">Buildings &amp; Infra</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-orange-300">
            {dashboardMetrics.buildingCount} / {dashboardMetrics.infraCount}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Structural detections</p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-3.5">
          <p className="text-[11px] text-slate-400">Roads &amp; Floods</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-sky-300">
            {dashboardMetrics.roadCount} / {dashboardMetrics.floodCount}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Corridors &amp; water</p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-3.5">
          <p className="text-[11px] text-slate-400">Affected Footprint</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-100">
            {dashboardMetrics.totalAreaSqKm.toFixed(1)} km²
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {selectedMission.affectedZones.length} mapped zone
            {selectedMission.affectedZones.length === 1 ? "" : "s"}
          </p>
        </div>
      </section>

      {/* Main Annotated Imagery + Detection Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Annotated Imagery + Structured Disaster Assessment Summary */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs">
                <span className={`font-semibold ${sev.text}`}>
                  {selectedMission.overallSeverity} Estimated Severity
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-300 font-mono tabular-nums">
                  {visibleDetections.length} bounding overlays
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowBoxes(!showBoxes)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-amber-300"
              >
                {showBoxes ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Hide Boxes</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Show Boxes</span>
                  </>
                )}
              </button>
            </div>

            <div className="relative bg-black">
              <img
                src={selectedMission.imageUrl}
                alt={selectedMission.title}
                referrerPolicy="no-referrer"
                className="w-full h-auto block select-none"
              />

              {showBoxes && (
                <svg
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  {visibleDetections.map((det) => {
                    const [ymin, xmin, ymax, xmax] = det.bbox;
                    const color = getDetectionClassColor(det.detectionClass);
                    const isFocused = activeDetectionId === det.id;
                    const width = Math.max(10, xmax - xmin);
                    const height = Math.max(10, ymax - ymin);

                    return (
                      <g
                        key={det.id}
                        className="pointer-events-auto cursor-pointer"
                        onClick={() => setActiveDetectionId(det.id)}
                      >
                        <rect
                          x={xmin}
                          y={ymin}
                          width={width}
                          height={height}
                          fill={isFocused ? `${color}28` : `${color}12`}
                          stroke={color}
                          strokeWidth={isFocused ? 4 : 2.5}
                        />
                        <rect
                          x={xmin}
                          y={Math.max(0, ymin - 28)}
                          width={Math.min(360, Math.max(150, det.label.length * 8 + 60))}
                          height={26}
                          fill="#080C14"
                          fillOpacity="0.9"
                        />
                        <text
                          x={xmin + 6}
                          y={Math.max(18, ymin - 10)}
                          fill={color}
                          fontSize="15"
                          fontWeight="600"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {det.label.slice(0, 24)} ({Math.round(det.confidence * 100)}%)
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}

              {isAnalyzing && (
                <div className="absolute inset-0 bg-[#080C14]/80 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <div className="relative flex h-12 w-12 items-center justify-center">
                    <Loader2 className="h-10 w-10 text-amber-400 animate-spin" />
                  </div>
                  <p className="text-sm font-semibold text-slate-100">
                    {isDemoMode || !apiStatus.geminiConfigured
                      ? "Running Demo Mode Detection Pass..."
                      : "Gemini Multimodal Vision Analyzing Imagery..."}
                  </p>
                  <p className="text-xs text-slate-300 max-w-sm">
                    Classifying people, vehicles, buildings, roads, flood zones, and
                    damaged infrastructure with confidence scores.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Structured Disaster Assessment Summary */}
          <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100">
                Structured Disaster Assessment Summary
              </h2>
              <span
                className={`text-xs font-medium ${
                  isLiveAi ? "text-amber-300" : "text-sky-300"
                }`}
              >
                {isLiveAi ? "AI-Estimated Assessment" : "Sample / Simulated Assessment"}
              </span>
            </div>

            {isAnalyzing ? (
              <div className="space-y-2.5 animate-pulse">
                <div className="h-3.5 bg-slate-800 rounded w-5/6" />
                <div className="h-3.5 bg-slate-800 rounded w-4/6" />
                <div className="h-3.5 bg-slate-800 rounded w-3/4" />
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div>
                  <p className="text-[11px] font-medium text-slate-400 mb-1">
                    Situation Overview
                  </p>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {selectedMission.structuredSummary?.situationOverview ||
                      selectedMission.summary}
                  </p>
                </div>

                {selectedMission.structuredSummary?.keyFindings &&
                  selectedMission.structuredSummary.keyFindings.length > 0 && (
                    <div>
                      <p className="text-[11px] font-medium text-slate-400 mb-1.5">
                        Key Visual Findings
                      </p>
                      <ul className="space-y-1.5 text-slate-300">
                        {selectedMission.structuredSummary.keyFindings.map(
                          (finding, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-amber-400 mt-0.5">•</span>
                              <span>{finding}</span>
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  )}

                {selectedMission.structuredSummary && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-lg border border-slate-800 bg-[#080C14] p-3 space-y-1">
                      <p className="text-[11px] font-medium text-orange-300">
                        Infrastructure &amp; Access Impact
                      </p>
                      <p className="text-slate-300 leading-relaxed">
                        {selectedMission.structuredSummary.infrastructureImpact}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#080C14] p-3 space-y-1">
                      <p className="text-[11px] font-medium text-amber-300">
                        Recommended Immediate Focus
                      </p>
                      <p className="text-slate-300 leading-relaxed">
                        {selectedMission.structuredSummary.recommendedFocus}
                      </p>
                    </div>
                  </div>
                )}

                <p className="text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-800/70">
                  Provenance:{" "}
                  {selectedMission.structuredSummary?.verificationNotice ||
                    selectedMission.coordinateSourceNote}
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Right: Class Filter & Clean Detection Results Dashboard */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800/80 bg-[#0F1622] flex flex-col">
          <div className="p-4 border-b border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">
                Detected Objects &amp; Hazards
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {selectedMission.detections.length} total
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setClassFilter("all")}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  classFilter === "all"
                    ? "bg-amber-500 text-[#080C14]"
                    : "bg-[#080C14] text-slate-300 border border-slate-800 hover:border-slate-600"
                }`}
              >
                All ({selectedMission.detections.length})
              </button>
              {(Object.keys(classCounts) as DetectionClass[]).map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassFilter(cls)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                    classFilter === cls
                      ? "bg-amber-500 text-[#080C14]"
                      : "bg-[#080C14] text-slate-300 border border-slate-800 hover:border-slate-600"
                  }`}
                >
                  {formatDetectionClassLabel(cls)} ({classCounts[cls]})
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-800/70 max-h-[680px] overflow-y-auto">
            {isAnalyzing ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="rounded-lg border border-slate-800 bg-[#080C14] p-3.5 space-y-2 animate-pulse"
                  >
                    <div className="h-3 bg-slate-800 rounded w-1/3" />
                    <div className="h-4 bg-slate-800 rounded w-2/3" />
                    <div className="h-3 bg-slate-800 rounded w-full" />
                  </div>
                ))}
              </div>
            ) : visibleDetections.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                <p>No detections logged for this imagery frame yet.</p>
                <button
                  type="button"
                  onClick={() => runAiAnalysis(selectedMission.id, false)}
                  className="text-amber-400 hover:text-amber-300 font-medium"
                >
                  {isDemoMode || !apiStatus.geminiConfigured
                    ? "Run Demo AI Scan"
                    : "Analyze with Gemini AI"}
                </button>
              </div>
            ) : (
              visibleDetections.map((det) => {
                const detSev = getSeverityColorClasses(det.severity);
                const color = getDetectionClassColor(det.detectionClass);
                const isSelected = activeDetectionId === det.id;

                return (
                  <button
                    key={det.id}
                    type="button"
                    onClick={() =>
                      setActiveDetectionId(isSelected ? null : det.id)
                    }
                    className={`w-full text-left p-4 transition-colors space-y-1.5 ${
                      isSelected ? "bg-amber-500/[0.06]" : "hover:bg-slate-800/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-semibold"
                        style={{ color }}
                      >
                        {formatDetectionClassLabel(det.detectionClass)}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-300">
                        {Math.round(det.confidence * 100)}% conf ·{" "}
                        <span className={detSev.text}>{det.severity}</span>
                      </span>
                    </div>

                    <p className="text-sm font-medium text-slate-100">
                      {det.label}
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {det.notes}
                    </p>

                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 pt-1">
                      <span>
                        Est. {det.lat.toFixed(4)}, {det.lon.toFixed(4)}
                      </span>
                      <span>{formatUtcTimestamp(det.detectedAt)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
