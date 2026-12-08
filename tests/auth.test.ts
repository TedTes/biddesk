import { rmSync } from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkPassword, createSession, verifySession } from "../lib/auth";

describe("session cookie", () => {
  beforeAll(() => {
    process.env.ADMIN_PASSWORD = "correct horse";
    delete process.env.SESSION_SECRET;
  });

  it("accepts its own cookie and rejects tampered or expired ones", async () => {
    const c = await createSession();
    expect(await verifySession(c)).toBe(true);
    const [exp, sig] = c.split(".");
    expect(await verifySession(`${Number(exp) + 1}.${sig}`)).toBe(false);
    expect(await verifySession(`${exp}.${sig.replace(/^./, sig[0] === "a" ? "b" : "a")}`)).toBe(false);
    expect(await verifySession(c, Number(exp) + 1)).toBe(false);
    expect(await verifySession(undefined)).toBe(false);
    expect(await verifySession("garbage")).toBe(false);
  });

  it("invalidates sessions when the password changes", async () => {
    const c = await createSession();
    process.env.ADMIN_PASSWORD = "new password";
    expect(await verifySession(c)).toBe(false);
    process.env.ADMIN_PASSWORD = "correct horse";
  });

  it("checks the password", async () => {
    expect(await checkPassword("correct horse")).toBe(true);
    expect(await checkPassword("correct hors")).toBe(false);
    expect(await checkPassword("")).toBe(false);
  });
});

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
