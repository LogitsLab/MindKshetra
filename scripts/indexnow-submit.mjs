#!/usr/bin/env node
/**
 * Submit every URL in the production sitemap to IndexNow (Bing, Yandex,
 * Naver, Seznam). Run after a release that changes many pages; the daily
 * cron (/api/cron/indexnow) only covers the pages that change every day.
 *
 *   node scripts/indexnow-submit.mjs --dry-run   # count + first 5 URLs, no POST
 *   node scripts/indexnow-submit.mjs             # submit
 *
 * Reads the live sitemap rather than building one locally, so what is
 * submitted is exactly what production serves. The key comes from the key
 * file in public/ (the same file IndexNow fetches to verify ownership); a
 * real run first checks that file is live, because IndexNow answers 403
 * until it is.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ORIGIN = "https://mindkshetra.in";
const SITEMAP_URL = `${ORIGIN}/sitemap.xml`;
const ENDPOINT = "https://api.indexnow.org/indexnow";
const MAX_URLS = 10_000;

const dryRun = process.argv.slice(2).includes("--dry-run");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** public/<32 hex>.txt whose content is its own name, as IndexNow requires. */
function readKey() {
  const dir = path.join(root, "public");
  const files = readdirSync(dir).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  if (files.length !== 1) {
    throw new Error(`Expected one IndexNow key file in public/, found ${files.length}`);
  }
  const key = readFileSync(path.join(dir, files[0]), "utf8").trim();
  if (`${key}.txt` !== files[0]) {
    throw new Error(`public/${files[0]} does not contain its own key`);
  }
  return key;
}

function unescapeXml(value) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function extractLocs(xml) {
  const locs = [];
  for (const match of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
    locs.push(unescapeXml(match[1]));
  }
  return locs;
}

async function fetchText(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  return res.text();
}

async function main() {
  const key = readKey();
  const host = new URL(ORIGIN).host;
  const keyLocation = `${ORIGIN}/${key}.txt`;

  // IndexNow rejects the whole batch (422) if any URL is off the key's host.
  const urls = Array.from(
    new Set(
      extractLocs(await fetchText(SITEMAP_URL)).filter((u) => {
        try {
          return new URL(u).host === host;
        } catch {
          return false;
        }
      })
    )
  );

  console.log(`${urls.length} URLs from ${SITEMAP_URL}`);
  for (const url of urls.slice(0, 5)) console.log(`  ${url}`);
  if (urls.length > 5) console.log(`  … ${urls.length - 5} more`);

  if (dryRun) {
    console.log(`Dry run: nothing submitted (key file ${keyLocation}).`);
    return;
  }
  if (urls.length === 0) {
    console.log("Nothing to submit.");
    return;
  }

  const live = await fetchText(keyLocation).catch(() => null);
  if (live?.trim() !== key) {
    throw new Error(`${keyLocation} is not live with the key yet; deploy it first`);
  }

  let failed = 0;
  for (let i = 0; i < urls.length; i += MAX_URLS) {
    const urlList = urls.slice(i, i + MAX_URLS);
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key, keyLocation, urlList }),
      signal: AbortSignal.timeout(30_000),
    });
    // 200 = accepted, 202 = accepted while the key is being verified.
    console.log(`batch ${i / MAX_URLS + 1}: ${urlList.length} URLs → ${res.status}`);
    if (!res.ok) failed += 1;
  }
  if (failed) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`[indexnow] ${err instanceof Error ? err.message : err}`);
  process.exitCode = 1;
});
