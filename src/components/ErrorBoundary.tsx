import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  detail: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "", detail: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Unexpected application error.",
      detail: "",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080C14] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-xl border border-red-500/40 bg-[#0F1622] p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-400">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h1 className="text-base font-bold text-slate-100">
                TAWARE AI Security &amp; Runtime Guard
              </h1>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {this.state.message}
            </p>
            {this.state.detail && (
              <p className="text-xs font-mono text-slate-400 bg-[#080C14] border border-slate-800 rounded-lg p-3">
                {this.state.detail}
              </p>
            )}
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: "", detail: "" })}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#080C14] hover:bg-amber-400 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Recover Workspace</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg border border-slate-700 bg-[#080C14] px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
