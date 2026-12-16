import "server-only";
import { createClient } from "@/utils/supabase/server";
import type { LicenseTermsSnapshot, LicenseTier, Licensor } from "@/app/types/license";

/** Active tiers in display order. RLS only returns active rows to anon and authenticated. */
export async function getActiveLicenseTiers(): Promise<LicenseTier[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("license_tiers")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true });

  if (error) throw new Error(`Could not load license tiers: ${error.message}`);
  return (data ?? []) as LicenseTier[];
}

/** One active tier by slug, or null if there is no such active tier. */
export async function getLicenseTierBySlug(slug: string): Promise<LicenseTier | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("license_tiers")
    .select("*")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();

  if (error) throw new Error(`Could not load license tier "${slug}": ${error.message}`);
  return (data as LicenseTier | null) ?? null;
}

/** Freeze a tier's terms for one purchase. Pure: no I/O. */
export function toLicenseTermsSnapshot(
  tier: LicenseTier,
  licensor: Licensor,
  pricePaidCents: number,
): LicenseTermsSnapshot {
  return {
    tier_id: tier.id,
    tier_slug: tier.slug,
    name: tier.name,
    summary: tier.summary,
    sort_order: tier.sort_order,
    active: tier.active,

    price_cents: tier.price_cents,
    price_paid_cents: pricePaidCents,
    currency: tier.currency,
    is_exclusive: tier.is_exclusive,

    deliverables: [...tier.deliverables],
    audio_tags: tier.audio_tags,

    distribution_copies_limit: tier.distribution_copies_limit,
    paid_audio_streams_limit: tier.paid_audio_streams_limit,
    free_downloads_limit: tier.free_downloads_limit,
    music_videos_limit: tier.music_videos_limit,
    monetized_video_streams_limit: tier.monetized_video_streams_limit,
    radio_stations_limit: tier.radio_stations_limit,
    for_profit_performances_limit: tier.for_profit_performances_limit,
    sync_allowed: tier.sync_allowed,

    producer_publishing_pct: tier.producer_publishing_pct,
    credit_required: tier.credit_required,
    credit_format: tier.credit_format,
    term_months: tier.term_months,
    buyer_content_id_allowed: tier.buyer_content_id_allowed,

    contract_template: tier.contract_template,
    contract_template_version: tier.contract_template_version,

    licensor: { ...licensor },
  };
}
