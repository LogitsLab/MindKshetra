import namesData from "@/data/ekadashi-names.json";
import type { LunarMonthId, Paksha } from "@/lib/astrology/festivals";

/**
 * The traditional Ekadashi names in data/ekadashi-names.json, keyed by AMANTA
 * month and paksha, the way lib/astrology/festivals.ts names months. Read the
 * file's `_convention` before editing: lists elsewhere are usually purnimanta,
 * where a krishna-paksha Ekadashi carries the next month's name.
 *
 * No engine imports: a lookup over static data.
 */

export type EkadashiName = {
  nameEn: string;
  nameHi: string;
  alsoKnownAsEn: string[];
  alsoKnownAsHi: string[];
  noteEn: string | null;
  noteHi: string | null;
  /** "2.47": chapter.verse in data/slokas.json. */
  verseRef: string;
};

export type RegularEkadashiName = EkadashiName & {
  month: LunarMonthId;
  paksha: Paksha;
  /** The same Ekadashi's month in the purnimanta reckoning. */
  purnimantaMonth: LunarMonthId;
};

export type AdhikaEkadashiName = EkadashiName & { paksha: Paksha };

type RawName = {
  month?: string;
  paksha: string;
  purnimantaMonth?: string;
  nameEn: string;
  nameHi: string;
  alsoKnownAsEn?: string[];
  alsoKnownAsHi?: string[];
  noteEn?: string;
  noteHi?: string;
  verseRef: string;
};

/** Amanta order, Chaitra first, as LUNAR_MONTHS in lib/astrology/festivals.ts. */
export const AMANTA_MONTHS: readonly LunarMonthId[] = [
  "chaitra",
  "vaishakha",
  "jyeshtha",
  "ashadha",
  "shravana",
  "bhadrapada",
  "ashvina",
  "kartika",
  "margashirsha",
  "pausha",
  "magha",
  "phalguna",
];

function base(raw: RawName): EkadashiName {
  return {
    nameEn: raw.nameEn,
    nameHi: raw.nameHi,
    alsoKnownAsEn: raw.alsoKnownAsEn ?? [],
    alsoKnownAsHi: raw.alsoKnownAsHi ?? [],
    noteEn: raw.noteEn ?? null,
    noteHi: raw.noteHi ?? null,
    verseRef: raw.verseRef,
  };
}

const data = namesData as { ekadashis: RawName[]; adhika: RawName[] };

export const EKADASHI_NAMES: readonly RegularEkadashiName[] = data.ekadashis.map(
  (raw) => ({
    ...base(raw),
    month: raw.month as LunarMonthId,
    paksha: raw.paksha as Paksha,
    purnimantaMonth: raw.purnimantaMonth as LunarMonthId,
  })
);

export const ADHIKA_EKADASHI_NAMES: readonly AdhikaEkadashiName[] = data.adhika.map(
  (raw) => ({ ...base(raw), paksha: raw.paksha as Paksha })
);

/**
 * The month a krishna-paksha Ekadashi is named for in the purnimanta
 * reckoning: the next one. Shukla paksha is the same in both.
 */
export function purnimantaMonthOf(month: LunarMonthId, paksha: Paksha): LunarMonthId {
  if (paksha === "shukla") return month;
  return AMANTA_MONTHS[(AMANTA_MONTHS.indexOf(month) + 1) % 12];
}

/**
 * The traditional name of the Ekadashi in an amanta month and paksha, or of
 * an adhika month's Ekadashi (Padmini, Parama) when `adhika` is set.
 */
export function ekadashiName(
  month: LunarMonthId,
  paksha: Paksha,
  adhika = false
): EkadashiName | undefined {
  if (adhika) return ADHIKA_EKADASHI_NAMES.find((n) => n.paksha === paksha);
  return EKADASHI_NAMES.find((n) => n.month === month && n.paksha === paksha);
}
