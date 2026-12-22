import { Beat } from "@/app/types/beat";
import BeatCard, { type LicenseOffer } from "./beat-card";
import { getBeats } from "@/app/actions/beats";
import { getStartingPrices } from "@/lib/license-options";
import { licensePickerEnabled } from "@/lib/feature-flags";
import { formatCents } from "@/utils/stripe-helpers";

/** Price label per beat for the license picker; null when prices can't be loaded. */
async function loadPriceLabels(beats: Beat[]): Promise<Map<string, string> | null> {
  try {
    const prices = await getStartingPrices(beats.map((beat) => beat.id));
    return new Map([...prices].map(([id, { priceCents, currency }]) => [id, `From ${formatCents(priceCents, currency)}`]));
  } catch {
    // Already reported by getStartingPrices; the gallery still works without prices.
    return null;
  }
}

async function BeatGallery() {
  const beats = await getBeats();
  const showPicker = licensePickerEnabled();
  const labels = showPicker ? await loadPriceLabels(beats) : null;

  function licenseOffer(beat: Beat): LicenseOffer | undefined {
    if (!showPicker) return undefined;
    if (!labels) return { available: true, label: "Choose license" };
    const label = labels.get(beat.id);
    return label ? { available: true, label } : { available: false };
  }

  return (
    <div className="flex flex-col items-center mb-4">
      {beats.map((beat: Beat) => (
        <BeatCard key={beat.id} beat={beat} licenseOffer={licenseOffer(beat)} />
      ))}
    </div>
  );
}

export default BeatGallery;
