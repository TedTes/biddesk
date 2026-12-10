import Link from "next/link";
import AppShell from "@/components/AppShell";
import PackRows from "@/components/PackRows";
import { todayToronto } from "@/lib/calendar";
import { hasApiKey } from "@/lib/extract";
import { byClosing, packStatus, type StatusKind } from "@/lib/status";
import { listPacks } from "@/lib/store";
import AnalyzeForm from "./AnalyzeForm";

export const dynamic = "force-dynamic";

const FILTERS: Record<StatusKind, string> = { go: "Go", check: "To check", no: "Not eligible" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const filter = status && status in FILTERS ? (status as StatusKind) : null;
  const today = todayToronto();
  const all = await listPacks();
  // Closed packs move to the archive.
  const open = all.filter((p) => !p.closing_date || p.closing_date >= today).sort(byClosing);
  const shown = filter ? open.filter((p) => packStatus(p.risks).kind === filter) : open;

  return (
    <AppShell>
      <main className="page">
        <AnalyzeForm live={hasApiKey()} startOpen={all.length === 0} />
        <div className="listhead">
          <h1>
            Open bids
            {filter && (
              <>
                {" · "}
                <span className="fchip">
                  {FILTERS[filter]}
                  <Link href="/app" aria-label="Clear filter">×</Link>
                </span>
              </>
            )}
          </h1>
          {shown.length > 1 && <span className="mut small">Sorted by closing date</span>}
        </div>
        {shown.length === 0 ? (
          <p className="mut">
            {filter
              ? `No open bids marked “${FILTERS[filter]}”.`
              : "No open bids. Use “+ New bid pack” to build one from a tender. Closed bids move to Archive."}
          </p>
        ) : (
          <PackRows packs={shown} today={today} />
        )}
      </main>
    </AppShell>
  );
}
