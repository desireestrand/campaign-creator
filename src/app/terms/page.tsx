import type { Metadata } from "next";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { cardClass, mutedText } from "@/utils/styles";

export const metadata: Metadata = {
  title: "Användarvillkor",
};

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header homeHref="/" rightSlot={<span />} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <article className={`${cardClass} space-y-6 p-6 text-sm leading-relaxed text-gray-700 sm:p-8`}>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Användarvillkor för Flöda</h1>
            <p className={`mt-1 text-xs ${mutedText}`}>Senast uppdaterad: 2026</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-gray-900">1. Tjänsten</h2>
            <p>
              Flöda är ett verktyg för att skapa, hantera och publicera marknadsföringskampanjer och
              annonser till anslutna sociala medier och annonskonton.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-gray-900">2. Ditt ansvar</h2>
            <p>
              Du ansvarar för att allt innehåll, kampanjmaterial och annonsering som publiceras via
              Flöda följer gällande lagstiftning samt Metas plattforms- och annonspolicyer.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-gray-900">3. Anslutna konton</h2>
            <p>
              Genom att ansluta ditt Meta-konto ger du Flöda behörighet att publicera innehåll och
              hantera annonser å dina vägnar enligt de behörigheter du godkänner.
            </p>
          </section>
        </article>
      </main>
      <Footer />
    </div>
  );
}