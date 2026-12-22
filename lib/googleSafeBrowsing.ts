import axios from "axios";

interface SafeBrowsingReport {
  isMalicious: boolean;
  threatTypes: string[];
  /** Set when the check didn't run, so `isMalicious: false` means nothing. */
  error?: string;
}

/** Checks up to 500 links in one request. Reports come back in the same order. */
export async function checkGoogleSafeBrowsing(urls: string[]): Promise<SafeBrowsingReport[]> {
  const noAnswer = (error: string) =>
    urls.map(() => ({ isMalicious: false, threatTypes: [], error }));
  try {
    const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
    if (!apiKey) {
      console.warn("Google Safe Browsing API key not configured");
      return noAnswer("Not configured");
    }

    const response = await axios.post(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${apiKey}`,
      {
        client: {
          clientId: "phish-detect",
          clientVersion: "1.0",
        },
        threatInfo: {
          threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
          platformTypes: ["ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: urls.map((url) => ({ url })),
        },
      },
      {
        timeout: 10000,
      },
    );

    const matches: { threatType: string; threat?: { url?: string } }[] = response.data.matches || [];
    const reports = urls.map((url) => {
      const own = matches.filter((m) => urls.length === 1 || m.threat?.url === url);
      return { isMalicious: own.length > 0, threatTypes: own.map((m) => m.threatType) };
    });
    // A match that belongs to none of the links means the others can't be trusted as clean
    if (urls.length > 1 && matches.some((m) => !urls.includes(m.threat?.url ?? ""))) {
      return reports.map((r) => (r.isMalicious ? r : { ...r, error: "Check failed" }));
    }
    return reports;
  } catch (error: any) {
    console.error("Google Safe Browsing error:", error.message);
    return noAnswer("Check failed");
  }
}
