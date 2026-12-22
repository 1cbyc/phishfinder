"use client";

import { useState, type ReactNode } from "react";
import { needsFullCheck, reasonFor, type AnalysisResult } from "@/lib/analysis";
import { checkLink, messageFor } from "@/lib/checkLinks";
import { readLink } from "@/lib/readLink";

const MAX_SHOWN = 160;

interface LinkLineProps {
  url: string;
  children?: ReactNode;
  actions?: ReactNode;
}

/** One link in a list: the site it really goes to, then the full address. Never clickable. */
export function LinkLine({ url, children, actions }: LinkLineProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const link = readLink(url);
  const isCut = url.length > MAX_SHOWN && !isExpanded;
  return (
    <li className="grid gap-x-10 gap-y-3 py-5 md:grid-cols-[1fr_minmax(0,24rem)]">
      <div className="min-w-0">
        <p className="break-all font-mono text-xl font-bold sm:text-2xl">{link?.site ?? url}</p>
        <p className="mt-1 break-all font-mono text-base text-white/75">
          {isCut ? `${url.slice(0, MAX_SHOWN)}…` : url}
        </p>
        {isCut && (
          <button type="button" className="link mt-1" onClick={() => setIsExpanded(true)}>
            Show the whole link
          </button>
        )}
        {link?.notes.map((note) => (
          <p key={note} className="mt-2 max-w-[60ch]">
            {note}
          </p>
        ))}
      </div>
      {(children || actions) && (
        <div className="min-w-0 text-lg">
          {children}
          {actions && <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1">{actions}</div>}
        </div>
      )}
    </li>
  );
}

interface ResultRowProps {
  result: AnalysisResult;
  onChange: (result: AnalysisResult) => void;
  /** Shown above the reason, such as the verdict and time in the history. */
  heading?: ReactNode;
  /** Offer another check even when this one was complete. */
  canRepeat?: boolean;
  onRemove?: () => void;
}

export default function ResultRow({ result, onChange, heading, canRepeat, onRemove }: ResultRowProps) {
  const [isChecking, setIsChecking] = useState(false);
  const [message, setMessage] = useState("");
  const partial = needsFullCheck(result);
  const site = readLink(result.url)?.site ?? result.url;

  const recheck = async () => {
    if (isChecking) return;
    setIsChecking(true);
    setMessage("");
    try {
      const updated = await checkLink(result.url);
      onChange(updated);
      setMessage(
        needsFullCheck(updated)
          ? "VirusTotal didn’t answer. It allows only a few checks a minute, so try again shortly."
          : "Checked just now.",
      );
    } catch (error) {
      setMessage(messageFor(error));
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <LinkLine
      url={result.url}
      actions={
        <>
          {(partial || canRepeat) && (
            <button type="button" className="link min-h-8" onClick={recheck} aria-disabled={isChecking}>
              {isChecking ? "Checking" : partial ? "Ask VirusTotal too" : "Check again"}
              <span className="sr-only"> {site}</span>
            </button>
          )}
          {onRemove && (
            <button type="button" className="link min-h-8" onClick={onRemove}>
              Remove<span className="sr-only"> {site}</span>
            </button>
          )}
        </>
      }
    >
      {heading}
      <p>{reasonFor(result)}</p>
      <p role="status" className="font-bold empty:hidden">
        {message}
      </p>
    </LinkLine>
  );
}
