import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLicenseTierBySlug } from "@/lib/licenses";
import { getBeatTitle } from "@/lib/beat-titles";
import { summarizeTerms } from "@/lib/license-terms";
import { sampleContractPath } from "@/lib/license-links";
import { licensePickerEnabled } from "@/lib/feature-flags";
import { formatCents } from "@/utils/stripe-helpers";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ beat?: string | string[] }>;
};

const SLUG = /^[a-z0-9-]{1,40}$/;

async function loadTier(slug: string) {
  if (!licensePickerEnabled() || !SLUG.test(slug)) return null;
  return getLicenseTierBySlug(slug);
}

export async function generateMetadata({ params }: Readonly<Props>): Promise<Metadata> {
  const tier = await loadTier((await params).slug);
  return { title: tier ? `${tier.name} license | Quodis Beats` : "License not found | Quodis Beats" };
}

const linkClass =
  "underline underline-offset-4 text-blue-700 hover:text-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded-sm";

export default async function LicenseTermsPage({ params, searchParams }: Readonly<Props>) {
  const tier = await loadTier((await params).slug);
  if (!tier) notFound();

  // Only a beat id is read from the URL; never a buyer's name or other personal data.
  const beatParam = (await searchParams).beat;
  const beatId = typeof beatParam === "string" ? beatParam : undefined;
  const beatTitle = (await getBeatTitle(beatId)) ?? null;
  const sampleBeatId = beatTitle ? beatId : undefined;
  const samplePath = sampleContractPath(tier, sampleBeatId);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 text-gray-900">
      <p className="text-sm">
        <Link href="/licenses" className={linkClass}>All licenses</Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">{tier.name} license</h1>
      <p className="mt-1 text-lg text-gray-700">{formatCents(tier.price_cents, tier.currency)}</p>
      {beatTitle && <p className="mt-1 text-gray-600">For &quot;{beatTitle}&quot;</p>}
      {tier.summary && <p className="mt-3 text-gray-700">{tier.summary}</p>}

      <section aria-labelledby="summary-heading" className="mt-8">
        <h2 id="summary-heading" className="text-lg font-semibold">What you get</h2>
        <dl className="mt-3 grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-6 gap-y-1 rounded-lg border border-gray-200 bg-white p-4 text-sm">
          {summarizeTerms(tier).map((line) => (
            <div key={line.label} className="contents">
              <dt className="text-gray-600">{line.label}</dt>
              <dd className="mb-2 sm:mb-0">{line.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="agreement-heading" className="mt-8">
        <h2 id="agreement-heading" className="text-lg font-semibold">Full license agreement</h2>
        <p className="mt-2 text-sm text-gray-600">
          This is the agreement you accept at checkout, shown as a sample. Your contract uses your
          legal name, the beat, the date and your order number in place of the sample details.
          Terms version {tier.contract_template_version}.
        </p>
        <p className="mt-3">
          <a href={samplePath} target="_blank" rel="noopener" className={linkClass}>
            Open the sample agreement (PDF)<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
        <iframe
          src={samplePath}
          title={`Sample ${tier.name} license agreement`}
          className="mt-4 hidden h-[80vh] w-full rounded-lg border border-gray-200 bg-white md:block"
        />
      </section>
    </div>
  );
}
