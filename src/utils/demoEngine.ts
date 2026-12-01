import {
  AgentAnalysisReport,
  AffectedZone,
  DetectionObject,
  MissionItem,
  SeverityLevel,
  StructuredAssessmentSummary,
} from "../types/disaster";

/**
 * Generates transparent, deterministic DEMO detections when Live Gemini API
 * is unavailable or Demo Mode is explicitly selected.
 * Always marks outputs as `dataSource: "sample_simulated"`.
 */
export function buildSimulatedAnalysis(mission: MissionItem): {
  overallSeverity: SeverityLevel;
  summary: string;
  structuredSummary: StructuredAssessmentSummary;
  analyzedAt: string;
  detections: DetectionObject[];
  affectedZones: AffectedZone[];
} {
  const nowIso = new Date().toISOString();
  const baseLat = mission.centerLat;
  const baseLon = mission.centerLon;

  const isFlood = mission.disasterType === "flood" || mission.disasterType === "cyclone";
  const isFire = mission.disasterType === "wildfire";

  const overallSeverity: SeverityLevel =
    mission.disasterType === "other" ? "Medium" : "High";

  const detections: DetectionObject[] = [
    {
      id: `det-demo-${Date.now()}-1`,
      label: isFire
        ? "Simulated Thermal Perimeter"
        : isFlood
          ? "Simulated Inundated Corridor"
          : "Simulated Damaged Building Cluster",
      detectionClass: isFire ? "fire_front" : isFlood ? "flood_zone" : "building_damaged",
      confidence: 0.89,
      severity: "High",
      bbox: [220, 180, 560, 610],
      lat: Number((baseLat + 0.0018).toFixed(5)),
      lon: Number((baseLon - 0.0021).toFixed(5)),
      notes: "Demo Mode simulated detection. Run Live Gemini AI for real visual bounding boxes.",
      detectedAt: nowIso,
      dataSource: "sample_simulated",
    },
    {
      id: `det-demo-${Date.now()}-2`,
      label: "Simulated Stranded Vehicle Group",
      detectionClass: "vehicle",
      confidence: 0.84,
      severity: "Medium",
      bbox: [580, 320, 720, 520],
      lat: Number((baseLat - 0.0015).toFixed(5)),
      lon: Number((baseLon + 0.0012).toFixed(5)),
      notes: "Demo Mode placeholder vehicle marker relative to scene center.",
      detectedAt: nowIso,
      dataSource: "sample_simulated",
    },
    {
      id: `det-demo-${Date.now()}-3`,
      label: "Simulated Exposed Persons / Responders",
      detectionClass: "person",
      confidence: 0.78,
      severity: "Critical",
      bbox: [390, 650, 485, 735],
      lat: Number((baseLat + 0.0006).toFixed(5)),
      lon: Number((baseLon + 0.0034).toFixed(5)),
      notes: "Demo Mode priority life-safety placeholder; verify with Live Gemini API.",
      detectedAt: nowIso,
      dataSource: "sample_simulated",
    },
    {
      id: `det-demo-${Date.now()}-4`,
      label: "Simulated Obstructed Access Road & Utility Span",
      detectionClass: isFlood ? "road_blocked" : "damaged_infrastructure",
      confidence: 0.81,
      severity: "High",
      bbox: [480, 120, 630, 310],
      lat: Number((baseLat - 0.0009).toFixed(5)),
      lon: Number((baseLon - 0.0031).toFixed(5)),
      notes: "Demo Mode simulated road/infrastructure impact marker.",
      detectedAt: nowIso,
      dataSource: "sample_simulated",
    },
  ];

  const affectedZones: AffectedZone[] = [
    {
      id: `zone-demo-${Date.now()}-1`,
      name: `${mission.sectorName} Simulated Impact Footprint`,
      zoneType: isFire
        ? "thermal_perimeter"
        : mission.disasterType === "cyclone"
          ? "storm_surge"
          : isFlood
            ? "flood_inundation"
            : "structural_collapse",
      severity: overallSeverity,
      estimatedAreaSqKm: 1.8,
      estimatedPopulationAffected: 640,
      polygon: [
        [Number((baseLat + 0.004).toFixed(5)), Number((baseLon - 0.005).toFixed(5))],
        [Number((baseLat + 0.004).toFixed(5)), Number((baseLon + 0.005).toFixed(5))],
        [Number((baseLat - 0.004).toFixed(5)), Number((baseLon + 0.005).toFixed(5))],
        [Number((baseLat - 0.004).toFixed(5)), Number((baseLon - 0.005).toFixed(5))],
      ],
      dataSource: "sample_simulated",
    },
  ];

  const summary = `[DEMO MODE — SIMULATED ASSESSMENT] Offline reconnaissance estimate for ${mission.title} in ${mission.sectorName}. Connect a Gemini API key in Secrets to run live multimodal imagery detection.`;

  const structuredSummary: StructuredAssessmentSummary = {
    situationOverview: summary,
    keyFindings: [
      `Simulated ${mission.disasterType} hazard zone mapped across ${mission.sectorName} (${mission.region}).`,
      "Simulated life-safety marker placed to demonstrate priority person detection workflow.",
      "Simulated road/infrastructure disruption flagged for routing assessment.",
    ],
    infrastructureImpact:
      "Simulated arterial corridor disruption requiring physical confirmation before heavy vehicle transit.",
    recommendedFocus:
      "Switch to Live Gemini AI mode when API access is available, or proceed to Disaster Map and Response Planner to test downstream coordination.",
    verificationNotice:
      "Demo Mode Simulated Output — not generated from live visual pixel analysis or verified ground telemetry.",
  };

  return {
    overallSeverity,
    summary,
    structuredSummary,
    analyzedAt: nowIso,
    detections,
    affectedZones,
  };
}

export function buildSimulatedResponsePlan(mission: MissionItem): AgentAnalysisReport {
  const nowIso = new Date().toISOString();
  const isFlood = mission.disasterType === "flood" || mission.disasterType === "cyclone";
  const isFire = mission.disasterType === "wildfire";

  return {
    id: `plan-demo-${Date.now()}`,
    missionId: mission.id,
    generatedAt: nowIso,
    dataSource: "sample_simulated",
    executiveSummary: `[DEMO MODE — SIMULATED PLAN] Coordinated offline response blueprint for ${mission.title}. Prioritize life-safety extraction in ${mission.sectorName} and establish perimeter staging outside the primary hazard zone.`,
    agents: {
      disasterAssessmentAgent: {
        title: "Disaster Assessment Agent (Simulated)",
        summary: `Evaluated ${mission.detections.length} logged detections across ${mission.sectorName} using ${mission.sensorInfo}.`,
        keyFindings: [
          `${mission.detections.filter((d) => d.severity === "Critical").length} critical-severity targets require human visual verification.`,
          `Scene reference center anchored at ${mission.centerLat.toFixed(4)}, ${mission.centerLon.toFixed(4)} (${mission.coordinateSourceNote}).`,
        ],
      },
      damageAnalysisAgent: {
        title: "Damage Analysis Agent (Simulated)",
        overallSeverity: mission.overallSeverity,
        structuralIntegrityScore:
          mission.overallSeverity === "Critical"
            ? "35% Corridor Operability (Est.)"
            : "62% Corridor Operability (Est.)",
        summary: `Primary ${mission.disasterType} hazard indicates medium-to-high disruption along immediate access arteries.`,
        criticalAssetsAtRisk: [
          `${mission.sectorName} primary transit lanes`,
          "Local utility distribution nodes within affected footprint",
        ],
      },
      geospatialAnalysisAgent: {
        title: "Geospatial Analysis Agent (Simulated)",
        accessCorridors: [
          `Perimeter arterial road north of ${mission.sectorName}`,
          "Secondary elevated bypass outside impact polygon",
        ],
        stagingZones: [
          `Forward Command Lot (${(mission.centerLat + 0.005).toFixed(4)}, ${(mission.centerLon + 0.005).toFixed(4)})`,
        ],
        hazardsToAvoid: [
          isFlood
            ? "Submerged intersections and standing floodwater"
            : isFire
              ? "Downwind smoke plume and ember-cast ridges"
              : "Uninspected structural debris and power lines",
        ],
      },
      resourcePlanningAgent: {
        title: "Resource Planning Agent (Simulated)",
        immediatePriority: `Recommended (unconfirmed): Stage rapid assessment team at ${mission.sectorName} perimeter to verify life-safety detections.`,
        recommendations: [
          {
            id: `rec-demo-${Date.now()}-1`,
            priority: "P1 - Immediate",
            unitType: isFlood
              ? "Swift-Water Rescue & Recon Team"
              : isFire
                ? "Wildland Engine Strike Team"
                : "Urban Search & Rescue Squad",
            targetSector: mission.sectorName,
            rationale: "Recommended stabilization and life-safety sweep of highest-severity zone.",
            estimatedEtaMinutes: 14,
            status: "Recommended",
          },
          {
            id: `rec-demo-${Date.now()}-2`,
            priority: "P2 - Urgent",
            unitType: "Forward Medical Triage Unit",
            targetSector: `${mission.sectorName} Perimeter`,
            rationale: "Establish casualty collection and evacuation staging safely outside hazard boundary.",
            estimatedEtaMinutes: 20,
            status: "Recommended",
          },
          {
            id: `rec-demo-${Date.now()}-3`,
            priority: "P3 - Tactical",
            unitType: "UAV Relay & Mapping Drone",
            targetSector: mission.region,
            rationale: "Maintain continuous aerial situational awareness for incoming responders.",
            estimatedEtaMinutes: 10,
            status: "Recommended",
          },
        ],
      },
    },
  };
}
