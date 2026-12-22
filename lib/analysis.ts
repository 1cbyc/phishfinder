export interface AnalysisResult {
  url: string;
  verdict: string;
  source: string; // 'cache', 'live', 'User Submission' or 'Blocklist (...)'
  scannedAt: string;
  report: {
    googleSafeBrowsing?: {
      isMalicious: boolean;
      threatTypes?: string[];
      error?: string;
    } | null;
    // null when VirusTotal has no record of the link, or could not be reached
    virusTotal?: {
      positives: number;
      total: number;
      error?: string;
    } | null;
    internalBlock?: {
      isMalicious: boolean;
      source: string;
    };
  };
}

/** One link's answer from the batch endpoint. */
export type BatchItem =
  | { input: string; result: AnalysisResult; error?: undefined }
  | { input: string; result?: undefined; error: string };

export type Tone = "idle" | "safe" | "suspicious" | "malicious";

export function toneOf(verdict: string): Tone {
  const v = verdict.toLowerCase();
  return v === "safe" || v === "suspicious" || v === "malicious" ? v : "idle";
}

const THREATS: Record<string, string> = {
  SOCIAL_ENGINEERING: "phishing",
  MALWARE: "malware",
  UNWANTED_SOFTWARE: "unwanted software",
};

/** What Google found, in plain words, such as "phishing, malware". */
export const threatNames = (types: string[] = []): string =>
  [...new Set(types.map((type) => THREATS[type] ?? type.toLowerCase()))].join(", ");

export const blocklistNames = (source: string): string =>
  source.match(/^Blocklist \((.*)\)$/)?.[1] ?? source;

/** The `error` on a VirusTotal report that was left out on purpose. */
export const NOT_ASKED = "Not asked";

/** True when VirusTotal could still change this verdict. */
export const needsFullCheck = ({ verdict, report }: AnalysisResult): boolean =>
  toneOf(verdict) !== "malicious" && !!report.virusTotal?.error;

/** The main reason for a verdict, in one line. */
export function reasonFor({ report }: AnalysisResult): string {
  const { googleSafeBrowsing: google, virusTotal: vt, internalBlock } = report;
  if (internalBlock) {
    return internalBlock.source === "User Submission"
      ? "On our list of reported links"
      : `Listed by ${blocklistNames(internalBlock.source)}`;
  }
  if (google?.isMalicious) {
    const threats = threatNames(google.threatTypes);
    return `Flagged by Google${threats ? ` for ${threats}` : ""}`;
  }
  if (vt?.total) {
    const found = `${vt.positives || "None"} of ${vt.total} VirusTotal scanners flagged it`;
    return vt.positives === 1 ? `${found}, which is often a false alarm` : found;
  }
  const vtAnswer = !vt?.error
    ? "has no result for it"
    : vt.error === NOT_ASKED
      ? "hasn’t been asked"
      : "didn’t answer";
  return !google || google.error
    ? `Not on a blocklist. Google didn’t answer and VirusTotal ${vtAnswer}.`
    : `Not on a blocklist or flagged by Google. VirusTotal ${vtAnswer}.`;
}
