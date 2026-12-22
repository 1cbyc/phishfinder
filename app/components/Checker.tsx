"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { AnalysisResult } from "@/lib/analysis";
import { toneOf } from "@/lib/analysis";
import { readLink } from "@/lib/readLink";
import Bobber from "./Bobber";
import LinkReadout from "./LinkReadout";
import Verdict from "./Verdict";

const EXAMPLE = readLink("https://yourbank.com.account-check.example/login")!;

// Taller than it shows, so the back wave can sit higher without leaving a gap.
const WAVE = `M0 40V12${"q60 -14 120 0t120 0".repeat(18)}V40Z`;

function Wave({ className }: { className: string }) {
  return (
    <svg className={`wave ${className}`} viewBox="0 0 4320 40" aria-hidden="true">
      <path d={WAVE} />
    </svg>
  );
}

function Float() {
  return (
    <div className="float">
      <Bobber className="w-full" />
    </div>
  );
}

/**
 * The page is one scene: sky above, water below. The link sits on the
 * waterline and the water takes the colour of the verdict.
 */
export default function Checker({ sky, children }: { sky: ReactNode; children: ReactNode }) {
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [spokenSite, setSpokenSite] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const link = useMemo(() => readLink(text), [text]);
  const scanned = useMemo(() => (result ? readLink(result.url) : null), [result]);
  const tone = result ? toneOf(result.verdict) : "idle";

  useEffect(() => {
    if (!result) return;
    const heading = document.getElementById("verdict");
    heading?.focus({ preventScroll: true });
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (heading && heading.getBoundingClientRect().bottom > window.innerHeight * 0.7) {
      heading.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    }
  }, [result]);

  // Read the site out once typing pauses, not on every keystroke.
  const site = link?.site;
  useEffect(() => {
    setSpokenSite("");
    if (!site) return;
    const timer = setTimeout(() => setSpokenSite(site), 900);
    return () => clearTimeout(timer);
  }, [site]);

  const reset = () => {
    setText("");
    setResult(null);
    setError(null);
    inputRef.current?.focus();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    if (!link) {
      setError("That doesn’t look like a link. Paste the whole address, like example.com/page.");
      inputRef.current?.focus();
      return;
    }
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/v1/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: link.url }),
      });
      const data = await response.json();
      if (response.ok) {
        setResult(data);
      } else if (response.status < 500 && typeof data.error === "string") {
        setError(data.error); // something the person can act on, such as too many checks
      } else {
        throw new Error(`Analyze failed: ${response.status}`);
      }
    } catch {
      setError("The check didn’t go through, so we can’t say if this link is safe. Try again in a moment.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="scene" data-tone={tone} data-busy={isLoading || undefined}>
      <div className="sky">{sky}</div>

      <main className="water">
        <div className="surface" aria-hidden="true">
          <Wave className="wave-back" />
          <Float />
          <Wave className="wave-front" />
        </div>
        <div className="depth" aria-hidden="true">
          <Float />
        </div>

        <div className="relative z-10 flow-root">
          <div className="wrap pb-20 sm:pb-28">
            <form onSubmit={handleSubmit} noValidate className="raft">
              <label htmlFor="url" className="sr-only">
                Link to check
              </label>
              <input
                ref={inputRef}
                id="url"
                type="text"
                inputMode="url"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setResult(null);
                  setError(null);
                }}
                readOnly={isLoading}
                aria-invalid={!!error && !link}
                aria-describedby={error ? "scan-error" : undefined}
                placeholder="Paste a link"
              />
              <button type="submit" aria-disabled={isLoading}>
                {isLoading ? "Checking" : "Check link"}
              </button>
            </form>

            <div role="status" className="sr-only">
              {isLoading
                ? "Checking the link"
                : spokenSite && spokenSite === site && !result
                  ? `This link goes to ${spokenSite}`
                  : ""}
            </div>
            {error && (
              <p id="scan-error" role="alert" className="mt-6 max-w-[58ch] text-xl font-bold">
                {error}
              </p>
            )}

            <div className="readout mt-14 sm:mt-20">
              {result ? (
                <div className="rise">
                  <Verdict result={result}>
                    {scanned && <LinkReadout label="This link goes to" link={scanned} />}
                  </Verdict>
                  <button type="button" onClick={reset} className="button-light mt-12">
                    Check another link
                  </button>
                </div>
              ) : link ? (
                <LinkReadout label="This link goes to" link={link} />
              ) : (
                <LinkReadout label="For example, this link goes to" link={EXAMPLE} />
              )}
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
