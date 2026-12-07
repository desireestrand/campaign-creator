"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, LogIn, Plus } from "lucide-react";
import { signIn } from "next-auth/react";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PasswordInput from "@/components/ui/PasswordInput";
import AuthLayout from "@/components/auth/AuthLayout";
import Field from "@/components/ui/Field";
import {
  buttonLg,
  buttonPrimary,
  inputSingleClass,
  linkClass,
} from "@/utils/styles";
import SlugInput from "@/components/ui/SlugInput";
import { useRouter } from "next/navigation";
import { slugify, tenantUrl } from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import { registerWorkspace } from "@/utils/campaignService";
import { LOGIN_RATE_LIMITED } from "@/utils/error";

export default function AuthForm({
  mode = "login",
  workspace = null,
}: {
  mode?: "login" | "signup";
  workspace?: string | null;
}) {
  const router = useRouter();
  const isLogin = mode === "login";
  const [orgName, setOrgName] = useState("");
  const [website, setWebsite] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [customSubdomain, setCustomSubdomain] = useState<string | null>(null);
  const subdomain = customSubdomain ?? slugify(orgName);

  function handleSubdomainChange(value: string) {
    const cleaned = value
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "");
    setCustomSubdomain(cleaned || null);
  }

  function fail(message: string) {
    setError(message);
    setLoading(false);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!isLogin) {
        await registerWorkspace({
          orgName,
          subdomain: subdomain.replace(/^-+|-+$/g, ""),
          website: website.trim(),
          email,
          password,
        });
      }

      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (res?.error === LOGIN_RATE_LIMITED) {
        return fail(
          "För många misslyckade inloggningsförsök. Vänta 15 minuter och försök igen.",
        );
      }
      if (res?.error) {
        return fail(
          isLogin
            ? "Fel e-postadress eller lösenord."
            : "Arbetsytan skapades, men inloggningen misslyckades.",
        );
      }

      router.push(
        workspace ? tenantUrl(workspace, CAMPAIGNS_PATH) : "/workspaces",
      );
      router.refresh();
    } catch (err) {
      fail(err instanceof Error ? err.message : "Autentisering misslyckades");
    }
  }

  return (
    <AuthLayout
      title={
        !isLogin
          ? "Skapa arbetsyta"
          : workspace
            ? "Logga in på arbetsytan"
            : "Logga in"
      }
      footer={
        isLogin ? (
          workspace ? (
            <>
              Annan arbetsyta?{" "}
              <Link href="/auth/login" className={linkClass}>
                Logga in utan arbetsyta
              </Link>
            </>
          ) : (
            <>
              Ny här?{" "}
              <Link href="/auth/signup" className={linkClass}>
                Skapa arbetsyta
              </Link>
            </>
          )
        ) : (
          <>
            Har du redan ett konto?{" "}
            <Link href="/auth/login" className={linkClass}>
              Logga in
            </Link>
          </>
        )
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage message={error} />

        {!isLogin && (
          <Field label="Organisation" htmlFor="orgName">
            <input
              id="orgName"
              type="text"
              required
              autoFocus
              placeholder="t.ex. Exempel AB"
              disabled={loading}
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className={inputSingleClass}
            />
          </Field>
        )}

        {!isLogin && (
          <Field label="Subdomän" htmlFor="subdomain">
            <SlugInput
              id="subdomain"
              required
              maxLength={63}
              placeholder="t.ex. exempel"
              disabled={loading}
              value={subdomain}
              onChange={(e) => handleSubdomainChange(e.target.value)}
            />
          </Field>
        )}

        {!isLogin && (
          <Field label="Webbplats" htmlFor="website">
            <input
              id="website"
              type="text"
              required
              inputMode="url"
              placeholder="t.ex. exempel.se"
              disabled={loading}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className={`${inputSingleClass} font-mono`}
            />
          </Field>
        )}

        <Field label="E-post" htmlFor="email">
          <input
            id="email"
            type="email"
            required
            autoFocus={isLogin}
            autoComplete="email"
            placeholder="t.ex. namn@foretag.se"
            disabled={loading}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputSingleClass}
          />
        </Field>

        <Field label="Lösenord" htmlFor="password">
          <PasswordInput
            id="password"
            required
            autoComplete={isLogin ? "current-password" : "new-password"}
            placeholder={isLogin ? "Ditt lösenord" : "Minst 6 tecken"}
            disabled={loading}
            value={password}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setPassword(e.target.value)
            }
          />
        </Field>

        <button
          type="submit"
          disabled={loading}
          className={`${buttonPrimary} ${buttonLg} mt-2 w-full`}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : isLogin ? (
            <LogIn className="h-4 w-4" aria-hidden />
          ) : (
            <Plus className="h-4 w-4" aria-hidden />
          )}
          {loading && !isLogin
            ? "Skapar och analyserar varumärke…"
            : isLogin
              ? "Logga in"
              : "Skapa arbetsyta"}
        </button>
      </form>
    </AuthLayout>
  );
}
