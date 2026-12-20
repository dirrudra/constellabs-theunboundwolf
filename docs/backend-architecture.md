# The Unbound Wolf — Auth-as-Identity & Backend Architecture

> Status: design + Phase 0/1 implemented in this repo. Phase 1 lives in
> `supabase/migrations/20261219000000_phase1_identity.sql`, `src/auth.js`,
> `src/config.js`, `public/config.json`, and the Members section of `index.html`.
> Remaining phases are still a design proposal.
> Scope: Free-tier launch first; paid/earned tiers scaffolded in data, hidden from UI.

## 1. Vision — The Third Space

The Unbound Wolf is a **third space** for riders — not home, not work, but the
place riders belong between rides. Auth is therefore **identity, not a
gatepass**: one rider account is the persistent key to their whole life in the
club.

One `auth.users.id` (= `profiles.id`) follows a member everywhere:

- Public homepage & rotating member gallery
- Tier / membership status and tier history
- Trip interest, voting, and attendance
- Forum threads, replies, reactions ("The Den")
- Stories, photos, and memories ("Campfire")
- Merch & event order history, coupons, raffles
- Garage bikes and bike-swap history ("The Garage")
- Partner lodging / contacts unlocked by tier
- Contributions ledger, points, badges, and earned nominations
- Compass trip rooms and Nova agent sessions

The member's **Passport** (profile + rider ID + tier + contributions) is the
single source of truth that makes every surface feel like one club.

Design principles:

1. **Zero-friction Free tier.** Join with name + email (+ optional WhatsApp,
   bike). No payment, no approval queue.
2. **Public stays public.** Homepage, calendar, stories, and gallery are open
   to anonymous visitors. Members' private data never leaks into public views.
3. **Free tier live; paid/earned tiers hidden.** All tiers exist in the data
   model with flags; UI exposes only Free until each tier ships.
4. **RLS is the enforcement layer.** The browser talks to Supabase directly for
   reads and simple writes; every table is protected by Row Level Security.
5. **FastAPI owns privileged logic.** Payments, tier transitions, raffle
   draws, moderation, integrations, and MCP/Nova tools live server-side.
6. **No secrets in the frontend build.** Public runtime config only
   (`/config.json` or `GET /api/v1/public-config`); service-role key never
   leaves FastAPI.

## 2. System Shape

```text
Browser (Vite static site; later Next.js if SSR needed for forum/SEO)
  │  public runtime config: SUPABASE_URL + anon key (safe, public)
  │
  ├── Supabase JS client (direct, RLS-protected)
  │      ├─ Auth (email/password, magic link, OAuth later)
  │      ├─ PostgREST (profiles, forum, events, orders read, garage…)
  │      ├─ Storage (avatars, bike photos, memories, forum media)
  │      └─ Realtime (forum presence, trip rooms, notifications)
  │
  └── FastAPI (Python, uvicorn)  ──/api/v1/*
         │  verifies Supabase JWT via JWKS
         ├─ Stripe checkout + webhooks → orders, memberships, raffles
         ├─ Tier logic (paid activation, earned promotions, invites)
         ├─ Google Calendar sync → events/trips
         ├─ Forum moderation & rate limiting
         ├─ Partner/lodging directory, garage swap workflow
         ├─ Compass endpoints + Nova agent (MCP server)
         └─ Supabase service-role access (server-only)

Supabase Postgres (single source of truth)
  ├─ auth.users        (Supabase Auth)
  ├─ public.*          (domain tables, RLS)
  └─ storage.objects   (bucket policies)

External: Google Calendar (fenrirswakeig@gmail.com) · Stripe · WhatsApp link
          · Email (Supabase auth mail / Resend) · insurance partner (later)
```

### Stack notes

| Concern | Choice | Why |
|---|---|---|
| Auth + DB | Supabase (Postgres + Auth + Storage + Realtime) | Free tier, JWT, RLS, Postgres |
| API | FastAPI on uvicorn, containerised | Required backend, MCP support |
| API host | Fly.io / Render / Railway free-ish tier (or a VPS later) | Vercel free doesn't run long-lived Python; frontend stays on Vercel |
| Payments | Stripe Checkout + webhooks | PCI offloaded; order history in our DB |
| Frontend | Current Vite site now; Next.js only if/when forum SSR is needed | Keep static speed; "no .env at build" honoured via runtime config |
| Docs | Markdown in `docs/` | Plans live with the repo |

## 3. Identity Model — Auth as ID

- `auth.users.id` (UUID) is the canonical identity.
- A trigger `handle_new_user()` creates `public.profiles` with the same `id`.
- Every owned row references `profile_id uuid references profiles(id)`.
- `profiles` adds:
  - `handle` (unique, url-safe), `display_name`, `avatar_url`, `bio`, `city`
  - `bike` (text, optional), `whatsapp` (private column — never publicly read)
  - `role` (`member` | `moderator` | `admin`)
  - `show_in_gallery` (opt-in to the rotating 7)
  - `rider_no` (human-friendly member number, e.g. `UW-0042`)
  - `joined_at`, `updated_at`
- **Tier is derived, not just a column.** `profiles.current_tier` is a cached
  slug for fast reads; `memberships` is the immutable history of grants
  (signup, Stripe subscription, earned promotion, invite).
- **JWT custom claims** (via Supabase Auth Hook) may carry `role` and a tier
  hint for fast checks, but RLS helper functions read from the DB so tier
  changes take effect immediately.

### RLS helper functions (security definer, stable)

- `public.current_profile_id()` → `auth.uid()`
- `public.current_tier()` → tier slug for `auth.uid()` (or null)
- `public.has_tier(slug text)` → boolean (rank comparison)
- `public.is_staff()` → role in (`moderator`, `admin`)
- `public.is_member()` → `auth.uid() is not null`

Every policy is built from these; anonymous requests can only ever touch
explicitly public rows.

## 4. Tiers — Data First, UI Later

| Rank | Slug | Name | How obtained | Launch UI |
|---|---|---|---|---|
| 0 | `free` | Free | Sign up | **Live** |
| 1 | `sled_dogs` | Sled Dogs | Paid subscription | Hidden / locked card |
| 2 | `army_dogs` | Army Dogs | Earned (nomination/contribution), never bought | Hidden / locked card |
| 3 | `track_dogs` | Track Dogs | By invitation (bikes/garage) | Hidden / locked card |

`tiers` table: `slug`, `name`, `rank`, `price_inr`, `billing_interval`,
`description`, `benefits jsonb`, `is_public bool`, `is_purchasable bool`,
`requires_invite bool`, `sort_order`.

`tier_permissions` (or code constants): maps capability keys to minimum rank:

- `whatsapp_invite`, `mailing_list`, `merch_discount_5`, `merch_discount_10`,
  `partner_offers` → `free`
- `trip_vote`, `raffle_entry`, `forum:members`, `trip_early_rsvp` → `sled_dogs`
- `propose_trip`, `suggest_lodging`, `host_trip`, `council` → `army_dogs`
- `garage_profile`, `bike_swap`, `showcase_bike` → `track_dogs`

**Launch rule:** `is_public=false` for ranks 1–3. Frontend renders those cards
from a static config as "locked — coming soon"; Supabase refuses any
privileged read/write through RLS regardless of what the UI shows.

### Tier benefit copy (for later UI)

- **Free** — WhatsApp community invite; mailing list with invites to every
  trip; 5% / 10% off future merch (stickers, patches, keychains, buttons,
  bandanas, electrolytes, jackets, jeans); partner offers with Rynox, Axor,
  Steelbird.
- **Sled Dogs** — first paid tier; voting rights on trips; monthly raffle
  entries; members-only spaces.
- **Army Dogs** — earned, not bought; suggest places; sponsor vacation
  locations; share lodge/resort contacts.
- **Track Dogs** — contribute bikes to the Unbound Wolf garage; showcase
  bikes; swapping system for pack members with insurance for bike and rider
  (term insurance).

## 5. Domain Schema (Postgres, `public` schema)

### 5.1 Identity & membership

```text
profiles
  id uuid PK = auth.users.id
  handle text unique not null
  display_name text not null
  avatar_url text
  bio text
  city text
  bike text
  whatsapp text                 -- private (no public policy)
  rider_no text unique          -- e.g. UW-0042
  role text default 'member'    -- member | moderator | admin
  current_tier text default 'free'
  show_in_gallery bool default false
  is_active bool default true
  joined_at timestamptz default now()
  updated_at timestamptz default now()

tiers
  slug text PK                  -- free | sled_dogs | army_dogs | track_dogs
  name text, rank int unique
  price_inr int, billing_interval text
  description text, benefits jsonb
  is_public bool default false
  is_purchasable bool default false
  requires_invite bool default false
  sort_order int

memberships                   -- append-only tier history
  id uuid PK
  profile_id uuid FK profiles
  tier_slug text FK tiers
  status text                   -- active | past_due | cancelled | expired | revoked
  source text                   -- signup | stripe | earned | invite | admin
  started_at timestamptz, ends_at timestamptz
  granted_by uuid null FK profiles
  stripe_subscription_id text null
  note text

email_subscribers
  id uuid PK, profile_id uuid null FK profiles
  email citext unique, is_active bool, consent_at timestamptz

public_member_gallery           -- VIEW (security definer/invoker + RLS)
  display_name, avatar_url, city, current_tier, handle, rider_no
  WHERE show_in_gallery = true AND is_active = true

contributions                   -- the points/recognition ledger
  id uuid PK, profile_id uuid FK profiles
  kind text                     -- trip_hosted | trip_led | story | photo |
                                -- forum_post | referral | moderation | garage
  ref_table text, ref_id uuid null
  points int default 0
  note text
  created_at timestamptz

badges / member_badges
  badges(id, slug, name, description, icon, rule jsonb)
  member_badges(profile_id, badge_slug, awarded_at, awarded_by)
```

### 5.2 Trips & calendar

```text
events                        -- synced from Google Calendar + local overrides
  id uuid PK
  google_event_id text unique null
  slug text unique
  title text, description text
  starts_at timestamptz, ends_at timestamptz, all_day bool
  location_name text, location_url text
  cover_image_url text
  trip_type text                -- day_ride | overnight | charity | meetup
  status text                   -- planned | confirmed | cancelled | completed
  capacity int null
  is_public bool default true
  created_at, updated_at

trip_interests
  event_id FK events, profile_id FK profiles
  status text                   -- interested | going | waitlist | declined

trip_proposals
  id uuid PK, title, description, region, est_cost_inr
  proposed_by FK profiles, status (open|shortlisted|approved|rejected)
  created_at

trip_votes
  proposal_id FK trip_proposals, profile_id FK profiles
  vote text                     -- yes | no | maybe
  created_at
  UNIQUE(proposal_id, profile_id)
  -- RLS: INSERT/UPDATE only when has_tier('sled_dogs')

trip_memories                 -- "Campfire": art & memories from rides
  id uuid PK, event_id FK events null, author_id FK profiles
  media_url text, media_type text, caption text
  is_approved bool default false, is_featured bool default false
  created_at
```

### 5.3 Forum — "The Den"

```text
forum_spaces
  id uuid PK, slug unique, title, description
  min_tier_slug text default 'free'   -- tilts access
  is_read_only bool, sort_order int

forum_threads
  id uuid PK, space_id FK forum_spaces, author_id FK profiles
  title, slug, body
  is_pinned bool, is_locked bool, is_deleted bool
  view_count int default 0
  created_at, updated_at, last_activity_at

forum_posts
  id uuid PK, thread_id FK forum_threads, author_id FK profiles
  parent_post_id uuid null FK forum_posts
  body, is_deleted bool
  created_at, updated_at

forum_reactions
  post_id FK forum_posts, profile_id FK profiles, kind text
  PRIMARY KEY (post_id, profile_id, kind)

forum_reports
  id uuid PK, post_id FK forum_posts null, thread_id FK forum_threads null
  reporter_id FK profiles, reason text, status text, created_at
```

RLS sketch:

- `forum_spaces`: SELECT for `is_member()` (or public if a future public space).
- `forum_threads/posts`: SELECT when `has_tier(space.min_tier_slug)`; INSERT
  by author with matching minimum tier; UPDATE only own rows (or staff).
- Reactions: INSERT/DELETE own; SELECT with thread visibility.
- Reports: INSERT any member; SELECT staff only.
- Content moderation via soft-delete flags; optionally a lightweight trigger
  or FastAPI moderation endpoint.

### 5.4 Commerce & orders

```text
products
  id uuid PK, slug unique, name, description
  kind text                     -- merch | sticker | patch | keychain | jacket |
                                -- electrolyte | raffle_ticket | membership
  price_inr int, currency text default 'INR'
  images jsonb, is_active bool, inventory_count int null
  tier_visibility jsonb null    -- e.g. early access for sled_dogs

coupon_rules
  id uuid PK, code text unique null
  kind text                     -- tier_auto | promo | partner
  tier_slug text null           -- auto discount for tier
  percent_off int null, amount_off_inr int null
  starts_at, ends_at, max_redemptions int null, per_profile_limit int
  is_active bool

orders
  id uuid PK, profile_id FK profiles
  status text                   -- pending | paid | fulfilled | cancelled | refunded
  subtotal_inr, discount_inr, shipping_inr, total_inr int
  currency text default 'INR'
  coupon_code text null
  stripe_checkout_session_id text unique null
  stripe_payment_intent_id text unique null
  shipping_address jsonb null
  placed_at timestamptz, updated_at

order_items
  id uuid PK, order_id FK orders, product_id FK products null
  name_snapshot text, unit_price_inr int, quantity int
  discount_inr int default 0, meta jsonb null

raffles
  id uuid PK, title, description, prize_text, image_url
  ticket_price_inr int null
  min_tier_slug text default 'sled_dogs'
  opens_at, closes_at, status      -- scheduled | open | drawn | cancelled
  winner_profile_id uuid null FK profiles
  drawn_at timestamptz

raffle_entries
  id uuid PK, raffle_id FK raffles, profile_id FK profiles
  order_id uuid null FK orders, ticket_count int default 1
  created_at
```

Order history is **owner-read only** (`profile_id = auth.uid()`); inserts and
status transitions happen only in FastAPI via Stripe webhooks using the service
role. This keeps price/total math server-authoritative.

### 5.5 Partners & garage (Track Dogs / Army Dogs)

```text
partners
  id uuid PK, name, logo_url, kind   -- gear | merch | lodging | resort | insurance
  offer_text, url, discount_code
  min_tier_slug text default 'free'
  is_active bool, sort_order int

partner_locations                  -- Army Dogs lodging/resort contacts
  id uuid PK, partner_id FK partners null
  name, region, address, geo point null, notes
  contact_name, contact_phone, contact_email
  min_tier_slug text default 'army_dogs'
  added_by FK profiles, is_verified bool, created_at

garage_bikes                       -- Track Dogs
  id uuid PK, owner_profile_id FK profiles
  make text default 'Honda', model text, year int null, nickname text
  story text, photos jsonb
  status text                     -- showcase | swap_available | in_service | retired
  registration_masked text null
  insurance_policy_ref_masked text null
  is_public_showcase bool default false
  created_at, updated_at

garage_swap_requests
  id uuid PK, bike_id FK garage_bikes
  requester_profile_id FK profiles
  owner_profile_id FK profiles
  status text                     -- requested | owner_approved | insured |
                                  -- handover_pending | active | returned |
                                  -- declined | cancelled
  start_at, end_at timestamptz
  handover_location text
  insurance_checked_by uuid null FK profiles
  terms_accepted_at timestamptz
  notes text
  created_at, updated_at
```

### 5.6 Operations

```text
notifications(id, profile_id, kind, payload jsonb, read_at, created_at)
audit_log(id, actor_profile_id, action, target_table, target_id, meta jsonb, created_at)
agent_sessions / agent_actions   -- Compass + Nova (phase 5)
```

## 6. Auth Flows

### 6.1 Free tier signup (least resistance)

1. Visitor opens "Join the Pack" modal, Free selected.
2. Form: name, email, password (or magic link), WhatsApp (optional), bike
   (optional), gallery opt-in (optional).
3. `supabase.auth.signUp` with `options.data` metadata.
4. Postgres trigger `handle_new_user()`:
   - inserts `profiles` (handle generated, `rider_no` from sequence,
     `current_tier='free'`)
   - inserts `memberships` (`tier_slug='free'`, `source='signup'`)
   - inserts `email_subscribers` if consent given
5. Auth callback route confirms session. Success screen shows:
   - WhatsApp community invite (link from runtime config / FastAPI)
   - mailing list confirmation + "invites to every trip"
   - Free-tier coupons: auto 5% / 10% rules apply at checkout later
   - partner offers: Rynox, Axor, Steelbird
6. Returning members use the same "Sign in" entry.

> Email confirmation: keep Supabase email confirmation on (low friction with a
> magic link) to avoid spam accounts; optionally allow unverified browsing of
> public pages only.

### 6.2 Paid tier (later, hidden)

Stripe Checkout (subscription) → webhook → FastAPI verifies signature →
upsert `memberships` (`source='stripe'`, status active) → update
`profiles.current_tier` → `audit_log`. Cancellation sets `past_due`/`expired`
and falls back to `free`.

### 6.3 Earned / invite tiers

Admin or council action via FastAPI (`POST /api/v1/admin/grants`) creates a
`memberships` row with `source='earned'|'invite'`; Army Dogs never have a
price. Track Dogs requires invite + bike record.

## 7. FastAPI Surface (proposed)

All routes under `/api/v1`, JWT verified with Supabase JWKS (cached), rate
limited, CORS restricted to `theunboundwolf.com` + preview domains.

| Area | Routes |
|---|---|
| Health/config | `GET /health`, `GET /public-config` (WhatsApp link, flags, Supabase URL/anon key if not static) |
| Profile | `GET /me`, `PATCH /me`, `POST /me/avatar`, `GET /me/passport` |
| Trips | `GET /events`, `POST /events/{id}/interest`, `GET /proposals`, `POST /proposals` (army+), `POST /proposals/{id}/vote` (sled+) |
| Forum | `GET /forum/spaces`, `POST /forum/threads`, `POST /forum/posts`, `POST /forum/reports` (writes may go direct through RLS; FastAPI used for moderation/rate limits) |
| Commerce | `POST /checkout` (cart → Stripe Checkout), `GET /orders`, `POST /webhooks/stripe` |
| Discounts | `GET /me/offers` (computed Free 5% / 10% + partner offers) |
| Raffles | `GET /raffles` (sled+), `POST /raffles/{id}/draw` (admin) |
| Garage | `GET /garage`, `POST /garage/bikes`, `POST /garage/swaps`, `PATCH /garage/swaps/{id}` |
| Partners | `GET /partners` (public offers), `GET /partners/locations` (army+) |
| Contributions | `GET /me/contributions`, `GET /leaderboard` |
| Compass/Nova | `POST /compass/sessions`, `GET /mcp` (MCP server), agent actions log |

Direct Supabase reads (RLS) handle most lists; FastAPI handles anything with
money, privileged transitions, external services, or approvals.

### MCP / Nova tools (phase 5)

FastMCP server mounted on FastAPI, JWT-scoped per caller:

- `get_upcoming_trips()` · `get_my_profile()` · `get_my_tier()`
- `get_my_orders()` · `get_my_offers()` · `get_my_contributions()`
- `vote_on_proposal(proposal_id, vote)` (sled+)
- `find_lodging(region)` (army+)
- `get_garage_status()` · `request_bike_swap(...)` (track+)
- `get_forum_digest(space)` · `draft_forum_post(...)` (confirm before write)

All tool calls are logged to `agent_actions`; writes require confirmation.

## 8. Security & Privacy Checklist

- RLS enabled on every table; default deny; `anon` sees only public views.
- `whatsapp`, order details, insurance refs, lodging contacts: never public.
- Service-role key only in FastAPI env (host secret store), never browser/build.
- Frontend gets only public config (Supabase URL + anon key) via runtime
  `config.json` or `GET /api/v1/public-config` — honours "no `.env` at build".
- Storage buckets: `avatars` (public read), `garage-bikes` (public only if
  showcase), `forum-media` (members), `memories` (approved public read).
- Stripe webhook signature verification + idempotency keys.
- Rate limiting + captcha/Turnstile on signup if spam appears.
- Account deletion & data export endpoints (DPDP Act friendly); consent
  timestamps on email/WhatsApp subscriptions.
- Audit log for tier grants, moderation, refunds, raffle draws.
- Moderation: reports queue, soft delete, staff role only.

## 9. GitHub Actions & Release Flow

Separate pipelines, protected branches/environments:

```text
.github/workflows/
  frontend-ci.yml    PR: npm ci, npm run build, upload dist artifact, tests
                     main: Vercel deploys via GitHub integration (prod)
  backend-ci.yml     PR: ruff + pytest + docker build (no push)
                     main: build & push image (GHCR) → deploy job on
                           protected environment `production` (approval)
  db-migrations.yml  PR: supabase db diff --linked (dry-run check)
                     main: supabase db push (protected environment)
  release.yml        tag v*: build artifacts + checksum → GitHub Release
```

- `main` protected: require PR, green checks, no direct pushes, linear history.
- Deploy jobs use GitHub Environments (`production`) with required reviewers;
  secrets scoped to the environment.
- Optional `DEMO`/`staging` Vercel previews per PR.

## 10. Third-Space Feature Ideation (tier-gated)

- **The Den** — forum spaces: Rides & Routes, Garage Talk, Gear & Reviews,
  Art & Stories, Off-Topic; free reads a "lobby" space, Sled Dogs+ get the
  full clubhouse.
- **Passport** — member card with rider number `UW-####`, QR check-in at
  rides/partners, tier badge, contributions and badges.
- **Campfire** — approved member photos/stories from trips (memories), with
  permission and credit.
- **Notice Board** — trip proposals/voting, raffles, partner drops.
- **Garage** — showcase bikes and the Track Dogs swap workflow with an
  insurance checklist (policy verified, handover checklist, terms acceptance).
- **Trip Rooms (Compass + Nova)** — per-event room with route notes, packing
  lists, convoy info, and the Nova agent for trip questions.
- **Pack Points** — contributions accrue points → badges → Army Dog
  nominations, keeping the earned tier genuinely earned.

## 11. Phased Delivery

| Phase | Deliverables |
|---|---|
| 0. Foundations | Supabase project, `supabase/migrations`, RLS helpers, Auth email templates, runtime config (`public/config.json`) — **done** |
| 1. Free tier + gallery | Pack section (7 profiles, 3-up rotating carousel, padded with placeholders), Join modal, signup/login, trigger + free membership, WhatsApp/mailing/coupon success screen - **done, pending Supabase project keys + SQL migration run** |
| 2. API skeleton | FastAPI `backend/` (uvicorn), JWT middleware, `/health`, `/public-config`, docker, backend CI |
| 3. Clubhouse | "The Den" forum (spaces, threads, posts, reactions, reports), Passport profile page, contributions ledger |
| 4. Paid tier (hidden→live) | Stripe subscription for Sled Dogs, webhook, tier grants, voting, raffles, order history |
| 5. Garage & partners | Track Dogs garage + swap requests, Army Dogs lodging directory, partner offers, admin tooling |
| 6. Compass + Nova | Trip rooms, MCP server tools, agent action logs, insurance partner docs |

## 12. Open Decisions

- Email provider (Supabase default vs Resend) and sender domain SPF/DKIM.
- Paid tier price and billing interval (INR, monthly/annual).
- Where FastAPI deploys (Fly.io vs Render vs a small VPS) and its subdomain
  (`api.theunboundwolf.com`).
- Whether the forum writes go direct via RLS or exclusively through FastAPI
  (direct is simpler; FastAPI gives rate limits/moderation hooks).
- Gallery of 7: fixed curated 7 vs rotating through opted-in public members.
  Current implementation shows up to 7 opted-in members and pads with
  placeholders until 7 real members exist.
- Insurance partner and the exact legal terms for bike swaps.
- Whether to migrate frontend to Next.js when the member portal grows.
