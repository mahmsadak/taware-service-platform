import React, { useMemo, useState } from "react";
import {
  MapPin,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
} from "lucide-react";
import { useDisasterContext } from "../context/DisasterContext";
import { DataSourceOrigin, DisasterType } from "../types/disaster";
import {
  formatDataSourceLabel,
  formatModalityLabel,
  formatShortTime,
  formatUtcTimestamp,
  getSeverityColorClasses,
} from "../utils/formatters";

export function LiveMonitoringPage() {
  const {
    missions,
    telemetryPackets,
    liveFeedRunning,
    setLiveFeedRunning,
    lastRefreshedAt,
    refreshMonitoringFeed,
    ingestSimulatedTelemetryPacket,
    selectMissionAndNavigate,
  } = useDisasterContext();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "critical" | "pending" | "completed"
  >("all");
  const [disasterFilter, setDisasterFilter] = useState<"all" | DisasterType>("all");
  const [originFilter, setOriginFilter] = useState<"all" | DataSourceOrigin>("all");
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshMonitoringFeed();
    } finally {
      setRefreshing(false);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredMissions = useMemo(() => {
    return missions.filter((m) => {
      if (disasterFilter !== "all" && m.disasterType !== disasterFilter) return false;
      if (originFilter !== "all" && m.dataSource !== originFilter) return false;
      if (statusFilter === "critical" && m.overallSeverity !== "Critical" && m.overallSeverity !== "High") {
        return false;
      }
      if (statusFilter === "pending" && m.analysisStatus !== "pending" && m.analysisStatus !== "analyzing") {
        return false;
      }
      if (statusFilter === "completed" && m.analysisStatus !== "completed") {
        return false;
      }
      if (normalizedQuery) {
        const haystack = [
          m.title,
          m.sectorName,
          m.region,
          m.disasterType,
          m.fileName ?? "",
          m.summary,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [missions, disasterFilter, originFilter, statusFilter, normalizedQuery]);

  const filteredPackets = useMemo(() => {
    return telemetryPackets.filter((pkt) => {
      if (originFilter === "live_gemini_ai") return false; // Telemetry stream is explicitly simulated
      if (statusFilter === "critical" && !pkt.anomalyDetected) return false;
      if (normalizedQuery) {
        const haystack = [pkt.platformId, pkt.sectorName, pkt.note, pkt.modality]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [telemetryPackets, originFilter, statusFilter, normalizedQuery]);

  const severityBreakdown = useMemo(() => {
    const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    filteredMissions.forEach((m) => {
      counts[m.overallSeverity] += 1;
    });
    return counts;
  }, [filteredMissions]);

  const chartPoints = useMemo(() => {
    const slice = filteredPackets.slice(0, 12).reverse();
    if (slice.length === 0) return "";
    const maxWind = Math.max(35, ...slice.map((p) => p.windKnots));
    return slice
      .map((p, idx) => {
        const x = slice.length === 1 ? 300 : (idx / (slice.length - 1)) * 560 + 20;
        const y = 120 - (p.windKnots / maxWind) * 90;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [filteredPackets]);

  return (
    <div className="p-4 lg:p-6 max-w-[1440px] mx-auto space-y-6">
      {/* Explicit Simulation Notice + Stream Controls */}
      <div className="rounded-xl border border-sky-500/30 bg-sky-500/[0.06] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-sky-300">
            Simulated Sensor Stream &amp; Live Incident Monitor
          </p>
          <p className="text-xs text-slate-300">
            Incoming UAV/satellite telemetry packets are simulated demonstration feeds.
            Uploaded incidents and Gemini AI assessments appear alongside them with clear source labels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080C14] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setLiveFeedRunning(!liveFeedRunning)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              liveFeedRunning
                ? "bg-amber-500 text-[#080C14] hover:bg-amber-400"
                : "border border-slate-700 bg-[#080C14] text-slate-200 hover:border-amber-500/50"
            }`}
          >
            {liveFeedRunning ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause Feed</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Start Simulated Feed</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={ingestSimulatedTelemetryPacket}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080C14] px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Inject Packet</span>
          </button>
        </div>
      </div>

      {/* Functional Search & Multi-Faceted Filters */}
      <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search locations, sectors, incident titles, filenames, or platforms..."
            className="w-full rounded-lg border border-slate-800 bg-[#080C14] pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by incident status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as "all" | "critical" | "pending" | "completed"
              )
            }
            className="rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="critical">Critical / Anomaly</option>
            <option value="pending">Pending / Analyzing</option>
            <option value="completed">Analysis Completed</option>
          </select>

          <select
            aria-label="Filter by disaster type"
            value={disasterFilter}
            onChange={(e) =>
              setDisasterFilter(e.target.value as "all" | DisasterType)
            }
            className="rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">All Disaster Types</option>
            <option value="flood">Flood</option>
            <option value="earthquake">Earthquake</option>
            <option value="wildfire">Wildfire</option>
            <option value="cyclone">Cyclone</option>
            <option value="landslide">Landslide</option>
            <option value="other">Other</option>
          </select>

          <select
            aria-label="Filter by data source origin"
            value={originFilter}
            onChange={(e) =>
              setOriginFilter(e.target.value as "all" | DataSourceOrigin)
            }
            className="rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">All Data Sources</option>
            <option value="live_gemini_ai">Live Gemini AI Only</option>
            <option value="sample_simulated">Sample / Simulated Only</option>
          </select>

          <span className="text-[11px] font-mono tabular-nums text-slate-400 pl-1 whitespace-nowrap">
            Refreshed {formatShortTime(lastRefreshedAt)}
          </span>
        </div>
      </section>

      {/* Active Incident Status & Affected Locations Monitor */}
      <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Incident Status &amp; Affected Locations
            </h2>
            <p className="text-xs text-slate-400">
              Showing {filteredMissions.length} of {missions.length} active or uploaded datasets
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-xs font-mono tabular-nums">
            <span className="text-red-400">{severityBreakdown.Critical} Critical</span>
            <span className="text-orange-400">{severityBreakdown.High} High</span>
            <span className="text-amber-400">{severityBreakdown.Medium} Medium</span>
          </div>
        </div>

        {filteredMissions.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-xs text-slate-300">
              No incidents match your current search or filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
                setDisasterFilter("all");
                setOriginFilter("all");
              }}
              className="text-xs font-medium text-amber-400 hover:text-amber-300"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800/80 text-slate-400">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Incident / File</th>
                  <th className="py-2.5 px-4 font-medium">Affected Location</th>
                  <th className="py-2.5 px-4 font-medium">Status &amp; Severity</th>
                  <th className="py-2.5 px-4 font-medium">Timestamps (UTC)</th>
                  <th className="py-2.5 px-4 font-medium">Origin</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredMissions.map((m) => {
                  const sev = getSeverityColorClasses(m.overallSeverity);
                  return (
                    <tr key={m.id} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-100">{m.title}</div>
                        <div className="text-[11px] text-slate-400 capitalize">
                          {m.disasterType} · {formatModalityLabel(m.modality)}
                          {m.fileName ? ` · ${m.fileName}` : ""}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-200">
                          {m.sectorName} · {m.region}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-400">
                          {m.centerLat.toFixed(4)}, {m.centerLon.toFixed(4)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className={`font-semibold ${sev.text}`}>
                          {m.overallSeverity}
                        </div>
                        <div className="text-[11px] text-slate-400 capitalize">
                          Pipeline: {m.analysisStatus} ({m.detections.length} detections)
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[11px] text-slate-300">
                        <div>Cap: {formatUtcTimestamp(m.capturedAt)}</div>
                        <div className="text-slate-400">
                          Up: {formatUtcTimestamp(m.uploadedAt)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={
                            m.dataSource === "live_gemini_ai"
                              ? "text-amber-300 font-medium"
                              : "text-sky-300"
                          }
                        >
                          {formatDataSourceLabel(m.dataSource)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => selectMissionAndNavigate(m.id, "analysis")}
                          className="text-amber-400 hover:text-amber-300 font-medium"
                        >
                          AI View
                        </button>
                        <button
                          type="button"
                          onClick={() => selectMissionAndNavigate(m.id, "map")}
                          className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                        >
                          <MapPin className="h-3 w-3" />
                          <span>Map</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Incoming Simulated Telemetry Trend + Packet Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-xl border border-slate-800/80 bg-[#0F1622] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Simulated Sensor Wind &amp; Anomaly Feed
              </h2>
              <p className="text-xs text-slate-400">
                Filtered telemetry packets ({filteredPackets.length} shown)
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-400">
              {liveFeedRunning && (
                <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
              )}
              <span>{liveFeedRunning ? "Simulated Live" : "Paused"}</span>
            </span>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080C14] p-3">
            <svg viewBox="0 0 600 140" className="w-full h-36 overflow-visible">
              {[30, 65, 100].map((y) => (
                <line
                  key={y}
                  x1="20"
                  y1={y}
                  x2="580"
                  y2={y}
                  stroke="rgba(148,163,184,0.12)"
                  strokeDasharray="3 3"
                />
              ))}
              {chartPoints && (
                <polyline
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2"
                  points={chartPoints}
                />
              )}
              {filteredPackets
                .slice(0, 12)
                .reverse()
                .map((p, idx, arr) => {
                  const maxWind = Math.max(35, ...arr.map((i) => i.windKnots));
                  const x = arr.length === 1 ? 300 : (idx / (arr.length - 1)) * 560 + 20;
                  const y = 120 - (p.windKnots / maxWind) * 90;
                  return (
                    <circle
                      key={p.id}
                      cx={x}
                      cy={y}
                      r={p.anomalyDetected ? 4.5 : 3}
                      fill={p.anomalyDetected ? "#EF4444" : "#F59E0B"}
                    />
                  );
                })}
            </svg>
            <div className="flex items-center justify-between text-[11px] text-slate-400 px-2 pt-1">
              <span>Amber: Wind speed (kt)</span>
              <span>Red: Simulated anomaly flag</span>
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
          <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Incoming Platform Telemetry Stream (Simulated)
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {filteredPackets.length} packets
            </span>
          </div>

          {filteredPackets.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No simulated telemetry packets match the active search or filter criteria.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[340px]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800/80 text-slate-400 sticky top-0 bg-[#0F1622]">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Time</th>
                    <th className="py-2.5 px-4 font-medium">Platform</th>
                    <th className="py-2.5 px-4 font-medium">Location</th>
                    <th className="py-2.5 px-4 font-medium text-right">Wind</th>
                    <th className="py-2.5 px-4 font-medium">Observation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredPackets.map((pkt) => (
                    <tr key={pkt.id} className="hover:bg-slate-800/35">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        {formatShortTime(pkt.timestamp)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-amber-300 whitespace-nowrap">
                        {pkt.platformId}
                      </td>
                      <td className="py-2.5 px-4 text-slate-200 whitespace-nowrap">
                        {pkt.sectorName}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        {pkt.windKnots} kt
                      </td>
                      <td className="py-2.5 px-4 min-w-[240px]">
                        <span
                          className={
                            pkt.anomalyDetected
                              ? "text-red-300 font-medium"
                              : "text-slate-300"
                          }
                        >
                          {pkt.note}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
