"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const STAGES = ["Downloading the tender documents", "Reading every page", "Finding requirements and deadlines", "Checking each quote against the source"];

export default function AnalyzeForm({ live }: { live: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!busy) return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 20000);
    return () => clearInterval(t);
  }, [busy]);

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

  return (
    <form onSubmit={submit} className="newform">
      <div className="pastebar">
        <label htmlFor="url" className="sr">CanadaBuys tender link</label>
        <input
          id="url"
          type="url"
          placeholder="Paste a CanadaBuys tender link"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={busy}
          autoComplete="off"
        />
        <button className="btn" type="submit" disabled={busy || !live}>
          {busy ? "Building…" : "Build"}
        </button>
      </div>

      <div className="formfoot">
        <label className="uplink">
          <input type="file" accept="application/pdf" multiple disabled={busy} onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          {files.length > 0 ? `${files.length} PDF${files.length === 1 ? "" : "s"}: ${files.map((f) => f.name).join(", ")}` : "or upload the tender PDFs"}
        </label>
        <a className="mut" href="https://canadabuys.canada.ca/en/tender-opportunities" target="_blank" rel="noopener noreferrer">
          Find open tenders on CanadaBuys →
        </a>
      </div>

      {busy && (
        <div className="progress" role="status">
          <ol>
            {STAGES.map((s, i) => (
              <li key={s} className={i < stage ? "done" : i === stage ? "now" : ""}>{s}</li>
            ))}
          </ol>
          <span className="mut small">Takes 1 to 3 minutes.</span>
        </div>
      )}
      {!live && <p className="mut small">Add ANTHROPIC_API_KEY to .env.local to analyze tenders.</p>}
      {error && <div className="err">{error}</div>}
    </form>
  );
}
