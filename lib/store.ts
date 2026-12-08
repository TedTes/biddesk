import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import type { Pack } from "./types";
import samplePack from "@/data/sample-pack.json";

const dir = () => process.env.DATA_DIR || path.join(process.cwd(), "data", "packs");

export function newId(): string {
  return randomBytes(6).toString("hex");
}

export async function savePack(p: Pack): Promise<void> {
  await fs.mkdir(dir(), { recursive: true });
  await fs.writeFile(path.join(dir(), `${p.id}.json`), JSON.stringify(p, null, 2));
}

export async function loadPack(id: string): Promise<Pack | null> {
  if (id === "sample") return samplePack as unknown as Pack;
  if (!/^[a-f0-9]{12}$/.test(id)) return null;
  try {
    return JSON.parse(await fs.readFile(path.join(dir(), `${id}.json`), "utf8")) as Pack;
  } catch {
    return null;
  }
}

export async function listPacks(): Promise<Pick<Pack, "id" | "created_at" | "tender">[]> {
  try {
    const files = (await fs.readdir(dir())).filter((f) => f.endsWith(".json"));
    const packs = await Promise.all(
      files.map(async (f) => JSON.parse(await fs.readFile(path.join(dir(), f), "utf8")) as Pack),
    );
    return packs.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  } catch {
    return [];
  }
}
