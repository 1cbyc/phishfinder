import { parse } from "tldts";

const SHARED_HOSTS = new Set([
  "bit.ly", "bitly.com", "buff.ly", "clck.ru", "cutt.ly", "cutt.us", "da.gd", "did.li",
  "dub.sh", "goo.gl", "is.gd", "l.ead.me", "lnkd.in", "n9.cl", "ow.ly", "ppt.cc",
  "qr.codes", "qrco.de", "rb.gy", "rebrand.ly", "reurl.cc", "s.id", "shorturl.at",
  "surl.li", "t.co", "t.ly", "tiny.cc", "tinyurl.com", "tr.ee", "u.to", "urlz.fr",
  "v.gd", "x.gd",
  "beacons.ai", "bio.link", "bio.site", "flow.page", "hoo.be", "link.me", "linktr.ee",
  "lnk.bio", "taplink.cc",
  "canva.com", "docs.google.com", "drive.google.com", "dropbox.com", "form.jotform.com",
  "forms.gle", "forms.office.com", "github.com", "jotform.com", "medium.com", "notion.so",
  "script.google.com", "sites.google.com", "storage.googleapis.com", "typeform.com",
  "wix.com",
  "arweave.net", "dweb.link", "ipfs.io", "name.com", "s3.us-east-005.backblazeb2.com",
  "temporary.site",
  "discord.com", "discord.gg", "facebook.com", "instagram.com", "linkedin.com", "t.me",
  "telegra.ph", "wa.me", "x.com", "youtube.com",
]);

export const normalizeDomain = (domain: string): string =>
  domain.toLowerCase().trim().replace(/^www\./, "").replace(/\.$/, "");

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

export function blockableDomains(hostname: string): string[] {
  const host = normalizeDomain(hostname);
  const { isIp, domain } = parse(host, { allowPrivateDomains: true });
  if (isIp) return [host];
  if (!domain) return [];

  const labels = host.split(".");
  const parents = labels.length - domain.split(".").length;
  return Array.from({ length: Math.max(0, parents) + 1 }, (_, i) => labels.slice(i).join(".")).filter(
    (name) => !SHARED_HOSTS.has(name),
  );
}

export function linkKey(url: URL): string {
  const port = url.port ? `:${url.port}` : "";
  return `${normalizeDomain(url.hostname)}${port}${url.pathname.replace(/\/$/, "")}${url.search}`;
}

const isHomePage = (url: URL): boolean => url.pathname === "/" && !url.search;

export const isPageOnSharedHost = (url: URL): boolean =>
  isSharedHost(url.hostname) && !isHomePage(url);

export function blocklistEntries(url: URL): string[] {
  const domains = blockableDomains(url.hostname);
  return isHomePage(url) ? domains : [...domains, linkKey(url).toLowerCase()];
}

const HOSTS_LINE = /^(?:0\.0\.0\.0|127\.0\.0\.1)\s+([^\s#]+)/;

export function parseHostsFile(data: unknown): string[] {
  if (typeof data !== "string") return [];
  const domains = data.split("\n").flatMap((line) => {
    const name = HOSTS_LINE.exec(line.trim())?.[1];
    const url = name ? parseLink(name) : null;
    return url && !isSharedHost(url.hostname) ? [normalizeDomain(url.hostname)] : [];
  });
  return [...new Set(domains)];
}
