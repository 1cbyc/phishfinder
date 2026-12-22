import Bobber from "./components/Bobber";
import Checker from "./components/Checker";
import { reportHref } from "@/lib/reportHref";

const checks = [
  {
    name: "Reports from people",
    detail: "Links other people have already reported to PhishFinder.",
  },
  {
    name: "Blocklists",
    detail: "Known bad sites collected from MetaMask, PhishFort, URLhaus and OpenPhish.",
  },
  {
    name: "Google Safe Browsing",
    detail: "Google’s own record of phishing, malware and unwanted software.",
  },
  {
    name: "VirusTotal",
    detail:
      "Results from dozens of security scanners. One to five flags is suspicious, more than five is malicious.",
  },
];

function Sky() {
  return (
    <div className="wrap">
      <header className="flex items-center gap-8 pt-6 sm:pt-8">
        <a href="/" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
          <Bobber className="h-9 w-auto" />
          PhishFinder
        </a>
        <a href="#checks" className="link">
          How it checks
        </a>
      </header>
      <div className="pb-24 pt-16 sm:pb-32 sm:pt-24">
        <h1 className="max-w-[13ch] text-balance text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl lg:text-[5.5rem]">
          See what’s under a link before you open it.
        </h1>
        <p className="mt-6 max-w-[46ch] pr-16 text-xl leading-relaxed sm:pr-0">
          Paste it here to see which site it really leads to, and whether that link is known for
          phishing or malware.
        </p>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <Checker sky={<Sky />}>
      <section id="checks" className="deeper-1 py-20 sm:py-28">
        <div className="wrap">
          <h2 className="heading">Four checks, in this order</h2>
          <ol className="mt-10 grid gap-x-16 gap-y-10 sm:grid-cols-2">
            {checks.map((check, i) => (
              <li key={check.name}>
                <h3 className="text-2xl font-bold">
                  {i + 1}. {check.name}
                </h3>
                <p className="mt-2 max-w-[44ch] text-lg leading-relaxed text-white/85">
                  {check.detail}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-12 max-w-[62ch] text-lg leading-relaxed text-white/85">
            A match in the first two settles it, so the check stops there. Answers from Google and
            VirusTotal are saved for 24 hours, along with the link you checked.
          </p>
        </div>
      </section>

      <section className="deeper-2 py-20 sm:py-28">
        <div className="wrap grid gap-16 lg:grid-cols-[3fr_2fr]">
          <div>
            <h2 className="heading">Already opened a bad link?</h2>
            <ul className="mt-8 max-w-[56ch] space-y-5 text-lg leading-relaxed">
              <li>
                <strong>Typed a password?</strong> Go to the real site yourself and change it there,
                and anywhere else you use it.
              </li>
              <li>
                <strong>Entered card details?</strong> Call the number on the back of your card.
              </li>
              <li>
                <strong>Downloaded something?</strong> Delete it without opening it, then run a
                virus scan.
              </li>
            </ul>
          </div>
          <div>
            <h2 className="heading">Found a new one?</h2>
            <p className="mt-8 max-w-[40ch] text-lg leading-relaxed">
              Send it over so the next person gets a warning.
            </p>
            <a href={reportHref()} className="button-light mt-6">
              Report a link by email
            </a>
          </div>
        </div>
      </section>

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
              href="https://github.com/1cbyc/phishfinder.pro"
              target="_blank"
              rel="noopener noreferrer"
            >
              Source code
            </a>
          </nav>
        </div>
      </footer>
    </Checker>
  );
}
