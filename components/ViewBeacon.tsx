"use client";

import { useEffect } from "react";

const VISITOR_KEY = "biddesk.visitor";
/** On screen this long (visible tab) before a view counts: scanners close the page sooner. */
const SEEN_MS = 2000;

function visitorId(): string {
  try {
    const v = localStorage.getItem(VISITOR_KEY);
    if (v && /^[a-z0-9]{8,32}$/.test(v)) return v;
    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join("");
    localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return Array.from({ length: 16 }, () => Math.floor(Math.random() * 36).toString(36)).join("");
  }
}

/**
 * Reports one view of a shared pack once the page has been visible for 2 seconds. Rendered only
 * for signed-out visitors. Automated browsers (navigator.webdriver) never report.
 */
export default function ViewBeacon({ token }: { token: string }) {
  useEffect(() => {
    if (navigator.webdriver) return;
    const ref = new URLSearchParams(location.search).get("r");
    let shown = 0;
    let since = document.visibilityState === "visible" ? performance.now() : null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let sent = false;

    const send = () => {
      if (sent) return;
      sent = true;
      fetch("/api/views", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, ref, visitor: visitorId() }),
        keepalive: true,
      }).catch(() => {});
    };
    const arm = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(send, Math.max(0, SEEN_MS - shown));
    };
    const onVis = () => {
      if (document.visibilityState === "visible") {
        since = performance.now();
        arm();
      } else {
        if (since !== null) shown += performance.now() - since;
        since = null;
        if (timer) clearTimeout(timer);
      }
    };
    if (since !== null) arm();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      if (timer) clearTimeout(timer);
    };
  }, [token]);
  return null;
}
