# TODOS

Deferred work, so it exists outside anyone's head.

## After the 2.7.0 release (6 Dec 2026)

What 2.7.0 ([CHANGELOG.md](CHANGELOG.md)) leaves to do, mostly the search
and visibility work that needs an owner's hand.

### Owner, this week

- [ ] **Search engines.**
  - Set `GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION` on Vercel
    Production and redeploy.
  - Verify the site in Google Search Console and Bing Webmaster Tools.
  - Submit `/sitemap.xml` and `/image-sitemap.xml`.
  - Run `node scripts/indexnow-submit.mjs` once.
- [ ] **New commentary.** If production reads verses from Supabase, run
      `npm run db:seed` so the eight new commentaries show. They are 1.5,
      1.6, 1.7, 1.13, 1.27, 1.47, 11.29 and 11.31; the dev database doesn't
      have them either.
- [ ] **Gita Jayanti outreach** before 14 Dec. Gita Jayanti is 20 Dec, and
      `/gita-jayanti` is the page to share.
- [ ] **GitHub repo settings.**
  - Point the homepage at https://mindkshetra.in; it still says
    mindkshetra.vercel.app.
  - Add a description and topics (bhagavad-gita, vedic-astrology, panchang,
    nextjs, hindi).

### Listings and links

- [ ] **Awesome lists.** Open the listing PRs to gopalindians/awesome-hinduism
      and awesome-nextjs from GitHub's web editor.
- [ ] **Store and social profiles.** The App Store, Play and Instagram pages
      should link back to https://mindkshetra.in; the site's `sameAs`
      already points at them.

### Content review

- [ ] **Ekadashi notes.** Cultural review of the names, notes and paired
      verses in `data/ekadashi-names.json`.
- [ ] **Varna paraphrases.** Review the plain-language paraphrases of 4.13
      and 18.41–18.44 in `data/plain-words.json`.
- [ ] **Held-out paraphrases.** Reword the 10 paraphrases kept out of
      `open-data/` for following a translation too closely: 2.14, 2.27,
      4.18, 9.26, 9.34, 10.20, 13.13, 15.7, 18.44 and 18.65. Then run
      `npm run open-data`.
- [ ] **More paraphrases.** Write them for the rest of the verses: 211 of
      701 have one.

### Code follow-ups

- [ ] **Ekadashi checks.** Three places still decide "is today Ekadashi" by
      the tithi at sunrise: the Ekadashi push (`lib/notifications/dispatch.ts`),
      `lib/madhav/today.ts` and `lib/panchang-lore.ts`. Read
      `DailyPanchang.observes` / `.ekadashi` instead, so they agree with the
      calendar on Ekadashis that meet no sunrise, or meet two.
- [ ] **Hindi page language.** `/hi` pages are served with `<html lang="en">`.
      `app/hi/layout.tsx` sets `hi` before paint, but crawlers read the
      server HTML.
- [ ] **Theme and mood overlap.** Theme and mood pages cover the same
      ground for anger, guilt, loneliness and anxiety. Cross-link them, or
      pick a canonical.
- [ ] **`data/slokas.json` fixes.** This file is eval-gated; run
      `npm run eval`.
  - 14.10's Hindi repeats "सत्त्वगुण".
  - 1.22's English duplicates 1.21.
  - 18.73 has "उवाचनष्टो".
  - Some Hindi translations open with a passage marker.
  - The Devanagari and IAST verse breaks disagree at 1.5/1.6 and 1.26–1.28.
  - 26 Hindi commentaries fail `hasCommentary()`.
- [ ] **Vercel deploy on `dev`.** Vercel's own Git deployment fails on `dev`
      (c878dca), while the deploy-dev workflow that serves
      mind-dev.logitslab.com passes. Read its logs; the project is in
      Saksham's Vercel account.
- [ ] **Short verse URLs (optional).** `/gita/2/47` style URLs that redirect
      to `/sloka/<id>`.

## From the 2026-07-31 /autoplan review round (dev @ f59f0a2)

Fix-now tasks live in `~/.gstack/projects/LogitsLab-MindKshetra/tasks-*-20260731*.jsonl`
(CEO T1–T12, Design DT1–DT11, Eng ET1–ET13). Deferred here:

- [ ] Launch gates are policy now: circles/festival-reminders/push-broadcasts stay
      dark until G1 (≥100 distinct users with ≥1 `sadhana_logged`/week, 2 consecutive
      weeks), G2 (≥25 distinct `sangha_attended` users/week, 4 consecutive weeks), and
      G3 (safety spine: DPDP disclosure + grievance contact + safeguarding/age posture
      + clinician-reviewed crisis copy) — record gate calls in the CEO plan doc
- [ ] Second named steward is a prerequisite for in-app circles (review monthly)
- [ ] Streak columns are directly writable via PostgREST (cosmetic today) — move
      streak advancement behind service-role before "practiced today" presence ships
- [ ] Month-calendar single-flight/precompute (cold-cache stampede on the 1st at 10x)
- [ ] CI guard: refuse dev→main merge while `supabase/migrations/` is ahead of prod schema
- [ ] Optional single soft bell at sit end (contradicts "no audio in v1" — owner call)
- [ ] Acquisition follow-through: weekly share-funnel + email-growth KPI review
      (queries land with T5)
- [ ] RLS two-user tests for migrations 013/015/016 (ET13) — need a local
      supabase; Docker unavailable this round. The pure-layer half shipped
      (`lib/push-cohort.ts`, `lib/sadhana-core.ts` + 18 tests); the
      DB-policy half runs when Docker is back

Grouped by nearest phase; the full roadmap context lives in `docs/` and the
nonprofit plan. When you pick one up, delete the line in the same PR.

## UI catching up with shipped backends

- [x] Account panel: notification settings (web + mobile prefs UI)
- [x] Account panel: public-profile editor (`/api/profile` + Account panel)
- [x] Mobile parity (after usage gates, per E7 web-first): chart-aware mood
      ordering toggle, Pressure→Practice card on member chart, panchang
      Delhi (IST) wall-clock — koota notes via shared i18n still thin
- [x] Panchang calendar page (`app/panchang/calendar` week-grouped)
- [x] Themed path UI + `path_runs` (migration 017; `/paths`, `/paths/anxiety-7`)
- [x] Web japa: visual tick + focus-visible ring (+ vibrate when available)

## Phase 3 remainders (design settled in the plan)

- [ ] Moderation queue: Groq triage pass to prioritize the human queue
      (page + `MAINTAINER_USER_IDS` gate shipped; triage never removes,
      only ranks)
- [ ] Circles (sanghas): see [docs/circles-design.md](docs/circles-design.md) —
      frozen until G2+G3+second steward; do not open migration early
- [x] Pressure→Practice as the sādhana verse for chart users (optional
      offer on `/sadhana` mood stage; path-day deep link still wins)
- [ ] Festival email + push reminders (cron stub at
      `app/api/cron/festival-reminders` — wire push kinds when dispatcher ready)
- [x] Named-festival rule table (`data/festivals.json` — lunar month + paksha
      + tithi, computed never hardcoded; short curated set — expand only with
      cultural review)

## Known debt

- [x] Astrology path artwork — dedicated `astrology.jpg` + `astrology.svg` icon
      (commissioned photo can still replace later)
- [ ] `/api/astrology/chat` deprecation shim — delete once logs go quiet
      (`docs/t6a-behaviour-deltas.md`)
- [ ] `ChartHub.tsx` (~73 KB) split
- [ ] Incognito charts: mood ordering + Milan currently members-only
- [ ] Push receipts polling (v1 only handles `DeviceNotRegistered` tickets)
- [ ] VOTD email: nakshatra provenance line + community channel links in the
      footer once channels exist (`lib/votd-email.ts`)

## Owner-gated (see docs/nonprofit-kickoff.md + docs/dev-soak.md)

- [x] DNS CNAME for `mind-dev.logitslab.com` (live 2026-08-01)
- [x] Kill-switch defaults documented in `.env.example` (set false on Preview)
- [x] Apply migration **017** to MindKshetra-dev (`path_runs` — 2026-08-01)
- [ ] Set NEXT_PUBLIC_GITHUB_SPONSORS_URL / OPEN_COLLECTIVE / RAZORPAY /
      WHATSAPP / TELEGRAM env vars as accounts come online (Preview first)
- [ ] GitHub secret CRON_SECRET for the push-dispatch workflow
- [x] Mobile push client scaffold (expo-notifications); APNs/FCM still needed
      in EAS before a push-capable store build
- [ ] **Play memory + DEX (Feb 2027)** — After the first Play AAB, confirm
      Android vitals Memory (anon RSS + swap, bitmap P90) and App bundle
      explorer DEX shrink/optimize/obfuscate ≥ 25% if DEX > 10 MB. Thresholds
      and dates: [docs/STORE_CHECKLIST.md](docs/STORE_CHECKLIST.md)
- [ ] **Play Zero-Tap Sign-In (Apr 2027)** — Restore Credentials on Android so
      a restored phone opens already signed in. Browser OAuth does not count.
      Native rewrite in MindKshetra-app; do not block the current binary. See
      [docs/STORE_CHECKLIST.md](docs/STORE_CHECKLIST.md)
- [ ] **Promote deferred** — no `dev`→`main` until soak signed off in
      [docs/dev-soak.md](docs/dev-soak.md)
