import { ADMIN_WS_URL, ADMIN_API_URL } from "@/api/admin-api";

export type LiveEventPayload = {
  type: string;
  data?: any;
  timestamp?: number;
};

type LiveListener = (event: LiveEventPayload) => void;
const listeners = new Set<LiveListener>();

let socket: WebSocket | null = null;
let sseSource: EventSource | null = null;
let reconnectTimer: any = null;
let isStarted = false;

export function subscribeToLiveUpdates(listener: LiveListener): () => void {
  listeners.add(listener);
  startLiveSync();
  return () => {
    listeners.delete(listener);
  };
}

export function notifyLiveListeners(payload: LiveEventPayload) {
  listeners.forEach((fn) => {
    try {
      fn(payload);
    } catch (e) {
      console.warn("Live listener error:", e);
    }
  });

  if (typeof window !== "undefined") {
    if (payload.type === "CATALOG_UPDATED") {
      window.dispatchEvent(new CustomEvent("catalog-updated", { detail: payload }));
    } else if (payload.type === "BOOKINGS_UPDATED") {
      window.dispatchEvent(new CustomEvent("bookings-updated", { detail: payload }));
    }
  }
}

export function startLiveSync() {
  if (typeof window === "undefined" || isStarted) return;
  isStarted = true;

  let wsFailures = 0;
  let hasConnectedBefore = false;

  // After a reconnect we may have missed events: ask every screen to re-fetch once.
  const resyncAfterReconnect = () => {
    if (hasConnectedBefore) {
      notifyLiveListeners({ type: "CATALOG_UPDATED", data: { action: "resync" } });
      notifyLiveListeners({ type: "BOOKINGS_UPDATED", data: { action: "resync" } });
    }
    hasConnectedBefore = true;
  };

  const handleMessage = (raw: string) => {
    try {
      const payload = JSON.parse(raw);
      if (payload?.type === "CONNECTED") {
        resyncAfterReconnect();
        return;
      }
      notifyLiveListeners(payload);
    } catch (err) {
      console.warn("Live message parse error:", err);
    }
  };

  function connectWs() {
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    try {
      socket = new WebSocket(ADMIN_WS_URL);
      let opened = false;

      socket.onopen = () => {
        opened = true;
        wsFailures = 0;
        try {
          socket?.send(JSON.stringify({ type: "PING", client: "live-web-client" }));
        } catch {}
      };

      socket.onmessage = (event) => handleMessage(String(event.data));

      socket.onclose = () => {
        socket = null;
        clearTimeout(reconnectTimer);
        if (!opened) {
          wsFailures++;
          // Hostinger's CDN blocks WebSockets: switch to SSE right away (no waiting) and
          // remember it for this visit so the next page goes straight to SSE.
          try {
            sessionStorage.setItem(WS_BLOCKED_KEY, "1");
          } catch {}
          connectSse();
          return;
        }
        // Back-off: 3s, 6s, 9s ... capped at 30s
        reconnectTimer = setTimeout(connectWs, Math.min(30000, 3000 * Math.max(1, wsFailures)));
      };

      socket.onerror = () => {
        socket?.close();
      };
    } catch {
      connectSse();
    }
  }

  function connectSse() {
    if (sseSource) return;
    try {
      sseSource = new EventSource(`${ADMIN_API_URL}/api/live-events`);
      sseSource.onmessage = (event) => handleMessage(String(event.data));
      sseSource.onerror = () => {
        // EventSource reconnects by itself; only rebuild it if the browser gave up
        if (sseSource && sseSource.readyState === EventSource.CLOSED) {
          sseSource = null;
          setTimeout(() => {
            wsFailures = 0;
            connectWs();
          }, 10000);
        }
      };
    } catch {}
  }

  // Phones pause background tabs and can silently miss live messages. When the customer
  // comes back to the tab, re-fetch so admin edits made meanwhile always show up.
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      hiddenAt = Date.now();
    } else if (hiddenAt && Date.now() - hiddenAt > 10000) {
      hiddenAt = 0;
      notifyLiveListeners({ type: "CATALOG_UPDATED", data: { action: "resync" } });
      notifyLiveListeners({ type: "BOOKINGS_UPDATED", data: { action: "resync" } });
    }
  });

  let wsBlocked = false;
  try {
    wsBlocked = sessionStorage.getItem(WS_BLOCKED_KEY) === "1";
  } catch {}
  if (wsBlocked) connectSse();
  else connectWs();

  startVersionPolling();
}

// ---------------------------------------------------------------------------------------------
// Database change-stamp check. WebSocket/SSE messages only reach visitors connected to the same
// server copy, and hosting CDNs can block or buffer them. Every admin save also writes a change
// stamp to the database; open pages ask GET /api/live/version every 2 seconds (tiny request,
// only while the tab is visible) and re-fetch the changed data — so updates appear within ~2s
// for everyone, without a page refresh.
// ---------------------------------------------------------------------------------------------
const WS_BLOCKED_KEY = "live_ws_blocked";
const VERSION_POLL_MS = 2000;
let versionTimer: any = null;
let lastVersions: { catalog: string; bookings: string } | null = null;
let versionInFlight = false;

async function checkVersions() {
  if (versionInFlight || (typeof document !== "undefined" && document.visibilityState === "hidden")) return;
  versionInFlight = true;
  try {
    const res = await fetch(`${ADMIN_API_URL}/api/live/version?_t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const v = (await res.json()) as { catalog?: string; bookings?: string };
    const next = { catalog: String(v.catalog ?? "0"), bookings: String(v.bookings ?? "0") };
    const prev = lastVersions;
    lastVersions = next;
    if (!prev) return; // first check only records the current state
    if (prev.catalog !== next.catalog) {
      notifyLiveListeners({ type: "CATALOG_UPDATED", data: { action: "version" }, timestamp: Date.now() });
    }
    if (prev.bookings !== next.bookings) {
      notifyLiveListeners({ type: "BOOKINGS_UPDATED", data: { action: "version" }, timestamp: Date.now() });
    }
  } catch {
    // offline / server restarting: try again on the next tick
  } finally {
    versionInFlight = false;
  }
}

function startVersionPolling() {
  if (versionTimer) return;
  checkVersions();
  versionTimer = setInterval(checkVersions, VERSION_POLL_MS);
  // when the customer comes back to the tab, check at once
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkVersions();
  });
}
