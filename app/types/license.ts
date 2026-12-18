export const LICENSE_DELIVERABLES = ["mp3", "wav", "stems"] as const;
export type LicenseDeliverable = (typeof LICENSE_DELIVERABLES)[number];

export type ContractTemplate = "non_exclusive" | "exclusive";

/** One row of public.license_tiers. Limits: null = unlimited, 0 = not allowed. */
export type LicenseTier = {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  sort_order: number;
  active: boolean;

  price_cents: number;
  currency: string;
  is_exclusive: boolean;

  deliverables: LicenseDeliverable[];
  audio_tags: number;

  distribution_copies_limit: number | null;
  paid_audio_streams_limit: number | null;
  free_downloads_limit: number | null;
  music_videos_limit: number | null;
  monetized_video_streams_limit: number | null;
  radio_stations_limit: number | null;
  for_profit_performances_limit: number | null;
  sync_allowed: boolean;

  producer_publishing_pct: number;
  credit_required: boolean;
  credit_format: string;
  /** null = no expiry */
  term_months: number | null;
  buyer_content_id_allowed: boolean;

  contract_template: ContractTemplate;
  contract_template_version: string;

  created_at: string;
  updated_at: string;
};

/**
 * Store-level licensor settings, copied into every snapshot. Quodis Beats is the
 * licensor, the producer credit and the holder of the producer's publishing share.
 */
export type Licensor = {
  name: string;
  legal_name?: string;
  email?: string;
  governing_law: string;
  venue: string;
};

/**
 * The license terms frozen at purchase time. Stored per purchase and sent to
 * contract-handler as `license`, so later tier edits never change a sold contract.
 */
export type LicenseTermsSnapshot = Omit<LicenseTier, "id" | "slug" | "created_at" | "updated_at"> & {
  tier_id: string;
  tier_slug: string;
  price_paid_cents: number;
  licensor: Licensor;
};

/** What the store saved for a purchase made before license tiers existed. */
export type LegacyLicenseTerms = {
  legacy: true;
  tier_slug: string;
  name: string;
  contract_template_version: "v0-hardcoded";
  deliverables: LicenseDeliverable[];
};

/** `purchases.license_terms`: a full snapshot, a legacy marker, or null (not recorded yet). */
export type StoredLicenseTerms = LicenseTermsSnapshot | LegacyLicenseTerms | null;

/** A tier offered for one beat, with the price the buyer would pay. */
export type LicenseOption = {
  tier: LicenseTier;
  priceCents: number;
  currency: string;
};

/** One row of the terms list in the license picker and on /licenses. */
export type LicenseTermLine = { label: string; value: string };
