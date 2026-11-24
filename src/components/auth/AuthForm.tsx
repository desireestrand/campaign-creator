"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, LogIn, Plus } from "lucide-react";
import { signIn } from "next-auth/react";
import ErrorMessage from "./ErrorMessage";
import PasswordInput from "./PasswordInput";
import AuthLayout from "./AuthLayout";
import {
  buttonPrimary,
  hintClass,
  inputClass,
  labelClass,
  linkClass,
} from "@/utils/styles";
import { ROOT_DOMAIN, slugify, workspaceHost } from "@/lib/domain";
import { registerWorkspace } from "@/utils/campaignService";
import { goToWorkspace } from "@/utils/workspaceNav";

export default function AuthForm({ mode = "login", workspace = null }) {
  const isLogin = mode === "login";
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const slugPreview = slugify(orgName);

  function fail(message) {
    setError(message);
    setLoading(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!isLogin) {
        await registerWorkspace({ orgName, email, password });
      }

      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        return fail(
          isLogin
            ? "E-postadressen och lösenordet matchar inte. Försök igen."
            : "Din arbetsyta har skapats, men vi kunde inte logga in dig. Logga in manuellt.",
        );
      }

      if (workspace && !(await goToWorkspace({ slug: workspace }))) return;
      window.location.href = "/workspaces";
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
      subtitle={isLogin && workspace ? workspaceHost(workspace) : undefined}
      footer={
        isLogin ? (
          <>
            {workspace ? (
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
                  Skapa en arbetsyta
                </Link>
              </>
            )}
          </>
        ) : (
          <>
            Har du ett konto?{" "}
            <Link href="/auth/login" className={linkClass}>
              Logga in
            </Link>
          </>
        )
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <ErrorMessage message={error} />

        {!isLogin && (
          <div>
            <label htmlFor="orgName" className={labelClass}>
              Organisationsnamn
            </label>
            <input
              id="orgName"
              type="text"
              required
              autoFocus
              placeholder="Acme Studio"
              disabled={loading}
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className={inputClass}
            />
            <p className={`${hintClass} truncate font-mono`}>
              {slugPreview || "din-org"}.{ROOT_DOMAIN}
            </p>
          </div>
        )}

        <div>
          <label htmlFor="email" className={labelClass}>
            E-post
          </label>
          <input
            id="email"
            type="email"
            required
            autoFocus={isLogin}
            autoComplete="email"
            disabled={loading}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="password" className={labelClass}>
            Lösenord
          </label>
          <PasswordInput
            id="password"
            required
            autoComplete={isLogin ? "current-password" : "new-password"}
            disabled={loading}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`${buttonPrimary} w-full`}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isLogin ? (
            <LogIn className="h-4 w-4" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          {isLogin ? "Logga in" : "Skapa arbetsyta"}
        </button>
      </form>
    </AuthLayout>
  );
}
