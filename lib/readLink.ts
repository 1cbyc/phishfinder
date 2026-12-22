import { parse } from "tldts";

export interface LinkReading {
  url: string;
  site: string;
  before: string;
  after: string;
  notes: string[];
}

const DECOY = /(?:^|\.)([a-z0-9-]+\.(?:com|net|org|gov|edu))(?:\.|$)/;

const HOSTNAME = /^(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.?$/;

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
  if (!isIp && (!HOSTNAME.test(host) || host.replace(/\.$/, "").length > 253)) return null;

  const site = domain ?? host;
  const user = parsed.username || parsed.password
    ? `${parsed.username}${parsed.password ? `:${parsed.password}` : ""}@`
    : "";
  const path = parsed.pathname + parsed.search + parsed.hash;

  const notes: string[] = [];
  if (user) {
    notes.push(
      `Everything before the @ is a sign-in name, not the site. It doesn’t change where the link goes.`,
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
