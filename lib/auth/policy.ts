import type { AuthUser } from "./types";

/**
 * BidDesk's access rules. Provider-independent: which routes need a signed-in user,
 * where sign-in lives, and who is allowed in.
 */

export const AUTH_ROUTES = {
  signIn: "/sign-in",
  signUp: "/sign-up",
  afterSignIn: "/app",
} as const;

/**
 * Signed-in users only. Everything else is public: / (landing), /sample (redirect), /p/<share_token>,
 * sign-in and sign-up. Pack pages and the Excel export are protected too, so a pack id is
 * never a way in; prospects see packs only through share links.
 */
const PROTECTED_PAGES = ["/app", "/pack", "/check"];
const PROTECTED_APIS = ["/api/analyze", "/api/check", "/api/export", "/api/prefs", "/api/share-refs"];

const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

export function routeAccess(pathname: string): "public" | "page" | "api" {
  if (PROTECTED_APIS.some((p) => under(pathname, p))) return "api";
  if (PROTECTED_PAGES.some((p) => under(pathname, p))) return "page";
  return "public";
}

/**
 * ALLOWED_EMAILS (comma-separated) is a check on our side, on top of whatever the provider
 * restricts (e.g. the Clerk allowlist), so a provider setting change cannot open the app.
 * Unset means any signed-in user is allowed.
 */
export function allowedEmails(env: string | undefined = process.env.ALLOWED_EMAILS): string[] {
  return (env || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedUser(user: AuthUser | null, allow: string[]): boolean {
  if (allow.length === 0) return true;
  return !!user?.emails.some((e) => e.verified && allow.includes(e.address.toLowerCase()));
}
