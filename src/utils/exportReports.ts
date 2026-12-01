import { MissionItem } from "../types/disaster";

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function sanitizeFilename(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

export function downloadMissionJson(mission: MissionItem) {
  const payload = {
    reportGeneratedAt: new Date().toISOString(),
    system: "TAWARE AI (طوارئ)",
    dataSourceDisclaimer:
      mission.dataSource === "live_gemini_ai"
        ? "Analysis generated via Gemini multimodal API; coordinates are scene-relative estimates unless externally surveyed."
        : "Sample / Simulated demonstration dataset; detections and coordinates are illustrative.",
    mission: {
      id: mission.id,
      title: mission.title,
      disasterType: mission.disasterType,
      modality: mission.modality,
      sectorName: mission.sectorName,
      region: mission.region,
      capturedAt: mission.capturedAt,
      uploadedAt: mission.uploadedAt,
      centerCoordinates: {
        lat: mission.centerLat,
        lon: mission.centerLon,
        precisionNote: mission.coordinateSourceNote,
      },
      sensorInfo: mission.sensorInfo,
      dataSource: mission.dataSource,
      overallSeverity: mission.overallSeverity,
      summary: mission.summary,
    },
    detections: mission.detections,
    affectedZones: mission.affectedZones,
    responsePlan: mission.responsePlan ?? null,
  };

  triggerDownload(
    `taware-${sanitizeFilename(mission.title)}-report.json`,
    JSON.stringify(payload, null, 2),
    "application/json"
  );
}

export function downloadMissionCsv(mission: MissionItem) {
  const headers = [
    "mission_id",
    "mission_title",
    "data_source",
    "detection_id",
    "label",
    "detection_class",
    "confidence",
    "severity",
    "estimated_lat",
    "estimated_lon",
    "bbox_ymin_xmin_ymax_xmax",
    "detected_at_utc",
    "notes",
  ];

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = mission.detections.map((d) => [
    mission.id,
    mission.title,
    d.dataSource,
    d.id,
    d.label,
    d.detectionClass,
    d.confidence.toFixed(2),
    d.severity,
    d.lat,
    d.lon,
    d.bbox.join(";"),
    d.detectedAt,
    d.notes,
  ]);

  const csvContent = [
    headers.join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\n");

  triggerDownload(
    `taware-${sanitizeFilename(mission.title)}-detections.csv`,
    csvContent,
    "text/csv;charset=utf-8;"
  );
}

export function downloadMissionGeoJson(mission: MissionItem) {
  const detectionFeatures = mission.detections.map((d) => ({
    type: "Feature",
    properties: {
      featureKind: "detection",
      id: d.id,
      missionId: mission.id,
      label: d.label,
      detectionClass: d.detectionClass,
      confidence: d.confidence,
      severity: d.severity,
      detectedAt: d.detectedAt,
      notes: d.notes,
      dataSource: d.dataSource,
      coordinateNote: mission.coordinateSourceNote,
    },
    geometry: {
      type: "Point",
      coordinates: [d.lon, d.lat],
    },
  }));

  const zoneFeatures = mission.affectedZones.map((z) => {
    const ring = z.polygon.map(([lat, lon]) => [lon, lat]);
    if (ring.length > 0) {
      ring.push(ring[0]); // Close GeoJSON LinearRing
    }
    return {
      type: "Feature",
      properties: {
        featureKind: "affected_zone",
        id: z.id,
        missionId: mission.id,
        name: z.name,
        zoneType: z.zoneType,
        severity: z.severity,
        estimatedAreaSqKm: z.estimatedAreaSqKm,
        estimatedPopulationAffected: z.estimatedPopulationAffected,
        dataSource: z.dataSource,
      },
      geometry: {
        type: "Polygon",
        coordinates: [ring],
      },
    };
  });

  const featureCollection = {
    type: "FeatureCollection",
    name: `TAWARE_AI_${sanitizeFilename(mission.title)}`,
    metadata: {
      generatedAt: new Date().toISOString(),
      missionId: mission.id,
      title: mission.title,
      dataSource: mission.dataSource,
      coordinateNote: mission.coordinateSourceNote,
    },
    features: [...zoneFeatures, ...detectionFeatures],
  };

  triggerDownload(
    `taware-${sanitizeFilename(mission.title)}.geojson`,
    JSON.stringify(featureCollection, null, 2),
    "application/geo+json"
  );
}
