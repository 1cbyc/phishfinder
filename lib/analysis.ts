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

export type Tone = "idle" | "safe" | "suspicious" | "malicious";

export function toneOf(verdict: string): Tone {
  const v = verdict.toLowerCase();
  return v === "safe" || v === "suspicious" || v === "malicious" ? v : "idle";
}
