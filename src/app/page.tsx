import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import Link from "next/link";
import {
  ArrowRight,
  LogIn,
  MonitorSmartphone,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { canDeleteOwnAccount } from "@/database/users";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import {
  buttonLg,
  buttonPrimary,
  buttonSecondary,
  cardClass,
  iconTile,
  mutedText,
} from "@/utils/styles";

export const metadata: Metadata = {
  title: { absolute: "Flöda · Kampanjer för tio kanaler med AI" },
};

export default function LandingPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <LandingPageContent />
    </Suspense>
  );
}

async function LandingPageContent() {
  const user = await getCurrentUser();
  const admin = isSuperAdmin(user);
  const destination = admin ? "/admin" : "/workspaces";

  const features = [
    {
      icon: Sparkles,
      title: "Tio kanaler från en brief",
      description:
        "Instagram, Facebook, Threads, LinkedIn, TikTok, YouTube, Google Ads, Meta Ads, e-post och SMS på en gång.",
    },
    {
      icon: MonitorSmartphone,
      title: "Redigera och förhandsgranska",
      description:
        "Anpassa text och kampanjbild i realtid med förhandsvisning för varje format.",
    },
    {
      icon: Users,
      title: "En arbetsyta för teamet",
      description:
        "Samla kampanjer, varumärkesprofil och kollegor på ett ställe.",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header
        homeHref="/"
        email={user?.email}
        canSwitchWorkspace={!!user?.memberships.length}
        canDeleteAccount={await canDeleteOwnAccount(user)}
        rightSlot={
          user ? undefined : (
            <div className="flex items-center gap-2">
              <Link href="/auth/login" className={buttonSecondary}>
                <LogIn className="h-3.5 w-3.5" aria-hidden />
                Logga in
              </Link>
              <Link
                href="/auth/signup"
                className={`${buttonPrimary} max-sm:hidden`}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Skapa arbetsyta
              </Link>
            </div>
          )
        }
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-8">
        <h1 className="max-w-3xl text-balance text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
          Skapa kampanjer för tio kanaler med AI
        </h1>

        <p
          className={`mt-5 max-w-xl text-sm leading-relaxed sm:text-base ${mutedText}`}
        >
          Beskriv kampanjen en gång. Flöda genererar kanalanpassade texter och
          kampanjbild utifrån er varumärkesprofil.
        </p>

        <div className="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
          {user ? (
            <Link href={destination} className={`${buttonPrimary} ${buttonLg}`}>
              {admin ? "Adminpanelen" : "Mina arbetsytor"}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : (
            <>
              <Link
                href="/auth/signup"
                className={`${buttonPrimary} ${buttonLg}`}
              >
                Skapa arbetsyta
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href="/auth/login"
                className={`${buttonSecondary} ${buttonLg}`}
              >
                <LogIn className="h-4 w-4" aria-hidden />
                Logga in
              </Link>
            </>
          )}
        </div>

        <div className="mt-16 grid w-full grid-cols-1 gap-5 text-left sm:mt-20 md:grid-cols-3">
          {features.map(({ icon: Icon, title, description }) => (
            <div key={title} className={`${cardClass} p-6`}>
              <div className={`${iconTile} mb-4`}>
                <Icon className="h-5 w-5" aria-hidden />
              </div>
              <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
              <p className={`mt-1.5 text-xs leading-relaxed ${mutedText}`}>
                {description}
              </p>
            </div>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
