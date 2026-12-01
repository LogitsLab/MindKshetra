import type {
  AreaFact,
  BlendedVerdict,
  ChartPayload,
  DashaPeriod,
  EngineVerdict,
  LifeArea,
  PlanetId,
  SignId,
} from "@/lib/astrology/types";
import type { HouseSignificators } from "@/lib/astrology/kp";
import { SIGNS } from "@/lib/astrology/signs";

export const LIFE_AREAS: LifeArea[] = [
  "career",
  "marriage",
  "health",
  "finance",
  "education",
  "travel",
];

/** Classical house focus per life area. */
export const VEDIC_HOUSES: Record<LifeArea, number[]> = {
  career: [10, 6, 2],
  marriage: [7, 2, 11],
  health: [1, 6, 8],
  finance: [2, 11, 5],
  education: [4, 5, 9],
  travel: [3, 9, 12],
};

export const AREA_LABEL: Record<LifeArea, string> = {
  career: "career and vocation",
  marriage: "relationships and partnership",
  health: "vitality and wellbeing",
  finance: "wealth and resources",
  education: "learning and wisdom",
  travel: "movement and journeys",
};

const SIGN_LORDS: Record<SignId, PlanetId> = {
  aries: "mars",
  taurus: "venus",
  gemini: "mercury",
  cancer: "moon",
  leo: "sun",
  virgo: "mercury",
  libra: "venus",
  scorpio: "mars",
  sagittarius: "jupiter",
  capricorn: "saturn",
  aquarius: "saturn",
  pisces: "jupiter",
};

const PLANET_NATURE: Partial<Record<PlanetId, string>> = {
  sun: "authority, visibility, and purpose",
  moon: "emotions, care, and daily rhythm",
  mars: "drive, conflict, and decisive action",
  mercury: "communication, skill, and adaptability",
  jupiter: "growth, guidance, and opportunity",
  venus: "harmony, affection, and aesthetic value",
  saturn: "structure, delay, and long effort",
  rahu: "ambition, disruption, and unconventional paths",
  ketu: "detachment, insight, and past patterns",
};

/**
 * The ascendant only counts when it holds across the whole possible birth
 * window. A noon cast for an unknown time still draws a wheel, but its houses
 * must not feed readings as if they were known.
 */
export function readableAscIndex(chart: ChartPayload): number | null {
  const fixed = chart.timeCertainty
    ? chart.timeCertainty.facts.lagna?.status === "fixed"
    : !chart.tobUnknown;
  return fixed ? (chart.ascendant?.signIndex ?? null) : null;
}

export function factFixed(chart: ChartPayload, key: string): boolean {
  return chart.timeCertainty
    ? chart.timeCertainty.facts[key]?.status === "fixed"
    : !chart.tobUnknown;
}

/** The navamsa ascendant changes every ~13 minutes: it needs the exact time. */
export function navamsaAscReadable(chart: ChartPayload): boolean {
  return factFixed(chart, "d9.lagna");
}

/** Dasha lords only count when the Moon's nakshatra holds across the window. */
export function dashaReadable(chart: ChartPayload): boolean {
  return chart.timeCertainty
    ? chart.timeCertainty.facts["dasha.lords"]?.status === "fixed"
    : !chart.tobUnknown;
}

function houseSign(ascSignIndex: number | null, house: number): SignId | null {
  if (ascSignIndex == null) return null;
  return SIGNS[(ascSignIndex + house - 1) % 12];
}

function houseLord(ascSignIndex: number | null, house: number): PlanetId | null {
  const sign = houseSign(ascSignIndex, house);
  return sign ? SIGN_LORDS[sign] : null;
}

function findPlanet(chart: ChartPayload, id: PlanetId) {
  return chart.planets.find((p) => p.id === id);
}

function occupantsOf(chart: ChartPayload, house: number): PlanetId[] {
  if (readableAscIndex(chart) == null) return [];
  return chart.planets
    .filter((p) => p.house === house)
    .map((p) => p.id);
}

function currentLords(chart: ChartPayload): {
  maha: PlanetId | null;
  antar: PlanetId | null;
  mahaWindow: string | null;
  antarWindow: string | null;
} {
  if (!dashaReadable(chart)) {
    return { maha: null, antar: null, mahaWindow: null, antarWindow: null };
  }
  const maha = chart.overview.currentMaha;
  const antar = chart.overview.currentAntar;
  return {
    maha: maha?.lord ?? null,
    antar: antar?.lord ?? null,
    mahaWindow: maha ? `${maha.start} → ${maha.end}` : null,
    antarWindow: antar ? `${antar.start} → ${antar.end}` : null,
  };
}

function buildHouseFact(
  chart: ChartPayload,
  house: number,
  significators: HouseSignificators[] | null
): AreaFact {
  const ascIdx = readableAscIndex(chart);
  const sign = houseSign(ascIdx, house);
  const lord = houseLord(ascIdx, house);
  const lordPos = lord ? findPlanet(chart, lord) : undefined;
  const cusp = chart.kp?.cusps.find((c) => c.house === house);
  return {
    house,
    sign,
    lord,
    lordHouse: ascIdx != null ? (lordPos?.house ?? null) : null,
    lordSign: lordPos?.sign ?? null,
    occupants: occupantsOf(chart, house),
    cuspStarLord: cusp?.starLord,
    cuspSubLord: cusp?.subLord,
  };
}

function describeHouse(fact: AreaFact): string {
  const bits: string[] = [`House ${fact.house}`];
  if (fact.sign) bits.push(`in ${fact.sign}`);
  if (fact.lord) {
    bits.push(
      `ruled by ${fact.lord}` +
        (fact.lordHouse != null ? ` (placed in house ${fact.lordHouse}` : "") +
        (fact.lordSign ? ` / ${fact.lordSign}` : "") +
        (fact.lordHouse != null ? ")" : "")
    );
  }
  if (fact.occupants.length) {
    bits.push(`occupied by ${fact.occupants.join(", ")}`);
  } else {
    bits.push("no planet occupying");
  }
  if (fact.cuspSubLord) {
    bits.push(`cusp sub-lord ${fact.cuspSubLord}`);
  }
  return bits.join("; ");
}

function strengthsFromFacts(
  lifeArea: LifeArea,
  facts: AreaFact[],
  maha: PlanetId | null,
  antar: PlanetId | null
): string[] {
  const out: string[] = [];
  for (const f of facts) {
    if (f.occupants.includes("jupiter")) {
      out.push(`Jupiter in house ${f.house} supports expansion in ${AREA_LABEL[lifeArea]}.`);
    }
    if (f.occupants.includes("venus") && (lifeArea === "marriage" || lifeArea === "finance")) {
      out.push(`Venus in house ${f.house} favours ease and attraction here.`);
    }
    if (f.lord && (f.lord === maha || f.lord === antar)) {
      out.push(`House ${f.house} lord ${f.lord} is active in the current dasha.`);
    }
    if (f.lordHouse === 10 || f.lordHouse === 11 || f.lordHouse === 9) {
      out.push(
        `Lord of house ${f.house} placed in house ${f.lordHouse} links this area to visible results.`
      );
    }
  }
  return out.slice(0, 4);
}

function tensionsFromFacts(lifeArea: LifeArea, facts: AreaFact[]): string[] {
  const out: string[] = [];
  for (const f of facts) {
    if (f.occupants.includes("saturn")) {
      out.push(
        `Saturn in house ${f.house} can slow ${AREA_LABEL[lifeArea]} and demand patience.`
      );
    }
    if (f.occupants.includes("mars") && (lifeArea === "marriage" || lifeArea === "health")) {
      out.push(`Mars in house ${f.house} adds heat — assertiveness or friction.`);
    }
    if (f.occupants.includes("rahu") || f.occupants.includes("ketu")) {
      const node = f.occupants.includes("rahu") ? "rahu" : "ketu";
      out.push(
        `${node} in house ${f.house} brings unconventional or unsettled patterns.`
      );
    }
    if (f.lordHouse === 6 || f.lordHouse === 8 || f.lordHouse === 12) {
      out.push(
        `Lord of house ${f.house} in house ${f.lordHouse} can complicate outcomes until effort lands.`
      );
    }
  }
  return out.slice(0, 4);
}

export function buildVedicVerdicts(
  chart: ChartPayload,
  significators: HouseSignificators[] | null
): EngineVerdict[] {
  const { maha, antar, mahaWindow, antarWindow } = currentLords(chart);
  const ascIdx = readableAscIndex(chart);

  return LIFE_AREAS.map((lifeArea) => {
    const houses = VEDIC_HOUSES[lifeArea];
    const houseDetails = houses.map((h) =>
      buildHouseFact(chart, h, significators)
    );
    const strengths = strengthsFromFacts(lifeArea, houseDetails, maha, antar);
    const tensions = tensionsFromFacts(lifeArea, houseDetails);
    // "House 7; no planet occupying" is not a fact when the ascendant isn't
    // known — it would only describe the noon guess.
    const narrativeBullets =
      ascIdx != null ? houseDetails.map(describeHouse) : [];

    if (lifeArea === "marriage" && chart.vargas?.d9) {
      const d9 = chart.vargas.d9;
      const d9Venus = d9.planets.find((p) => p.id === "venus");
      const d9Moon = d9.planets.find((p) => p.id === "moon");
      if (d9.ascendant?.sign && navamsaAscReadable(chart)) {
        narrativeBullets.push(
          `Navamsa lagna in ${d9.ascendant.sign} colours partnership temperament.`
        );
      }
      if (d9Venus?.house != null && navamsaAscReadable(chart)) {
        strengths.push(
          `Venus in Navamsa house ${d9Venus.house} supports relationship themes.`
        );
      }
      if (d9Moon?.sign && factFixed(chart, "moon.d9")) {
        narrativeBullets.push(`Navamsa Moon in ${d9Moon.sign}.`);
      }
    }

    if (lifeArea === "career" && chart.vargas?.d10) {
      const d10 = chart.vargas.d10;
      const d10Sun = d10.planets.find((p) => p.id === "sun");
      const d10Sat = d10.planets.find((p) => p.id === "saturn");
      if (d10.ascendant?.sign && factFixed(chart, "d10.lagna")) {
        narrativeBullets.push(
          `Dashamsa (D10) lagna in ${d10.ascendant.sign} colours vocation style.`
        );
      }
      if (d10Sun?.house != null && factFixed(chart, "d10.lagna")) {
        strengths.push(
          `Sun in Dashamsa house ${d10Sun.house} supports career visibility.`
        );
      }
      if (d10Sat?.house != null && factFixed(chart, "d10.lagna")) {
        narrativeBullets.push(
          `Saturn in Dashamsa house ${d10Sat.house} shapes work endurance.`
        );
      }
    }

    // "Pressure on this area's planets" reads a house: it needs the ascendant,
    // and a Moon target needs its sign to hold across the window.
    if (chart.aspects?.length && ascIdx != null) {
      const tense = chart.aspects.filter(
        (a) =>
          (a.from === "saturn" || a.from === "mars") &&
          (a.to !== "moon" || factFixed(chart, "moon.sign")) &&
          houses.some((h) => {
            const target = chart.planets.find((p) => p.id === a.to);
            return target?.house === h;
          })
      );
      for (const a of tense.slice(0, 2)) {
        tensions.push(
          `${a.from} aspects ${a.to} (${a.housesApart}th) — pressure on this area's planets.`
        );
      }
    }

    const occupants = houseDetails.flatMap((h) => h.occupants);
    const lords = houseDetails
      .map((h) => h.lord)
      .filter(Boolean) as PlanetId[];

    const themeParts: string[] = [];
    themeParts.push(
      `${AREA_LABEL[lifeArea]} is read mainly from houses ${houses.join(", ")}.`
    );
    if (occupants.length) {
      themeParts.push(
        `Key occupants: ${Array.from(new Set(occupants)).join(", ")}.`
      );
    }
    if (lords.length) {
      themeParts.push(
        `Relevant house lords: ${Array.from(new Set(lords)).join(", ")}.`
      );
      for (const lord of Array.from(new Set(lords)).slice(0, 3)) {
        const nature = PLANET_NATURE[lord];
        if (nature) themeParts.push(`${lord} brings ${nature}.`);
      }
    }
    if (ascIdx == null) {
      themeParts.push(
        "Birth time not exact — the ascendant, house lords and occupancy can't be read."
      );
    }

    const dashaSupports = Boolean(
      (maha && (occupants.includes(maha) || lords.includes(maha))) ||
        (antar && (occupants.includes(antar) || lords.includes(antar)))
    );

    const timing = !dashaReadable(chart)
      ? "Dasha periods depend on the Moon's nakshatra, which changed during the possible birth window — they need a birth time."
      : maha
      ? dashaSupports
        ? `Current ${maha}${antar ? `–${antar}` : ""} dasha (${mahaWindow}${
            antarWindow ? `; antar ${antarWindow}` : ""
          }) activates this area — nearer-term movement is more likely.`
        : `Current ${maha}${antar ? `–${antar}` : ""} dasha (${mahaWindow}) is not a primary activator here — themes develop more gradually.`
      : "Dasha timing is limited without a precise birth time.";

    return {
      lifeArea,
      theme: themeParts.join(" "),
      timing,
      signals: [
        ...occupants.map((p) => `occ:${p}`),
        ...lords.map((p) => `lord:${p}`),
        ...(maha ? [`maha:${maha}`] : []),
        ...(antar ? [`antar:${antar}`] : []),
      ],
      facts: {
        focusHouses: houses,
        houseDetails,
        dashaSupports,
        mahaLord: maha,
        antarLord: antar,
        mahaWindow,
        antarWindow,
        significators: [],
        strengths,
        tensions,
        narrativeBullets,
      },
    };
  });
}

export function buildKpVerdicts(
  chart: ChartPayload,
  significators: HouseSignificators[]
): EngineVerdict[] {
  const { maha, antar, mahaWindow, antarWindow } = currentLords(chart);

  return LIFE_AREAS.map((lifeArea) => {
    const houses = VEDIC_HOUSES[lifeArea];
    const houseDetails = houses.map((h) =>
      buildHouseFact(chart, h, significators)
    );
    const sigs = significators
      .filter((s) => houses.includes(s.house))
      .flatMap((s) => s.significators);
    const unique = Array.from(new Set(sigs));
    const dashaSupports = Boolean(
      (maha && unique.includes(maha)) || (antar && unique.includes(antar))
    );

    const strengths: string[] = [];
    const tensions: string[] = [];
    if (dashaSupports) {
      strengths.push(
        `Current dasha lord(s) appear among significators for houses ${houses.join("/")}.`
      );
    } else {
      tensions.push(
        `Current dasha lords are not primary significators for houses ${houses.join("/")} — timing is softer.`
      );
    }
    for (const h of houseDetails) {
      if (h.cuspSubLord) {
        strengths.push(
          `House ${h.house} cusp sub-lord is ${h.cuspSubLord} — results lean toward that planet’s agenda.`
        );
      }
    }

    const narrativeBullets = [
      `Significators for ${AREA_LABEL[lifeArea]}: ${unique.slice(0, 8).join(", ") || "none clear"}.`,
      ...houseDetails.map(
        (h) =>
          `House ${h.house} cusp: star ${h.cuspStarLord ?? "—"}, sub ${h.cuspSubLord ?? "—"}.`
      ),
    ];

    return {
      lifeArea,
      theme: `Significators shaping ${AREA_LABEL[lifeArea]}: ${
        unique.slice(0, 6).join(", ") || "diffuse"
      }.`,
      timing: dashaSupports
        ? `Dasha lords participate in significators — nearer-term events for this area are more activated (${mahaWindow}).`
        : `Dasha lords sit outside primary significators — expect quieter timing through ${mahaWindow ?? "this period"}.`,
      signals: unique.slice(0, 10).map((p) => `sig:${p}`),
      facts: {
        focusHouses: houses,
        houseDetails,
        dashaSupports,
        mahaLord: maha,
        antarLord: antar,
        mahaWindow,
        antarWindow,
        significators: unique,
        strengths: strengths.slice(0, 4),
        tensions: tensions.slice(0, 4),
        narrativeBullets,
      },
    };
  });
}

/**
 * How many planets both systems point at. Signals are written `occ:venus`,
 * `lord:mars`, `maha:…` on the Vedic side and `sig:venus` on the KP side, so
 * comparing the raw strings always gave 0 — confidence then rested on the
 * dasha alone. Compare the planet ids instead.
 */
/** Shared planets over the smaller side's planets (0 when either side is empty). */
export function agreementRatio(a: string[], b: string[]): number {
  const planet = (s: string) => s.slice(s.indexOf(":") + 1);
  const as = new Set(a.map(planet));
  const bs = new Set(b.map(planet));
  const smaller = Math.min(as.size, bs.size);
  return smaller === 0 ? 0 : overlap(a, b) / smaller;
}

export function overlap(a: string[], b: string[]): number {
  const planet = (s: string) => s.slice(s.indexOf(":") + 1);
  const as = new Set(a.map(planet));
  const bs = new Set(b.map(planet));
  let n = 0;
  as.forEach((p) => {
    if (bs.has(p)) n++;
  });
  return n;
}

export function blendVerdicts(
  vedic: EngineVerdict[],
  kp: EngineVerdict[]
): BlendedVerdict[] {
  return LIFE_AREAS.map((lifeArea) => {
    const v = vedic.find((x) => x.lifeArea === lifeArea)!;
    const k = kp.find((x) => x.lifeArea === lifeArea)!;
    const shared = overlap(v.signals, k.signals);
    const agreement = agreementRatio(v.signals, k.signals);
    // Agreement is the share of planets both systems name (KP significator
    // lists are long, so a raw count of 2 would make nearly every area "high").
    const confidence: BlendedVerdict["confidence"] =
      (v.facts.dashaSupports && k.facts.dashaSupports) ||
      (agreement >= 0.5 && (v.facts.dashaSupports || k.facts.dashaSupports))
        ? "high"
        : agreement >= 0.5 || v.facts.dashaSupports || k.facts.dashaSupports
          ? "medium"
          : "low";

    const strengths = Array.from(
      new Set([...v.facts.strengths, ...k.facts.strengths])
    ).slice(0, 5);
    const tensions = Array.from(
      new Set([...v.facts.tensions, ...k.facts.tensions])
    ).slice(0, 5);
    const narrativeBullets = [
      ...v.facts.narrativeBullets,
      ...k.facts.narrativeBullets.filter((b) => b.startsWith("Significators")),
    ].slice(0, 8);

    return {
      lifeArea,
      theme: v.theme,
      timing: k.timing,
      confidence,
      notes: [
        `theme_source:chart_houses`,
        `timing_source:significators_dasha`,
        `signal_overlap:${shared}`,
      ],
      strengths,
      tensions,
      narrativeBullets,
      dashaSupports: v.facts.dashaSupports || k.facts.dashaSupports,
      mahaLord: v.facts.mahaLord,
      antarLord: v.facts.antarLord,
      mahaWindow: v.facts.mahaWindow,
      antarWindow: v.facts.antarWindow,
    };
  });
}

export function buildAllVerdicts(
  chart: ChartPayload,
  significators: HouseSignificators[] | null
): ChartPayload["verdicts"] {
  const vedic = buildVedicVerdicts(chart, significators);
  const kp =
    significators && !chart.tobUnknown
      ? buildKpVerdicts(chart, significators)
      : LIFE_AREAS.map((lifeArea) => ({
          lifeArea,
          theme: `${AREA_LABEL[lifeArea]} timing needs a known birth time for cusp significators.`,
          timing: "Birth time unknown — precise event timing disabled.",
          signals: [],
          facts: {
            focusHouses: VEDIC_HOUSES[lifeArea],
            houseDetails: [],
            dashaSupports: false,
            mahaLord: dashaReadable(chart)
              ? (chart.overview.currentMaha?.lord ?? null)
              : null,
            antarLord: dashaReadable(chart)
              ? (chart.overview.currentAntar?.lord ?? null)
              : null,
            mahaWindow:
              dashaReadable(chart) && chart.overview.currentMaha
                ? `${chart.overview.currentMaha.start} → ${chart.overview.currentMaha.end}`
                : null,
            antarWindow: null,
            significators: [],
            strengths: [],
            tensions: [
              "Birth time unknown — Ascendant and house-based timing are limited.",
            ],
            narrativeBullets: [],
          },
        }));
  const blended = blendVerdicts(vedic, kp);
  return { vedic, kp, blended };
}

const MISSING_PLAIN: Record<string, string> = {
  lagna: "the ascendant and the houses (and house-based yogas)",
  "d9.lagna": "the navamsa ascendant",
  "kp.cusps": "KP cusps and sub lords",
  "moon.sign": "the Moon sign",
  "dasha.lords": "the dasha periods",
  "dasha.dates": "exact dasha dates (only ranges are known)",
};

export function summarizeDasha(period: DashaPeriod | null): string {
  if (!period) return "none";
  return `${period.lord} (${period.start} → ${period.end})`;
}

/** Prioritized factual pack for chat — short enough to stay in focus. */
export function buildChartChatContext(chart: ChartPayload): string {
  const moon = chart.planets.find((p) => p.id === "moon");
  const lagnaOk = readableAscIndex(chart) != null;
  const moonSignOk = factFixed(chart, "moon.sign");
  const moonNakOk = factFixed(chart, "moon.nakshatra");
  const dashaOk = dashaReadable(chart);
  const planets = chart.planets
    .filter((p) => p.id !== "ascendant")
    .map((p) => {
      if (p.id === "moon" && !moonSignOk) {
        return "moon: sign not knowable without the birth time (it changes sign that day)";
      }
      return (
        `${p.id}: ${p.sign} ${p.degreeInSign.toFixed(1)}°` +
        (lagnaOk && p.house != null ? `, house ${p.house}` : "") +
        (p.id !== "moon" || moonNakOk ? `, ${p.nakshatra} p${p.pada}` : "") +
        (p.retrograde ? " R" : "")
      );
    })
    .join("\n");

  const yogas = chart.yogas
    .filter((y) => y.present)
    .slice(0, 5)
    .map((y) => `${y.name} — ${y.detail}`)
    .join("\n");

  const agreements = (chart.claims ?? [])
    .filter((c) => c.label !== "hidden")
    .map(
      (c) =>
        `${c.domain}: ${c.title.en} [${c.label}${c.activeNow ? ", active in the current dasha" : ""}]` +
        `\n  because: ${c.supports.map((e) => e.explain.en).join(" | ")}` +
        (c.opposes.length
          ? `\n  pulls the other way: ${c.opposes.map((e) => e.explain.en).join(" | ")}`
          : "")
    )
    .join("\n");

  const tc = chart.timeCertainty;
  const unknowable = (tc?.missing ?? []).map((m) => MISSING_PLAIN[m.key] ?? m.key);

  const areas = chart.verdicts.blended
    .map((b) => {
      const cite = [
        ...b.strengths.slice(0, 2),
        ...b.tensions.slice(0, 1),
      ].join(" | ");
      return `${b.lifeArea} [${b.confidence}${b.dashaSupports ? ", dasha-active" : ""}]: ${b.timing}${cite ? `\n  anchors: ${cite}` : ""}`;
    })
    .join("\n");

  return [
    "## Snapshot",
    `Name: ${chart.birth.name || "Native"}`,
    `As of: ${chart.asOfDate}`,
    `Birth: ${chart.birth.dob}${chart.birth.tob ? ` ${chart.birth.tob}` : ""} · ${chart.birth.placeLabel}`,
    `Birth time: ${tc?.precision ?? (chart.tobUnknown ? "unknown" : "exact")}`,
    `Asc: ${lagnaOk ? (chart.overview.ascendantSign ?? "unknown") : "not knowable without the birth time"} · Sun: ${chart.overview.sunSign} · Moon: ${
      moonSignOk ? chart.overview.moonSign : "not knowable without the birth time"
    }${moon && moonNakOk ? ` (${moon.nakshatra} p${moon.pada})` : ""}`,
    unknowable.length
      ? `NOT KNOWABLE for this person (never state or guess these): ${unknowable.join("; ")}.`
      : null,
    "",
    "## Dasha now",
    ...(dashaOk
      ? [
          `Maha: ${summarizeDasha(chart.overview.currentMaha)}`,
          `Antar: ${summarizeDasha(chart.overview.currentAntar)}`,
          `Pratyantar: ${summarizeDasha(chart.overview.currentPratyantar)}`,
        ]
      : ["Not knowable: the Moon changed nakshatra during the possible birth window."]),
    "",
    "## Planets",
    planets,
    "",
    yogas ? `## Yogas present\n${yogas}` : null,
    chart.vargas?.d9 && factFixed(chart, "d9.lagna")
      ? `Navamsa lagna: ${chart.vargas.d9.ascendant?.sign ?? "—"}; D9 Moon: ${chart.vargas.d9.planets.find((p) => p.id === "moon")?.sign ?? "—"}`
      : null,
    chart.vargas?.d10 && factFixed(chart, "d10.lagna")
      ? `Dashamsa lagna: ${chart.vargas.d10.ascendant?.sign ?? "—"}; D10 Sun house: ${chart.vargas.d10.planets.find((p) => p.id === "sun")?.house ?? "—"}`
      : null,
    chart.transits?.emphasis?.length
      ? `Transits: ${chart.transits.emphasis.join("; ")}`
      : null,
    chart.transits?.hits?.length
      ? `Transit hits: ${chart.transits.hits
          .slice(0, 4)
          .map((h) => `${h.transitPlanet}→${h.natalPlanet} (${h.orb}°)`)
          .join("; ")}`
      : null,
    "",
    agreements
      ? `## What the methods agree on (lead with these; never contradict them)\n${agreements}`
      : null,
    "",
    "## Life areas (use these anchors)",
    areas,
  ]
    .filter((line) => line != null)
    .join("\n");
}
