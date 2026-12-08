/** Public pages (share links, demo, login): logo back to the landing page, no app nav. */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="top">
        <a href="/" className="logo">
          Bid<span>Desk</span>
        </a>
      </header>
      {children}
    </>
  );
}
