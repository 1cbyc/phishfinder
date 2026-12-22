"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toneOf, type AnalysisResult, type BatchItem, type Tone } from "@/lib/analysis";
import { CheckError, checkLinks } from "@/lib/checkLinks";
import { findLinks, MAX_BATCH } from "@/lib/linkList";
import PageSky from "./PageSky";
import ResultRow, { LinkLine } from "./ResultRow";
import Scene from "./Scene";

// Worst first, so the links that matter are at the top.
const GROUPS: { tone: Tone; title: string }[] = [
  { tone: "malicious", title: "Don’t open" },
  { tone: "suspicious", title: "Be careful" },
  { tone: "idle", title: "No verdict, so treat as unsafe" },
  { tone: "safe", title: "No known threats" },
];

const toneOfItem = (item: BatchItem): Tone => (item.result ? toneOf(item.result.verdict) : "idle");
const count = (n: number) => `${n} ${n === 1 ? "link" : "links"}`;

export default function BatchChecker({ children }: { children: ReactNode }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState<BatchItem[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const found = useMemo(() => findLinks(text), [text]);
  const links = found.slice(0, MAX_BATCH);
  const groups = GROUPS.map((group) => ({
    ...group,
    items: items?.filter((item) => toneOfItem(item) === group.tone) ?? [],
  })).filter((group) => group.items.length > 0);
  const countOf = (...tones: Tone[]) =>
    items?.filter((item) => tones.includes(toneOfItem(item))).length ?? 0;
  const flagged = countOf("malicious", "suspicious");
  const undecided = countOf("idle");

  const hasResults = items !== null;
  useEffect(() => {
    if (hasResults) headingRef.current?.focus();
  }, [hasResults]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    if (links.length === 0) {
      setError("There are no links in that text. Paste at least one, like example.com/page.");
      inputRef.current?.focus();
      return;
    }
    setIsLoading(true);
    setError(null);
    setItems(null);
    try {
      setItems(await checkLinks(links.map((link) => link.url)));
    } catch (error) {
      if (!(error instanceof CheckError)) throw error;
      setError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const update = (input: string, result: AnalysisResult) =>
    setItems((current) => current?.map((item) => (item.input === input ? { input, result } : item)) ?? null);

  return (
    <Scene
      tone={groups[0]?.tone}
      busy={isLoading}
      sky={
        <PageSky current="/batch" title="Check every link in a message at once.">
          Paste the whole thing, or a list of up to {MAX_BATCH} links. Only the links are sent, not
          the text around them.
        </PageSky>
      }
    >
      <div className="wrap pb-20 sm:pb-28">
        <form onSubmit={handleSubmit} noValidate className="raft raft-tall">
          <label htmlFor="links" className="sr-only">
            Text with links to check
          </label>
          <textarea
            ref={inputRef}
            id="links"
            rows={6}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setItems(null);
              setError(null);
            }}
            readOnly={isLoading}
            aria-invalid={!!error && links.length === 0}
            aria-describedby={error ? "batch-error" : undefined}
            placeholder="Paste a message or a list of links"
          />
          <button type="submit" aria-disabled={isLoading}>
            {isLoading ? "Checking" : links.length ? `Check ${count(links.length)}` : "Check links"}
          </button>
        </form>

        <p role="status" className="sr-only">
          {isLoading ? `Checking ${count(links.length)}` : ""}
        </p>
        {error && (
          <p id="batch-error" role="alert" className="mt-6 max-w-[58ch] text-xl font-bold">
            {error}
          </p>
        )}
        {found.length > MAX_BATCH && (
          <p className="mt-6 max-w-[58ch] text-xl">
            That text has {found.length} links. The first {MAX_BATCH} will be checked.
          </p>
        )}

        {items ? (
          <div className="rise mt-14 sm:mt-20">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="text-balance text-4xl font-extrabold leading-[1.05] tracking-tight outline-none sm:text-6xl"
            >
              {flagged
                ? `${flagged} of ${count(items.length)} flagged.`
                : undecided
                  ? `No verdict on ${undecided} of ${count(items.length)}.`
                  : "None of these are flagged."}
            </h2>
            <p className="mt-5 max-w-[62ch] text-xl leading-relaxed">
              This quick check covers reports, blocklists and Google. VirusTotal allows only a few
              checks a minute, so ask it about the links you’re unsure of.
            </p>
            {groups.map((group) => (
              <section key={group.tone} className="mt-12">
                <h3 className="text-2xl font-bold">
                  {group.title} <span className="font-normal text-white/80">({group.items.length})</span>
                </h3>
                <ul className="mt-3 divide-y divide-white/25 border-y border-white/25">
                  {group.items.map((item) =>
                    item.result ? (
                      <ResultRow
                        key={item.input}
                        result={item.result}
                        onChange={(result) => update(item.input, result)}
                      />
                    ) : (
                      <LinkLine key={item.input} url={item.input}>
                        <p>This couldn’t be read as a web address.</p>
                      </LinkLine>
                    ),
                  )}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          links.length > 0 && (
            <section className="mt-14 sm:mt-20">
              <h2 className="text-2xl font-bold">
                {links.length === 1 ? "This link goes to" : `These ${links.length} links go to`}
              </h2>
              <ul className="mt-3 divide-y divide-white/25 border-y border-white/25">
                {links.map((link) => (
                  <LinkLine key={link.url} url={link.url} />
                ))}
              </ul>
            </section>
          )
        )}
      </div>
      {children}
    </Scene>
  );
}
