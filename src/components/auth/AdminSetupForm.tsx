"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, Mail } from "lucide-react";
import ErrorMessage from "@/components/ui/ErrorMessage";
import AuthLayout from "@/components/auth/AuthLayout";
import { requestAdminSetup } from "@/utils/campaignService";
import {
  buttonPrimary,
  inputClass,
  labelClass,
  linkClass,
} from "@/utils/styles";

export default function AdminSetupForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [mockVerificationUrl, setMockVerificationUrl] = useState<
    string | null
  >(null);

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
        <div
          role="status"
          className="space-y-2 rounded-lg bg-blue-50 p-4 text-sm text-blue-800"
        >
          <p>Om adressen är admin-adressen har en verifieringslänk skickats.</p>
          {mockVerificationUrl && (
            <a href={mockVerificationUrl} className="font-medium underline">
              Öppna verifieringslänk (dev)
            </a>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <ErrorMessage message={error} />
          <div>
            <label htmlFor="admin-email" className={labelClass}>
              E-post
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoFocus
              autoComplete="email"
              disabled={loading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className={`${buttonPrimary} w-full`}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
            Skicka verifieringslänk
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
