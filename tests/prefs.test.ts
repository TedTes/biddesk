import { mkdirSync, rmSync, writeFileSync } from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

describe("Find bids profile and verdicts (file store)", () => {
  const root = path.join(os.tmpdir(), `biddesk-prefs-${Date.now()}`);
  beforeAll(() => {
    process.env.DATA_DIR = path.join(root, "packs");
    delete process.env.DATABASE_URL;
    delete process.env.POSTGRES_URL;
    mkdirSync(root, { recursive: true });
    // A profile saved before this change, plus one with a missing list.
    writeFileSync(path.join(root, "prefs.json"), JSON.stringify({
      u_old: { keywords: ["first aid", "training"], provinces: ["SK", "MB"] },
      u_partial: { keywords: ["snow removal"] },
    }));
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("keeps profiles saved earlier, reading missing lists as empty", async () => {
    const { getPrefs } = await import("../lib/tenderStore");
    expect(await getPrefs("u_old")).toEqual({ keywords: ["first aid", "training"], provinces: ["SK", "MB"], version: 0 });
    expect(await getPrefs("u_partial")).toEqual({ keywords: ["snow removal"], provinces: [], version: 0 });
    expect(await getPrefs("nobody")).toBeNull();
    expect(await getPrefs(null)).toBeNull();
  });

  it("saves one user's profile without touching another's", async () => {
    const { getPrefs, savePrefs } = await import("../lib/tenderStore");
    await savePrefs("u_new", { keywords: ["cpr"], provinces: ["ON"] }, 5);
    expect(await getPrefs("u_new")).toEqual({ keywords: ["cpr"], provinces: ["ON"], version: 5 });
    expect((await getPrefs("u_old"))?.keywords).toEqual(["first aid", "training"]);
  });

  it("caches verdicts per profile, with the near flag", async () => {
    const { getVerdicts, saveVerdicts } = await import("../lib/tenderStore");
    await saveVerdicts("p1", new Map([["S1", { relevant: false, near: true, reason: "Partly snow removal" }]]));
    expect((await getVerdicts("p1", ["S1", "S2"])).get("S1")).toEqual({ relevant: false, near: true, reason: "Partly snow removal" });
    expect((await getVerdicts("p2", ["S1"])).size).toBe(0);
  });
});

describe("profile saves arriving out of order", () => {
  it("never lets an older version overwrite a newer one", async () => {
    const { getPrefs, savePrefs } = await import("../lib/tenderStore");
    expect(await savePrefs("u_race", { keywords: ["a", "b"], provinces: [] }, 2000)).toBe(true);
    expect(await savePrefs("u_race", { keywords: ["a"], provinces: [] }, 1000)).toBe(false);
    expect((await getPrefs("u_race"))?.keywords).toEqual(["a", "b"]);
    expect(await savePrefs("u_race", { keywords: ["a", "b", "c"], provinces: [] }, 3000)).toBe(true);
    expect((await getPrefs("u_race"))?.keywords).toEqual(["a", "b", "c"]);
  });
});
