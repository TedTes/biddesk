"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const STAGES = ["Downloading the tender documents", "Reading every page", "Finding requirements and deadlines", "Checking each quote against the source"];

/**
 * The "+ New bid pack" panel. Opens when the URL hash is #new (the header button links there),
 * and starts open when there are no packs yet.
 */
export default function AnalyzeForm({ live, startOpen }: { live: boolean; startOpen: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [url, setUrl] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = () => {
      if (window.location.hash === "#new") {
        setOpen(true);
        requestAnimationFrame(() => input.current?.focus());
      }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    if (!busy) return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 20000);
    return () => clearInterval(t);
  }, [busy]);

  function close() {
    setOpen(false);
    setError("");
    // Clear #new so the header button opens the panel again.
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!url && files.length === 0) {
      setError("Paste a CanadaBuys link or add the tender PDFs.");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      if (url) fd.append("url", url);
      files.forEach((f) => fd.append("files", f));
      const res = await fetch("/api/analyze", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({ error: `Server error ${res.status}` }));
      if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
      router.push(`/pack/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <form onSubmit={submit} className="newpanel" aria-label="New bid pack">
      <div className="np-head">
        <h2>New bid pack</h2>
        {!busy && (
          <button type="button" className="iconbtn" onClick={close} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        )}
      </div>
      <div className="np-row">
        <label htmlFor="url" className="sr">CanadaBuys tender link</label>
        <input
          ref={input}
          id="url"
          type="url"
          placeholder="Paste a CanadaBuys tender link"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={busy}
          autoComplete="off"
        />
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf"
          multiple
          hidden
          disabled={busy}
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        />
        <button type="button" className="btn ghost" onClick={() => fileInput.current?.click()} disabled={busy}>
          {files.length > 0 ? `${files.length} PDF${files.length === 1 ? "" : "s"}` : "Upload PDFs"}
        </button>
        <button className="btn" type="submit" disabled={busy || !live}>
          {busy ? "Building…" : "Build pack"}
        </button>
      </div>
      {files.length > 0 && <p className="small mut np-files">{files.map((f) => f.name).join(", ")}</p>}
      <p className="small mut np-note">Takes about 2 minutes. Every requirement links back to the page it came from.</p>

      {busy && (
        <div className="progress" role="status">
          <ol>
            {STAGES.map((s, i) => (
              <li key={s} className={i < stage ? "done" : i === stage ? "now" : ""}>{s}</li>
            ))}
          </ol>
        </div>
      )}
      {!live && <p className="mut small">Add ANTHROPIC_API_KEY to .env.local to analyze tenders.</p>}
      {error && <div className="err">{error}</div>}
    </form>
  );
}
