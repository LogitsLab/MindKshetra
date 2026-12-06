import { describe, expect, it } from "vitest";
import { nextIngresses } from "@/lib/astrology/ingress";
import { calcPlanetLongitude, utcPartsToJd } from "@/lib/astrology/swe";

const SIGNS = [
  "aries", "taurus", "gemini", "cancer", "leo", "virgo",
  "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
];

function signAt(iso: string, planet: "saturn" | "sun"): string {
  const d = new Date(iso);
  const { jdUt } = utcPartsToJd(
    d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(),
    d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()
  );
  return SIGNS[Math.floor(calcPlanetLongitude(jdUt, planet).longitude / 30)];
}

describe("nextIngresses", () => {
  const now = new Date("2026-12-06T00:00:00Z");
  const list = nextIngresses(now);

  it("covers every planet but the Moon, soonest first", () => {
    expect(list.map((i) => i.planet).sort()).toEqual(
      ["jupiter", "ketu", "mars", "mercury", "rahu", "saturn", "sun", "venus"]
    );
    const times = list.map((i) => Date.parse(i.at));
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times.every((t) => t > now.getTime())).toBe(true);
  });

  it("puts Saturn into sidereal Aries in June 2027", () => {
    const saturn = list.find((i) => i.planet === "saturn")!;
    expect(saturn.sign).toBe("pisces");
    expect(saturn.nextSign).toBe("aries");
    expect(saturn.at.slice(0, 7)).toBe("2027-06");
  });

  it("brackets the sign change to the minute", () => {
    const sun = list.find((i) => i.planet === "sun")!;
    const t = Date.parse(sun.at);
    expect(signAt(new Date(t - 60_000).toISOString(), "sun")).toBe(sun.sign);
    expect(signAt(new Date(t + 60_000).toISOString(), "sun")).toBe(sun.nextSign);
  });

  it("keeps Ketu opposite Rahu, on the same date", () => {
    const rahu = list.find((i) => i.planet === "rahu")!;
    const ketu = list.find((i) => i.planet === "ketu")!;
    expect(ketu.at).toBe(rahu.at);
    expect(SIGNS.indexOf(ketu.sign)).toBe((SIGNS.indexOf(rahu.sign) + 6) % 12);
    expect(SIGNS.indexOf(ketu.nextSign)).toBe((SIGNS.indexOf(rahu.nextSign) + 6) % 12);
  });

  it("only moves the nodes backward through the signs", () => {
    const rahu = list.find((i) => i.planet === "rahu")!;
    expect(SIGNS.indexOf(rahu.nextSign)).toBe((SIGNS.indexOf(rahu.sign) + 11) % 12);
    expect(rahu.retrograde).toBe(true);
  });

  it("marks a backward change retrograde, by direction at the change", () => {
    // Saturn is retrograde on 2026-12-06 but enters Aries moving forward;
    // Jupiter is direct that day but its next change is back into Cancer.
    const saturn = list.find((i) => i.planet === "saturn")!;
    const jupiter = list.find((i) => i.planet === "jupiter")!;
    expect(saturn.retrograde).toBe(false);
    expect(jupiter.sign).toBe("leo");
    expect(jupiter.nextSign).toBe("cancer");
    expect(jupiter.retrograde).toBe(true);
  });
});
