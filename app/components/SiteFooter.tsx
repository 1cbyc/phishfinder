export default function SiteFooter() {
  return (
    <footer className="deeper-3 py-10">
      <div className="wrap flex flex-wrap justify-between gap-x-10 gap-y-4">
        <p>© 2023 Isaac Emmanuel</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-3">
          <a className="link" href="https://nsisong.com" target="_blank" rel="noopener noreferrer">
            My portfolio
          </a>
          <a className="link" href="https://nsisonglabs.com" target="_blank" rel="noopener noreferrer">
            My agency
          </a>
          <a
            className="link"
            href="https://github.com/1cbyc/phishfinder"
            target="_blank"
            rel="noopener noreferrer"
          >
            Source code
          </a>
        </nav>
      </div>
    </footer>
  );
}
