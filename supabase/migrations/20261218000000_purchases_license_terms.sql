-- Link purchases to license tiers and keep a frozen copy of the terms
-- (truvor/quodis-beats#51). The webhook starts writing these columns with the
-- checkout switch (#63); until then new purchases leave them null and keep
-- today's downloads (mp3 + wav).

alter table public.purchases
  add column if not exists license_tier_id uuid references public.license_tiers (id),
  add column if not exists license_terms jsonb,
  add column if not exists buyer_legal_name text,
  add column if not exists terms_accepted_at timestamptz;

create index if not exists purchases_license_tier_id_idx
  on public.purchases (license_tier_id);

-- Backfill purchases made before tiers. Legacy lease and buy buyers already got
-- mp3 + wav, so they map to Premium (Basic is mp3 only). Their contracts were the
-- old hardcoded PDF, so the snapshot is a legacy marker, not the new terms.
-- Safe to re-run: only rows without a tier are touched.
update public.purchases p
set
  license_tier_id = t.id,
  license_terms = coalesce(
    p.license_terms,
    jsonb_build_object(
      'legacy', true,
      'tier_slug', t.slug,
      'name', t.name,
      'contract_template_version', 'v0-hardcoded',
      'deliverables', jsonb_build_array('mp3', 'wav')
    )
  )
from public.license_tiers t
where p.license_tier_id is null
  and t.slug = case p.tier when 'exclusive' then 'exclusive' else 'premium' end;
