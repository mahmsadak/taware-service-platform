import React, { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Lock } from "lucide-react";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { WorkflowStepper } from "./components/WorkflowStepper";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { DisasterProvider, useDisasterContext } from "./context/DisasterContext";
import { AdminUsersPage } from "./pages/AdminUsersPage";
import { AiAnalysisPage } from "./pages/AiAnalysisPage";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DataUploadPage } from "./pages/DataUploadPage";
import { DisasterMapPage } from "./pages/DisasterMapPage";
import { LiveMonitoringPage } from "./pages/LiveMonitoringPage";
import { ReportsPage } from "./pages/ReportsPage";
import { ResponsePlannerPage } from "./pages/ResponsePlannerPage";

function WorkspaceShell() {
  const { activeView, setActiveView } = useDisasterContext();
  const { profile, hasViewPermission } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // If role updates in real time and current view is no longer permitted, return to dashboard
  useEffect(() => {
    if (profile && !hasViewPermission(activeView)) {
      setActiveView("dashboard");
    }
  }, [profile?.role, activeView]);

  const renderPage = () => {
    if (!hasViewPermission(activeView)) {
      return (
        <div className="p-6 max-w-xl mx-auto mt-10">
          <div className="rounded-xl border border-amber-500/40 bg-[#0F1622] p-6 space-y-3">
            <div className="flex items-center gap-2 text-amber-400">
              <Lock className="h-5 w-5" />
              <h2 className="text-base font-bold text-slate-100">
                Access Restricted
              </h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Your current role ({profile?.role}) does not include permission to access this module.
            </p>
            <button
              type="button"
              onClick={() => setActiveView("dashboard")}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#080C14] hover:bg-amber-400"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      );
    }

    switch (activeView) {
      case "dashboard":
        return <DashboardPage />;
      case "upload":
        return <DataUploadPage />;
      case "monitoring":
        return <LiveMonitoringPage />;
      case "analysis":
        return <AiAnalysisPage />;
      case "map":
        return <DisasterMapPage />;
      case "planner":
        return <ResponsePlannerPage />;
      case "reports":
        return <ReportsPage />;
      case "admin":
        return <AdminUsersPage />;
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#080C14] text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <WorkflowStepper />

        <main className="flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="min-h-full"
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

function AuthGate() {
  const { profile, isSuspended, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#080C14] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="text-sm font-semibold text-amber-400">TAWARE AI (طوارئ)</p>
          <p className="text-xs text-slate-400">
            Initializing authentication service and access permissions...
          </p>
        </div>
      </div>
    );
  }

  if (!profile || isSuspended) {
    return <AuthPage />;
  }

  return (
    <DisasterProvider>
      <WorkspaceShell />
    </DisasterProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <AuthGate />
        </AuthProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
