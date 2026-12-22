import { parse } from "tldts";
import { readLink, type LinkReading } from "./readLink.ts";

/** The most links one batch can hold. */
export const MAX_BATCH = 50;

/** Reads one word of a text as a link, but only if it was clearly meant as one. */
function readWord(word: string): LinkReading | null {
  const text = word
    .replace(/^[("'“‘[{*_]+|[)"'”’\]}*_.,;:!?…]+$/g, "")
    .replace(/^https?:\/\/\[[^\]]*$/i, "$&]"); // the bracket that ends an IPv6 address
  if (/^https?:\/\//i.test(text)) return readLink(text);
  // An email address isn't a link, and neither is "e.g" or "report.pdf"
  if (/^[^/]*@/.test(text)) return null;
  const host = text.split(/[/?#:]/)[0];
  const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  return isIpv4 || parse(host).isIcann ? readLink(text) : null;
}

/** Picks the links out of a pasted list or message, in order, without repeats. */
export function findLinks(text: string): LinkReading[] {
  const words = text
    // "](" sits between the text and the address of a Markdown link
    .split(/[\s<>"|]+|\]\(/)
    // Commas are allowed inside a full link, but split a list like "a.com,b.com"
    .flatMap((word) => word.split(word.includes("/") ? /,(?=https?:\/\/)/i : ","));

  const links = new Map<string, LinkReading>();
  for (const word of words) {
    const link = readWord(word);
    if (!link) continue;
    // "a.com" and "http://a.com/#top" are the same link to the scanner
    const key = new URL(link.url).href.replace(/#.*/, "");
    if (!links.has(key)) links.set(key, link);
  }
  return [...links.values()];
}
