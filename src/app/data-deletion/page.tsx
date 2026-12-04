import type { Metadata } from "next";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { cardClass, mutedText } from "@/utils/styles";

export const metadata: Metadata = {
  title: "Radering av användardata",
};

export default function DataDeletionPage() {
  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header homeHref="/" rightSlot={<span />} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <article className={`${cardClass} space-y-6 p-6 text-sm leading-relaxed text-gray-700 sm:p-8`}>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Instruktioner för radering av användardata
            </h1>
            <p className={`mt-1 text-xs ${mutedText}`}>Flöda · Meta-integrering</p>
          </div>

          <p>
            Du kan när som helst ta bort Flödas åtkomst till dina Meta-konton och radera all lagrad
            data från våra servrar på följande sätt:
          </p>

          <ol className="list-decimal space-y-3 pl-5">
            <li>
              <strong>Koppla från i Flöda:</strong> Logga in i Flöda, gå till{" "}
              <span className="font-medium text-gray-900">
                Inställningar → Publicering och annonser
              </span>{" "}
              och klicka på <span className="font-medium text-gray-900">Koppla från</span> under
              Meta. Dina åtkomsttoken och kopplade sidor/annonskonton raderas omedelbart.
            </li>
            <li>
              <strong>Radera hela ditt Flöda-konto:</strong> Klicka på din profilmeny uppe till
              höger och välj <span className="font-medium text-gray-900">Radera mitt konto</span>{" "}
              för att permanent radera ditt konto, dina arbetsytor och alla kampanjer.
            </li>
            <li>
              <strong>Ta bort via Facebook:</strong> Öppna{" "}
              <span className="font-medium text-gray-900">
                Facebook → Inställningar och integritet → Inställningar → Företagsintegreringar
              </span>
              , markera <span className="font-medium text-gray-900">Flöda</span> och klicka på{" "}
              <span className="font-medium text-gray-900">Ta bort</span>.
            </li>
          </ol>

          <p className={`text-xs ${mutedText}`}>
            Vid frågor eller manuell begäran om radering, kontakta oss via e-postadressen som anges i
            din arbetsyta så raderas dina uppgifter inom 48 timmar.
          </p>
        </article>
      </main>
      <Footer />
    </div>
  );
}