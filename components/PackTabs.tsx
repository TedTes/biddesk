"use client";

import { useEffect, useState } from "react";

export interface TabDef {
  id: string;
  label: string;
  count?: number;
}

/**
 * The sticky pack bar (title row + tabs) and the tab panels.
 * Each tab sets the URL hash (#requirements…) so it can be linked; Overview is the default.
 */
export default function PackTabs({ bar, tabs, panels, aside }: { bar: React.ReactNode; tabs: TabDef[]; panels: React.ReactNode[]; aside?: React.ReactNode }) {
  const first = tabs[0].id;
  const [active, setActive] = useState(first);

  useEffect(() => {
    const sync = () => {
      const h = window.location.hash.slice(1);
      const known = tabs.some((t) => t.id === h);
      // Old or unknown links (e.g. #calendar, now on Overview) open Overview.
      if (h && !known) history.replaceState(null, "", window.location.pathname + window.location.search);
      setActive(known ? h : first);
    };
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [tabs, first]);

  function pick(e: React.MouseEvent, id: string) {
    e.preventDefault();
    if (id === active) return;
    history.pushState(null, "", id === first ? window.location.pathname : `#${id}`);
    setActive(id);
    window.scrollTo({ top: 0 });
  }

  function keys(e: React.KeyboardEvent, i: number) {
    const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!n) return;
    e.preventDefault();
    const next = tabs[(i + n + tabs.length) % tabs.length];
    history.pushState(null, "", next.id === first ? window.location.pathname : `#${next.id}`);
    setActive(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  }

  return (
    <>
      <div className="packbar">
        <div className="pb-wrap">
          {bar}
          <div className="tabrow">
          <nav className="tabs" role="tablist" aria-label="Bid pack sections">
            {tabs.map((t, i) => (
              <a
                key={t.id}
                id={`tab-${t.id}`}
                href={t.id === first ? "#" : `#${t.id}`}
                role="tab"
                aria-selected={active === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={active === t.id ? 0 : -1}
                className={active === t.id ? "on" : undefined}
                onClick={(e) => pick(e, t.id)}
                onKeyDown={(e) => keys(e, i)}
              >
                {t.label}
                {t.count != null && <span className="cnt">{t.count}</span>}
              </a>
            ))}
          </nav>
          {aside && <div className="tabaside">{aside}</div>}
          </div>
        </div>
      </div>
      <main className="page packpage">
        {tabs.map((t, i) => (
          <section key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={active !== t.id}>
            {panels[i]}
          </section>
        ))}
      </main>
    </>
  );
}
