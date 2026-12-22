import type { ReactNode } from "react";
import type { AnalysisResult } from "@/lib/analysis";
import { toneOf } from "@/lib/analysis";
import { reportHref } from "@/lib/reportHref";

const WORDS = {
  safe: {
    title: "No known threats.",
    advice:
      "None of the sources we heard from flagged this link. New scams can take a while to get listed, so still check the name below is the site you expected.",
  },
  suspicious: {
    title: "Be careful with this one.",
    advice:
      "A few security scanners flagged this link. Don’t sign in or pay on it unless you can confirm it another way.",
  },
  malicious: {
    title: "Don’t open this link.",
    advice: "It is on record as dangerous. Delete the message it came in.",
  },
  idle: {
    title: "We couldn’t reach a verdict.",
    advice: "Treat the link as unsafe for now and try again later.",
  },
};

const ONE_FLAG_ADVICE =
  "One VirusTotal scanner flagged this link and no other source we heard from did. That is often a false alarm, but a new scam can start out the same way, so check the name below is the site you expected.";

const THREATS: Record<string, string> = {
  SOCIAL_ENGINEERING: "phishing",
  MALWARE: "malware",
  UNWANTED_SOFTWARE: "unwanted software",
};

function Check({ name, flagged, children }: { name: string; flagged?: boolean; children: ReactNode }) {
  return (
    <div className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[14rem_1fr]">
      <dt className="text-white/80">{name}</dt>
      <dd className={flagged ? "font-bold" : undefined}>{children}</dd>
    </div>
  );
}

/** One tick per VirusTotal scanner; the ones that flagged the link stand up. */
function ScannerTicks({ positives, total }: { positives: number; total: number }) {
  return (
    <div className="mt-3 flex h-7 max-w-lg items-end gap-[2px]" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`max-w-1 flex-1 ${i < positives ? "h-full bg-white" : "h-2 bg-white/40"}`}
        />
      ))}
    </div>
  );
}

function when(result: AnalysisResult) {
  const time = new Date(result.scannedAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return result.source === "cache" ? `Saved result from ${time}` : `Checked ${time}`;
}

interface VerdictProps {
  result: AnalysisResult;
  /** The link readout, shown between the verdict and the evidence. */
  children: ReactNode;
}

export default function Verdict({ result, children }: VerdictProps) {
  const tone = toneOf(result.verdict);
  const { title, advice } = WORDS[tone];
  const { googleSafeBrowsing: google, virusTotal: vt, internalBlock } = result.report;
  const oneFlag = tone === "safe" && vt?.positives === 1;
  const reported = internalBlock?.source === "User Submission";
  const blocklists = internalBlock?.source.match(/^Blocklist \((.*)\)$/)?.[1];
  const skipped = "Not needed, the link was already on record";
  const threats = google?.threatTypes?.map((t) => THREATS[t] ?? t.toLowerCase()) ?? [];

  return (
    <div>
      <h2
        id="verdict"
        tabIndex={-1}
        className="text-balance text-5xl font-extrabold leading-[1.02] tracking-tight outline-none sm:text-7xl"
      >
        {title}
      </h2>
      <p className="mt-5 max-w-[58ch] text-xl leading-relaxed">{oneFlag ? ONE_FLAG_ADVICE : advice}</p>

      <div className="mt-12">{children}</div>

      <dl className="mt-14 divide-y divide-white/25 border-y border-white/25 text-lg">
        <Check name="Reports from people" flagged={reported}>
          {reported ? "On our list of reported links" : "Not on our list"}
        </Check>
        <Check name="Blocklists" flagged={!!internalBlock && !reported}>
          {internalBlock
            ? reported
              ? skipped
              : `Listed by ${blocklists ?? internalBlock.source}`
            : "Not listed"}
        </Check>
        <Check name="Google Safe Browsing" flagged={!google?.error && google?.isMalicious}>
          {internalBlock
            ? skipped
            : !google || google.error
              ? "No answer from Google this time"
              : google.isMalicious
                ? `Flagged${threats.length ? ` for ${Array.from(new Set(threats)).join(", ")}` : ""}`
                : "Not flagged"}
        </Check>
        <Check name="VirusTotal" flagged={!!vt && !vt.error && vt.positives > 0}>
          {internalBlock ? (
            skipped
          ) : vt?.error ? (
            "No answer from VirusTotal this time"
          ) : !vt?.total ? (
            "No result for this link"
          ) : (
            <>
              {vt.positives === 0
                ? `None of ${vt.total} scanners flagged it`
                : `${vt.positives} of ${vt.total} scanners flagged it`}
              <ScannerTicks positives={vt.positives} total={vt.total} />
            </>
          )}
        </Check>
      </dl>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
        <p className="text-white/80">{when(result)}</p>
        {tone !== "malicious" && (
          <a href={reportHref(result.url)} className="link">
            Think it’s phishing? Report it by email
          </a>
        )}
      </div>
    </div>
  );
}
