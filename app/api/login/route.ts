import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_DAYS, checkPassword, createSession } from "@/lib/auth";

export const runtime = "nodejs";

/** Only same-site paths, so ?next= cannot send people to another site. */
function safeNext(v: unknown): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/app";
}

export async function POST(req: Request) {
  const form = await req.formData();
  const next = safeNext(form.get("next"));
  const back = (err: string) =>
    NextResponse.redirect(new URL(`/login?error=${err}&next=${encodeURIComponent(next)}`, req.url), 303);

  if (!process.env.ADMIN_PASSWORD) return back("unset");
  if (!(await checkPassword(String(form.get("password") || "")))) return back("wrong");

  const res = NextResponse.redirect(new URL(next, req.url), 303);
  res.cookies.set(SESSION_COOKIE, await createSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
  return res;
}
