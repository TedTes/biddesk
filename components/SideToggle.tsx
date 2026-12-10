"use client";

import { useEffect, useState } from "react";
import { setCollapsed } from "./SideResizer";

/** Collapses the sidebar to an icon rail and remembers it. Stays in step with dragging the edge. */
export default function SideToggle({ collapsed: initial }: { collapsed: boolean }) {
  const [collapsed, setState] = useState(initial);
  useEffect(() => {
    const on = (e: Event) => setState((e as CustomEvent<boolean>).detail);
    window.addEventListener("sidebar", on);
    return () => window.removeEventListener("sidebar", on);
  }, []);
  return (
    <button type="button" className="iconbtn sidetoggle" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} title={collapsed ? "Expand" : "Collapse"}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M9 4v16" />
        <path className="chev" d="M15 10l-2 2 2 2" />
      </svg>
    </button>
  );
}
