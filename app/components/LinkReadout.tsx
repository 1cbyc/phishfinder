import { useState, type CSSProperties } from "react";
import type { LinkReading } from "@/lib/readLink";

const MAX_TAIL = 140;

/** Shows the site a link really leads to, large, then the full link with the rest dimmed. */
export default function LinkReadout({ label, link }: { label: string; link: LinkReading }) {
  const [expandedUrl, setExpandedUrl] = useState<string | null>(null);
  const isCut = link.after.length > MAX_TAIL && expandedUrl !== link.url;
  const tail = isCut ? `${link.after.slice(0, MAX_TAIL)}…` : link.after;

  return (
    <div>
      <p className="text-lg text-white/80">{label}</p>
      <p className="site-name" style={{ "--chars": link.site.length } as CSSProperties}>
        {link.site}
      </p>
      <p className="mt-4 break-all font-mono text-base leading-relaxed text-white/75 sm:text-lg">
        {link.before}
        <strong className="font-bold text-white underline decoration-2 underline-offset-4">
          {link.site}
        </strong>
        {tail}
      </p>
      {isCut && (
        <button type="button" className="link mt-2 text-lg" onClick={() => setExpandedUrl(link.url)}>
          Show the whole link
        </button>
      )}
      {link.notes.map((note) => (
        <p key={note} className="mt-4 max-w-[60ch] text-lg">
          {note}
        </p>
      ))}
    </div>
  );
}
