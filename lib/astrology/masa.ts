import { calcPlanetLongitude } from "@/lib/astrology/swe";

/**
 * The lunar month (masa), the Vikram Samvat and the names of Ekadashis.
 *
 * A month runs from one new moon to the next (amanta). It takes the name of
 * the month after the sidereal sign the Sun is in at the new moon that opens
 * it: Sun in Meena → Chaitra, Mesha → Vaishakha … Kumbha → Phalguna. When the
 * Sun is in the same sign at both new moons (no sankranti inside the month),
 * that month is adhika and carries the name of the month that follows it.
 *
 * North Indian (purnimanta) months run full moon to full moon, so a Krishna
 * paksha belongs to the next month's name; an adhika month keeps its name for
 * both pakshas. New moons are found on the ephemeris itself (Newton steps on
 * the Moon–Sun elongation), never from tables.
 */
export const LUNAR_MONTH_IDS = [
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
] as const;

export type LunarMonthId = (typeof LUNAR_MONTH_IDS)[number];

const MONTH_NAMES: Record<LunarMonthId, { en: string; hi: string }> = {
  chaitra: { en: "Chaitra", hi: "चैत्र" },
  vaishakha: { en: "Vaishakha", hi: "वैशाख" },
  jyeshtha: { en: "Jyeshtha", hi: "ज्येष्ठ" },
  ashadha: { en: "Ashadha", hi: "आषाढ़" },
  shravana: { en: "Shravana", hi: "श्रावण" },
  bhadrapada: { en: "Bhadrapada", hi: "भाद्रपद" },
  ashvina: { en: "Ashvina", hi: "आश्विन" },
  kartika: { en: "Kartika", hi: "कार्तिक" },
  margashirsha: { en: "Margashirsha", hi: "मार्गशीर्ष" },
  pausha: { en: "Pausha", hi: "पौष" },
  magha: { en: "Magha", hi: "माघ" },
  phalguna: { en: "Phalguna", hi: "फाल्गुन" },
};

export type Masa = {
  /** 0 = Chaitra … 11 = Phalguna, new moon to new moon. */
  amanta: number;
  /** Full moon to full moon: a Krishna paksha takes the next month's name. */
  purnimanta: number;
  /** No sankranti inside this month: it repeats the next month's name. */
  adhika: boolean;
  /** Purnimanta name, as North Indian panchangs print it ("Margashirsha"). */
  nameEn: string;
  nameHi: string;
  amantaNameEn: string;
  amantaNameHi: string;
};

export type Samvat = { vikram: number; shaka: number };

export type EkadashiName = { id: string; nameEn: string; nameHi: string };

const SYNODIC_RATE = 360 / 29.530588; // mean elongation, degrees per day

function norm(lon: number): number {
  return ((lon % 360) + 360) % 360;
}

function elongation(jdUt: number): { value: number; speed: number } {
  const sun = calcPlanetLongitude(jdUt, "sun");
  const moon = calcPlanetLongitude(jdUt, "moon");
  return { value: norm(moon.longitude - sun.longitude), speed: moon.speed - sun.speed };
}

/**
 * The new moon just before (dir −1) or just after (dir +1) `jdUt`: an estimate
 * from the mean motion, then Newton steps on the signed elongation, which
 * converge to well under a second.
 */
export function newMoonNear(jdUt: number, dir: -1 | 1): number {
  const e0 = elongation(jdUt).value;
  let jd = dir < 0 ? jdUt - e0 / SYNODIC_RATE : jdUt + (360 - e0) / SYNODIC_RATE;
  for (let i = 0; i < 12; i++) {
    const e = elongation(jd);
    const signed = ((e.value + 180) % 360) - 180;
    const speed = e.speed > 1 ? e.speed : SYNODIC_RATE;
    const step = signed / speed;
    jd -= step;
    if (Math.abs(step) < 1e-6) break;
  }
  // An estimate a hair past the boundary can land on the wrong side.
  if (dir < 0 && jd > jdUt) return newMoonNear(jdUt - 1, -1);
  if (dir > 0 && jd <= jdUt) return newMoonNear(jdUt + 1, 1);
  return jd;
}

function sunSignAt(jdUt: number): number {
  return Math.floor(norm(calcPlanetLongitude(jdUt, "sun").longitude) / 30);
}

/** The lunar month at an instant (read at sunrise for a civil day). */
export function masaAt(jdUt: number): Masa {
  const opens = newMoonNear(jdUt, -1);
  const closes = newMoonNear(jdUt, 1);
  const s0 = sunSignAt(opens);
  const s1 = sunSignAt(closes);
  const amanta = (s0 + 1) % 12;
  const adhika = s0 === s1;
  const tithiIndex = Math.floor(elongation(jdUt).value / 12);
  return masaForTithi(amanta, adhika, tithiIndex);
}

export function masaFrom(amanta: number, purnimanta: number, adhika: boolean): Masa {
  const p = MONTH_NAMES[LUNAR_MONTH_IDS[purnimanta]];
  const a = MONTH_NAMES[LUNAR_MONTH_IDS[amanta]];
  return {
    amanta,
    purnimanta,
    adhika,
    nameEn: adhika ? `Adhika ${p.en}` : p.en,
    nameHi: adhika ? `अधिक ${p.hi}` : p.hi,
    amantaNameEn: adhika ? `Adhika ${a.en}` : a.en,
    amantaNameHi: adhika ? `अधिक ${a.hi}` : a.hi,
  };
}

/** The month a tithi belongs to, from the amanta month it falls in. */
export function masaForTithi(amanta: number, adhika: boolean, tithiIndex: number): Masa {
  const purnimanta = !adhika && tithiIndex >= 15 ? (amanta + 1) % 12 : amanta;
  return masaFrom(amanta, purnimanta, adhika);
}

export function lunarMonthId(index: number): LunarMonthId {
  return LUNAR_MONTH_IDS[((index % 12) + 12) % 12];
}

export function lunarMonthName(index: number): { en: string; hi: string } {
  return MONTH_NAMES[lunarMonthId(index)];
}

/**
 * Vikram Samvat turns over at Chaitra Shukla Pratipada (March or April).
 * January to April before that day still counts the old year; Chaitra and
 * Vaishakha in those months already count the new one. Shaka is 135 behind.
 */
export function samvatFor(year: number, month: number, amanta: number): Samvat {
  const vikram = year + 57 - (month <= 4 && amanta >= 2 ? 1 : 0);
  return { vikram, shaka: vikram - 135 };
}

// Ekadashi names by purnimanta month (the North Indian lists).
const KRISHNA_EKADASHI: Record<LunarMonthId, [string, string, string]> = {
  chaitra: ["papmochani", "Papmochani", "पापमोचनी"],
  vaishakha: ["varuthini", "Varuthini", "वरूथिनी"],
  jyeshtha: ["apara", "Apara", "अपरा"],
  ashadha: ["yogini", "Yogini", "योगिनी"],
  shravana: ["kamika", "Kamika", "कामिका"],
  bhadrapada: ["aja", "Aja", "अजा"],
  ashvina: ["indira", "Indira", "इन्दिरा"],
  kartika: ["rama", "Rama", "रमा"],
  margashirsha: ["utpanna", "Utpanna", "उत्पन्ना"],
  pausha: ["saphala", "Saphala", "सफला"],
  magha: ["shattila", "Shattila", "षट्तिला"],
  phalguna: ["vijaya", "Vijaya", "विजया"],
};

const SHUKLA_EKADASHI: Record<LunarMonthId, [string, string, string]> = {
  chaitra: ["kamada", "Kamada", "कामदा"],
  vaishakha: ["mohini", "Mohini", "मोहिनी"],
  jyeshtha: ["nirjala", "Nirjala", "निर्जला"],
  ashadha: ["devshayani", "Devshayani", "देवशयनी"],
  shravana: ["shravana-putrada", "Shravana Putrada", "श्रावण पुत्रदा"],
  bhadrapada: ["parivartini", "Parivartini", "परिवर्तिनी"],
  ashvina: ["papankusha", "Papankusha", "पापांकुशा"],
  kartika: ["devutthana", "Devutthana", "देवउठनी"],
  margashirsha: ["mokshada", "Mokshada", "मोक्षदा"],
  pausha: ["pausha-putrada", "Pausha Putrada", "पौष पुत्रदा"],
  magha: ["jaya", "Jaya", "जया"],
  phalguna: ["amalaki", "Amalaki", "आमलकी"],
};

/** The named Ekadashi of a day, or null when the tithi is not an Ekadashi. */
export function ekadashiFor(masa: Pick<Masa, "amanta" | "adhika">, tithiIndex: number): EkadashiName | null {
  if (tithiIndex % 15 !== 10) return null;
  const shukla = tithiIndex < 15;
  if (masa.adhika) {
    return shukla
      ? { id: "padmini", nameEn: "Padmini Ekadashi", nameHi: "पद्मिनी एकादशी" }
      : { id: "parama", nameEn: "Parama Ekadashi", nameHi: "परमा एकादशी" };
  }
  const month = lunarMonthId(shukla ? masa.amanta : masa.amanta + 1);
  const [id, en, hi] = (shukla ? SHUKLA_EKADASHI : KRISHNA_EKADASHI)[month];
  return { id, nameEn: `${en} Ekadashi`, nameHi: `${hi} एकादशी` };
}
