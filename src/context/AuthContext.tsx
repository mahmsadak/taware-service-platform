import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { ROLE_PERMISSIONS, UserProfile, UserRole } from "../types/auth";
import { NavigationView } from "../types/disaster";

export interface LoginGuardState {
  locked: boolean;
  failedCount: number;
  remainingAttempts: number;
  remainingSeconds: number;
}

interface AuthContextValue {
  profile: UserProfile | null;
  authLoading: boolean;
  needsInitialAdmin: boolean;
  isSuspended: boolean;
  loginGuard: LoginGuardState;
  getAuthHeaders: () => Record<string, string>;
  checkLoginGuard: (email: string) => Promise<LoginGuardState>;
  registerWithEmail: (params: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<void>;
  loginWithEmail: (params: {
    email: string;
    password: string;
  }) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<string>;
  logout: () => Promise<void>;
  hasViewPermission: (view: NavigationView) => boolean;
  permissions: (typeof ROLE_PERMISSIONS)[UserRole];
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [needsInitialAdmin, setNeedsInitialAdmin] = useState<boolean>(false);
  const [loginGuard, setLoginGuard] = useState<LoginGuardState>({
    locked: false,
    failedCount: 0,
    remainingAttempts: 5,
    remainingSeconds: 0,
  });

  // Session token kept strictly in JS/React memory (never localStorage or sessionStorage)
  const tokenRef = useRef<string | null>(null);

  const refreshSetupStatus = async () => {
    try {
      const res = await fetch("/api/auth/setup-status");
      const data = await res.json();
      setNeedsInitialAdmin(Boolean(data?.needsInitialAdmin));
    } catch {
      setNeedsInitialAdmin(false);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    void refreshSetupStatus();
  }, []);

  const getAuthHeaders = (): Record<string, string> => {
    if (!tokenRef.current) return {};
    return { Authorization: `Bearer ${tokenRef.current}` };
  };

  const checkLoginGuard = async (email: string): Promise<LoginGuardState> => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      const resetState: LoginGuardState = {
        locked: false,
        failedCount: 0,
        remainingAttempts: 5,
        remainingSeconds: 0,
      };
      setLoginGuard(resetState);
      return resetState;
    }

    try {
      const res = await fetch("/api/auth/login-guard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const state: LoginGuardState = {
        locked: Boolean(data.locked),
        failedCount: Number(data.failedCount ?? 0),
        remainingAttempts: Number(data.remainingAttempts ?? 5),
        remainingSeconds: Number(data.remainingSeconds ?? 0),
      };
      setLoginGuard(state);
      return state;
    } catch {
      return loginGuard;
    }
  };

  const registerWithEmail = async ({
    fullName,
    email,
    password,
  }: {
    fullName: string;
    email: string;
    password: string;
  }) => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      throw new Error("Full name must be between 2 and 80 characters.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 160) {
      throw new Error("Please provide a valid email address.");
    }
    if (
      password.length < 8 ||
      password.length > 128 ||
      !/[A-Za-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      throw new Error(
        "Password must be 8-128 characters and include both letters and numbers."
      );
    }

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: cleanName,
        email: cleanEmail,
        password,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || "Registration failed.");
    }

    tokenRef.current = String(data.token || "");
    setProfile(data.user as UserProfile);
    setNeedsInitialAdmin(false);
    setLoginGuard({
      locked: false,
      failedCount: 0,
      remainingAttempts: 5,
      remainingSeconds: 0,
    });
  };

  const loginWithEmail = async ({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) => {
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error("Please enter a valid email address.");
    }

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: cleanEmail, password }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if ("locked" in data || "failedCount" in data) {
        setLoginGuard({
          locked: Boolean(data.locked),
          failedCount: Number(data.failedCount ?? 0),
          remainingAttempts: Number(data.remainingAttempts ?? 0),
          remainingSeconds: Number(data.remainingSeconds ?? 0),
        });
      }
      throw new Error(data?.error || "Invalid email address or password.");
    }

    tokenRef.current = String(data.token || "");
    setProfile(data.user as UserProfile);
    setNeedsInitialAdmin(false);
    setLoginGuard({
      locked: false,
      failedCount: 0,
      remainingAttempts: 5,
      remainingSeconds: 0,
    });
  };

  const sendPasswordReset = async (email: string): Promise<string> => {
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error("Enter a valid email address for password recovery.");
    }

    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: cleanEmail }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || "Unable to process password recovery request.");
    }

    return String(
      data?.message ||
        "Password recovery requires a configured email service. Contact your Administrator."
    );
  };

  const logout = async () => {
    const token = tokenRef.current;
    tokenRef.current = null;
    setProfile(null);
    if (token) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Session cleared locally even if network fails
      }
    }
    await refreshSetupStatus();
  };

  const activeRole: UserRole = profile?.role ?? "Analyst";
  const permissions = ROLE_PERMISSIONS[activeRole];

  const hasViewPermission = (view: NavigationView): boolean => {
    return permissions.allowedViews.includes(view);
  };

  return (
    <AuthContext.Provider
      value={{
        profile,
        authLoading,
        needsInitialAdmin,
        isSuspended: profile?.accountStatus === "Suspended",
        loginGuard,
        getAuthHeaders,
        checkLoginGuard,
        registerWithEmail,
        loginWithEmail,
        sendPasswordReset,
        logout,
        hasViewPermission,
        permissions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
