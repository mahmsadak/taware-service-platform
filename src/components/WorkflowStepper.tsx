import React from "react";
import { Check, ChevronRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useDisasterContext } from "../context/DisasterContext";
import { NavigationView } from "../types/disaster";

export function WorkflowStepper() {
  const { selectedMission, activeView, setActiveView } = useDisasterContext();
  const { hasViewPermission } = useAuth();

  const hasDetections = selectedMission.detections.length > 0;
  const hasZones = selectedMission.affectedZones.length > 0;
  const hasPlan = Boolean(selectedMission.responsePlan);

  const steps: Array<{
    label: string;
    view: NavigationView;
    done: boolean;
  }> = [
    { label: "1. Upload Data", view: "upload", done: true },
    {
      label: "2. AI Analysis",
      view: "analysis",
      done: selectedMission.analysisStatus === "completed",
    },
    { label: "3. Object Detection", view: "analysis", done: hasDetections },
    { label: "4. Damage & Zones", view: "map", done: hasZones },
    { label: "5. Response Plan", view: "planner", done: hasPlan },
    { label: "6. Mission Report", view: "reports", done: hasDetections },
  ];

  return (
    <div className="border-b border-slate-800/80 bg-[#0A0F19] px-4 lg:px-6 py-2.5 overflow-x-auto">
      <div className="flex items-center justify-between gap-4 min-w-max">
        <div className="flex items-center gap-1.5">
          {steps.map((step, idx) => {
            const isCurrent = activeView === step.view;
            const allowed = hasViewPermission(step.view);
            return (
              <React.Fragment key={step.label}>
                <button
                  type="button"
                  disabled={!allowed}
                  title={allowed ? step.label : "Restricted for your role"}
                  onClick={() => {
                    if (allowed) setActiveView(step.view);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
                    isCurrent
                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                      : step.done
                        ? "text-slate-200 hover:bg-slate-800/70"
                        : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/50"
                  }`}
                >
                  {step.done && (
                    <Check className="h-3 w-3 text-emerald-400 shrink-0" />
                  )}
                  <span>{step.label}</span>
                </button>
                {idx < steps.length - 1 && (
                  <ChevronRight className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        <div className="text-xs text-slate-400 whitespace-nowrap shrink-0">
          <span>Source: </span>
          <span
            className={
              selectedMission.dataSource === "live_gemini_ai"
                ? "text-amber-300 font-medium"
                : "text-sky-300 font-medium"
            }
          >
            {selectedMission.dataSource === "live_gemini_ai"
              ? "Live Gemini AI"
              : "Sample / Simulated Data"}
          </span>
        </div>
      </div>
    </div>
  );
}
