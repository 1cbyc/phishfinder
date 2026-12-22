import type { AnalysisResult, BatchItem } from "./analysis";
import { saveToHistory } from "./history";

/** An error whose message is written for the person using the page. */
export class CheckError extends Error {}

async function post<T>(path: string, body: unknown): Promise<T> {
  const failed = new CheckError(
    "The check didn’t go through, so we can’t say if this is safe. Try again in a moment.",
  );
  let response: Response;
  let data: any;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    data = await response.json();
  } catch {
    throw failed;
  }
  if (response.ok) return data;
  // Something the person can act on, such as too many checks
  throw response.status < 500 && typeof data?.error === "string" ? new CheckError(data.error) : failed;
}

/** Runs the full check on one link and adds it to this browser's history. */
export async function checkLink(url: string): Promise<AnalysisResult> {
  const result = await post<AnalysisResult>("/api/v1/analyze", { url });
  saveToHistory([result]);
  return result;
}

/** Runs the quick check on many links and adds them to this browser's history. */
export async function checkLinks(urls: string[]): Promise<BatchItem[]> {
  const { results } = await post<{ results: BatchItem[] }>("/api/v1/analyze/batch", { urls });
  const checked = results.flatMap((item) => (item.result ? [item.result] : []));
  saveToHistory([...new Map(checked.map((result) => [result.url, result])).values()]);
  return results;
}
