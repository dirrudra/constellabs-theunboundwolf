# The Unbound Wolf

A mobile-first community homepage for riders, art, culture, and travel, built with
Vite and vanilla JavaScript. The public site stays open; a Supabase-backed member
layer adds Free-tier signup, a rotating members gallery, and the member identity
that future tiers (Sled Dogs, Army Dogs, Track Dogs) will hang off.

## Local development

```sh
npm install
./scripts/start.sh
./scripts/status.sh
./scripts/stop.sh
```

The scripts manage only processes they start and write logs/PIDs to the ignored
`.run/` directory. They expect Bash, Node.js, and npm. The dev server is
available at <http://127.0.0.1:5173>.

Run a production build with `npm run build`.

## Google Calendar

The homepage embeds the calendar for `fenrirswakeig@gmail.com` in read-only mode.
For visitors to see events, share that calendar publicly in Google Calendar's
settings ("See all event details", not "Make changes"). Do not put private event
details in a public calendar.

Ride and contact links open an email to `fenrirswakeig@gmail.com` for now. Replace
those with a Google Form URL when the form has been created.

## Members / Phase 1 setup

The frontend runs with or without a configured database:

- **Gallery:** a 3-up carousel (2-up on tablets, 1-up with a peek on phones)
  powered by Supabase. It shows real opted-in members and curated **Legacy
  Members**; with no rows yet it shows an empty-state message.
- **Hero art:** an original inline SVG line illustration inspired by the H’ness
  CB350 (not a photo), drawn in the site palette so it blends into the backdrop.
- **Join modal:** opens from "Join the Pack" and explains that signup is opening
  shortly if Supabase keys are not configured.

To go live with real member auth:

1. **Create a Supabase project** (free tier is enough) at <https://supabase.com>.
2. **Run the migrations** in the Supabase SQL editor, in filename order:
   - `supabase/migrations/20261219000000_phase1_identity.sql`
   - `supabase/migrations/20261219000001_phase1_fix_tier_rank.sql`
   - `supabase/migrations/20261227000000_legacy_members.sql`

   They create `tiers`, `profiles`, `memberships`, `email_subscribers`,
   `contributions`, the public gallery view, RLS policies, and the
   `on_auth_user_created` trigger that gives every new user a profile, rider
   number (`UW-0001`, …), a Free membership, and a mailing-list row. The second
   file is idempotent and fixes `tier_rank()`; the third adds the **Legacy
   Members** class (`legacy_members`, `profiles.member_class`), adds legacy
   rows to the public gallery view, seeds Samuvel (Sam), Akash, and Sashi, and
   hides the Phase 1 test profile from the gallery.
3. **Copy two public values** from Supabase → Project Settings → API into
   `public/config.json` (already pre-filled for project
   `dxmqrjugrinjtcwimszm`):

   ```json
   {
     "supabaseUrl": "https://YOUR-PROJECT.supabase.co",
     "supabaseAnonKey": "YOUR-ANON-OR-PUBLISHABLE-KEY",
     "whatsappInviteUrl": "",
     "features": {
       "joinEnabled": true,
       "galleryFromDb": true
     }
   }
   ```

   The `supabaseAnonKey` field accepts either the legacy `anon` key or the newer
   `sb_publishable_…` key. `whatsappInviteUrl` is optional. When set, the
   post-signup "Join the WhatsApp community" button opens that group invite;
   when empty it falls back to email.
4. **Configure Supabase Auth** (Authentication → Providers → Email):
   - Enable the Email provider.
   - Keep **"Confirm email" on**. New members click the confirmation link in
     their inbox, then sign in. The signup UI already tells them to do this.
   - Set the Site URL to `https://theunboundwolf.com` and add Redirect URLs for
     `https://theunboundwolf.com/**`,
     `https://constellabs-theunboundwolf.vercel.app/**`, and
     `http://127.0.0.1:5173/**` (local dev).
5. **Commit and push to `main`.** Production deploys go through the GitHub
   Actions Release workflow (`verify → migrate → deploy`), not Vercel's Git
   auto-deploy for `main`. Complete the one-time setup in
   [Release pipeline](#release-pipeline-cicd) before expecting a deploy to
   succeed.
6. **Phase 1 SQL was applied manually** in the Supabase SQL editor. Record
   those two files as the baseline in the CLI migration history once (see
   [`docs/ci-cd.md`](docs/ci-cd.md#one-time-setup-before-the-first-automated-release));
   after that, new migrations ship through the pipeline instead of the SQL
   editor.

### Why `public/config.json` instead of `.env` / `.env.local`

The site deliberately avoids build-time `.env` files. `src/config.js` fetches
`/config.json` at runtime with caching disabled, so the repo stays free of
environment files and the same build works everywhere. Everything in
`public/config.json` is public by design: the Supabase **anon / publishable**
key is safe to ship in a browser as long as RLS is enabled (the migration does
this). Never put the Supabase **service_role** / secret key, database password,
or any private secret in `config.json` or anywhere under `src/` or `public/`.

This is a Vite static site using the browser-only `@supabase/supabase-js`
client. Supabase's Next.js quickstart (`@supabase/ssr`, `page.tsx`,
`utils/supabase/server.ts`, `.env.local`, middleware) does not apply here
because there is no Next.js server; auth sessions are kept in browser storage
and the public config is fetched at runtime.

### What Free tier includes

Free is the only live tier. Signing up creates the member identity and unlocks:

- WhatsApp community invite
- Mailing list with invites to every trip
- 5% and 10% off future merch
- Partner offers: Rynox, Axor, Steelbird

Sled Dogs (paid), Army Dogs (earned), and Track Dogs (invite-only) exist in the
`tiers` table with `is_public = false` and appear in the join modal as locked
"coming soon" cards. They are not purchasable yet and anonymous visitors cannot
read their rows through the API.

### Member gallery and photos

`public_member_gallery` exposes only public-safe columns (`handle`,
`display_name`, `avatar_url`, `city`, `current_tier`, `rider_no`,
`member_class`) for opted-in, active members **and** curated Legacy Members.
The carousel shows up to three faces at a time on desktop (two on tablets, one
with a peek on phones) and auto-rotates through up to 24 profiles. It pauses on
hover, touch, focus, and hidden tabs, respects reduced motion, and supports
arrows, swipe, and keyboard arrows. When everything fits, the arrows disable;
when there are no profiles, a "No faces yet" empty state is shown.

**Legacy Members** are the friends who were part of the idea from the
beginning, contributors to the culture, and the people who need to be there for
a trip to happen. It is an honorary member class — not a paid tier, staff role,
equity stake, or governance position. Curated legacy profiles live in
`public.legacy_members` (no auth account required), are exposed only through
the public gallery view with a `LEGACY MEMBER` badge, and are seeded with
Samuvel (Sam), Akash, and Sashi. `DEMO_MEMBERS` and the seven-card pad have
been removed; every card is a real profile.

There is no avatar upload UI yet. Legacy members currently render their
initials; when photos are ready, set `avatar_url` on the `legacy_members` row
(Supabase dashboard for now) and the gallery will use it automatically.
Members choose "Show me in the members gallery" during signup, stored as
`profiles.show_in_gallery`.

## Release pipeline (CI/CD)

Production releases run in GitHub Actions on every push to `main` (or manually
via **Actions → Release → Run workflow**):

```text
verify → migrate → deploy
```

| Workflow | Trigger | What it does |
|---|---|---|
| `.github/workflows/verify.yml` | called by CI and Release | Node 22 build + runtime-config guard (`scripts/validate-config.mjs`), and applies every migration from scratch on a local Supabase database (`supabase init` + `supabase db start`). No credentials. |
| `.github/workflows/ci.yml` | pull requests to `main`, manual | Calls `verify` for PRs; no deploy. Vercel PR previews are unchanged. |
| `.github/workflows/release.yml` | push to `main`, manual | `verify` → `migrations` (`supabase db push --remote` in the `production` GitHub Environment) → `deploy` (Vercel CLI `pull` → `build --prod` → optional `PUBLIC_*` config overlay → `deploy --prebuilt --prod`). Releases are serialized and never cancelled mid-run. |

`vercel.json` disables Vercel's Git auto-deploy for `main` (PR previews stay
enabled) so Vercel can never deploy ahead of a migration. The frontend still
has no build-time `.env`: it serves runtime `/config.json`, and the deploy job
can optionally overlay `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, or
`PUBLIC_WHATSAPP_INVITE_URL` from Vercel's production env file with
`scripts/apply-runtime-env.mjs` (public values only; nothing else is read).

**One-time setup before the first automated release** (full detail and
commands in [`docs/ci-cd.md`](docs/ci-cd.md)):

1. Create the GitHub `production` environment limited to `main`.
2. Add environment secrets: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`,
   `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.
3. Confirm the live database matches the two Phase 1 migrations, then baseline
   the CLI history once — either tick `baseline_phase1` on a manual **Release**
   run (no local CLI needed) or run
   `supabase migration repair 20261219000000 20261219000001 --status applied --remote --yes`
   from a machine with Supabase CLI v3.
4. Re-run **Release** (`workflow_dispatch`, `baseline_phase1` unchecked if
   already repaired) and confirm verify → migrations (no-op) → deploy.

Until those steps are done, `main` pushes stop before deploy and production
stays on the last Vercel deployment. The backend/Drive-sync secrets will live
in their own hosts/environments, never in Vercel or `public/config.json`.

## Next focus (remaining work)

CI/CD is wired (see [Release pipeline](#release-pipeline-cicd)) and the
light-theme contrast pass is complete. These two workstreams are the remaining
agreed next focus. Details and the full reasoning live in
[`context.md`](context.md); the release pipeline design lives in
[`docs/ci-cd.md`](docs/ci-cd.md). The Drive folder convention and steps are in
[`docs/gallery-drive.md`](docs/gallery-drive.md), and the Terms & Conditions
page plan is in
[`docs/terms-and-conditions-plan.md`](docs/terms-and-conditions-plan.md).

1. **Members — Passport and real member management.** The Pack already shows
   real gallery profiles only: curated Legacy Members (Samuvel (Sam), Akash,
   Sashi) plus opted-in members, with demo names removed. Still to build: a
   signed-in "Passport" view (rider number, tier, join date), self-service
   profile editing (display name, handle, city, bike, bio), avatar upload to
   Supabase Storage, gallery/mailing-list opt-in toggles, sign out, a homepage
   signed-in state, and linking Legacy Member profiles to accounts when those
   friends join.
2. **Auth + media — Google sign-in and Drive-synced trip galleries.**
   "Continue with Google" through Supabase Auth (Google Cloud OAuth client
   configured in Supabase → Providers → Google), with `handle_new_user()`
   pulling the Google display name and avatar while keeping existing
   email/password members intact. Supabase Storage is the media host: an
   `avatars` bucket (members write only inside `auth.uid()/`) and a public
   `gallery` bucket + `gallery_albums` / `gallery_photos` metadata tables/RLS
   powering a homepage trip gallery. **Google Drive is the curation source from
   day one:** a scheduled GitHub Actions sync job (Python script, later portable
   to FastAPI) copies optimized, EXIF-stripped images from the club's Drive
   folder(s) into Supabase Storage and upserts metadata; the site reads only
   Supabase. Google Photos API is not used.

The light-theme contrast pass is done: every section now switches cleanly
between dark and light themes, including the Calendar surface, hotspot tips,
story art labels, the teal About band, locked tier cards, hover states, and
form hints (audited at desktop, tablet, and mobile in both themes).

## Deployment

Configure the Vercel project to use this repository's root as its project
directory, with `npm run build` as the build command and `dist` as the output
directory. Connect the custom domain after verifying the Vercel project.

Production deploys are owned by the GitHub Actions Release workflow:
`vercel.json` disables Vercel's Git auto-deploy for `main`, while PR previews
stay on the Vercel Git integration. Complete the one-time GitHub environment
secrets and Supabase migration baseline in
[`docs/ci-cd.md`](docs/ci-cd.md#one-time-setup-before-the-first-automated-release)
before the first release run.

See `docs/backend-architecture.md` for the full auth-as-identity, tier, and
third-space design that later phases build on.
