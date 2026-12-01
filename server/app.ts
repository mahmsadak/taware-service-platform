import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import {
  AuthServiceError,
  PublicUserRecord,
  UserRole,
  adminResetUserPassword,
  adminUpdateUser,
  authenticateUser,
  getLoginGuardStatus,
  listUsersAndAuditLogs,
  needsInitialAdmin,
  registerUser,
  revokeSessionToken,
  verifySessionToken,
} from "./authDb.ts";

interface AuthenticatedRequest extends Request {
  authUser?: PublicUserRecord;
  authToken?: string;
}

function isApiKeyConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 0 && key !== "MY_GEMINI_API_KEY");
}

function getAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function parseGeminiError(err: unknown): {
  status: number;
  message: string;
  code: string;
} {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes("403") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("API_KEY_INVALID")
  ) {
    return {
      status: 403,
      code: "API_KEY_INVALID",
      message:
        "Gemini API key was rejected or lacks permission. Verify GEMINI_API_KEY in environment secrets, or switch to Demo Mode.",
    };
  }
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      message:
        "Gemini API quota exceeded. Check billing/quota in environment secrets, or switch to Demo Mode.",
    };
  }
  if (msg.includes("404") || msg.includes("NOT_FOUND")) {
    return {
      status: 404,
      code: "MODEL_NOT_FOUND",
      message:
        "Requested Gemini model could not be reached. Please try again or use Demo Mode.",
    };
  }
  return {
    status: 500,
    code: "GEMINI_ERROR",
    message: msg || "Unexpected error while calling Gemini API.",
  };
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return "";
  return header.slice("Bearer ".length).trim();
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({
      code: "UNAUTHENTICATED",
      error: "Authentication required. Please sign in.",
    });
  }
  const user = verifySessionToken(token);
  if (!user) {
    return res.status(401).json({
      code: "SESSION_EXPIRED",
      error: "Your session has expired or is invalid. Please sign in again.",
    });
  }
  req.authUser = user;
  req.authToken = token;
  next();
}

function requireRoles(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    requireAuth(req, res, () => {
      if (!req.authUser || !allowedRoles.includes(req.authUser.role)) {
        return res.status(403).json({
          code: "FORBIDDEN",
          error: "Your current role does not have permission for this action.",
        });
      }
      next();
    });
  };
}

export function createApiApp(): express.Express {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      geminiConfigured: isApiKeyConfigured(),
      model: "gemini-4-hydrogen",
      authMode: "standalone_sqlite_bcrypt",
    });
  });

  app.get("/api/auth/setup-status", (_req, res) => {
    res.json({
      needsInitialAdmin: needsInitialAdmin(),
    });
  });

  app.post("/api/auth/login-guard", (req, res) => {
    const { email } = req.body ?? {};
    if (!email || typeof email !== "string" || !email.includes("@")) {
      return res.status(400).json({
        code: "INVALID_INPUT",
        error: "Valid email is required.",
      });
    }
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    const status = getLoginGuardStatus(email, clientIp);
    if (status.locked) {
      return res.status(429).json({
        code: "ACCOUNT_TEMPORARILY_LOCKED",
        ...status,
        error: `Too many failed login attempts. Try again in ${status.remainingSeconds}s.`,
      });
    }
    return res.json(status);
  });

  app.post("/api/auth/register", async (req, res) => {
    const { fullName, email, password } = req.body ?? {};
    if (
      typeof fullName !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        code: "INVALID_INPUT",
        error: "Full name, email, and password are required.",
      });
    }

    try {
      const result = await registerUser({ fullName, email, password });
      return res.status(201).json(result);
    } catch (err) {
      if (err instanceof AuthServiceError) {
        return res.status(err.status).json({
          code: err.code,
          error: err.message,
        });
      }
      return res.status(500).json({
        code: "REGISTRATION_ERROR",
        error: "Unable to create operator account.",
      });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({
        code: "INVALID_INPUT",
        error: "Email and password are required.",
      });
    }

    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    try {
      const result = await authenticateUser({ email, password, clientIp });
      return res.json(result);
    } catch (err) {
      if (err instanceof AuthServiceError) {
        return res.status(err.status).json({
          code: err.code,
          error: err.message,
          ...(err.guard ?? {}),
        });
      }
      return res.status(500).json({
        code: "LOGIN_ERROR",
        error: "Unable to verify login credentials.",
      });
    }
  });

  app.post("/api/auth/forgot-password", (req, res) => {
    const { email } = req.body ?? {};
    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        code: "INVALID_EMAIL",
        error: "Please enter a valid email address.",
      });
    }

    return res.json({
      ok: true,
      emailServiceConfigured: false,
      message:
        "Password recovery requires a configured email delivery service (SMTP or transactional email provider is not configured on this standalone server). Please contact a TAWARE AI Administrator to reset your account password.",
    });
  });

  app.get("/api/auth/me", requireAuth, (req: AuthenticatedRequest, res) => {
    return res.json({ user: req.authUser });
  });

  app.post("/api/auth/logout", requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authToken) {
      revokeSessionToken(req.authToken);
    }
    return res.json({ ok: true });
  });

  app.get(
    "/api/admin/users",
    requireRoles(["Admin"]),
    (_req: AuthenticatedRequest, res) => {
      return res.json(listUsersAndAuditLogs());
    }
  );

  app.patch(
    "/api/admin/users/:uid",
    requireRoles(["Admin"]),
    (req: AuthenticatedRequest, res) => {
      const targetUid = String(req.params.uid || "");
      const { role, accountStatus } = req.body ?? {};
      if (!req.authUser) {
        return res
          .status(401)
          .json({ code: "UNAUTHENTICATED", error: "Sign in required." });
      }
      try {
        const updated = adminUpdateUser({
          actor: req.authUser,
          targetUid,
          role,
          accountStatus,
        });
        return res.json({ user: updated });
      } catch (err) {
        if (err instanceof AuthServiceError) {
          return res.status(err.status).json({
            code: err.code,
            error: err.message,
          });
        }
        return res.status(500).json({
          code: "ADMIN_UPDATE_ERROR",
          error: "Failed to update operator permissions.",
        });
      }
    }
  );

  app.post(
    "/api/admin/users/:uid/reset-password",
    requireRoles(["Admin"]),
    async (req: AuthenticatedRequest, res) => {
      const targetUid = String(req.params.uid || "");
      const { newPassword } = req.body ?? {};
      if (!req.authUser) {
        return res
          .status(401)
          .json({ code: "UNAUTHENTICATED", error: "Sign in required." });
      }
      if (typeof newPassword !== "string") {
        return res.status(400).json({
          code: "INVALID_INPUT",
          error: "A valid new password is required.",
        });
      }
      try {
        await adminResetUserPassword({
          actor: req.authUser,
          targetUid,
          newPassword,
        });
        return res.json({ ok: true });
      } catch (err) {
        if (err instanceof AuthServiceError) {
          return res.status(err.status).json({
            code: err.code,
            error: err.message,
          });
        }
        return res.status(500).json({
          code: "PASSWORD_RESET_ERROR",
          error: "Failed to reset operator password.",
        });
      }
    }
  );

  app.post(
    "/api/analyze-imagery",
    requireRoles(["Admin", "Analyst"]),
    async (req, res) => {
      if (!isApiKeyConfigured()) {
        return res.status(503).json({
          code: "API_KEY_MISSING",
          error:
            "GEMINI_API_KEY is not configured on the server. Add your key in environment secrets or enable Demo Mode to test with offline sample detections.",
        });
      }

      const { imageBase64, mimeType, metadata } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== "string") {
        return res.status(400).json({
          code: "INVALID_INPUT",
          error:
            "Image payload (imageBase64) is required for AI imagery analysis.",
        });
      }

      const cleanBase64 = imageBase64.includes(",")
        ? imageBase64.split(",")[1]
        : imageBase64;
      const resolvedMimeType =
        typeof mimeType === "string" && mimeType.startsWith("image/")
          ? mimeType
          : "image/jpeg";
      const centerLat = Number.isFinite(Number(metadata?.centerLat))
        ? Number(metadata.centerLat)
        : 25.2048;
      const centerLon = Number.isFinite(Number(metadata?.centerLon))
        ? Number(metadata.centerLon)
        : 55.2708;

      try {
        const ai = getAiClient();
        const prompt = [
          "Analyze this aerial/satellite disaster reconnaissance image for emergency response.",
          `Context metadata — Title: ${metadata?.title || "Reconnaissance Scene"}, Disaster Type: ${metadata?.disasterType || "unknown"}, Modality: ${metadata?.modality || "satellite"}, Sector: ${metadata?.sectorName || "Unassigned Sector"}.`,
          "Identify visible disaster impacts and objects across these exact detection classes:",
          "- person (stranded civilians, responders on foot)",
          "- vehicle (stranded cars, emergency trucks, boats)",
          "- building_damaged (collapsed roofs, fractured structures, burned buildings)",
          "- building_intact (unaffected structures at risk or safe landmarks)",
          "- road_blocked (collapsed bridges, debris-covered highways, washed-out roads)",
          "- road_clear (passable emergency ingress roads or intact lanes)",
          "- flood_zone (submerged roads, inundated basins, waterlogged blocks)",
          "- fire_front (active flames, scorched perimeter, heavy smoke sources)",
          "- damaged_infrastructure (fractured bridges, sheared port cranes, downed power towers, ruptured tanks)",
          "- infrastructure (intact bridges, utility hubs, port piers, arterial intersections)",
          "For each detection, provide normalized bounding box coordinates [ymin, xmin, ymax, xmax] scaled 0 to 1000 relative to the image frame, confidence (0.0 to 1.0), severity (Low, Medium, High, Critical), and concise field notes.",
          "Also generate a structured disaster assessment summary (situationOverview, keyFindings array, infrastructureImpact, recommendedFocus) and 1 to 3 affected zones summarizing the spatial footprint, estimated area in sq km, and estimated people at risk.",
          "Be accurate to what is visually observable in the image; do not invent objects not visible.",
        ].join("\n");

        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: resolvedMimeType,
                  data: cleanBase64,
                },
              },
              { text: prompt },
            ],
          },
          config: {
            systemInstruction:
              "You are TAWARE AI's Geospatial Vision & Damage Assessment Engine. Return strict JSON matching the requested schema. Ground every bounding box and assessment strictly in visual evidence from the provided image.",
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallSeverity: {
                  type: Type.STRING,
                  enum: ["Low", "Medium", "High", "Critical"],
                },
                summary: {
                  type: Type.STRING,
                  description:
                    "Concise 2-3 sentence geospatial damage and situation summary.",
                },
                structuredSummary: {
                  type: Type.OBJECT,
                  properties: {
                    situationOverview: { type: Type.STRING },
                    keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
                    infrastructureImpact: { type: Type.STRING },
                    recommendedFocus: { type: Type.STRING },
                  },
                  required: [
                    "situationOverview",
                    "keyFindings",
                    "infrastructureImpact",
                    "recommendedFocus",
                  ],
                },
                detections: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      detectionClass: {
                        type: Type.STRING,
                        enum: [
                          "person",
                          "vehicle",
                          "building_damaged",
                          "building_intact",
                          "road_blocked",
                          "road_clear",
                          "flood_zone",
                          "fire_front",
                          "damaged_infrastructure",
                          "infrastructure",
                        ],
                      },
                      confidence: { type: Type.NUMBER },
                      severity: {
                        type: Type.STRING,
                        enum: ["Low", "Medium", "High", "Critical"],
                      },
                      ymin: { type: Type.INTEGER },
                      xmin: { type: Type.INTEGER },
                      ymax: { type: Type.INTEGER },
                      xmax: { type: Type.INTEGER },
                      notes: { type: Type.STRING },
                    },
                    required: [
                      "label",
                      "detectionClass",
                      "confidence",
                      "severity",
                      "ymin",
                      "xmin",
                      "ymax",
                      "xmax",
                      "notes",
                    ],
                  },
                },
                affectedZones: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      zoneType: {
                        type: Type.STRING,
                        enum: [
                          "flood_inundation",
                          "structural_collapse",
                          "thermal_perimeter",
                          "storm_surge",
                        ],
                      },
                      severity: {
                        type: Type.STRING,
                        enum: ["Low", "Medium", "High", "Critical"],
                      },
                      estimatedAreaSqKm: { type: Type.NUMBER },
                      estimatedPopulationAffected: { type: Type.INTEGER },
                    },
                    required: [
                      "name",
                      "zoneType",
                      "severity",
                      "estimatedAreaSqKm",
                      "estimatedPopulationAffected",
                    ],
                  },
                },
              },
              required: [
                "overallSeverity",
                "summary",
                "structuredSummary",
                "detections",
                "affectedZones",
              ],
            },
          },
        });

        const rawText = (response.text ?? "{}").trim();
        const parsed = JSON.parse(rawText);
        const nowIso = new Date().toISOString();

        const detections = Array.isArray(parsed.detections)
          ? parsed.detections.map((d: Record<string, unknown>, idx: number) => {
              const ymin = Math.max(0, Math.min(990, Number(d.ymin ?? 100)));
              const xmin = Math.max(0, Math.min(990, Number(d.xmin ?? 100)));
              const ymax = Math.max(
                ymin + 10,
                Math.min(1000, Number(d.ymax ?? ymin + 120))
              );
              const xmax = Math.max(
                xmin + 10,
                Math.min(1000, Number(d.xmax ?? xmin + 120))
              );
              const cy = (ymin + ymax) / 2 / 1000 - 0.5;
              const cx = (xmin + xmax) / 2 / 1000 - 0.5;
              return {
                id: `det-ai-${Date.now()}-${idx}`,
                label: String(d.label || "Detected Object"),
                detectionClass: String(d.detectionClass || "infrastructure"),
                confidence: Math.max(
                  0.1,
                  Math.min(0.99, Number(d.confidence ?? 0.8))
                ),
                severity: String(d.severity || "Medium"),
                bbox: [ymin, xmin, ymax, xmax] as [
                  number,
                  number,
                  number,
                  number,
                ],
                lat: Number((centerLat - cy * 0.018).toFixed(5)),
                lon: Number((centerLon + cx * 0.024).toFixed(5)),
                notes: String(d.notes || "Observed in imagery frame."),
                detectedAt: nowIso,
                dataSource: "live_gemini_ai" as const,
              };
            })
          : [];

        const affectedZones = Array.isArray(parsed.affectedZones)
          ? parsed.affectedZones.map((z: Record<string, unknown>, idx: number) => {
              const latOffset = (idx - 0.5) * 0.005;
              const lonOffset = (idx % 2 === 0 ? -1 : 1) * 0.005;
              const dLat = 0.0045 + idx * 0.0012;
              const dLon = 0.0065 + idx * 0.0015;
              return {
                id: `zone-ai-${Date.now()}-${idx}`,
                name: String(z.name || `Impacted Zone ${idx + 1}`),
                zoneType: String(z.zoneType || "structural_collapse"),
                severity: String(z.severity || parsed.overallSeverity || "Medium"),
                estimatedAreaSqKm: Number(z.estimatedAreaSqKm ?? 1.2),
                estimatedPopulationAffected: Number(
                  z.estimatedPopulationAffected ?? 250
                ),
                polygon: [
                  [
                    Number((centerLat + latOffset + dLat).toFixed(5)),
                    Number((centerLon + lonOffset - dLon).toFixed(5)),
                  ],
                  [
                    Number((centerLat + latOffset + dLat).toFixed(5)),
                    Number((centerLon + lonOffset + dLon).toFixed(5)),
                  ],
                  [
                    Number((centerLat + latOffset - dLat).toFixed(5)),
                    Number((centerLon + lonOffset + dLon).toFixed(5)),
                  ],
                  [
                    Number((centerLat + latOffset - dLat).toFixed(5)),
                    Number((centerLon + lonOffset - dLon).toFixed(5)),
                  ],
                ] as Array<[number, number]>,
                dataSource: "live_gemini_ai" as const,
              };
            })
          : [];

        const structuredSummary = {
          situationOverview: String(
            parsed.structuredSummary?.situationOverview ||
              parsed.summary ||
              "AI imagery assessment completed."
          ),
          keyFindings: Array.isArray(parsed.structuredSummary?.keyFindings)
            ? parsed.structuredSummary.keyFindings.map(String)
            : [],
          infrastructureImpact: String(
            parsed.structuredSummary?.infrastructureImpact ||
              "Refer to detection ledger for road and infrastructure impacts."
          ),
          recommendedFocus: String(
            parsed.structuredSummary?.recommendedFocus ||
              "Verify high-severity detections with field units before dispatch."
          ),
          verificationNotice:
            "AI-generated visual estimate from Gemini multimodal model; verify with ground reconnaissance.",
        };

        return res.json({
          overallSeverity: parsed.overallSeverity || "Medium",
          summary:
            parsed.summary || "Analysis completed by Gemini multimodal engine.",
          structuredSummary,
          detections,
          affectedZones,
          analyzedAt: nowIso,
          dataSource: "live_gemini_ai",
        });
      } catch (err) {
        const parsedErr = parseGeminiError(err);
        return res.status(parsedErr.status).json({
          code: parsedErr.code,
          error: parsedErr.message,
        });
      }
    }
  );

  app.post(
    "/api/generate-response-plan",
    requireRoles(["Admin", "Disaster Response Authority"]),
    async (req, res) => {
      if (!isApiKeyConfigured()) {
        return res.status(503).json({
          code: "API_KEY_MISSING",
          error:
            "GEMINI_API_KEY is not configured on the server. Add your key in environment secrets or enable Demo Mode to generate a simulated multi-agent response plan.",
        });
      }

      const { mission } = req.body ?? {};
      if (!mission || !mission.title) {
        return res.status(400).json({
          code: "INVALID_INPUT",
          error: "Mission payload is required to generate an AI response plan.",
        });
      }

      try {
        const ai = getAiClient();
        const detectionSummary = Array.isArray(mission.detections)
          ? mission.detections
              .slice(0, 20)
              .map(
                (d: Record<string, unknown>) =>
                  `- ${d.label} [${d.detectionClass}] | Severity: ${d.severity} | Confidence: ${Math.round(
                    Number(d.confidence ?? 0) * 100
                  )}% | Notes: ${d.notes}`
              )
              .join("\n")
          : "No individual object detections logged yet.";

        const zoneSummary = Array.isArray(mission.affectedZones)
          ? mission.affectedZones
              .map(
                (z: Record<string, unknown>) =>
                  `- ${z.name} (${z.zoneType}) | Severity: ${z.severity} | Est. Area: ${z.estimatedAreaSqKm} km² | Est. Pop: ${z.estimatedPopulationAffected}`
              )
              .join("\n")
          : "No zones defined.";

        const prompt = [
          `Coordinate a 4-agent disaster response assessment for incident: "${mission.title}"`,
          `Disaster Type: ${mission.disasterType} | Sector: ${mission.sectorName} | Overall Severity: ${mission.overallSeverity}`,
          `Situation Summary: ${mission.summary}`,
          `Detections:\n${detectionSummary}`,
          `Affected Zones:\n${zoneSummary}`,
          "Provide outputs from 4 specialized agents:",
          "1. Disaster Assessment Agent (sensor coverage, incident situation synthesis, key findings)",
          "2. Damage Analysis Agent (overall severity, structural integrity score, critical assets at risk)",
          "3. Geospatial Analysis Agent (viable ingress corridors, safe staging zones, spatial hazards to avoid)",
          "4. Resource Planning Agent (immediate priority + 3 to 5 prioritized emergency response recommendations with unitType, targetSector, rationale, estimatedEtaMinutes, priority P1/P2/P3). Note: Frame all actions strictly as AI recommendations for human confirmation, never as confirmed rescue operations.",
        ].join("\n\n");

        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: prompt,
          config: {
            systemInstruction:
              "You are TAWARE AI's Multi-Agent Emergency Operations Coordinator. Produce actionable, realistic, non-generic incident response recommendations grounded strictly in the provided mission detections. Never claim AI recommendations are confirmed rescue operations.",
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                executiveSummary: { type: Type.STRING },
                disasterAssessmentAgent: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["title", "summary", "keyFindings"],
                },
                damageAnalysisAgent: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    overallSeverity: {
                      type: Type.STRING,
                      enum: ["Low", "Medium", "High", "Critical"],
                    },
                    structuralIntegrityScore: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    criticalAssetsAtRisk: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: [
                    "title",
                    "overallSeverity",
                    "structuralIntegrityScore",
                    "summary",
                    "criticalAssetsAtRisk",
                  ],
                },
                geospatialAnalysisAgent: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    accessCorridors: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    stagingZones: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    hazardsToAvoid: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: [
                    "title",
                    "accessCorridors",
                    "stagingZones",
                    "hazardsToAvoid",
                  ],
                },
                resourcePlanningAgent: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    immediatePriority: { type: Type.STRING },
                    recommendations: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          priority: {
                            type: Type.STRING,
                            enum: [
                              "P1 - Immediate",
                              "P2 - Urgent",
                              "P3 - Tactical",
                            ],
                          },
                          unitType: { type: Type.STRING },
                          targetSector: { type: Type.STRING },
                          rationale: { type: Type.STRING },
                          estimatedEtaMinutes: { type: Type.INTEGER },
                        },
                        required: [
                          "priority",
                          "unitType",
                          "targetSector",
                          "rationale",
                          "estimatedEtaMinutes",
                        ],
                      },
                    },
                  },
                  required: ["title", "immediatePriority", "recommendations"],
                },
              },
              required: [
                "executiveSummary",
                "disasterAssessmentAgent",
                "damageAnalysisAgent",
                "geospatialAnalysisAgent",
                "resourcePlanningAgent",
              ],
            },
          },
        });

        const rawText = (response.text ?? "{}").trim();
        const parsed = JSON.parse(rawText);
        const nowIso = new Date().toISOString();

        const recommendations = Array.isArray(
          parsed.resourcePlanningAgent?.recommendations
        )
          ? parsed.resourcePlanningAgent.recommendations.map(
              (r: Record<string, unknown>, idx: number) => ({
                id: `rec-ai-${Date.now()}-${idx}`,
                priority: String(r.priority || "P2 - Urgent"),
                unitType: String(r.unitType || "Emergency Response Team"),
                targetSector: String(
                  r.targetSector || mission.sectorName || "Primary Sector"
                ),
                rationale: String(
                  r.rationale || "Deploy based on AI assessment."
                ),
                estimatedEtaMinutes: Math.max(
                  5,
                  Number(r.estimatedEtaMinutes ?? 15)
                ),
                status: "Recommended" as const,
              })
            )
          : [];

        return res.json({
          id: `plan-ai-${Date.now()}`,
          missionId: mission.id,
          generatedAt: nowIso,
          dataSource: "live_gemini_ai",
          executiveSummary: parsed.executiveSummary,
          agents: {
            disasterAssessmentAgent: parsed.disasterAssessmentAgent,
            damageAnalysisAgent: parsed.damageAnalysisAgent,
            geospatialAnalysisAgent: parsed.geospatialAnalysisAgent,
            resourcePlanningAgent: {
              title:
                parsed.resourcePlanningAgent?.title ||
                "Resource Planning Agent",
              immediatePriority:
                parsed.resourcePlanningAgent?.immediatePriority ||
                "Recommended (unconfirmed): Stabilize primary hazard.",
              recommendations,
            },
          },
        });
      } catch (err) {
        const parsedErr = parseGeminiError(err);
        return res.status(parsedErr.status).json({
          code: parsedErr.code,
          error: parsedErr.message,
        });
      }
    }
  );

  return app;
}
