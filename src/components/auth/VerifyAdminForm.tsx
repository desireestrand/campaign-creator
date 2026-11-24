"use client";

import { useState, type FormEvent } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PasswordInput from "@/components/ui/PasswordInput";
import AuthLayout from "@/components/auth/AuthLayout";
import { verifyAdminAccount } from "@/utils/campaignService";
import { buttonPrimary, labelClass, mutedText } from "@/utils/styles";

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
        <p className={`text-sm ${mutedText}`}>
          Verifieringslänken saknar en giltig token.
        </p>
      ) : (
        <form onSubmit={handleVerify} className="space-y-5">
          <ErrorMessage message={error} />
          <div>
            <label htmlFor="admin-password" className={labelClass}>
              Välj lösenord
            </label>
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
          </div>
          <button
            type="submit"
            disabled={loading || password.length < 6}
            className={`${buttonPrimary} w-full`}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Verifiera och öppna adminpanelen
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
