import { describe, expect, it } from "vitest";
import { ASK_MADHAV_COPY, askMadhavStarters, madhavHref, verseIdFrom } from "@/lib/ask-madhav";

describe("Ask Madhav launcher", () => {
  it("opens a new conversation, with the question when there is one", () => {
    expect(madhavHref()).toBe("/madhav?new=1");
    expect(madhavHref("   ")).toBe("/madhav?new=1");
    expect(madhavHref("How do I stop overthinking?")).toBe(
      "/madhav?new=1&prompt=How%20do%20I%20stop%20overthinking%3F"
    );
  });

  it("finds the verse on a verse page only", () => {
    expect(verseIdFrom("/sloka/47")).toBe("47");
    expect(verseIdFrom("/sloka/47/")).toBe("47");
    expect(verseIdFrom("/sloka")).toBeNull();
    expect(verseIdFrom("/explore")).toBeNull();
  });

  it("offers today's verse, or the verse on screen", () => {
    const home = askMadhavStarters("/", "en");
    expect(home.map((s) => s.key)).toEqual(["anxious", "today-verse"]);
    expect(home[1].href).toBe("/verse-of-the-day");
    expect(home[0].href.startsWith("/madhav?new=1&prompt=")).toBe(true);

    const verse = askMadhavStarters("/sloka/12", "en");
    expect(verse[1]).toMatchObject({ key: "this-verse", href: "/madhav?new=1&sloka=12" });
  });

  it("speaks Hindi in Hindi", () => {
    const hi = askMadhavStarters("/", "hi");
    expect(hi[0].label).toBe("मन बेचैन है");
    expect(decodeURIComponent(hi[0].href)).toContain("मेरा मन बेचैन है");
    expect(ASK_MADHAV_COPY.hi.hello).toBe("पार्थ, मैं माधव हूँ।");
    expect(Object.keys(ASK_MADHAV_COPY.hi).sort()).toEqual(Object.keys(ASK_MADHAV_COPY.en).sort());
  });
});
