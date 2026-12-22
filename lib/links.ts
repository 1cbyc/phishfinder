import { parse } from "tldts";

/**
 * Services where anyone can publish a page or shorten a link. One bad link on
 * them says nothing about the rest, so they are never blocked as a whole.
 * Phishing links on them are matched by their full address instead.
 */
const SHARED_HOSTS = new Set([
  // Link shorteners and QR codes
  "bit.ly", "bitly.com", "buff.ly", "clck.ru", "cutt.ly", "cutt.us", "da.gd", "did.li",
  "dub.sh", "goo.gl", "is.gd", "l.ead.me", "lnkd.in", "n9.cl", "ow.ly", "ppt.cc",
  "qr.codes", "qrco.de", "rb.gy", "rebrand.ly", "reurl.cc", "s.id", "shorturl.at",
  "surl.li", "t.co", "t.ly", "tiny.cc", "tinyurl.com", "tr.ee", "u.to", "urlz.fr",
  "v.gd", "x.gd",
  // Link-in-bio pages
  "beacons.ai", "bio.link", "bio.site", "flow.page", "hoo.be", "link.me", "linktr.ee",
  "lnk.bio", "taplink.cc",
  // Forms, documents and site builders
  "canva.com", "docs.google.com", "drive.google.com", "dropbox.com", "form.jotform.com",
  "forms.gle", "forms.office.com", "github.com", "jotform.com", "medium.com", "notion.so",
  "script.google.com", "sites.google.com", "storage.googleapis.com", "typeform.com",
  "wix.com",
  // File gateways
  "dweb.link", "ipfs.io",
  // Messaging and social
  "discord.com", "discord.gg", "facebook.com", "instagram.com", "linkedin.com", "t.me",
  "telegra.ph", "wa.me", "x.com", "youtube.com",
]);

export const normalizeDomain = (domain: string): string =>
  domain.toLowerCase().trim().replace(/^www\./, "").replace(/\.$/, "");

/**
 * Reads what someone typed as a web link. Returns null if it isn't one, so
 * that text which can't be checked never gets a verdict.
 */
export function parseLink(input: string): URL | null {
  const text = input.trim();
  if (!text || text.length > 2048) return null;

  const withScheme = /^https?:\/\//i.test(text) ? text : `http://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }

  const { isIp, domain } = parse(url.hostname, { allowPrivateDomains: false });
  if (!isIp && !domain) return null;
  url.hash = "";
  return url;
}

export const isSharedHost = (hostname: string): boolean => SHARED_HOSTS.has(normalizeDomain(hostname));

/**
 * The names to look up in the domain blocklist: the host itself and each
 * parent, down to the domain someone registered. login.evil.com also checks
 * evil.com, while someone.github.io doesn't check github.io.
 */
export function blockableDomains(hostname: string): string[] {
  const host = normalizeDomain(hostname);
  const { isIp, domain } = parse(host, { allowPrivateDomains: true });
  if (isIp) return [host];
  if (!domain) return [];

  const names: string[] = [];
  for (let name = host; name.length >= domain.length; name = name.slice(name.indexOf(".") + 1)) {
    if (!SHARED_HOSTS.has(name)) names.push(name);
    if (name === domain) break;
  }
  return names;
}

/** Identifies a link regardless of http or https, "www." and a final slash. */
export function linkKey(url: URL): string {
  const port = url.port ? `:${url.port}` : "";
  return `${normalizeDomain(url.hostname)}${port}${url.pathname.replace(/\/+$/, "")}${url.search}`;
}
