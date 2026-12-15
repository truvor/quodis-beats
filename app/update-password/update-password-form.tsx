"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { captureException } from "@sentry/nextjs";
import { authSchema } from "@/app/login/authSchema";
import { createClient } from "@/utils/supabase/client";

const updatePasswordSchema = z
  .object({
    password: authSchema.shape.password,
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, {
    path: ["confirm"],
    message: "Passwords don't match",
  });
type UpdatePasswordData = z.infer<typeof updatePasswordSchema>;

export default function UpdatePasswordForm() {
  const [errorText, setErrorText] = useState<string | null>(null);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isValid, isSubmitting },
  } = useForm<UpdatePasswordData>({
    mode: "onBlur",
    resolver: zodResolver(updatePasswordSchema),
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    setErrorText(null);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      // Supabase's own messages here are user-facing (e.g. "New password should
      // be different from the old password"). Only unexpected ones go to Sentry.
      if (!error.status || error.status >= 500) {
        captureException(error, { tags: { area: "update-password" } });
      }
      setErrorText(error.message || "Couldn't update your password. Please try again.");
      return;
    }
    router.push("/admin");
  });

  return (
    <form
      className="flex flex-col bg-white rounded-lg shadow-sm border border-gray-200 py-6 px-20 space-y-6 max-w-sm mx-auto"
      onSubmit={onSubmit}
      noValidate
    >
      <h1 className="text-lg font-bold text-gray-700">Choose a new password</h1>
      {errorText && (
        <div
          role="alert"
          className="text-sm font-medium rounded-md p-3 w-full text-center text-red-600 bg-red-50"
        >
          {errorText}
        </div>
      )}
      <div className="flex flex-col items-start">
        <label className="text-gray-500" htmlFor="password">
          New password
        </label>
        <input
          id="password"
          className="border-b-1 text-gray-600 w-full"
          type="password"
          autoFocus
          autoComplete="new-password"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
        {errors.password && (
          <span id="password-error" className="text-xs text-red-500">
            {errors.password.message}
          </span>
        )}
      </div>
      <div className="flex flex-col items-start">
        <label className="text-gray-500" htmlFor="confirm">
          Confirm password
        </label>
        <input
          id="confirm"
          className="border-b-1 text-gray-600 w-full"
          type="password"
          autoComplete="new-password"
          aria-invalid={errors.confirm ? true : undefined}
          aria-describedby={errors.confirm ? "confirm-error" : undefined}
          {...register("confirm")}
        />
        {errors.confirm && (
          <span id="confirm-error" className="text-xs text-red-500">
            {errors.confirm.message}
          </span>
        )}
      </div>
      <button
        className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded disabled:opacity-60"
        type="submit"
        disabled={isSubmitting || !isValid}
      >
        Save new password
      </button>
    </form>
  );
}
