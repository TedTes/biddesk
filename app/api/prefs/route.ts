import { NextResponse } from "next/server";
import { authServer } from "@/lib/auth/server";
import { savePrefs } from "@/lib/tenderStore";
import { PROVINCES } from "@/lib/tenders";

export const runtime = "nodejs";

/**
 * Saves the signed-in user's Find bids filters: { keywords: string[], provinces: string[], version }.
 * Also the target of navigator.sendBeacon on page unload, so it accepts a JSON body of any type.
 */
export async function POST(req: Request) {
  const userId = await authServer.currentUserId();
  if (!userId) return NextResponse.json({ error: "Sign in to use this." }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { keywords?: unknown; provinces?: unknown; version?: unknown } | null;
  const codes = new Set(PROVINCES.map(([c]) => c));
  const keywords = (Array.isArray(body?.keywords) ? body.keywords : [])
    .filter((k): k is string => typeof k === "string")
    .map((k) => k.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 20);
  const provinces = (Array.isArray(body?.provinces) ? body.provinces : []).filter((p): p is string => typeof p === "string" && codes.has(p));
  const version = typeof body?.version === "number" && Number.isSafeInteger(body.version) && body.version > 0 ? body.version : Date.now();
  const saved = await savePrefs(userId, { keywords: [...new Set(keywords)], provinces: [...new Set(provinces)] }, version);
  return NextResponse.json({ ok: true, saved });
}
