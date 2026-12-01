// Login session manager.
// Rule: if the site is not used for 24 hours, every login on this device (customer, admin,
// technician) is logged out. While the site is being used, login tokens are renewed in the
// background so active people are never kicked out.
import { ADMIN_API_URL } from "@/api/admin-api";

export const SESSION_IDLE_MS = 24 * 60 * 60 * 1000;
const LAST_ACTIVITY_KEY = "session_last_activity_at";
const LAST_REFRESH_KEY = "session_last_refresh_at";
const ACTIVITY_WRITE_THROTTLE_MS = 60 * 1000; // write "last activity" at most once a minute
const REFRESH_EVERY_MS = 60 * 60 * 1000; // renew tokens at most once an hour while active
const CHECK_EVERY_MS = 5 * 60 * 1000; // re-check idleness every 5 minutes (tab left open)

type SessionKind = "customer" | "admin" | "technician";

const SESSION_KEYS: Record<SessionKind, string[]> = {
  customer: [
    "auth_token",
    "user_token",
    "user_authenticated",
    "user_profile",
    "user_email",
    "user_phone",
    "user_name",
    "user_id",
  ],
  admin: ["admin_token", "admin_authenticated", "admin_profile"],
  technician: ["technician_token", "technician_authenticated", "technician_profile"],
};

const TOKEN_KEY: Record<SessionKind, string> = {
  customer: "auth_token",
  admin: "admin_token",
  technician: "technician_token",
};

function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key) || localStorage.getItem(key);
  } catch {
    return null;
  }
}

function removeEverywhere(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {}
  try {
    localStorage.removeItem(key);
  } catch {}
}

/** Decodes a token's expiry (ms) without verifying it; null if unreadable. */
function tokenExpiry(token: string | null): number | null {
  if (!token) return null;
  try {
    const part = token.split(".")[1];
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof json.exp === "number" ? json.exp : null;
  } catch {
    return null;
  }
}

function hasSession(kind: SessionKind): boolean {
  return SESSION_KEYS[kind].some((k) => read(k) !== null);
}

function anySession(): boolean {
  return (Object.keys(SESSION_KEYS) as SessionKind[]).some(hasSession);
}

function notifyAuthChanged() {
  try {
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(new Event("auth-state-change"));
  } catch {}
}

/** Logs out one kind of session on this device. */
export function clearSession(kind: SessionKind) {
  SESSION_KEYS[kind].forEach(removeEverywhere);
  // "user_role" marks the admin in the header; drop it with the admin session, and drop a
  // customer's "user" role with the customer session.
  const role = read("user_role");
  if ((kind === "admin" && role === "admin") || (kind === "customer" && role !== "admin")) {
    removeEverywhere("user_role");
  }
}

/** Logs out everyone on this device. */
export function clearAllSessions() {
  (Object.keys(SESSION_KEYS) as SessionKind[]).forEach(clearSession);
  removeEverywhere("user_role");
  removeEverywhere(LAST_REFRESH_KEY);
}

let lastActivityWrite = 0;
export function markActivity(force = false) {
  const now = Date.now();
  if (!force && now - lastActivityWrite < ACTIVITY_WRITE_THROTTLE_MS) return;
  lastActivityWrite = now;
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
  } catch {}
}

function lastActivity(): number | null {
  try {
    const v = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

/**
 * Logs out if the device was idle for 24h, and drops any session whose token has expired.
 * Returns true if something was logged out.
 */
export function enforceIdleLogout(atStartup = false): boolean {
  if (!anySession()) return false;
  const last = lastActivity();
  if (last === null && !atStartup) {
    // Fresh login that did not announce itself: start counting from now
    markActivity(true);
    return false;
  }
  // At startup, no activity record = a login from before this feature existed: expire it once.
  if (last === null || Date.now() - last > SESSION_IDLE_MS) {
    clearAllSessions();
    notifyAuthChanged();
    return true;
  }
  let changed = false;
  (Object.keys(TOKEN_KEY) as SessionKind[]).forEach((kind) => {
    const token = read(TOKEN_KEY[kind]);
    const exp = tokenExpiry(token);
    // Expired token, or a "logged in" flag with no token at all: that session is over
    if ((token && exp !== null && exp <= Date.now()) || (!token && hasSession(kind))) {
      clearSession(kind);
      changed = true;
    }
  });
  if (changed) notifyAuthChanged();
  return changed;
}

/** Writes a renewed token back to wherever the old one was stored. */
function storeToken(key: string, token: string) {
  try {
    if (sessionStorage.getItem(key) !== null) sessionStorage.setItem(key, token);
  } catch {}
  try {
    if (localStorage.getItem(key) !== null) localStorage.setItem(key, token);
  } catch {}
}

let refreshing = false;
/** Renews every stored login token (at most once an hour, only while the site is in use). */
export async function refreshTokensIfDue(force = false) {
  if (refreshing || typeof window === "undefined") return;
  let lastRefresh = 0;
  try {
    lastRefresh = Number(localStorage.getItem(LAST_REFRESH_KEY)) || 0;
  } catch {}
  if (!force && Date.now() - lastRefresh < REFRESH_EVERY_MS) return;
  refreshing = true;
  try {
    let changed = false;
    for (const kind of Object.keys(TOKEN_KEY) as SessionKind[]) {
      const key = TOKEN_KEY[kind];
      const token = read(key);
      if (!token) continue;
      try {
        const res = await fetch(`${ADMIN_API_URL}/api/auth/refresh`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          clearSession(kind); // expired or account removed: log this session out
          changed = true;
          continue;
        }
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.token) storeToken(key, data.token);
        }
        // other errors (offline, 503): keep the current token and try again later
      } catch {}
    }
    try {
      localStorage.setItem(LAST_REFRESH_KEY, String(Date.now()));
    } catch {}
    if (changed) notifyAuthChanged();
  } finally {
    refreshing = false;
  }
}

let started = false;
/** Call once when the app starts. */
export function startSessionWatcher() {
  if (started || typeof window === "undefined") return;
  started = true;

  // 1. On load: log out if idle for 24h, otherwise count this visit as activity
  enforceIdleLogout(true);
  if (anySession()) {
    markActivity(true);
    refreshTokensIfDue();
  }

  // 2. Any interaction counts as activity (and keeps tokens fresh)
  const onActivity = () => {
    markActivity();
    if (anySession()) refreshTokensIfDue();
  };
  ["click", "keydown", "touchstart", "scroll"].forEach((evt) =>
    window.addEventListener(evt, onActivity, { passive: true }),
  );

  // 3. Coming back to the tab after a long time: check before anything else happens
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (!enforceIdleLogout()) onActivity();
    }
  });

  // 4. Tab left open and unused: check periodically
  window.setInterval(() => {
    enforceIdleLogout();
  }, CHECK_EVERY_MS);

  // 5. A new login anywhere in the app counts as fresh activity
  window.addEventListener("auth-state-change", () => {
    if (anySession()) markActivity(true);
  });

  // 6. Server said the customer's login is no longer valid
  window.addEventListener("customer-session-expired", () => {
    if (hasSession("customer")) {
      clearSession("customer");
      notifyAuthChanged();
    }
  });
}
