import React, { createContext, useContext, useEffect, useState } from "react";
import {
  INITIAL_ACTIVITY_LOG,
  SAMPLE_MISSIONS,
  SIMULATED_TELEMETRY_PACKETS,
} from "../data/sampleMissions";
import {
  ActivityLogEntry,
  DisasterType,
  MissionItem,
  NavigationView,
  RecommendationStatus,
  SourceModality,
  TelemetryStreamPacket,
} from "../types/disaster";
import { useAuth } from "./AuthContext";
import { buildSimulatedAnalysis, buildSimulatedResponsePlan } from "../utils/demoEngine";

export interface NewMissionInput {
  title: string;
  disasterType: DisasterType;
  modality: SourceModality;
  sectorName: string;
  region: string;
  capturedAt: string;
  centerLat: number;
  centerLon: number;
  coordinateSourceNote: string;
  sensorInfo: string;
  imageUrl: string;
  videoFileName?: string;
  fileName?: string;
  fileSizeBytes?: number;
  mediaType?: "image" | "video";
}

interface ApiStatus {
  checked: boolean;
  geminiConfigured: boolean;
  model: string;
}

interface DisasterContextValue {
  activeView: NavigationView;
  setActiveView: (view: NavigationView) => void;
  missions: MissionItem[];
  selectedMissionId: string;
  selectedMission: MissionItem;
  setSelectedMissionId: (id: string) => void;
  selectMissionAndNavigate: (id: string, view: NavigationView) => void;
  isDemoMode: boolean;
  setIsDemoMode: (val: boolean) => void;
  apiStatus: ApiStatus;
  activityLog: ActivityLogEntry[];
  telemetryPackets: TelemetryStreamPacket[];
  liveFeedRunning: boolean;
  setLiveFeedRunning: (val: boolean) => void;
  lastRefreshedAt: string;
  refreshMonitoringFeed: () => Promise<void>;
  ingestSimulatedTelemetryPacket: () => void;
  addMission: (input: NewMissionInput, autoAnalyze?: boolean) => Promise<string>;
  addMissionsBatch: (inputs: NewMissionInput[], autoAnalyzeFirst?: boolean) => Promise<string[]>;
  runAiAnalysis: (missionId: string, forceDemo?: boolean) => Promise<void>;
  runResponsePlanner: (missionId: string, forceDemo?: boolean) => Promise<void>;
  updateRecommendationStatus: (
    missionId: string,
    recommendationId: string,
    status: RecommendationStatus
  ) => void;
  deleteMission: (missionId: string) => void;
}

const DisasterContext = createContext<DisasterContextValue | null>(null);

async function imageUrlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  if (url.startsWith("data:")) {
    const header = url.slice(5, url.indexOf(";"));
    return { base64: url, mimeType: header || "image/jpeg" };
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Could not load imagery asset for analysis.");
  }
  const blob = await response.blob();
  const mimeType = blob.type || "image/jpeg";
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve({ base64: reader.result, mimeType });
      } else {
        reject(new Error("Failed to encode image bytes."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read image blob."));
    reader.readAsDataURL(blob);
  });
}

export function DisasterProvider({ children }: { children: React.ReactNode }) {
  const { getAuthHeaders } = useAuth();
  const [activeView, setActiveView] = useState<NavigationView>("dashboard");
  const [missions, setMissions] = useState<MissionItem[]>(SAMPLE_MISSIONS);
  const [selectedMissionId, setSelectedMissionId] = useState<string>(SAMPLE_MISSIONS[0].id);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [apiStatus, setApiStatus] = useState<ApiStatus>({
    checked: false,
    geminiConfigured: false,
    model: "gemini-4-hydrogen",
  });
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>(INITIAL_ACTIVITY_LOG);
  const [liveFeedRunning, setLiveFeedRunning] = useState<boolean>(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>(() => new Date().toISOString());
  const [telemetryPackets, setTelemetryPackets] = useState<TelemetryStreamPacket[]>(() =>
    SIMULATED_TELEMETRY_PACKETS.map((pkt, i) => ({
      ...pkt,
      id: `pkt-init-${i}`,
      timestamp: new Date(Date.now() - (i + 1) * 45000).toISOString(),
    }))
  );

  const checkApiHealth = async () => {
    try {
      const res = await fetch("/api/health");
      const data = await res.json();
      const configured = Boolean(data?.geminiConfigured);
      setApiStatus({
        checked: true,
        geminiConfigured: configured,
        model: data?.model || "gemini-4-hydrogen",
      });
      if (!configured) {
        setIsDemoMode(true);
      }
    } catch {
      setApiStatus({ checked: true, geminiConfigured: false, model: "gemini-4-hydrogen" });
      setIsDemoMode(true);
    }
  };

  useEffect(() => {
    void checkApiHealth();
  }, []);

  const ingestSimulatedTelemetryPacket = () => {
    const template =
      SIMULATED_TELEMETRY_PACKETS[Math.floor(Math.random() * SIMULATED_TELEMETRY_PACKETS.length)];
    const pkt: TelemetryStreamPacket = {
      ...template,
      id: `pkt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      windKnots: Math.max(4, template.windKnots + Math.floor(Math.random() * 7) - 3),
      altitudeMeters: template.altitudeMeters,
    };
    setTelemetryPackets((prev) => [pkt, ...prev].slice(0, 24));
  };

  const refreshMonitoringFeed = async () => {
    await checkApiHealth();
    ingestSimulatedTelemetryPacket();
    setLastRefreshedAt(new Date().toISOString());
  };

  useEffect(() => {
    if (!liveFeedRunning) return;
    const timer = setInterval(() => {
      ingestSimulatedTelemetryPacket();
      setLastRefreshedAt(new Date().toISOString());
    }, 3500);
    return () => clearInterval(timer);
  }, [liveFeedRunning]);

  const appendActivity = (
    missionId: string,
    missionTitle: string,
    action: string,
    dataSource: "sample_simulated" | "live_gemini_ai"
  ) => {
    setActivityLog((prev) => [
      {
        id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toISOString(),
        missionId,
        missionTitle,
        action,
        dataSource,
      },
      ...prev,
    ]);
  };

  const selectedMission =
    missions.find((m) => m.id === selectedMissionId) || missions[0];

  const selectMissionAndNavigate = (id: string, view: NavigationView) => {
    setSelectedMissionId(id);
    setActiveView(view);
  };

  const runAiAnalysis = async (missionId: string, forceDemo = false) => {
    const target = missions.find((m) => m.id === missionId);
    if (!target) return;

    setMissions((prev) =>
      prev.map((m) =>
        m.id === missionId
          ? { ...m, analysisStatus: "analyzing", analysisError: undefined }
          : m
      )
    );

    const useDemo = forceDemo || isDemoMode || !apiStatus.geminiConfigured;

    if (useDemo) {
      await new Promise((r) => setTimeout(r, 850));
      const sim = buildSimulatedAnalysis(target);
      setMissions((prev) =>
        prev.map((m) =>
          m.id === missionId
            ? {
                ...m,
                analysisStatus: "completed",
                dataSource: "sample_simulated",
                overallSeverity: sim.overallSeverity,
                summary: sim.summary,
                structuredSummary: sim.structuredSummary,
                analyzedAt: sim.analyzedAt,
                detections: sim.detections,
                affectedZones: sim.affectedZones,
              }
            : m
        )
      );
      appendActivity(
        target.id,
        target.title,
        `Demo Mode simulated imagery scan completed (${sim.detections.length} objects)`,
        "sample_simulated"
      );
      return;
    }

    try {
      const { base64, mimeType } = await imageUrlToBase64(target.imageUrl);
      const res = await fetch("/api/analyze-imagery", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          metadata: {
            title: target.title,
            disasterType: target.disasterType,
            modality: target.modality,
            sectorName: target.sectorName,
            centerLat: target.centerLat,
            centerLon: target.centerLon,
            capturedAt: target.capturedAt,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Analysis failed with status ${res.status}`);
      }

      setMissions((prev) =>
        prev.map((m) =>
          m.id === missionId
            ? {
                ...m,
                analysisStatus: "completed",
                analysisError: undefined,
                dataSource: "live_gemini_ai",
                overallSeverity: data.overallSeverity,
                summary: data.summary,
                structuredSummary: data.structuredSummary,
                analyzedAt: data.analyzedAt,
                detections: data.detections ?? [],
                affectedZones: data.affectedZones ?? [],
              }
            : m
        )
      );
      appendActivity(
        target.id,
        target.title,
        `Gemini AI imagery analysis completed (${(data.detections ?? []).length} detections, ${data.overallSeverity})`,
        "live_gemini_ai"
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to analyze imagery.";
      setMissions((prev) =>
        prev.map((m) =>
          m.id === missionId
            ? {
                ...m,
                analysisStatus: "error",
                analysisError: message,
              }
            : m
        )
      );
      appendActivity(
        target.id,
        target.title,
        `AI analysis error: ${message}`,
        "live_gemini_ai"
      );
    }
  };

  const runResponsePlanner = async (missionId: string, forceDemo = false) => {
    const target = missions.find((m) => m.id === missionId);
    if (!target) return;

    const useDemo = forceDemo || isDemoMode || !apiStatus.geminiConfigured;

    if (useDemo) {
      await new Promise((r) => setTimeout(r, 750));
      const plan = buildSimulatedResponsePlan(target);
      setMissions((prev) =>
        prev.map((m) => (m.id === missionId ? { ...m, responsePlan: plan } : m))
      );
      appendActivity(
        target.id,
        target.title,
        `Demo Mode multi-agent response plan generated (${plan.agents.resourcePlanningAgent.recommendations.length} recommendations)`,
        "sample_simulated"
      );
      return;
    }

    const res = await fetch("/api/generate-response-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({ mission: target }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || `Planner failed with status ${res.status}`);
    }

    setMissions((prev) =>
      prev.map((m) => (m.id === missionId ? { ...m, responsePlan: data } : m))
    );
    appendActivity(
      target.id,
      target.title,
      `Gemini AI multi-agent emergency plan generated (${data.agents?.resourcePlanningAgent?.recommendations?.length ?? 0} recommendations)`,
      "live_gemini_ai"
    );
  };

  const createMissionRecord = (
    input: NewMissionInput,
    indexOffset: number,
    autoAnalyze: boolean
  ): MissionItem => {
    const id = `msn-usr-${Date.now()}-${indexOffset}`;
    return {
      id,
      title: input.title.trim(),
      disasterType: input.disasterType,
      modality: input.modality,
      sectorName: input.sectorName.trim() || "Sector Unassigned",
      region: input.region.trim() || "Field Survey Area",
      capturedAt: input.capturedAt || new Date().toISOString(),
      uploadedAt: new Date().toISOString(),
      centerLat: input.centerLat,
      centerLon: input.centerLon,
      coordinateSourceNote: input.coordinateSourceNote,
      sensorInfo: input.sensorInfo,
      imageUrl: input.imageUrl,
      videoFileName: input.videoFileName,
      fileName: input.fileName || input.videoFileName || "uploaded-imagery.jpg",
      fileSizeBytes: input.fileSizeBytes,
      mediaType: input.mediaType || (input.videoFileName ? "video" : "image"),
      uploadStatus: "Uploaded",
      dataSource: isDemoMode || !apiStatus.geminiConfigured ? "sample_simulated" : "live_gemini_ai",
      analysisStatus: autoAnalyze ? "analyzing" : "pending",
      overallSeverity: "Medium",
      summary: "Uploaded imagery awaiting automated object detection and damage evaluation.",
      detections: [],
      affectedZones: [],
    };
  };

  const addMission = async (input: NewMissionInput, autoAnalyze = true): Promise<string> => {
    const newMission = createMissionRecord(input, 0, autoAnalyze);

    setMissions((prev) => [newMission, ...prev]);
    setSelectedMissionId(newMission.id);
    appendActivity(
      newMission.id,
      newMission.title,
      `Uploaded ${newMission.fileName || newMission.sensorInfo}`,
      newMission.dataSource
    );

    if (autoAnalyze) {
      setActiveView("analysis");
      setTimeout(() => {
        void runAiAnalysisOnMission(newMission);
      }, 50);
    }

    return newMission.id;
  };

  const addMissionsBatch = async (
    inputs: NewMissionInput[],
    autoAnalyzeFirst = false
  ): Promise<string[]> => {
    if (inputs.length === 0) return [];
    const created = inputs.map((inp, idx) =>
      createMissionRecord(inp, idx, autoAnalyzeFirst && idx === 0)
    );

    setMissions((prev) => [...created, ...prev]);
    setSelectedMissionId(created[0].id);

    created.forEach((m) => {
      appendActivity(
        m.id,
        m.title,
        `Batch uploaded ${m.fileName || m.sensorInfo} (${m.sectorName})`,
        m.dataSource
      );
    });

    if (autoAnalyzeFirst) {
      setActiveView("analysis");
      setTimeout(() => {
        void runAiAnalysisOnMission(created[0]);
      }, 50);
    }

    return created.map((m) => m.id);
  };

  const runAiAnalysisOnMission = async (target: MissionItem) => {
    const useDemo = isDemoMode || !apiStatus.geminiConfigured;
    if (useDemo) {
      await new Promise((r) => setTimeout(r, 850));
      const sim = buildSimulatedAnalysis(target);
      setMissions((prev) =>
        prev.map((m) =>
          m.id === target.id
            ? {
                ...m,
                analysisStatus: "completed",
                dataSource: "sample_simulated",
                overallSeverity: sim.overallSeverity,
                summary: sim.summary,
                structuredSummary: sim.structuredSummary,
                analyzedAt: sim.analyzedAt,
                detections: sim.detections,
                affectedZones: sim.affectedZones,
              }
            : m
        )
      );
      appendActivity(
        target.id,
        target.title,
        `Demo Mode simulated scan completed (${sim.detections.length} detections)`,
        "sample_simulated"
      );
      return;
    }

    try {
      const { base64, mimeType } = await imageUrlToBase64(target.imageUrl);
      const res = await fetch("/api/analyze-imagery", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          metadata: {
            title: target.title,
            disasterType: target.disasterType,
            modality: target.modality,
            sectorName: target.sectorName,
            centerLat: target.centerLat,
            centerLon: target.centerLon,
            capturedAt: target.capturedAt,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Analysis failed with status ${res.status}`);
      }
      setMissions((prev) =>
        prev.map((m) =>
          m.id === target.id
            ? {
                ...m,
                analysisStatus: "completed",
                analysisError: undefined,
                dataSource: "live_gemini_ai",
                overallSeverity: data.overallSeverity,
                summary: data.summary,
                structuredSummary: data.structuredSummary,
                analyzedAt: data.analyzedAt,
                detections: data.detections ?? [],
                affectedZones: data.affectedZones ?? [],
              }
            : m
        )
      );
      appendActivity(
        target.id,
        target.title,
        `Gemini AI imagery analysis completed (${(data.detections ?? []).length} detections)`,
        "live_gemini_ai"
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to analyze imagery.";
      setMissions((prev) =>
        prev.map((m) =>
          m.id === target.id
            ? { ...m, analysisStatus: "error", analysisError: message }
            : m
        )
      );
    }
  };

  const updateRecommendationStatus = (
    missionId: string,
    recommendationId: string,
    status: RecommendationStatus
  ) => {
    const target = missions.find((m) => m.id === missionId);
    let unitLabel = "Response Unit";
    setMissions((prev) =>
      prev.map((m) => {
        if (m.id !== missionId || !m.responsePlan) return m;
        const updatedRecs = m.responsePlan.agents.resourcePlanningAgent.recommendations.map((r) => {
          if (r.id === recommendationId) {
            unitLabel = r.unitType;
            return { ...r, status };
          }
          return r;
        });
        return {
          ...m,
          responsePlan: {
            ...m.responsePlan,
            agents: {
              ...m.responsePlan.agents,
              resourcePlanningAgent: {
                ...m.responsePlan.agents.resourcePlanningAgent,
                recommendations: updatedRecs,
              },
            },
          },
        };
      })
    );

    if (target) {
      appendActivity(
        target.id,
        target.title,
        `${unitLabel} status updated to ${status}`,
        target.responsePlan?.dataSource ?? target.dataSource
      );
    }
  };

  const deleteMission = (missionId: string) => {
    setMissions((prev) => {
      const remaining = prev.filter((m) => m.id !== missionId);
      if (remaining.length === 0) return prev; // Keep at least one operational mission
      if (selectedMissionId === missionId) {
        setSelectedMissionId(remaining[0].id);
      }
      return remaining;
    });
  };

  return (
    <DisasterContext.Provider
      value={{
        activeView,
        setActiveView,
        missions,
        selectedMissionId,
        selectedMission,
        setSelectedMissionId,
        selectMissionAndNavigate,
        isDemoMode,
        setIsDemoMode,
        apiStatus,
        activityLog,
        telemetryPackets,
        liveFeedRunning,
        setLiveFeedRunning,
        lastRefreshedAt,
        refreshMonitoringFeed,
        ingestSimulatedTelemetryPacket,
        addMission,
        addMissionsBatch,
        runAiAnalysis,
        runResponsePlanner,
        updateRecommendationStatus,
        deleteMission,
      }}
    >
      {children}
    </DisasterContext.Provider>
  );
}

export function useDisasterContext() {
  const ctx = useContext(DisasterContext);
  if (!ctx) {
    throw new Error("useDisasterContext must be used within a DisasterProvider");
  }
  return ctx;
}
