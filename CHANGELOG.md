# Changelog

What changed on the website, mindkshetra.in, release by release. The website
is also the API for the mobile app, so API changes are listed here too; the
app's own notes live in LogitsLab/MindKshetra-app.

Dates are in IST. A release is a `dev` → `main` merge; numbers in brackets are
pull requests.

## 2.7.0 — 6 December 2026

### Added

- **Hindi pages with their own addresses.** Every verse, chapter and mood page,
  the Panchang, the verse of the day, the home page and the new pages below
  have a Hindi twin under `/hi` (`/hi/sloka/47`, `/hi/panchang`…). Each pair
  points at the other with `hreflang`, and the sitemap lists both: 1,567
  URLs. (#66)
- **Theme pages.** `/theme` and a page for each of the 26 verse themes
  (`/theme/anger`…), in English and Hindi. (#66)
- **Gita Jayanti.** `/gita-jayanti` gives the date from the Panchang engine
  (20 December in 2026) and an 18-day reading plan: a chapter a day, with
  one key verse from each. (#65)
- **Ekadashi calendar.** `/ekadashi` and `/ekadashi/2026` to `/2028` list
  every named Ekadashi with its date, times and a verse, in English and Hindi.
  (#69)
- **Panchang:**
  - the lunar month, in both the amanta and purnimanta systems, with adhika
    (extra) months;
  - Vikram and Shaka samvat;
  - moonrise and moonset;
  - when the yoga and karana end.

  The month calendar shows Hindi labels, named Ekadashis and the lunar months.
  The city page can use your current location; it is rounded and stays in
  the browser. (#70)
- **Transits:** "Coming up" lists each planet's next sign change. (#70)
- **Verse of the day:** a link to the day's short video once it exists. (#70)
- **A 60-minute silent sit.** (#70)
- **Verse content:**
  - 71 more famous verses are named, for 124 in all;
  - 151 more plain-language paraphrases, for 211;
  - English commentary for the eight verses that had none: 1.5, 1.6, 1.7,
    1.13, 1.27, 1.47, 11.29 and 11.31. It is credited "Written for
    MindKshetra". (#66, #67)
- **Open dataset.** `open-data/` publishes MindKshetra's own layers under
  CC BY 4.0: verse tags, themes, moods and 201 paraphrases. Rebuild it with
  `npm run open-data`; a test keeps it in sync. (#68)
- **Discovery:**
  - a daily IndexNow ping for the pages that change each day, English and
    Hindi, at 01:10 IST;
  - `/image-sitemap.xml` and `/llms.txt`;
  - the App Store, Play Store and Instagram as the site's `sameAs` profiles;
  - Google and Bing ownership tags, set by environment variables. (#66)

### Changed

- One rule now decides which day keeps a tithi: by sunrise, with a tithi at
  two sunrises kept on the first. The calendar, festival dates and the
  Ekadashi reminder all use it. (#70)
- The Ekadashi reminder names the Ekadashi in the reader's language. (#70)
- The privacy page says how "Use my current location" handles your
  position. (#70)

### Fixed

- **Ekadashis:**
  - an Ekadashi that meets no sunrise no longer drops off the calendar. This
    happened to Pausha Putrada on 30 Dec 2025 and Devutthana on 20 Nov 2026;
  - one that meets two sunrises is no longer listed twice. This happened to
    Padmini on 26–27 May 2026.
- **Amavasya and festivals:**
  - an Amavasya that meets no sunrise no longer leaves the lunar month a step
    behind;
  - festivals no longer fall inside an adhika month.
- Madhav's sense of "today" read an old Panchang cache entry. (#69)
- The Janmashtami note in `data/festivals.json` had its two conventions
  swapped. (#70)
- Hindi Panchang times read "{time} तक". (#70)

### API

- `/api/panchang` adds:
  - `masa`, `samvat`, `moonrise` and `moonset`;
  - `yogaEndsAt` and `karanaEndsAt`;
  - `observes` and `ekadashi`.

  Its cache key is now `panchang:v3`.
- `/api/panchang/calendar` (`panchang:cal:v3`):
  - every observance has `label` and `labelHi`;
  - Ekadashis carry an `ekadashiId`;
  - there is a new `lunarMonths` list.
- New: `GET /api/astrology/ingresses`, each planet's next sign change.
- `/api/votd/today` adds `day` (the IST date) and `reelUrl`.
- `silent-60` is a valid sit.

### For whoever deploys

- No database migration. `ENGINE_VERSION` is unchanged, so cached charts stay
  valid.
- New cron: `/api/cron/indexnow`, at 19:40 UTC.
- New optional environment variables: `GOOGLE_SITE_VERIFICATION` and
  `BING_SITE_VERIFICATION`. Set them on Production only, then redeploy.
- `data/slokas.json` gains the eight commentaries. Where verses are read from
  Supabase, run `npm run db:seed` so they show.
- `next.config.mjs` traces the ephemeris for the new routes. After deploying,
  `/api/astrology/health` must report `"mode": "swiss"`.

## Earlier releases

Releases between 2.6.0 and 2.7.0 kept the 2.6.0 version number.

### 5 December 2026 (#60–#63)

- **Home and Today:**
  - `/` is the home page for everyone;
  - Today moves to `/today`, and guests can use it;
  - dates and greetings render in the browser, which ends the hydration
    errors readers in India saw.
- The flute is heard sooner, and its audio is cached for a day.
- Vercel Web Analytics and Speed Insights. (#63)

### 4 December 2026 (#45–#58)

- **Background flute:** a soft flute plays while you read. It is Kiran
  Baral's cover, used with permission. It has a header switch and Settings ›
  Sound.
- **Header:** a light/dark switch, and one line at every width.
- **Ask Madhav:** a new badge with a greeting card.
- **Today:** the verse leads.
- **Account:** public profiles are hidden by default.
- **Email:** branded account emails, in English.

### 1 December 2026 (#40–#41)

- Design v3 across the site.
- **Birth time:** a chart can be cast with an exact, rough or unknown birth
  time, and it only states what holds across the whole birth window.
- **Marriage readings:** they show how many methods agree.
- **Navamsa fix:** the D9 sign rule had put 8 of 12 signs in the wrong
  navamsa. `ENGINE_VERSION` 2.3.0.
- **Madhav:** it reasons before answering, with a fallback model.

### 18 November 2026

- The meditation hub, sleep sounds (CC0) and a clearer home page.

### 26–28 October 2026 (#31–#39)

- **Verse of the day:** it stores the day's reel, and the WhatsApp community
  link is in place.
- **Brand:** the lotus logo.

## 2.6.0 — 25 October 2026

- **Verse stories:**
  - longer, more varied reflections for all 701 verses, with natural Hindi;
  - three bilingual versions of each.
- **Story generation:** it stops on repetition and no longer leaks the model's
  reasoning.
- **Hindi:** gaps filled, with a test that keeps English and Hindi in step.
- **Model:** the default model is Qwen 3.8.
