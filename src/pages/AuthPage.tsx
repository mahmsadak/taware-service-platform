import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

type AuthTab = "login" | "register" | "reset";

export function AuthPage() {
  const {
    profile,
    needsInitialAdmin,
    isSuspended,
    loginGuard,
    checkLoginGuard,
    registerWithEmail,
    loginWithEmail,
    sendPasswordReset,
    logout,
  } = useAuth();

  const [tab, setTab] = useState<AuthTab>(needsInitialAdmin ? "register" : "login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    if (needsInitialAdmin) {
      setTab("register");
    }
  }, [needsInitialAdmin]);

  useEffect(() => {
    setLockSeconds(loginGuard.locked ? loginGuard.remainingSeconds : 0);
  }, [loginGuard]);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const t = setInterval(() => {
      setLockSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [lockSeconds]);

  const switchTab = (nextTab: AuthTab) => {
    setTab(nextTab);
    setPassword("");
    setConfirmPassword("");
    setErrorMsg("");
    setInfoMsg("");
  };

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setSubmitting(true);
    try {
      await loginWithEmail({ email, password });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await registerWithEmail({
        fullName,
        email,
        password,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setSubmitting(true);
    try {
      const msg = await sendPasswordReset(email);
      setInfoMsg(msg);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not process password recovery."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const BrandHeader = () => (
    <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-[#080C14]">
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
            <circle cx="12" cy="12" r="3" />
            <path d="M12 6v2M12 16v2M6 12h2M16 12h2" />
          </svg>
        </div>
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-slate-50">
              TAWARE AI
            </span>
            <span className="text-base font-bold text-amber-400" dir="rtl" lang="ar">
              طوارئ
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Detect Early. Respond Faster. Save Lives.
          </p>
        </div>
      </div>
      <span className="text-[11px] font-mono text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded">
        RBAC Gate
      </span>
    </div>
  );

  // Account suspended by Admin
  if (profile && isSuspended) {
    return (
      <div className="min-h-screen bg-[#080C14] tactical-grid flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl border border-red-500/40 bg-[#0F1622] p-6 space-y-5 shadow-2xl">
          <BrandHeader />
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-red-400">
              <Lock className="h-5 w-5" />
              <h1 className="text-base font-bold text-slate-100">
                Operator Access Suspended
              </h1>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Account{" "}
              <span className="font-mono text-slate-100">{profile.email}</span> has
              been suspended by a TAWARE AI Administrator. Contact your operations
              administrator to restore access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  const passwordHasLength = password.length >= 8;
  const passwordHasLetter = /[A-Za-z]/.test(password);
  const passwordHasNumber = /[0-9]/.test(password);

  return (
    <div className="min-h-screen bg-[#080C14] tactical-grid flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-800/90 bg-[#0F1622] overflow-hidden shadow-2xl">
        {/* Left Command Brief Panel */}
        <aside className="lg:col-span-5 bg-[#0B111C] border-b lg:border-b-0 lg:border-r border-slate-800/80 p-6 lg:p-7 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            <BrandHeader />

            <div className="space-y-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-50 [text-wrap:balance]">
                Authenticated Disaster Intelligence Access
              </h1>
              <p className="text-xs text-slate-300 leading-relaxed">
                Role-based security protects satellite imagery ingestion, Gemini
                AI detection models, geospatial maps, and emergency response plans.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-slate-800 bg-[#0F1622] p-3">
                <p className="font-semibold text-amber-300">Admin</p>
                <p className="text-slate-400 mt-0.5">
                  Full workspace access, user role governance, and system monitoring.
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0F1622] p-3">
                <p className="font-semibold text-sky-300">
                  Disaster Response Authority
                </p>
                <p className="text-slate-400 mt-0.5">
                  Access disaster assessments, Leaflet maps, response planning, and mission exports.
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0F1622] p-3">
                <p className="font-semibold text-emerald-300">Analyst</p>
                <p className="text-slate-400 mt-0.5">
                  Upload satellite/UAV imagery, run AI object detection, and review reports.
                </p>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Standalone SQLite authentication with bcrypt password hashing and server-verified sessions.
          </p>
        </aside>

        {/* Right Authentication Form */}
        <div className="lg:col-span-7 p-6 lg:p-8 space-y-5">
          {/* Tab Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#080C14] border border-slate-800">
            <button
              type="button"
              onClick={() => switchTab("login")}
              className={`py-2 text-xs font-semibold rounded transition-colors ${
                tab === "login"
                  ? "bg-amber-500 text-[#080C14]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchTab("register")}
              className={`py-2 text-xs font-semibold rounded transition-colors ${
                tab === "register"
                  ? "bg-amber-500 text-[#080C14]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => switchTab("reset")}
              className={`py-2 text-xs font-semibold rounded transition-colors ${
                tab === "reset"
                  ? "bg-amber-500 text-[#080C14]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Forgot Password
            </button>
          </div>

          {needsInitialAdmin && tab === "register" && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-100 flex items-start gap-2.5">
              <Info className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
              <span>
                <strong>Initial Workspace Setup:</strong> No operator accounts exist yet.
                The first registered account will be provisioned as <strong>Admin</strong>;
                subsequent registrations start as <strong>Analyst</strong>.
              </span>
            </div>
          )}

          {lockSeconds > 0 && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-200 flex items-center gap-2.5">
              <Lock className="h-4 w-4 shrink-0 text-red-400" />
              <span>
                Temporary security lockout active after multiple failed login attempts. Retry in{" "}
                <strong className="font-mono tabular-nums">{lockSeconds}s</strong>.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-100 leading-relaxed">
              {infoMsg}
            </div>
          )}

          {/* SIGN IN FORM */}
          {tab === "login" && (
            <form onSubmit={handleSubmitLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Work Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (lockSeconds > 0) setLockSeconds(0);
                  }}
                  onBlur={() => void checkLoginGuard(email)}
                  placeholder="operator@agency.gov"
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchTab("reset")}
                    className="text-xs text-amber-400 hover:text-amber-300"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2.5 pr-10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || lockSeconds > 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-[#080C14] hover:bg-amber-400 transition-colors disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{submitting ? "Signing In..." : "Sign In to TAWARE AI"}</span>
              </button>
            </form>
          )}

          {/* REGISTER FORM */}
          {tab === "register" && (
            <form onSubmit={handleSubmitRegister} className="space-y-3.5">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Dr. Tariq Al-Mansoor"
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@emergency-ops.org"
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 chars"
                      className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? "text" : "password"}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <span className={passwordHasLength ? "text-emerald-400" : "text-slate-400"}>
                  <CheckCircle2 className="inline h-3 w-3 mr-1" />
                  8+ chars
                </span>
                <span className={passwordHasLetter ? "text-emerald-400" : "text-slate-400"}>
                  <CheckCircle2 className="inline h-3 w-3 mr-1" />
                  Letters
                </span>
                <span className={passwordHasNumber ? "text-emerald-400" : "text-slate-400"}>
                  <CheckCircle2 className="inline h-3 w-3 mr-1" />
                  Numbers
                </span>
              </div>

              {!needsInitialAdmin && (
                <p className="text-[11px] text-slate-400">
                  New registrations start with the least-privilege{" "}
                  <strong className="text-slate-200">Analyst</strong> role until upgraded by an Administrator.
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-[#080C14] hover:bg-amber-400 transition-colors disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4" />
                <span>
                  {submitting
                    ? "Creating Account..."
                    : needsInitialAdmin
                    ? "Create Initial Admin Account"
                    : "Create Operator Account"}
                </span>
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD FORM */}
          {tab === "reset" && (
            <form onSubmit={handleSubmitReset} className="space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                Submit your registered email to check password recovery options. Automated recovery emails require an external email delivery service; an Administrator can also reset passwords from User Management.
              </p>
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Registered Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@agency.gov"
                  className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-[#080C14] hover:bg-amber-400 transition-colors disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4" />
                <span>{submitting ? "Checking Recovery Service..." : "Request Password Recovery"}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
