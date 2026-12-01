/**
 * Bump ONLY when computed values change.
 *
 * eng/E14 — this string is part of every chart cache key
 * (astrology_chart_cache.engine_version, and the astro:incog Redis payloads).
 * Bumping it invalidates every cached chart at once, so the first request per
 * member afterwards pays a full native computeChart. At current traffic that is
 * survivable; it is the kind of thing that bites precisely when a launch brings
 * the first real spike.
 *
 * So: refactors, comments, renames and prompt edits must NOT bump this. Only a
 * change that would produce different numbers for the same birth data should.
 * If you do bump it, warm the cache for active members rather than letting
 * organic traffic recompute them all simultaneously.
 */
export const ENGINE_VERSION = "2.3.0";

export type Relationship =
  | "self"
  | "spouse"
  | "child"
  | "friend"
  | "other";

export type Gender = "male" | "female" | "other" | "unspecified";

export type PlanetId =
  | "sun"
  | "moon"
  | "mars"
  | "mercury"
  | "jupiter"
  | "venus"
  | "saturn"
  | "rahu"
  | "ketu"
  | "ascendant";

export type SignId =
  | "aries"
  | "taurus"
  | "gemini"
  | "cancer"
  | "leo"
  | "virgo"
  | "libra"
  | "scorpio"
  | "sagittarius"
  | "capricorn"
  | "aquarius"
  | "pisces";

/**
 * How sure the birth time is.
 *  - exact:   "I know it" — the given time, checked ±2 min for boundaries.
 *  - approx:  "Not sure" + roughly when — `tob` is the middle of the window and
 *             `tobWindowMinutes` its half-width (a 4-hour part of the day is 120).
 *  - unknown: "Not sure", nothing more — the whole local day; drawn at noon.
 */
export type TobPrecision = "exact" | "approx" | "unknown";

export type BirthInput = {
  name?: string;
  dob: string;
  tob: string | null;
  /** True for approx and unknown (kept for older clients and stored rows). */
  tobUnknown: boolean;
  /** Absent on older clients: derived from tobUnknown (true → unknown). */
  tobPrecision?: TobPrecision;
  /** Half-width of the approx window in minutes (e.g. 30 or 120). */
  tobWindowMinutes?: number | null;
  placeLabel: string;
  lat: number;
  lng: number;
  ianaTz: string;
  utcOffsetMinutes: number;
  gender?: Gender | null;
};

export type PlanetPosition = {
  id: PlanetId;
  longitude: number;
  sign: SignId;
  signIndex: number;
  degreeInSign: number;
  nakshatra: string;
  nakshatraIndex: number;
  pada: number;
  /** Vimshottari lord of the occupied nakshatra. */
  nakshatraLord?: PlanetId;
  house?: number;
  retrograde?: boolean;
};

export type HouseCusp = {
  house: number;
  longitude: number;
  sign: SignId;
  signIndex: number;
};

export type DashaPeriod = {
  lord: PlanetId;
  start: string;
  end: string;
  level: "maha" | "antar" | "pratyantar";
  children?: DashaPeriod[];
};

export type YogaFlag = {
  id: string;
  name: string;
  present: boolean;
  severity?: "info" | "caution" | "positive";
  detail: string;
  housesInvolved?: number[];
};

export type KpSubLord = {
  starLord: PlanetId;
  subLord: PlanetId;
  subSubLord: PlanetId;
};

export type KpCusp = HouseCusp & KpSubLord;
export type KpPlanet = PlanetPosition & KpSubLord;

export type LifeArea =
  | "career"
  | "marriage"
  | "health"
  | "finance"
  | "education"
  | "travel";

export type AreaFact = {
  house: number;
  sign: SignId | null;
  lord: PlanetId | null;
  lordHouse: number | null;
  lordSign: SignId | null;
  occupants: PlanetId[];
  cuspStarLord?: PlanetId;
  cuspSubLord?: PlanetId;
};

export type EngineVerdict = {
  lifeArea: LifeArea;
  theme: string;
  timing: string;
  signals: string[];
  facts: {
    focusHouses: number[];
    houseDetails: AreaFact[];
    dashaSupports: boolean;
    mahaLord: PlanetId | null;
    antarLord: PlanetId | null;
    mahaWindow: string | null;
    antarWindow: string | null;
    significators: PlanetId[];
    strengths: string[];
    tensions: string[];
    narrativeBullets: string[];
  };
};

export type BlendedVerdict = {
  lifeArea: LifeArea;
  theme: string;
  timing: string;
  confidence: "high" | "medium" | "low";
  notes: string[];
  strengths: string[];
  tensions: string[];
  narrativeBullets: string[];
  dashaSupports: boolean;
  mahaLord: PlanetId | null;
  antarLord: PlanetId | null;
  mahaWindow: string | null;
  antarWindow: string | null;
};

export type AreaPrediction = {
  headline: string;
  overview: string;
  strengths: string[];
  watchouts: string[];
  now: string;
  nearTerm: string;
  guidance: string;
};

export type BirthPanchang = {
  tithi: string;
  tithiIndex: number;
  nakshatra: string;
  pada: number;
  yoga: string;
  yogaIndex: number;
  karana: string;
  vaar: string;
  vaarIndex: number;
};

export type DignityKind =
  | "exalted"
  | "debilitated"
  | "own"
  | "mooltrikona"
  | "neutral";

export type PlanetDignity = {
  planet: PlanetId;
  kind: DignityKind;
  label: { en: string; hi: string };
};

export type VargaChart = {
  ascendant: PlanetPosition | null;
  planets: PlanetPosition[];
};

export type TransitHit = {
  transitPlanet: PlanetId;
  natalPlanet: PlanetId;
  orb: number;
  aspect: "conjunction";
};

export type GrahaAspect = {
  from: PlanetId;
  to: PlanetId;
  housesApart: number;
  kind: "full" | "special";
  label: string;
};

export type TransitSnapshot = {
  asOfDate: string;
  planets: Array<{
    id: PlanetId;
    longitude: number;
    sign: SignId;
    degreeInSign: number;
    retrograde: boolean;
    /** Whole-sign house from natal Asc when Asc known */
    house?: number;
  }>;
  hits: TransitHit[];
  /** Emphasis lines for slow planets */
  emphasis: string[];
};

export type LalKitabDebt = {
  house: number;
  title: { en: string; hi: string };
  note: { en: string; hi: string };
  remedy: { en: string; hi: string };
  severity: "info" | "caution";
};

export type LalKitabReport = {
  fixedHouses: Array<{
    house: number;
    sign: SignId;
    occupants: PlanetId[];
  }>;
  debts: LalKitabDebt[];
  remedies: Array<{ en: string; hi: string; sourceHouse: number }>;
};

/**
 * A chart fact that may or may not hold across the possible birth window.
 * Keys: "lagna", "d9.lagna", "d10.lagna", "kp.cusps", "moon.sign",
 * "moon.nakshatra", "moon.d9", "dasha.lords", "dasha.dates",
 * "planet.sign.<id>", "planet.d9.<id>".
 */
export type FactKey = string;

export type FactStatus = {
  /** fixed: same value across the whole window. varies: it changes inside it. */
  status: "fixed" | "varies";
  /** The value at the cast time (fixed) or every value seen (varies). */
  values: string[];
  /** Exact tier only: the fact would change within ±2 minutes of the time. */
  borderline?: boolean;
  /** Local wall-clock times (HH:MM, birth zone) where the value changes. */
  transitions?: Array<{ atLocal: string; from: string; to: string }>;
};

export type TimeCertainty = {
  precision: TobPrecision;
  /** Local wall-clock window checked (birth zone). */
  window: {
    startLocal: string;
    endLocal: string;
    castLocal: string;
    /** The window runs into the previous or next calendar day. */
    crossesDate?: boolean;
  };
  facts: Record<FactKey, FactStatus>;
  /** Approx tier: how far dasha dates can move across the window (days). */
  dashaDateSpreadDays?: number;
  /** Plain list of what the chart can't read, for the "What this chart can show" group. */
  missing: Array<{
    key: "lagna" | "d9.lagna" | "kp.cusps" | "dasha.lords" | "dasha.dates" | "moon.sign";
    reason: "needs_time" | "needs_exact_time" | "varies_today";
  }>;
};

export type ClaimLabel = "one" | "two" | "several" | "hidden";

/** One rule that fired, as shown in the Why sheet. */
export type ClaimEvidence = {
  ruleId: string;
  family: "parashari" | "kp" | "jaimini" | "bnn";
  /** Short method name shown in the Why sheet, e.g. "Birth chart (D1)". */
  method: { en: string; hi: string };
  explain: { en: string; hi: string };
  /** Exact tier: depends on a fact that sits on a boundary. */
  sensitive?: boolean;
};

export type FusedClaim = {
  claimId: string;
  domain: LifeArea;
  kind: "support" | "pressure";
  title: { en: string; hi: string };
  /** Internal agreement score, 0–100. Never shown to people; not a probability. */
  score: number;
  label: ClaimLabel;
  families: Array<ClaimEvidence["family"]>;
  supports: ClaimEvidence[];
  opposes: ClaimEvidence[];
  /** Rules that couldn't be read because a fact needs the birth time. */
  locked: Array<{
    ruleId: string;
    method: { en: string; hi: string };
    needs: "needs_time" | "needs_exact_time";
  }>;
  /** Planets the evidence leans on (for dasha timing). */
  keyPlanets: PlanetId[];
  /** True when the current maha or antar lord is one of keyPlanets. */
  activeNow: boolean;
};

export type ChartPayload = {
  engineVersion: string;
  computedAt: string;
  /** Calendar date (UTC YYYY-MM-DD) used to resolve "current" dasha for this payload. */
  asOfDate: string;
  /** swiss | moshier — which ephemeris actually ran */
  ephemerisMode: "swiss" | "moshier";
  birth: BirthInput;
  jdUt: number;
  /** Lahiri ayanamsa (Vedic display path) */
  ayanamsa: number;
  /** Krishnamurti ayanamsa used for KP module (null if tob unknown) */
  ayanamsaKp: number | null;
  tobUnknown: boolean;
  /**
   * True when the birth time was not known and the chart was cast for 12:00
   * noon. Ascendant, houses and anything built on them are approximate until a
   * time is added; the UI shows an "Approximate" tag.
   */
  approximate?: boolean;
  planets: PlanetPosition[];
  ascendant: PlanetPosition | null;
  wholeSignHouses: HouseCusp[] | null;
  placidusCusps: HouseCusp[] | null;
  overview: {
    ascendantSign: SignId | null;
    moonSign: SignId;
    sunSign: SignId;
    currentMaha: DashaPeriod | null;
    currentAntar: DashaPeriod | null;
    currentPratyantar: DashaPeriod | null;
  };
  dasha: {
    balanceAtBirthDays: number;
    tree: DashaPeriod[];
  };
  yogas: YogaFlag[];
  kp: {
    cusps: KpCusp[];
    planets: KpPlanet[];
    significators: Array<{ house: number; significators: PlanetId[] }>;
  } | null;
  panchang: BirthPanchang | null;
  dignities: PlanetDignity[];
  vargas: {
    d3: VargaChart | null;
    d7: VargaChart | null;
    d9: VargaChart | null;
    d10: VargaChart | null;
    d12: VargaChart | null;
  };
  aspects: GrahaAspect[];
  transits: TransitSnapshot | null;
  lalKitab: LalKitabReport | null;
  verdicts: {
    vedic: EngineVerdict[];
    kp: EngineVerdict[];
    blended: BlendedVerdict[];
  };
  /** Which facts hold across the possible birth window (engine 2.3+). */
  timeCertainty?: TimeCertainty;
  /** Multi-method agreements, rebuilt on every read (see lib/astrology/live.ts). */
  claims?: FusedClaim[];
  fusionVersion?: string;
  predictionsText?: {
    language: "en" | "hi";
    portrait: string;
    areas: Record<LifeArea, AreaPrediction>;
    generatedAt: string;
    /** How the prose was produced — llm when Groq succeeded, rules on fallback. */
    source?: "llm" | "rules";
  };
  /** LLM-reasoned house-by-house reading (grounded in the computed placements). */
  housesText?: {
    language: "en" | "hi";
    houses: HouseReading[];
    generatedAt: string;
    source?: "llm" | "rules";
  };
};

export type HouseStrengthLevel = "weak" | "moderate" | "strong" | "complex";

export type HouseReading = {
  house: number;
  strength: HouseStrengthLevel;
  /** One-line justification citing the concrete chart factors. */
  why: string;
  /** Plain-language meaning for this life area (2 sentences). */
  meaning: string;
};

export type AstrologyMember = {
  id: string;
  userId: string;
  name: string;
  relationship: Relationship;
  dob: string;
  tob: string | null;
  tobUnknown: boolean;
  tobPrecision: TobPrecision;
  tobWindowMinutes: number | null;
  gender: Gender | null;
  placeLabel: string;
  lat: number;
  lng: number;
  ianaTz: string;
  utcOffsetMinutes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type GeocodeResult = {
  label: string;
  lat: number;
  lng: number;
  ianaTz: string;
};
