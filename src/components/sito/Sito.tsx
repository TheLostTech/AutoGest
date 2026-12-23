import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, PRODUTTORE } from "@/lib/config";
import { APPROFONDIMENTI } from "@/lib/approfondimenti";
import { Logo } from "@/components/Logo";
import { LostarCredit } from "@/components/Lostar";
import { BarraScorrevole } from "./BarraScorrevole";

// Testata, piede e dati comuni delle pagine pubbliche (presentazione, news, app): la fascia blu della scatola.

// Dove si parte: la registrazione dell'azienda (prova di 15 giorni).
export const REGISTRAZIONE = "/registrati";

// Indirizzo pubblico del sito, per canonical, sitemap e condivisioni. SITO_PUBBLICO lo cambia (per esempio in prova).
export const SITO = (process.env.SITO_PUBBLICO ?? "https://miopiazzale.it").replace(/\/$/, "");

// La presentazione: l'indirizzo contiene la frase chiave (metodo Yoast). /scopri e la radice ci portano qui.
export const HOME = "/gestionale-autodemolizioni";

// Per attivare Piazzale si passa da Lostar Technology, finché la registrazione online non è aperta.
export const CONTATTI = PRODUTTORE.sito;

// L'app Android: la scarica chi ha registrato l'azienda (gli altri passano da accesso o registrazione). Vedi src/app/app/scarica.
export const APK = "/app/scarica";

// Data dell'ultima revisione dei testi pubblici: visibile in pagina e in dateModified dei dati strutturati.
export const AGGIORNATO = "2026-12-13";

// Come Yoast: indicizza, segui i link, anteprime grandi e snippet senza limiti
export const ROBOTS_PUBBLICO: Metadata["robots"] = {
  index: true,
  follow: true,
  "max-snippet": -1,
  "max-image-preview": "large",
  "max-video-preview": -1,
};

// Profili ufficiali del marchio
export const SOCIAL = ["https://www.instagram.com/miopiazzale/"];

const ORGANIZZAZIONE = `${SITO}/#organizzazione`;
const SITO_WEB = `${SITO}/#sito`;

// Dati strutturati comuni (un solo @graph per pagina): chi pubblica, il sito, la pagina e il percorso.
export function grafo(pagina: { url: string; nome: string; descrizione: string; tipo?: string; aggiornato?: string; percorso?: { nome: string; url: string }[] }, altri: object[] = []) {
  const url = `${SITO}${pagina.url}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORGANIZZAZIONE,
        name: PRODUTTORE.nome,
        url: PRODUTTORE.sito,
        logo: { "@type": "ImageObject", url: `${SITO}/icon.svg` },
        // Profili ufficiali: aiutano motori e assistenti AI a riconoscere chi pubblica
        sameAs: SOCIAL,
      },
      { "@type": "WebSite", "@id": SITO_WEB, name: BRAND.azienda, url: SITO, inLanguage: "it-IT", publisher: { "@id": ORGANIZZAZIONE } },
      {
        "@type": pagina.tipo ?? "WebPage",
        "@id": url,
        url,
        name: pagina.nome,
        description: pagina.descrizione,
        inLanguage: "it-IT",
        isPartOf: { "@id": SITO_WEB },
        publisher: { "@id": ORGANIZZAZIONE },
        dateModified: pagina.aggiornato ?? AGGIORNATO,
        ...(pagina.percorso ? { breadcrumb: { "@id": `${url}#percorso` } } : {}),
      },
      ...(pagina.percorso
        ? [
            {
              "@type": "BreadcrumbList",
              "@id": `${url}#percorso`,
              itemListElement: pagina.percorso.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.nome, item: `${SITO}${p.url}` })),
            },
          ]
        : []),
      ...altri,
    ],
  };
}

export function DatiStrutturati({ dati }: { dati: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dati).replace(/</g, "\\u003c") }} />;
}

export function Testata({ attiva }: { attiva?: "news" | "app" }) {
  const voce = "hidden rounded-md px-3 py-2 text-[15px] font-semibold text-white/90 hover:bg-white/12 md:block";
  return (
    <>
      <a href="#contenuto" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-label focus:px-4 focus:py-3 focus:text-ink">
        Vai al contenuto
      </a>
      <BarraScorrevole className="sticky top-0 z-20 bg-band text-white">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-4 md:h-[72px] md:px-8">
          <Link href={HOME} aria-label={`${BRAND.azienda}, gestionale per autodemolizioni`}>
            <Logo className="text-[30px] md:text-[34px]" />
          </Link>
          <nav className="flex items-center gap-1 md:gap-2" aria-label="Sito">
            <Link href={`${HOME}#in-regola`} className={voce}>
              In regola
            </Link>
            <Link href={`${HOME}#percorso`} className={voce}>
              Come funziona
            </Link>
            <Link href="/news" className={`${voce} ${attiva === "news" ? "bg-white/12" : ""}`} aria-current={attiva === "news" ? "page" : undefined}>
              News e normative
            </Link>
            <Link href={`${HOME}#costo`} className={voce}>
              Quanto costa
            </Link>
            <Link href="/app" className={`${voce} ${attiva === "app" ? "bg-white/12" : ""}`} aria-current={attiva === "app" ? "page" : undefined}>
              App
            </Link>
            <Link href="/accesso" className="inline-flex h-11 items-center rounded-md px-3 text-[15px] font-semibold text-white/90 hover:bg-white/12">
              Accedi
            </Link>
            <a href={REGISTRAZIONE} className="ml-1 inline-flex h-11 items-center rounded-md bg-label px-4 text-[15px] font-semibold text-band hover:bg-band-tint">
              Registrati gratis
            </a>
          </nav>
        </div>
      </BarraScorrevole>
    </>
  );
}

export function Piede() {
  return (
    <footer className="bg-band-deep text-white/80">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-8 md:px-8">
        <p className="text-[15px]">
          {BRAND.azienda} è il gestionale per autodemolizioni di {PRODUTTORE.nome}.
        </p>
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-[15px]" aria-label="Piede">
          <Link href={HOME} className="hover:text-white">
            Il gestionale
          </Link>
          {APPROFONDIMENTI.map((a) => (
            <Link key={a.percorso} href={a.percorso} className="hover:text-white">
              {a.nome}
            </Link>
          ))}
          <Link href={`${HOME}#domande`} className="hover:text-white">
            Domande frequenti
          </Link>
          <Link href="/news" className="hover:text-white">
            News e normative
          </Link>
          <Link href="/app" className="hover:text-white">
            App per Android
          </Link>
          <Link href="/privacy" className="hover:text-white">
            Privacy
          </Link>
          <Link href="/condizioni" className="hover:text-white">
            Condizioni
          </Link>
          <a href={CONTATTI} target="_blank" rel="noopener" className="hover:text-white">
            Contatti
          </a>
        </nav>
        <LostarCredit className="text-white/80 hover:text-white" />
      </div>
    </footer>
  );
}
