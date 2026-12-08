import { describe, expect, it } from "vitest";
import { computeDailyPanchang } from "@/lib/astrology/daily-panchang";
import { keepsEkadashi } from "@/lib/astrology/keeps-ekadashi";
import { getEphemerisMode } from "@/lib/astrology/swe";
import { festivalMarksForNow } from "@/lib/notifications/dispatch";

// The push, Madhav's "today" and the Panchang's Ekadashi note all follow the
// day the engine keeps, as /ekadashi and the month calendar do. Two 2027 days
// in New Delhi where the tithi at sunrise says otherwise:
//   Vijaya: Ekadashi at sunrise on 3 and 4 March, kept on the 3rd;
//   Kamika: meets no sunrise, kept on 29 July, the day it runs.
const TZ = "Asia/Kolkata";
const DELHI = { lat: 28.6139, lng: 77.209 };
const at830Ist = (day: string) => new Date(`${day}T03:00:00Z`);

async function ekadashiMarks(day: string) {
  const marks = await festivalMarksForNow(at830Ist(day));
  return marks.filter((m) => m.isEkadashi);
}

describe("keepsEkadashi", () => {
  it("follows the kept Ekadashi when the payload has one, else the sunrise tithi", () => {
    const vijaya = { id: "vijaya", nameEn: "Vijaya Ekadashi", nameHi: "विजया एकादशी" };
    expect(keepsEkadashi({ isEkadashi: true, ekadashi: null })).toBe(false);
    expect(keepsEkadashi({ isEkadashi: false, ekadashi: vijaya })).toBe(true);
    expect(keepsEkadashi({ isEkadashi: true, ekadashi: vijaya })).toBe(true);
    // Cached before `ekadashi` existed.
    expect(keepsEkadashi({ isEkadashi: true })).toBe(true);
    expect(keepsEkadashi({})).toBe(false);
  });

  it("disagrees with the sunrise tithi on exactly the two 2027 days", () => {
    expect(getEphemerisMode()).toBe("swiss");
    const day = (d: string) => computeDailyPanchang(d, DELHI.lat, DELHI.lng, TZ, { detail: false });
    expect(day("2027-03-04")).toMatchObject({ isEkadashi: true, ekadashi: null });
    expect(keepsEkadashi(day("2027-03-04"))).toBe(false);
    expect(day("2027-07-29")).toMatchObject({ isEkadashi: false, ekadashi: { id: "kamika" } });
    expect(keepsEkadashi(day("2027-07-29"))).toBe(true);
  });
});

describe("Ekadashi push (festivalMarksForNow)", () => {
  it("marks a two-sunrise Ekadashi once, on its first day, by name", async () => {
    expect(await ekadashiMarks("2027-03-03")).toEqual([
      expect.objectContaining({
        id: "ekadashi",
        labelEn: "Vijaya Ekadashi",
        labelHi: "विजया एकादशी",
      }),
    ]);
    expect(await ekadashiMarks("2027-03-04")).toEqual([]);
  });

  it("marks an Ekadashi that meets no sunrise on the day it runs", async () => {
    expect(await ekadashiMarks("2027-07-28")).toEqual([]);
    expect(await ekadashiMarks("2027-07-29")).toEqual([
      expect.objectContaining({
        id: "ekadashi",
        labelEn: "Kamika Ekadashi",
        labelHi: "कामिका एकादशी",
      }),
    ]);
    expect(await ekadashiMarks("2027-07-30")).toEqual([]);
  });

  it("marks Mokshada on Gita Jayanti 2026-12-20, the next one", async () => {
    expect(await ekadashiMarks("2026-12-20")).toEqual([
      expect.objectContaining({ labelEn: "Mokshada Ekadashi", labelHi: "मोक्षदा एकादशी" }),
    ]);
  });
});
