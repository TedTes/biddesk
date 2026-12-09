import { readdirSync, readFileSync, statSync } from "fs";
import path from "path";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { allowedEmails, isAllowedUser, routeAccess } from "../lib/auth/policy";
import type { AuthHandler, AuthUser } from "../lib/auth/types";

describe("routeAccess", () => {
  it("protects the app, pack, check and their APIs", () => {
    for (const p of ["/app", "/app/x", "/pack/abc123abc123", "/check/abc123abc123"]) expect(routeAccess(p)).toBe("page");
    for (const p of ["/api/analyze", "/api/check", "/api/export/abc123abc123"]) expect(routeAccess(p)).toBe("api");
  });
  it("leaves the landing page, sample, share links and sign-in public", () => {
    for (const p of ["/", "/sample", "/p/abcdefghijklmnopqrstuv", "/sign-in", "/sign-up/verify", "/landing.html", "/apple", "/packs-info"]) {
      expect(routeAccess(p)).toBe("public");
    }
  });
});

describe("isAllowedUser", () => {
  const user = (address: string, verified = true): AuthUser => ({ id: "u", emails: [{ address, verified }] });
  it("allows anyone signed in when ALLOWED_EMAILS is empty", () => {
    expect(isAllowedUser(user("x@y.z"), allowedEmails(""))).toBe(true);
  });
  it("needs a verified address on the list, case-insensitive", () => {
    const allow = allowedEmails(" Owner@Example.com , other@example.com");
    expect(isAllowedUser(user("owner@example.com"), allow)).toBe(true);
    expect(isAllowedUser(user("OWNER@example.com"), allow)).toBe(true);
    expect(isAllowedUser(user("owner@example.com", false), allow)).toBe(false);
    expect(isAllowedUser(user("stranger@example.com"), allow)).toBe(false);
    expect(isAllowedUser(null, allow)).toBe(false);
  });
});

// A fake provider: proves the middleware works through the interface, not a specific SDK.
const fake = vi.hoisted(() => ({ handler: null as unknown as AuthHandler }));
vi.mock("@/lib/auth/server", () => ({
  authServer: { middleware: (h: AuthHandler) => ((fake.handler = h), () => undefined) },
}));

describe("middleware", () => {
  const run = async (pathname: string, userId: string | null, email = "owner@example.com") => {
    await import("../middleware");
    const session = {
      userId,
      getUser: async () => (userId ? { id: userId, emails: [{ address: email, verified: true }] } : null),
      signInRedirect: (to: string) => new Response(null, { status: 307, headers: { location: `/sign-in?r=${to}` } }),
    };
    return (await fake.handler(session, new NextRequest(`http://x${pathname}`))) ?? null;
  };

  it("lets public pages through", async () => {
    expect(await run("/p/abcdefghijklmnopqrstuv", null)).toBeNull();
    expect(await run("/sample", null)).toBeNull();
  });
  it("sends signed-out visitors to sign in, and APIs get 401", async () => {
    expect((await run("/app", null))?.status).toBe(307);
    expect((await run("/api/analyze", null))?.status).toBe(401);
  });
  it("applies ALLOWED_EMAILS", async () => {
    process.env.ALLOWED_EMAILS = "owner@example.com";
    expect(await run("/app", "u1")).toBeNull();
    expect((await run("/app", "u2", "stranger@example.com"))?.status).toBe(403);
    expect((await run("/api/check", "u2", "stranger@example.com"))?.status).toBe(403);
    delete process.env.ALLOWED_EMAILS;
  });
});

describe("provider isolation", () => {
  it("imports auth SDKs only inside lib/auth/providers", () => {
    const root = path.join(__dirname, "..");
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = path.join(dir, f);
        if (statSync(p).isDirectory()) {
          if (!["node_modules", ".next", ".git", "providers"].includes(f)) walk(p);
        } else if (/\.(ts|tsx)$/.test(f) && /from ["']@clerk\//.test(readFileSync(p, "utf8"))) {
          offenders.push(path.relative(root, p));
        }
      }
    };
    for (const d of ["app", "components", "lib"]) walk(path.join(root, d));
    if (/from ["']@clerk\//.test(readFileSync(path.join(root, "middleware.ts"), "utf8"))) offenders.push("middleware.ts");
    expect(offenders).toEqual([]);
  });
});
