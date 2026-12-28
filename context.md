# The Unbound Wolf — Site Context

## Goal

Create a welcoming, editorial homepage for riders, art, culture, and travel,
rooted in the supplied black, grey, cream, and teal identity, that grows into a
"third space" where members are known by their rider identity (not just a
gatepass).

## Current release (Phase 1)

- Vite + vanilla JavaScript static site with a responsive banner navigation on
  desktop and a blade-inspired, keyboard-accessible menu button on mobile.
- Interactive hero details on hover, keyboard focus, and tap. The hero bike is
  an original inline SVG illustration inspired by the H’ness CB350, drawn in the
  cream/teal palette so it sits flush in the backdrop (no photo card).
- Read-only Google Calendar embed for `fenrirswakeig@gmail.com`; visitors need
  public calendar access to see events.
- Public "The Pack" section: a 3-up rotating carousel (2-up on tablets, 1-up
  with a peek on phones) of real gallery profiles from Supabase, plus curated
  **Legacy Members** — friends who were there when the idea started, an
  honorary class rather than a paid tier or stakeholder role. The carousel
  rotates through all active gallery profiles (capped at 24), shows an empty
  state when none exist, and no longer uses hardcoded demo members.
- Membership modal: only the Free tier is live. Free signup (name, email,
  password, optional WhatsApp/bike/city, mailing-list and gallery opt-ins) uses
  Supabase Auth as member identity and triggers creation of a profile, rider
  number, Free membership, and mailing-list entry. Email confirmation is **on**:
  new members confirm their email, then sign in. Sled Dogs, Army Dogs, and
  Track Dogs are shown as locked "coming soon" cards. Google sign-in is not
  wired yet.
- Runtime config in `public/config.json` (Supabase URL + anon/publishable key,
  optional WhatsApp invite URL). No build-time `.env` files are used.
- Email links remain the temporary contact/ride-interest flow until a Google
  Form URL is provided.
- `./scripts/start.sh`, `./scripts/stop.sh`, and `./scripts/status.sh` manage the
  local dev server.
- Deployment: `https://theunboundwolf.com` is published by the GitHub Actions
  Release workflow (`verify → migrate → deploy`), with Vercel Git auto-deploy
  for `main` disabled in `vercel.json` (PR previews stay on Vercel). PR CI and
  the reusable local-migration check are wired in `.github/workflows/`. The
  first automated production release still needs the one-time GitHub
  `production` environment secrets and Phase 1 migration baseline documented in
  `docs/ci-cd.md`; until then production stays on the last Vercel deployment.
  The parked `ci/supabase-migrations` branch is superseded.

## Next focus

See `docs/ci-cd.md` for the implemented release pipeline and its one-time
setup. CI/CD code is in place; the immediate next step is finishing its
account setup and first green release. The light-theme contrast pass is
complete, and the **Legacy Members** class is in place (curated profiles table
seeded with Samuvel (Sam), Akash, and Sashi; migration still pending remote
apply, avatars pending). The next implementation work is the signed-in
Passport + Google sign-in, then the Drive-backed trip gallery. See
`docs/gallery-drive.md` for the Drive folder contract and
`docs/terms-and-conditions-plan.md` for the Terms & Conditions page plan.

**Decisions locked (Dec 2026):**

- Members round includes the signed-in Passport + real gallery; demo names are
  removed — **real opted-in members only**, no placeholder cards.
- Trip/gallery photos: **Google Drive → Supabase sync from day one**. The club
  curates photos in a Google Drive folder; a sync job copies optimized copies
  into Supabase Storage, and the site reads only Supabase.
- Releases: **GitHub Actions runs `verify → migrate → deploy`**; Vercel Git
  auto-deploy for `main` is turned off (PR previews stay).
- Google sign-in still uses Supabase Auth (Google provider).
- Order: CI/CD (wired; finish setup + first green release) → light-theme fix
  (done) → Members + Google sign-in → Drive-backed trip gallery.

### 1. Members: real member management

- Already in place: `public.legacy_members` curated class (seeded with Samuvel
  (Sam), Akash, Sashi) unioned into `public_member_gallery`; `member_class` on
  profiles; `DEMO_MEMBERS` and fixed seven-card padding removed; the carousel
  reads all active gallery profiles (cap 24) and has an empty state.
- Signed-in "Passport" view: show rider number, tier, join date, and let the
  member edit display name, handle, city, bike, bio, and avatar; opt in/out of
  the public gallery and mailing list; sign out.
- Avatar upload to Supabase Storage (`avatars` public-read bucket, write only
  inside the member's own `auth.uid()/` folder) with the resulting URL saved to
  `profiles.avatar_url`. Curated Legacy Member avatars can be set by admin /
  service role until they are linked to accounts.
- Link curated Legacy Member profiles to signed-in accounts when those friends
  join, so they keep the Legacy Member badge and gain Passport access.
- Surface a signed-in state on the homepage (header / Members section) instead
  of only the post-signup success screen.

### 2. Auth + media: Google sign-in and Drive-synced trip galleries

- **Google sign-in** via Supabase Auth (`signInWithOAuth({ provider: "google" })`)
  alongside email/password, for both Join and Sign in. Google Cloud OAuth
  client credentials live in Supabase Auth → Providers → Google; redirect URLs
  cover production, Vercel previews, and local dev.
- Update `handle_new_user()` so Google sign-ups pull display name and avatar
  from Google metadata (`full_name` / `avatar_url` / `picture`), still create
  the profile, `UW-####` rider number, Free membership, and honor consent
  choices (mailing list / gallery opt-in) instead of assuming them.
- Existing email/password members must keep working; verify same-email
  identity linking and that the trigger does not duplicate profiles.
- **Media storage in Supabase Storage**, fed from Google Drive from day one:
  - `avatars` bucket for member profile photos (member writes own folder).
  - `gallery` public-read bucket for trip photos + `gallery_albums` /
    `gallery_photos` metadata tables with RLS (public reads published rows
    only; no client writes — the sync uses the service role).
  - **Drive → Supabase sync:** a Python sync script run on a schedule by GitHub
    Actions (portable to the future FastAPI worker) lists images in the
    designated club Drive folder(s), downloads new/changed files, strips EXIF,
    downsizes/compresses them, uploads to the `gallery` bucket, and upserts
    metadata (Drive file id, album/folder, caption, dimensions, modified time).
    Removed Drive files are unpublished/removed. Sync credentials (Google
    service-account key for the shared Drive folder, or OAuth refresh token;
    Supabase service-role key) live in GitHub environment secrets only.
  - `gallery` folder layout: each subfolder in the Drive gallery root becomes
    an album/trip; only images are synced (skip unsupported formats such as
    HEIC unless converted).
- **Google Photos API is not used** — its library access is restricted; the
  club's Google Drive folder is the curation surface.
- Google sign-in OAuth client and Drive-sync service account are two separate
  Google Cloud credentials; neither secret ever reaches the frontend.

### 3. Light-theme contrast pass (completed)

- `.calendar-section` now switches to the light cream surface in light mode
  (dark heading/description, light card border, darkened muted intro copy), and
  `.hotspot__tip` uses a light surface with dark text. Story art labels and
  muted copy, members compass labels/seal, hero labels/edition/scroll cues, and
  footer microcopy all have light-mode treatments.
- `.about-section` stays a deep-teal band in both themes with cream/mint text
  (`--on-teal` / `--ink` and `#cfece6` accent text), including a visible light
  focus ring. Hover/focus fills, selection, placeholders, label hints, and
  locked tier cards were brought to WCAG AA in both themes. Locked tiers no
  longer rely on whole-card opacity, so their informational text stays legible.
- Palette: `--teal-deep: #1a5d56` with `--on-teal: #f4ead7` is the stable
  dark-fill/light-text pair (6.41:1) for hover and active states; light-theme
  accent text uses `#1f6b62` (5.27:1 on the base cream, at least 4.63:1 on the
  darker cream and active-tier surfaces).
- Audited every section in both themes at 1440 / 800 / 390 widths (closed,
  join modal, mobile menu, hotspot tips, plus hover states) with zero contrast
  failures or horizontal overflow. Keep using semantic surface/text tokens for
  future sections instead of one-off overrides.

### 4. CI/CD: migrations before the frontend deploy (wired; one-time setup pending)

- Implemented in `.github/workflows/verify.yml` (reusable: Node 22 build +
  runtime-config guard + local Supabase migration check), `ci.yml` (PRs),
  and `release.yml` (push to `main` / manual):
  1. **verify** — `npm ci`, validate `public/config.json` and `dist/config.json`
     with `scripts/validate-config.mjs` (no secrets; publishable/anon key
     only), build, and apply all migrations from scratch with `supabase init`
     + `supabase db start`.
  2. **migrations** — `supabase link`, `migration list --remote`,
     `db push --remote --dry-run --yes`, `db push --remote --yes` against
     project `dxmqrjugrinjtcwimszm`, serialized in the `production` GitHub
     Environment.
  3. **deploy** — Vercel CLI `pull`, `build --prod`, optional overlay with
     `scripts/apply-runtime-env.mjs` (allow-listed `PUBLIC_*` vars only from
     `.vercel/.env.production.local`), then `deploy --prebuilt --prod` of the
     same commit, only after migrations succeed.
- `vercel.json` disables Vercel Git auto-deploys for `main` (PR previews stay)
  so Vercel can no longer ship in parallel with migrations and beat them.
- Still to do once on GitHub/Supabase: create the `production` environment and
  add `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`,
  `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`; after confirming the live DB matches
  the two hand-applied Phase 1 files, record
  `supabase migration repair 20261219000000 20261219000001 --status applied --remote --yes`
  either locally with CLI v3 or via the Release workflow's one-time
  `baseline_phase1` dispatch checkbox; then re-run **Release** via
  `workflow_dispatch` and confirm a no-op migration + CLI deploy. Until then
  production stays on the last deployment.
- Migrations stay forward-only and backward-compatible with the currently
  deployed frontend (expand → contract), so the old frontend survives the gap
  before deploy and Vercel rollbacks stay safe.
- Config and secrets:
  - Frontend has no build-time `.env`. It reads public runtime `/config.json`.
    The deploy job can overwrite `.vercel/output/static/config.json` after the
    build from Vercel `PUBLIC_*` env vars (`PUBLIC_SUPABASE_URL`,
    `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_WHATSAPP_INVITE_URL`) — public values
    only; no other env var is read by the overlay script.
  - GitHub Actions secrets live in the `production` environment, never in the
    repo or `config.json`.
  - The future FastAPI backend keeps its secrets (Supabase service role, DB
    URL, Stripe, Google API credentials) in its own host's environment (Fly.io /
    Render), and Supabase-side secrets stay in the Supabase dashboard / Vault.
    Google OAuth client secrets live only in Google Cloud and Supabase Auth.

## Later, not in this release

Paid tier checkout (Sled Dogs), earned/invite tier grants (Army Dogs, Track
Dogs), merch store, voting and raffles, forum / third-space features (The Den),
member garage and insurance-backed bike swaps, administrative tools, the
FastAPI backend (the Drive sync later moves from GitHub Actions into it),
member photo submissions/approval, and account deletion / data export. The
schema in `supabase/migrations/` reserves `memberships`, `contributions`, and
tier metadata for these.

## Security boundaries

- RLS is enabled on every app table. Anonymous visitors can read only public
  tier rows and the limited `public_member_gallery` view.
- Members can read/update only their own profile and read only their own
  membership, mailing-list, and contribution rows. `current_tier`, `role`,
  and `rider_no` are not client-updatable.
- Storage buckets follow the same rule: public read only for explicitly public
  buckets; writes are scoped to the member's own folder (avatars) or to staff
  (curated trip gallery).
- Only the Supabase anon/publishable key (public-safe) belongs in
  `public/config.json`. Service-role and other secrets stay server-side in the
  future FastAPI layer, GitHub/Vercel environment settings, or Supabase's own
  dashboard. Never commit `.env` files.

## Design and accessibility

- Brand colors: black `#0B0B0B`, grey `#8A8A8A`, cream `#F4EAD7`, teal
  `#2E8B7F`.
- Cinematic road-and-night visual, condensed headlines, readable body
  typography, visible focus, comfortable touch targets, and reduced-motion
  support (including pausing gallery rotation).
- Dark and light themes persist in `localStorage`, follow system preference by
  default, and update the calendar embed background. Every section must keep
  readable contrast in both themes (see the light-theme pass above).
- No essential information or action depends on hover alone.
