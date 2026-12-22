import { parse } from "tldts";

export interface LinkReading {
  /** What gets sent to the scanner. */
  url: string;
  /** The part that decides where the link goes, e.g. "account-check.net". */
  site: string;
  /** Everything typed before and after the site, for showing it in context. */
  before: string;
  after: string;
  /** Tricks spotted in the address itself. */
  notes: string[];
}

// A familiar-looking domain used as a subdomain: yourbank.com.account-check.net
const DECOY = /(?:^|\.)([a-z0-9-]+\.(?:com|net|org|gov|edu))(?:\.|$)/;

/**
 * Takes a link apart in the browser, before anything is sent anywhere.
 * Returns null when the text is not a web address.
 */
export function readLink(input: string): LinkReading | null {
  const text = input.trim();
  if (!text || /\s/.test(text)) return null;

  const url = /^https?:\/\//i.test(text)
    ? text.replace(/^https?/i, (scheme) => scheme.toLowerCase())
    : `http://${text}`;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  const host = parsed.hostname;
  const { domain, subdomain, isIp } = parse(host, { allowPrivateDomains: true });
  if (!isIp && !host.includes(".")) return null;

  const site = domain ?? host;
  const user = parsed.username
    ? `${parsed.username}${parsed.password ? `:${parsed.password}` : ""}@`
    : "";
  const path = parsed.pathname + parsed.search + parsed.hash;

  const notes: string[] = [];
  if (user) {
    notes.push(
      `Everything before the @ is ignored by your browser. It is not part of the address.`,
    );
  }
  const decoy = subdomain?.match(DECOY)?.[1];
  if (decoy && decoy !== site) {
    notes.push(
      `The “${decoy}” at the front is only a label. Whoever owns ${site} can write anything there.`,
    );
  }
  if (host.split(".").some((label) => label.startsWith("xn--"))) {
    notes.push(
      `This name uses special characters, which can be made to look like ordinary letters.`,
    );
  }
  if (isIp) {
    notes.push(`This is a bare number instead of a name. Real companies rarely send links like this.`);
  }

  return {
    url,
    site,
    before: `${parsed.protocol}//${user}${subdomain ? `${subdomain}.` : ""}`,
    after: `${parsed.port ? `:${parsed.port}` : ""}${path === "/" ? "" : path}`,
    notes,
  };
}
