"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, Mail } from "lucide-react";
import ErrorMessage from "@/components/ui/ErrorMessage";
import AuthLayout from "@/components/auth/AuthLayout";
import { requestAdminSetup } from "@/utils/campaignService";
import Field from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import {
  buttonLg,
  buttonPrimary,
  inputSingleClass,
  linkClass,
} from "@/utils/styles";

export default function AdminSetupForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [mockVerificationUrl, setMockVerificationUrl] = useState<string | null>(
    null,
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await requestAdminSetup({ email });
      setMockVerificationUrl(data.mockVerificationUrl ?? null);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Något gick fel");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Konfigurera superadmin"
      footer={
        <>
          Har du ett konto?{" "}
          <Link href="/auth/login" className={linkClass}>
            Logga in
          </Link>
        </>
      }
    >
      {sent ? (
        <Notice tone="info">
          <p>Verifieringslänk skickad om adressen är registrerad som admin.</p>
          {mockVerificationUrl && (
            <a
              href={mockVerificationUrl}
              className="mt-1 inline-block font-semibold underline"
            >
              Öppna verifieringslänk (dev)
            </a>
          )}
        </Notice>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorMessage message={error} />
          <Field label="E-post" htmlFor="admin-email">
            <input
              id="admin-email"
              type="email"
              required
              autoFocus
              autoComplete="email"
              placeholder="t.ex. namn@foretag.se"
              disabled={loading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputSingleClass}
            />
          </Field>
          <button
            type="submit"
            disabled={loading}
            className={`${buttonPrimary} ${buttonLg} w-full`}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Mail className="h-4 w-4" aria-hidden />
            )}
            Skicka verifieringslänk
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
