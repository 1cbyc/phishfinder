import { parse } from "tldts";
import { readLink, type LinkReading } from "./readLink.ts";

/** The most links one batch can hold. */
export const MAX_BATCH = 50;

/** Reads one word of a text as a link, but only if it was clearly meant as one. */
function readWord(word: string): LinkReading | null {
  const text = word.replace(/^[("'“‘[{*_]+|[)"'”’\]}*_.,;:!?…]+$/g, "");
  if (/^https?:\/\//i.test(text)) return readLink(text);
  // An email address isn't a link, and neither is "e.g" or "report.pdf"
  if (/^[^/]*@/.test(text)) return null;
  const host = text.split(/[/?#:]/)[0];
  return parse(host).isIcann ? readLink(text) : null;
}

/** Picks the links out of a pasted list or message, in order, without repeats. */
export function findLinks(text: string): LinkReading[] {
  const words = text
    .split(/[\s<>"|]+/)
    // Commas are allowed inside a full link, but split a list like "a.com,b.com"
    .flatMap((word) => word.split(word.includes("/") ? /,(?=https?:\/\/)/i : ","));

  const links = new Map<string, LinkReading>();
  for (const word of words) {
    const link = readWord(word);
    if (link && !links.has(link.url)) links.set(link.url, link);
  }
  return [...links.values()];
}
