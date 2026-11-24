"use client";

import { useState, type FormEvent } from "react";
import { Loader2, LogIn } from "lucide-react";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PasswordInput from "@/components/ui/PasswordInput";
import AuthLayout from "@/components/auth/AuthLayout";
import { acceptTeamInvite } from "@/utils/campaignService";
import {
  buttonPrimary,
  hintClass,
  inputClass,
  labelClass,
} from "@/utils/styles";

export default function AcceptInviteForm({
  token,
  email,
  tenantName,
  hasAccount = false,
}: {
  token: string;
  email: string;
  tenantName: string;
  /** Ask for the existing password instead of a new one. */
  hasAccount?: boolean;
}) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { url } = await acceptTeamInvite({ token, password });
      window.location.assign(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kunde inte acceptera inbjudan",
      );
      setLoading(false);
    }
  }
  return (
    <AuthLayout title={`Gå med i ${tenantName}`}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <ErrorMessage message={error} />

        <div>
          <label htmlFor="invite-email" className={labelClass}>
            E-post
          </label>
          <input
            id="invite-email"
            type="email"
            value={email}
            readOnly
            className={`${inputClass} bg-gray-50 text-gray-500`}
          />
        </div>

        <div>
          <label htmlFor="password" className={labelClass}>
            {hasAccount ? "Ditt lösenord" : "Välj lösenord"}
          </label>
          <PasswordInput
            id="password"
            required
            autoFocus
            minLength={hasAccount ? undefined : 6}
            autoComplete={hasAccount ? "current-password" : "new-password"}
            disabled={loading}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p className={hintClass}>
            {hasAccount
              ? "Arbetsytan läggs till på ditt befintliga konto."
              : "Minst 6 tecken."}
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`${buttonPrimary} w-full`}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogIn className="h-4 w-4" />
          )}
          Gå med
        </button>
      </form>
    </AuthLayout>
  );
}
