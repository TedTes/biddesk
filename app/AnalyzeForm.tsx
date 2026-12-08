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
    <form onSubmit={submit} className="card" style={{ display: "grid", gap: 16 }}>
      <div>
        <label htmlFor="url" style={{ fontWeight: 700, display: "block", marginBottom: 6 }}>
          CanadaBuys tender link
        </label>
        <input id="url" type="url" placeholder="https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/…" value={url} onChange={(e) => setUrl(e.target.value)} disabled={busy} />
      </div>
      <div>
        <label htmlFor="files" style={{ fontWeight: 700, display: "block", marginBottom: 6 }}>
          Or upload the solicitation PDFs
        </label>
        <div className="drop">
          <input id="files" type="file" accept="application/pdf" multiple disabled={busy} onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          {files.length > 0 && <p className="small mut" style={{ margin: "8px 0 0" }}>{files.map((f) => f.name).join(", ")}</p>}
        </div>
      </div>
      <div className="row">
        <button className="btn" type="submit" disabled={busy || !live}>
          {busy ? "Analyzing…" : "Build the bid pack"}
        </button>
        {busy && <span className="mut">{STAGES[stage]}. This takes 1 to 3 minutes.</span>}
        {!live && <span className="mut small">Add ANTHROPIC_API_KEY to .env.local to analyze real tenders. The sample pack works without it.</span>}
      </div>
      {error && <div className="err">{error}</div>}
    </form>
  );
}
