import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Crosshair,
  Layers,
  MapPin,
  ShieldAlert,
  SunMoon,
} from "lucide-react";
import { useDisasterContext } from "../context/DisasterContext";
import { useAuth } from "../context/AuthContext";
import { DetectionObject } from "../types/disaster";
import {
  formatDataSourceLabel,
  formatDetectionClassLabel,
  formatUtcTimestamp,
  getDetectionClassColor,
  getSeverityColorClasses,
} from "../utils/formatters";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function DisasterMapPage() {
  const {
    missions,
    selectedMission,
    setSelectedMissionId,
    selectMissionAndNavigate,
  } = useDisasterContext();
  const { hasViewPermission } = useAuth();

  const [scope, setScope] = useState<"selected" | "all">("selected");
  const [showZones, setShowZones] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [showAnchors, setShowAnchors] = useState(true);
  const [darkMapTheme, setDarkMapTheme] = useState(true);
  const [selectedMarker, setSelectedMarker] = useState<{
    detection: DetectionObject;
    missionId: string;
    missionTitle: string;
    coordinateNote: string;
  } | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);

  const activeMissions = useMemo(
    () => (scope === "selected" ? [selectedMission] : missions),
    [scope, selectedMission, missions]
  );

  // Initialize Leaflet + OpenStreetMap once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [selectedMission.centerLat, selectedMission.centerLon],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    overlayLayerRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      overlayLayerRef.current = null;
    };
  }, []);

  const fitMapToActiveMissions = () => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const coords: Array<[number, number]> = [];
    activeMissions.forEach((m) => {
      coords.push([m.centerLat, m.centerLon]);
      m.detections.forEach((d) => coords.push([d.lat, d.lon]));
      m.affectedZones.forEach((z) => {
        z.polygon.forEach(([plat, plon]) => coords.push([plat, plon]));
      });
    });

    if (coords.length > 0) {
      const bounds = L.latLngBounds(coords);
      map.fitBounds(bounds, { padding: [42, 42], maxZoom: 15 });
    }
  };

  // Sync Leaflet polygons, markers, and emergency anchors whenever missions or toggles change
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = overlayLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    // 1. Affected Zone Polygons
    if (showZones) {
      activeMissions.forEach((m) => {
        m.affectedZones.forEach((zone) => {
          const sev = getSeverityColorClasses(zone.severity);
          const poly = L.polygon(zone.polygon, {
            color: sev.hex,
            weight: 2,
            dashArray: "6 4",
            fillColor: sev.hex,
            fillOpacity: 0.18,
          });
          poly.bindPopup(
            `<div style="font-size:12px;line-height:1.45;min-width:190px">
              <div style="font-weight:700;color:${sev.hex}">${escapeHtml(zone.severity)} Hazard Zone</div>
              <div style="font-weight:600;margin-top:2px">${escapeHtml(zone.name)}</div>
              <div style="color:#94A3B8;margin-top:4px">Est. Area: ${zone.estimatedAreaSqKm.toFixed(2)} km²</div>
              <div style="color:#94A3B8">Est. Exposed Pop: ${zone.estimatedPopulationAffected.toLocaleString()}</div>
              <div style="color:#64748B;font-size:10px;margin-top:4px">${escapeHtml(formatDataSourceLabel(zone.dataSource))}</div>
            </div>`
          );
          poly.addTo(layerGroup);
        });
      });
    }

    // 2. Emergency Sector Staging Anchors
    if (showAnchors) {
      activeMissions.forEach((m) => {
        const anchorIcon = L.divIcon({
          className: "taware-anchor-pin",
          html: `<div style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:6px;background:#0F1622;border:2px solid #F59E0B;color:#FBBF24;font-weight:700;font-size:11px;box-shadow:0 2px 8px rgba(0,0,0,0.6)">HQ</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });

        const anchor = L.marker([m.centerLat, m.centerLon], { icon: anchorIcon });
        anchor.bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:190px">
            <div style="font-weight:700;color:#FBBF24">Incident Reference Sector</div>
            <div style="font-weight:600;margin-top:2px">${escapeHtml(m.sectorName)} — ${escapeHtml(m.title)}</div>
            <div style="color:#94A3B8;margin-top:4px">Center: ${m.centerLat.toFixed(4)}, ${m.centerLon.toFixed(4)}</div>
            <div style="color:#64748B;font-size:10px;margin-top:4px">${escapeHtml(m.coordinateSourceNote)}</div>
          </div>`
        );
        anchor.addTo(layerGroup);
      });
    }

    // 3. Detection Markers with Severity Rings
    if (showMarkers) {
      activeMissions.forEach((m) => {
        m.detections.forEach((det) => {
          const classColor = getDetectionClassColor(det.detectionClass);
          const sev = getSeverityColorClasses(det.severity);
          const isPicked = selectedMarker?.detection.id === det.id;

          const pinIcon = L.divIcon({
            className: "taware-det-pin",
            html: `<div style="width:${isPicked ? 20 : 15}px;height:${isPicked ? 20 : 15}px;border-radius:9999px;background:${classColor};border:2.5px solid ${
              isPicked ? "#FBBF24" : sev.hex
            };box-shadow:0 0 0 2px #080C14, 0 2px 6px rgba(0,0,0,0.7);cursor:pointer;"></div>`,
            iconSize: [isPicked ? 20 : 15, isPicked ? 20 : 15],
            iconAnchor: [isPicked ? 10 : 7.5, isPicked ? 10 : 7.5],
          });

          const marker = L.marker([det.lat, det.lon], { icon: pinIcon });
          marker.bindPopup(
            `<div style="font-size:12px;line-height:1.45;min-width:210px">
              <div style="display:flex;justify-content:space-between;gap:8px;font-weight:700">
                <span style="color:${classColor}">${escapeHtml(formatDetectionClassLabel(det.detectionClass))}</span>
                <span style="color:${sev.hex}">${escapeHtml(det.severity)}</span>
              </div>
              <div style="font-weight:600;margin-top:3px">${escapeHtml(det.label)}</div>
              <div style="color:#CBD5E1;font-size:11px;margin-top:3px">${escapeHtml(det.notes)}</div>
              <div style="color:#94A3B8;font-size:11px;margin-top:5px">Conf: ${Math.round(
                det.confidence * 100
              )}% · Est: ${det.lat.toFixed(4)}, ${det.lon.toFixed(4)}</div>
              <div style="color:#64748B;font-size:10px;margin-top:3px">${escapeHtml(
                formatDataSourceLabel(det.dataSource)
              )}</div>
            </div>`
          );

          marker.on("click", () => {
            setSelectedMarker({
              detection: det,
              missionId: m.id,
              missionTitle: m.title,
              coordinateNote: m.coordinateSourceNote,
            });
          });

          marker.addTo(layerGroup);
        });
      });
    }

    fitMapToActiveMissions();
  }, [activeMissions, showZones, showMarkers, showAnchors, selectedMarker?.detection.id]);

  return (
    <div className="p-4 lg:p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Map Controls */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080C14] border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setScope("selected");
                setSelectedMarker(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                scope === "selected"
                  ? "bg-amber-500 text-[#080C14]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Active Incident
            </button>
            <button
              type="button"
              onClick={() => {
                setScope("all");
                setSelectedMarker(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                scope === "all"
                  ? "bg-amber-500 text-[#080C14]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              All Incidents ({missions.length})
            </button>
          </div>

          {scope === "selected" && (
            <select
              aria-label="Select mission on map"
              value={selectedMission.id}
              onChange={(e) => {
                setSelectedMissionId(e.target.value);
                setSelectedMarker(null);
              }}
              className="rounded-lg border border-slate-800 bg-[#080C14] px-3 py-1.5 text-xs font-medium text-slate-100"
            >
              {missions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setShowZones((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
              showZones
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-slate-800 bg-[#080C14] text-slate-400"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Affected Zones</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMarkers((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border transition-colors ${
              showMarkers
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-slate-800 bg-[#080C14] text-slate-400"
            }`}
          >
            Detection Pins
          </button>

          <button
            type="button"
            onClick={() => setShowAnchors((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
              showAnchors
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-slate-800 bg-[#080C14] text-slate-400"
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>HQ Anchors</span>
          </button>

          <button
            type="button"
            onClick={() => setDarkMapTheme((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#080C14] text-slate-200 hover:border-amber-500/50 transition-colors"
          >
            <SunMoon className="h-3.5 w-3.5 text-amber-400" />
            <span>{darkMapTheme ? "Dark OSM" : "Standard OSM"}</span>
          </button>

          <button
            type="button"
            onClick={fitMapToActiveMissions}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#080C14] text-slate-200 hover:border-amber-500/50 transition-colors"
          >
            <Crosshair className="h-3.5 w-3.5 text-amber-400" />
            <span>Fit Extent</span>
          </button>
        </div>
      </div>

      {/* Interactive Leaflet OpenStreetMap + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-xl border border-slate-800/80 bg-[#080C14] overflow-hidden">
          <div
            ref={mapContainerRef}
            className={`w-full h-[540px] taware-leaflet-container ${
              darkMapTheme ? "leaflet-dark-tiles" : ""
            }`}
          />

          <div className="px-4 py-2.5 border-t border-slate-800/80 bg-[#0B111C] flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
            <span>
              Coordinate Provenance:{" "}
              {scope === "selected"
                ? selectedMission.coordinateSourceNote
                : "Relative scene-estimated & sample scenario coordinates (not survey-grade GPS)"}
            </span>
            <span className="font-mono text-amber-300">
              Leaflet · OpenStreetMap Tiles
            </span>
          </div>
        </div>

        {/* Right: Selected Marker & Zone Legend */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-100">
              Georeferenced Inspector
            </h2>

            {selectedMarker ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span
                    className="font-semibold"
                    style={{
                      color: getDetectionClassColor(
                        selectedMarker.detection.detectionClass
                      ),
                    }}
                  >
                    {formatDetectionClassLabel(
                      selectedMarker.detection.detectionClass
                    )}
                  </span>
                  <span className="text-slate-400">
                    {formatDataSourceLabel(selectedMarker.detection.dataSource)}
                  </span>
                </div>

                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    {selectedMarker.detection.label}
                  </p>
                  <p className="text-slate-400 mt-0.5">
                    {selectedMarker.missionTitle}
                  </p>
                </div>

                <p className="text-slate-300 leading-relaxed">
                  {selectedMarker.detection.notes}
                </p>

                <div className="rounded-lg border border-slate-800 bg-[#080C14] p-3 space-y-1.5 font-mono tabular-nums text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Estimated Lat / Lon</span>
                    <span className="text-slate-200">
                      {selectedMarker.detection.lat.toFixed(5)},{" "}
                      {selectedMarker.detection.lon.toFixed(5)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Confidence</span>
                    <span className="text-slate-200">
                      {Math.round(selectedMarker.detection.confidence * 100)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Severity</span>
                    <span
                      className={
                        getSeverityColorClasses(selectedMarker.detection.severity)
                          .text
                      }
                    >
                      {selectedMarker.detection.severity}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Timestamp</span>
                    <span className="text-slate-300">
                      {formatUtcTimestamp(selectedMarker.detection.detectedAt)}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400">
                  {selectedMarker.coordinateNote}
                </p>

                {hasViewPermission("planner") && (
                  <button
                    type="button"
                    onClick={() =>
                      selectMissionAndNavigate(selectedMarker.missionId, "planner")
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-[#080C14] hover:bg-amber-400 transition-colors"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>Open AI Response Planner</span>
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400 leading-relaxed">
                Click any colored detection pin or hazard polygon on the OpenStreetMap
                viewport to inspect class, confidence, severity, timestamp, and
                coordinate provenance.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4 space-y-3">
            <h3 className="text-xs font-semibold text-slate-200">
              Detection Marker Legend
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
              {(
                [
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
                ] as const
              ).map((cls) => (
                <div key={cls} className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: getDetectionClassColor(cls) }}
                  />
                  <span className="truncate">{formatDetectionClassLabel(cls)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
