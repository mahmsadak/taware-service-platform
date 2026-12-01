import { NavigationView } from "./disaster";

export type UserRole = "Admin" | "Disaster Response Authority" | "Analyst";

export type AccountStatus = "Active" | "Suspended";

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetUid: string;
  createdAt: string;
}

export const ROLE_PERMISSIONS: Record<
  UserRole,
  {
    allowedViews: NavigationView[];
    canUpload: boolean;
    canRunAiAnalysis: boolean;
    canManageResponsePlans: boolean;
    canExportReports: boolean;
    canManageUsers: boolean;
    description: string;
  }
> = {
  Admin: {
    allowedViews: [
      "dashboard",
      "upload",
      "monitoring",
      "analysis",
      "map",
      "planner",
      "reports",
      "admin",
    ],
    canUpload: true,
    canRunAiAnalysis: true,
    canManageResponsePlans: true,
    canExportReports: true,
    canManageUsers: true,
    description:
      "Full system administration, user role management, telemetry monitoring, AI analysis, mapping, and response coordination.",
  },
  "Disaster Response Authority": {
    allowedViews: ["dashboard", "analysis", "map", "planner", "reports"],
    canUpload: false,
    canRunAiAnalysis: false,
    canManageResponsePlans: true,
    canExportReports: true,
    canManageUsers: false,
    description:
      "Operational access to disaster assessments, Leaflet geospatial map, response planning, and mission report exports.",
  },
  Analyst: {
    allowedViews: ["dashboard", "upload", "analysis", "reports"],
    canUpload: true,
    canRunAiAnalysis: true,
    canManageResponsePlans: false,
    canExportReports: true,
    canManageUsers: false,
    description:
      "Ingest satellite/UAV datasets, run Gemini AI object & damage analysis, and review/export assessment reports.",
  },
};
