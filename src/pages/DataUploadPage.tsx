import React, { useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Cpu,
  Film,
  Image as ImageIcon,
  Layers,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useDisasterContext } from "../context/DisasterContext";
import { DisasterType, SourceModality } from "../types/disaster";
import { formatUtcTimestamp } from "../utils/formatters";

interface StagedUploadItem {
  id: string;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  mediaType: "image" | "video";
  modality: SourceModality;
  disasterType: DisasterType;
  previewImageUrl: string;
  videoPreviewUrl?: string;
  uploadStatus: "Ready" | "Frame Needed" | "Uploading" | "Uploaded" | "Failed";
  errorNote?: string;
}

const SAMPLE_PRESETS: Array<{
  title: string;
  fileName: string;
  fileSizeBytes: number;
  disasterType: DisasterType;
  modality: SourceModality;
  sectorName: string;
  region: string;
  lat: number;
  lon: number;
  sensorInfo: string;
  imageUrl: string;
}> = [
  {
    title: "Demo Batch — Urban River Flash Flood",
    fileName: "sat_flood_urban_sample.jpg",
    fileSizeBytes: 1843200,
    disasterType: "flood",
    modality: "satellite",
    sectorName: "Sector North-A4",
    region: "River Valley District",
    lat: 24.7136,
    lon: 46.6753,
    sensorInfo: "Optical Satellite · 0.5m GSD",
    imageUrl: "/src/assets/images/sat_flood_urban_1796100914052.jpg",
  },
  {
    title: "Demo Batch — Highway Overpass Collapse",
    fileName: "drone_bridge_collapse_sample.jpg",
    fileSizeBytes: 2415600,
    disasterType: "earthquake",
    modality: "uav_drone",
    sectorName: "Sector West-B2",
    region: "Transit Corridor 14",
    lat: 24.6912,
    lon: 46.6215,
    sensorInfo: "Fixed-Wing UAV · 4K Nadir Frame",
    imageUrl: "/src/assets/images/drone_bridge_collapse_1796100913111.jpg",
  },
  {
    title: "Demo Batch — Foothills Wildfire Front",
    fileName: "sat_wildfire_ridge_sample.jpg",
    fileSizeBytes: 1965000,
    disasterType: "wildfire",
    modality: "satellite",
    sectorName: "Sector East-C1",
    region: "Foothills Residential Belt",
    lat: 24.7392,
    lon: 46.7184,
    sensorInfo: "High-Res Multispectral Aerial",
    imageUrl: "/src/assets/images/sat_wildfire_ridge_1796100914360.jpg",
  },
  {
    title: "Demo Batch — Harbor Storm Surge",
    fileName: "drone_coastal_storm_sample.jpg",
    fileSizeBytes: 2180400,
    disasterType: "cyclone",
    modality: "uav_drone",
    sectorName: "Sector Coastal-D3",
    region: "Commercial Port Terminal",
    lat: 24.6645,
    lon: 46.7421,
    sensorInfo: "Quadcopter UAV · Low-Altitude Inspection",
    imageUrl: "/src/assets/images/drone_coastal_storm_1796100914445.jpg",
  },
];

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "Sample Asset";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DataUploadPage() {
  const {
    missions,
    addMissionsBatch,
    selectMissionAndNavigate,
    isDemoMode,
    apiStatus,
  } = useDisasterContext();

  const [stagedItems, setStagedItems] = useState<StagedUploadItem[]>([]);
  const [disasterType, setDisasterType] = useState<DisasterType>("flood");
  const [modality, setModality] = useState<SourceModality>("satellite");
  const [sectorName, setSectorName] = useState("Sector Alpha-1");
  const [region, setRegion] = useState("Metropolitan Basin");
  const [centerLat, setCenterLat] = useState("24.7136");
  const [centerLon, setCenterLon] = useState("46.6753");
  const [coordinateNote, setCoordinateNote] = useState(
    "User-entered reference coordinates (scene center estimate, not survey-grade GPS)"
  );
  const [sensorInfo, setSensorInfo] = useState("Optical Satellite / UAV RGB Frame");
  const [capturedAt, setCapturedAt] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );

  const [uploadError, setUploadError] = useState("");
  const [uploadNotice, setUploadNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError("");
    setUploadNotice("");

    Array.from(fileList).forEach((file, idx) => {
      const id = `stg-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`;
      const cleanTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");

      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            const detectedModality: SourceModality =
              file.name.toLowerCase().includes("drone") ||
              file.name.toLowerCase().includes("uav")
                ? "uav_drone"
                : modality;

            setStagedItems((prev) => [
              ...prev,
              {
                id,
                title: cleanTitle,
                fileName: file.name,
                fileSizeBytes: file.size,
                mediaType: "image",
                modality: detectedModality,
                disasterType,
                previewImageUrl: reader.result as string,
                uploadStatus: "Ready",
              },
            ]);
          }
        };
        reader.readAsDataURL(file);
      } else if (file.type.startsWith("video/")) {
        const objectUrl = URL.createObjectURL(file);
        setStagedItems((prev) => [
          ...prev,
          {
            id,
            title: cleanTitle,
            fileName: file.name,
            fileSizeBytes: file.size,
            mediaType: "video",
            modality: "uav_video_frame",
            disasterType,
            previewImageUrl: "",
            videoPreviewUrl: objectUrl,
            uploadStatus: "Frame Needed",
          },
        ]);
      } else {
        setStagedItems((prev) => [
          ...prev,
          {
            id,
            title: cleanTitle,
            fileName: file.name,
            fileSizeBytes: file.size,
            mediaType: "image",
            modality,
            disasterType,
            previewImageUrl: "",
            uploadStatus: "Failed",
            errorNote: "Unsupported format. Use PNG, JPG, WebP, MP4, or WebM.",
          },
        ]);
      }
    });
  };

  const captureVideoKeyframe = (itemId: string) => {
    const video = videoRefs.current[itemId];
    if (!video || video.videoWidth === 0) {
      setUploadError("Play or seek the video first so a frame can be extracted.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setStagedItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              previewImageUrl: dataUrl,
              uploadStatus: "Ready",
              errorNote: undefined,
            }
          : item
      )
    );
    setUploadError("");
  };

  const stageSamplePreset = (preset: (typeof SAMPLE_PRESETS)[number]) => {
    setUploadError("");
    setUploadNotice("");
    const id = `stg-sample-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    setStagedItems((prev) => [
      ...prev,
      {
        id,
        title: preset.title,
        fileName: preset.fileName,
        fileSizeBytes: preset.fileSizeBytes,
        mediaType: "image",
        modality: preset.modality,
        disasterType: preset.disasterType,
        previewImageUrl: preset.imageUrl,
        uploadStatus: "Ready",
      },
    ]);
    setDisasterType(preset.disasterType);
    setModality(preset.modality);
    setSectorName(preset.sectorName);
    setRegion(preset.region);
    setCenterLat(String(preset.lat));
    setCenterLon(String(preset.lon));
    setSensorInfo(preset.sensorInfo);
    setCoordinateNote("Sample scenario reference coordinates (simulated demo dataset)");
  };

  const stageAllSamplePresets = () => {
    setUploadError("");
    setUploadNotice("");
    const now = Date.now();
    const batch: StagedUploadItem[] = SAMPLE_PRESETS.map((preset, idx) => ({
      id: `stg-sample-${now}-${idx}`,
      title: preset.title,
      fileName: preset.fileName,
      fileSizeBytes: preset.fileSizeBytes,
      mediaType: "image",
      modality: preset.modality,
      disasterType: preset.disasterType,
      previewImageUrl: preset.imageUrl,
      uploadStatus: "Ready",
    }));
    setStagedItems((prev) => [...prev, ...batch]);
    setCoordinateNote("Sample scenario reference coordinates (simulated demo dataset)");
  };

  const updateStagedItem = (id: string, patch: Partial<StagedUploadItem>) => {
    setStagedItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const removeStagedItem = (id: string) => {
    setStagedItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmitBatch = async (autoAnalyzeFirst: boolean) => {
    setUploadError("");
    setUploadNotice("");

    if (stagedItems.length === 0) {
      setUploadError(
        "Stage at least one satellite image, drone image, video keyframe, or sample dataset first."
      );
      return;
    }

    const readyItems = stagedItems.filter((item) => item.uploadStatus === "Ready" && item.previewImageUrl);
    const uncapturedVideos = stagedItems.filter(
      (item) => item.mediaType === "video" && !item.previewImageUrl
    );

    if (uncapturedVideos.length > 0) {
      setUploadError(
        `Capture a keyframe from ${uncapturedVideos[0].fileName} before uploading, or remove it from the queue.`
      );
      return;
    }

    if (readyItems.length === 0) {
      setUploadError("No valid files are ready to upload.");
      return;
    }

    const lat = Number(centerLat);
    const lon = Number(centerLon);
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lon) ||
      lon < -180 ||
      lon > 180
    ) {
      setUploadError(
        "Enter valid reference coordinates (Latitude -90 to 90, Longitude -180 to 180)."
      );
      return;
    }

    setSubmitting(true);
    setStagedItems((prev) =>
      prev.map((item) =>
        item.uploadStatus === "Ready" ? { ...item, uploadStatus: "Uploading" } : item
      )
    );

    try {
      const inputs = readyItems.map((item) => ({
        title: item.title.trim() || item.fileName,
        disasterType: item.disasterType,
        modality: item.modality,
        sectorName,
        region,
        capturedAt: new Date(capturedAt).toISOString(),
        centerLat: lat,
        centerLon: lon,
        coordinateSourceNote: coordinateNote,
        sensorInfo:
          item.mediaType === "video"
            ? `${sensorInfo} · Extracted Video Keyframe`
            : sensorInfo,
        imageUrl: item.previewImageUrl,
        videoFileName: item.mediaType === "video" ? item.fileName : undefined,
        fileName: item.fileName,
        fileSizeBytes: item.fileSizeBytes,
        mediaType: item.mediaType,
      }));

      await addMissionsBatch(inputs, autoAnalyzeFirst);

      setStagedItems((prev) =>
        prev.map((item) =>
          item.uploadStatus === "Uploading"
            ? { ...item, uploadStatus: "Uploaded" }
            : item
        )
      );

      if (!autoAnalyzeFirst) {
        setUploadNotice(
          `${inputs.length} file${inputs.length > 1 ? "s" : ""} stored in shared workspace state. Available across Dashboard, Live Monitoring, AI Analysis, Map, and Reports.`
        );
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Batch upload failed.");
      setStagedItems((prev) =>
        prev.map((item) =>
          item.uploadStatus === "Uploading" ? { ...item, uploadStatus: "Failed" } : item
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 lg:p-6 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-50">
            Multi-File Imagery &amp; Video Ingestion
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Upload multiple satellite images, UAV/drone photos, or drone videos, verify
            previews and metadata, and commit them to shared operational state.
          </p>
        </div>

        <div className="text-xs text-slate-300">
          Target Engine:{" "}
          <span
            className={
              isDemoMode || !apiStatus.geminiConfigured
                ? "text-sky-300 font-medium"
                : "text-amber-300 font-medium"
            }
          >
            {isDemoMode || !apiStatus.geminiConfigured
              ? "Demo Mode (Simulated Detections)"
              : "Live Gemini Multimodal API"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Multi-File Dropzone, Staged Queue & Sample Datasets */}
        <div className="lg:col-span-7 space-y-5">
          <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-100">
                1. Select Satellite Images, Drone Photos, or UAV Videos
              </h2>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
              >
                Add Files
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,video/*"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilesSelected(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl border border-dashed border-slate-700 hover:border-amber-500/60 bg-[#080C14] p-6 cursor-pointer text-center transition-colors"
            >
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400 mb-3">
                <UploadCloud className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-200">
                Drag &amp; drop multiple images or videos here, or click to browse
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Batch-ready for PNG, JPG, WebP satellite/UAV frames and MP4/WebM drone videos
              </p>
            </div>

            {/* Staged Files Queue */}
            {stagedItems.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">
                    Staged Upload Queue ({stagedItems.length} file
                    {stagedItems.length > 1 ? "s" : ""})
                  </span>
                  <button
                    type="button"
                    onClick={() => setStagedItems([])}
                    className="text-slate-400 hover:text-red-300"
                  >
                    Clear Queue
                  </button>
                </div>

                <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#080C14]">
                  {stagedItems.map((item) => (
                    <div key={item.id} className="p-3.5 space-y-3">
                      <div className="flex flex-col sm:flex-row gap-3">
                        {/* Preview */}
                        <div className="w-full sm:w-36 h-24 shrink-0 rounded-lg overflow-hidden border border-slate-800 bg-black flex items-center justify-center">
                          {item.previewImageUrl ? (
                            <img
                              src={item.previewImageUrl}
                              alt={item.fileName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : item.videoPreviewUrl ? (
                            <video
                              ref={(el) => {
                                videoRefs.current[item.id] = el;
                              }}
                              src={item.videoPreviewUrl}
                              controls
                              onLoadedData={() => {
                                // Auto-extract initial frame so batch submit works seamlessly
                                if (!item.previewImageUrl) {
                                  captureVideoKeyframe(item.id);
                                }
                              }}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="h-6 w-6 text-slate-600" />
                          )}
                        </div>

                        {/* File Info & Editable Title/Class */}
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono truncate">
                                {item.mediaType === "video" ? (
                                  <Film className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                ) : (
                                  <ImageIcon className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                )}
                                <span className="truncate">{item.fileName}</span>
                                <span>·</span>
                                <span className="tabular-nums shrink-0">
                                  {formatFileSize(item.fileSizeBytes)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-[11px] font-medium ${
                                  item.uploadStatus === "Uploaded"
                                    ? "text-emerald-400"
                                    : item.uploadStatus === "Failed"
                                      ? "text-red-400"
                                      : item.uploadStatus === "Frame Needed"
                                        ? "text-amber-300"
                                        : "text-sky-300"
                                }`}
                              >
                                {item.uploadStatus}
                              </span>
                              <button
                                type="button"
                                aria-label={`Remove ${item.fileName}`}
                                onClick={() => removeStagedItem(item.id)}
                                className="p-1 text-slate-500 hover:text-red-400 rounded"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) =>
                                updateStagedItem(item.id, { title: e.target.value })
                              }
                              aria-label="Incident title for file"
                              className="sm:col-span-2 rounded-md border border-slate-800 bg-[#0F1622] px-2.5 py-1 text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
                            />
                            <select
                              value={item.disasterType}
                              onChange={(e) =>
                                updateStagedItem(item.id, {
                                  disasterType: e.target.value as DisasterType,
                                })
                              }
                              aria-label="Disaster type for file"
                              className="rounded-md border border-slate-800 bg-[#0F1622] px-2 py-1 text-xs text-slate-200"
                            >
                              <option value="flood">Flood</option>
                              <option value="earthquake">Earthquake</option>
                              <option value="wildfire">Wildfire</option>
                              <option value="cyclone">Cyclone</option>
                              <option value="landslide">Landslide</option>
                              <option value="other">Other</option>
                            </select>
                          </div>

                          {item.mediaType === "video" && item.videoPreviewUrl && (
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[11px] text-slate-400">
                                {item.previewImageUrl
                                  ? "Keyframe captured from video"
                                  : "Seek video & capture frame for AI"}
                              </span>
                              <button
                                type="button"
                                onClick={() => captureVideoKeyframe(item.id)}
                                className="inline-flex items-center gap-1 rounded bg-amber-500/15 border border-amber-500/30 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/25"
                              >
                                <Camera className="h-3 w-3" />
                                <span>Re-capture Frame</span>
                              </button>
                            </div>
                          )}

                          {item.errorNote && (
                            <p className="text-[11px] text-red-400">{item.errorNote}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sample Disaster Datasets */}
            <div className="pt-2 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-300">
                  Sample Disaster Datasets (Simulated Demonstration Imagery)
                </p>
                <button
                  type="button"
                  onClick={stageAllSamplePresets}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Stage All 4 Samples</span>
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {SAMPLE_PRESETS.map((preset) => (
                  <button
                    key={preset.fileName}
                    type="button"
                    onClick={() => stageSamplePreset(preset)}
                    className="rounded-lg border border-slate-800 bg-[#080C14] p-2 text-left hover:border-amber-500/50 transition-colors space-y-1.5"
                  >
                    <img
                      src={preset.imageUrl}
                      alt={preset.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-16 object-cover rounded"
                    />
                    <p className="text-[11px] font-medium text-slate-200 line-clamp-2">
                      {preset.title.replace("Demo Batch — ", "")}
                    </p>
                    <p className="text-[10px] font-mono text-slate-400">
                      {formatFileSize(preset.fileSizeBytes)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Right: Metadata Form */}
        <section className="lg:col-span-5 rounded-xl border border-slate-800/80 bg-[#0F1622] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">
            2. Batch Metadata &amp; Location Coordinates
          </h2>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="msn-type"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Default Disaster Type
                </label>
                <select
                  id="msn-type"
                  value={disasterType}
                  onChange={(e) => setDisasterType(e.target.value as DisasterType)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                >
                  <option value="flood">Flood</option>
                  <option value="earthquake">Earthquake</option>
                  <option value="wildfire">Wildfire</option>
                  <option value="cyclone">Cyclone / Storm</option>
                  <option value="landslide">Landslide</option>
                  <option value="other">Other Hazard</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="msn-modality"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Default Modality
                </label>
                <select
                  id="msn-modality"
                  value={modality}
                  onChange={(e) => setModality(e.target.value as SourceModality)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                >
                  <option value="satellite">Satellite Imagery</option>
                  <option value="uav_drone">UAV / Drone Image</option>
                  <option value="uav_video_frame">UAV Video Frame</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="msn-sector"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Location / Sector
                </label>
                <input
                  id="msn-sector"
                  type="text"
                  value={sectorName}
                  onChange={(e) => setSectorName(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>

              <div>
                <label
                  htmlFor="msn-region"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  District / Region
                </label>
                <input
                  id="msn-region"
                  type="text"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="msn-lat"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Latitude
                </label>
                <input
                  id="msn-lat"
                  type="text"
                  value={centerLat}
                  onChange={(e) => setCenterLat(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>

              <div>
                <label
                  htmlFor="msn-lon"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Longitude
                </label>
                <input
                  id="msn-lon"
                  type="text"
                  value={centerLon}
                  onChange={(e) => setCenterLon(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="msn-coord-note"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Coordinate Provenance Note
              </label>
              <input
                id="msn-coord-note"
                type="text"
                value={coordinateNote}
                onChange={(e) => setCoordinateNote(e.target.value)}
                className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="msn-sensor"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Sensor / Platform
                </label>
                <input
                  id="msn-sensor"
                  type="text"
                  value={sensorInfo}
                  onChange={(e) => setSensorInfo(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>

              <div>
                <label
                  htmlFor="msn-time"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Capture Date &amp; Time
                </label>
                <input
                  id="msn-time"
                  type="datetime-local"
                  value={capturedAt}
                  onChange={(e) => setCapturedAt(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
            </div>
          </div>

          {uploadError && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
              {uploadError}
            </div>
          )}

          {uploadNotice && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{uploadNotice}</span>
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              disabled={submitting || stagedItems.length === 0}
              onClick={() => handleSubmitBatch(true)}
              className="flex-1 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-[#080C14] hover:bg-amber-400 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {submitting
                ? "Uploading Batch..."
                : `Upload (${stagedItems.length}) & Analyze`}
            </button>
            <button
              type="button"
              disabled={submitting || stagedItems.length === 0}
              onClick={() => handleSubmitBatch(false)}
              className="rounded-lg border border-slate-700 bg-[#080C14] px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              Save to Workspace
            </button>
          </div>
        </section>
      </div>

      {/* Stored Datasets Ledger in Shared State */}
      <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Stored Datasets in Shared Workspace State
            </h2>
            <p className="text-xs text-slate-400">
              Uploaded files and sample datasets persist across Dashboard, Live Monitoring, AI Analysis, Map, and Reports.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {missions.length} datasets
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/80 text-slate-400">
              <tr>
                <th className="py-2.5 px-4 font-medium">Dataset &amp; Filename</th>
                <th className="py-2.5 px-4 font-medium">Type</th>
                <th className="py-2.5 px-4 font-medium">Location &amp; Coordinates</th>
                <th className="py-2.5 px-4 font-medium text-right">Size</th>
                <th className="py-2.5 px-4 font-medium">Upload / AI Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {missions.map((m) => (
                <tr key={m.id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-200">{m.title}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {m.fileName || "sample_scene.jpg"}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 capitalize text-slate-300">
                    {m.disasterType}
                  </td>
                  <td className="py-2.5 px-4 text-slate-300">
                    <div>
                      {m.sectorName} · {m.region}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400">
                      {m.centerLat.toFixed(4)}, {m.centerLon.toFixed(4)}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">
                    {formatFileSize(m.fileSizeBytes)}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="text-emerald-400 font-medium">
                      {m.uploadStatus || "Uploaded"}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      AI: {m.analysisStatus} ·{" "}
                      {formatUtcTimestamp(m.uploadedAt).slice(11, 19)} UTC
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => selectMissionAndNavigate(m.id, "analysis")}
                      className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-medium"
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      <span>Inspect</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
