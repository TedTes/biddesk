import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";

/**
 * Admin-only areas. Public: / (landing), /sample, /p/<share_token>, /login.
 * Pack pages and the Excel export are admin-only too, so pack ids are never a way in;
 * prospects see packs only through share links.
 */
export async function middleware(req: NextRequest) {
  if (await verifySession(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Log in to use this." }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/app/:path*", "/pack/:path*", "/check/:path*", "/api/analyze/:path*", "/api/check/:path*", "/api/export/:path*"],
};
