/**
 * Copies packs saved as JSON files (data/packs/*.json) into Postgres.
 * Usage: DATABASE_URL=postgres://... npx tsx scripts/import-packs.mts [dir]
 * Packs already in the database are skipped.
 */
import { promises as fs } from "fs";
import path from "path";
import { loadPack, newShareToken, savePack } from "../lib/store";
import type { Pack } from "../lib/types";

if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
  console.error("Set DATABASE_URL first.");
  process.exit(1);
}
const dir = process.argv[2] || path.join(process.cwd(), "data", "packs");
for (const f of (await fs.readdir(dir)).filter((x) => x.endsWith(".json"))) {
  const rec = JSON.parse(await fs.readFile(path.join(dir, f), "utf8")) as Pack & { share_token?: string };
  if (await loadPack(rec.id)) {
    console.log(`skip ${rec.id} (already there)`);
    continue;
  }
  const { share_token, ...pack } = rec;
  const token = await savePack(pack, share_token || newShareToken());
  console.log(`imported ${rec.id}  /p/${token}`);
}
