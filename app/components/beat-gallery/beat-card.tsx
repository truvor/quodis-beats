"use client";

import { usePlayerContext } from "@/app/context/player-context";
import Image from "next/image";
import Link from "next/link";
import type { Beat } from "@/app/types/beat";
import { trackEvent } from "@/lib/umami";

export type LicenseOffer = { available: true; label: string } | { available: false };

const buttonClass = "z-20 bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded";

export default function BeatCard({
  beat,
  licenseOffer,
}: Readonly<{
  beat: Beat;
  /** Set when the license picker is on; otherwise the card shows the beat's own price. */
  licenseOffer?: LicenseOffer;
}>) {

  const { id, isPlaying: globalIsPlaying, togglePlay } = usePlayerContext();
  const isPlaying = id === beat.id && globalIsPlaying;

  return (
    <div className="relative w-screen flex items-center justify-between max-w-[95vw] xl:max-w-2xl p-4 bg-white hover:bg-gray-100 group">
      <button
        className="absolute inset-0 z-10 cursor-pointer rounded"
        onClick={(e) => togglePlay(beat.id, e)}
        aria-label="Play beat"
      />

      <div className="relative z-0 flex items-center justify-center pointer-events-none">
        <Image
          src={beat.picture_url}
          alt="Beat Image"
          width={50}
          height={50}
          className="rounded-lg object-cover"
        />
        <img
          src={isPlaying ? "/pause.svg" : "/play.svg"}
          className="absolute z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          alt="Play Icon"
          width={30}
          height={30}
        />
      </div>

      <div className="flex min-w-0 flex-col text-gray-600 w-full pl-2 pr-4 text-left">
        <span className="font-medium truncate">{beat.name}</span>
        <span className="text-xs pl-1">{beat.bpm} bpm</span>
      </div>

      {licenseOffer === undefined && (
        <Link className={buttonClass} href={`/admin/purchase/${beat.id}`}>
          ${beat.price}
        </Link>
      )}
      {licenseOffer?.available === true && (
        <Link
          className={`${buttonClass} shrink-0 whitespace-nowrap`}
          href={`/admin/purchase/${beat.id}?license=open`}
          onClick={() => trackEvent("Beat Card Price", { beat: beat.id })}
        >
          {licenseOffer.label}
          <span className="sr-only"> Choose a license for {beat.name}</span>
        </Link>
      )}
      {licenseOffer?.available === false && (
        <span className="shrink-0 px-4 py-2 text-sm text-gray-600">Unavailable</span>
      )}
    </div>
  );
}
