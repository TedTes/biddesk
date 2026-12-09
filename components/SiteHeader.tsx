/** Public header: logo back to the landing page, no app nav. */
export default function SiteHeader() {
  return (
    <header className="apphead">
      <div className="hwrap">
        <a href="/" className="logo">
          Bid<span>Desk</span>
        </a>
      </div>
    </header>
  );
}
