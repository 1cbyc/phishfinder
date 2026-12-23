import handler from "./.open-next/worker.js";
import { GET as exportBlocklist } from "./app/api/v1/blocklist/route";

interface Env {
  CRON_SECRET: string;
  WORKER_SELF_REFERENCE: { fetch(request: Request): Promise<Response> };
}

const worker = {
  async fetch(request: Request, env: Env, ctx: unknown): Promise<Response> {
    const url = new URL(request.url);
    if (url.protocol === "http:" && request.headers.has("cf-ray")) {
      url.protocol = "https:";
      return Response.redirect(url.href, 308);
    }

    if (request.method === "GET" && url.pathname === "/api/v1/blocklist") {
      return exportBlocklist(request);
    }
    return handler.fetch(request, env, ctx);
  },

  async scheduled(_event: unknown, env: Env) {
    const request = new Request("https://phishfinder.nsisong.com/api/cron/update-blocklist", {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    const response = await env.WORKER_SELF_REFERENCE.fetch(request);
    const body = await response.text();
    if (!response.ok) {
      throw new Error(`Blocklist update failed (${response.status}): ${body}`);
    }
    const { summary } = JSON.parse(body) as { summary: { error?: string; warning?: string }[] };
    if (summary.some((source) => source.error || source.warning)) {
      throw new Error(`Some blocklist sources failed: ${body}`);
    }
    console.log(body);
  },
};

export default worker;
