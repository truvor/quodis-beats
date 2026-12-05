-- Private download files per beat. Paths are pathnames in the private
-- Vercel Blob store (e.g. "masters/12/beat.wav"). When master_mp3_path is
-- empty, downloads fall back to the public preview mp3 (beats.mp3_url).
alter table public.beats
  add column if not exists master_mp3_path text,
  add column if not exists master_wav_path text;

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  beat_id bigint not null references public.beats (id),
  tier text not null default 'lease' check (tier in ('lease', 'buy', 'exclusive')),
  stripe_session_id text not null unique,
  buyer_email text,
  license_url text,
  email_sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists purchases_user_id_idx on public.purchases (user_id);

alter table public.purchases enable row level security;

-- Buyers can read their own purchases. Rows are only written by the
-- Stripe webhook using the service role key, which bypasses RLS.
create policy "Users read own purchases"
  on public.purchases for select
  to authenticated
  using ((select auth.uid()) = user_id);
