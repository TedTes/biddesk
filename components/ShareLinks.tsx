"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { RefStats } from "@/lib/shareViews";

const WHEN = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/**
 * Owner-only: one named share link per person the pack is sent to, and who opened which.
 * A view counts once the page has been on screen for 2 seconds in a real browser; signed-in
 * BidDesk users, bots and repeat opens within the hour are not counted.
 */
export default function ShareLinks({ packId, token, stats }: { packId: string; token: string; stats: RefStats[] }) {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [, startRefresh] = useTransition();

  const url = (ref: string | null) => `${window.location.origin}/p/${token}${ref ? `?r=${ref}` : ""}`;

  async function copy(ref: string | null) {
    try {
      // The clipboard can wait forever (tab not focused, permission prompt): give it a second.
      await Promise.race([
        navigator.clipboard.writeText(url(ref)),
        new Promise((_, no) => setTimeout(() => no(new Error("clipboard timeout")), 1000)),
      ]);
      setCopied(ref ?? "");
      setTimeout(() => setCopied(null), 2000);
      return true;
    } catch {
      return false;
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/share-refs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ packId, label }),
      });
      const j = (await res.json().catch(() => ({}))) as { ref?: string; label?: string; error?: string };
      if (!res.ok || !j.ref) throw new Error(j.error || `Could not create the link (${res.status})`);
      const ok = await copy(j.ref);
      setMsg({ text: ok ? `Link for ${j.label} copied.` : `Link for ${j.label}: ${url(j.ref)}` });
      setLabel("");
      startRefresh(() => router.refresh());
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : String(err), err: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="sharelinks" aria-labelledby="sharelinks-h">
      <h2 id="sharelinks-h">Who opened your link</h2>
      <p className="small mut">Make one link per person you send this pack to. You will see when they open it.</p>
      <form className="sl-form" onSubmit={create}>
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Who is it for? e.g. Acme Cleaning – Jane"
          aria-label="Who the link is for"
          maxLength={80}
        />
        <button type="submit" className="btn" disabled={busy || !label.trim()}>
          {busy ? "Creating…" : "Create link"}
        </button>
      </form>
      <p className={`small${msg?.err ? " err-t" : " mut"}`} role="status" aria-live="polite">{msg?.text ?? ""}</p>
      {stats.length > 0 && (
        <ul className="sl-list">
          {stats.map((s) => (
            <li key={s.ref ?? "plain"}>
              <span className="sl-main">
                <b>{s.label}</b>
                <span className="small mut">
                  {s.views === 0
                    ? "Not opened yet"
                    : `${s.views} ${s.views === 1 ? "view" : "views"}${s.people > 1 ? ` · ${s.people} people` : ""} · last ${WHEN.format(new Date(s.last!))}${s.lastPlace ? ` · ${s.lastPlace}` : ""}`}
                </span>
              </span>
              {s.views > 0 ? <span className="pill go">Opened</span> : <span />}
              <button type="button" className="btn ghost sl-copy" onClick={() => copy(s.ref)} aria-label={`Copy link for ${s.label}`}>
                {copied === (s.ref ?? "") ? "Copied" : "Copy link"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
