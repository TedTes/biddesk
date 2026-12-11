import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { Pack } from "./types";

/**
 * Packs live in Postgres when DATABASE_URL (or POSTGRES_URL, set by the Vercel Neon
 * integration) is present. Without one, local dev and tests fall back to JSON files.
 *
 * Table: packs (id, share_token, created_at, data jsonb). data is the whole Pack.
 */

export interface PackSummary {
  id: string;
  created_at: string;
  title: string;
  buyer: string;
  solicitation_number: string | null;
  closing_date: string | null;
  /** The CanadaBuys link the pack was built from, if any. */
  url: string | null;
  /** Risk of each eligibility check ("ok" | "check" | "blocker"), for the verdict tag. */
  risks: string[];
}

export function newId(): string {
  return randomBytes(6).toString("hex");
}

/** 128 bits, URL-safe. Unguessable, so the link itself is the permission. */
export function newShareToken(): string {
  return randomBytes(16).toString("base64url");
}

const ID = /^[a-f0-9]{12}$/;
const TOKEN = /^[A-Za-z0-9_-]{22}$/;

// ---------- Postgres ----------

export const dbUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL;

let sqlFn: NeonQueryFunction<false, false> | null = null;
let ready: Promise<unknown> | null = null;

/** The Postgres client, once the packs table exists. Other stores add their own tables. */
export async function db() {
  if (!sqlFn) sqlFn = neon(dbUrl()!);
  const sql = sqlFn;
  ready ??= sql`
    CREATE TABLE IF NOT EXISTS packs (
      id          text PRIMARY KEY,
      share_token text NOT NULL UNIQUE,
      created_at  timestamptz NOT NULL DEFAULT now(),
      data        jsonb NOT NULL
    )`.catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  return sql;
}

// ---------- JSON files (local fallback) ----------

const dir = () => process.env.DATA_DIR || path.join(process.cwd(), "data", "packs");
type FileRecord = Pack & { share_token?: string };

async function readFileRecord(id: string): Promise<FileRecord | null> {
  try {
    return JSON.parse(await fs.readFile(path.join(dir(), `${id}.json`), "utf8")) as FileRecord;
  } catch {
    return null;
  }
}

async function readAllFiles(): Promise<FileRecord[]> {
  try {
    const files = (await fs.readdir(dir())).filter((f) => f.endsWith(".json"));
    return Promise.all(files.map(async (f) => JSON.parse(await fs.readFile(path.join(dir(), f), "utf8")) as FileRecord));
  } catch {
    return [];
  }
}

function strip(r: FileRecord): Pack {
  const { share_token: _t, ...p } = r;
  return p;
}

// ---------- API ----------

/** Saves a new pack and returns its share token. */
export async function savePack(p: Pack, shareToken = newShareToken()): Promise<string> {
  if (dbUrl()) {
    const sql = await db();
    await sql`INSERT INTO packs (id, share_token, created_at, data)
              VALUES (${p.id}, ${shareToken}, ${p.created_at}, ${JSON.stringify(p)}::jsonb)`;
    return shareToken;
  }
  await fs.mkdir(dir(), { recursive: true });
  const rec: FileRecord = { ...p, share_token: shareToken };
  await fs.writeFile(path.join(dir(), `${p.id}.json`), JSON.stringify(rec, null, 2));
  return shareToken;
}

/** Replaces an existing pack's data, keeping its id, share token and created date. */
export async function updatePack(p: Pack): Promise<void> {
  if (dbUrl()) {
    const sql = await db();
    const rows = await sql`UPDATE packs SET data = ${JSON.stringify(p)}::jsonb WHERE id = ${p.id} RETURNING id`;
    if (rows.length === 0) throw new Error(`No pack ${p.id}`);
    return;
  }
  const file = path.join(dir(), `${p.id}.json`);
  const old = JSON.parse(await fs.readFile(file, "utf8")) as FileRecord;
  await fs.writeFile(file, JSON.stringify({ ...p, share_token: old.share_token }, null, 2));
}

/** Loads a pack and its share token by id (admin views). */
export async function loadPackRecord(id: string): Promise<{ pack: Pack; shareToken: string | null } | null> {
  if (!ID.test(id)) return null;
  if (dbUrl()) {
    const sql = await db();
    const rows = await sql`SELECT share_token, data FROM packs WHERE id = ${id}`;
    if (!rows[0]) return null;
    return { pack: rows[0].data as Pack, shareToken: rows[0].share_token as string };
  }
  const r = await readFileRecord(id);
  if (!r) return null;
  if (!r.share_token) {
    // Packs saved before share links existed get a token on first view.
    r.share_token = newShareToken();
    await fs.writeFile(path.join(dir(), `${id}.json`), JSON.stringify(r, null, 2));
  }
  return { pack: strip(r), shareToken: r.share_token };
}

export async function loadPack(id: string): Promise<Pack | null> {
  return (await loadPackRecord(id))?.pack ?? null;
}

/** Loads a pack by its public share token. */
export async function loadPackByToken(token: string): Promise<Pack | null> {
  if (!TOKEN.test(token)) return null;
  if (dbUrl()) {
    const sql = await db();
    const rows = await sql`SELECT data FROM packs WHERE share_token = ${token}`;
    return rows[0] ? (rows[0].data as Pack) : null;
  }
  const r = (await readAllFiles()).find((x) => x.share_token === token);
  return r ? strip(r) : null;
}

export async function listPacks(limit = 50): Promise<PackSummary[]> {
  if (dbUrl()) {
    const sql = await db();
    const rows = await sql`
      SELECT id, created_at, data->'tender'->>'title' AS title, data->'tender'->>'buyer' AS buyer,
             data->'tender'->>'solicitation_number' AS solicitation_number,
             data->'tender'->>'closing_date' AS closing_date, data->'input'->>'url' AS url,
             jsonb_path_query_array(data, '$.tender.eligibility_checks[*].risk') AS risks
      FROM packs ORDER BY created_at DESC LIMIT ${limit}`;
    return rows.map((r) => ({
      id: r.id as string,
      created_at: new Date(r.created_at as string).toISOString(),
      title: r.title as string,
      buyer: r.buyer as string,
      solicitation_number: (r.solicitation_number as string | null) ?? null,
      closing_date: (r.closing_date as string | null) ?? null,
      url: (r.url as string | null) ?? null,
      risks: (r.risks as string[] | null) ?? [],
    }));
  }
  return (await readAllFiles())
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .slice(0, limit)
    .map((p) => ({
      id: p.id,
      created_at: p.created_at,
      title: p.tender.title,
      buyer: p.tender.buyer,
      solicitation_number: p.tender.solicitation_number ?? null,
      closing_date: p.tender.closing_date,
      url: p.input.url ?? null,
      risks: (p.tender.eligibility_checks ?? []).map((c) => c.risk),
    }));
}
