const GITHUB_MARK =
  "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";

/** The bottom of the water, where the line from the float at the top ends in a hook. */
export default function SiteFooter() {
  return (
    <footer className="deeper-3 relative overflow-hidden">
      <svg className="hook" viewBox="0 0 48 176" fill="none" aria-hidden="true">
        <path d="M34 0V96" strokeWidth="1.5" />
        <circle cx="34" cy="101" r="5" strokeWidth="3" />
        <path d="M34 106v40a14 14 0 0 1-28 0v-14l9 10" strokeWidth="3.5" />
      </svg>
      <div className="wrap py-14 sm:py-20">
        <p className="max-w-[24ch] text-balance pr-14 text-2xl font-bold leading-snug sm:max-w-none sm:text-3xl">
          Made by{" "}
          <a className="footer-name" href="https://nsisong.com" target="_blank" rel="noopener noreferrer">
            Isaac Emmanuel
          </a>{" "}
          at{" "}
          <a className="footer-name" href="https://nsisonglabs.com" target="_blank" rel="noopener noreferrer">
            Nsisong Labs
          </a>
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-5">
          <a
            href="https://github.com/1cbyc/phishfinder"
            target="_blank"
            rel="noopener noreferrer"
            className="button-light gap-3"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true">
              <path d={GITHUB_MARK} />
            </svg>
            Star on GitHub
          </a>
          <p className="text-white/70">© 2023</p>
        </div>
      </div>
    </footer>
  );
}
