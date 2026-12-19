# CI/CD

The repo uses **pull requests + GitHub Actions** for changes and **Vercel** for
the frontend deployment. Nobody pushes directly to `main`.

## Pipeline at a glance

| Stage | Tool | When | What it does |
|---|---|---|---|
| PR preview (frontend) | Vercel Git integration | Every PR | Builds a preview deployment |
| PR check | `.github/workflows/ci.yml` | Every PR + pushes to `main` | `npm ci`, validates `public/config.json`, runs `npm run build` |
| PR review | GitHub branch protection + `CODEOWNERS` | Every PR | Needs owner approval + green CI before merge |
| Production frontend | Vercel Git integration | Merge to `main` | Deploys `https://theunboundwolf.com` |
| Production database | `.github/workflows/supabase-migrate.yml` | Merge to `main` when `supabase/migrations/**` or the workflow changes (or manual run) | Runs `supabase db push` to apply pending migrations to project `dxmqrjugrinjtcwimszm` |

Vercel already handles frontend CI/CD; GitHub Actions adds the PR gate and
automates Supabase migrations so the SQL editor is no longer part of the normal
release flow.

> Ordering note: Vercel and the Supabase migration workflow both start after a
> merge to `main` and run in parallel. Keep migrations backward-compatible with
> the currently deployed frontend (expand/contract pattern), or wait for the
> migration run to finish before relying on a new schema change in a release.

## Required GitHub secrets

Add these under **Repo → Settings → Secrets and variables → Actions → New
repository secret**:

| Secret | Where to get it |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | <https://supabase.com/dashboard/account/tokens> → Generate new token (e.g. `github-actions-migrations`) |
| `SUPABASE_DB_PASSWORD` | The database password chosen when creating the Supabase project (reset it in Project Settings → Database if forgotten, then update this secret) |

The project ref (`dxmqrjugrinjtcwimszm`) is not a secret and lives in the
workflow env. Never add the Supabase secret/service-role API key or DB password
to `public/config.json`.

## Adding a database change

1. Branch from `main` (e.g. `feat/forum-tables`).
2. Add a new timestamped SQL file under `supabase/migrations/`, e.g.
   `20261220000000_forum.sql`. Use a new file; never edit a migration that has
   already been applied to production.
3. Make the SQL safe to run on the live project (additive changes, backfills in
   batches, RLS policies for every new table).
4. Push the branch, open a PR, let CI build, and merge after review.
5. After merge, the **Supabase Migrations** workflow runs automatically. Check
   the Actions tab: it lists migrations, does a dry run, pushes, and prints the
   final status. You can also trigger it manually from the Actions tab
   (`workflow_dispatch`).

## First-run notes

- The two Phase 1 migrations were originally applied through the SQL editor, so
  the remote CLI migration history is empty. The first workflow run will push
  both files and record them. They are written to be idempotent, so re-applying
  them is safe (`create ... if not exists`, `create or replace`,
  `drop ... if exists`, `on conflict do update`).
- If the first run fails because of a partially applied migration history, use
  `supabase migration repair` locally or in a one-off workflow step after
  inspecting `supabase migration list --remote`.
- If the DB password is rotated later, update the `SUPABASE_DB_PASSWORD` secret
  immediately.
