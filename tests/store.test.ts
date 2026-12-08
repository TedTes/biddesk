import { rmSync } from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

describe("share tokens (file store)", () => {
  const dir = path.join(os.tmpdir(), `biddesk-share-${Date.now()}`);
  beforeAll(() => {
    process.env.DATA_DIR = dir;
    delete process.env.DATABASE_URL;
    delete process.env.POSTGRES_URL;
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("loads a pack by its token and not by a wrong one", async () => {
    const { SAMPLE, loadPackByToken, loadPackRecord, newId, savePack } = await import("../lib/store");
    const id = newId();
    const token = await savePack({ ...SAMPLE, id, sample: false });
    expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect((await loadPackByToken(token))?.id).toBe(id);
    expect((await loadPackRecord(id))?.shareToken).toBe(token);
    expect(await loadPackByToken(token.replace(/^./, token[0] === "A" ? "B" : "A"))).toBeNull();
    expect(await loadPackByToken(id)).toBeNull();
    expect(await loadPackByToken("../../etc/passwd")).toBeNull();
  });
});
