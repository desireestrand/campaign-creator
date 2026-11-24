"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, LogIn, ShieldCheck } from "lucide-react";
import ErrorMessage from "./ErrorMessage";
import PasswordInput from "./PasswordInput";
import AuthLayout from "./AuthLayout";
import { verifyAdminAccount } from "@/utils/campaignService";
import { buttonPrimary, labelClass, mutedText } from "@/utils/styles";

export default function VerifyAdminForm({ token }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState("");

  async function handleVerify(e) {
    e.preventDefault();
    if (loading || !token) return;
    setLoading(true);
    setError("");
    try {
      await verifyAdminAccount({ token, password });
      window.history.replaceState(null, "", "/auth/verify-admin");
      setVerified(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verifiering misslyckades");
    } finally {
      setLoading(false);
    }
  }

  if (verified) {
    return (
      <AuthLayout title="Superadmin klart">
        <p className="text-sm text-green-700">E-postadressen är verifierad.</p>
        <Link href="/auth/login" className={`${buttonPrimary} w-full`}>
          <LogIn className="h-4 w-4" />
          Logga in
        </Link>
      </AuthLayout>
    );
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
            Verifiera
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
