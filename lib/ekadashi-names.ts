import namesData from "@/data/ekadashi-names.json";

/**
 * What the engine does not say about an Ekadashi: other common names, a short
 * note and one paired Gita verse, from data/ekadashi-names.json.
 *
 * The engine names every Ekadashi (ekadashiFor in lib/astrology/masa.ts, which
 * also gives the id these entries are keyed by); this table never restates a
 * name, a month or a date. test/ekadashi.test.ts checks that every engine id
 * has exactly one entry here and that no entry is left without one.
 *
 * No engine imports: a lookup over static data.
 */

export type EkadashiDetails = {
  alsoKnownAsEn: string[];
  alsoKnownAsHi: string[];
  noteEn: string | null;
  noteHi: string | null;
  /** "2.47": chapter.verse in data/slokas.json. */
  verseRef: string;
};

type RawDetails = {
  alsoKnownAsEn?: string[];
  alsoKnownAsHi?: string[];
  noteEn?: string;
  noteHi?: string;
  verseRef: string;
};

const raw = (namesData as { ekadashis: Record<string, RawDetails> }).ekadashis;

/** By the engine's Ekadashi id ("mokshada", "padmini" …). */
export const EKADASHI_DETAILS: Readonly<Record<string, EkadashiDetails>> =
  Object.fromEntries(
    Object.entries(raw).map(([id, r]) => [
      id,
      {
        alsoKnownAsEn: r.alsoKnownAsEn ?? [],
        alsoKnownAsHi: r.alsoKnownAsHi ?? [],
        noteEn: r.noteEn ?? null,
        noteHi: r.noteHi ?? null,
        verseRef: r.verseRef,
      },
    ])
  );

export function ekadashiDetails(id: string): EkadashiDetails | undefined {
  return Object.prototype.hasOwnProperty.call(EKADASHI_DETAILS, id)
    ? EKADASHI_DETAILS[id]
    : undefined;
}
