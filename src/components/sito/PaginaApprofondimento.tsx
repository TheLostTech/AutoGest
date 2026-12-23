import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BRAND } from "@/lib/config";
import { COPERTINA } from "@/lib/copertina";
import { GIORNI_PROVA } from "@/lib/abbonamento";
import { dataLunga } from "@/lib/news";
import type { Approfondimento } from "@/lib/approfondimenti";
import { DatiStrutturati, HOME, Piede, REGISTRAZIONE, ROBOTS_PUBBLICO, SITO, Testata, grafo } from "./Sito";
import "@/app/gestionale-autodemolizioni/scopri.css";

// Una pagina per ogni ricerca precisa: testi in src/lib/approfondimenti.ts, stessa impaginazione della pagina /app.

export function metadatiApprofondimento(a: Approfondimento): Metadata {
  return {
    metadataBase: new URL(SITO),
    title: `${a.titoloSeo} · ${BRAND.azienda}`,
    description: a.descrizione,
    alternates: { canonical: a.percorso },
    robots: ROBOTS_PUBBLICO,
    twitter: { card: "summary_large_image" },
    openGraph: {
      type: "website",
      locale: "it_IT",
      title: a.titoloSeo,
      description: a.descrizione,
      url: a.percorso,
      siteName: BRAND.azienda,
      images: [{ url: `${a.percorso}/copertina.png`, ...COPERTINA, alt: a.titoloSeo }],
    },
  };
}

const h2 = "text-[28px] font-bold tracking-[-0.02em] md:text-[34px]";
const link = "font-semibold text-band underline decoration-band/40 underline-offset-4 hover:decoration-band";

export function PaginaApprofondimento({ a }: { a: Approfondimento }) {
  const ld = grafo(
    {
      url: a.percorso,
      nome: a.titoloSeo,
      descrizione: a.descrizione,
      aggiornato: a.aggiornato,
      percorso: [
        { nome: BRAND.azienda, url: HOME },
        { nome: a.nome, url: a.percorso },
      ],
    },
    [
      {
        "@type": "FAQPage",
        "@id": `${SITO}${a.percorso}#faq`,
        mainEntity: a.domande.map((q) => ({ "@type": "Question", name: q.d, acceptedAnswer: { "@type": "Answer", text: q.r } })),
      },
    ],
  );

  return (
    <div className="min-h-dvh bg-ground text-ink">
      <Testata />
      <main id="contenuto">
        <DatiStrutturati dati={ld} />
        <section className="border-b border-hair">
          <div className="mx-auto max-w-[1240px] px-4 pb-14 pt-16 md:px-8 md:pb-20 md:pt-24">
            <h1 className="scopri-titolo scopri-titolo-lungo max-w-[18ch] text-balance">{a.h1}</h1>
            <p className="mt-6 max-w-[60ch] text-[18px] leading-[1.6] text-ink-2 md:text-[20px]">{a.intro}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <a href={REGISTRAZIONE} className="inline-flex min-h-14 items-center rounded-md bg-band px-6 text-lg font-semibold text-white hover:bg-band-deep">
                Registrati gratis
              </a>
              <Link href={HOME} className={`text-[17px] ${link}`}>
                Vedi il gestionale per autodemolizioni completo
              </Link>
            </div>
            <p className="mt-3 text-[15px] text-ink-3">{GIORNI_PROVA} giorni con tutto incluso, senza carta</p>
          </div>
        </section>

        <section className="mx-auto max-w-[1240px] px-4 py-12 md:px-8 md:py-16">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className={h2}>{a.passi.titolo}</h2>
              <p className="mt-4 text-[18px] leading-[1.6] text-ink-2">{a.passi.testo}</p>
            </div>
            <Image
              src={`${a.percorso}/copertina.png`}
              alt={a.titoloSeo}
              width={COPERTINA.width}
              height={COPERTINA.height}
              className="h-auto w-full rounded-md border border-hair"
              unoptimized
            />
          </div>
          <ol className="mt-10 grid gap-px overflow-hidden rounded-md border border-hair bg-hair md:grid-cols-2">
            {a.passi.voci.map((v, i) => (
              <li key={v.titolo} className="bg-label p-6 md:p-8">
                <span className="code text-[17px] font-semibold text-band">{i + 1}</span>
                <h3 className="mt-2 text-[21px] font-bold leading-tight">{v.titolo}</h3>
                <p className="mt-2 text-[16px] leading-[1.6] text-ink-2">{v.testo}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t border-hair bg-carton">
          <div className="mx-auto max-w-[1240px] px-4 py-12 md:px-8 md:py-16">
            <h2 className={h2}>{a.limiti.titolo}</h2>
            <div className="mt-4 max-w-[68ch] space-y-4 text-[18px] leading-[1.6] text-ink-2">
              {a.limiti.testo.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </div>
            <ul className="mt-6 space-y-2 text-[17px]">
              {a.limiti.link.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={link}>
                    {l.testo}
                  </Link>
                </li>
              ))}
            </ul>

            <h2 className={`mt-14 ${h2}`}>{a.prezzo.titolo}</h2>
            <p className="mt-4 max-w-[68ch] text-[18px] leading-[1.6] text-ink-2">{a.prezzo.testo}</p>
            <p className="mt-4 text-[17px]">
              <Link href={`${HOME}#costo`} className={link}>
                Componi il tuo abbonamento
              </Link>
            </p>

            <section id="domande" aria-labelledby="domande-titolo" className="mt-14">
              <h2 id="domande-titolo" className={h2}>
                {a.domandeTitolo}
              </h2>
              <div className="mt-6 divide-y divide-hair-soft rounded-md border border-hair bg-label">
                {a.domande.map((q) => (
                  <div key={q.d} className="p-5">
                    <h3 className="text-[19px] font-bold leading-snug">{q.d}</h3>
                    <p className="mt-2 max-w-[72ch] text-[17px] leading-[1.6] text-ink-2">{q.r}</p>
                  </div>
                ))}
              </div>
              {a.fonti && (
                <p className="mt-6 text-[16px] text-ink-2">
                  Fonti ufficiali:{" "}
                  {a.fonti.map((f, i) => (
                    <span key={f.url}>
                      {i > 0 && " · "}
                      <a href={f.url} target="_blank" rel="noopener" className={link}>
                        {f.nome}
                      </a>
                    </span>
                  ))}
                </p>
              )}
              <p className="mt-4 text-[15px] text-ink-3">
                Pagina aggiornata il <time dateTime={a.aggiornato}>{dataLunga(a.aggiornato)}</time>
              </p>
            </section>
          </div>
        </section>
      </main>
      <Piede />
    </div>
  );
}
