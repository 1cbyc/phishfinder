import axios from 'axios';

interface VirusTotalReport {
  positives: number;
  total: number;
  scanDate?: string;
  /** Set when the check didn't run, so `positives: 0` means nothing. */
  error?: string;
}

/** Returns null when VirusTotal answered but has no record of the link. */
export async function checkVirusTotal(url: string): Promise<VirusTotalReport | null> {
  try {
    const apiKey = process.env.VIRUSTOTAL_API_KEY;
    if (!apiKey) {
      console.warn('VirusTotal API key not configured');
      return { positives: 0, total: 0, error: 'Not configured' };
    }

    // Get the report
    const reportResponse = await axios.post(
      'https://www.virustotal.com/vtapi/v2/url/report',
      new URLSearchParams({
        apikey: apiKey,
        resource: url,
      }),
      {
        timeout: 10000,
      }
    );

    // VirusTotal answers 204 with no body when the API key is over its quota
    if (reportResponse.status === 204) {
      console.warn('VirusTotal quota exceeded');
      return { positives: 0, total: 0, error: 'Quota exceeded' };
    }

    const data = reportResponse.data;
    if (data.response_code === 1) {
      return {
        positives: data.positives || 0,
        total: data.total || 0,
        scanDate: data.scan_date,
      };
    }
    if (data.response_code === 0) return null;
    // -2 means a scan is still queued
    return { positives: 0, total: 0, error: 'Not ready' };
  } catch (error: any) {
    console.error('VirusTotal error:', error.message);
    return { positives: 0, total: 0, error: 'Check failed' };
  }
}
