import { clerkClient, clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

/**
 * Signed-in users only. Public: / (landing), /sample, /p/<share_token>, /sign-in, /sign-up.
 * Pack pages and the Excel export are protected too, so a pack id is never a way in;
 * prospects see packs only through share links.
 *
 * Who may sign in is set by the Clerk allowlist. ALLOWED_EMAILS (comma-separated) is a
 * second check on our side, in case the allowlist is ever switched off.
 */
const isAdminPage = createRouteMatcher(["/app(.*)", "/pack(.*)", "/check(.*)"]);
const isAdminApi = createRouteMatcher(["/api/analyze(.*)", "/api/check(.*)", "/api/export(.*)"]);

function allowedEmails(): string[] {
  return (process.env.ALLOWED_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

async function isAllowed(userId: string): Promise<boolean> {
  const allow = allowedEmails();
  if (allow.length === 0) return true;
  const user = await (await clerkClient()).users.getUser(userId);
  return user.emailAddresses.some((e) => e.verification?.status === "verified" && allow.includes(e.emailAddress.toLowerCase()));
}

export default clerkMiddleware(async (auth, req) => {
  const api = isAdminApi(req);
  if (!api && !isAdminPage(req)) return;

  const { userId, redirectToSignIn } = await auth();
  if (!userId) {
    return api ? NextResponse.json({ error: "Sign in to use this." }, { status: 401 }) : redirectToSignIn({ returnBackUrl: req.url });
  }
  if (!(await isAllowed(userId))) {
    return api
      ? NextResponse.json({ error: "This account does not have access." }, { status: 403 })
      : new NextResponse("This account does not have access to BidDesk.", { status: 403 });
  }
});

export const config = {
  matcher: [
    // Everything except Next internals and static files (Clerk's recommended matcher).
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
