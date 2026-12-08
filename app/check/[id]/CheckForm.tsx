"use client";

import { useState } from "react";
import type { CheckResult } from "@/lib/checker";

interface Slot {
  name: string;
  is_financial: boolean;
}

function guessSlot(fileName: string, slots: Slot[]): number {
  const n = fileName.toLowerCase();
  const fin = slots.findIndex((s) => s.is_financial);
  if (fin >= 0 && /(financ|price|pricing|cost|annex.?b)/.test(n)) return fin;
  const byWord = slots.findIndex((s) => s.name.toLowerCase().split(/\s+/).some((w) => w.length > 3 && n.includes(w)));
  return byWord;
}

export default function CheckForm({ packId, slots, maxMb }: { packId: string; slots: Slot[]; maxMb: number | null }) {
  const [files, setFiles] = useState<File[]>([]);
  const [assign, setAssign] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<CheckResult[] | null>(null);

  function pick(list: FileList | null) {
    const arr = Array.from(list ?? []);
    setFiles(arr);
    setAssign(arr.map((f) => guessSlot(f.name, slots)));
    setResults(null);
  }

  async function run() {
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("packId", packId);
      files.forEach((f, i) => {
        fd.append("files", f);
        fd.append("slots", String(assign[i] ?? -1));
      });
      const res = await fetch("/api/check", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({ error: `Server error ${res.status}` }));
      if (!res.ok) throw new Error(data.error);
      setResults(data.results);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ display: "grid", gap: 14 }}>
      <div className="drop">
        <label htmlFor="bidfiles" style={{ fontWeight: 700, display: "block", marginBottom: 8 }}>Add the files you plan to submit</label>
        <input id="bidfiles" type="file" multiple onChange={(e) => pick(e.target.files)} />
        {maxMb && <p className="small mut" style={{ margin: "8px 0 0" }}>Limit for this tender: {maxMb} MB per email.</p>}
      </div>
      {files.length > 0 && (
        <div className="tbl">
          <table>
            <thead><tr><th>File</th><th>Size</th><th>Which part of the bid is it?</th></tr></thead>
            <tbody>
              {files.map((f, i) => (
                <tr key={f.name + i}>
                  <td>{f.name}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{(f.size / 1024 / 1024).toFixed(1)} MB</td>
                  <td>
                    <select
                      aria-label={`Part of the bid for ${f.name}`}
                      value={assign[i] ?? -1}
                      onChange={(e) => setAssign((a) => a.map((x, j) => (j === i ? Number(e.target.value) : x)))}
                    >
                      <option value={-1}>Not sure / other</option>
                      {slots.map((s, j) => <option key={j} value={j}>{s.name}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="row">
        <button className="btn" onClick={run} disabled={busy || files.length === 0}>{busy ? "Checking…" : "Run the final check"}</button>
        <span className="small mut">Files are read on your server only and are not stored.</span>
      </div>
      {error && <div className="err">{error}</div>}
      {results && (
        <div className="res" aria-live="polite">
          {results.map((r, i) => (
            <div key={i}>
              <span className={`lv lv-${r.level}`}>{r.level}</span>
              <span><b>{r.title}</b><br /><span className="mut small">{r.detail}</span></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
