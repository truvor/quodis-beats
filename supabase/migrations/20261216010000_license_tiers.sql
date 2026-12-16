-- License tiers: one row per license the store sells (truvor/quodis-beats#50).
-- Each purchase will copy its tier's terms into a snapshot (issue 03), so editing
-- a tier here never changes a contract that was already sold.
-- Limits: null = unlimited, 0 = not allowed.

create table if not exists public.license_tiers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  summary text,
  sort_order smallint not null default 0,
  active boolean not null default true,

  price_cents integer not null check (price_cents >= 0),
  currency text not null default 'usd' check (currency ~ '^[a-z]{3}$'),
  is_exclusive boolean not null default false,

  deliverables text[] not null
    check (cardinality(deliverables) > 0 and deliverables <@ array['mp3', 'wav', 'stems']),
  audio_tags smallint not null default 0 check (audio_tags >= 0),

  distribution_copies_limit integer check (distribution_copies_limit >= 0),
  paid_audio_streams_limit integer check (paid_audio_streams_limit >= 0),
  free_downloads_limit integer check (free_downloads_limit >= 0),
  music_videos_limit integer check (music_videos_limit >= 0),
  monetized_video_streams_limit integer check (monetized_video_streams_limit >= 0),
  radio_stations_limit integer check (radio_stations_limit >= 0),
  for_profit_performances_limit integer check (for_profit_performances_limit >= 0),
  sync_allowed boolean not null default false,

  producer_publishing_pct smallint not null default 50
    check (producer_publishing_pct between 0 and 100),
  credit_required boolean not null default true,
  credit_format text not null default 'Prod. by {producer_alias}',
  term_months smallint check (term_months > 0), -- null = no expiry
  buyer_content_id_allowed boolean not null default false,

  contract_template text not null check (contract_template in ('non_exclusive', 'exclusive')),
  contract_template_version text not null default 'v1' check (contract_template_version ~ '^v[0-9]+$'),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint license_tiers_content_id_exclusive_only
    check (not buyer_content_id_allowed or is_exclusive),
  constraint license_tiers_template_matches_exclusive
    check (is_exclusive = (contract_template = 'exclusive'))
);

alter table public.license_tiers enable row level security;

-- Anyone browsing the store can read active tiers: the license picker shows
-- the terms before sign-in. There are no write policies, so anon and
-- authenticated can't change tiers; edit them in a migration or the dashboard.
drop policy if exists "Anyone reads active license tiers" on public.license_tiers;
create policy "Anyone reads active license tiers"
  on public.license_tiers for select
  to anon, authenticated
  using (active);

-- Read-only for the API roles. The Stripe webhook reads tiers with the service
-- role, which bypasses RLS but still needs the grant (same as beats in
-- 20261211000000_grant_beats_select_service_role.sql).
revoke all on public.license_tiers from anon, authenticated;
grant select on public.license_tiers to anon, authenticated, service_role;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists license_tiers_set_updated_at on public.license_tiers;
create trigger license_tiers_set_updated_at
  before update on public.license_tiers
  for each row execute function public.set_updated_at();

-- Prices confirmed by the owner on Dec 16, 2026. Unlimited and Exclusive start
-- inactive until stems delivery and the exclusive flow ship, so the store never
-- sells files it can't deliver. Re-running leaves existing rows alone.
insert into public.license_tiers (
  slug, name, sort_order, active, price_cents, deliverables,
  distribution_copies_limit, paid_audio_streams_limit, free_downloads_limit,
  music_videos_limit, monetized_video_streams_limit, radio_stations_limit,
  for_profit_performances_limit, sync_allowed, producer_publishing_pct,
  term_months, buyer_content_id_allowed, is_exclusive, contract_template
) values
  ('basic', 'Basic (MP3 Lease)', 10, true, 2999, array['mp3'],
    2500, 50000, null, 1, 50000, 0, 0, false, 50, 24, false, false, 'non_exclusive'),
  ('premium', 'Premium (WAV Lease)', 20, true, 4999, array['mp3', 'wav'],
    10000, 500000, null, 1, 500000, 2, null, false, 50, 60, false, false, 'non_exclusive'),
  ('unlimited', 'Unlimited (Trackout)', 30, false, 14999, array['mp3', 'wav', 'stems'],
    null, null, null, null, null, null, null, false, 50, null, false, false, 'non_exclusive'),
  ('exclusive', 'Exclusive Rights', 40, false, 29999, array['mp3', 'wav', 'stems'],
    null, null, null, null, null, null, null, true, 50, null, true, true, 'exclusive')
on conflict (slug) do nothing;
