import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as cronGET } from "@/app/api/cron/indexnow/route";
import {
  DAILY_INDEXNOW_PATHS,
  INDEXNOW_ENDPOINT,
  INDEXNOW_KEY,
  INDEXNOW_MAX_URLS,
  indexNowEnabled,
  submitToIndexNow,
} from "@/lib/indexnow";
import { middleware } from "@/middleware";

/**
 * IndexNow pings must leave production only, never dev or a laptop (where
 * the canonical origin also falls back to the brand domain), and a failed
 * ping must never throw into the cron. fetch is always mocked here.
 */
const ENV_KEYS = ["VERCEL_ENV", "NEXT_PUBLIC_SITE_URL", "CRON_SECRET"] as const;
const saved: Record<string, string | undefined> = {};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function sentBodies() {
  return fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init.body)));
}

describe("IndexNow key file", () => {
  it("is the only key file in public/ and holds exactly the key", () => {
    expect(INDEXNOW_KEY).toMatch(/^[0-9a-f]{32}$/);
    const publicDir = path.resolve(__dirname, "../public");
    const keyFiles = readdirSync(publicDir).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
    expect(keyFiles).toEqual([`${INDEXNOW_KEY}.txt`]);
    expect(readFileSync(path.join(publicDir, keyFiles[0]), "utf8")).toBe(INDEXNOW_KEY);
  });

  it("passes through middleware untouched on the production host", async () => {
    const res = await middleware(
      new NextRequest(`http://localhost:3000/${INDEXNOW_KEY}.txt`, {
        headers: { host: "mindkshetra.in" },
      })
    );
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-robots-tag")).toBeNull();
  });
});

describe("indexNowEnabled", () => {
  it("is off unless the production deployment serves the production origin", () => {
    expect(indexNowEnabled({})).toBe(false);
    expect(indexNowEnabled({ VERCEL_ENV: "preview" })).toBe(false);
    expect(indexNowEnabled({ VERCEL_ENV: "development" })).toBe(false);
    expect(indexNowEnabled({ VERCEL_ENV: "production" })).toBe(true);

    process.env.NEXT_PUBLIC_SITE_URL = "https://mind-dev.logitslab.com";
    expect(indexNowEnabled({ VERCEL_ENV: "production" })).toBe(false);
  });
});

describe("submitToIndexNow", () => {
  it("does nothing off production", async () => {
    const result = await submitToIndexNow(DAILY_INDEXNOW_PATHS);
    expect(result).toMatchObject({ ok: true, skipped: "not-production", urls: 0 });

    process.env.VERCEL_ENV = "production";
    process.env.NEXT_PUBLIC_SITE_URL = "https://mind-dev.logitslab.com";
    expect((await submitToIndexNow(DAILY_INDEXNOW_PATHS)).skipped).toBe("not-production");

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts host, key, keyLocation and absolute URLs as JSON", async () => {
    process.env.VERCEL_ENV = "production";
    const result = await submitToIndexNow(["/verse-of-the-day", "/sloka/94", "/sloka/94"]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(INDEXNOW_ENDPOINT);
    expect(INDEXNOW_ENDPOINT).toBe("https://api.indexnow.org/indexnow");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toMatch(/^application\/json/);
    expect(sentBodies()[0]).toEqual({
      host: "mindkshetra.in",
      key: INDEXNOW_KEY,
      keyLocation: `https://mindkshetra.in/${INDEXNOW_KEY}.txt`,
      urlList: [
        "https://mindkshetra.in/verse-of-the-day",
        "https://mindkshetra.in/sloka/94",
      ],
    });
    expect(result).toEqual({ ok: true, urls: 2, batches: [{ urls: 2, status: 200 }] });
  });

  it("chunks at 10,000 URLs per request", async () => {
    process.env.VERCEL_ENV = "production";
    const paths = Array.from({ length: INDEXNOW_MAX_URLS + 1 }, (_, i) => `/p/${i}`);
    const result = await submitToIndexNow(paths);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sentBodies().map((b) => b.urlList.length)).toEqual([INDEXNOW_MAX_URLS, 1]);
    expect(result.urls).toBe(INDEXNOW_MAX_URLS + 1);
  });

  it("skips an empty list without a request", async () => {
    process.env.VERCEL_ENV = "production";
    expect((await submitToIndexNow(["", "  "])).skipped).toBe("no-urls");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never throws: network errors and rejections come back as results", async () => {
    process.env.VERCEL_ENV = "production";

    fetchMock.mockRejectedValueOnce(new Error("socket hang up"));
    const failed = await submitToIndexNow(["/"]);
    expect(failed.ok).toBe(false);
    expect(failed.batches[0]).toMatchObject({ status: null, error: "socket hang up" });

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));
    const rejected = await submitToIndexNow(["/"]);
    expect(rejected.ok).toBe(false);
    expect(rejected.batches[0].status).toBe(403);

    // 202: accepted while IndexNow is still verifying the key.
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 202 }));
    expect((await submitToIndexNow(["/"])).ok).toBe(true);
  });
});

describe("daily IndexNow cron", () => {
  it("submits the daily pages and their Hindi twins", () => {
    expect(DAILY_INDEXNOW_PATHS).toEqual([
      "/",
      "/verse-of-the-day",
      "/panchang",
      "/hi",
      "/hi/verse-of-the-day",
      "/hi/panchang",
    ]);
  });

  it("is scheduled for 01:10 IST in vercel.json", () => {
    const config = JSON.parse(
      readFileSync(path.resolve(__dirname, "../vercel.json"), "utf8")
    ) as { crons: { path: string; schedule: string }[] };
    expect(config.crons).toContainEqual({
      path: "/api/cron/indexnow",
      schedule: "40 19 * * *",
    });
  });

  it("rejects calls without the cron secret", async () => {
    const url = "https://mindkshetra.in/api/cron/indexnow";
    expect((await cronGET(new NextRequest(url))).status).toBe(401);

    process.env.CRON_SECRET = "s3cret";
    const wrong = new NextRequest(url, { headers: { authorization: "Bearer nope" } });
    expect((await cronGET(wrong)).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers ok without sending anything off production", async () => {
    process.env.CRON_SECRET = "s3cret";
    const res = await cronGET(
      new NextRequest("https://mind-dev.logitslab.com/api/cron/indexnow", {
        headers: { authorization: "Bearer s3cret" },
      })
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, skipped: "not-production" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("submits the daily paths on production", async () => {
    process.env.CRON_SECRET = "s3cret";
    process.env.VERCEL_ENV = "production";
    const res = await cronGET(
      new NextRequest("https://mindkshetra.in/api/cron/indexnow", {
        headers: { authorization: "Bearer s3cret" },
      })
    );
    expect(res.status).toBe(200);
    expect(sentBodies()[0].urlList).toEqual([
      "https://mindkshetra.in",
      "https://mindkshetra.in/verse-of-the-day",
      "https://mindkshetra.in/panchang",
      "https://mindkshetra.in/hi",
      "https://mindkshetra.in/hi/verse-of-the-day",
      "https://mindkshetra.in/hi/panchang",
    ]);
  });
});
