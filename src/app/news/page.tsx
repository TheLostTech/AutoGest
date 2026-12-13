import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ARTICOLI, dataLunga } from "@/lib/news";
import { BRAND } from "@/lib/config";
import { COPERTINA } from "@/lib/copertina";
import { AGGIORNATO, DatiStrutturati, HOME, Piede, ROBOTS_PUBBLICO, SITO, Testata, grafo } from "@/components/sito/Sito";
import "../gestionale-autodemolizioni/scopri.css";

// Frase chiave (metodo Yoast): «normative autodemolizioni», sinonimo «normativa veicoli fuori uso».
const TITOLO = "Normative autodemolizioni: news su RENTRI e FIR";
const DESCRIZIONE =
  "Normative autodemolizioni spiegate: RENTRI, FIR digitale, MUD, codici EER delle batterie, bonifica, radiazione e garanzia. Con le fonti ufficiali.";

export const metadata: Metadata = {
  metadataBase: new URL(SITO),
  title: `${TITOLO} · ${BRAND.azienda}`,
  description: DESCRIZIONE,
  keywords: ["normative autodemolizioni", ...new Set(ARTICOLI.map((a) => a.chiave))],
  alternates: { canonical: "/news" },
  robots: ROBOTS_PUBBLICO,
  twitter: { card: "summary_large_image" },
  openGraph: {
    type: "website",
    locale: "it_IT",
    title: TITOLO,
    description: DESCRIZIONE,
    url: "/news",
    siteName: BRAND.azienda,
    images: [{ url: "/news/copertina.png", ...COPERTINA, alt: "Normative autodemolizioni spiegate da Piazzale" }],
  },
};

// Le fonti che usiamo per tutte le schede
const FONTI = [
  { nome: "Normattiva, i testi di legge italiani", url: "https://www.normattiva.it" },
  { nome: "Portale RENTRI del Ministero dell'Ambiente", url: "https://www.rentri.gov.it" },
  { nome: "EUR-Lex, le norme dell'Unione europea", url: "https://eur-lex.europa.eu" },
] as const;

const DOMANDE = [
  {
    d: "Dove trovo il testo ufficiale delle normative per autodemolizioni?",
    r: "In fondo a ogni scheda ci sono i link alle fonti ufficiali: Normattiva per le leggi italiane, il portale RENTRI per registro e formulari, EUR-Lex per i regolamenti europei. Per il tuo impianto, infatti, fa sempre fede il testo ufficiale.",
  },
  {
    d: "Ogni quanto aggiornate le schede?",
    r: "Quando cambia una norma, una scadenza o un'istruzione ufficiale. Ogni scheda mostra la data dell'ultimo aggiornamento, così sai subito se è recente.",
  },
  {
    d: "Le schede sostituiscono il consulente ambientale?",
    r: "No. Servono ad arrivare preparati: riassumono la norma e spiegano cosa cambia in piazzale. Per le scelte sul tuo impianto, invece, decidi con il consulente ambientale o con il commercialista.",
  },
] as const;

export default function NewsPage() {
  const ordinati = [...ARTICOLI].sort((a, b) => (b.aggiornato ?? b.data).localeCompare(a.aggiornato ?? a.data) || b.data.localeCompare(a.data));
  const url = `${SITO}/news`;
  const ld = grafo(
    {
      url: "/news",
      nome: TITOLO,
      descrizione: DESCRIZIONE,
      tipo: "CollectionPage",
      percorso: [
        { nome: BRAND.azienda, url: HOME },
        { nome: "News e normative", url: "/news" },
      ],
    },
    [
      {
        "@type": "ItemList",
        "@id": `${url}#schede`,
        itemListElement: ordinati.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITO}/news/${a.slug}`, name: a.titolo })),
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: DOMANDE.map((q) => ({ "@type": "Question", name: q.d, acceptedAnswer: { "@type": "Answer", text: q.r } })),
      },
    ],
  );
  return (
    <div className="min-h-dvh bg-ground text-ink">
      <Testata attiva="news" />
      <main id="contenuto">
        <DatiStrutturati dati={ld} />
        <section className="border-b border-hair">
          <div className="mx-auto grid max-w-[1240px] gap-10 px-4 pb-14 pt-16 md:px-8 md:pb-20 md:pt-24 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center">
            <div>
              <h1 className="scopri-titolo max-w-[16ch] text-balance">News e normative per autodemolizioni.</h1>
              <p className="mt-6 max-w-[60ch] text-[18px] leading-[1.6] text-ink-2 md:text-[20px]">
                {BRAND.azienda}, il gestionale per autodemolizioni, raccoglie qui le normative per autodemolizioni che cambiano il lavoro in piazzale: RENTRI, FIR digitale, MUD,
                codici EER e radiazione. Perciò ogni scheda riassume una norma con il riferimento ufficiale. Poi, separato, ti diciamo cosa ne pensiamo e cosa cambia nel lavoro
                di tutti i giorni.
              </p>
              <p className="mt-4 text-[15px] text-ink-3">
                Aggiornato il <time dateTime={AGGIORNATO}>{dataLunga(AGGIORNATO)}</time> · {ARTICOLI.length} schede
              </p>
            </div>
            <Image
              src="/news/copertina.png"
              alt="Normative autodemolizioni: RENTRI, FIR digitale, MUD e radiazione"
              width={COPERTINA.width}
              height={COPERTINA.height}
              className="h-auto w-full rounded-md border border-hair"
              unoptimized
              priority
            />
          </div>
        </section>

        <section className="mx-auto max-w-[1240px] px-4 py-12 md:px-8 md:py-16" aria-labelledby="schede-titolo">
          <h2 id="schede-titolo" className="text-[28px] font-bold tracking-[-0.02em] md:text-[34px]">
            Le schede sulle normative per autodemolizioni
          </h2>
          <ol className="mt-8 grid gap-px overflow-hidden rounded-md border border-hair bg-hair md:grid-cols-2">
            {ordinati.map((a) => (
              <li key={a.slug} className="bg-label">
                <Link href={`/news/${a.slug}`} className="group flex h-full flex-col p-6 hover:bg-carton md:p-8">
                  <time dateTime={a.aggiornato ?? a.data} className="text-[14px] text-ink-3">
                    Aggiornata il {dataLunga(a.aggiornato ?? a.data)}
                  </time>
                  <h3 className="mt-3 text-[24px] font-bold leading-[1.18] tracking-[-0.02em] text-ink group-hover:underline md:text-[27px]">{a.titolo}</h3>
                  <p className="mt-3 text-[16px] leading-[1.6] text-ink-2">{a.descrizione}</p>
                  <span className="mt-auto pt-5 text-[15px] font-semibold text-band">Leggi la scheda →</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t border-hair bg-carton">
          <div className="mx-auto grid max-w-[1240px] gap-12 px-4 py-14 md:px-8 md:py-20 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 className="text-[28px] font-bold tracking-[-0.02em] md:text-[34px]">Come scriviamo le schede sulle normative</h2>
              <p className="mt-5 text-[18px] leading-[1.6] text-ink-2">
                Partiamo sempre dal testo ufficiale e poi lo traduciamo in gesti di piazzale: chi deve fare cosa, entro quando, con quale codice. Inoltre ogni scheda separa
                quello che dice la norma dal nostro commento, così distingui subito il fatto dall&apos;opinione. Infine, quando una norma cambia, aggiorniamo la scheda e la sua
                data.
              </p>
              <p className="mt-4 text-[18px] leading-[1.6] text-ink-2">
                Per questo in ogni scheda trovi i riferimenti esatti e i link alle fonti. Le schede, però, non sostituiscono il consulente: servono ad arrivarci preparati.
              </p>
              <ul className="mt-6 space-y-2 text-[17px]">
                {FONTI.map((f) => (
                  <li key={f.url}>
                    <a href={f.url} target="_blank" rel="noopener" className="font-semibold text-band underline decoration-band/40 underline-offset-4 hover:decoration-band">
                      {f.nome}
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-8 text-[17px] leading-[1.6] text-ink-2">
                Tutte queste regole, poi, il{" "}
                <Link href={HOME} className="font-semibold text-band underline decoration-band/40 underline-offset-4 hover:decoration-band">
                  gestionale per autodemolizioni Piazzale
                </Link>{" "}
                le trasforma in promemoria e scadenze.
              </p>
            </div>
            <section id="domande" aria-labelledby="domande-titolo">
              <h2 id="domande-titolo" className="text-[28px] font-bold tracking-[-0.02em] md:text-[34px]">
                Domande sulle normative per autodemolizioni
              </h2>
              <dl className="mt-6 divide-y divide-hair-soft rounded-md border border-hair bg-label">
                {DOMANDE.map((q) => (
                  <div key={q.d} className="p-5">
                    <dt className="text-[19px] font-bold leading-snug">{q.d}</dt>
                    <dd className="mt-2 text-[17px] leading-[1.6] text-ink-2">{q.r}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </section>
      </main>
      <Piede />
    </div>
  );
}
