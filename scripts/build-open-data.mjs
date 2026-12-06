#!/usr/bin/env node
/**
 * Builds open-data/, the CC BY 4.0 dataset of the layers MindKshetra wrote
 * itself: verse theme tags, the 26 themes, the 18 moods, plain-language
 * paraphrases and popular verse names, in English and Hindi.
 *
 *   npm run open-data
 *
 * Every file in open-data/ (the card and LICENSE included) comes out of this
 * script, so none of it is edited by hand: change the source, rerun, commit
 * both. test/open-data.test.ts rebuilds in memory and fails on any drift.
 *
 * Sources: data/slokas.json (chapter, verse_number, id and tags only),
 * data/themes.json, data/plain-words.json, lib/moods-data.ts,
 * lib/verse-names.ts, lib/themes.ts (THEME_GROUPS), lib/site.ts
 * (PRODUCTION_ORIGIN) and scripts/open-data-card.template.md.
 *
 * Third-party text never leaves this script. data/slokas.json also holds the
 * Sanskrit, IAST, translations, commentaries and word meanings; the build
 * copies none of those fields. It reads the translations and commentaries
 * for one thing only: to hold back any paraphrase that follows their wording
 * too closely (see screenParaphrase).
 *
 * Node >= 18, no dependencies beyond the repo's own devDependency
 * `typescript`, used to read constants out of the .ts sources.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const OUT_DIR = "open-data";
export const CARD_TEMPLATE = "scripts/open-data-card.template.md";

/**
 * Paraphrase screen: a paraphrase is held back when at least OVERLAP_LIMIT of
 * its words sit inside OVERLAP_NGRAM-word runs that also occur in a
 * third-party translation or commentary of the same verse. Short literal
 * phrases ("a leaf, a flower, a fruit") stay; a sentence that tracks a
 * translator's wording does not.
 */
export const OVERLAP_NGRAM = 4;
export const OVERLAP_LIMIT = 0.5;

const TOTAL_VERSES = 701;

// ---------------------------------------------------------------------------
// Reading the sources
// ---------------------------------------------------------------------------

/**
 * The value of `export const <name> = <literal>` in a .ts file. The
 * initializer is transpiled on its own and evaluated in an empty context, so
 * it must be self-contained data (no imports or other identifiers); anything
 * else throws rather than guessing.
 */
export async function readTsConst(file, name) {
  const { default: ts } = await import("typescript");
  const source = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let initializer;
  for (const statement of sf.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const decl of statement.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && decl.name.text === name) initializer = decl.initializer;
    }
  }
  if (!initializer) throw new Error(`${path.relative(ROOT, file)}: no \`const ${name}\` found`);
  const js = ts.transpileModule(`module.exports = (${initializer.getText(sf)});`, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const sandbox = { module: { exports: undefined }, exports: {} };
  try {
    vm.runInNewContext(js, sandbox, { filename: file });
  } catch (err) {
    throw new Error(
      `${path.relative(ROOT, file)}: \`${name}\` is not plain data the build can read (${err.message})`
    );
  }
  // Round-trip so the value belongs to this realm and holds data only.
  return JSON.parse(JSON.stringify(sandbox.module.exports));
}

export async function loadSources(root = ROOT) {
  const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
  const ts = (rel, name) => readTsConst(path.join(root, rel), name);
  return {
    origin: await ts("lib/site.ts", "PRODUCTION_ORIGIN"),
    slokas: readJson("data/slokas.json"),
    themes: readJson("data/themes.json"),
    themeGroups: await ts("lib/themes.ts", "THEME_GROUPS"),
    moods: await ts("lib/moods-data.ts", "moods"),
    plainWords: readJson("data/plain-words.json"),
    popularNames: await ts("lib/verse-names.ts", "VERSE_POPULAR_NAMES"),
    cardTemplate: fs.readFileSync(path.join(root, CARD_TEMPLATE), "utf8"),
  };
}

// ---------------------------------------------------------------------------
// Paraphrase screen
// ---------------------------------------------------------------------------

/** Lowercase words, with punctuation and digits dropped (Devanagari marks kept). */
export function words(text) {
  return String(text ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

/** Share of `text`'s words that fall inside n-word runs also found in `sources`. */
export function sharedWordShare(text, sources, n = OVERLAP_NGRAM) {
  const target = words(text);
  if (target.length < n) return 0;
  const grams = new Set();
  for (const source of sources) {
    const w = words(source);
    for (let i = 0; i + n <= w.length; i++) grams.add(w.slice(i, i + n).join(" "));
  }
  const covered = new Array(target.length).fill(false);
  for (let i = 0; i + n <= target.length; i++) {
    if (grams.has(target.slice(i, i + n).join(" "))) covered.fill(true, i, i + n);
  }
  return covered.filter(Boolean).length / target.length;
}

/** Overlap of one paraphrase with its verse's third-party English and Hindi text. */
export function screenParaphrase(entry, sloka) {
  const en = sharedWordShare(entry.en, [sloka.english_translation, sloka.english_meaning]);
  const hi = sharedWordShare(entry.hi, [sloka.hindi_translation, sloka.hindi_meaning]);
  return { en, hi, held: en >= OVERLAP_LIMIT || hi >= OVERLAP_LIMIT };
}

// ---------------------------------------------------------------------------
// Formats
// ---------------------------------------------------------------------------

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const jsonl = (rows) => rows.map((row) => `${JSON.stringify(row)}\n`).join("");

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csv(columns, rows) {
  const lines = [columns.join(",")];
  for (const row of rows) lines.push(columns.map((c) => csvCell(row[c])).join(","));
  return `${lines.join("\n")}\n`;
}

function mdCell(text) {
  return String(text).replace(/\|/g, "\\|");
}

function sizeCategory(n) {
  if (n < 1_000) return "n<1K";
  if (n < 10_000) return "1K<n<10K";
  if (n < 100_000) return "10K<n<100K";
  return "100K<n<1M";
}

function fill(template, values) {
  const out = template.replace(/@@([a-z_]+)@@/g, (match, key) => {
    if (!(key in values)) throw new Error(`${CARD_TEMPLATE}: unknown placeholder ${match}`);
    return String(values[key]);
  });
  return out;
}

// ---------------------------------------------------------------------------
// The build
// ---------------------------------------------------------------------------

function fail(message) {
  throw new Error(`open-data: ${message}`);
}

const refOf = (s) => `${s.chapter}.${s.verse_number}`;

/**
 * Pure: sources in, files out. Returns `files` (path within open-data/ →
 * content) and a `summary` for the command line.
 */
export function buildOpenData(sources) {
  const { origin, slokas, themes, themeGroups, moods, plainWords, popularNames, cardTemplate } =
    sources;
  if (!/^https:\/\/[^/]+$/.test(origin)) fail(`unexpected PRODUCTION_ORIGIN ${origin}`);
  const pageUrl = (p) => `${origin}${p}`;

  // --- verses --------------------------------------------------------------
  const corpus = [...slokas].sort(
    (a, b) => a.chapter - b.chapter || a.verse_number - b.verse_number
  );
  if (corpus.length !== TOTAL_VERSES) fail(`expected ${TOTAL_VERSES} verses, found ${corpus.length}`);
  const byRef = new Map();
  const ids = new Set();
  for (const s of corpus) {
    if (byRef.has(refOf(s))) fail(`duplicate verse ${refOf(s)}`);
    if (ids.has(s.id)) fail(`duplicate verse id ${s.id}`);
    if (!Array.isArray(s.tags) || s.tags.length === 0) fail(`verse ${refOf(s)} has no tags`);
    byRef.set(refOf(s), s);
    ids.add(s.id);
  }

  const vocabulary = [...new Set(corpus.flatMap((s) => s.tags))].sort();
  const themeByTag = new Map(themes.map((t) => [t.tag, t]));
  for (const tag of vocabulary) if (!themeByTag.has(tag)) fail(`tag ${tag} has no theme in data/themes.json`);
  for (const t of themes) if (!vocabulary.includes(t.tag)) fail(`theme ${t.tag} is not a verse tag`);

  for (const ref of Object.keys(popularNames)) {
    if (!byRef.has(ref)) fail(`lib/verse-names.ts names ${ref}, which is not a verse`);
  }

  const verses = corpus.map((s) => ({
    id: s.id,
    chapter: s.chapter,
    verse: s.verse_number,
    ref: refOf(s),
    popular_name: popularNames[refOf(s)] ?? null,
    tags: [...s.tags].sort(),
    url: pageUrl(`/sloka/${s.id}`),
    url_hi: pageUrl(`/hi/sloka/${s.id}`),
  }));

  const verseTags = verses.flatMap((v) =>
    v.tags.map((tag) => ({ id: v.id, chapter: v.chapter, verse: v.verse, ref: v.ref, tag }))
  );

  // --- themes --------------------------------------------------------------
  const groupById = new Map(themeGroups.map((g) => [g.id, g]));
  const tagCount = new Map(vocabulary.map((tag) => [tag, 0]));
  for (const row of verseTags) tagCount.set(row.tag, tagCount.get(row.tag) + 1);

  const themeRows = themes.map((t) => {
    if (!groupById.has(t.group)) fail(`theme ${t.tag} has unknown group ${t.group}`);
    for (const ref of t.featured) {
      if (!byRef.get(ref)?.tags.includes(t.tag)) fail(`theme ${t.tag} features ${ref}, which lacks the tag`);
    }
    return {
      tag: t.tag,
      slug: t.slug,
      group: t.group,
      name: { en: t.name.en, hi: t.name.hi },
      summary: { en: t.summary.en, hi: t.summary.hi },
      intro: { en: t.intro.en, hi: t.intro.hi },
      featured: [...t.featured],
      verse_count: tagCount.get(t.tag),
      url: pageUrl(`/theme/${t.slug}`),
      url_hi: pageUrl(`/hi/theme/${t.slug}`),
    };
  });
  const groups = themeGroups.map((g) => ({ id: g.id, name: { en: g.name.en, hi: g.name.hi } }));

  // --- moods ---------------------------------------------------------------
  const moodRows = moods.map((m) => {
    for (const tag of m.tags) if (!vocabulary.includes(tag)) fail(`mood ${m.id} maps to unknown tag ${tag}`);
    return {
      id: m.id,
      name: { en: m.label, hi: m.labelHi },
      tags: [...m.tags],
      url: pageUrl(`/mood/${m.id}`),
      url_hi: pageUrl(`/hi/mood/${m.id}`),
    };
  });

  // --- paraphrases ---------------------------------------------------------
  const paraphrases = [];
  const heldBack = [];
  for (const [key, entry] of Object.entries(plainWords)) {
    if (key.startsWith("_")) continue;
    const ref = key.replace("-", ".");
    const s = byRef.get(ref);
    if (!s) fail(`data/plain-words.json has ${key}, which is not a verse`);
    const en = entry?.en?.trim();
    const hi = entry?.hi?.trim();
    if (!en || !hi) fail(`data/plain-words.json ${key} needs both en and hi`);
    if (screenParaphrase({ en, hi }, s).held) {
      heldBack.push(ref);
      continue;
    }
    paraphrases.push({
      id: s.id,
      chapter: s.chapter,
      verse: s.verse_number,
      ref,
      en,
      hi,
      url: pageUrl(`/sloka/${s.id}`),
      url_hi: pageUrl(`/hi/sloka/${s.id}`),
    });
  }
  paraphrases.sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
  heldBack.sort((a, b) => byRef.get(a).id - byRef.get(b).id);

  // --- data files ----------------------------------------------------------
  const flatTheme = (t) => ({
    tag: t.tag,
    slug: t.slug,
    group: t.group,
    group_name_en: groupById.get(t.group).name.en,
    group_name_hi: groupById.get(t.group).name.hi,
    name_en: t.name.en,
    name_hi: t.name.hi,
    summary_en: t.summary.en,
    summary_hi: t.summary.hi,
    intro_en: t.intro.en,
    intro_hi: t.intro.hi,
    featured: t.featured,
    verse_count: t.verse_count,
    url: t.url,
    url_hi: t.url_hi,
  });

  const data = {
    "verses.json": json(verses),
    "verses.csv": csv(
      ["id", "chapter", "verse", "ref", "popular_name", "tags", "url", "url_hi"],
      verses.map((v) => ({ ...v, tags: v.tags.join(";") }))
    ),
    "verse_tags.csv": csv(["id", "chapter", "verse", "ref", "tag"], verseTags),
    "themes.json": json({ groups, themes: themeRows }),
    "themes.jsonl": jsonl(themeRows.map(flatTheme)),
    "moods.json": json(moodRows),
    "moods.csv": csv(
      ["id", "name_en", "name_hi", "tags", "url", "url_hi"],
      moodRows.map((m) => ({ ...m, name_en: m.name.en, name_hi: m.name.hi, tags: m.tags.join(";") }))
    ),
    "paraphrases.json": json(paraphrases),
    "paraphrases.jsonl": jsonl(paraphrases),
  };

  const rows = {
    "verses.json": verses.length,
    "verses.csv": verses.length,
    "verse_tags.csv": verseTags.length,
    "themes.json": themeRows.length,
    "themes.jsonl": themeRows.length,
    "moods.json": moodRows.length,
    "moods.csv": moodRows.length,
    "paraphrases.json": paraphrases.length,
    "paraphrases.jsonl": paraphrases.length,
  };
  const describe = {
    "verses.json": "Every verse: keys, page URLs, popular name, theme tags",
    "verses.csv": "Same, one row per verse, tags joined with `;`",
    "verse_tags.csv": "One row per verse and tag",
    "themes.json": `The ${groups.length} theme groups and ${themeRows.length} themes, nested`,
    "themes.jsonl": "One theme per line, flat fields",
    "moods.json": "Every mood and the tags it maps to",
    "moods.csv": "Same, tags joined with `;` in order",
    "paraphrases.json": "Plain-language paraphrases, English and Hindi",
    "paraphrases.jsonl": "Same, one verse per line",
  };

  // --- card ----------------------------------------------------------------
  const namedCount = verses.filter((v) => v.popular_name).length;
  const verse247 = verses.find((v) => v.ref === "2.47");
  const para247 = paraphrases.find((p) => p.ref === "2.47");
  const card = fill(cardTemplate, {
    size_category: sizeCategory(Math.max(...Object.values(rows))),
    verse_count: verses.length,
    verse_tag_rows: verseTags.length,
    tag_count: vocabulary.length,
    theme_count: themeRows.length,
    group_count: groups.length,
    mood_count: moodRows.length,
    paraphrase_count: paraphrases.length,
    paraphrase_source_count: paraphrases.length + heldBack.length,
    held_back_count: heldBack.length,
    name_count: namedCount,
    min_tags: Math.min(...verses.map((v) => v.tags.length)),
    max_tags: Math.max(...verses.map((v) => v.tags.length)),
    overlap_ngram: OVERLAP_NGRAM,
    overlap_percent: Math.round(OVERLAP_LIMIT * 100),
    origin,
    files_table: Object.keys(data)
      .map((f) => `| [\`${f}\`](${f}) | ${rows[f]} | ${describe[f]} |`)
      .join("\n"),
    tag_table: themeRows
      .map(
        (t) =>
          `| \`${t.tag}\` | ${mdCell(t.name.en)} | ${mdCell(t.name.hi)} | ${t.group} | ${t.verse_count} |`
      )
      .join("\n"),
    group_list: groups.map((g) => `\`${g.id}\` (${g.name.en} / ${g.name.hi})`).join(", "),
    held_back_list: heldBack.length ? heldBack.join(", ") : "none",
    example_verse: verse247 ? JSON.stringify(verse247, null, 2) : "{}",
    example_paraphrase: para247 ? JSON.stringify(para247, null, 2) : "{}",
  });

  const files = { "README.md": card, LICENSE: LICENSE_TEXT, ...data };
  return {
    files,
    summary: { rows, heldBack, namedCount, vocabulary: vocabulary.length },
  };
}

const LICENSE_TEXT = `MindKshetra open data
Copyright (c) 2026 MindKshetra (LogitsLab)

The files in this directory (open-data/ in
https://github.com/LogitsLab/MindKshetra) are licensed under the Creative
Commons Attribution 4.0 International licence (CC BY 4.0).

  Summary:     https://creativecommons.org/licenses/by/4.0/
  Legal code:  https://creativecommons.org/licenses/by/4.0/legalcode

The legal code is the licence; the summary is not a substitute for it.

Scope. This licence covers only the files in this directory. The rest of
the repository is distributed on its own terms: the application code under
the GNU Affero General Public License v3.0 or later
(https://github.com/LogitsLab/MindKshetra/blob/main/LICENSE). Third-party
texts kept elsewhere in the repository, such as verse translations and
commentaries, belong to their rights holders, are not part of this dataset
and are not licensed by this file.

Attribution. When you share these files, or material adapted from them,
credit "MindKshetra (LogitsLab), https://mindkshetra.in", link to the
licence and say whether you changed anything, as section 3(a) of the legal
code requires.

No warranty. The data is offered as-is, without warranties of any kind; see
section 5 of the legal code.
`;

// ---------------------------------------------------------------------------
// Command line
// ---------------------------------------------------------------------------

export function writeOpenData(files, root = ROOT) {
  const dir = path.join(root, OUT_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const changed = [];
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(dir, name);
    const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    if (current !== content) {
      fs.writeFileSync(file, content);
      changed.push(name);
    }
  }
  const extra = fs.readdirSync(dir).filter((name) => !(name in files));
  return { changed, extra };
}

async function main() {
  const { files, summary } = buildOpenData(await loadSources());
  const { changed, extra } = writeOpenData(files);
  for (const [name, count] of Object.entries(summary.rows)) {
    console.log(`  ${name.padEnd(20)} ${String(count).padStart(5)} rows`);
  }
  console.log(`  popular names: ${summary.namedCount}, tag vocabulary: ${summary.vocabulary}`);
  if (summary.heldBack.length) {
    console.log(
      `  held back ${summary.heldBack.length} paraphrase(s) that track third-party wording: ${summary.heldBack.join(", ")}`
    );
  }
  console.log(changed.length ? `Updated ${OUT_DIR}/: ${changed.join(", ")}` : `${OUT_DIR}/ is up to date.`);
  if (extra.length) {
    console.warn(`Not generated by this script (remove them or add them to the build): ${extra.join(", ")}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch((err) => {
    console.error(err.message ?? err);
    process.exit(1);
  });
}
