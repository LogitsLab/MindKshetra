import { describe, expect, it } from "vitest";
import { getSlokaById } from "@/lib/slokas";
import { askAboutVersePrompt, formatVerseRef } from "@/lib/sloka-utils";

describe("asking Madhav about a verse", () => {
  it("names the verse by chapter and verse, never by its database id", async () => {
    // Row 100 is not verse 100 of anything: it sits in chapter 3.
    const sloka = (await getSlokaById(100))!;
    const ref = formatVerseRef(sloka);
    expect(ref).toMatch(/^\d{1,2}\.\d{1,2}$/);
    expect(ref).not.toBe("100");

    const en = askAboutVersePrompt(ref, "en");
    const hi = askAboutVersePrompt(ref, "hi");
    expect(en).toContain(`verse ${ref}`);
    expect(hi).toContain(`श्लोक ${ref}`);
    expect(en).not.toMatch(/verse id/i);
  });
});
