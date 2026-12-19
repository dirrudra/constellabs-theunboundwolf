-- ============================================================
-- The Unbound Wolf — Phase 1: identity, free tier, gallery
-- ============================================================
-- Run in the Supabase SQL editor, or with `supabase db push`.
-- Auth-as-identity: auth.users.id becomes profiles.id and is the
-- key every future table (orders, forum, garage, votes) hangs off.
-- ============================================================

create extension if not exists pgcrypto;

-- Human-friendly member number: UW-0001, UW-0002, ...
create sequence if not exists public.rider_no_seq start with 1;

-- ------------------------------------------------------------
-- Tiers
-- ------------------------------------------------------------
create table if not exists public.tiers (
  slug text primary key,
  name text not null,
  rank int not null unique,
  price_inr int,
  billing_interval text,
  description text not null default '',
  benefits jsonb not null default '[]'::jsonb,
  is_public boolean not null default false,
  is_purchasable boolean not null default false,
  requires_invite boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Profiles (one per auth user)
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null,
  display_name text not null,
  avatar_url text,
  bio text,
  city text,
  bike text,
  whatsapp text,
  rider_no text unique not null default ('UW-' || lpad(nextval('public.rider_no_seq')::text, 4, '0')),
  role text not null default 'member' check (role in ('member', 'moderator', 'admin')),
  current_tier text not null default 'free' references public.tiers(slug),
  show_in_gallery boolean not null default false,
  is_active boolean not null default true,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Membership history (append-only tier grants)
-- ------------------------------------------------------------
create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  tier_slug text not null references public.tiers(slug),
  status text not null default 'active'
    check (status in ('active', 'past_due', 'cancelled', 'expired', 'revoked')),
  source text not null default 'signup'
    check (source in ('signup', 'stripe', 'earned', 'invite', 'admin')),
  started_at timestamptz not null default now(),
  ends_at timestamptz,
  granted_by uuid references public.profiles(id),
  stripe_subscription_id text,
  note text
);

-- ------------------------------------------------------------
-- Mailing list
-- ------------------------------------------------------------
create table if not exists public.email_subscribers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  email text unique not null,
  is_active boolean not null default true,
  consent_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Contributions ledger (feeds Pack Points / earned tiers later)
-- ------------------------------------------------------------
create table if not exists public.contributions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  ref_table text,
  ref_id uuid,
  points int not null default 0,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists memberships_profile_idx on public.memberships (profile_id);
create index if not exists memberships_tier_idx on public.memberships (tier_slug);
create index if not exists contributions_profile_idx on public.contributions (profile_id);
create index if not exists profiles_gallery_idx on public.profiles (show_in_gallery) where is_active;

-- ------------------------------------------------------------
-- RLS helper functions
-- ------------------------------------------------------------
create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid()
$$;

create or replace function public.current_tier_slug()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select p.current_tier from public.profiles p where p.id = auth.uid()),
    'anon'
  )
$$;

create or replace function public.tier_rank(target_slug text)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select t.rank from public.tiers t where t.slug = target_slug),
    -1
  )
$$;

create or replace function public.has_tier(min_slug text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.tier_rank(public.current_tier_slug()) >= public.tier_rank(min_slug)
$$;

create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role in ('moderator', 'admin')
  )
$$;

-- ------------------------------------------------------------
-- New-user trigger: profile + free membership + mailing list
-- ------------------------------------------------------------
create or replace function public.make_handle(seed text)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := lower(regexp_replace(coalesce(seed, 'rider'), '[^a-zA-Z0-9]+', '', 'g'));
  if base = '' then
    base := 'rider';
  end if;
  base := left(base, 20);
  candidate := base;
  while exists (select 1 from public.profiles p where p.handle = candidate) loop
    n := n + 1;
    candidate := base || n::text;
  end loop;
  return candidate;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_display text;
  v_handle text;
  v_whatsapp text;
  v_bike text;
  v_city text;
  v_gallery boolean := false;
  v_mailing boolean := true;
begin
  v_display := nullif(trim(coalesce(
    new.raw_user_meta_data->>'display_name',
    new.raw_user_meta_data->>'full_name',
    split_part(coalesce(new.email, 'rider'), '@', 1)
  )), '');
  if v_display is null then
    v_display := 'Rider';
  end if;

  v_handle := public.make_handle(coalesce(
    new.raw_user_meta_data->>'handle',
    split_part(coalesce(new.email, 'rider'), '@', 1)
  ));

  v_whatsapp := nullif(trim(coalesce(new.raw_user_meta_data->>'whatsapp', '')), '');
  v_bike := nullif(trim(coalesce(new.raw_user_meta_data->>'bike', '')), '');
  v_city := nullif(trim(coalesce(new.raw_user_meta_data->>'city', '')), '');

  v_gallery := lower(coalesce(new.raw_user_meta_data->>'show_in_gallery', 'false'))
    in ('true', 't', '1', 'yes', 'on');
  v_mailing := lower(coalesce(new.raw_user_meta_data->>'mailing_list', 'true'))
    not in ('false', 'f', '0', 'no', 'off');

  insert into public.profiles (id, handle, display_name, whatsapp, bike, city, show_in_gallery)
  values (new.id, v_handle, v_display, v_whatsapp, v_bike, v_city, v_gallery);

  insert into public.memberships (profile_id, tier_slug, status, source)
  values (new.id, 'free', 'active', 'signup');

  if v_mailing and new.email is not null then
    insert into public.email_subscribers (profile_id, email)
    values (new.id, lower(new.email))
    on conflict (email) do update
      set profile_id = excluded.profile_id,
          is_active = true,
          consent_at = now();
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Keep updated_at fresh
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- Public gallery view (limited, safe columns only)
-- ------------------------------------------------------------
create or replace view public.public_member_gallery as
select
  p.id,
  p.handle,
  p.display_name,
  p.avatar_url,
  p.city,
  p.current_tier,
  p.rider_no
from public.profiles p
where p.show_in_gallery = true
  and p.is_active = true;

comment on view public.public_member_gallery is
  'Public, limited-column gallery of members who opted in.';

-- ------------------------------------------------------------
-- Row Level Security
-- ------------------------------------------------------------
alter table public.tiers enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.email_subscribers enable row level security;
alter table public.contributions enable row level security;

drop policy if exists tiers_read on public.tiers;
create policy tiers_read on public.tiers
for select to anon, authenticated
using (is_public or public.is_staff());

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_staff());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists memberships_read on public.memberships;
create policy memberships_read on public.memberships
for select to authenticated
using (profile_id = auth.uid() or public.is_staff());

drop policy if exists subscribers_read on public.email_subscribers;
create policy subscribers_read on public.email_subscribers
for select to authenticated
using (profile_id = auth.uid() or public.is_staff());

drop policy if exists contributions_read on public.contributions;
create policy contributions_read on public.contributions
for select to authenticated
using (profile_id = auth.uid() or public.is_staff());

-- ------------------------------------------------------------
-- Least-privilege grants for browser roles.
-- Tier/role/rider_no/current_tier are NOT updateable by members.
-- ------------------------------------------------------------
revoke all on public.tiers from anon, authenticated;
grant select on public.tiers to anon, authenticated;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (handle, display_name, avatar_url, bio, city, bike, whatsapp, show_in_gallery)
  on public.profiles to authenticated;

revoke all on public.memberships from anon, authenticated;
grant select on public.memberships to authenticated;

revoke all on public.email_subscribers from anon, authenticated;
grant select on public.email_subscribers to authenticated;

revoke all on public.contributions from anon, authenticated;
grant select on public.contributions to authenticated;

grant select on public.public_member_gallery to anon, authenticated;

-- ------------------------------------------------------------
-- Seed tiers (Free live; the rest hidden until they ship)
-- ------------------------------------------------------------
insert into public.tiers (
  slug, name, rank, price_inr, billing_interval, description, benefits,
  is_public, is_purchasable, requires_invite, sort_order
)
values
  (
    'free', 'Free', 0, 0, null,
    'The open door. Join the pack, ride with us, and get the club mail.',
    '["WhatsApp community invite","Mailing list with invites to every trip","5% and 10% off future merch","Partner offers: Rynox, Axor, Steelbird"]'::jsonb,
    true, false, false, 0
  ),
  (
    'sled_dogs', 'Sled Dogs', 1, null, 'monthly',
    'The first paid tier. Help decide where the pack goes next.',
    '["Everything in Free","Voting rights on trips","Monthly raffle entries","Members-only spaces"]'::jsonb,
    false, true, false, 1
  ),
  (
    'army_dogs', 'Army Dogs', 2, 0, null,
    'Earned, never bought. The wolves who open doors for the pack.',
    '["Everything in Sled Dogs","Suggest trip destinations","Sponsor vacation locations","Share lodge and resort contacts"]'::jsonb,
    false, false, true, 2
  ),
  (
    'track_dogs', 'Track Dogs', 3, 0, null,
    'By invitation. The riders who put their machines into the club garage.',
    '["Everything in Army Dogs","Showcase your bike","Bike-swap access for pack members","Insurance-backed swap workflow"]'::jsonb,
    false, false, true, 3
  )
on conflict (slug) do update set
  name = excluded.name,
  rank = excluded.rank,
  price_inr = excluded.price_inr,
  billing_interval = excluded.billing_interval,
  description = excluded.description,
  benefits = excluded.benefits,
  is_public = excluded.is_public,
  is_purchasable = excluded.is_purchasable,
  requires_invite = excluded.requires_invite,
  sort_order = excluded.sort_order;
