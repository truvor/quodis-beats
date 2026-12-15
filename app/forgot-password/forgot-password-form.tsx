"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { captureException } from "@sentry/nextjs";
import { authSchema } from "@/app/login/authSchema";
import { createClient } from "@/utils/supabase/client";

const forgotPasswordSchema = z.object({ email: authSchema.shape.email });
type ForgotPasswordData = z.infer<typeof forgotPasswordSchema>;

// Same text whether or not the account exists, so the form can't be used to
// find out which emails are registered.
const SENT_MESSAGE =
  "If an account exists for that email, we've sent a link to reset your password.";

export default function ForgotPasswordForm({ expired }: { expired: boolean }) {
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(
    expired
      ? { text: "That reset link has expired or was already used. Request a new one.", type: "error" }
      : null,
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isValid, isSubmitting },
  } = useForm<ForgotPasswordData>({
    mode: "onBlur",
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    setMessage(null);
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) {
      // Rate limits and outages fail the same way for every email, so showing
      // them doesn't reveal whether the account exists.
      if (error.status !== 429) captureException(error, { tags: { area: "forgot-password" } });
      setMessage({
        text:
          error.status === 429
            ? "Too many requests. Please wait a few minutes and try again."
            : "Something went wrong. Please try again.",
        type: "error",
      });
      return;
    }
    setMessage({ text: SENT_MESSAGE, type: "success" });
    reset();
  });

  return (
    <form
      className="flex flex-col bg-white rounded-lg shadow-sm border border-gray-200 py-6 px-20 space-y-6 max-w-sm mx-auto"
      onSubmit={onSubmit}
      noValidate
    >
      <h1 className="text-lg font-bold text-gray-700">Reset your password</h1>
      {message && (
        <div
          role={message.type === "error" ? "alert" : "status"}
          className={`text-sm font-medium rounded-md p-3 w-full text-center ${
            message.type === "success" ? "text-green-700 bg-green-50" : "text-red-600 bg-red-50"
          }`}
        >
          {message.text}
        </div>
      )}
      <div className="flex flex-col items-start">
        <label className="text-gray-500" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          className="border-b-1 text-gray-600 w-full"
          type="email"
          autoFocus
          autoComplete="email"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
        {errors.email && (
          <span id="email-error" className="text-xs text-red-500">
            {errors.email.message}
          </span>
        )}
      </div>
      <button
        className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded disabled:opacity-60"
        type="submit"
        disabled={isSubmitting || !isValid}
      >
        Send reset link
      </button>
      <Link href="/login" className="text-xs text-gray-500 hover:text-gray-700 hover:underline">
        Back to log in
      </Link>
    </form>
  );
}
