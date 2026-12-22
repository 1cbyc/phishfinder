import axios from 'axios';

interface VirusTotalReport {
  positives: number;
  total: number;
  scanDate?: string;
  error?: string;
}

export async function checkVirusTotal(url: string): Promise<VirusTotalReport | null> {
  try {
    const apiKey = process.env.VIRUSTOTAL_API_KEY;
    if (!apiKey) {
      console.warn('VirusTotal API key not configured');
      return { positives: 0, total: 0, error: 'Not configured' };
    }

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
    return { positives: 0, total: 0, error: 'Not ready' };
  } catch (error: any) {
    console.error('VirusTotal error:', error.message);
    return { positives: 0, total: 0, error: 'Check failed' };
  }
}
