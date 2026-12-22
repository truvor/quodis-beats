import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import type { StoredLicenseTerms } from "@/app/types/license";
import { allowedFormats, downloadPath, licenseName, licensePath } from "@/lib/downloads";
import { isFullSnapshot, summarizeTerms } from "@/lib/license-terms";
import { purchaseReference } from "@/lib/order-number";

export const metadata: Metadata = {
  title: "My purchases | Quodis Beats",
  robots: { index: false, follow: false },
};

type PurchaseRow = {
  id: string;
  license_terms: StoredLicenseTerms;
  contract_number: string | null;
  license_path: string | null;
  license_url: string | null;
  created_at: string;
  beats: { name: string } | { name: string }[] | null;
};

export default async function PurchasesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("purchases")
    .select("id, license_terms, contract_number, license_path, license_url, created_at, beats(name)")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to load purchases: ${error.message}`);
  const purchases = (data ?? []) as PurchaseRow[];

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-0 py-8">
      <h1 className="text-2xl font-bold text-gray-900">My purchases</h1>

      {purchases.length === 0 ? (
        <p className="mt-6 text-gray-600">
          No purchases yet. <Link href="/" className="underline">Browse beats</Link>
        </p>
      ) : (
        <ul className="mt-6 flex flex-col gap-4">
          {purchases.map((purchase) => {
            const beat = Array.isArray(purchase.beats) ? purchase.beats[0] : purchase.beats;
            const formats = allowedFormats(purchase.license_terms);
            return (
              <li key={purchase.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-5">
                <h2 className="text-lg font-semibold text-gray-900">{beat?.name ?? "Beat"}</h2>
                <p className="text-sm text-gray-600">
                  {licenseName(purchase.license_terms)} license · {purchaseReference(purchase.id, purchase.contract_number)} ·{" "}
                  <time dateTime={purchase.created_at}>
                    {new Date(purchase.created_at).toLocaleDateString("en-US", { dateStyle: "medium" })}
                  </time>
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {formats.map((format) => (
                    <a
                      key={format}
                      href={downloadPath(purchase.id, format)}
                      className="bg-gray-900 hover:bg-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 text-white font-semibold py-2 px-4 rounded"
                    >
                      Download {format.toUpperCase()}
                      <span className="sr-only"> for {beat?.name ?? "this beat"}</span>
                    </a>
                  ))}
                  {purchase.license_path || purchase.license_url ? (
                    <a
                      href={licensePath(purchase.id)}
                      className="py-2 px-4 rounded border border-gray-300 text-gray-900 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                    >
                      Contract (PDF)
                      <span className="sr-only"> for {beat?.name ?? "this beat"}</span>
                    </a>
                  ) : (
                    <span className="py-2 text-sm text-gray-500">Contract is being prepared…</span>
                  )}
                </div>
                {isFullSnapshot(purchase.license_terms) && (
                  <details className="mt-4 text-sm text-gray-900">
                    <summary className="w-fit cursor-pointer rounded-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
                      License terms<span className="sr-only"> for {beat?.name ?? "this beat"}</span>
                    </summary>
                    <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
                      {summarizeTerms(purchase.license_terms).map((line) => (
                        <div key={line.label} className="contents">
                          <dt className="text-gray-600">{line.label}</dt>
                          <dd className="mb-2 sm:mb-0">{line.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
