-- ============================================================
-- The Unbound Wolf — Legacy Members class
-- ============================================================
-- Legacy Members are friends who were part of the idea from the
-- start, contributors to the culture, and the people who need to
-- be there for a trip to happen. This is an honorary member class,
-- not a paid tier, staff role, equity stake, or governance role.
--
-- Curated legacy profiles live in public.legacy_members so they can
-- appear in the public Pack gallery before they have auth accounts.
-- They are exposed only through public_member_gallery, never selected
-- directly by browser roles.
-- ============================================================

-- Auth-backed profiles can also carry the legacy class (for example
-- after a curated legacy member signs in and is linked to an account).
alter table public.profiles
  add column if not exists member_class text not null default 'member';

alter table public.profiles
  drop constraint if exists profiles_member_class_check;

alter table public.profiles
  add constraint profiles_member_class_check
  check (member_class in ('member', 'legacy'));

-- Curated, auth-less profiles for the Legacy Members class.
create table if not exists public.legacy_members (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique,
  display_name text not null,
  avatar_url text,
  city text,
  bio text,
  sort_order int not null default 0,
  is_public boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.legacy_members is
  'Curated Legacy Member profiles. Public-safe fields are exposed through public_member_gallery.';

drop trigger if exists legacy_members_touch_updated_at on public.legacy_members;
create trigger legacy_members_touch_updated_at
before update on public.legacy_members
for each row execute function public.touch_updated_at();

alter table public.legacy_members enable row level security;
revoke all on public.legacy_members from anon, authenticated;

-- Public gallery: opted-in profiles plus curated Legacy Members.
-- Columns are appended so existing consumers keep working.
create or replace view public.public_member_gallery as
select
  p.id,
  p.handle,
  p.display_name,
  p.avatar_url,
  p.city,
  p.current_tier,
  p.rider_no,
  p.member_class,
  case when p.member_class = 'legacy' then 0 else 1000 end as display_order
from public.profiles p
where p.show_in_gallery = true
  and p.is_active = true
union all
select
  lm.id,
  lm.handle,
  lm.display_name,
  lm.avatar_url,
  lm.city,
  null::text as current_tier,
  null::text as rider_no,
  'legacy'::text as member_class,
  lm.sort_order as display_order
from public.legacy_members lm
where lm.is_public = true
  and lm.is_active = true;

comment on view public.public_member_gallery is
  'Public, limited-column gallery of opted-in members and curated Legacy Members.';

grant select on public.public_member_gallery to anon, authenticated;

-- Founding Legacy Members. Re-running preserves uploaded avatars.
insert into public.legacy_members (handle, display_name, sort_order)
values
  ('sam', 'Samuvel (Sam)', 10),
  ('akash', 'Akash', 20),
  ('sashi', 'Sashi', 30)
on conflict (handle) do update set
  display_name = excluded.display_name,
  sort_order = excluded.sort_order;

-- Keep the Phase 1 test profile out of the public gallery.
update public.profiles
set show_in_gallery = false
where handle = 'phase1check';
