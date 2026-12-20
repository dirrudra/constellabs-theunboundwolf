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
   - For the lowest-friction launch, disable "Confirm email" (otherwise members
     must click a confirmation link before signing in).
   - Set the Site URL and Redirect URLs to `https://theunboundwolf.com` (and add
     `https://constellabs-theunboundwolf.vercel.app` for previews).
5. **Commit and push.** Vercel redeploys automatically.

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
tablets, one with a peek on phones) and auto-rotates through up to seven,
padding with placeholder members until seven real members have opted in. It
pauses on hover, touch, focus, and hidden tabs, respects reduced motion, and
supports arrows, swipe, and keyboard arrows. There is no avatar upload UI yet; set
`avatar_url` on a profile (Supabase dashboard or a future profile screen) and
the gallery will use it automatically. Members choose "Show me in the members
gallery" during signup, stored as `profiles.show_in_gallery`.

## Deployment

Configure the Vercel project to use this repository's root as its project
directory, with `npm run build` as the build command and `dist` as the output
directory. Connect the custom domain after verifying the Vercel project.

See `docs/backend-architecture.md` for the full auth-as-identity, tier, and
third-space design that later phases build on.
