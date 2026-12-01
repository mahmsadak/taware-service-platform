import { DetectionClass, SeverityLevel, SourceModality, DataSourceOrigin } from "../types/disaster";

export function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().slice(11, 19) + "Z";
}

export function formatModalityLabel(modality: SourceModality): string {
  switch (modality) {
    case "satellite":
      return "Satellite Imagery";
    case "uav_drone":
      return "UAV / Drone Frame";
    case "uav_video_frame":
      return "UAV Video Keyframe";
  }
}

export function formatDetectionClassLabel(cls: DetectionClass): string {
  switch (cls) {
    case "person":
      return "People";
    case "vehicle":
      return "Vehicles";
    case "building_damaged":
      return "Damaged Buildings";
    case "building_intact":
      return "Intact Buildings";
    case "road_blocked":
      return "Blocked Roads";
    case "road_clear":
      return "Passable Roads";
    case "flood_zone":
      return "Flood Zones";
    case "fire_front":
      return "Fire Fronts";
    case "damaged_infrastructure":
      return "Damaged Infrastructure";
    case "infrastructure":
      return "Infrastructure";
  }
}

export function formatDataSourceLabel(origin: DataSourceOrigin): string {
  return origin === "live_gemini_ai" ? "AI Estimate (Gemini)" : "Sample / Simulated";
}

export function getSeverityColorClasses(severity: SeverityLevel): {
  text: string;
  border: string;
  surface: string;
  hex: string;
} {
  switch (severity) {
    case "Critical":
      return {
        text: "text-red-400",
        border: "border-red-500/35",
        surface: "bg-red-500/10",
        hex: "#EF4444",
      };
    case "High":
      return {
        text: "text-orange-400",
        border: "border-orange-500/35",
        surface: "bg-orange-500/10",
        hex: "#F97316",
      };
    case "Medium":
      return {
        text: "text-amber-400",
        border: "border-amber-500/35",
        surface: "bg-amber-500/10",
        hex: "#F59E0B",
      };
    case "Low":
      return {
        text: "text-emerald-400",
        border: "border-emerald-500/35",
        surface: "bg-emerald-500/10",
        hex: "#22C55E",
      };
  }
}

export function getDetectionClassColor(cls: DetectionClass): string {
  switch (cls) {
    case "person":
      return "#FACC15";
    case "vehicle":
      return "#38BDF8";
    case "building_damaged":
      return "#F97316";
    case "building_intact":
      return "#22C55E";
    case "road_blocked":
      return "#F43F5E";
    case "road_clear":
      return "#34D399";
    case "flood_zone":
      return "#60A5FA";
    case "fire_front":
      return "#EF4444";
    case "damaged_infrastructure":
      return "#FB7185";
    case "infrastructure":
      return "#A78BFA";
  }
}
