import type { FactView } from "@/lib/astrology/facts";
import { PLANET_LABELS, SIGN_LABELS } from "@/lib/astrology/signs";
import type {
  ClaimEvidence,
  DignityKind,
  PlanetId,
  SignId,
} from "@/lib/astrology/types";
import type { ClaimId } from "@/lib/astrology/fusion/claims";

/**
 * Rule library (marriage pilot). Rules are split by the time they need:
 * a rule lists every fact it reads in `requires`, and it is only evaluated when
 * all of them hold across the possible birth window. Otherwise it is listed as
 * locked in the Why sheet. Accessors on FactView also return null for facts
 * that aren't fixed, so a rule can't read a guessed value by accident.
 *
 * Weights are reviewed heuristics, never shown and never probabilities.
 * `source.kind`:
 *   classical — a standard Parashari reading (to be cited by the reviewer)
 *   kp        — a standard KP test
 *   house     — a MindKshetra heuristic, kept modest and flagged as such
 * Every rule here is `reviewed: false` until a Jyotish reader signs it off.
 */

export type Layer = "signs" | "D1" | "D9" | "KP";

export type RuleHit = {
  explain: { en: string; hi: string };
  keyPlanets: PlanetId[];
};

export type Rule = {
  id: string;
  family: ClaimEvidence["family"];
  layer: Layer;
  claimId: ClaimId;
  direction: "support" | "oppose";
  weight: number;
  requires: string[];
  source: { kind: "classical" | "kp" | "house"; reviewed: boolean };
  evaluate: (f: FactView) => RuleHit | null;
};

export const METHOD_LABELS: Record<Layer, { en: string; hi: string }> = {
  signs: { en: "Planet signs", hi: "ग्रहों की राशियाँ" },
  D1: { en: "Birth chart (D1)", hi: "जन्म कुंडली (D1)" },
  D9: { en: "Navamsa (D9)", hi: "नवांश (D9)" },
  KP: { en: "KP cusps", hi: "KP भाव-संधि" },
};

/** Facts that change within minutes: locked until an exact time, not just a time. */
export function needsExactTime(key: string): boolean {
  return (
    key.startsWith("kp.") ||
    key === "d9.lagna" ||
    key === "d10.lagna" ||
    key === "moon.d9" ||
    key === "moon.d10"
  );
}

const ORD_EN = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"];
const ORD_HI = ["", "पहले", "दूसरे", "तीसरे", "चौथे", "पाँचवें", "छठे", "सातवें", "आठवें", "नौवें", "दसवें", "ग्यारहवें", "बारहवें"];

const pl = (p: PlanetId) => PLANET_LABELS[p];
const sg = (s: SignId) => SIGN_LABELS[s];

const STRONG: DignityKind[] = ["exalted", "own", "mooltrikona"];
const DIGNITY_WORDS: Partial<Record<DignityKind, { en: string; hi: string }>> = {
  exalted: { en: "exalted", hi: "उच्च" },
  own: { en: "own sign", hi: "स्वराशि" },
  mooltrikona: { en: "mooltrikona", hi: "मूलत्रिकोण" },
};

function listEn(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
function listHi(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} और ${items[items.length - 1]}`;
}
const houses = (hs: number[]) => hs.join(", ");

/** 7th cusp sub lord with its KP significations, or null. */
function kp7(f: FactView): { sub: PlanetId; sig: number[] } | null {
  const cusp = f.kpCusp(7);
  if (!cusp) return null;
  const sig = f.kpSignifies(cusp.subLord);
  return sig ? { sub: cusp.subLord, sig } : null;
}

export const MARRIAGE_RULES: Rule[] = [
  // ── marriage_supported ───────────────────────────────────────────────
  {
    id: "venus_dignified",
    family: "parashari",
    layer: "signs",
    claimId: "marriage_supported",
    direction: "support",
    weight: 0.6,
    requires: ["planet.sign.venus"],
    source: { kind: "classical", reviewed: false },
    evaluate(f) {
      const d = f.dignityOf("venus");
      const s = f.signOf("venus");
      if (!d || !s || !STRONG.includes(d)) return null;
      const w = DIGNITY_WORDS[d]!;
      return {
        keyPlanets: ["venus"],
        explain: {
          en: `Venus, the natural significator of partnership, is strong in ${sg(s).en} (${w.en}).`,
          hi: `साझेदारी का नैसर्गिक कारक शुक्र ${sg(s).hi} में बली है (${w.hi})।`,
        },
      };
    },
  },
  {
    id: "venus_debilitated",
    family: "parashari",
    layer: "signs",
    claimId: "marriage_supported",
    direction: "oppose",
    weight: 0.4,
    requires: ["planet.sign.venus"],
    source: { kind: "classical", reviewed: false },
    evaluate(f) {
      if (f.dignityOf("venus") !== "debilitated") return null;
      return {
        keyPlanets: ["venus"],
        explain: {
          en: "Venus is debilitated in Virgo, so ease in partnership may take more care.",
          hi: "शुक्र कन्या में नीच का है, इसलिए साझेदारी में सहजता के लिए अधिक ध्यान चाहिए।",
        },
      };
    },
  },
  {
    id: "lord7_kendra_trikona",
    family: "parashari",
    layer: "D1",
    claimId: "marriage_supported",
    direction: "support",
    weight: 0.7,
    requires: ["lagna"],
    source: { kind: "classical", reviewed: false },
    evaluate(f) {
      const lord = f.lordOf(7);
      const h = lord ? f.houseOf(lord) : null;
      if (!lord || h == null || ![1, 4, 5, 7, 9, 10].includes(h)) return null;
      return {
        keyPlanets: [lord],
        explain: {
          en: `The 7th lord, ${pl(lord).en}, sits in the ${ORD_EN[h]} house, an angle or trine that supports partnership.`,
          hi: `सप्तमेश ${pl(lord).hi} ${ORD_HI[h]} भाव में है, जो केंद्र या त्रिकोण है और साझेदारी का साथ देता है।`,
        },
      };
    },
  },
  {
    id: "lord7_dignified",
    family: "parashari",
    layer: "D1",
    claimId: "marriage_supported",
    direction: "support",
    weight: 0.55,
    requires: ["lagna"],
    source: { kind: "classical", reviewed: false },
    evaluate(f) {
      const lord = f.lordOf(7);
      if (!lord) return null;
      const d = f.dignityOf(lord);
      const s = f.signOf(lord);
      if (!d || !s || !STRONG.includes(d)) return null;
      const w = DIGNITY_WORDS[d]!;
      return {
        keyPlanets: [lord],
        explain: {
          en: `The 7th lord, ${pl(lord).en}, is strong in ${sg(s).en} (${w.en}).`,
          hi: `सप्तमेश ${pl(lord).hi} ${sg(s).hi} में बली है (${w.hi})।`,
        },
      };
    },
  },
  {
    id: "jupiter_on_7",
    family: "parashari",
    layer: "D1",
    claimId: "marriage_supported",
    direction: "support",
    weight: 0.5,
    requires: ["lagna", "planet.sign.jupiter"],
    source: { kind: "classical", reviewed: false },
    evaluate(f) {
      const h = f.houseOf("jupiter");
      if (h == null) return null;
      if (h === 7) {
        return {
          keyPlanets: ["jupiter"],
          explain: {
            en: "Jupiter occupies the 7th house, a protective influence on partnership.",
            hi: "गुरु सातवें भाव में है, जो साझेदारी पर रक्षक प्रभाव है।",
          },
        };
      }
      // Jupiter's full aspects fall on the 5th, 7th and 9th houses from itself.
      const aspected = [4, 6, 8].map((k) => ((h - 1 + k) % 12) + 1);
      if (!aspected.includes(7)) return null;
      return {
        keyPlanets: ["jupiter"],
        explain: {
          en: `Jupiter aspects the 7th house from the ${ORD_EN[h]}, a protective influence on partnership.`,
          hi: `गुरु ${ORD_HI[h]} भाव से सातवें भाव पर दृष्टि डालता है, जो साझेदारी पर रक्षक प्रभाव है।`,
        },
      };
    },
  },
  {
    id: "venus_d9_strong",
    family: "parashari",
    layer: "D9",
    claimId: "marriage_supported",
    direction: "support",
    weight: 0.45,
    requires: ["planet.d9.venus"],
    source: { kind: "classical", reviewed: false },
    evaluate(f) {
      const s = f.d9SignOf("venus");
      if (!s || !["taurus", "libra", "pisces"].includes(s)) return null;
      return {
        keyPlanets: ["venus"],
        explain: {
          en: `In the navamsa, Venus is in ${sg(s).en}, where it is strong.`,
          hi: `नवांश में शुक्र ${sg(s).hi} में है, जहाँ वह बली है।`,
        },
      };
    },
  },
  {
    id: "kp_7csl_2_7_11",
    family: "kp",
    layer: "KP",
    claimId: "marriage_supported",
    direction: "support",
    weight: 0.8,
    requires: ["kp.cusp.7"],
    source: { kind: "kp", reviewed: false },
    evaluate(f) {
      const k = kp7(f);
      if (!k) return null;
      const hit = k.sig.filter((h) => [2, 7, 11].includes(h));
      if (hit.length === 0) return null;
      return {
        keyPlanets: [k.sub],
        explain: {
          en: `In KP, the 7th cusp's sub lord, ${pl(k.sub).en}, signifies houses ${houses(hit)}, which supports marriage.`,
          hi: `KP में सातवीं भाव-संधि का उप स्वामी ${pl(k.sub).hi} भाव ${houses(hit)} का कारक है, जो विवाह का साथ देता है।`,
        },
      };
    },
  },
  {
    id: "kp_7csl_detrimental",
    family: "kp",
    layer: "KP",
    claimId: "marriage_supported",
    direction: "oppose",
    weight: 0.45,
    requires: ["kp.cusp.7"],
    source: { kind: "kp", reviewed: false },
    evaluate(f) {
      const k = kp7(f);
      if (!k) return null;
      if (k.sig.some((h) => [2, 7, 11].includes(h))) return null;
      const hit = k.sig.filter((h) => [1, 6, 10].includes(h));
      if (hit.length === 0) return null;
      return {
        keyPlanets: [k.sub],
        explain: {
          en: `In KP, the 7th cusp's sub lord, ${pl(k.sub).en}, links mainly to houses ${houses(hit)}, which slows partnership matters.`,
          hi: `KP में सातवीं भाव-संधि का उप स्वामी ${pl(k.sub).hi} मुख्यतः भाव ${houses(hit)} से जुड़ा है, जो साझेदारी के मामलों को धीमा करता है।`,
        },
      };
    },
  },

  // ── marriage_network ─────────────────────────────────────────────────
  {
    id: "lord7_in_11",
    family: "parashari",
    layer: "D1",
    claimId: "marriage_network",
    direction: "support",
    weight: 0.78,
    requires: ["lagna"],
    source: { kind: "classical", reviewed: false },
    evaluate(f) {
      const lord = f.lordOf(7);
      if (!lord || f.houseOf(lord) !== 11) return null;
      return {
        keyPlanets: [lord],
        explain: {
          en: `The 7th lord, ${pl(lord).en}, sits in the 11th house of friends, circles and gains.`,
          hi: `सप्तमेश ${pl(lord).hi} ग्यारहवें भाव में है, जो मित्रों, दायरे और लाभ का भाव है।`,
        },
      };
    },
  },
  {
    id: "venus_in_11",
    family: "parashari",
    layer: "D1",
    claimId: "marriage_network",
    direction: "support",
    weight: 0.5,
    requires: ["lagna", "planet.sign.venus"],
    source: { kind: "house", reviewed: false },
    evaluate(f) {
      if (f.houseOf("venus") !== 11) return null;
      return {
        keyPlanets: ["venus"],
        explain: {
          en: "Venus sits in the 11th house: affection tends to grow out of friendships and shared circles.",
          hi: "शुक्र ग्यारहवें भाव में है: स्नेह अक्सर मित्रता और साझा दायरे से पनपता है।",
        },
      };
    },
  },
  {
    id: "kp_7csl_signifies_11",
    family: "kp",
    layer: "KP",
    claimId: "marriage_network",
    direction: "support",
    weight: 0.7,
    requires: ["kp.cusp.7"],
    source: { kind: "kp", reviewed: false },
    evaluate(f) {
      const k = kp7(f);
      if (!k || !k.sig.includes(11)) return null;
      return {
        keyPlanets: [k.sub],
        explain: {
          en: `In KP, the 7th cusp's sub lord, ${pl(k.sub).en}, signifies the 11th house of friends and networks.`,
          hi: `KP में सातवीं भाव-संधि का उप स्वामी ${pl(k.sub).hi} ग्यारहवें भाव (मित्र और दायरा) का कारक है।`,
        },
      };
    },
  },
  {
    id: "d9_mercury_in_7",
    family: "parashari",
    layer: "D9",
    claimId: "marriage_network",
    direction: "support",
    weight: 0.48,
    requires: ["d9.lagna", "planet.d9.mercury"],
    source: { kind: "house", reviewed: false },
    evaluate(f) {
      if (f.d9HouseOf("mercury") !== 7) return null;
      return {
        keyPlanets: ["mercury"],
        explain: {
          en: "In the navamsa, Mercury sits in the 7th: conversation and shared ideas colour partnership.",
          hi: "नवांश में बुध सातवें भाव में है: बातचीत और साझा विचार साझेदारी को रंग देते हैं।",
        },
      };
    },
  },

  // ── marriage_non_linear (pressure) ───────────────────────────────────
  {
    id: "lord7_in_dusthana",
    family: "parashari",
    layer: "D1",
    claimId: "marriage_non_linear",
    direction: "support",
    weight: 0.6,
    requires: ["lagna"],
    source: { kind: "classical", reviewed: false },
    evaluate(f) {
      const lord = f.lordOf(7);
      const h = lord ? f.houseOf(lord) : null;
      if (!lord || h == null || ![6, 8, 12].includes(h)) return null;
      return {
        keyPlanets: [lord],
        explain: {
          en: `The 7th lord, ${pl(lord).en}, sits in the ${ORD_EN[h]} house, so partnership may take a longer road.`,
          hi: `सप्तमेश ${pl(lord).hi} ${ORD_HI[h]} भाव में है, इसलिए साझेदारी की राह लंबी हो सकती है।`,
        },
      };
    },
  },
  {
    id: "saturn_in_7",
    family: "parashari",
    layer: "D1",
    claimId: "marriage_non_linear",
    direction: "support",
    weight: 0.55,
    requires: ["lagna", "planet.sign.saturn"],
    source: { kind: "classical", reviewed: false },
    evaluate(f) {
      if (f.houseOf("saturn") !== 7) return null;
      return {
        keyPlanets: ["saturn"],
        explain: {
          en: "Saturn in the 7th asks for patience; commitment tends to grow slowly and last.",
          hi: "सातवें भाव में शनि धैर्य माँगता है; प्रतिबद्धता धीरे बढ़ती है और टिकती है।",
        },
      };
    },
  },
  {
    id: "mars_in_7",
    family: "parashari",
    layer: "D1",
    claimId: "marriage_non_linear",
    direction: "support",
    weight: 0.45,
    requires: ["lagna", "planet.sign.mars"],
    source: { kind: "classical", reviewed: false },
    evaluate(f) {
      if (f.houseOf("mars") !== 7) return null;
      return {
        keyPlanets: ["mars"],
        explain: {
          en: "Mars in the 7th adds heat; clear, kind words help.",
          hi: "सातवें भाव में मंगल गर्मी जोड़ता है; स्पष्ट और कोमल शब्द मदद करते हैं।",
        },
      };
    },
  },
  {
    id: "saturn_with_venus",
    family: "parashari",
    layer: "signs",
    claimId: "marriage_non_linear",
    direction: "support",
    weight: 0.45,
    requires: ["planet.sign.saturn", "planet.sign.venus"],
    source: { kind: "house", reviewed: false },
    evaluate(f) {
      const s = f.signOf("saturn");
      if (!s || s !== f.signOf("venus")) return null;
      return {
        keyPlanets: ["saturn", "venus"],
        explain: {
          en: `Saturn shares ${sg(s).en} with Venus: affection tends to deepen through time and responsibility.`,
          hi: `शनि और शुक्र दोनों ${sg(s).hi} में हैं: स्नेह समय और ज़िम्मेदारी के साथ गहरा होता है।`,
        },
      };
    },
  },
  {
    id: "lord7_with_malefics",
    family: "parashari",
    layer: "D1",
    claimId: "marriage_non_linear",
    direction: "support",
    weight: 0.45,
    requires: ["lagna"],
    source: { kind: "house", reviewed: false },
    evaluate(f) {
      const lord = f.lordOf(7);
      const h = lord ? f.houseOf(lord) : null;
      if (!lord || h == null) return null;
      const with_ = (f.occupants(h) ?? []).filter(
        (p) => p !== lord && ["saturn", "mars", "rahu", "ketu"].includes(p)
      );
      if (with_.length < 2) return null;
      return {
        keyPlanets: [lord, ...with_],
        explain: {
          en: `The 7th lord, ${pl(lord).en}, shares its house with ${listEn(with_.map((p) => pl(p).en))}, a crowded placement.`,
          hi: `सप्तमेश ${pl(lord).hi} अपने भाव में ${listHi(with_.map((p) => pl(p).hi))} के साथ है, जो भीड़ भरी स्थिति है।`,
        },
      };
    },
  },
  {
    id: "d9_moon_saturn_6",
    family: "parashari",
    layer: "D9",
    claimId: "marriage_non_linear",
    direction: "support",
    weight: 0.63,
    requires: ["d9.lagna", "moon.d9", "planet.d9.saturn"],
    source: { kind: "house", reviewed: false },
    evaluate(f) {
      if (f.d9HouseOf("moon") !== 6 || f.d9HouseOf("saturn") !== 6) return null;
      return {
        keyPlanets: ["moon", "saturn"],
        explain: {
          en: "In the navamsa, the Moon and Saturn sit together in the 6th: routines and duties need care in partnership.",
          hi: "नवांश में चंद्र और शनि छठे भाव में साथ हैं: साझेदारी में दिनचर्या और ज़िम्मेदारियों पर ध्यान चाहिए।",
        },
      };
    },
  },
];

export const RULES: Rule[] = [...MARRIAGE_RULES];
