"use client";

import { useEffect, useRef, useState } from "react";
import { toneOf, type AnalysisResult, type Tone } from "@/lib/analysis";
import { clearHistory, readHistory, removeFromHistory, type HistoryEntry } from "@/lib/history";
import ResultRow from "./ResultRow";

const VERDICTS: Record<Tone, string> = {
  malicious: "Don’t open",
  suspicious: "Be careful",
  safe: "No known threats",
  idle: "No verdict",
};

const when = (time: string) =>
  new Date(time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function HistoryList() {
  // null until the browser's storage has been read, which the server can't do
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [confirming, setConfirming] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const removed = useRef(new Set<string>());

  useEffect(() => {
    const load = () => {
      const saved = readHistory();
      saved.forEach((entry) => removed.current.delete(entry.result.url));
      setEntries(saved);
    };
    load();
    window.addEventListener("storage", load); // changed in another tab
    return () => window.removeEventListener("storage", load);
  }, []);

  if (!entries) return null;

  const update = (result: AnalysisResult) => {
    // The check was still running when the link was removed, and saved it again
    if (removed.current.has(result.url)) return removeFromHistory(result.url);
    // Kept in place, so the row doesn't jump away from the person who clicked it
    setEntries(
      (current) =>
        current?.map((entry) =>
          entry.result.url === result.url ? { checkedAt: new Date().toISOString(), result } : entry,
        ) ?? null,
    );
  };

  const remove = (url: string) => {
    removed.current.add(url);
    removeFromHistory(url);
    setEntries((current) => current?.filter((entry) => entry.result.url !== url) ?? null);
    headingRef.current?.focus();
  };

  const clear = () => {
    entries.forEach((entry) => removed.current.add(entry.result.url));
    clearHistory();
    setEntries([]);
    setConfirming(false);
    headingRef.current?.focus();
  };

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-10 gap-y-3">
        <h2 ref={headingRef} tabIndex={-1} className="heading outline-none">
          {entries.length === 0
            ? "Nothing here yet"
            : `${entries.length} ${entries.length === 1 ? "link" : "links"}`}
        </h2>
        {entries.length > 0 &&
          (confirming ? (
            <p className="flex flex-wrap gap-x-6 gap-y-2 text-lg">
              Delete the whole list?
              <button type="button" className="link font-bold" onClick={clear}>
                Delete it
              </button>
              <button type="button" className="link" onClick={() => setConfirming(false)} autoFocus>
                Keep it
              </button>
            </p>
          ) : (
            <button type="button" className="link text-lg" onClick={() => setConfirming(true)}>
              Clear history
            </button>
          ))}
      </div>

      {entries.length === 0 ? (
        <p className="mt-4 max-w-[58ch] text-xl leading-relaxed">
          Links you check in this browser will show up here.
        </p>
      ) : (
        <ul className="mt-8 divide-y divide-white/25 border-y border-white/25">
          {entries.map(({ checkedAt, result }) => (
            <ResultRow
              key={result.url}
              result={result}
              onChange={update}
              onRemove={() => remove(result.url)}
              canRepeat
              heading={
                <p>
                  <strong>{VERDICTS[toneOf(result.verdict)]}</strong>
                  <span className="text-white/80">, {when(checkedAt)}</span>
                </p>
              }
            />
          ))}
        </ul>
      )}
    </>
  );
}
