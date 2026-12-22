import { parse } from "tldts";
import { readLink, type LinkReading } from "./readLink.ts";

export const MAX_BATCH = 50;

function readWord(word: string): LinkReading | null {
  const text = word
    .replace(/^[("'“‘[{*_]+|[)"'”’\]}*_.,;:!?…]+$/g, "")
    .replace(/^https?:\/\/\[[^\]]*$/i, "$&]");
  if (/^https?:\/\//i.test(text)) return readLink(text);
  if (/^[^/]*@/.test(text)) return null;
  const host = text.split(/[/?#:]/)[0];
  const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  return isIpv4 || parse(host).isIcann ? readLink(text) : null;
}

export function findLinks(text: string): LinkReading[] {
  const words = text
    .split(/[\s<>"|]+|\]\(/)
    .flatMap((word) => word.split(word.includes("/") ? /,(?=https?:\/\/)/i : ","));

  const links = new Map<string, LinkReading>();
  for (const word of words) {
    const link = readWord(word);
    if (!link) continue;
    const key = new URL(link.url).href.replace(/#.*/, "");
    if (!links.has(key)) links.set(key, link);
  }
  return [...links.values()];
}
