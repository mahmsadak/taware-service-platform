import bcrypt from "bcryptjs";
import crypto from "crypto";
import Database from "better-sqlite3";
import fs from "fs";
import os from "os";
import path from "path";

export type UserRole = "Admin" | "Disaster Response Authority" | "Analyst";
export type AccountStatus = "Active" | "Suspended";

export interface PublicUserRecord {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRow {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetUid: string;
  createdAt: string;
}

export interface LoginGuardStatus {
  locked: boolean;
  failedCount: number;
  remainingAttempts: number;
  remainingSeconds: number;
}

const BCRYPT_ROUNDS = 12;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes

// Constant dummy hash used when an email is not found so timing stays uniform
const DUMMY_BCRYPT_HASH =
  "$2b$12$C6UzMDM.H6dfI/f/IKcEe.1zP7nD2H6I4v8z8mG8xJ3G0f5mQxJ2a";

function resolveWritableDataDir(): string {
  const preferred = process.env.SQLITE_DB_DIR
    ? path.resolve(process.env.SQLITE_DB_DIR)
    : process.env.VERCEL
    ? path.join(os.tmpdir(), "taware-data")
    : path.resolve(process.cwd(), "data");
  try {
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), "taware-data");
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

const DATA_DIR = resolveWritableDataDir();
const DB_PATH = path.join(DATA_DIR, "taware.sqlite");

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('Admin', 'Disaster Response Authority', 'Analyst')),
    account_status TEXT NOT NULL DEFAULT 'Active' CHECK(account_status IN ('Active', 'Suspended')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS login_attempts (
    guard_key TEXT PRIMARY KEY,
    failed_count INTEGER NOT NULL,
    last_failed_at INTEGER NOT NULL,
    locked_until INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_uid TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    action TEXT NOT NULL,
    target_uid TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
`);

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function getGuardKey(email: string, ip: string): string {
  return `${email.trim().toLowerCase()}::${ip || "unknown"}`;
}

function toPublicUser(row: {
  id: string;
  display_name: string;
  email: string;
  role: string;
  account_status: string;
  created_at: string;
  updated_at: string;
}): PublicUserRecord {
  return {
    uid: row.id,
    displayName: row.display_name,
    email: row.email,
    role: row.role as UserRole,
    accountStatus: row.account_status as AccountStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function purgeExpiredSessions(now = Date.now()) {
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
}

function createSessionForUser(userId: string): string {
  purgeExpiredSessions();
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  db.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  ).run(tokenHash, userId, expiresAt, new Date(now).toISOString());
  return rawToken;
}

export function needsInitialAdmin(): boolean {
  const row = db.prepare("SELECT COUNT(*) AS cnt FROM users").get() as {
    cnt: number;
  };
  return row.cnt === 0;
}

export function getLoginGuardStatus(
  email: string,
  clientIp: string
): LoginGuardStatus {
  const key = getGuardKey(email, clientIp);
  const now = Date.now();
  const existing = db
    .prepare(
      "SELECT failed_count, last_failed_at, locked_until FROM login_attempts WHERE guard_key = ?"
    )
    .get(key) as
    | { failed_count: number; last_failed_at: number; locked_until: number }
    | undefined;

  if (!existing) {
    return {
      locked: false,
      failedCount: 0,
      remainingAttempts: MAX_LOGIN_ATTEMPTS,
      remainingSeconds: 0,
    };
  }

  if (existing.locked_until > 0 && now >= existing.locked_until) {
    db.prepare("DELETE FROM login_attempts WHERE guard_key = ?").run(key);
    return {
      locked: false,
      failedCount: 0,
      remainingAttempts: MAX_LOGIN_ATTEMPTS,
      remainingSeconds: 0,
    };
  }

  const isLocked = existing.locked_until > now;
  const remainingSeconds = isLocked
    ? Math.ceil((existing.locked_until - now) / 1000)
    : 0;

  return {
    locked: isLocked,
    failedCount: existing.failed_count,
    remainingAttempts: isLocked
      ? 0
      : Math.max(0, MAX_LOGIN_ATTEMPTS - existing.failed_count),
    remainingSeconds,
  };
}

export async function registerUser(params: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: PublicUserRecord }> {
  const cleanName = params.fullName.trim();
  const cleanEmail = params.email.trim().toLowerCase();
  const password = params.password;

  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new AuthServiceError(
      400,
      "INVALID_NAME",
      "Full name must be between 2 and 80 characters."
    );
  }
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
    cleanEmail.length > 160
  ) {
    throw new AuthServiceError(
      400,
      "INVALID_EMAIL",
      "Please provide a valid email address."
    );
  }
  if (
    password.length < 8 ||
    password.length > 128 ||
    !/[A-Za-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    throw new AuthServiceError(
      400,
      "WEAK_PASSWORD",
      "Password must be 8-128 characters and include both letters and numbers."
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const nowIso = new Date().toISOString();
  const userId = crypto.randomUUID();

  const insertTx = db.transaction(() => {
    const existing = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(cleanEmail) as { id: string } | undefined;
    if (existing) {
      throw new AuthServiceError(
        409,
        "EMAIL_EXISTS",
        "An operator account with this email already exists. Please sign in."
      );
    }

    const countRow = db.prepare("SELECT COUNT(*) AS cnt FROM users").get() as {
      cnt: number;
    };
    const assignedRole: UserRole = countRow.cnt === 0 ? "Admin" : "Analyst";

    db.prepare(
      `INSERT INTO users (id, display_name, email, password_hash, role, account_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'Active', ?, ?)`
    ).run(
      userId,
      cleanName,
      cleanEmail,
      passwordHash,
      assignedRole,
      nowIso,
      nowIso
    );

    if (assignedRole === "Admin") {
      db.prepare(
        `INSERT INTO audit_logs (id, actor_uid, actor_name, action, target_uid, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        `aud_${Date.now()}_${userId.slice(0, 6)}`,
        userId,
        cleanName,
        "Initial Administrator account provisioned via standalone registration",
        userId,
        nowIso
      );
    }

    return assignedRole;
  });

  const assignedRole = insertTx();
  const token = createSessionForUser(userId);

  return {
    token,
    user: {
      uid: userId,
      displayName: cleanName,
      email: cleanEmail,
      role: assignedRole,
      accountStatus: "Active",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export async function authenticateUser(params: {
  email: string;
  password: string;
  clientIp: string;
}): Promise<{ token: string; user: PublicUserRecord }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const password = params.password;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !password) {
    throw new AuthServiceError(
      400,
      "INVALID_INPUT",
      "Valid email and password are required."
    );
  }

  const guardStatus = getLoginGuardStatus(cleanEmail, params.clientIp);
  if (guardStatus.locked) {
    throw new AuthServiceError(
      429,
      "ACCOUNT_TEMPORARILY_LOCKED",
      `Too many failed login attempts. Try again in ${guardStatus.remainingSeconds}s.`,
      guardStatus
    );
  }

  const row = db
    .prepare(
      `SELECT id, display_name, email, password_hash, role, account_status, created_at, updated_at
       FROM users WHERE email = ?`
    )
    .get(cleanEmail) as
    | {
        id: string;
        display_name: string;
        email: string;
        password_hash: string;
        role: string;
        account_status: string;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  const passwordValid = await bcrypt.compare(
    password,
    row ? row.password_hash : DUMMY_BCRYPT_HASH
  );

  const key = getGuardKey(cleanEmail, params.clientIp);
  const now = Date.now();

  if (!row || !passwordValid) {
    const nextFailedCount = guardStatus.failedCount + 1;
    const lockedUntil =
      nextFailedCount >= MAX_LOGIN_ATTEMPTS ? now + LOCKOUT_DURATION_MS : 0;

    db.prepare(
      `INSERT INTO login_attempts (guard_key, failed_count, last_failed_at, locked_until)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(guard_key) DO UPDATE SET
         failed_count = excluded.failed_count,
         last_failed_at = excluded.last_failed_at,
         locked_until = excluded.locked_until`
    ).run(key, nextFailedCount, now, lockedUntil);

    if (lockedUntil > now) {
      const remSec = Math.ceil((lockedUntil - now) / 1000);
      throw new AuthServiceError(
        429,
        "ACCOUNT_TEMPORARILY_LOCKED",
        `Too many failed login attempts. Account temporarily locked for ${remSec}s.`,
        {
          locked: true,
          failedCount: nextFailedCount,
          remainingAttempts: 0,
          remainingSeconds: remSec,
        }
      );
    }

    const remainingAttempts = Math.max(0, MAX_LOGIN_ATTEMPTS - nextFailedCount);
    throw new AuthServiceError(
      401,
      "INVALID_CREDENTIALS",
      `Invalid email address or password. (${remainingAttempts} attempts remaining before temporary lockout)`,
      {
        locked: false,
        failedCount: nextFailedCount,
        remainingAttempts,
        remainingSeconds: 0,
      }
    );
  }

  if (row.account_status === "Suspended") {
    throw new AuthServiceError(
      403,
      "ACCOUNT_SUSPENDED",
      "This operator account has been suspended by an Administrator. Contact your operations administrator."
    );
  }

  db.prepare("DELETE FROM login_attempts WHERE guard_key = ?").run(key);
  const token = createSessionForUser(row.id);

  return {
    token,
    user: toPublicUser(row),
  };
}

export function verifySessionToken(rawToken: string): PublicUserRecord | null {
  if (!rawToken || rawToken.length < 32) return null;
  const tokenHash = hashToken(rawToken);
  const now = Date.now();

  const row = db
    .prepare(
      `SELECT u.id, u.display_name, u.email, u.role, u.account_status, u.created_at, u.updated_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        id: string;
        display_name: string;
        email: string;
        role: string;
        account_status: string;
        created_at: string;
        updated_at: string;
        expires_at: number;
      }
    | undefined;

  if (!row) return null;

  if (row.expires_at <= now || row.account_status !== "Active") {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }

  return toPublicUser(row);
}

export function revokeSessionToken(rawToken: string): void {
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
}

export function listUsersAndAuditLogs(): {
  users: PublicUserRecord[];
  auditLogs: AuditLogRow[];
} {
  const userRows = db
    .prepare(
      `SELECT id, display_name, email, role, account_status, created_at, updated_at
       FROM users
       ORDER BY created_at DESC`
    )
    .all() as Array<{
    id: string;
    display_name: string;
    email: string;
    role: string;
    account_status: string;
    created_at: string;
    updated_at: string;
  }>;

  const auditRows = db
    .prepare(
      `SELECT id, actor_uid, actor_name, action, target_uid, created_at
       FROM audit_logs
       ORDER BY created_at DESC
       LIMIT 30`
    )
    .all() as Array<{
    id: string;
    actor_uid: string;
    actor_name: string;
    action: string;
    target_uid: string;
    created_at: string;
  }>;

  return {
    users: userRows.map(toPublicUser),
    auditLogs: auditRows.map((a) => ({
      id: a.id,
      actorUid: a.actor_uid,
      actorName: a.actor_name,
      action: a.action,
      targetUid: a.target_uid,
      createdAt: a.created_at,
    })),
  };
}

const ALLOWED_ROLES: UserRole[] = [
  "Admin",
  "Disaster Response Authority",
  "Analyst",
];
const ALLOWED_STATUSES: AccountStatus[] = ["Active", "Suspended"];

export function adminUpdateUser(params: {
  actor: PublicUserRecord;
  targetUid: string;
  role: UserRole;
  accountStatus: AccountStatus;
}): PublicUserRecord {
  if (params.actor.uid === params.targetUid) {
    throw new AuthServiceError(
      400,
      "SELF_MODIFICATION_BLOCKED",
      "Administrators cannot modify their own role or suspend their own account."
    );
  }
  if (!ALLOWED_ROLES.includes(params.role)) {
    throw new AuthServiceError(400, "INVALID_ROLE", "Invalid role specified.");
  }
  if (!ALLOWED_STATUSES.includes(params.accountStatus)) {
    throw new AuthServiceError(
      400,
      "INVALID_STATUS",
      "Invalid account status specified."
    );
  }

  const nowIso = new Date().toISOString();

  const updateTx = db.transaction(() => {
    const target = db
      .prepare(
        `SELECT id, display_name, email, role, account_status, created_at, updated_at
         FROM users WHERE id = ?`
      )
      .get(params.targetUid) as
      | {
          id: string;
          display_name: string;
          email: string;
          role: string;
          account_status: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (!target) {
      throw new AuthServiceError(404, "USER_NOT_FOUND", "Operator not found.");
    }

    db.prepare(
      `UPDATE users SET role = ?, account_status = ?, updated_at = ? WHERE id = ?`
    ).run(params.role, params.accountStatus, nowIso, params.targetUid);

    if (params.accountStatus === "Suspended") {
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(params.targetUid);
    }

    db.prepare(
      `INSERT INTO audit_logs (id, actor_uid, actor_name, action, target_uid, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      `aud_${Date.now()}_${params.targetUid.slice(0, 6)}`,
      params.actor.uid,
      params.actor.displayName,
      `Updated ${target.display_name}: role=${params.role}, status=${params.accountStatus}`,
      params.targetUid,
      nowIso
    );

    return toPublicUser({
      ...target,
      role: params.role,
      account_status: params.accountStatus,
      updated_at: nowIso,
    });
  });

  return updateTx();
}

export async function adminResetUserPassword(params: {
  actor: PublicUserRecord;
  targetUid: string;
  newPassword: string;
}): Promise<void> {
  const newPassword = params.newPassword;
  if (
    newPassword.length < 8 ||
    newPassword.length > 128 ||
    !/[A-Za-z]/.test(newPassword) ||
    !/[0-9]/.test(newPassword)
  ) {
    throw new AuthServiceError(
      400,
      "WEAK_PASSWORD",
      "New password must be 8-128 characters and include both letters and numbers."
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  const nowIso = new Date().toISOString();

  const tx = db.transaction(() => {
    const target = db
      .prepare("SELECT id, display_name, email FROM users WHERE id = ?")
      .get(params.targetUid) as
      | { id: string; display_name: string; email: string }
      | undefined;

    if (!target) {
      throw new AuthServiceError(404, "USER_NOT_FOUND", "Operator not found.");
    }

    db.prepare(
      "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?"
    ).run(passwordHash, nowIso, params.targetUid);

    // Revoke existing sessions and clear any stale login lockouts for the user
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(params.targetUid);
    db.prepare("DELETE FROM login_attempts WHERE guard_key LIKE ?").run(
      `${target.email}::%`
    );

    db.prepare(
      `INSERT INTO audit_logs (id, actor_uid, actor_name, action, target_uid, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      `aud_${Date.now()}_${params.targetUid.slice(0, 6)}`,
      params.actor.uid,
      params.actor.displayName,
      `Administrator reset password for ${target.display_name}`,
      params.targetUid,
      nowIso
    );
  });

  tx();
}

export class AuthServiceError extends Error {
  status: number;
  code: string;
  guard?: LoginGuardStatus;

  constructor(
    status: number,
    code: string,
    message: string,
    guard?: LoginGuardStatus
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.guard = guard;
  }
}
