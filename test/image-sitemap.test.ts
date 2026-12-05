import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/image-sitemap.xml/route";
import robots from "@/app/robots";

/**
 * The image sitemap is how image search finds the verse share cards: one
 * <url> per verse page, each pointing at its /api/og/verse card.
 */
const previous = process.env.NEXT_PUBLIC_SITE_URL;
beforeEach(() => {
  delete process.env.NEXT_PUBLIC_SITE_URL;
});
afterEach(() => {
  if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = previous;
});

describe("image sitemap", () => {
  it("serves XML with the sitemap and image namespaces", async () => {
    const res = await GET();
    expect(res.headers.get("content-type")).toMatch(/^application\/xml/);
    const xml = await res.text();
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');
    expect(xml.trimEnd().endsWith("</urlset>")).toBe(true);
  });

  it("lists all 701 verse pages, each with its share card", async () => {
    const xml = await (await GET()).text();
    const entries = Array.from(
      xml.matchAll(
        /<url><loc>([^<]+)<\/loc><image:image><image:loc>([^<]+)<\/image:loc><\/image:image><\/url>/g
      )
    );
    expect(entries).toHaveLength(701);
    expect(xml.match(/<url>/g)).toHaveLength(701);

    for (const [, page, image] of entries) {
      const id = page.match(/^https:\/\/mindkshetra\.in\/sloka\/(\d+)$/)?.[1];
      expect(id, page).toBeDefined();
      expect(image).toBe(`https://mindkshetra.in/api/og/verse/${id}`);
    }
    expect(new Set(entries.map(([, page]) => page)).size).toBe(701);
    // No raw ampersands: anything in a URL must arrive escaped.
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
  });
});

describe("robots.txt", () => {
  it("lists both sitemaps and keeps the share cards crawlable", () => {
    const policy = robots();
    expect(policy.sitemap).toEqual([
      "https://mindkshetra.in/sitemap.xml",
      "https://mindkshetra.in/image-sitemap.xml",
    ]);
    const rules = Array.isArray(policy.rules) ? policy.rules : [policy.rules];
    for (const rule of rules) expect(rule.allow).toContain("/api/og/");
  });
});
