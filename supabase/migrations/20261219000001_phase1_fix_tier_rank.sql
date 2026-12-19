-- ============================================================
-- The Unbound Wolf — Phase 1 follow-up
-- ============================================================
-- Run this if you already ran 20261219000000_phase1_identity.sql
-- before this fix (or simply run every file in this folder in
-- filename order on a fresh project). Safe to run more than once.
-- ============================================================

-- Bug fix: the old parameter name `slug` collided with tiers.slug, so
-- tier_rank() matched every tier and raised "more than one row returned
-- by a subquery used as an expression". Renaming the parameter fixes it.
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

-- Internal helper used only by the signup trigger. It does not need to be
-- callable from the browser, so remove it from the public RPC surface.
revoke execute on function public.make_handle(text) from public, anon, authenticated;

-- Optional cleanup: temporary test member used to verify the signup trigger.
delete from public.email_subscribers where lower(email) = 'phase1-check@theunboundwolf.com';
delete from auth.users where lower(email) = 'phase1-check@theunboundwolf.com';
