"use client";

import { useState } from "react";

/** Share-link icon button: copies the public /p/ link. */
export default function CopyShareLink({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/p/${token}`);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  }

  const tip = state === "copied" ? "Link copied. Anyone with it can view this pack." : state === "failed" ? `Copy failed: ${typeof window === "undefined" ? "" : window.location.origin}/p/${token}` : "";

  return (
    <span className="sharewrap">
      <button type="button" className="iconbtn" onClick={copy} aria-label="Copy share link" data-tip="Copy share link">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      </button>
      <span className={`toast${tip ? " show" : ""}`} role="status" aria-live="polite">{tip}</span>
    </span>
  );
}
