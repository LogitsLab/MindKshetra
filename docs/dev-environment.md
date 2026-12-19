# Dev environment — branch model and mind-dev.logitslab.com

## Branch model

- **`dev`** — the integration branch, in BOTH repos (web + mobile). All feature
  work merges here. It deploys continuously to
  **https://mind-dev.logitslab.com** via `.github/workflows/deploy-dev.yml`.
- **`main`** — production only. Nothing merges to `main` except an owner-driven
  promotion of `dev` (which triggers the existing production deploy on web and
  the EAS release train on mobile). Day-to-day work never targets it.
  Production serves the same deployment at **https://mind.logitslab.com** and
  **https://mindkshetra.in** (`www` redirects to the apex). Dev does **not**
  use the brand domain.

## Production domains (`mindkshetra.in`)

Same Vercel production project as `mind.logitslab.com`. Preview stays on
`mind-dev.logitslab.com`.

1. **Vercel**: ✅ `mindkshetra.in` and `www.mindkshetra.in` are attached to
   project `mindkshetra` (2026-09-21).
2. **GoDaddy**: the domain is new (`addPeriod`) and currently **`clientHold`**.
   DNS will not publish until GoDaddy lifts the hold (usually the ICANN
   registrant-email verification). Then add:

   | Type | Name | Value |
   |---|---|---|
   | A | `@` | `216.198.79.1` |
   | A | `@` | `64.29.17.1` |
   | CNAME | `www` | `aba8dfe99e6600d1.vercel-dns-017.com` |

   Keep GoDaddy nameservers (`ns07`/`ns08.domaincontrol.com`). Do not switch
   to Vercel nameservers unless you want Vercel to host all DNS for `.in`.
3. **Supabase (MindKshetra-prod)**: Authentication → URL Configuration →
   Redirect URLs must include `https://mindkshetra.in/auth/callback` and
   `https://www.mindkshetra.in/auth/callback` (keep the logitslab entries for
   in-flight sessions and the mobile app). Set **Site URL** to
   `https://mindkshetra.in`.
4. **Canonical**: `mindkshetra.in` is the canonical origin. Set
   `NEXT_PUBLIC_SITE_URL=https://mindkshetra.in` on Vercel Production as a
   non-sensitive variable (a "Sensitive" var pulls as `[SENSITIVE]` in CI).
   `next.config.mjs` 308s page paths on `mind.logitslab.com` and
   `mindkshetra.vercel.app` to the brand domain; `/api/`, `/auth/`, `/_next/`
   and `/.well-known/` stay on the logitslab host for the mobile app and OAuth
   returns. Middleware sends `X-Robots-Tag: noindex` on every non-production
   host (mind-dev, preview URLs).
5. **Search consoles**: verify `mindkshetra.in` and `logitslab.com` as Domain
   properties (DNS TXT) in Google Search Console and Bing Webmaster Tools,
   submit `https://mindkshetra.in/sitemap.xml`, then run Change of Address
   (Google) / Site Move (Bing) from the logitslab property.

Verify: `vercel domains verify mindkshetra.in --scope sakshams-projects-a0dd23b8`

## One-time setup (owner, ~15 minutes)

1. **Vercel domain**: ✅ `mind-dev.logitslab.com` is added to the project
   (via CLI, 2026-07-31). The deploy-dev workflow aliases each dev deployment
   to it.
2. **DNS**: ✅ `mind-dev` CNAME → Vercel DNS is live (verified 2026-08-01).
3. **Branch-scoped env vars** (Vercel → Settings → Environment Variables,
   environment "Preview", branch `dev`) — already set via CLI:
   - `NEXT_PUBLIC_SITE_URL=https://mind-dev.logitslab.com`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — the **MindKshetra-dev** publishable key
   - `SUPABASE_SERVICE_ROLE_KEY` — the MindKshetra-dev secret key (sensitive)
   - `NEXT_PUBLIC_SUPABASE_URL` — the MindKshetra-dev project URL
     (`https://<ref>.supabase.co`)
   - Everything else (Groq, Redis, Resend) is inherited from the shared
     Preview environment. Consider leaving `RESEND_API_KEY` unset for the dev
     branch so nothing on dev can send real email.

   **Do not mark `NEXT_PUBLIC_*` or `CONTENT_SOURCE` as Sensitive.** The
   prebuilt CI path (`vercel pull` → `vercel build` in GitHub Actions) cannot
   decrypt Sensitive values — pull writes the literal `[SENSITIVE]`, and
   `new URL("[SENSITIVE]")` fails the Next build. Re-add with
   `vercel env add <NAME> preview dev --value '…' --no-sensitive --force -y`
   (and the same for production / shared preview). `SUPABASE_SERVICE_ROLE_KEY`
   may stay Sensitive; it is runtime-only.
4. **Vercel cron note**: `vercel.json` crons only run on the production
   deployment — the dev site sends no scheduled emails. That is intentional.

### Push dispatch runbook

Push notifications are NOT Vercel cron: `.github/workflows/push-dispatch.yml`
curls `/api/cron/push-dispatch` every 30 minutes with the `CRON_SECRET`
bearer.

- **GitHub disables scheduled workflows after 60 days of repo inactivity.**
  The failure is silent — no error, just no runs. Watch the heartbeat query
  in `docs/impact-metrics.md`: zero `push_sends` rows for >48h while opted-in
  users exist means the schedule is dead.
- **Re-enable**: repo → Actions → "Push dispatch" → the yellow "This
  scheduled workflow is disabled" banner → **Enable workflow**. Then confirm
  with a manual run: **Run workflow** (the workflow has `workflow_dispatch`).
  Any pushed commit also resets the 60-day clock.
- **Manual tick from a shell** (safe to rerun — `push_sends` makes every tick
  idempotent, so nobody gets double-pinged):

  ```bash
  curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
    https://mind.logitslab.com/api/cron/push-dispatch
  ```

## One Supabase project

Org **MindKshetra** (see `docs/runbooks/supabase-org-migration.md`):

- **MindKshetra-prod** (`bpxszivjvexmqznnshlx`) — the only database. It serves
  `main` / mind.logitslab.com and mindkshetra.in, the `dev` branch /
  mind-dev.logitslab.com, and local development.

**MindKshetra-dev (`awqvyohcdxamkacwlsnq`) was retired on 2026-12-16.** There
is no soak database any more. A migration applied from the `dev` branch lands
directly on production data, and `dev` plus local development read and write
the same rows as the live app. Before applying anything: take a backup from
Dashboard → Database → Backups, and prefer additive migrations that the
currently deployed code still tolerates.

Lean public audio lives on the prod bucket; every stack sets
`*_AUDIO_BASE_URL` to that origin.

Content does not live in the database by default (`CONTENT_SOURCE=json`
serves all 701 verses from the repo), so no seeding is required — only
schema.

### Applying migrations

There is **one** migration path:

```bash
npm run db:migrate -- bpxszivjvexmqznnshlx   # MindKshetra-prod (the only project)
```

It runs `scripts/apply-migrations.cjs`, which applies every
`supabase/migrations/*.sql` in order via the Supabase Management API (needs a
one-time `npx supabase login`, or `SUPABASE_ACCESS_TOKEN` set).

**Do not use `supabase db push` — it silently applies nothing here.** The
migrations are numbered `001_…`, which the CLI's `<timestamp>_name.sql`
convention ignores, so push reports "up to date" without running a single
file.

No CLI token available? Fallback: paste the SQL into the dashboard SQL editor:

```bash
node scripts/dev-bootstrap-sql.cjs | pbcopy   # then Dashboard → SQL Editor
```

Every migration is idempotent (`if not exists` / `drop policy if exists`),
so re-running either path after new files land is safe. MindKshetra-dev is
bootstrapped through 015 as of 2026-07-31.

### Dev project auth configuration (dashboard, one-time)

Authentication → URL Configuration:

- Site URL: `https://mind-dev.logitslab.com`
- Redirect URLs: `https://mind-dev.logitslab.com/auth/callback`,
  `http://localhost:3000/auth/callback`, `mindkshetra://auth/callback`,
  `exp://127.0.0.1:8081/--/auth/callback`

Authentication → Providers: enable **Anonymous** and **Email** (magic link).
Google/Apple only if those flows need testing on dev — each needs the dev
callback registered with the provider too.

Note: dev has its own user pool. Prod accounts don't exist here — use
throwaway test accounts. That's the point.

## Database migrations

New migrations are **written on `dev` and applied to MindKshetra-dev** as part
of the same change (`npm run db:migrate -- <dev-ref>`). The prod project is
touched only at promotion. Until a migration is applied, its API routes
degrade (empty data or 503) and the UI shows empty states — the site stays
browsable either way.

## Mobile against the dev backend

`eas.json` has a `dev-backend` build profile (extends `preview`) that points
`EXPO_PUBLIC_API_URL` at `https://mind-dev.logitslab.com`:

```bash
eas build --profile dev-backend --platform ios      # or android
```

For local development against the dev site, run with:

```bash
EXPO_PUBLIC_API_URL=https://mind-dev.logitslab.com npx expo start
```

## Promotion to production

When `dev` is ready:

1. Apply the pending migrations to the **prod** Supabase project
   (`npm run db:migrate -- <prod-ref>`, or the SQL-editor paste).
   They have already soaked on MindKshetra-dev.
2. Open a PR `dev → main` in each repo. Web deploys to production on merge;
   mobile's version-bump + EAS release workflows take over from there.

Never cherry-pick around `dev`.
