import type { LicenseDeliverable, LicenseTermLine, LicenseTermsSnapshot, LicenseTier, StoredLicenseTerms } from "@/app/types/license";

type Terms = LicenseTier | LicenseTermsSnapshot;

/** False for purchases made before license tiers, which have no terms to list. */
export function isFullSnapshot(terms: StoredLicenseTerms): terms is LicenseTermsSnapshot {
  return terms !== null && !("legacy" in terms);
}

const FILE_LABELS: Record<LicenseDeliverable, string> = {
  mp3: "MP3",
  wav: "WAV",
  stems: "Trackouts",
};

const numberFormat = new Intl.NumberFormat("en-US");

/** null = unlimited, 0 = not included. */
export function formatLimit(value: number | null): string {
  if (value === null) return "Unlimited";
  if (value === 0) return "Not included";
  return numberFormat.format(value);
}

/** The ordered terms shown in the license picker and on /licenses. Pure, safe in client code. */
export function summarizeTerms(terms: Terms): LicenseTermLine[] {
  const buyerPct = 100 - terms.producer_publishing_pct;
  const lines: LicenseTermLine[] = [
    { label: "Files", value: terms.deliverables.map((d) => FILE_LABELS[d]).join(", ") },
    { label: "Distribution copies", value: formatLimit(terms.distribution_copies_limit) },
    { label: "Paid audio streams", value: formatLimit(terms.paid_audio_streams_limit) },
    { label: "Free downloads", value: formatLimit(terms.free_downloads_limit) },
    { label: "Music videos", value: formatLimit(terms.music_videos_limit) },
    { label: "Monetized video streams", value: formatLimit(terms.monetized_video_streams_limit) },
    {
      label: "Live performances",
      value:
        terms.for_profit_performances_limit === 0
          ? "Non-profit only"
          : formatLimit(terms.for_profit_performances_limit),
    },
    { label: "Radio stations", value: formatLimit(terms.radio_stations_limit) },
    { label: "Sync (film, TV, ads, games)", value: terms.sync_allowed ? "Included" : "Not included" },
    {
      label: "Publishing split",
      value: `${buyerPct}% you / ${terms.producer_publishing_pct}% producer`,
    },
    { label: "Producer credit", value: terms.credit_required ? "Required" : "Not required" },
    {
      label: "Term",
      value: terms.term_months === null ? "Perpetual" : `${terms.term_months} months`,
    },
    {
      label: "Rights",
      value: terms.is_exclusive ? "Exclusive (beat removed from sale)" : "Non-exclusive",
    },
    { label: "Audio tag", value: terms.audio_tags > 0 ? "Tagged" : "Untagged" },
  ];
  if (terms.is_exclusive) {
    lines.push({
      label: "Content ID",
      value: terms.buyer_content_id_allowed ? "Allowed" : "Not allowed",
    });
  }
  return lines;
}
