import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getActiveLicenseTiers } from "@/lib/licenses";
import { summarizeTerms } from "@/lib/license-terms";
import { licensePagePath } from "@/lib/license-links";
import { licensePickerEnabled } from "@/lib/feature-flags";
import { formatCents } from "@/utils/stripe-helpers";

export const metadata: Metadata = {
  title: "Beat licenses | Quodis Beats",
  description: "Compare Quodis Beats license tiers: files, limits, publishing split and term.",
};

const linkClass =
  "underline underline-offset-4 text-blue-700 hover:text-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded-sm";

export default async function LicensesPage() {
  if (!licensePickerEnabled()) notFound();

  const tiers = await getActiveLicenseTiers();
  const rows = tiers.map((tier) => ({ tier, lines: summarizeTerms(tier) }));
  const labels = rows[0]?.lines.map((line) => line.label) ?? [];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 text-gray-900">
      <h1 className="text-2xl font-bold">Beat licenses</h1>
      <p className="mt-2 text-gray-600">
        Every beat can be licensed on these terms. Pick a license when you buy a beat.
      </p>

      {rows.length === 0 ? (
        <p className="mt-6 text-gray-600">Licenses aren&apos;t available right now.</p>
      ) : (
        <>
          <div className="mt-8 hidden md:block overflow-x-auto">
            <table className="w-full border-collapse bg-white text-sm shadow-sm">
              <caption className="sr-only">License tiers compared</caption>
              <thead>
                <tr>
                  <th scope="col" className="border-b border-gray-200 p-3 text-left font-semibold">
                    <span className="sr-only">Term</span>
                  </th>
                  {rows.map(({ tier }) => (
                    <th key={tier.id} scope="col" className="border-b border-gray-200 p-3 text-left align-top">
                      <Link href={licensePagePath(tier.slug)} className={`${linkClass} text-base font-semibold`}>
                        {tier.name}
                      </Link>
                      <div className="mt-1 font-normal text-gray-700">
                        {formatCents(tier.price_cents, tier.currency)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {labels.map((label, i) => (
                  <tr key={label} className="odd:bg-gray-50">
                    <th scope="row" className="p-3 text-left font-medium text-gray-700">{label}</th>
                    {rows.map(({ tier, lines }) => (
                      <td key={tier.id} className="p-3">{lines[i]?.value ?? "—"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="mt-6 flex flex-col gap-4 md:hidden">
            {rows.map(({ tier, lines }) => (
              <li key={tier.id} className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
                <h2 className="text-lg font-semibold">
                  <Link href={licensePagePath(tier.slug)} className={linkClass}>{tier.name}</Link>
                </h2>
                <p className="text-gray-700">{formatCents(tier.price_cents, tier.currency)}</p>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  {lines.map((line) => (
                    <div key={line.label} className="contents">
                      <dt className="text-gray-600">{line.label}</dt>
                      <dd>{line.value}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
