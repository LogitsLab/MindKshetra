import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import {
  agreementRatio,
  overlap,
} from "@/lib/astrology/blend";
import {
  decodeBirthTimeFromDb,
  encodeBirthTimeForDb,
  mergeBirthTimePatch,
  normalizeBirthTime,
} from "@/lib/astrology/birth-time";
import { computeChart } from "@/lib/astrology/engine";
import { buildClaims, evaluateRules } from "@/lib/astrology/fusion";
import { RULES } from "@/lib/astrology/fusion/rules";
import { labelFor, scoreClaim, type ScoredEvidence } from "@/lib/astrology/fusion/score";
import { refreshDerived } from "@/lib/astrology/live";
import { buildPredictionFacts } from "@/lib/astrology/predictions";
import { longitudeToNakshatra } from "@/lib/astrology/signs";
import { calcPlanetLongitude, utcPartsToJd } from "@/lib/astrology/swe";
import type { BirthInput } from "@/lib/astrology/types";
import { longitudeToNavamsa } from "@/lib/astrology/vargas";
import { verifyChartClaims } from "@/lib/bridge/chart-verify";

// Design v3 persona (synthetic sample data, not a real person's chart).
const PERSONA: BirthInput = {
  name: "Ananya",
  dob: "1996-08-14",
  tob: "06:40",
  tobUnknown: false,
  tobPrecision: "exact",
  placeLabel: "Jaipur",
  lat: 26.9124,
  lng: 75.7873,
  ianaTz: "Asia/Kolkata",
  utcOffsetMinutes: 330,
};
const UNKNOWN: BirthInput = { ...PERSONA, tob: null, tobUnknown: true, tobPrecision: "unknown" };
const MORNING: BirthInput = {
  ...PERSONA,
  tob: "10:00",
  tobUnknown: true,
  tobPrecision: "approx",
  tobWindowMinutes: 120,
};

describe("navamsa (D9) follows the classical 108-part rule", () => {
  // Fire from Aries, earth from Capricorn, air from Libra, water from Cancer.
  const cases: Array<[string, number, string]> = [
    ["Aries 1°", 1, "aries"],
    ["Taurus 1°", 31, "capricorn"],
    ["Gemini 5°", 65, "scorpio"],
    ["Cancer 1°", 91, "cancer"],
    ["Leo 1°", 121, "aries"],
    ["Virgo 1°", 151, "capricorn"],
    ["Libra 1°", 181, "libra"],
    ["Scorpio 1°", 211, "cancer"],
    ["Sagittarius 1°", 241, "aries"],
    ["Capricorn 1°", 271, "capricorn"],
    ["Aquarius 1°", 301, "libra"],
    ["Pisces 29°", 359, "pisces"],
  ];
  for (const [label, lon, sign] of cases) {
    it(`${label} → ${sign}`, () => {
      expect(longitudeToNavamsa(lon).sign).toBe(sign);
    });
  }
});

describe("birth-time precision", () => {
  it("reads legacy bodies (tob + tobUnknown only)", () => {
    expect(normalizeBirthTime({ tob: "06:40", tobUnknown: false }).tobPrecision).toBe("exact");
    expect(normalizeBirthTime({ tob: "06:40", tobUnknown: true }).tobPrecision).toBe("unknown");
    expect(normalizeBirthTime({ tob: null, tobUnknown: false }).tobPrecision).toBe("unknown");
  });

  it("keeps an approx window and clamps it", () => {
    const n = normalizeBirthTime({ tob: "10:00", tobPrecision: "approx", tobWindowMinutes: 120 });
    expect(n).toEqual({ tob: "10:00", tobUnknown: true, tobPrecision: "approx", tobWindowMinutes: 120 });
    expect(normalizeBirthTime({ tob: "10:00", tobPrecision: "approx", tobWindowMinutes: 9999 }).tobWindowMinutes).toBe(295);
    expect(normalizeBirthTime({ tob: "nope", tobPrecision: "approx" }).tobPrecision).toBe("unknown");
  });

  it("round-trips through the stored columns without a schema change", () => {
    for (const n of [
      normalizeBirthTime({ tob: "06:40:00", tobPrecision: "exact" }),
      normalizeBirthTime({ tobPrecision: "unknown" }),
      normalizeBirthTime({ tob: "10:00", tobPrecision: "approx", tobWindowMinutes: 120 }),
      normalizeBirthTime({ tob: "23:50", tobPrecision: "approx", tobWindowMinutes: 30 }),
    ]) {
      const row = encodeBirthTimeForDb(n);
      const back = decodeBirthTimeFromDb(row.tob, row.tob_unknown);
      expect(back.tobPrecision).toBe(n.tobPrecision);
      expect(back.tobWindowMinutes).toBe(n.tobWindowMinutes);
      expect(back.tob?.slice(0, 5) ?? null).toBe(n.tob?.slice(0, 5) ?? null);
    }
    // Older clients see an approx row as "time unknown", never as a wrong exact time.
    expect(encodeBirthTimeForDb(normalizeBirthTime({ tob: "10:00", tobPrecision: "approx" })).tob_unknown).toBe(true);
  });
});

describe("editing a member's birth time", () => {
  const approx = decodeBirthTimeFromDb("10:00:24", true); // ±120 min
  const exact = decodeBirthTimeFromDb("06:40:00", false);

  it("keeps the approx window when only the time moves", () => {
    const t = mergeBirthTimePatch(approx, { tob: "09:00" });
    expect(t).toMatchObject({ tobPrecision: "approx", tob: "09:00", tobWindowMinutes: 120 });
  });

  it("keeps the time when only the window changes", () => {
    const t = mergeBirthTimePatch(approx, { tobWindowMinutes: 30 });
    expect(t).toMatchObject({ tobPrecision: "approx", tob: "10:00", tobWindowMinutes: 30 });
  });

  it("leaves the stored time alone when no time field is sent", () => {
    expect(mergeBirthTimePatch(approx, {})).toEqual(approx);
  });

  it("reads a client that only knows tobUnknown the legacy way", () => {
    expect(mergeBirthTimePatch(approx, { tobUnknown: true, tob: null }).tobPrecision).toBe("unknown");
    expect(mergeBirthTimePatch(approx, { tobUnknown: false, tob: "08:15" })).toMatchObject({
      tobPrecision: "exact",
      tob: "08:15",
    });
  });

  it("moves an exact time without turning it into a window", () => {
    expect(mergeBirthTimePatch(exact, { tob: "06:45" })).toMatchObject({
      tobPrecision: "exact",
      tob: "06:45",
      tobWindowMinutes: null,
    });
  });
});

describe("time certainty", () => {
  it("an exact time keeps every fact fixed and computes KP", () => {
    const c = computeChart(PERSONA);
    expect(c.timeCertainty?.precision).toBe("exact");
    for (const k of ["lagna", "moon.sign", "moon.nakshatra", "dasha.lords", "kp.cusp.7"]) {
      expect(c.timeCertainty?.facts[k]?.status).toBe("fixed");
    }
    expect(c.kp).not.toBeNull();
    expect(c.approximate).toBe(false);
  });

  it("an unknown time locks the ascendant, KP and (here) the dasha", () => {
    const c = computeChart(UNKNOWN);
    const tc = c.timeCertainty!;
    expect(tc.precision).toBe("unknown");
    expect(c.kp).toBeNull();
    expect(c.approximate).toBe(true);
    expect(tc.facts.lagna.status).toBe("varies");
    expect(tc.facts["moon.nakshatra"].status).toBe("varies");
    expect(tc.missing.map((m) => m.key)).toEqual(
      expect.arrayContaining(["lagna", "kp.cusps", "dasha.lords"])
    );
    // Slow planets hold all day.
    expect(tc.facts["planet.sign.saturn"].status).toBe("fixed");
  });

  it("finds the minute the Moon changes nakshatra", () => {
    const tc = computeChart(UNKNOWN).timeCertainty!;
    const tr = tc.facts["moon.nakshatra"].transitions!;
    expect(tr.length).toBe(1);
    const [h, m] = tr[0].atLocal.split(":").map(Number);
    const at = DateTime.fromISO(UNKNOWN.dob, { zone: UNKNOWN.ianaTz }).set({ hour: h, minute: m });
    const nakAt = (t: DateTime) => {
      const u = t.toUTC();
      const jd = utcPartsToJd(u.year, u.month, u.day, u.hour, u.minute, u.second).jdUt;
      return longitudeToNakshatra(calcPlanetLongitude(jd, "moon", "lahiri").longitude).nakshatra;
    };
    expect(nakAt(at.minus({ minutes: 2 }))).toBe(tr[0].from);
    expect(nakAt(at.plus({ minutes: 2 }))).toBe(tr[0].to);
  });

  it("a part of the day is checked across its whole 4-hour window", () => {
    const c = computeChart(MORNING);
    const tc = c.timeCertainty!;
    expect(tc.precision).toBe("approx");
    expect(tc.window).toMatchObject({ startLocal: "08:00", endLocal: "12:00", castLocal: "10:00" });
    expect(tc.facts.lagna.status).toBe("varies");
    expect(c.kp).toBeNull();
    // The chart is drawn for the middle of the window, not for noon.
    expect(c.birth.tob).toBe("10:00");
  });
});

describe("no noon guess in readings", () => {
  const c = computeChart(UNKNOWN);

  it("house-based yogas are not reported", () => {
    expect(c.yogas.find((y) => y.id === "raj_yoga")?.present).toBe(false);
  });

  it("transits carry no natal house numbers", () => {
    expect(c.transits?.planets.every((p) => p.house == null)).toBe(true);
  });

  it("prediction facts null out what the time can't support", () => {
    const facts = buildPredictionFacts(c);
    expect(facts.snapshot.ascendant).toBeNull();
    expect(facts.dashaNow).toBeNull();
    expect(facts.vargas.d9Lagna).toBeNull();
    expect(facts.keyPlanets.every((p) => p.house == null)).toBe(true);
    for (const area of facts.areas) {
      expect(area.mustCite.some((a) => a.startsWith("House "))).toBe(false);
    }
  });

  it("a Moon that changes sign keeps no dignity, degree or aspects", () => {
    // Find a nearby day on which the Moon crosses a sign boundary.
    let chart = c;
    for (let d = 14; d < 20 && chart.timeCertainty!.facts["moon.sign"].status === "fixed"; d++) {
      chart = computeChart({ ...UNKNOWN, dob: `1996-08-${d}` });
    }
    expect(chart.timeCertainty!.facts["moon.sign"].status).not.toBe("fixed");
    const facts = buildPredictionFacts(chart);
    const moon = facts.keyPlanets.find((p) => p.id === "moon")!;
    expect(moon.sign).toBeNull();
    expect(moon.dignity).toBeNull();
    expect(moon.degreeInSign).toBeNull();
    expect(facts.aspects.some((a) => a.from === "moon" || a.to === "moon")).toBe(false);
  });

  it("a divisional sign is judged on its own fact, not the natal sign", () => {
    // Morning window: the Moon keeps its sign but crosses a 3° dashamsa part.
    const m = computeChart(MORNING);
    const f = m.timeCertainty!.facts;
    expect(f["moon.sign"].status).toBe("fixed");
    expect(f["moon.d10"].status).toBe("varies");
    const facts = buildPredictionFacts(m);
    expect(facts.vargas.d10Planets.find((p) => p.id === "moon")?.sign).toBeNull();
    // Slow planets hold their dashamsa across the window and stay readable.
    expect(f["planet.d10.saturn"].status).toBe("fixed");
    expect(facts.vargas.d10Planets.find((p) => p.id === "saturn")?.sign).toBeTruthy();
  });

  it("the verifier drops house, ascendant and dasha claims", () => {
    const saturnHouse = c.planets.find((p) => p.id === "saturn")!.house!;
    const text = `Saturn sits in your house ${saturnHouse}. Your ${c.overview.ascendantSign} ascendant shapes you. Venus is in ${c.planets.find((p) => p.id === "venus")!.sign}.`;
    const r = verifyChartClaims(text, c);
    expect(r.violations.map((v) => v.kind).sort()).toEqual(["ascendant", "house"]);
    expect(r.text).toContain("Venus is in");
  });
});

describe("fusion maths", () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const families = ["parashari", "kp", "jaimini", "bnn"];
  const randomEvidence = (dir?: "support" | "oppose"): ScoredEvidence => ({
    family: families[Math.floor(rnd() * 4)],
    weight: rnd(),
    reliability: rnd() < 0.2 ? 0.5 : 1,
    direction: dir ?? (rnd() < 0.7 ? "support" : "oppose"),
  });

  it("never lowers a score when evidence agrees, never raises it on opposition", () => {
    for (let i = 0; i < 2000; i++) {
      const base = Array.from({ length: Math.floor(rnd() * 6) }, () => randomEvidence());
      const s0 = scoreClaim(base).score;
      expect(scoreClaim([...base, randomEvidence("support")]).score).toBeGreaterThanOrEqual(s0);
      expect(scoreClaim([...base, randomEvidence("oppose")]).score).toBeLessThanOrEqual(s0);
    }
  });

  it("is bounded and independent of order", () => {
    for (let i = 0; i < 200; i++) {
      const ev = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => randomEvidence());
      const a = scoreClaim(ev).score;
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(100);
      expect(scoreClaim([...ev].reverse()).score).toBe(a);
    }
  });

  it("one method never reads as agreement, however strong", () => {
    const maxed = [1, 1, 1].map(() => ({ family: "parashari", weight: 1, reliability: 1, direction: "support" as const }));
    const s = scoreClaim(maxed);
    expect(s.score).toBeGreaterThan(60);
    expect(labelFor(s.score, s.supportFamilies.length)).toBe("one");
    expect(labelFor(50, 2)).toBe("two");
    expect(labelFor(62, 3)).toBe("several");
    expect(labelFor(20, 3)).toBe("hidden");
  });

  it("reproduces the prototype's demo claims with the fixed maths", () => {
    const ev = (family: string, weight: number): ScoredEvidence => ({ family, weight, reliability: 1, direction: "support" });
    expect(scoreClaim([ev("parashari", 0.78), ev("kp", 0.86), ev("parashari", 0.48)]).score).toBeCloseTo(60.2, 0);
    expect(scoreClaim([ev("parashari", 0.63), ev("parashari", 0.48)]).score).toBeCloseTo(39.7, 0);
  });
});

describe("rules respect the birth window", () => {
  it("never fire on a fact that varies, and say what they need", () => {
    for (const birth of [UNKNOWN, MORNING]) {
      const c = computeChart(birth);
      const { fired, locked } = evaluateRules(c);
      for (const f of fired) {
        for (const k of f.rule.requires) {
          expect(c.timeCertainty!.facts[k]?.status).toBe("fixed");
        }
      }
      const kpLocked = locked.filter((l) => l.rule.family === "kp");
      expect(kpLocked.length).toBe(RULES.filter((r) => r.family === "kp").length);
      expect(kpLocked.every((l) => l.needs === "needs_exact_time")).toBe(true);
    }
  });

  it("an exact time reads the same rules in full and attaches claims to the chart", () => {
    const c = computeChart(PERSONA);
    expect(c.claims?.length).toBe(3);
    expect(c.fusionVersion).toBeTruthy();
    const claims = buildClaims(c);
    for (const cl of claims) {
      expect(cl.locked).toEqual([]);
      for (const e of [...cl.supports, ...cl.opposes]) {
        expect(e.explain.en.length).toBeGreaterThan(10);
        expect(e.explain.hi).toMatch(/[ऀ-ॿ]/);
      }
    }
  });
});

describe("blend and live refresh", () => {
  it("counts the planets both systems name, not their prefixed strings", () => {
    const v = ["occ:venus", "lord:mars", "occ:jupiter", "maha:saturn"];
    const k = ["sig:venus", "sig:mars", "sig:jupiter"];
    expect(overlap(v, k)).toBe(3);
    expect(agreementRatio(v, k)).toBe(1);
  });

  it("rebuilds verdicts when the report date crosses into a new period", () => {
    const c = computeChart(PERSONA);
    const later = DateTime.fromISO(c.asOfDate).plus({ years: 9 }).toISODate()!;
    refreshDerived(c, later);
    const marriage = c.verdicts.blended.find((b) => b.lifeArea === "marriage")!;
    expect(marriage.mahaLord).toBe(c.overview.currentMaha?.lord ?? null);
    expect(marriage.antarLord).toBe(c.overview.currentAntar?.lord ?? null);
  });
});
