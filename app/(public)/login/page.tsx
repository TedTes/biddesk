import type { Metadata } from "next";

export const metadata: Metadata = { title: "Log in · BidDesk", robots: { index: false } };

const ERRORS: Record<string, string> = {
  wrong: "That password is not right.",
  unset: "No ADMIN_PASSWORD is set on the server, so login is off.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <main className="band">
      <div className="wrap" style={{ maxWidth: 420 }}>
        <h1>Log in</h1>
        <form method="post" action="/api/login" className="card" style={{ display: "grid", gap: 14, marginTop: 16 }}>
          <input type="hidden" name="next" value={next || "/app"} />
          <div>
            <label htmlFor="password" style={{ fontWeight: 700, display: "block", marginBottom: 6 }}>Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus style={{ width: "100%" }} />
          </div>
          {error && <div className="err">{ERRORS[error] ?? "Could not log in."}</div>}
          <div><button className="btn" type="submit">Log in</button></div>
        </form>
      </div>
    </main>
  );
}
