import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  AccountStatus,
  AuditLogRecord,
  ROLE_PERMISSIONS,
  UserProfile,
  UserRole,
} from "../types/auth";
import { formatUtcTimestamp } from "../utils/formatters";

interface PendingMutation {
  target: UserProfile;
  nextRole: UserRole;
  nextStatus: AccountStatus;
}

const ROLE_OPTIONS: UserRole[] = [
  "Admin",
  "Disaster Response Authority",
  "Analyst",
];

export function AdminUsersPage() {
  const { profile, permissions, getAuthHeaders } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(
    null
  );
  const [resetTarget, setResetTarget] = useState<UserProfile | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadDirectory = useCallback(async () => {
    if (!permissions.canManageUsers) return;
    setLoadingUsers(true);
    try {
      const res = await fetch("/api/admin/users", {
        headers: { ...getAuthHeaders() },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to load user directory.");
      }
      setUsers(Array.isArray(data.users) ? data.users : []);
      setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load user directory.",
      });
    } finally {
      setLoadingUsers(false);
    }
  }, [permissions.canManageUsers, getAuthHeaders]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const confirmMutation = async () => {
    if (!pendingMutation || !profile) return;
    setSaving(true);
    setStatusBanner(null);

    const { target, nextRole, nextStatus } = pendingMutation;
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(target.uid)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ role: nextRole, accountStatus: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to update operator permissions.");
      }

      setStatusBanner({
        type: "success",
        text: `Permissions updated for ${target.displayName} (${nextRole} · ${nextStatus}).`,
      });
      setPendingMutation(null);
      await loadDirectory();
    } catch (err) {
      setStatusBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to apply permission update.",
      });
      setPendingMutation(null);
    } finally {
      setSaving(false);
    }
  };

  const confirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSaving(true);
    setStatusBanner(null);

    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(resetTarget.uid)}/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify({ newPassword }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to reset operator password.");
      }

      setStatusBanner({
        type: "success",
        text: `Password updated for ${resetTarget.displayName}. Existing sessions were revoked.`,
      });
      setResetTarget(null);
      setNewPassword("");
      await loadDirectory();
    } catch (err) {
      setStatusBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not reset operator password.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!permissions.canManageUsers) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="rounded-xl border border-red-500/40 bg-[#0F1622] p-6 space-y-2">
          <h1 className="text-base font-bold text-slate-100">Access Restricted</h1>
          <p className="text-xs text-slate-300">
            User management and role assignment require the Administrator role.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 max-w-[1440px] mx-auto space-y-6">
      {/* Admin System Monitoring Header */}
      <section className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-amber-400">
            Role-Based Access Control &amp; Security Monitoring
          </p>
          <h1 className="text-xl font-bold text-slate-50">
            Operator Access &amp; Role Management
          </h1>
          <p className="text-xs text-slate-400">
            Manage SQLite operator accounts, assign least-privilege roles, and reset passwords with server-side bcrypt hashing and audit logging.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 shrink-0 text-xs">
          <div className="rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2.5">
            <span className="text-slate-400 block">Registered Users</span>
            <span className="text-lg font-bold font-mono tabular-nums text-slate-100">
              {users.length}
            </span>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2.5">
            <span className="text-slate-400 block">Admins</span>
            <span className="text-lg font-bold font-mono tabular-nums text-amber-400">
              {users.filter((u) => u.role === "Admin").length}
            </span>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2.5">
            <span className="text-slate-400 block">Active Status</span>
            <span className="text-lg font-bold font-mono tabular-nums text-emerald-400">
              {users.filter((u) => u.accountStatus === "Active").length}
            </span>
          </div>
        </div>
      </section>

      {statusBanner && (
        <div
          className={`rounded-xl border p-3.5 text-xs flex items-center gap-2 ${
            statusBanner.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-red-500/40 bg-red-500/10 text-red-200"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* Role Permission Reference Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {ROLE_OPTIONS.map((role) => (
          <div
            key={role}
            className="rounded-xl border border-slate-800/80 bg-[#0F1622] p-4 space-y-1.5"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Shield className="h-3.5 w-3.5" />
              <span>{role}</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {ROLE_PERMISSIONS[role].description}
            </p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Users Table */}
        <section className="lg:col-span-8 rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-400" />
              <span>Registered Operators</span>
            </h2>
            <button
              type="button"
              onClick={() => void loadDirectory()}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-300 hover:text-amber-300"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh SQLite</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800/80 text-slate-400">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Operator</th>
                  <th className="py-2.5 px-4 font-medium">Assigned Role</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loadingUsers ? (
                  <tr>
                    <td colSpan={4} className="py-6 px-4 text-center text-slate-400">
                      Loading operator directory...
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSelf = u.uid === profile?.uid;
                    return (
                      <tr key={u.uid} className="hover:bg-slate-800/30">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-100">
                            {u.displayName} {isSelf && <span className="text-amber-400">(You)</span>}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {u.email}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Role for ${u.displayName}`}
                            disabled={isSelf}
                            value={u.role}
                            onChange={(e) =>
                              setPendingMutation({
                                target: u,
                                nextRole: e.target.value as UserRole,
                                nextStatus: u.accountStatus,
                              })
                            }
                            className="rounded-lg border border-slate-800 bg-[#080C14] px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-50"
                          >
                            {ROLE_OPTIONS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`font-medium ${
                              u.accountStatus === "Active"
                                ? "text-emerald-400"
                                : "text-red-400"
                            }`}
                          >
                            {u.accountStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(u);
                              setNewPassword("");
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-200 hover:border-amber-500/50 hover:text-amber-300 transition-colors"
                          >
                            Reset Password
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              setPendingMutation({
                                target: u,
                                nextRole: u.role,
                                nextStatus:
                                  u.accountStatus === "Active" ? "Suspended" : "Active",
                              })
                            }
                            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors disabled:opacity-40 ${
                              u.accountStatus === "Active"
                                ? "border-red-500/40 text-red-300 hover:bg-red-500/10"
                                : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                            }`}
                          >
                            {u.accountStatus === "Active" ? "Suspend" : "Restore"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Security Audit Log */}
        <section className="lg:col-span-4 rounded-xl border border-slate-800/80 bg-[#0F1622] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800/80">
            <h2 className="text-sm font-semibold text-slate-100">
              Security &amp; Role Audit Trail
            </h2>
          </div>
          <div className="divide-y divide-slate-800/60 max-h-[420px] overflow-y-auto">
            {auditLogs.length === 0 ? (
              <p className="p-4 text-xs text-slate-400">
                No role modifications recorded yet.
              </p>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="p-3.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>{log.actorName}</span>
                    <span>{formatUtcTimestamp(log.createdAt)}</span>
                  </div>
                  <p className="text-slate-200">{log.action}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Confirmation Modal for Sensitive Role / Status Changes */}
      {pendingMutation && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-amber-500/40 bg-[#0F1622] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-400">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="text-sm font-bold text-slate-100">
                  Confirm Access Control Change
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close confirmation modal"
                onClick={() => setPendingMutation(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Apply the following security policy change to{" "}
              <strong className="text-slate-100">
                {pendingMutation.target.displayName}
              </strong>
              ? This update takes effect immediately and is recorded in the audit log.
            </p>

            <div className="rounded-lg border border-slate-800 bg-[#080C14] p-3 text-xs space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Role</span>
                <span className="text-amber-300">{pendingMutation.nextRole}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Account Status</span>
                <span
                  className={
                    pendingMutation.nextStatus === "Active"
                      ? "text-emerald-400"
                      : "text-red-400"
                  }
                >
                  {pendingMutation.nextStatus}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => setPendingMutation(null)}
                className="rounded-lg border border-slate-700 bg-[#080C14] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void confirmMutation()}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#080C14] hover:bg-amber-400 disabled:opacity-50"
              >
                {saving ? "Applying..." : "Confirm Change"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Password Reset Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={confirmPasswordReset}
            className="w-full max-w-md rounded-xl border border-amber-500/40 bg-[#0F1622] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-400">
                <KeyRound className="h-5 w-5" />
                <h3 className="text-sm font-bold text-slate-100">
                  Reset Operator Password
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close password reset modal"
                onClick={() => setResetTarget(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Set a new password for{" "}
              <strong className="text-slate-100">{resetTarget.displayName}</strong>{" "}
              (<span className="font-mono">{resetTarget.email}</span>). It will be hashed with bcrypt and existing sessions will be signed out.
            </p>

            <div>
              <label
                htmlFor="admin-reset-pw"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                New Password (8+ chars, letters &amp; numbers)
              </label>
              <input
                id="admin-reset-pw"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter temporary password"
                className="w-full rounded-lg border border-slate-800 bg-[#080C14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => setResetTarget(null)}
                className="rounded-lg border border-slate-700 bg-[#080C14] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#080C14] hover:bg-amber-400 disabled:opacity-50"
              >
                {saving ? "Updating..." : "Reset Password"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
