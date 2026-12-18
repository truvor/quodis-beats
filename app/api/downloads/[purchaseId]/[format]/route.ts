import { NextResponse } from "next/server";
import { captureException } from "@sentry/nextjs";
import { createClient } from "@/utils/supabase/server";
import type { StoredLicenseTerms } from "@/app/types/license";
import { allowedFormats, isDownloadFormat } from "@/lib/downloads";
import { publicPreviewUrl, signPrivateBlobUrl } from "@/lib/private-blob";

type BeatFiles = {
  mp3_url: string;
  master_mp3_path: string | null;
  master_wav_path: string | null;
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ purchaseId: string; format: string }> },
) {
  const { purchaseId, format } = await params;
  if (!isDownloadFormat(format)) {
    return new NextResponse("Unknown format", { status: 404 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", new URL(request.url).pathname);
    return NextResponse.redirect(login);
  }

  // RLS limits this to the signed-in user's own purchases.
  const { data: purchase, error } = await supabase
    .from("purchases")
    .select("id, license_terms, beats(mp3_url, master_mp3_path, master_wav_path)")
    .eq("id", purchaseId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error || !purchase) {
    return new NextResponse("Purchase not found", { status: 404 });
  }

  const terms = purchase.license_terms as StoredLicenseTerms;
  if (!allowedFormats(terms).includes(format)) {
    return new NextResponse("This license doesn't include that file", { status: 403 });
  }

  const beat = (Array.isArray(purchase.beats) ? purchase.beats[0] : purchase.beats) as BeatFiles | null;
  if (!beat) return new NextResponse("Beat not found", { status: 404 });

  try {
    let target: string | null = null;
    if (format === "mp3") {
      target = beat.master_mp3_path
        ? await signPrivateBlobUrl(beat.master_mp3_path)
        : publicPreviewUrl(beat.mp3_url);
    } else if (beat.master_wav_path) {
      target = await signPrivateBlobUrl(beat.master_wav_path);
    }

    if (!target) {
      return new NextResponse(
        "The WAV file isn't available yet. Reply to your confirmation email and we'll send it.",
        { status: 404 },
      );
    }

    const response = NextResponse.redirect(target, 302);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (err) {
    captureException(err, { extra: { purchaseId, format } });
    return new NextResponse("Download failed, please try again", { status: 500 });
  }
}
