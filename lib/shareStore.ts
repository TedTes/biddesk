import { db, dbUrl } from "./store";
import { readJson, writeJson } from "./tenderStore";
import { DEDUPE_MS, newRef, type ShareView } from "./shareViews";

/**
 * Named share links and their views. Postgres when a database is configured, JSON files in
 * data/ otherwise (local dev, tests).
 *
 * share_refs:  ref (5 chars) → share token + who it was sent to ("Acme Cleaning – Jane").
 * share_views: one row per counted view: token, ref (null for the plain link), a random browser
 *              id, time, user agent and Vercel's country/region/city. No IP address is kept.
 */

let ready: Promise<unknown> | null = null;

async function sql() {
  const q = await db();
  ready ??= (async () => {
    await q`CREATE TABLE IF NOT EXISTS share_refs (
      ref        text PRIMARY KEY,
      token      text NOT NULL,
      label      text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
    await q`CREATE INDEX IF NOT EXISTS share_refs_token ON share_refs (token)`;
    await q`CREATE TABLE IF NOT EXISTS share_views (
      id      bigserial PRIMARY KEY,
      token   text NOT NULL,
      ref     text,
      visitor text NOT NULL,
      at      timestamptz NOT NULL DEFAULT now(),
      ua      text NOT NULL DEFAULT '',
      country text,
      region  text,
      city    text
    )`;
    await q`CREATE INDEX IF NOT EXISTS share_views_token_at ON share_views (token, at DESC)`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  return q;
}

export interface ShareRef {
  ref: string;
  token: string;
  label: string;
  created_at: string;
}

type StoredView = ShareView & { token: string; ua: string };

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v));

/** A new named link for a pack's share token. */
export async function createRef(token: string, label: string): Promise<ShareRef> {
  for (let i = 0; i < 5; i++) {
    const r: ShareRef = { ref: newRef(), token, label, created_at: new Date().toISOString() };
    if (dbUrl()) {
      const q = await sql();
      const rows = await q`INSERT INTO share_refs (ref, token, label) VALUES (${r.ref}, ${token}, ${label})
                           ON CONFLICT (ref) DO NOTHING RETURNING created_at`;
      if (rows[0]) return { ...r, created_at: iso(rows[0].created_at) };
    } else {
      const all = await readJson<ShareRef[]>("share_refs.json", []);
      if (all.some((x) => x.ref === r.ref)) continue;
      await writeJson("share_refs.json", [...all, r]);
      return r;
    }
  }
  throw new Error("Could not create a link, try again.");
}

export async function listRefs(token: string): Promise<ShareRef[]> {
  if (dbUrl()) {
    const q = await sql();
    const rows = await q`SELECT ref, token, label, created_at FROM share_refs WHERE token = ${token} ORDER BY created_at DESC`;
    return rows.map((r) => ({ ref: r.ref as string, token: r.token as string, label: r.label as string, created_at: iso(r.created_at) }));
  }
  return (await readJson<ShareRef[]>("share_refs.json", [])).filter((r) => r.token === token);
}

/** The ref if it belongs to this share token, else null (a typo or a ref from another pack). */
export async function refFor(token: string, ref: string): Promise<string | null> {
  if (dbUrl()) {
    const q = await sql();
    const rows = await q`SELECT ref FROM share_refs WHERE ref = ${ref} AND token = ${token}`;
    return rows[0] ? ref : null;
  }
  return (await readJson<ShareRef[]>("share_refs.json", [])).some((r) => r.ref === ref && r.token === token) ? ref : null;
}

/**
 * Records a view unless the same browser already viewed the same link within the hour.
 * Returns whether it was counted.
 */
export async function recordView(v: Omit<StoredView, "at">, now = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - DEDUPE_MS).toISOString();
  if (dbUrl()) {
    const q = await sql();
    const rows = await q`INSERT INTO share_views (token, ref, visitor, at, ua, country, region, city)
      SELECT ${v.token}, ${v.ref}, ${v.visitor}, ${now.toISOString()}::timestamptz, ${v.ua}, ${v.country}, ${v.region}, ${v.city}
      WHERE NOT EXISTS (
        SELECT 1 FROM share_views WHERE token = ${v.token} AND ref IS NOT DISTINCT FROM ${v.ref}
          AND visitor = ${v.visitor} AND at > ${since}::timestamptz
      ) RETURNING id`;
    return rows.length > 0;
  }
  const all = await readJson<StoredView[]>("share_views.json", []);
  if (all.some((x) => x.token === v.token && x.ref === v.ref && x.visitor === v.visitor && x.at > since)) return false;
  await writeJson("share_views.json", [...all, { ...v, at: now.toISOString() }]);
  return true;
}

export async function listViews(token: string): Promise<ShareView[]> {
  if (dbUrl()) {
    const q = await sql();
    const rows = await q`SELECT ref, visitor, at, country, region, city FROM share_views WHERE token = ${token} ORDER BY at DESC LIMIT 5000`;
    return rows.map((r) => ({
      ref: (r.ref as string) ?? null,
      visitor: r.visitor as string,
      at: iso(r.at),
      country: (r.country as string) ?? null,
      region: (r.region as string) ?? null,
      city: (r.city as string) ?? null,
    }));
  }
  return (await readJson<StoredView[]>("share_views.json", []))
    .filter((v) => v.token === token)
    .map(({ ref, visitor, at, country, region, city }) => ({ ref, visitor, at, country, region, city }));
}

/** Share-link views are kept 12 months (see /privacy); the daily cron deletes older ones. */
export const VIEW_RETENTION_DAYS = 365;

export async function pruneViews(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - VIEW_RETENTION_DAYS * 86400e3).toISOString();
  if (dbUrl()) {
    const q = await sql();
    const rows = await q`DELETE FROM share_views WHERE at < ${cutoff}::timestamptz RETURNING id`;
    return rows.length;
  }
  const all = await readJson<StoredView[]>("share_views.json", []);
  const keep = all.filter((v) => v.at >= cutoff);
  if (keep.length !== all.length) await writeJson("share_views.json", keep);
  return all.length - keep.length;
}
