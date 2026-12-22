import "server-only";
import { Resend } from "resend";
import PurchaseConfirmation from "@/emails/purchase-confirmation";
import { downloadPath, licensePath, type DownloadFormat } from "@/lib/downloads";
import { getSiteUrl } from "@/lib/site-url";
import { purchaseReference } from "@/lib/order-number";

let resend: Resend | null = null;
function getResend(): Resend {
  if (!process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set");
  resend ??= new Resend(process.env.RESEND_API_KEY);
  return resend;
}

export async function sendPurchaseConfirmation(params: {
  to: string;
  purchaseId: string;
  beatName: string;
  contractNumber: string | null;
  /** Files the purchased license includes. */
  formats: readonly DownloadFormat[];
}): Promise<void> {
  const from = process.env.RESEND_FROM;
  if (!from) throw new Error("RESEND_FROM is not set");

  const site = getSiteUrl();
  const { error } = await getResend().emails.send(
    {
      from,
      to: params.to,
      subject: `Your beat: ${params.beatName}`,
      react: (
        <PurchaseConfirmation
          beatName={params.beatName}
          reference={purchaseReference(params.purchaseId, params.contractNumber)}
          downloads={params.formats.map((format) => ({
            label: format.toUpperCase(),
            url: site + downloadPath(params.purchaseId, format),
          }))}
          contractUrl={site + licensePath(params.purchaseId)}
          purchasesUrl={`${site}/purchases`}
        />
      ),
    },
    // Stripe can deliver the same event more than once; this keeps it to one email.
    { idempotencyKey: `purchase-confirmation/${params.purchaseId}` },
  );

  if (error) throw new Error(`Resend failed: ${error.name}: ${error.message}`);
}
