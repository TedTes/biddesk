"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { provinceCode, PROVINCES, type Prefs } from "@/lib/tenders";

/** Pause after the last confirmed save before the list below is rebuilt. Saving itself is immediate. */
const REFRESH_DELAY = 600;

/**
 * The Find bids profile as one chip input: trade keywords and provinces (styled apart).
 * Type and press Enter (or comma) to add, ✕ or Backspace to remove. A province is recognised
 * by its code or name ("SK", "Saskatchewan").
 *
 * Saving: the add/remove handler itself sends the save (a keepalive request, so it finishes even
 * if the page reloads right away). Every save carries a rising version, and the server ignores
 * an older one, so saves can't overwrite each other out of order. "Saved" shows only once the
 * newest save is confirmed; anything unconfirmed when the page unloads goes out by sendBeacon.
 * Each save is also noted in sessionStorage as it is sent: a page reloaded so fast that its
 * server render read the profile before the save landed picks the newer one up from there.
 */
const PENDING = "biddesk.prefs.pending";

/** Offered while the profile has no trade yet: one click adds it and filters the list. */
const SUGGESTIONS = ["first aid", "cleaning", "snow removal", "security guards", "IT support", "construction", "translation"];

export default function ProfileChips({ prefs, version: savedVersion }: { prefs: Prefs; version: number }) {
  const router = useRouter();
  const [keywords, setKeywords] = useState(prefs.keywords);
  const [provinces, setProvinces] = useState(prefs.provinces);
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [refreshing, startRefresh] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef<Prefs & { version: number }>({ ...prefs, version: savedVersion });
  const confirmed = useRef(savedVersion);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function save(next: Prefs) {
    const version = Math.max(Date.now() * 1000, latest.current.version + 1);
    const body = { ...next, version };
    latest.current = body;
    try {
      sessionStorage.setItem(PENDING, JSON.stringify(body));
    } catch {}
    setState("saving");
    fetch("/api/prefs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        confirmed.current = Math.max(confirmed.current, version);
        if (version !== latest.current.version) return; // a newer save is on its way
        setState("saved");
        if (refreshTimer.current) clearTimeout(refreshTimer.current);
        refreshTimer.current = setTimeout(() => startRefresh(() => router.refresh()), REFRESH_DELAY);
      })
      .catch(() => {
        if (version === latest.current.version) setState("error");
      });
  }

  function update(k: string[], p: string[]) {
    setKeywords(k);
    setProvinces(p);
    save({ keywords: k, provinces: p });
  }

  // A change saved by the previous page that this page's server render didn't see yet.
  useEffect(() => {
    let pending: (Prefs & { version: number }) | null = null;
    try {
      pending = JSON.parse(sessionStorage.getItem(PENDING) ?? "null");
      if (pending && pending.version <= savedVersion) sessionStorage.removeItem(PENDING);
    } catch {}
    if (pending && pending.version > savedVersion && Array.isArray(pending.keywords) && Array.isArray(pending.provinces)) {
      setKeywords(pending.keywords);
      setProvinces(pending.provinces);
      latest.current = pending;
      fetch("/api/prefs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(pending), keepalive: true })
        .then((res) => {
          if (!res.ok) throw new Error(String(res.status));
          confirmed.current = Math.max(confirmed.current, pending!.version);
          setState("saved");
          startRefresh(() => router.refresh());
        })
        .catch(() => setState("error"));
    }
    // Runs once, on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Unload with the newest save not yet confirmed: send it once more as a beacon.
  useEffect(() => {
    const flush = () => {
      if (latest.current.version > confirmed.current) {
        navigator.sendBeacon("/api/prefs", new Blob([JSON.stringify(latest.current)], { type: "application/json" }));
      }
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    };
  }, []);

  function add(raw: string) {
    const v = raw.trim().replace(/,$/, "").trim();
    setText("");
    if (!v) return;
    const code = provinceCode(v);
    if (code) {
      if (!provinces.includes(code)) update(keywords, [...provinces, code]);
    } else if (!keywords.some((k) => k.toLowerCase() === v.toLowerCase())) {
      update([...keywords, v.slice(0, 60)], provinces);
    }
  }

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(text);
    } else if (e.key === "Backspace" && text === "") {
      if (provinces.length) update(keywords, provinces.slice(0, -1));
      else if (keywords.length) update(keywords.slice(0, -1), provinces);
    }
  }

  const fresh = SUGGESTIONS.filter((x) => !keywords.includes(x));

  const name = (c: string) => PROVINCES.find(([k]) => k === c)?.[1] ?? c;

  return (
    <div className="profile">
      <div className="chips" onClick={() => input.current?.focus()}>
        {keywords.map((k) => (
          <span className="chip" key={`k-${k}`}>
            {k}
            <button type="button" aria-label={`Remove ${k}`} onClick={() => update(keywords.filter((x) => x !== k), provinces)}>✕</button>
          </span>
        ))}
        {provinces.map((p) => (
          <span className="chip prov" key={`p-${p}`} title={name(p)}>
            {p}
            <button type="button" aria-label={`Remove ${name(p)}`} onClick={() => update(keywords, provinces.filter((x) => x !== p))}>✕</button>
          </span>
        ))}
        <input
          ref={input}
          type="text"
          value={text}
          onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={onKey}
          onBlur={() => add(text)}
          list="province-list"
          placeholder={keywords.length ? "Add a trade or province…" : "Add your trade to see only your bids"}
          aria-label="Add a trade keyword or a province"
          autoComplete="off"
        />
        <datalist id="province-list">
          {PROVINCES.filter(([c]) => !provinces.includes(c)).map(([c, n]) => (
            <option key={c} value={n} />
          ))}
        </datalist>
      </div>
      <span className={`chips-state small${state === "error" ? " err-t" : " mut"}`} role="status" aria-live="polite">
        {state === "error" ? (
          <button type="button" className="linkbtn" onClick={() => save({ keywords, provinces })}>Not saved. Retry</button>
        ) : state === "saving" ? "Saving…" : refreshing ? "Updating…" : state === "saved" ? "Saved" : provinces.length ? "" : "All provinces"}
      </span>
      {keywords.length === 0 && (
        <p className="suggest small">
          <span className="mut">Popular:</span>
          {fresh.map((x) => (
            <button type="button" key={x} className="suggest-chip" onClick={() => update([...keywords, x], provinces)}>
              + {x}
            </button>
          ))}
        </p>
      )}
    </div>
  );
}
