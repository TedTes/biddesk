/**
 * Single-password admin login. The session cookie is "<expiry>.<hmac>", signed with
 * SESSION_SECRET (or ADMIN_PASSWORD if unset), so changing either logs everyone out.
 * Uses Web Crypto so it runs in both middleware and Node routes.
 */

export const SESSION_COOKIE = "bd_session";
export const SESSION_DAYS = 30;

const enc = new TextEncoder();

function secret(): string | null {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || null;
}

async function hmac(data: string, key: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

function equal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function createSession(now = Date.now()): Promise<string> {
  const s = secret();
  if (!s) throw new Error("ADMIN_PASSWORD is not set");
  const exp = String(now + SESSION_DAYS * 86400_000);
  return `${exp}.${await hmac(exp, s)}`;
}

export async function verifySession(value: string | undefined, now = Date.now()): Promise<boolean> {
  const s = secret();
  if (!s || !value) return false;
  const [exp, sig] = value.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < now) return false;
  return equal(sig, await hmac(exp, s));
}

/** Constant-time password check (compares HMACs so lengths never leak). */
export async function checkPassword(input: string): Promise<boolean> {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return false;
  const key = "biddesk-password-check";
  return equal(await hmac(input, key), await hmac(pw, key));
}
