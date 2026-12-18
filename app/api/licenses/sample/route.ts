import { NextResponse, type NextRequest } from "next/server";
import { captureException } from "@sentry/nextjs";
import { getActiveLicenseTiers } from "@/lib/licenses";
import { getBeatTitle } from "@/lib/beat-titles";
import { fetchSampleContract, PLACEHOLDER_BEAT, type SampleBeat } from "@/lib/contract-preview";
import { licensePickerEnabled } from "@/lib/feature-flags";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function notFound(message: string) {
  return new NextResponse(message, { status: 404 });
}

/**
 * GET /api/licenses/sample?tier=<tier id>[&beat=<beat id>][&v=<tier updated_at>]
 * Public: the sample holds no personal data. Only active tiers and real beats render (#57).
 */
export async function GET(request: NextRequest) {
  if (!licensePickerEnabled()) return notFound("Not found");

  const params = request.nextUrl.searchParams;
  const tierId = params.get("tier") ?? "";
  const beatId = params.get("beat") ?? undefined;
  if (!UUID.test(tierId)) return notFound("Unknown license");

  try {
    const tier = (await getActiveLicenseTiers()).find((t) => t.id === tierId);
    if (!tier) return notFound("Unknown license");

    let beat: SampleBeat = PLACEHOLDER_BEAT;
    if (beatId !== undefined) {
      const title = await getBeatTitle(beatId);
      if (!title) return notFound("Unknown beat");
      beat = { id: beatId, title };
    }

    const pdf = await fetchSampleContract(tier, beat);
    return new NextResponse(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="sample-${tier.slug}-license.pdf"`,
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch (err) {
    captureException(err, { extra: { tierId, beatId } });
    return new NextResponse("The sample contract isn't available right now", { status: 502 });
  }
}
