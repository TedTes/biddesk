import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Each admin page brings its own top bar: the app header, or the pack bar on /pack. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
