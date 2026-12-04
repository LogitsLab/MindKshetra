# MindKshetra architecture

End-to-end architecture for the MindKshetra product: the **web API + Gita/Jyotish engine** ([MindKshetra](https://github.com/LogitsLab/MindKshetra)) and the **Expo mobile client** ([MindKshetra-app](https://github.com/LogitsLab/MindKshetra-app)).

Live site: [https://mindkshetra.in](https://mindkshetra.in) (also
[https://mind.logitslab.com](https://mind.logitslab.com))

---

## 1. System overview

```mermaid
flowchart TB
  subgraph clients [Clients]
    Web[Next.js Web UI]
    App[Expo iOS / Android]
  end

  subgraph vercel [Vercel — MindKshetra]
    Pages[App Router pages]
    API["/api/*"]
    MW[Middleware — auth refresh + CORS]
    Cron[Vercel Cron — VOTD email]
  end

  subgraph compute [Compute]
    Engine[Astrology engine — sweph]
    Retrieve[Verse retrieval]
    GroqChat[Groq — Madhav stream]
    GroqPred[Groq — predictions JSON]
  end

  subgraph data [Data]
    JSON[data/*.json]
    SB[(Supabase Postgres + Auth + pgvector)]
    Redis[(Upstash Redis)]
    Ephe[ephemeris/*.se1]
  end

  Web --> MW --> Pages
  Web --> MW --> API
  App -->|Bearer JWT + CORS| API
  Cron --> API

  API --> Engine
  API --> Retrieve
  API --> GroqChat
  API --> GroqPred
  Engine --> Ephe
  Retrieve --> JSON
  Retrieve --> SB
  API --> SB
  API --> Redis
  GroqPred --> Engine
```

| Layer | Responsibility |
|-------|----------------|
| **Web UI** | Marketing surface + full Gita/astrology experience in the browser |
| **Mobile app** | Native UX; same APIs; Supabase Auth with Bearer tokens |
| **API** | Content, chat, account, astrology compute/predictions |
| **Engine** | Deterministic Jyotish math (Swiss Ephemeris) |
| **LLM** | Prose only — Madhav chat + prediction write-ups over fact packs |
| **Supabase** | Auth, user data, optional verse DB + embeddings |
| **Redis** | Shared rate limits + short-lived caches across serverless instances |

---

## 2. Repositories

| Repo | Role | Deploy |
|------|------|--------|
| `LogitsLab/MindKshetra` | Next.js 14 App Router, astrology engine, all `/api` routes | Vercel (`main` → GitHub Actions → production) |
| `LogitsLab/MindKshetra-app` | Expo Router (SDK 54) client | EAS Build + Submit (TestFlight / Play internal) |

Mobile never embeds the ephemeris engine: it calls `POST /api/astrology/*` on the web backend.

---

## 3. Web application structure

```
MindKshetra/
  app/                 # Pages + app/api/*
  components/          # UI including components/astrology/*
  lib/                 # Server logic (content, chat, astrology, infra)
  data/                # Local JSON verses / chapters / story seeds
  supabase/migrations/ # 001–009 schema
  ephemeris/           # Swiss Ephemeris .se1 (packaged into Lambdas)
  scripts/             # Seed, embeddings, eval, QA
  test/                # Vitest golden / unit tests
  docs/                # api.md, design, eval baseline
  middleware.ts        # Session + CORS + OAuth redirect fix
  vercel.json          # Cron schedule
```

### Key `lib/` areas

| Area | Modules | Notes |
|------|---------|-------|
| **Astrology** | `lib/astrology/engine.ts`, `swe.ts`, `dasha.ts`, `birth-time.ts`, `time-certainty.ts`, `facts.ts`, `fusion/*`, `live.ts`, `blend.ts`, `predictions.ts`, … | `computeChart` → full `ChartPayload` with `timeCertainty`; `refreshDerived` rebuilds verdicts and claims on every read; predictions enrich facts then call Groq |
| **Chat / RAG** | `retrieve.ts`, `groq.ts`, `cite.ts`, `chat-store.ts`, `crisis.ts`, `bridge/*` | Tag (+ optional Voyage) retrieval; streamed Madhav; citation verify |
| **Content** | `lib/content/{source,index,json,db}.ts` | `CONTENT_SOURCE=json\|db` with JSON fallback |
| **Auth / DB** | `lib/supabase/{client,server,admin}.ts` | Cookie session (web) or `Authorization: Bearer` (mobile) |
| **Infra** | `redis.ts`, `rateLimit.ts`, `votd-email.ts`, `stories.ts` | Upstash or in-memory fallback |

---

## 4. Mobile application structure

```
MindKshetra-app/
  app/                 # Expo Router screens (tabs + stack + modal Madhav)
  src/api/             # apiFetch + SSE streamChat + endpoints
  src/auth/            # Supabase client, redirects
  src/context/         # Auth, Madhav, Language, Theme, TextScale, Onboarding
  src/components/      # UI + astrology panels
  src/i18n/            # en / hi dictionaries
  src/theme/           # Design tokens (aligned with web DESIGN.md)
  src/storage/         # AsyncStorage (prefs, guest progress, chat session)
  store/               # Store listing + per-version release notes
```

**Tabs:** Home · Explore · Mood · Astrology. **Madhav** is a FAB → modal (`app/madhav.tsx`), not a tab.

**Provider order:** Theme → TextScale → Language → Onboarding → Auth → Madhav.

See also mobile-focused notes in the app repo’s [ARCHITECTURE.md](https://github.com/LogitsLab/MindKshetra-app/blob/main/ARCHITECTURE.md).

---

## 5. Auth model

```mermaid
sequenceDiagram
  participant User
  participant Client as Web or Expo
  participant MW as Next middleware
  participant API as /api/*
  participant SB as Supabase Auth

  User->>Client: Sign in (Google / email / Apple / anonymous)
  Client->>SB: OAuth / OTP / signInAnonymously
  SB-->>Client: Session (access_token)

  Note over Client,API: Web sends cookies; Expo sends Bearer
  Client->>MW: Request
  MW->>SB: Refresh cookie session (if no Bearer)
  MW->>API: Forward
  API->>SB: getUser via cookie or JWT
```

- **`getAuthUserId()`** — any valid user including anonymous  
- **`getSignedInUserId()`** — non-anonymous only (saved members, etc.)  
- Guests: local progress + anonymous chat; merge endpoints attach data after upgrade  
- Astrology guests: opaque `chartSessionId` (incognito cache), separate from chat `sessionId`
- **Where sign-in lands (web):** `/today`. Sign-in links leave `next` off the
  callback URL so Supabase's redirect allow-list matches `…/auth/callback`
  exactly; `/auth/callback` then defaults to `/today` (`lib/auth/redirects.ts`).
  A flow that sends someone to sign in remembers its page for the tab
  (`rememberReturnTo`), and Today sends them back to it once. `/` is the
  landing for everyone, signed in or not.

---

## 6. Content modes

| Mode | When | Behavior |
|------|------|----------|
| **JSON** | Default / no Supabase | Verses from `data/slokas.json` |
| **DB** | `CONTENT_SOURCE=db` + Supabase | Postgres content; **falls back to JSON on errors** |
| **Hybrid RAG** | DB + embeddings + `VOYAGE_API_KEY` | Tag score + vector retrieval for Madhav |

User-generated data (favorites, journal, chat history, astrology members) requires Supabase.

---

## 7. Madhav chat pipeline

```mermaid
flowchart LR
  Msg[User message] --> Crisis{Crisis?}
  Crisis -->|yes| Helpline[Fixed helpline reply]
  Crisis -->|no| Chart{Chart context?}
  Chart -->|member / session / birth| AstroPrompt[Astrology system prompt]
  Chart -->|no| Retrieve[retrieveSlokas]
  Retrieve --> GitaPrompt[Madhav Gita system prompt]
  AstroPrompt --> Groq[Groq stream]
  GitaPrompt --> Groq
  Groq --> SSE[SSE tokens]
  SSE --> Cite[Citation / claim verify]
```

- **Endpoint:** `POST /api/chat` (SSE). Deprecated `POST /api/astrology/chat` re-exports the same handler.  
- **Model:** `qwen/qwen3.8-27b` on Groq in thinking mode; the reasoning stays hidden, so the first token arrives once thinking ends (a few seconds). Groq accepts only `none` or `default` for Qwen's `reasoning_effort`: `GROQ_CHAT_REASONING_EFFORT=none` switches thinking off, and `low`/`medium`/`high` (default `medium`) all mean thinking on, with the level setting the extra completion budget (2k / 5k / 10k tokens). A failed call is retried on the same model; if the model is unavailable it falls back to `GROQ_FALLBACK_MODEL` (`openai/gpt-oss-120b`).  
- **Chart-linked chat** skips Gita RAG and uses chart-grounded prompts only. The chart context (`buildChartChatContext`) carries only facts that hold across the possible birth window, a "What the methods agree on" list, and a "NOT KNOWABLE" line naming what needs the birth time, so Madhav says "I can't tell that without your birth time" instead of reading a noon guess.  
- **Mobile** uses `expo/fetch` for true streaming; web uses `EventSource`-style consumption in the UI.

---

## 8. Astrology pipeline

```mermaid
flowchart TB
  Birth[BirthInput + tobPrecision] --> Time[normalizeBirthTime]
  Time --> Geo[geo / timezone resolve → cast time + window]
  Geo --> Compute[computeChart at the cast time]
  Geo --> Certainty[computeTimeCertainty — sample the window]
  Certainty --> Compute
  Compute --> Payload[ChartPayload + timeCertainty]
  Payload --> Cache[(Redis / DB cache)]
  Cache --> Live[refreshDerived — every read]
  Live --> Verdicts[dasha now · verdicts · claims]
  Verdicts --> UI[Overview · tabs · agreements · Why sheet]
  Verdicts --> Facts[buildPredictionFacts]
  Facts --> PredLLM[writePredictions — Qwen 3.8 on Groq]
  PredLLM --> Verify[verifyChartClaims]
  Verify --> Text[predictionsText]
  Verdicts --> Chat[Madhav chart chat]
```

**Deterministic engine (`computeChart`)** produces: planets, houses, Vimshottari dashas, yogas, aspects, D9/D10, KP, Lal Kitab hooks, panchang, blended life-area verdicts, `timeCertainty` and agreement `claims`. Swiss Ephemeris, sidereal Lahiri; KP uses the Krishnamurti ayanamsa with Placidus cusps. `ENGINE_VERSION` is 2.3.0.

### 8.1 Birth time: three tiers

The engine never treats a guessed time as known. A birth comes in one of three tiers (`lib/astrology/birth-time.ts`):

| Tier | Chosen by | Window checked | Chart drawn for |
|------|-----------|----------------|-----------------|
| `exact` | "I know it" | the time ±2 min | the given time |
| `approx` | "Not sure" + a part of the day (±120 min) or "Around a time…" (±30 min) | the window, `tobWindowMinutes` each side (5–295) | the middle of the window |
| `unknown` | "Not sure", nothing more | the whole local day | 12:00 noon |

Old clients that send only `tobUnknown` keep working: `true` means `unknown`, `false` with a time means `exact`.

**Storage, no migration:** members keep using `tob` / `tob_unknown`. An approx row has `tob_unknown = true`, the window's middle in `tob`, and the half-width in the **seconds** field in 5-minute units (`10:00:24` = 10:00 ±120 min). `encodeBirthTimeForDb` / `decodeBirthTimeFromDb` are the only code that should read or write that encoding. A `PATCH` keeps the stored precision and window for any field it leaves out (`mergeBirthTimePatch`).

### 8.2 Time certainty: what holds across the window

`computeTimeCertainty` (`lib/astrology/time-certainty.ts`) samples the window every 4 minutes (every 30 seconds for an exact time) and bisects each change to the minute. Each fact gets a status:

- **fixed:** the same value everywhere in the window; for an exact time, `borderline` if it would change within ±2 min.
- **varies:** the values it takes and when it changes (e.g. the Moon leaving Cancer at 17:09).

Fast facts are sampled every step: the ascendant sign, the D9 and D10 ascendants, the Moon's sign, nakshatra, D9 and D10 signs, the dasha lords, and (exact only) every KP cusp sub lord. Slow facts — each planet's sign, D9 and D10 sign — are checked at five points. Dasha dates count as fixed when they move less than 15 days across the window; otherwise the spread is kept as `dashaDateSpreadDays` and the UI says "can move by up to N months". `missing` lists what the chart can't read, with a reason (`needs_time`, `needs_exact_time`, `varies_today`).

**Gating, not discounting.** `lib/astrology/facts.ts` returns `null` for any fact that isn't fixed, and everything downstream reads through it or through `factFixed()`: house verdicts and occupants, house yogas, transit house numbers, D9/D10 anchors, the dasha text, prediction facts (including the Moon's dignity, degree and aspects when its sign varies), the chat context and the verifier. KP runs only for an exact time. A noon guess is never down-weighted and used anyway.

Rough numbers behind this (Swiss Ephemeris, 1980–2009): the Moon changes nakshatra on 96% of days and sign on 44%; the ascendant holds across ±5 min for 93% of births but ±1 h for 7%; the KP 7th-cusp sub lord holds across ±2 min for only 39%.

### 8.3 Agreements between methods (`lib/astrology/fusion/*`)

Rules turn chart facts into evidence for short claims. Marriage is the pilot: three claims (`marriage_supported`, `marriage_network`, and `marriage_non_linear` as a pressure claim) and 18 rules across four methods: sign placements, the birth chart (D1), the navamsa (D9) and KP. Every rule declares the facts it `requires`; a rule whose facts aren't fixed doesn't fire and is listed as **locked**, with what it needs. Evidence on a borderline exact-time fact counts at reliability 0.5 and is marked sensitive.

Scoring (`fusion/score.ts`) is monotone, bounded and order-independent:

```
per evidence      p = min(0.95, 0.5 × weight × reliability)
within a family   s = 1 − (1 − p_max) × Π_others (1 − 0.5 × p)
across families   S = 1 − (1 − s_max) × Π_others (1 − 0.6 × s)
opposition        O built the same way;  net = S × (1 − 0.6 × O)
```

The score is internal and never shown. People see a label that also needs enough independent families: **several** (3+ families, ≥ 60), **two** (2 families, ≥ 45), **one** (≥ 25), otherwise hidden. Each claim carries its supports, what pulls the other way, the locked rules, `keyPlanets` and `activeNow` (a key planet runs the current maha or antar dasha). Rule weights are heuristics and every rule is `reviewed: false` until a Jyotish reader signs it off. `ASTRO_FUSION=off` hides agreements everywhere without a deploy.

### 8.4 Live step on every read

Time stability depends only on the birth, so it's computed once and cached with the chart. Everything that depends on today is rebuilt on each read by `refreshDerived(chart, asOfDate)` (`lib/astrology/live.ts`): the current dasha and transits, the life-area verdicts, and the claims. `blended.confidence` comes from the claims (several or two → high, one → medium), so older app builds that only read `verdicts` get the better ranking. Rule edits bump `FUSION_VERSION` (1.0.0) and don't invalidate cached charts.

### 8.5 Written reading

**LLM predictions** only narrate an enriched fact pack (degrees, KP lines, dasha windows, D9/D10, anchors, per-area agreements, and a `birthTime` block with the tier and what's missing). Facts that aren't fixed are left out of the pack, the prompt tells the model to say once that they need the birth time and to treat a "one method" claim as a tendency, and `verifyChartClaims` drops any house, ascendant, Moon-sign or dasha sentence that slips through. Model: `GROQ_PREDICTIONS_MODEL` / `GROQ_HOUSES_MODEL` (default `qwen/qwen3.8-27b`, thinking on, 16,384-token completion cap), same retry and fallback as chat. Fallback `source: "rules"` if Groq is unavailable.

**Near-term timing** prefers current antar/pratyantar boundaries over calendar +12 months, and is skipped when the dasha lords aren't known.

---

## 9. Primary API surface

| Area | Routes (summary) |
|------|------------------|
| **Health** | `GET /api/health`, `GET /api/astrology/health` |
| **Content** | `/api/slokas`, `/api/moods`, stories |
| **Chat** | `POST /api/chat`, sessions list/get/merge |
| **Astrology** | `compute`, `predictions`, `members`, `geocode`, `resolve-birth`, `compatibility` |
| **Account** | favorites, journal, streak, preferences, export, progress |
| **VOTD** | `/api/votd/email`, `/api/cron/votd-email` |
| **OG** | `/api/og/verse/[id]`, `/api/og/story/[id]` |

Full contracts: [`docs/api.md`](docs/api.md).

**Rate limits** (Redis sliding window, in-memory fallback): chat ~20/min/IP; compute ~20/min; predictions ~10/min.

---

## 10. Caching

| Data | Where | Notes |
|------|-------|-------|
| Incognito charts / predictions | Redis or memory | TTL ~6h; keyed by `chartSessionId` |
| Member charts | `astrology_chart_cache` | Invalidated with `ENGINE_VERSION` (2.3.0); claims and verdicts are rebuilt on read, so rule edits need no invalidation |
| Verse stories | Redis / DB variants | Regenerable via API |
| Rate-limit counters | Redis | Per-route key + client IP |

Without Redis on Vercel, each Lambda keeps only process-local memory — fine for light traffic, wrong for shared limits.

---

## 11. Deploy & CI

### Web
- Push to `main` → `.github/workflows/deploy.yml` → Vercel production  
- Cron: `30 2 * * *` UTC → `/api/cron/votd-email` (08:00 IST)  
- Ephemeris files must be present in the deployment artifact (`/api/astrology/health` → `swiss`)

### Mobile
- Version bump on `main` (or manual workflow) → EAS `production` build  
- Auto-submit: iOS TestFlight; Android Play **internal** track by default  
- Marketing version: `app.json` `expo.version`; native build numbers: EAS remote auto-increment  
- Release notes: `store/release-notes/<version>.md`  
- Play quality (memory / DEX Feb 2027, Restore Credentials Apr 2027): [docs/STORE_CHECKLIST.md](docs/STORE_CHECKLIST.md) — do not block the current binary; App Review click stays Saksham in the browser

---

## 12. Environment variables

### Web (Vercel / `.env.local`)

Tiers say what breaks without the var. **Core needs no env at all**: verses
ship in the repo (`CONTENT_SOURCE` defaults to `json`) and account surfaces
run in guest mode. Routes that hard-require Supabase answer
`503 "Supabase is not configured on this deployment"` when its vars are
absent (`lib/supabase/require.ts`).

| Variable | Tier | Purpose |
|----------|------|---------|
| `GROQ_API_KEY` | AI | Madhav chat, verse stories, chart readings |
| `GROQ_MODEL` | AI (opt) | Madhav and chart-chat model (default `qwen/qwen3.8-27b`) |
| `GROQ_FALLBACK_MODEL` | AI (opt) | Used when the main model is unavailable (default `openai/gpt-oss-120b`) |
| `GROQ_CHAT_REASONING_EFFORT` | AI (opt) | `none` turns chat thinking off; `low`/`medium`/`high` set its budget (default `medium`) |
| `GROQ_PREDICTIONS_MODEL` / `GROQ_HOUSES_MODEL` | AI (opt) | Chart-reading and house-reading models (default `qwen/qwen3.8-27b`) |
| `GROQ_PREDICTIONS_REASONING_EFFORT` | AI (opt) | Reasoning budget for chart readings (default `high`) |
| `ASTRO_FUSION` | ops (opt) | Set `0/false/off/no` to hide method agreements everywhere |
| `NEXT_PUBLIC_SUPABASE_URL` | accounts | Supabase project URL (auth + user data) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | accounts | Supabase publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | accounts | Service-role writes (moderation queue, push tokens, events sink); seed/migrate scripts |
| `CONTENT_SOURCE` | accounts (opt) | `json` (default, verses from repo) or `db` (Supabase + seed) |
| `RESEND_API_KEY` | email | Verse-of-the-Day sends via Resend |
| `RESEND_FROM` | email (opt) | From address (defaults to the verified prod sender) |
| `CRON_SECRET` | ops | Bearer auth for `/api/cron/*` (VOTD broadcast, push dispatch) |
| `MAINTAINER_USER_IDS` | ops | Comma-separated auth ids for `/api/admin/moderation`; empty fails closed |
| `COMMUNITY_REFLECTIONS_ENABLED` | ops | Kill switch — set `0/false/off/no` to pause NEW reflection sharing (unsharing keeps working) |
| `COMMUNITY_REPORTS_ENABLED` | ops | Kill switch — same off-spellings pause user reports |
| `NEXT_PUBLIC_SITE_URL` | optional | Canonical origin for OG/share/email links + PKCE recovery (prod default) |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | optional | Shared rate limits + story/incognito-chart cache; in-memory fallback without |
| `VOYAGE_API_KEY` | optional | Hybrid vector retrieval (needs `db` content + embeddings); tag-only fallback |
| `NOMINATIM_USER_AGENT` | optional | Geocoding User-Agent per OpenStreetMap policy |
| `STORY_CACHE_MEMORY_ONLY` | optional | Dev: skip the on-disk story cache |
| `NEXT_PUBLIC_WHATSAPP_CHANNEL_URL` / `NEXT_PUBLIC_TELEGRAM_URL` | optional | Footer/support community links; hidden when unset |
| `NEXT_PUBLIC_RAZORPAY_DONATION_URL` / `NEXT_PUBLIC_OPEN_COLLECTIVE_URL` / `NEXT_PUBLIC_GITHUB_SPONSORS_URL` | optional | Support-page donate links; hidden when unset |

Scripts/CI only (never needed by the running app): `SUPABASE_ACCESS_TOKEN`
(`npm run db:migrate` auth), `EVAL_HYBRID`, `EVAL_HYBRID_MIN_RATE`,
`EVAL_HYBRID_MIN_EMBEDDINGS`, `EVAL_VOYAGE_DELAY_MS`, `EMBED_DELAY_MS`,
`STORY_PREGEN_DELAY_MS`, `SPIKE_VOYAGE_DELAY_MS`, `GITHUB_BEFORE_SHA`.
`NODE_ENV` / `VERCEL` are platform-set.

### Mobile (EAS env + local `.env`)

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_API_URL` | Web API origin |
| `EXPO_PUBLIC_SUPABASE_URL` | Auth |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Auth (public) |

Maintainer CI secrets (not in git): `VERCEL_*`, `EXPO_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `VERSION_BUMP_TOKEN`.

---

## 13. Design principles

1. **Ephemeris is source of truth** — LLMs never invent placements or dates.  
2. **One chat endpoint** — Gita vs chart mode selected by request context.  
3. **Graceful degradation** — JSON content, in-memory cache, rules-based predictions when keys/Redis are missing.  
4. **Dual clients, one API** — cookies for web, Bearer for mobile, CORS enabled on `/api/*`.  
5. **Eval when touching prompts / retrieval** — `npm run eval` vs `docs/eval-baseline.md`; astrology goldens under `test/`.  
6. **Crisis safety** — fixed helpline path; no LLM, no astrology fatalism/medical claims in prompts.
7. **Only read what the birth time supports** — a fact that changes across the possible birth window is locked, never guessed at noon and never down-weighted and used anyway.

---

## 14. Related docs

| Doc | Content |
|-----|---------|
| [README.md](README.md) | Quick start, contributing invite |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Issues & PRs |
| [docs/api.md](docs/api.md) | HTTP contracts |
| [docs/STORE_CHECKLIST.md](docs/STORE_CHECKLIST.md) | App Review identity + Play 2027 memory / DEX / Zero-Tap |
| [DESIGN.md](DESIGN.md) | Visual system |
| [`.env.example`](.env.example) | Env template |

Questions or ideas? [Open an issue](https://github.com/LogitsLab/MindKshetra/issues) with as much detail as you can.
