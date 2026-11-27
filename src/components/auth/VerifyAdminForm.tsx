"use client";

import { useState, type FormEvent } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PasswordInput from "@/components/ui/PasswordInput";
import AuthLayout from "@/components/auth/AuthLayout";
import { verifyAdminAccount } from "@/utils/campaignService";
import Field from "@/components/ui/Field";
import { buttonLg, buttonPrimary, mutedText } from "@/utils/styles";

export default function VerifyAdminForm({ token }: { token: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");

  async function handleVerify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading || !token) return;
    setLoading(true);
    setError("");
    try {
      const { url } = await verifyAdminAccount({ token, password });
      window.location.replace(url || "/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verifiering misslyckades");
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Verifiera admin-e-post">
      {!token ? (
        <p className={mutedText}>Ogiltig eller saknad verifieringslänk.</p>
      ) : (
        <form onSubmit={handleVerify} className="space-y-4">
          <ErrorMessage message={error} />
          <Field
            label="Välj lösenord"
            htmlFor="admin-password"
            aside="Minst 6 tecken"
          >
            <PasswordInput
              id="admin-password"
              minLength={6}
              required
              autoFocus
              autoComplete="new-password"
              disabled={loading}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <button
            type="submit"
            disabled={loading || password.length < 6}
            className={`${buttonPrimary} ${buttonLg} w-full`}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden />
            )}
            Verifiera
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
