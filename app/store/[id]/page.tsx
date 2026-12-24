import { notFound } from "next/navigation";
import { getBeats } from "@/app/actions/beats";
import PlayableCover from "./playable-cover";
import LicensePicker from "@/app/components/license-picker/license-picker";
import { getStartingPrices } from "@/lib/license-options";
import { formatCents } from "@/utils/stripe-helpers";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ license?: string | string[] }>;
};

export default async function PurchasePage({ params, searchParams }: Readonly<Props>) {
  const id = (await params).id;
  const openPicker = (await searchParams).license === "open";
  const beat = (await getBeats()).find((beat) => beat.id === id);

  if (!beat) notFound();

  // The cheapest tier's price; left out when prices can't be loaded.
  const start = (await getStartingPrices([beat.id]).catch(() => new Map())).get(beat.id);
  const fromPrice = start ? `From ${formatCents(start.priceCents, start.currency)}` : null;

  return (
    <div className="flex flex-col items-center justify-center max-w-2xl mx-auto px-4 md:px-0 py-8">
      <div className="w-full bg-white rounded-lg shadow-sm border border-gray-200 p-6 flex flex-col md:flex-row gap-8">
        {beat.picture_url && (
          <PlayableCover beat={beat} />
        )}

        <div className="flex flex-col w-full">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{beat.name}</h1>
            <p className="text-gray-600 mt-2">{beat.description}</p>
            {fromPrice && <p className="text-xl font-bold text-gray-900 mt-4">{fromPrice}</p>}
            <p className="text-xl font-bold text-gray-900 mt-4">{beat.bpm || 0} bpm</p>
          </div>

          <div className="mt-6 border-t border-gray-100 pt-6">
            <LicensePicker beat={beat} defaultOpen={openPicker} />
          </div>
        </div>
      </div>
    </div>
  );
}
