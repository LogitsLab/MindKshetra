import { planetDignity } from "@/lib/astrology/dignities";
import { kpSignifiedHouses } from "@/lib/astrology/kp";
import { SIGN_LORDS, SIGNS } from "@/lib/astrology/signs";
import { legacyTimeCertainty } from "@/lib/astrology/time-certainty";
import type {
  ChartPayload,
  DignityKind,
  KpCusp,
  PlanetId,
  SignId,
  TimeCertainty,
  TobPrecision,
} from "@/lib/astrology/types";

/**
 * Read-only view of a chart that only answers with facts that hold across the
 * whole possible birth window. Every accessor returns null for a fact that
 * isn't `fixed`, so a rule cannot read a noon guess by mistake.
 */
export type FactView = {
  precision: TobPrecision;
  fixed(key: string): boolean;
  borderline(key: string): boolean;
  /** Whole-sign ascendant index, or null when the ascendant isn't fixed. */
  lagnaIndex(): number | null;
  signOf(p: PlanetId): SignId | null;
  dignityOf(p: PlanetId): DignityKind | null;
  /** Whole-sign house from the ascendant (needs the ascendant and the planet's sign). */
  houseOf(p: PlanetId): number | null;
  lordOf(house: number): PlanetId | null;
  /** Planets in a house, or null when the ascendant isn't fixed. */
  occupants(house: number): PlanetId[] | null;
  d9SignOf(p: PlanetId): SignId | null;
  /** House in the navamsa counted from the navamsa ascendant (needs the exact time). */
  d9HouseOf(p: PlanetId): number | null;
  kpCusp(n: number): KpCusp | null;
  kpSignifies(p: PlanetId): number[] | null;
  dashaLords(): { maha: PlanetId; antar: PlanetId | null } | null;
};

const PLANETS: PlanetId[] = [
  "sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu",
];

export function timeCertaintyOf(chart: ChartPayload): TimeCertainty {
  return chart.timeCertainty ?? legacyTimeCertainty(chart.tobUnknown);
}

function signKey(p: PlanetId): string {
  return p === "moon" ? "moon.sign" : `planet.sign.${p}`;
}

function d9Key(p: PlanetId): string {
  return p === "moon" ? "moon.d9" : `planet.d9.${p}`;
}

export function buildFactView(chart: ChartPayload): FactView {
  const tc = timeCertaintyOf(chart);
  const fixed = (key: string) => tc.facts[key]?.status === "fixed";
  const borderline = (key: string) => Boolean(tc.facts[key]?.borderline);
  const pos = (p: PlanetId) => chart.planets.find((x) => x.id === p);

  const lagnaIndex = () =>
    fixed("lagna") && chart.ascendant ? chart.ascendant.signIndex : null;

  const signOf = (p: PlanetId): SignId | null => {
    if (!fixed(signKey(p))) return null;
    return pos(p)?.sign ?? null;
  };

  const houseOf = (p: PlanetId): number | null => {
    const asc = lagnaIndex();
    const sign = signOf(p);
    if (asc == null || sign == null) return null;
    return ((SIGNS.indexOf(sign) - asc + 12) % 12) + 1;
  };

  const lordOf = (house: number): PlanetId | null => {
    const asc = lagnaIndex();
    if (asc == null) return null;
    return SIGN_LORDS[SIGNS[(asc + house - 1) % 12]];
  };

  const d9 = chart.vargas?.d9 ?? null;
  const d9SignOf = (p: PlanetId): SignId | null => {
    if (!fixed(d9Key(p))) return null;
    return d9?.planets.find((x) => x.id === p)?.sign ?? null;
  };

  const kpReady = tc.precision === "exact" && chart.kp != null;

  return {
    precision: tc.precision,
    fixed,
    borderline,
    lagnaIndex,
    signOf,
    dignityOf(p) {
      const sign = signOf(p);
      const at = pos(p);
      if (!sign || !at || p === "rahu" || p === "ketu") return null;
      return planetDignity(p, sign, at.degreeInSign).kind;
    },
    houseOf,
    lordOf,
    occupants(house) {
      if (lagnaIndex() == null) return null;
      return PLANETS.filter((p) => houseOf(p) === house);
    },
    d9SignOf,
    d9HouseOf(p) {
      if (!fixed("d9.lagna") || !d9?.ascendant) return null;
      const sign = d9SignOf(p);
      if (!sign) return null;
      return ((SIGNS.indexOf(sign) - d9.ascendant.signIndex + 12) % 12) + 1;
    },
    kpCusp(n) {
      if (!kpReady || !fixed(`kp.cusp.${n}`)) return null;
      return chart.kp?.cusps.find((c) => c.house === n) ?? null;
    },
    kpSignifies(p) {
      if (!kpReady || !chart.kp) return null;
      return kpSignifiedHouses(p, chart.kp.planets, chart.kp.cusps);
    },
    dashaLords() {
      if (!fixed("dasha.lords")) return null;
      const maha = chart.overview.currentMaha?.lord;
      if (!maha) return null;
      return { maha, antar: chart.overview.currentAntar?.lord ?? null };
    },
  };
}
