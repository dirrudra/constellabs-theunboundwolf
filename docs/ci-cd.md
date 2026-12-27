# CI/CD & Release Flow (planned)

> Status: **design for the next focus — not wired on `main` yet; decisions
> locked.** Today Vercel auto-deploys `main` through its Git integration and
> Supabase SQL is applied by hand in the SQL editor. The unmerged
> `ci/supabase-migrations` branch holds an earlier draft where Vercel and
> Supabase migrations ran in parallel; this plan supersedes it.
>
> Locked decisions: GitHub Actions runs `verify → migrate → deploy` and Vercel
> Git auto-deploy for `main` is disabled; the Pack carousel shows real members
> only; trip galleries are synced from Google Drive into Supabase Storage from
> day one (see the gallery-sync workflow below).

## Release rule

A change reaches production only in this order:

```text
push to main
   │
   ▼
1. verify    npm ci · runtime-config guard · build · migrations reset locally
   │
   ▼
2. migrate   supabase db push → project dxmqrjugrinjtcwimszm (serialized)
   │
   ▼
3. deploy    Vercel CLI production deploy of the same commit
```

If `verify` or `migrate` fails, nothing reaches production. `deploy` never
starts unless `migrate` succeeded.

## Why Vercel's Git auto-deploy must be turned off for `main`

Vercel's Git integration starts a production deployment as soon as a commit
lands on `main`, in parallel with GitHub Actions. That means a new frontend can
go live before — or even without — its migration. To guarantee ordering:

- Keep the Vercel Git integration for **PR preview** deployments.
- Disable production deployments from Git for `main`, either in version
  control with `vercel.json`:

  ```json
  {
    "git": {
      "deploymentEnabled": {
        "main": false
      }
    }
  }
  ```

  or in Vercel → Project → Settings → Git → ignored/deployment settings.
- Let the GitHub Actions `deploy` job publish production after `migrate`.

## Workflows

### `.github/workflows/ci.yml` — pull requests

Triggers: `pull_request` → `main`, `workflow_dispatch`.
Permissions: `contents: read`. Concurrency per PR ref with
`cancel-in-progress: true`.

| Job | What it does |
|---|---|
| `frontend` | `npm ci`, validate `public/config.json` (URL + anon/publishable key present; reject `service_role` or `sb_secret_` values), `npm run build`. |
| `migrations` | Start a local Supabase stack (Docker is available on `ubuntu-latest`), apply every file in `supabase/migrations/` from scratch via `supabase db reset`, fail on SQL errors. Runs fully offline — no remote credentials. |

No deploy happens from a PR; Vercel preview builds stay with Vercel's Git
integration.

### `.github/workflows/release.yml` — production on `main`

Triggers: `push` → `main`, `workflow_dispatch`.
Permissions: `contents: read`.
Concurrency: group `production-release`, `cancel-in-progress: false` — releases
queue up and never interleave migrations and deploys.

| Job | Needs | Environment | Steps |
|---|---|---|---|
| `verify` | — | — | Same checks as the PR `frontend` job. Upload `dist/` as an artifact (optional; Vercel rebuilds from the same commit). |
| `migrations` | `verify` | `production` | `supabase/setup-cli`, `supabase link --project-ref dxmqrjugrinjtcwimszm`, `supabase migration list --remote`, `supabase db push --dry-run`, `supabase db push`, `supabase migration list --remote`. |
| `deploy` | `migrations` | `production` | `vercel pull --yes --environment=production`, `vercel build --prod`, `vercel deploy --prebuilt --prod`. |

Notes:

- The migration job runs on every release push, not only when
  `supabase/migrations/**` changes. With nothing pending it is a quick no-op,
  and it keeps the `verify → migrate → deploy` chain simple (no skipped-job
  conditionals that could let `deploy` run without its gate).
- Vercel env vars (`VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `VERCEL_TOKEN`) are
  passed to the deploy step; `vercel pull` writes the linked project metadata
  on the runner.
- A Deploy Hook is the simpler alternative to the Vercel CLI, but it always
  deploys the latest `main` at call time rather than the exact commit that was
  verified, so the CLI is preferred.
- The `production` GitHub Environment should be limited to the `main` branch;
  add required reviewers there if a manual production approval is ever wanted.

### `.github/workflows/sync-gallery.yml` — Google Drive → Supabase Storage

Triggers: `schedule` (hourly or every few hours), `workflow_dispatch` (run
immediately after adding photos to the Drive folder). Concurrency group
`gallery-sync`, `cancel-in-progress: false`.

| Job | Environment | Steps |
|---|---|---|
| `sync` | `production` (or a dedicated `gallery-sync`) | Set up Python, install sync dependencies, run `scripts/sync_drive_gallery.py`. |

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
or `public/config.json`.

| Value | Where it lives | Used by |
|---|---|---|
| `SUPABASE_ACCESS_TOKEN` | GitHub Environment `production` secret | `migrations` job (Supabase CLI auth) |
| `SUPABASE_DB_PASSWORD` | GitHub Environment `production` secret | `migrations` job (`db push`) |
| `VERCEL_TOKEN` | GitHub Environment `production` secret | `deploy` job |
| `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | GitHub Environment `production` secrets | `deploy` job |
| `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_WHATSAPP_INVITE_URL` | Vercel project env vars (Production / Preview), optional | post-build runtime config only |
| Supabase service-role key, database URL, Stripe keys, Google API credentials | FastAPI host env (Fly.io / Render) when the backend exists | backend only |
| Google OAuth client ID + secret (sign-in) | Google Cloud Console + Supabase → Auth → Providers → Google | Google sign-in (never in frontend) |
| `GOOGLE_SERVICE_ACCOUNT_JSON` (or `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REFRESH_TOKEN`) | GitHub Environment `production` / `gallery-sync` secret | Drive → Supabase gallery sync |
| `DRIVE_GALLERY_FOLDER_ID` | GitHub Environment variable (not sensitive) | Drive → Supabase gallery sync |
| `SUPABASE_SERVICE_ROLE_KEY` | GitHub Environment `gallery-sync` secret (and later the FastAPI host env) | Gallery sync writes only — **never** Vercel, frontend, or `config.json` |
| Supabase Edge Function secrets (if ever used) | `supabase secrets set` / Supabase dashboard | Edge Functions only |

GitHub project ref `dxmqrjugrinjtcwimszm` is not secret and lives in the
workflow env.

### Runtime config and "post-build" env

The frontend deliberately has **no build-time `.env`**. `src/config.js` fetches
`/config.json` at runtime with caching disabled, and `public/config.json`
holds only public-safe values (Supabase URL + publishable/anon key, WhatsApp
invite link).

If production and preview need different public values, keep the file in
`public/config.json` as the local default and have the deploy job write the
served `/config.json` **after** the build using Vercel env vars:

- Vite copies `public/config.json` to `dist/config.json` during `npm run build`.
- With the Vercel CLI flow, the built static files sit in
  `.vercel/output/static/` after `vercel build --prod`; overwrite
  `.vercel/output/static/config.json` there from `PUBLIC_*` env vars before
  `vercel deploy --prebuilt --prod`.
- Only `PUBLIC_*` values may ever be read by that step. Secret env vars stay in
  the host/CI environment and are never written into any served file.

The same principle applies to the future FastAPI backend: secrets are injected
as environment variables by its host (Fly.io secrets, Render env, etc.) at
runtime after deployment, not baked into build artifacts.

## One-time baseline before the first automated run

The two Phase 1 migrations were applied through the SQL editor, so the remote
CLI migration history is empty. Before enabling `release.yml`:

1. Add the GitHub `production` environment secrets and create the environment
   with a `main`-only deployment branch rule.
2. Add `vercel.json` disabling production Git deployments for `main`, and add
   `.vercel/` to `.gitignore`.
3. Confirm the live database matches the two migration files, then record them
   as applied once (locally after `supabase link`, or via a one-off
   `workflow_dispatch` step):

   ```sh
   supabase migration repair --status applied 20261219000000 20261219000001
   supabase migration list --remote
   ```

4. Push a trivial change to `main` and watch `verify → migrations (no-op) →
   deploy`. Both commits should appear in `supabase migration list --remote`.
5. Only after that is proven, add new migrations for the Members / Google auth
   / Storage work.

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
   locally, applies it remotely, then deploys the frontend.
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
