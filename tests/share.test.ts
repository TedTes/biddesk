import { mkdirSync, rmSync } from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleanLabel, isBot, newRef, place, REF, statsByRef } from "../lib/shareViews";

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

describe("share link rules", () => {
  it("counts real browsers and drops bots, previewers and scanners", () => {
    expect(isBot(CHROME)).toBe(false);
    expect(isBot(IPHONE)).toBe(false);
    expect(isBot("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 [LinkedInApp]")).toBe(false);
    for (const ua of [
      "",
      null,
      "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36",
      "Mozilla/5.0 (Windows NT 6.1; WOW64) SkypeUriPreview Preview/0.5",
      "Microsoft Office/16.0 (Windows NT 10.0; Microsoft Outlook 16.0.17126; Pro)",
      "Mozilla/5.0 (Windows NT 5.1; rv:11.0) Gecko Firefox/11.0 (via ggpht.com GoogleImageProxy)",
      "python-requests/2.31.0",
      "curl/8.4.0",
      "WhatsApp/2.23.20.0",
    ]) expect(isBot(ua), String(ua)).toBe(true);
  });

  it("makes 5-character refs and clean labels", () => {
    for (let i = 0; i < 50; i++) expect(newRef()).toMatch(REF);
    expect(cleanLabel("  Acme   Cleaning – Jane \n")).toBe("Acme Cleaning – Jane");
    expect(cleanLabel("   ")).toBeNull();
    expect(cleanLabel(42)).toBeNull();
    expect(cleanLabel("x".repeat(200))).toHaveLength(80);
  });

  it("reads Vercel's URL-encoded city", () => {
    expect(place({ city: "Montr%C3%A9al", region: "QC", country: "CA" })).toBe("Montréal, QC, CA");
    expect(place({ country: "CA" })).toBe("CA");
  });

  it("sums views per ref, newest ref first, plain-link views last", () => {
    const refs = [
      { ref: "aaaaa", label: "Acme – Jane", created_at: "2026-12-01T00:00:00Z" },
      { ref: "bbbbb", label: "Bolt – Raj", created_at: "2026-12-02T00:00:00Z" },
    ];
    const v = (ref: string | null, visitor: string, at: string) => ({ ref, visitor, at, country: "CA", region: "ON", city: "Toronto" });
    const s = statsByRef(refs, [v("aaaaa", "v1", "2026-12-03T10:00:00Z"), v("aaaaa", "v2", "2026-12-04T10:00:00Z"), v("aaaaa", "v1", "2026-12-05T10:00:00Z"), v(null, "v9", "2026-12-05T11:00:00Z")]);
    expect(s.map((x) => [x.label, x.views, x.people, x.last])).toEqual([
      ["Bolt – Raj", 0, 0, null],
      ["Acme – Jane", 3, 2, "2026-12-05T10:00:00Z"],
      ["Plain link (no name)", 1, 1, "2026-12-05T11:00:00Z"],
    ]);
    expect(s[1].lastPlace).toBe("Toronto, ON, CA");
  });
});

describe("share links and views (file store)", () => {
  const root = path.join(os.tmpdir(), `biddesk-share-${Date.now()}`);
  beforeAll(() => {
    process.env.DATA_DIR = path.join(root, "packs");
    delete process.env.DATABASE_URL;
    delete process.env.POSTGRES_URL;
    mkdirSync(root, { recursive: true });
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("creates refs per token and only accepts a ref on its own pack", async () => {
    const { createRef, listRefs, refFor } = await import("../lib/shareStore");
    const a = await createRef("tok1", "Acme – Jane");
    await createRef("tok2", "Other");
    expect((await listRefs("tok1")).map((r) => r.label)).toEqual(["Acme – Jane"]);
    expect(await refFor("tok1", a.ref)).toBe(a.ref);
    expect(await refFor("tok2", a.ref)).toBeNull();
  });

  it("counts the same browser on the same link once an hour", async () => {
    const { listViews, recordView } = await import("../lib/shareStore");
    const view = { token: "tok1", ref: "zzzzz", visitor: "visitor0001", ua: CHROME, country: "CA", region: "ON", city: "Toronto" };
    const t0 = new Date("2026-12-10T15:00:00Z");
    expect(await recordView(view, t0)).toBe(true);
    expect(await recordView(view, new Date(t0.getTime() + 30 * 60e3))).toBe(false);
    expect(await recordView({ ...view, visitor: "visitor0002" }, new Date(t0.getTime() + 30 * 60e3))).toBe(true);
    expect(await recordView({ ...view, ref: null }, new Date(t0.getTime() + 30 * 60e3))).toBe(true);
    expect(await recordView(view, new Date(t0.getTime() + 61 * 60e3))).toBe(true);
    expect(await listViews("tok1")).toHaveLength(4);
    expect(await listViews("tok2")).toHaveLength(0);
  });
});

describe("share view retention (file store)", () => {
  const root = path.join(os.tmpdir(), `biddesk-prune-${Date.now()}`);
  beforeAll(() => {
    process.env.DATA_DIR = path.join(root, "packs");
    delete process.env.DATABASE_URL;
    delete process.env.POSTGRES_URL;
    mkdirSync(root, { recursive: true });
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("deletes views older than 12 months and keeps the rest", async () => {
    const { listViews, pruneViews, recordView } = await import("../lib/shareStore");
    const view = { token: "tokp", ref: null, visitor: "visitorprune1", ua: CHROME, country: "CA", region: "ON", city: "Toronto" };
    const now = new Date("2026-12-10T12:00:00Z");
    await recordView(view, new Date("2025-12-01T12:00:00Z"));
    await recordView({ ...view, visitor: "visitorprune2" }, new Date("2026-06-01T12:00:00Z"));
    expect(await pruneViews(now)).toBe(1);
    expect((await listViews("tokp")).map((v) => v.visitor)).toEqual(["visitorprune2"]);
  });
});
