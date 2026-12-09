"use client";

import { useState } from "react";

export default function CopyShareLink({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const url = typeof window === "undefined" ? `/p/${token}` : `${window.location.origin}/p/${token}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/p/${token}`);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  }

  return (
    <>
      <button type="button" className="btn ghost" onClick={copy}>
        {state === "copied" ? "Link copied" : "Copy share link"}
      </button>
      {state === "failed" && <input type="text" readOnly value={url} onFocus={(e) => e.currentTarget.select()} style={{ maxWidth: 340 }} aria-label="Share link" />}
      <span className="small mut" aria-live="polite">{state === "copied" ? "Anyone with the link can view this pack." : ""}</span>
    </>
  );
}
