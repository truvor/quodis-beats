import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Link expired | Quodis Beats",
  robots: { index: false, follow: false },
};

export default function AuthErrorPage() {
  return (
    <div className="mt-4 flex flex-col items-center justify-center max-w-sm mx-auto px-4 sm:px-0">
      <div className="w-full bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-4">
        <h1 className="text-xl font-bold text-gray-800">This link is invalid or has expired</h1>
        <p className="text-gray-600">
          Email links work once and only for a limited time. You can request a new one.
        </p>
        <div className="flex flex-col space-y-2">
          <Link href="/forgot-password" className="text-blue-600 hover:underline">
            Request a new password reset link
          </Link>
          <Link href="/login" className="text-blue-600 hover:underline">
            Back to log in
          </Link>
        </div>
      </div>
    </div>
  );
}
