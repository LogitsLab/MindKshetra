/**
 * IndexNow: tells Bing, Yandex, Naver and Seznam that a URL changed, instead
 * of waiting for the next crawl. Participating engines share submissions, so
 * one POST to the neutral endpoint reaches all of them. Copilot answers from
 * the Bing index, so this is also how a new verse of the day reaches it.
 *
 * Ownership is proved by the key file at the site root
 * (public/<INDEXNOW_KEY>.txt, containing exactly the key). The key is public
 * by design: anyone can read the file, and it only lets a caller say "please
 * recrawl this URL on mindkshetra.in". Rotating it means a new file and a
 * new constant here; test/indexnow.test.ts fails if they drift apart.
 *
 * Only the production deployment submits. A dev or preview host would ask
 * engines to crawl URLs that are noindexed, and IndexNow rejects URLs whose
 * host does not match the key's host anyway.
 */

import { absoluteUrl, configuredSiteOrigin, isProductionHost } from "@/lib/site";

export const INDEXNOW_KEY = "717d35643765de4f55af2c77db438110";
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
/** Protocol limit per POST. */
export const INDEXNOW_MAX_URLS = 10_000;

/**
 * Pages whose content changes every day (verse of the day rolls over at IST
 * midnight; Panchang is per day). The daily cron submits exactly these.
 * Each has a Hindi twin under /hi (lib/i18n-routes.ts), which changes with it.
 */
export const DAILY_INDEXNOW_PATHS: readonly string[] = [
  "/",
  "/verse-of-the-day",
  "/panchang",
  "/hi",
  "/hi/verse-of-the-day",
  "/hi/panchang",
];

export type IndexNowPayload = {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
};

export type IndexNowBatch = {
  urls: number;
  /** HTTP status from IndexNow; null when the request itself failed. */
  status: number | null;
  error?: string;
};

export type IndexNowResult = {
  /** True when nothing failed (a skip is not a failure). */
  ok: boolean;
  /** Why nothing was sent. */
  skipped?: "not-production" | "no-urls";
  urls: number;
  batches: IndexNowBatch[];
};

/**
 * `configuredSiteOrigin()` falls back to the brand domain whenever
 * NEXT_PUBLIC_SITE_URL is unset — which is also true on a laptop and in
 * tests. So the canonical origin alone cannot tell production from local
 * dev; VERCEL_ENV is set by the platform and is "production" only on the
 * production deployment (mind-dev is a preview).
 */
export function indexNowEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  if (env.VERCEL_ENV !== "production") return false;
  try {
    return isProductionHost(new URL(configuredSiteOrigin()).hostname);
  } catch {
    return false;
  }
}

/** Site paths → IndexNow request bodies, deduplicated, ≤ 10,000 URLs each. */
export function indexNowPayloads(paths: readonly string[]): IndexNowPayload[] {
  const urls = Array.from(
    new Set(paths.map((p) => p.trim()).filter(Boolean).map((p) => absoluteUrl(p)))
  );
  const host = new URL(configuredSiteOrigin()).host;
  const keyLocation = absoluteUrl(`/${INDEXNOW_KEY}.txt`);
  const payloads: IndexNowPayload[] = [];
  for (let i = 0; i < urls.length; i += INDEXNOW_MAX_URLS) {
    payloads.push({
      host,
      key: INDEXNOW_KEY,
      keyLocation,
      urlList: urls.slice(i, i + INDEXNOW_MAX_URLS),
    });
  }
  return payloads;
}

/**
 * Submit site paths ("/sloka/94") to IndexNow. A no-op off production.
 * Never throws: a failed ping must not fail the caller, since the pages are
 * crawled on their own schedule regardless. 200 and 202 (key still being
 * verified) both count as accepted.
 */
export async function submitToIndexNow(
  paths: readonly string[]
): Promise<IndexNowResult> {
  try {
    if (!indexNowEnabled()) {
      return { ok: true, skipped: "not-production", urls: 0, batches: [] };
    }
    const payloads = indexNowPayloads(paths);
    if (payloads.length === 0) {
      return { ok: true, skipped: "no-urls", urls: 0, batches: [] };
    }

    const batches: IndexNowBatch[] = [];
    for (const payload of payloads) {
      const urls = payload.urlList.length;
      try {
        const res = await fetch(INDEXNOW_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(15_000),
        });
        batches.push(
          res.ok
            ? { urls, status: res.status }
            : { urls, status: res.status, error: res.statusText || "rejected" }
        );
      } catch (err) {
        batches.push({
          urls,
          status: null,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const result: IndexNowResult = {
      ok: batches.every((b) => b.status !== null && b.status >= 200 && b.status < 300),
      urls: batches.reduce((sum, b) => sum + b.urls, 0),
      batches,
    };
    const log = result.ok ? console.info : console.warn;
    log("[indexnow]", {
      urls: result.urls,
      statuses: batches.map((b) => b.status),
      ...(result.ok ? {} : { errors: batches.map((b) => b.error).filter(Boolean) }),
    });
    return result;
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.warn("[indexnow]", error);
    return { ok: false, urls: 0, batches: [{ urls: 0, status: null, error }] };
  }
}
