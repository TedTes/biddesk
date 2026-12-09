/** Public pages bring their own top bar: SiteHeader on sign-in, the pack bar on /p. */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
