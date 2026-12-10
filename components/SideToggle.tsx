"use client";

import { useState } from "react";

/** Collapses the sidebar to an icon rail and remembers it for a year. */
export default function SideToggle({ collapsed: initial }: { collapsed: boolean }) {
  const [collapsed, setCollapsed] = useState(initial);
  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.querySelector(".shell")?.classList.toggle("collapsed", next);
    document.cookie = `sidebar=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <button type="button" className="iconbtn sidetoggle" onClick={toggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} title={collapsed ? "Expand" : "Collapse"}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M9 4v16" />
        <path className="chev" d="M15 10l-2 2 2 2" />
      </svg>
    </button>
  );
}
