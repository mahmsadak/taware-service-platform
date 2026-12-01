export type NavigationView =
  | "dashboard"
  | "upload"
  | "monitoring"
  | "analysis"
  | "map"
  | "planner"
  | "reports"
  | "admin";

export type DisasterType =
  | "flood"
  | "earthquake"
  | "wildfire"
  | "cyclone"
  | "landslide"
  | "other";

export type SourceModality = "satellite" | "uav_drone" | "uav_video_frame";

export type SeverityLevel = "Low" | "Medium" | "High" | "Critical";

export type DetectionClass =
  | "person"
  | "vehicle"
  | "building_damaged"
  | "building_intact"
  | "road_blocked"
  | "road_clear"
  | "flood_zone"
  | "fire_front"
  | "damaged_infrastructure"
  | "infrastructure";

export type DataSourceOrigin = "sample_simulated" | "live_gemini_ai";

export interface DetectionObject {
  id: string;
  label: string;
  detectionClass: DetectionClass;
  confidence: number;
  severity: SeverityLevel;
  /** Normalized [ymin, xmin, ymax, xmax] scaled 0..1000 */
  bbox: [number, number, number, number];
  /** Scene-relative estimated latitude (not survey-grade GPS) */
  lat: number;
  /** Scene-relative estimated longitude (not survey-grade GPS) */
  lon: number;
  notes: string;
  detectedAt: string;
  dataSource: DataSourceOrigin;
}

export interface AffectedZone {
  id: string;
  name: string;
  zoneType: "flood_inundation" | "structural_collapse" | "thermal_perimeter" | "storm_surge";
  severity: SeverityLevel;
  estimatedAreaSqKm: number;
  estimatedPopulationAffected: number;
  polygon: Array<[number, number]>;
  dataSource: DataSourceOrigin;
}

export type RecommendationStatus = "Recommended" | "Dispatched" | "En Route" | "Resolved";

export interface ResponseRecommendation {
  id: string;
  priority: "P1 - Immediate" | "P2 - Urgent" | "P3 - Tactical";
  unitType: string;
  targetSector: string;
  rationale: string;
  estimatedEtaMinutes: number;
  status: RecommendationStatus;
}

export interface AgentAnalysisReport {
  id: string;
  missionId: string;
  generatedAt: string;
  dataSource: DataSourceOrigin;
  executiveSummary: string;
  agents: {
    disasterAssessmentAgent: {
      title: string;
      summary: string;
      keyFindings: string[];
    };
    damageAnalysisAgent: {
      title: string;
      overallSeverity: SeverityLevel;
      structuralIntegrityScore: string;
      summary: string;
      criticalAssetsAtRisk: string[];
    };
    geospatialAnalysisAgent: {
      title: string;
      accessCorridors: string[];
      stagingZones: string[];
      hazardsToAvoid: string[];
    };
    resourcePlanningAgent: {
      title: string;
      immediatePriority: string;
      recommendations: ResponseRecommendation[];
    };
  };
}

export interface StructuredAssessmentSummary {
  situationOverview: string;
  keyFindings: string[];
  infrastructureImpact: string;
  recommendedFocus: string;
  verificationNotice: string;
}

export interface MissionItem {
  id: string;
  title: string;
  disasterType: DisasterType;
  modality: SourceModality;
  sectorName: string;
  region: string;
  capturedAt: string;
  uploadedAt: string;
  analyzedAt?: string;
  centerLat: number;
  centerLon: number;
  coordinateSourceNote: string;
  sensorInfo: string;
  imageUrl: string;
  videoFileName?: string;
  fileName?: string;
  fileSizeBytes?: number;
  mediaType?: "image" | "video";
  uploadStatus?: "Uploaded" | "Ready" | "Failed";
  dataSource: DataSourceOrigin;
  analysisStatus: "pending" | "analyzing" | "completed" | "error";
  analysisError?: string;
  overallSeverity: SeverityLevel;
  summary: string;
  structuredSummary?: StructuredAssessmentSummary;
  detections: DetectionObject[];
  affectedZones: AffectedZone[];
  responsePlan?: AgentAnalysisReport;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  missionId: string;
  missionTitle: string;
  action: string;
  dataSource: DataSourceOrigin;
}

export interface TelemetryStreamPacket {
  id: string;
  timestamp: string;
  platformId: string;
  modality: SourceModality;
  sectorName: string;
  altitudeMeters: number;
  windKnots: number;
  cloudCoverPct: number;
  anomalyDetected: boolean;
  note: string;
  dataSource: "sample_simulated";
}
