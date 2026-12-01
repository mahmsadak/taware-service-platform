import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileBarChart2,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { useDisasterContext } from "../context/DisasterContext";
import { useAuth } from "../context/AuthContext";
import { RecommendationStatus } from "../types/disaster";
import {
  formatDataSourceLabel,
  formatUtcTimestamp,
  getSeverityColorClasses,
} from "../utils/formatters";

const STATUS_OPTIONS: RecommendationStatus[] = [
  "Recommended",
  "Dispatched",
  "En Route",
  "Resolved",
];

export function ResponsePlannerPage() {
  const {
    missions,
    selectedMission,
    setSelectedMissionId,
    runResponsePlanner,
    updateRecommendationStatus,
    selectMissionAndNavigate,
    isDemoMode,
    apiStatus,
  } = useDisasterContext();
  const { permissions } = useAuth();

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const plan = selectedMission.responsePlan;

  const handleGenerate = async (forceDemo = false) => {
    if (!permissions.canManageResponsePlans) return;
    setGenerating(true);
    setErrorMsg("");
    try {
      await runResponsePlanner(selectedMission.id, forceDemo);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to generate response plan."
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="p-4 lg:p-6 max-w-[1440px] mx-auto space-y-6">
      {/* Unconfirmed Recommendation Guardrail Notice */}
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex items-start gap-3 text-xs text-amber-100">
        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-amber-300">
            Decision Support Only — Not Confirmed Rescue Operations:
          </span>{" "}
          Recommendations below are synthesized by specialized AI agents from imagery detections and simulated or user-entered coordinates. Authorized human commanders must verify conditions before field dispatch.
        </div>
      </div>

      {/* Header Controls */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label
              htmlFor="planner-mission-select"
              className="block text-[11px] text-slate-400 mb-1"
            >
              Incident for Multi-Agent Planning
            </label>
            <select
              id="planner-mission-select"
              value={selectedMission.id}
              onChange={(e) => {
                setSelectedMissionId(e.target.value);
                setErrorMsg("");
              }}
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
            <span>{selectedMission.detections.length} detections</span>
            <span className="mx-1.5">·</span>
            <span>{selectedMission.affectedZones.length} hazard zones</span>
            <span className="mx-1.5">·</span>
            <span
              className={
                getSeverityColorClasses(selectedMission.overallSeverity).text
              }
            >
              {selectedMission.overallSeverity}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permissions.canManageResponsePlans && (
            <button
              type="button"
              disabled={generating}
              onClick={() => handleGenerate(false)}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#080C14] hover:bg-amber-400 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldAlert className="h-4 w-4" />
              )}
              <span>
                {generating
                  ? "Coordinating 4 Agents..."
                  : isDemoMode || !apiStatus.geminiConfigured
                    ? "Generate Demo Response Plan"
                    : "Generate AI Response Plan"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => selectMissionAndNavigate(selectedMission.id, "reports")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080C14] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 whitespace-nowrap"
          >
            <FileBarChart2 className="h-3.5 w-3.5" />
            <span>Mission Report</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs text-red-200">{errorMsg}</p>
          <button
            type="button"
            onClick={() => handleGenerate(true)}
            className="rounded-lg border border-red-400/40 bg-[#080C14] px-3 py-1.5 text-xs font-medium text-slate-100 whitespace-nowrap"
          >
            Generate Demo Plan Instead
          </button>
        </div>
      )}

      {!plan ? (
        <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-100">
            No Multi-Agent Response Plan Generated Yet
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            Run the 4 specialized AI agents — Disaster Assessment, Damage Analysis,
            Geospatial Analysis, and Resource Planning — for{" "}
            <span className="text-slate-200">{selectedMission.title}</span>.
          </p>
          {permissions.canManageResponsePlans && (
            <button
              type="button"
              disabled={generating}
              onClick={() => handleGenerate(false)}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#080C14] hover:bg-amber-400"
            >
              <ShieldAlert className="h-4 w-4" />
              <span>Run Multi-Agent Assessment</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Executive Brief */}
          <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span
                className={
                  plan.dataSource === "live_gemini_ai"
                    ? "text-amber-300 font-semibold"
                    : "text-sky-300 font-semibold"
                }
              >
                {formatDataSourceLabel(plan.dataSource)} · 4-Agent Recommendation Brief
              </span>
              <span className="font-mono tabular-nums">
                Generated {formatUtcTimestamp(plan.generatedAt)}
              </span>
            </div>
            <h2 className="text-base font-semibold text-slate-100">
              Executive Situation Synthesis
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed">
              {plan.executiveSummary}
            </p>
          </section>

          {/* 3 Analytical Agent Outputs */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Agent 1: Disaster Assessment Agent */}
            <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-5 space-y-3">
              <p className="text-[11px] font-mono text-amber-400">Agent 01</p>
              <h3 className="text-sm font-semibold text-slate-100">
                {plan.agents.disasterAssessmentAgent.title}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {plan.agents.disasterAssessmentAgent.summary}
              </p>
              <ul className="space-y-1.5 text-xs text-slate-300 pt-1">
                {plan.agents.disasterAssessmentAgent.keyFindings.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-amber-400 mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Agent 2: Damage Analysis Agent */}
            <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-mono text-amber-400">Agent 02</p>
                <span className="text-xs font-mono text-slate-300">
                  {plan.agents.damageAnalysisAgent.structuralIntegrityScore}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-slate-100">
                {plan.agents.damageAnalysisAgent.title}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {plan.agents.damageAnalysisAgent.summary}
              </p>
              <div className="pt-1 space-y-1">
                <p className="text-[11px] font-medium text-slate-400">
                  Critical Assets at Risk
                </p>
                <ul className="space-y-1 text-xs text-slate-300">
                  {plan.agents.damageAnalysisAgent.criticalAssetsAtRisk.map(
                    (asset, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-orange-400 mt-0.5">•</span>
                        <span>{asset}</span>
                      </li>
                    )
                  )}
                </ul>
              </div>
            </section>

            {/* Agent 3: Geospatial Analysis Agent */}
            <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-5 space-y-3">
              <p className="text-[11px] font-mono text-amber-400">Agent 03</p>
              <h3 className="text-sm font-semibold text-slate-100">
                {plan.agents.geospatialAnalysisAgent.title}
              </h3>

              <div className="space-y-2 text-xs">
                <div>
                  <p className="text-[11px] font-medium text-emerald-400 mb-1">
                    Viable Access Corridors
                  </p>
                  {plan.agents.geospatialAnalysisAgent.accessCorridors.map((c, i) => (
                    <p key={i} className="text-slate-300">
                      • {c}
                    </p>
                  ))}
                </div>
                <div>
                  <p className="text-[11px] font-medium text-sky-400 mb-1">
                    Staging Zones
                  </p>
                  {plan.agents.geospatialAnalysisAgent.stagingZones.map((s, i) => (
                    <p key={i} className="text-slate-300">
                      • {s}
                    </p>
                  ))}
                </div>
                <div>
                  <p className="text-[11px] font-medium text-red-400 mb-1">
                    Hazards to Avoid
                  </p>
                  {plan.agents.geospatialAnalysisAgent.hazardsToAvoid.map((h, i) => (
                    <p key={i} className="text-slate-300">
                      • {h}
                    </p>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Agent 4: Resource Planning Agent */}
          <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
            <div className="p-5 border-b border-slate-800/80 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100">
                  Agent 04 · {plan.agents.resourcePlanningAgent.title}
                </h3>
                <span className="text-xs font-mono text-amber-400">
                  {plan.agents.resourcePlanningAgent.recommendations.length} Proposed Actions
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Immediate Priority:{" "}
                <span className="text-slate-100 font-medium">
                  {plan.agents.resourcePlanningAgent.immediatePriority}
                </span>
              </p>
            </div>

            <div className="divide-y divide-slate-800/70">
              {plan.agents.resourcePlanningAgent.recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="p-4 lg:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          rec.priority.startsWith("P1")
                            ? "text-red-400"
                            : rec.priority.startsWith("P2")
                              ? "text-amber-400"
                              : "text-sky-400"
                        }`}
                      >
                        {rec.priority}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300">{rec.targetSector}</span>
                      <span className="text-slate-500">·</span>
                      <span className="font-mono tabular-nums text-slate-400">
                        Est. ETA {rec.estimatedEtaMinutes} min
                      </span>
                    </div>

                    <p className="text-sm font-semibold text-slate-100">
                      {rec.unitType}
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {rec.rationale}
                    </p>
                  </div>

                  {/* Interactive Command Status Selector */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {STATUS_OPTIONS.map((status) => {
                      const active = rec.status === status;
                      return (
                        <button
                          key={status}
                          type="button"
                          disabled={!permissions.canManageResponsePlans}
                          onClick={() =>
                            updateRecommendationStatus(
                              selectedMission.id,
                              rec.id,
                              status
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                            active
                              ? status === "Resolved"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                : status === "Dispatched" || status === "En Route"
                                  ? "bg-amber-500 text-[#080C14]"
                                  : "bg-slate-700 text-slate-100"
                              : "bg-[#080C14] text-slate-400 border border-slate-800 hover:text-slate-200"
                          }`}
                        >
                          {active && status === "Resolved" && (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          <span>{status}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
