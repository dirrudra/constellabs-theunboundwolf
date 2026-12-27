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

The frontend ships fully working without a database:

- **Gallery:** a 3-up carousel (2-up on tablets, 1-up with a peek on phones) of
  seven placeholder faces until real members opt into the gallery.
- **Hero art:** an original inline SVG line illustration inspired by the H’ness
  CB350 (not a photo), drawn in the site palette so it blends into the backdrop.
- **Join modal:** opens from "Join the Pack" and explains that signup is opening
  shortly if Supabase keys are not configured.

To go live with real member auth:

1. **Create a Supabase project** (free tier is enough) at <https://supabase.com>.
2. **Run the migrations** in the Supabase SQL editor, in filename order:
   - `supabase/migrations/20261219000000_phase1_identity.sql`
   - `supabase/migrations/20261219000001_phase1_fix_tier_rank.sql`

   They create `tiers`, `profiles`, `memberships`, `email_subscribers`,
   `contributions`, the public gallery view, RLS policies, and the
   `on_auth_user_created` trigger that gives every new user a profile, rider
   number (`UW-0001`, …), a Free membership, and a mailing-list row. The second
   file is idempotent and also cleans up the temporary `phase1-check@…` test
   member.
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
5. **Commit and push.** Vercel redeploys automatically.
6. **Run the SQL manually** for now — until the pipeline in
   [Next focus](#next-focus-planned--not-built-yet) exists, that manual run is
   the database deploy.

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

`public_member_gallery` exposes only opted-in, active members and only safe
columns (`handle`, `display_name`, `avatar_url`, `city`, `current_tier`,
`rider_no`). The carousel shows up to three faces at a time on desktop (two on
tablets, one with a peek on phones) and auto-rotates through up to seven. It
pauses on hover, touch, focus, and hidden tabs, respects reduced motion, and
supports arrows, swipe, and keyboard arrows.

Real opted-in members are fetched from Supabase first. Until seven exist, the
remaining cards are hardcoded demo names/cities (`DEMO_MEMBERS` in
`src/main.js`) — they are placeholders, not real people, and are slated for
replacement (see Next focus). There is no avatar upload UI yet; set
`avatar_url` on a profile (Supabase dashboard for now) and the gallery will use
it automatically. Members choose "Show me in the members gallery" during
signup, stored as `profiles.show_in_gallery`.

## Next focus (planned — not built yet)

These four workstreams are the agreed next focus. Details and the full
reasoning live in [`context.md`](context.md); the release pipeline design lives
in [`docs/ci-cd.md`](docs/ci-cd.md).

1. **Members — real member management.** A signed-in "Passport" view (rider
   number, tier, join date), self-service profile editing (display name, handle,
   city, bike, bio), avatar upload to Supabase Storage, gallery/mailing-list
   opt-in toggles, sign out, and a homepage signed-in state. Demo members are
   removed: the Pack carousel shows **real opted-in members only** (fewer cards
   when fewer have opted in; no placeholder cards) and rotates through all
   opted-in members instead of padding to a fixed seven.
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
3. **Light-theme contrast fix.** Several sections still break when switching to
   light: the Calendar section keeps a dark background while its heading turns
   dark (the reported bug), hotspot tooltips go dark-on-dark, story art labels
   go cream-on-light, and the About panel mixes theme tokens. Fix those and
   audit every section in both themes at desktop, tablet, and mobile.
4. **CI/CD — migrations before the frontend deploy.** GitHub Actions on `main`:
   `verify` (install, runtime-config guard, build, migration dry-run from
   scratch) → `migrate` (`supabase db push`, serialized, `production`
   environment) → `deploy` (Vercel CLI prebuilt production deploy). Vercel's
   Git auto-deploy for `main` is disabled (PR previews stay) so production can
   never ship ahead of its migration. No build-time `.env`: frontend keeps its
   public runtime `/config.json` (optionally generated post-build from Vercel
   `PUBLIC_*` env vars), CI secrets live in the GitHub `production`
   environment, and backend secrets will live in the backend host's
   environment. See [`docs/ci-cd.md`](docs/ci-cd.md).

## Deployment

Configure the Vercel project to use this repository's root as its project
directory, with `npm run build` as the build command and `dist` as the output
directory. Connect the custom domain after verifying the Vercel project.

Vercel currently deploys `main` automatically through its Git integration and
Supabase migrations are applied by hand in the SQL editor. The planned release
pipeline (migrations first, then Vercel) is described in
[`docs/ci-cd.md`](docs/ci-cd.md).

See `docs/backend-architecture.md` for the full auth-as-identity, tier, and
third-space design that later phases build on.
