import axios from "axios";

interface SafeBrowsingReport {
  isMalicious: boolean;
  threatTypes: string[];
  /** Set when the check didn't run, so `isMalicious: false` means nothing. */
  error?: string;
}

export async function checkGoogleSafeBrowsing(url: string): Promise<SafeBrowsingReport> {
  try {
    const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
    if (!apiKey) {
      console.warn("Google Safe Browsing API key not configured");
      return { isMalicious: false, threatTypes: [], error: "Not configured" };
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
          threatEntries: [{ url }],
        },
      },
      {
        timeout: 10000,
      },
    );

    const matches = response.data.matches || [];
    return {
      isMalicious: matches.length > 0,
      threatTypes: matches.map((m: any) => m.threatType) || [],
    };
  } catch (error: any) {
    console.error("Google Safe Browsing error:", error.message);
    return { isMalicious: false, threatTypes: [], error: "Check failed" };
  }
}
