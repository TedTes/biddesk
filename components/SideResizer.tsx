"use client";

import { useRef } from "react";

export const SIDE_MIN = 200;
export const SIDE_MAX = 380;
export const SIDE_DEFAULT = 248;
const COLLAPSE_BELOW = 140;

const save = (k: string, v: string) => (document.cookie = `${k}=${v}; path=/; max-age=31536000; samesite=lax`);

/** Tells the collapse button the sidebar changed, so its label stays right. */
export function setCollapsed(collapsed: boolean) {
  document.querySelector(".shell")?.classList.toggle("collapsed", collapsed);
  save("sidebar", collapsed ? "collapsed" : "open");
  window.dispatchEvent(new CustomEvent("sidebar", { detail: collapsed }));
}

/**
 * The sidebar's right edge: drag to resize, drag far left to collapse to the icon rail,
 * drag back out to expand. Arrow keys resize; double-click resets. Width is kept in a cookie.
 */
export default function SideResizer() {
  const width = useRef(SIDE_DEFAULT);

  function apply(w: number) {
    const shell = document.querySelector<HTMLElement>(".shell");
    if (!shell) return;
    if (w < COLLAPSE_BELOW) {
      if (!shell.classList.contains("collapsed")) setCollapsed(true);
      return;
    }
    if (shell.classList.contains("collapsed")) setCollapsed(false);
    width.current = Math.round(Math.min(SIDE_MAX, Math.max(SIDE_MIN, w)));
    shell.style.setProperty("--side-w", `${width.current}px`);
  }

  function down(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const shell = document.querySelector<HTMLElement>(".shell");
    width.current = shell?.querySelector(".side")?.getBoundingClientRect().width ?? SIDE_DEFAULT;
    el.setPointerCapture(e.pointerId);
    shell?.classList.add("resizing");
    const move = (ev: PointerEvent) => apply(ev.clientX);
    const up = () => {
      shell?.classList.remove("resizing");
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      if (!shell?.classList.contains("collapsed")) save("sidebar_w", String(width.current));
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }

  function key(e: React.KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 16 : e.key === "ArrowLeft" ? -16 : 0;
    if (!step) return;
    e.preventDefault();
    const collapsed = document.querySelector(".shell")?.classList.contains("collapsed");
    apply(collapsed ? (step > 0 ? SIDE_MIN : 0) : width.current + step < SIDE_MIN ? 0 : width.current + step);
    if (!document.querySelector(".shell")?.classList.contains("collapsed")) save("sidebar_w", String(width.current));
  }

  function reset() {
    setCollapsed(false);
    apply(SIDE_DEFAULT);
    save("sidebar_w", String(SIDE_DEFAULT));
  }

  return (
    <div
      className="sideresize"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      title="Drag to resize · double-click to reset"
      tabIndex={0}
      onPointerDown={down}
      onKeyDown={key}
      onDoubleClick={reset}
    />
  );
}
