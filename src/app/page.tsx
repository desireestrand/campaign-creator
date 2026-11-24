import Link from "next/link";
import { Sparkles, Globe, Layers, ArrowRight, LogIn, Plus } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { canDeleteOwnAccount } from "@/database/users";
import { getCurrentUser } from "@/middleware/auth";
import { buttonPrimary, buttonSecondary, cardClass } from "@/utils/styles";

export default async function LandingPage() {
  const user = await getCurrentUser();
  const destination = "/workspaces";

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Header
        homeHref="/"
        email={user?.email}
        canSwitchWorkspace={!!user?.memberships.length}
        canDeleteAccount={await canDeleteOwnAccount(user)}
        rightSlot={
          user ? undefined : (
            <>
              <Link href="/auth/login" className={buttonSecondary}>
                <LogIn className="h-4 w-4" />
                Logga in
              </Link>
              <Link
                href="/auth/signup"
                className={`${buttonPrimary} max-sm:hidden`}
              >
                <Plus className="h-4 w-4" />
                Skapa arbetsyta
              </Link>
            </>
          )
        }
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-8 lg:py-32">
        <h1 className="max-w-4xl text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl md:text-6xl">
          Skapa kampanjer för åtta kanaler med AI
        </h1>

        <p className="mt-8 max-w-2xl text-base leading-relaxed text-gray-500 sm:text-lg">
          Beskriv ditt varumärke, din målgrupp och ditt kampanjmål. Flöda skapar
          kanalanpassade texter för sociala medier, annonser, e-post och SMS,
          plus en kampanjbild för kanaler som visar bilder. Förhandsgranska
          varje format och redigera innehållet i din arbetsyta.
        </p>

        <div className="mt-10 flex w-full flex-col items-stretch justify-center gap-4 sm:w-auto sm:flex-row sm:items-center">
          {user && (
            <Link
              href={destination}
              className={`${buttonPrimary} px-6 py-3 text-base`}
            >
              Gå till mina arbetsytor
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          {!user && (
            <Link
              href="/auth/signup"
              className={`${buttonPrimary} px-6 py-3 text-base`}
            >
              Starta gratis arbetsyta
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          {!user && (
            <Link
              href="/auth/login"
              className={`${buttonSecondary} px-6 py-3 text-base`}
            >
              <LogIn className="h-4 w-4" />
              Logga in på din arbetsyta
            </Link>
          )}
        </div>

        <div className="mt-20 grid w-full grid-cols-1 gap-6 text-left sm:mt-28 md:grid-cols-3 lg:gap-8">
          <div className={`${cardClass} p-6 sm:p-8`}>
            <Sparkles className="mb-4 h-6 w-6 text-pink-600" />
            <h3 className="text-base font-semibold">
              Åtta kanaler från en brief
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              Skapa anpassat innehåll för Instagram, Facebook, LinkedIn, Google
              Ads, TikTok, X, e-post och SMS på en gång.
            </p>
          </div>

          <div className={`${cardClass} p-6 sm:p-8`}>
            <Layers className="mb-4 h-6 w-6 text-pink-600" />
            <h3 className="text-base font-semibold">
              Redigera och förhandsgranska
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              Redigera kanalernas texter och kampanjbilden i en visuell editor.
              Se förhandsvisningar med bild där formatet stöder det.
            </p>
          </div>

          <div className={`${cardClass} p-6 sm:p-8`}>
            <Globe className="mb-4 h-6 w-6 text-pink-600" />
            <h3 className="text-base font-semibold">En arbetsyta för teamet</h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              Samla kampanjer, varumärkesprofil och team på samma ställe. Bjud
              in kollegor och välj vem som får hantera arbetsytan.
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
