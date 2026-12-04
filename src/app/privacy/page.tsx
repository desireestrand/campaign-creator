import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { cardClass, mutedText } from "@/utils/styles";

export const metadata: Metadata = {
  title: "Integritetspolicy",
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header homeHref="/" rightSlot={<span />} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <article className={`${cardClass} space-y-6 p-6 text-sm leading-relaxed text-gray-700 sm:p-8`}>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Integritetspolicy för Flöda</h1>
            <p className={`mt-1 text-xs ${mutedText}`}>Senast uppdaterad: 2026</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-gray-900">1. Vilka uppgifter vi samlar in</h2>
            <p>
              Flöda behandlar kontouppgifter (e-postadress, arbetsytenamn och varumärkesprofil) samt
              åtkomsttoken och metadata från anslutna Meta-konton (Facebook-sidor, Instagram-konton
              och Meta Ads-annonskonton) som du uttryckligen godkänner vid anslutning.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-gray-900">2. Hur uppgifterna används</h2>
            <p>
              Uppgifterna används enbart för att skapa, förhandsgranska, publicera och hämta
              statistik för dina kampanjer och annonser på dina anslutna konton. Vi säljer aldrig
              personuppgifter eller plattformsdata till tredje part.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-gray-900">3. Lagring och säkerhet</h2>
            <p>
              Åtkomsttoken krypteras i vår databas och används enbart för de åtgärder du initierar i
              Flöda. Du kan när som helst koppla från ditt Meta-konto under Inställningar.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-gray-900">4. Radering av användardata</h2>
            <p>
              Du kan när som helst koppla från dina konton eller radera ditt konto och all tillhörande
              data. Se{" "}
              <Link href="/data-deletion" className="font-medium text-pink-600 underline">
                instruktioner för radering av data
              </Link>
              .
            </p>
          </section>
        </article>
      </main>
      <Footer />
    </div>
  );
}