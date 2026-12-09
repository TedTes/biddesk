import { NextResponse } from "next/server";
import { allowedEmails, isAllowedUser, routeAccess } from "@/lib/auth/policy";
import { authServer } from "@/lib/auth/server";

/** Applies the access rules in lib/auth/policy.ts through the active auth provider. */
export default authServer.middleware(async (session, req) => {
  const access = routeAccess(req.nextUrl.pathname);
  if (access === "public") return;

  if (!session.userId) {
    return access === "api" ? NextResponse.json({ error: "Sign in to use this." }, { status: 401 }) : session.signInRedirect(req.url);
  }

  const allow = allowedEmails();
  if (allow.length > 0 && !isAllowedUser(await session.getUser(), allow)) {
    return access === "api"
      ? NextResponse.json({ error: "This account does not have access." }, { status: 403 })
      : new NextResponse("This account does not have access to BidDesk.", { status: 403 });
  }
});

export const config = {
  matcher: [
    // Everything except Next internals and static files, so auth providers can keep sessions fresh.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
