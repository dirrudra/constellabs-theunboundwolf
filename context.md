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
- Public "The Pack" section: a carousel of seven member faces (real opted-in
  members from Supabase, padded with initial-card placeholders until seven
  members opt in). Three cards are visible at a time on desktop, rotating
  automatically through the rest, with 2-up on tablets and 1-up with a peek on
  phones; plus a "Join the Pack" button opening the membership modal.
- Membership modal: only the Free tier is live. Free signup (name, email,
  password, optional WhatsApp/bike/city, mailing-list and gallery opt-ins) uses
  Supabase Auth as member identity and triggers creation of a profile, rider
  number, Free membership, and mailing-list entry. Sled Dogs, Army Dogs, and
  Track Dogs are shown as locked "coming soon" cards.
- Runtime config in `public/config.json` (Supabase URL + anon/publishable key,
  optional WhatsApp invite URL). No build-time `.env` files are used.
- Email links remain the temporary contact/ride-interest flow until a Google
  Form URL is provided.
- `./scripts/start.sh`, `./scripts/stop.sh`, and `./scripts/status.sh` manage the
  local dev server.

## Later, not in this release

Paid tier checkout (Sled Dogs), earned/invite tier grants (Army Dogs, Track
Dogs), member dashboard/profile editing, avatar uploads, merch store, voting and
raffles, forum/third-space features, bike showcase and insurance-backed swaps,
and administrative tools. The schema in `supabase/migrations/` reserves
`memberships`, `contributions`, and tier metadata for these.

## Security boundaries

- RLS is enabled on every app table. Anonymous visitors can read only public
  tier rows and the limited `public_member_gallery` view.
- Members can read/update only their own profile and read only their own
  membership, mailing-list, and contribution rows. `current_tier`, `role`,
  and `rider_no` are not client-updatable.
- Only the Supabase anon key (public-safe) belongs in `public/config.json`.
  Service-role and other secrets stay server-side in the future FastAPI layer.

## Design and accessibility

- Brand colors: black `#0B0B0B`, grey `#8A8A8A`, cream `#F4EAD7`, teal
  `#2E8B7F`.
- Cinematic road-and-night visual, condensed headlines, readable body
  typography, visible focus, comfortable touch targets, and reduced-motion
  support (including pausing gallery rotation).
- Dark and light themes persist in `localStorage`, follow system preference by
  default, and update the calendar embed background.
- No essential information or action depends on hover alone.
