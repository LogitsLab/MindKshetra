import { describe, expect, it } from "vitest";
import slokas from "@/data/slokas.json";
import { THEME_ANCHORS, anchorRefsFor } from "@/lib/madhav/anchors";

const refs = new Set(
  (slokas as Array<{ chapter: number; verse_number: number }>).map((s) => `${s.chapter}.${s.verse_number}`)
);

describe("Madhav's teaching anchors", () => {
  it("names only verses that exist", () => {
    for (const [theme, list] of Object.entries(THEME_ANCHORS)) {
      for (const ref of list) expect(refs.has(ref), `${theme} → ${ref}`).toBe(true);
    }
  });

  it("offers Krishna's answer to grief, not Arjuna's lament", () => {
    expect(anchorRefsFor("My father passed away and the grief is crushing me")).toEqual(["2.11", "2.13", "2.22"]);
  });

  it("works for a Hindi message and mixes two themes", () => {
    const out = anchorRefsFor("मुझे बहुत गुस्सा आता है और बाद में पछतावा होता है", 4);
    expect(out).toEqual(["2.62", "4.36", "2.63", "9.30"]);
  });

  it("offers nothing when no theme is named", () => {
    expect(anchorRefsFor("Suggest a recipe for dinner tonight")).toEqual([]);
  });
});
