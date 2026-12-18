import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import Script from "next/script";
import React from "react";
import "./globals.css";
import Navbar from "@/app/components/navbar/navbar";
import Media from "@/app/components/media/media";
import { PlayerProvider } from "@/app/context/player-context";
import PlayerWrapper from "@/app/components/beat-gallery/player-wrapper";
import { umamiAttr } from "@/lib/umami";
import { licensePickerEnabled } from "@/lib/feature-flags";
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Quodis. Buy Beats: R&B, Hip-Hop, Trap, and Lo-Fi",
  description:
    "Listen to and buy original R&B, Hip-Hop, Trap, and Lo-Fi beats by Quodis Beats. Available on most DSPs and markeptlaces.",
  icons: {
    icon: "/icon.png",
  },
  keywords: ["Quodis", "Buy R&B Beats", "Buy Beats"],
  authors: [{ name: "Risky4real", url: "https://risky4real.com" }],
  creator: "Risky4real",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased flex flex-col min-h-screen`}
      >
        <Navbar />
        <Media />
        <PlayerProvider>
          <main className="flex-grow flex flex-col">
            <div className="flex-grow">
              {children}
            </div>
            <PlayerWrapper />
          </main>
        </PlayerProvider>

        <footer className="bg-white shadow-sm dark:bg-gray-800 flex-shrink-0 border-t border-gray-200">
          <div className="w-full mx-auto max-w-screen-xl p-4 flex flex-wrap justify-center gap-x-6 gap-y-2">
            {licensePickerEnabled() && (
              <Link
                href="/licenses"
                className="text-base text-gray-500 underline underline-offset-4 dark:text-gray-400"
                {...umamiAttr("Licenses Footer Link")}
              >
                Licenses
              </Link>
            )}
            <span className="text-base text-gray-500 sm:text-center dark:text-gray-400">
              Developed by{" "}
              <a
                href="https://risky4real.com"
                className="underline underline-offset-4"
                {...umamiAttr("Risky4real Link")}
              >
                Risky4real
              </a>
            </span>
          </div>
        </footer>

        {process.env.NODE_ENV === "production" && (
          <Script
            src={"https://cloud.umami.is/script.js"}
            data-website-id="de2e8101-b828-4d1f-a43b-98ea88db4186"
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
