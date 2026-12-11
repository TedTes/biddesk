import { promises as fs } from "fs";
import path from "path";
import { db, dbUrl } from "./store";
import type { Prefs, Tender } from "./tenders";

/**
 * Tenders from the CanadaBuys feed and each user's Find bids preferences.
 * Postgres when a database is configured, JSON files in data/ otherwise (local dev, tests).
 *
 * Tables: tenders (solicitation_number unique, title, buyer, category_code, category, regions,
 * region_text, notice_type, procurement_method, description, closing_at, notice_url, posted_at,
 * status), user_prefs (user_id, keywords, provinces) and tender_relevance (the Claude verdict
 * per tender and profile).
 */

let ready: Promise<unknown> | null = null;

async function sql() {
  const q = await db();
  ready ??= (async () => {
    await q`CREATE TABLE IF NOT EXISTS tenders (
      solicitation_number text PRIMARY KEY,
      reference     text NOT NULL,
      title         text NOT NULL,
      buyer         text NOT NULL DEFAULT '',
      category_code text NOT NULL DEFAULT '',
      category      text NOT NULL DEFAULT '',
      regions       text[] NOT NULL DEFAULT '{}',
      closing_at    timestamptz,
      notice_url    text NOT NULL,
      posted_at     date,
      status        text NOT NULL DEFAULT 'open',
      updated_at    timestamptz NOT NULL DEFAULT now()
    )`;
    await q`ALTER TABLE tenders ADD COLUMN IF NOT EXISTS region_text text NOT NULL DEFAULT ''`;
    await q`ALTER TABLE tenders ADD COLUMN IF NOT EXISTS notice_type text NOT NULL DEFAULT ''`;
    await q`ALTER TABLE tenders ADD COLUMN IF NOT EXISTS procurement_method text NOT NULL DEFAULT ''`;
    await q`ALTER TABLE tenders ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT ''`;
    await q`CREATE INDEX IF NOT EXISTS tenders_open_posted ON tenders (status, posted_at DESC)`;
    await q`CREATE TABLE IF NOT EXISTS tender_relevance (
      solicitation_number text NOT NULL,
      profile    text NOT NULL,
      relevant   boolean NOT NULL,
      reason     text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (solicitation_number, profile)
    )`;
    await q`ALTER TABLE tender_relevance ADD COLUMN IF NOT EXISTS near boolean NOT NULL DEFAULT false`;
    await q`CREATE TABLE IF NOT EXISTS user_prefs (
      user_id    text PRIMARY KEY,
      keywords   text[] NOT NULL DEFAULT '{}',
      provinces  text[] NOT NULL DEFAULT '{}',
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    await q`ALTER TABLE user_prefs ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 0`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  return q;
}

const dataDir = () => path.join(process.env.DATA_DIR ? path.dirname(process.env.DATA_DIR) : path.join(process.cwd(), "data"));
const file = (name: string) => path.join(dataDir(), name);

export async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(file(name), "utf8")) as T;
  } catch {
    return fallback;
  }
}
export async function writeJson(name: string, v: unknown) {
  await fs.mkdir(dataDir(), { recursive: true });
  await fs.writeFile(file(name), JSON.stringify(v, null, 1));
}

const fromRow = (r: Record<string, unknown>): Tender => ({
  solicitation_number: r.solicitation_number as string,
  reference: r.reference as string,
  title: r.title as string,
  buyer: r.buyer as string,
  category_code: r.category_code as string,
  category: r.category as string,
  regions: (r.regions as string[]) ?? [],
  region_text: (r.region_text as string) ?? "",
  notice_type: (r.notice_type as string) ?? "",
  procurement_method: (r.procurement_method as string) ?? "",
  description: (r.description as string) ?? "",
  closing_at: r.closing_at ? new Date(r.closing_at as string).toISOString() : null,
  notice_url: r.notice_url as string,
  posted_at: r.posted_at ? (r.posted_at instanceof Date ? r.posted_at.toISOString().slice(0, 10) : String(r.posted_at).slice(0, 10)) : null,
  status: r.status as string,
});

/** Inserts or updates by solicitation number. Returns how many rows were written. */
export async function upsertTenders(ts: Tender[]): Promise<number> {
  if (ts.length === 0) return 0;
  if (dbUrl()) {
    const q = await sql();
    const CHUNK = 500;
    for (let i = 0; i < ts.length; i += CHUNK) {
      const c = ts.slice(i, i + CHUNK);
      await q`
        INSERT INTO tenders (solicitation_number, reference, title, buyer, category_code, category, regions, region_text, notice_type,
                             procurement_method, description, closing_at, notice_url, posted_at, status, updated_at)
        SELECT s, ref, ti, bu, cc, ca, COALESCE(string_to_array(NULLIF(rg, ''), ','), '{}'), rt, nt, pm, de, cl::timestamptz, nu, po::date, st, now()
        FROM unnest(${c.map((t) => t.solicitation_number)}::text[], ${c.map((t) => t.reference)}::text[], ${c.map((t) => t.title)}::text[],
                    ${c.map((t) => t.buyer)}::text[], ${c.map((t) => t.category_code)}::text[], ${c.map((t) => t.category)}::text[],
                    ${c.map((t) => t.regions.join(","))}::text[], ${c.map((t) => t.region_text)}::text[], ${c.map((t) => t.notice_type)}::text[],
                    ${c.map((t) => t.procurement_method)}::text[], ${c.map((t) => t.description)}::text[],
                    ${c.map((t) => t.closing_at)}::text[], ${c.map((t) => t.notice_url)}::text[],
                    ${c.map((t) => t.posted_at)}::text[], ${c.map((t) => t.status)}::text[])
             AS x(s, ref, ti, bu, cc, ca, rg, rt, nt, pm, de, cl, nu, po, st)
        ON CONFLICT (solicitation_number) DO UPDATE SET
          reference = EXCLUDED.reference, title = EXCLUDED.title, buyer = EXCLUDED.buyer,
          category_code = EXCLUDED.category_code, category = EXCLUDED.category, regions = EXCLUDED.regions,
          region_text = EXCLUDED.region_text, notice_type = EXCLUDED.notice_type,
          procurement_method = EXCLUDED.procurement_method, description = EXCLUDED.description,
          closing_at = EXCLUDED.closing_at, notice_url = EXCLUDED.notice_url,
          posted_at = COALESCE(tenders.posted_at, EXCLUDED.posted_at), status = EXCLUDED.status, updated_at = now()`;
    }
    return ts.length;
  }
  const all = new Map((await readJson<Tender[]>("tenders.json", [])).map((t) => [t.solicitation_number, t]));
  for (const t of ts) all.set(t.solicitation_number, { ...t, posted_at: all.get(t.solicitation_number)?.posted_at ?? t.posted_at });
  await writeJson("tenders.json", [...all.values()]);
  return ts.length;
}

/** Marks open tenders whose closing time has passed as closed. Returns how many. */
export async function closePastTenders(now = new Date()): Promise<number> {
  if (dbUrl()) {
    const q = await sql();
    const rows = await q`UPDATE tenders SET status = 'closed', updated_at = now()
                         WHERE status = 'open' AND closing_at < ${now.toISOString()}::timestamptz RETURNING 1`;
    return rows.length;
  }
  const all = await readJson<Tender[]>("tenders.json", []);
  let n = 0;
  for (const t of all)
    if (t.status === "open" && t.closing_at && t.closing_at < now.toISOString()) {
      t.status = "closed";
      n++;
    }
  await writeJson("tenders.json", all);
  return n;
}

/** Open tenders, newest first (optionally only those posted on one day). */
export async function listOpenTenders(o: { postedOn?: string; limit?: number } = {}): Promise<Tender[]> {
  const limit = o.limit ?? 2000;
  const now = new Date().toISOString();
  if (dbUrl()) {
    const q = await sql();
    const rows = o.postedOn
      ? await q`SELECT * FROM tenders WHERE status = 'open' AND (closing_at IS NULL OR closing_at >= ${now}::timestamptz)
                AND posted_at = ${o.postedOn}::date ORDER BY closing_at LIMIT ${limit}`
      : await q`SELECT * FROM tenders WHERE status = 'open' AND (closing_at IS NULL OR closing_at >= ${now}::timestamptz)
                ORDER BY posted_at DESC NULLS LAST, closing_at LIMIT ${limit}`;
    return rows.map(fromRow);
  }
  return (await readJson<Tender[]>("tenders.json", []))
    .filter((t) => t.status === "open" && (!t.closing_at || t.closing_at >= now) && (!o.postedOn || t.posted_at === o.postedOn))
    .sort((a, b) => ((b.posted_at ?? "") > (a.posted_at ?? "") ? 1 : (b.posted_at ?? "") < (a.posted_at ?? "") ? -1 : (a.closing_at ?? "") < (b.closing_at ?? "") ? -1 : 1))
    .slice(0, limit);
}

/** A saved profile and the client version it was saved at (0 for rows from before versions). */
export type SavedPrefs = Prefs & { version: number };

/** Missing or null lists (older rows, hand edits) read as empty, never as a lost profile. */
function cleanPrefs(r: { keywords?: unknown; provinces?: unknown; version?: unknown }): SavedPrefs {
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  return { keywords: strs(r.keywords), provinces: strs(r.provinces), version: Number(r.version) || 0 };
}

export async function getPrefs(userId: string | null): Promise<SavedPrefs | null> {
  if (!userId) return null;
  if (dbUrl()) {
    const q = await sql();
    const rows = await q`SELECT keywords, provinces, version FROM user_prefs WHERE user_id = ${userId}`;
    return rows[0] ? cleanPrefs(rows[0]) : null;
  }
  const p = (await readJson<Record<string, Partial<Prefs>>>("prefs.json", {}))[userId];
  return p ? cleanPrefs(p) : null;
}

/**
 * Saves a profile. `version` is the client's change counter: saves can arrive out of order
 * (a keepalive request and a beacon racing a reload), so an older version never overwrites a
 * newer one. Returns false when the save was older and skipped.
 */
export async function savePrefs(userId: string, p: Prefs, version = Date.now()): Promise<boolean> {
  if (dbUrl()) {
    const q = await sql();
    const rows = await q`INSERT INTO user_prefs (user_id, keywords, provinces, version, updated_at)
            VALUES (${userId}, ${p.keywords}, ${p.provinces}, ${version}, now())
            ON CONFLICT (user_id) DO UPDATE SET keywords = EXCLUDED.keywords, provinces = EXCLUDED.provinces,
              version = EXCLUDED.version, updated_at = now()
            WHERE user_prefs.version <= EXCLUDED.version
            RETURNING 1`;
    return rows.length > 0;
  }
  const all = await readJson<Record<string, Prefs & { version?: number }>>("prefs.json", {});
  if ((all[userId]?.version ?? 0) > version) return false;
  all[userId] = { ...p, version };
  await writeJson("prefs.json", all);
  return true;
}

/** Every saved profile (for the morning pre-check of new tenders). */
export async function listAllPrefs(): Promise<Prefs[]> {
  if (dbUrl()) {
    const q = await sql();
    const rows = await q`SELECT keywords, provinces FROM user_prefs`;
    return rows.map((r) => ({ keywords: r.keywords as string[], provinces: r.provinces as string[] }));
  }
  return Object.values(await readJson<Record<string, Prefs>>("prefs.json", {}));
}

export interface Verdict {
  relevant: boolean;
  /** Borderline: shown only under "Show near matches". */
  near: boolean;
  reason: string;
}

/** Cached relevance verdicts for one profile, by solicitation number. */
export async function getVerdicts(profile: string, sols: string[]): Promise<Map<string, Verdict>> {
  if (sols.length === 0) return new Map();
  if (dbUrl()) {
    const q = await sql();
    const rows = await q`SELECT solicitation_number, relevant, near, reason FROM tender_relevance
                         WHERE profile = ${profile} AND solicitation_number = ANY(${sols}::text[])`;
    return new Map(rows.map((r) => [r.solicitation_number as string, { relevant: r.relevant as boolean, near: r.near as boolean, reason: r.reason as string }]));
  }
  const all = await readJson<Record<string, Verdict>>("relevance.json", {});
  const out = new Map<string, Verdict>();
  for (const s of sols) {
    const v = all[`${profile}|${s}`];
    if (v) out.set(s, { ...v, near: v.near ?? false });
  }
  return out;
}

export async function saveVerdicts(profile: string, v: Map<string, Verdict>): Promise<void> {
  if (v.size === 0) return;
  const sols = [...v.keys()];
  if (dbUrl()) {
    const q = await sql();
    await q`INSERT INTO tender_relevance (solicitation_number, profile, relevant, near, reason)
            SELECT s, ${profile}, r, n, re FROM unnest(${sols}::text[], ${sols.map((s) => v.get(s)!.relevant)}::boolean[],
                                                       ${sols.map((s) => v.get(s)!.near)}::boolean[], ${sols.map((s) => v.get(s)!.reason)}::text[]) AS x(s, r, n, re)
            ON CONFLICT (solicitation_number, profile) DO UPDATE SET relevant = EXCLUDED.relevant, near = EXCLUDED.near, reason = EXCLUDED.reason, created_at = now()`;
    return;
  }
  const all = await readJson<Record<string, Verdict>>("relevance.json", {});
  for (const [s, x] of v) all[`${profile}|${s}`] = x;
  await writeJson("relevance.json", all);
}
