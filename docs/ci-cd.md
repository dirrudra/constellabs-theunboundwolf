# CI/CD & Release Flow

> Status: **wired on `main` (Dec 2026).** Production releases run through
> GitHub Actions (`verify → migrations → deploy`). Vercel Git auto-deploy for
> `main` is disabled in `vercel.json`; PR previews stay with the Vercel Git
> integration. Before the first successful release, complete the
> [one-time setup](#one-time-setup-before-the-first-automated-release) below
> (GitHub `production` environment secrets and the Phase 1 migration baseline).
> Until then a `main` push stops before `deploy` and production stays on the
> last Vercel deployment.
>
> Locked product decisions: the Pack carousel shows real members only; trip
> galleries are synced from Google Drive into Supabase Storage from day one
> (the gallery-sync workflow is planned with that feature, not built yet).

## Release rule

A change reaches production only in this order:

```text
push to main (or Release workflow_dispatch)
   │
   ▼
1. verify    npm ci · runtime-config guard · build · migrations applied to a fresh local database
   │
   ▼
2. migrate   supabase link · migration list --remote · db push --dry-run · db push
   │         (serialized, GitHub Environment "production")
   ▼
3. deploy    vercel pull → vercel build --prod → optional PUBLIC_* config overlay
             → vercel deploy --prebuilt --prod (same commit)
```

If `verify` or `migrations` fails, nothing reaches production. `deploy` never
starts unless `migrations` succeeded. Releases are serialized by the
`production-release` concurrency group (`cancel-in-progress: false`), so two
pushes can never interleave migrations and deploys.

## Why Vercel's Git auto-deploy is turned off for `main`

Vercel's Git integration starts a production deployment as soon as a commit
lands on `main`, in parallel with GitHub Actions. That means a new frontend can
go live before — or even without — its migration. To guarantee ordering:

- Vercel's Git integration stays connected for **PR preview** deployments.
- Production deployments from Git for `main` are disabled in version control
  with `vercel.json`:

  ```json
  {
    "git": {
      "deploymentEnabled": {
        "main": false
      }
    }
  }
  ```

- The GitHub Actions `deploy` job publishes production after `migrations`.

If Vercel's dashboard ever disagrees, check Project → Settings → Git: `main`
production deploys should be off while preview deployments stay on.

## Workflows

### `.github/workflows/verify.yml` — reusable verification

Called by both `ci.yml` and `release.yml` via `workflow_call`; it takes no
secrets and never touches the remote Supabase project or Vercel. Permissions:
`contents: read`.

| Job | What it does |
|---|---|
| `frontend` | Sets up Node 22, runs `npm ci`, validates `public/config.json` with `scripts/validate-config.mjs` (Supabase URL + publishable/anon key present; rejects `sb_secret_` keys, `service_role` credentials, and non-anon JWTs), runs `npm run build`, then validates the copied `dist/config.json`. |
| `migrations` | Installs Supabase CLI `3.8.0`, runs `supabase init`, then `supabase db start` to apply every file in `supabase/migrations/` from scratch against a fresh local Postgres (Docker is available on `ubuntu-latest`). Stops the local database afterwards. Fully offline — no remote credentials. |

### `.github/workflows/ci.yml` — pull requests

Triggers: `pull_request` → `main`, `workflow_dispatch`.
Permissions: `contents: read`. Concurrency per PR ref with
`cancel-in-progress: true`.

One job, `verify`, calls `verify.yml`. No deploy happens from a PR; Vercel
preview builds stay with Vercel's Git integration.

### `.github/workflows/release.yml` — production on `main`

Triggers: `push` → `main`, `workflow_dispatch`.
Permissions: `contents: read`.
Concurrency: group `production-release`, `cancel-in-progress: false`.

| Job | Needs | Environment | What it does |
|---|---|---|---|
| `verify` | — | — | Calls `verify.yml` (same frontend + local migration checks as CI). |
| `migrations` | `verify` | `production` | `supabase/setup-cli` `3.8.0`; `supabase link --project-ref dxmqrjugrinjtcwimszm --yes`; optional one-time baseline (`migration repair 20261219000000 20261219000001 --status applied --remote --yes`, only when a manual run sets `baseline_phase1`); `supabase migration list --remote`; `supabase db push --remote --dry-run --yes`; `supabase db push --remote --yes`; `supabase migration list --remote`. Uses `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` from the `production` environment. |
| `deploy` | `migrations` | `production` | Node 22, Vercel CLI `69.10.0`; `vercel pull --yes --environment=production`; `vercel build --prod`; optional `PUBLIC_*` overlay into `.vercel/output/static/config.json`; `vercel deploy --prebuilt --prod`. Uses `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` from the `production` environment. |

Notes:

- The migration job runs on every release push, not only when
  `supabase/migrations/**` changes. With nothing pending it is a quick no-op
  (`db push --dry-run` prints no migrations to apply, `db push` does nothing),
  and it keeps the `verify → migrate → deploy` chain simple — there are no
  skipped-job conditionals that could let `deploy` run without its gate.
- `workflow_dispatch` is the way to re-run a release (for example after adding
  the one-time secrets or baseline) without pushing an empty commit.
- Vercel's CLI flow is preferred over a Deploy Hook because a hook always
  deploys the latest `main` at call time rather than the exact commit that was
  verified and migrated.
- The `production` GitHub Environment should be limited to the `main` branch;
  add required reviewers there if a manual production approval is ever wanted.
- Containers used by the local Supabase check are disposable GitHub-hosted
  runner state and are stopped at the end of the job.

### `.github/workflows/sync-gallery.yml` — Google Drive → Supabase Storage (planned, later phase)

Not built yet; this arrives with the trip-gallery workstream. Expected shape:

Triggers: `schedule` (hourly or every few hours), `workflow_dispatch` (run
immediately after adding photos to the Drive folder). Concurrency group
`gallery-sync`, `cancel-in-progress: false`.

| Job | Environment | Steps |
|---|---|---|
| `sync` | `gallery-sync` (or `production`) | Set up Python, install sync dependencies, run `scripts/sync_drive_gallery.py`. |

The script is the "backend" for media until FastAPI exists, and is written so
it can move into a FastAPI worker unchanged:

1. Authenticate to Google Drive read-only (service account with the club Drive
   folder shared to it, or OAuth refresh token for the club account).
2. List image files under the gallery root folder; each subfolder becomes an
   album. Compare `drive_file_id` + `modifiedTime`/`md5Checksum` against
   `gallery_photos` to skip unchanged files.
3. Download new/changed images, strip EXIF, downsize/compress for the web
   (skip or convert unsupported formats such as HEIC).
4. Upload to the public `gallery` Storage bucket using the Supabase service
   role, then upsert `gallery_albums` / `gallery_photos` metadata.
5. Unpublish or delete items whose Drive file disappeared or was trashed.

The site reads only Supabase (public read of published rows + Storage public
URLs); browsers never talk to Google Drive. Gallery writes use the service
role, so they bypass RLS and must never happen client-side. GitHub disables
scheduled workflows after 60 days without repository activity — the manual
`workflow_dispatch` trigger covers that.

## Secrets and environment variables

Locations matter more than names: nothing below ever goes into the repository
or `public/config.json` (except the public values that are meant to be served).

| Value | Where it lives | Used by |
|---|---|---|
| `SUPABASE_ACCESS_TOKEN` | GitHub Environment `production` secret | `migrations` job (Supabase CLI auth) |
| `SUPABASE_DB_PASSWORD` | GitHub Environment `production` secret | `migrations` job (`link` / `db push`) |
| `VERCEL_TOKEN` | GitHub Environment `production` secret | `deploy` job |
| `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | GitHub Environment `production` secrets | `deploy` job |
| `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_WHATSAPP_INVITE_URL` | Vercel project env vars (Production / Preview), optional | post-build runtime config overlay only; public values |
| Supabase service-role key, database URL, Stripe keys, Google API credentials | FastAPI host env (Fly.io / Render) when the backend exists | backend only |
| Google OAuth client ID + secret (sign-in) | Google Cloud Console + Supabase → Auth → Providers → Google | Google sign-in (never in frontend) |
| `GOOGLE_SERVICE_ACCOUNT_JSON` (or `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REFRESH_TOKEN`) | GitHub Environment `gallery-sync` secret | Drive → Supabase gallery sync (planned) |
| `DRIVE_GALLERY_FOLDER_ID` | GitHub Environment `gallery-sync` variable (not sensitive) | Drive → Supabase gallery sync (planned) |
| `SUPABASE_SERVICE_ROLE_KEY` | GitHub Environment `gallery-sync` secret (and later the FastAPI host env) | Gallery sync writes only — **never** Vercel, frontend, or `config.json` |
| Supabase Edge Function secrets (if ever used) | `supabase secrets set` / Supabase dashboard | Edge Functions only |

GitHub project ref `dxmqrjugrinjtcwimszm` is not secret and lives in the
release workflow env. No secret is ever placed in a Vercel env var.

### Runtime config and "post-build" env

The frontend deliberately has **no build-time `.env`**. `src/config.js` fetches
`/config.json` at runtime with caching disabled, and `public/config.json`
holds only public-safe values (Supabase URL + publishable/anon key, optional
WhatsApp invite link).

Scripts involved:

- `scripts/validate-config.mjs [path]` — validates a config file (defaults to
  `public/config.json`) and exits non-zero on any problem. It accepts an
  `sb_publishable_…` key or a legacy `anon` JWT and rejects `sb_secret_…`,
  `service_role` strings, and non-anon JWTs anywhere in the config.
- `scripts/apply-runtime-env.mjs [path]` — overlays only the three allow-listed
  `PUBLIC_*` variables below onto an already-built config (defaults to
  `dist/config.json`), validates the result, and writes it back. With no
  matching variables it is a no-op. It never reads other environment
  variables, even if they are present.

| Env var | Config key |
|---|---|
| `PUBLIC_SUPABASE_URL` | `supabaseUrl` |
| `PUBLIC_SUPABASE_ANON_KEY` | `supabaseAnonKey` |
| `PUBLIC_WHATSAPP_INVITE_URL` | `whatsappInviteUrl` |

In the `deploy` job, `vercel pull` writes the production environment to
`.vercel/.env.production.local`. After `vercel build --prod`, the overlay step
runs:

```sh
node --env-file-if-exists=.vercel/.env.production.local \
  scripts/apply-runtime-env.mjs .vercel/output/static/config.json
```

Because only the allow-listed `PUBLIC_*` variables are read, any other values
in Vercel's env file (if any ever existed) are never copied into a served
file. If no `PUBLIC_*` variables are set in Vercel, `public/config.json` is
served unchanged. To preview an overlay locally:

```sh
npm run build
PUBLIC_WHATSAPP_INVITE_URL="https://chat.whatsapp.com/…" npm run config:apply-env
```

For local dev, Vite serves `public/config.json` directly.

The same principle applies to the future FastAPI backend: secrets are injected
as environment variables by its host (Fly.io secrets, Render env, etc.) at
runtime after deployment, not baked into build artifacts.

## One-time setup before the first automated release

These steps are **required once** before `release.yml` can deploy production.
Until they are done, a `main` push stops at the `migrations` job (or `verify`)
and production stays on the current Vercel deployment.

1. **Create the GitHub `production` environment.** Repository → Settings →
   Environments → New environment `production`. Restrict deployment branches
   to `main` (required reviewers are optional).
2. **Add GitHub environment secrets** to `production`:
   - `SUPABASE_ACCESS_TOKEN` — Supabase dashboard → Account → Access Tokens.
   - `SUPABASE_DB_PASSWORD` — the database password for project
     `dxmqrjugrinjtcwimszm`.
   - `VERCEL_TOKEN` — Vercel account settings → Tokens.
   - `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` — from `.vercel/project.json`
     after running `vercel link` locally in this repo, or from Vercel project
     settings.
3. **Confirm the live database matches the two Phase 1 migration files.**
   They were applied by hand in the Supabase SQL editor, so the remote CLI
   migration history is empty. Record them as applied **once** using either
   path below.

   **Option A — from GitHub Actions (no local CLI needed):** GitHub → Actions
   → **Release** → **Run workflow**, branch `main`, check **"One-time only:
   record the two hand-applied Phase 1 migrations as already applied"**
   (`baseline_phase1`), then run. That sets `workflow_dispatch` input
   `baseline_phase1`, so the job runs
   `supabase migration repair 20261219000000 20261219000001 --status applied --remote --yes`
   before the normal dry-run/push/deploy. The repair inserts history rows only;
   it runs no SQL.

   **Option B — from a machine with Supabase CLI v3** (or `npx supabase@3`)
   and network access, with `SUPABASE_ACCESS_TOKEN` and
   `SUPABASE_DB_PASSWORD` exported (or pass `--password`):

   ```sh
   supabase link --project-ref dxmqrjugrinjtcwimszm --yes
   supabase migration list --remote
   # If remote history already shows both timestamps, skip the repair.
   supabase migration repair 20261219000000 20261219000001 --status applied --remote --yes
   supabase migration list --remote
   ```

   Expected after repair: both timestamps appear in the `REMOTE` column and
   there are no pending local migrations. CLI v3 uses `--remote`; older CLI
   v2 docs may show `--linked` (deprecated but still accepted in v3). Do not
   tick `baseline_phase1` again after the repair — it is a one-time action.
4. **Confirm the first full release.** This commit's push may already have
   started a run that failed before deploy because the secrets/baseline were
   missing. After steps 1–3, open GitHub → Actions → **Release** → **Run
   workflow** on `main` (leave `baseline_phase1` unchecked if you already ran
   the repair) and confirm all three jobs: `Verify` → `Apply Supabase
   migrations` (dry run shows no pending migrations) → `Deploy to Vercel`.
5. **Check Vercel.** Confirm the new deployment was created by the CLI token
   (not by Git) and that `vercel.json` has stopped Git production deploys for
   `main` while PR previews still work.
6. **Only after that**, add new migrations for the Members / Google auth /
   Storage work.

## Adding a database change

1. Add a new timestamped file under `supabase/migrations/` (e.g.
   `20270101000000_member_media.sql`). Never edit a migration that has already
   run on production.
2. Keep it additive and backward-compatible with the frontend currently in
   production (**expand → contract**). With migrate-before-deploy, the old
   frontend runs against the new schema for the length of the pipeline; drop
   or rename old columns only in a later release, after the frontend no longer
   reads them.
3. Make it safe to re-run where practical (`if not exists`, `create or
   replace`, `on conflict do update`) and include RLS policies and grants for
   every new table. Remember Storage: bucket creation and `storage.objects`
   policies belong in the migration too.
4. Push to `main` (direct for now; PRs later). CI verifies the SQL from scratch
   locally (`verify`), applies it remotely (`migrations`), then deploys the
   frontend (`deploy`).
5. Check the Actions tab: migration list before, dry run, push, migration list
   after. If a migration fails halfway, inspect the error, fix forward with a
   new migration (or repair history after checking what actually applied).

## Rollback

- **Frontend:** promote the previous Vercel deployment. This is safe only
  because migrations are backward-compatible (expand → contract).
- **Database:** forward-only. There is no automatic down-migration; write a new
  corrective migration. Avoid destructive DDL in the same release that
  introduces the feature.
- **Vercel previews** keep working during a failed production pipeline — they
  never touch the production database.
- **Re-running a release:** use Actions → Release → Run workflow on `main`.
  Already-applied migrations are skipped, so a re-run is safe.
