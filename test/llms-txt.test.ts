import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/llms.txt/route";
import { chapterRomanizedName, getChapterMetas } from "@/lib/chapters";

const previous = process.env.NEXT_PUBLIC_SITE_URL;
beforeEach(() => {
  delete process.env.NEXT_PUBLIC_SITE_URL;
});
afterEach(() => {
  if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = previous;
});

async function llms() {
  const res = await GET();
  return { res, text: await res.text() };
}

describe("llms.txt", () => {
  it("is plain UTF-8 text in the llms.txt shape", async () => {
    const { res, text } = await llms();
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(text.startsWith("# MindKshetra\n\n> ")).toBe(true);
    expect(text).toMatch(/^## Chapters$/m);
  });

  it("links all 18 chapters by name, in order", async () => {
    const { text } = await llms();
    const chapterLinks = Array.from(
      text.matchAll(/^- \[([^\]]+)\]\(https:\/\/mindkshetra\.in\/explore\/(\d+)\)/gm)
    );
    expect(chapterLinks.map(([, , n]) => Number(n))).toEqual(
      Array.from({ length: 18 }, (_, i) => i + 1)
    );
    const metas = getChapterMetas();
    chapterLinks.forEach(([, label], i) => {
      expect(label).toBe(`Chapter ${i + 1}: ${chapterRomanizedName(metas[i])}`);
    });
  });

  it("links the core pages, the source and carries a Hindi line", async () => {
    const { text } = await llms();
    for (const path of ["/mood", "/verse-of-the-day", "/panchang", "/madhav", "/support", "/privacy"]) {
      expect(text).toContain(`](https://mindkshetra.in${path})`);
    }
    expect(text).toContain("](https://github.com/LogitsLab/MindKshetra)");
    expect(text).toMatch(/AGPL-3\.0/);
    expect(text).toMatch(/[ऀ-ॿ]{3,}/);
  });
});
