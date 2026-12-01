"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PasswordInput from "@/components/ui/PasswordInput";
import AuthLayout from "@/components/auth/AuthLayout";
import { acceptTeamInvite } from "@/utils/campaignService";
import Field from "@/components/ui/Field";
import { buttonLg, buttonPrimary, inputSingleClass } from "@/utils/styles";

export default function AcceptInviteForm({
  token,
  email,
  tenantName,
  hasAccount = false,
}: {
  token: string;
  email: string;
  tenantName: string;
  hasAccount?: boolean;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { url } = await acceptTeamInvite({ token, password });
      router.push(url);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kunde inte acceptera inbjudan",
      );
      setLoading(false);
    }
  }

  return (
    <AuthLayout title={`Gå med i ${tenantName}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage message={error} />

        <Field label="E-post" htmlFor="invite-email">
          <input
            id="invite-email"
            type="email"
            value={email}
            readOnly
            className={`${inputSingleClass} bg-gray-50 text-gray-500`}
          />
        </Field>

        <Field
          label={hasAccount ? "Ditt lösenord" : "Välj lösenord"}
          htmlFor="password"
          aside={hasAccount ? undefined : "Minst 6 tecken"}
        >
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
        </Field>

        <button
          type="submit"
          disabled={loading}
          className={`${buttonPrimary} ${buttonLg} w-full`}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <LogIn className="h-4 w-4" aria-hidden />
          )}
          Gå med
        </button>
      </form>
    </AuthLayout>
  );
}
