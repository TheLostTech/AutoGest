import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { Download, Smartphone } from "lucide-react";
import { BRAND } from "@/lib/config";
import { COPERTINA } from "@/lib/copertina";
import { GIORNI_PROVA } from "@/lib/abbonamento";
import { dataLunga } from "@/lib/news";
import { AGGIORNATO, APK, REGISTRAZIONE, DatiStrutturati, HOME, Piede, ROBOTS_PUBBLICO, SITO, Testata, grafo } from "@/components/sito/Sito";
import "../gestionale-autodemolizioni/scopri.css";

// L'app Android: stessa Piazzale del computer, con fotocamera, foto e stampa dal piazzale.
// Il file è scaricabili/piazzale.apk (firmato con la chiave in ~/.piazzale-android, vedi android/README.md) e lo consegna
// /app/scarica solo a chi è entrato con un'azienda registrata. A ogni versione nuova si aggiornano il file e queste voci.
// Frase chiave (metodo Yoast): «app per autodemolizioni».
const APP = { file: APK, versione: "1.0", peso: "2,7 MB", android: "Android 8 o successivo" };

const TITOLO = "App per autodemolizioni: Piazzale su Android";
const DESCRIZIONE =
  "L'app per autodemolizioni di Piazzale: scansioni le etichette, fotografi i ricambi e li metti a scaffale dal telefono Android. Stessi dati del computer.";

export const metadata: Metadata = {
  metadataBase: new URL(SITO),
  title: `${TITOLO} · ${BRAND.azienda}`,
  description: DESCRIZIONE,
  alternates: { canonical: "/app" },
  robots: ROBOTS_PUBBLICO,
  twitter: { card: "summary_large_image" },
  openGraph: {
    type: "website",
    locale: "it_IT",
    title: TITOLO,
    description: DESCRIZIONE,
    url: "/app",
    siteName: BRAND.azienda,
    images: [{ url: "/app/copertina.png", ...COPERTINA, alt: "App per autodemolizioni Piazzale per Android" }],
  },
};

const USI = [
  ["Scansioni le etichette", "Inquadri il QR o il codice a barre dell'etichetta 100×50 mm con la fotocamera e apri subito la scheda del ricambio, del veicolo o del ripiano."],
  ["Fotografi i pezzi", "Mentre smonti, scatti le foto del ricambio dal telefono: finiscono direttamente nella sua scheda, senza passare dal computer."],
  ["Metti a scaffale", "Prima scansioni il pezzo, poi il ripiano. Così il posto in magazzino è registrato nel momento in cui lo appoggi."],
  ["Fai l'inventario", "Giri tra gli scaffali con il telefono, registri i pezzi che trovi e stampi l'etichetta nuova dove serve."],
] as const;

const PASSI = [
  ["Scarica il file", "Dal telefono tocca «Scarica l'app per Android» e accedi con l'account della tua azienda. Quando lo scarico finisce, apri il file dalla notifica o dalla cartella Download."],
  ["Consenti l'installazione", "Android chiede di consentire le installazioni dall'app con cui l'hai aperto, per esempio Chrome: tocca Impostazioni, attiva «Consenti da questa fonte» e torna indietro."],
  ["Installa", "Tocca Installa. L'app si scarica da questo sito e non dal Play Store, perciò Google Play Protect può chiederti una conferma: tocca «Altri dettagli» e poi «Installa comunque»."],
  ["Entra", "Infine apri Piazzale e accedi con lo stesso account che usi sul computer."],
] as const;

const DOMANDE = [
  {
    d: "L'app per autodemolizioni costa in più?",
    r: `No. È compresa nell'abbonamento a ${BRAND.azienda}: usi lo stesso account e vedi gli stessi dati del computer.`,
  },
  {
    d: "Quali telefoni possono usare l'app per autodemolizioni?",
    r: `Funziona con ${APP.android} e il file pesa ${APP.peso}. Su iPhone, invece, aggiungi ${BRAND.azienda} alla schermata Home da Safari.`,
  },
  {
    d: "L'app per autodemolizioni funziona senza internet?",
    r: "No. L'app lavora sui dati del gestionale online, quindi in piazzale serve il Wi-Fi o la rete dati del telefono.",
  },
] as const;

// iPhone: niente App Store e niente file da scaricare. Si aggiunge il sito alla schermata Home e si apre come un'app
// (icona e nome da app/apple-icon.png e app/manifest.ts). Sui telefoni con iOS 26 Condividi è nel menu ••• di Safari.
const PASSI_IPHONE = [
  ["Apri il sito in Safari", "Sull'iPhone apri Safari e vai su miopiazzale.it/accesso."],
  ["Tocca Condividi", "È il quadrato con la freccia verso l'alto. Se non lo vedi, tocca prima i tre puntini ••• accanto all'indirizzo."],
  ["Aggiungi alla schermata Home", "Scorri l'elenco e tocca «Aggiungi alla schermata Home». Se compare «Apri come app web», lascialo attivo. Poi tocca Aggiungi."],
  ["Entra", "Apri Piazzale dall'icona e accedi con il tuo account. La prima volta l'accesso va rifatto anche se l'avevi già fatto in Safari."],
] as const;

export default async function AppPage() {
  // Per chi apre la pagina dal computer: il QR porta il telefono qui
  const qr = await QRCode.toString(`${SITO}/app`, { type: "svg", margin: 1, color: { dark: "#111418", light: "#ffffff" } });
  const ld = grafo(
    {
      url: "/app",
      nome: TITOLO,
      descrizione: DESCRIZIONE,
      percorso: [
        { nome: BRAND.azienda, url: HOME },
        { nome: "App per Android", url: "/app" },
      ],
    },
    [
      {
        "@type": "MobileApplication",
        "@id": `${SITO}/app#app`,
        name: `${BRAND.azienda} per Android`,
        operatingSystem: APP.android,
        applicationCategory: "BusinessApplication",
        softwareVersion: APP.versione,
        fileSize: APP.peso,
        downloadUrl: `${SITO}${APP.file}`,
        image: `${SITO}/app/copertina.png`,
        publisher: { "@id": `${SITO}/#organizzazione` },
        description: DESCRIZIONE,
      },
      {
        "@type": "FAQPage",
        "@id": `${SITO}/app#faq`,
        mainEntity: DOMANDE.map((q) => ({ "@type": "Question", name: q.d, acceptedAnswer: { "@type": "Answer", text: q.r } })),
      },
    ],
  );

  return (
    <div className="min-h-dvh bg-ground text-ink">
      <Testata attiva="app" />
      <main id="contenuto">
        <DatiStrutturati dati={ld} />
        <section className="border-b border-hair">
          <div className="mx-auto grid max-w-[1240px] gap-10 px-4 pb-14 pt-16 md:grid-cols-[1.4fr_1fr] md:items-center md:px-8 md:pb-20 md:pt-24">
            <div>
              <h1 className="scopri-titolo max-w-[16ch] text-balance">L&apos;app per autodemolizioni, in tasca.</h1>
              <p className="mt-6 max-w-[56ch] text-[18px] leading-[1.6] text-ink-2 md:text-[20px]">
                Piazzale è l&apos;app per autodemolizioni che porta in piazzale quello che fai al computer. Infatti scansioni le etichette con la fotocamera, fotografi i pezzi
                mentre li smonti e li metti a scaffale. Account, dati e abbonamento, inoltre, sono gli stessi. Funziona su Android e su iPhone.
              </p>
              <a
                href={APP.file}
                className="mt-8 inline-flex min-h-14 items-center gap-3 rounded-md bg-band px-6 text-lg font-semibold text-white hover:bg-band-deep"
              >
                <Download className="size-6" aria-hidden /> Scarica l&apos;app per Android
              </a>
              <p className="mt-3 text-[15px] text-ink-3">
                Versione {APP.versione} · {APP.peso} · {APP.android}
              </p>
              <a href="#iphone" className="mt-4 inline-flex min-h-11 items-center gap-2 text-[17px] font-semibold text-band underline">
                <Smartphone className="size-5" aria-hidden /> Hai un iPhone? Si installa dal sito, senza App Store
              </a>
              <p id="solo-aziende" className="mt-6 max-w-[56ch] scroll-mt-6 rounded-md border border-hair bg-label p-4 text-[16px] leading-[1.6] text-ink-2">
                <b className="text-ink">L&apos;app si scarica con l&apos;account della tua azienda.</b> Se ce l&apos;hai già, tocca il pulsante: ti chiediamo di accedere e
                poi lo scarico parte da solo. Se invece non ce l&apos;hai,{" "}
                <a href={REGISTRAZIONE} className="font-semibold text-band underline">
                  registra la tua azienda
                </a>
                : hai {GIORNI_PROVA} giorni gratis con tutti i moduli.
              </p>
            </div>
            <div className="hidden justify-self-center rounded-md border border-hair bg-label p-6 text-center md:block">
              <div className="mx-auto size-[200px]" aria-hidden dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="mt-4 max-w-[24ch] text-[15px] text-ink-2">
                <Smartphone className="mr-1 inline size-4 align-[-2px]" aria-hidden />
                Sei al computer? Inquadra il codice con il telefono.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1240px] px-4 py-12 md:px-8 md:py-16">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
            <div>
              <h2 className="text-[28px] font-bold tracking-[-0.02em] md:text-[34px]">Cosa fai con l&apos;app per autodemolizioni</h2>
              <p className="mt-4 text-[18px] leading-[1.6] text-ink-2">
                In piazzale il computer resta lontano, mentre il telefono è sempre in tasca. Per questo le cose che si fanno in piedi, davanti al veicolo o allo scaffale, le fai
                dall&apos;app.
              </p>
            </div>
            <Image
              src="/app/copertina.png"
              alt="App per autodemolizioni Piazzale: etichette, foto e scaffali dal telefono"
              width={COPERTINA.width}
              height={COPERTINA.height}
              className="h-auto w-full rounded-md border border-hair"
              unoptimized
            />
          </div>
          <ul className="mt-10 grid gap-px overflow-hidden rounded-md border border-hair bg-hair md:grid-cols-2">
            {USI.map(([titolo, testo]) => (
              <li key={titolo} className="bg-label p-6 md:p-8">
                <h3 className="text-[21px] font-bold leading-tight">{titolo}</h3>
                <p className="mt-2 text-[16px] leading-[1.6] text-ink-2">{testo}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-hair bg-carton">
          <div className="mx-auto max-w-[1240px] px-4 py-12 md:px-8 md:py-16">
            <h2 className="text-[28px] font-bold tracking-[-0.02em] md:text-[34px]">Come si installa l&apos;app per autodemolizioni</h2>
            <ol className="mt-8 grid gap-px overflow-hidden rounded-md border border-hair bg-hair md:grid-cols-2">
              {PASSI.map(([titolo, testo], i) => (
                <li key={titolo} className="bg-label p-6 md:p-8">
                  <span className="code text-[17px] font-semibold text-band">{i + 1}</span>
                  <h3 className="mt-2 text-[21px] font-bold leading-tight">{titolo}</h3>
                  <p className="mt-2 text-[16px] leading-[1.6] text-ink-2">{testo}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-[16px] leading-[1.6] text-ink-2">
              Vuoi sapere cosa controlla Android prima di installare?{" "}
              <a
                href="https://support.google.com/android/answer/2812853?hl=it"
                target="_blank"
                rel="noopener"
                className="font-semibold text-band underline decoration-band/40 underline-offset-4 hover:decoration-band"
              >
                Google spiega Play Protect qui
              </a>
              .
            </p>
            <h2 id="iphone" className="mt-16 scroll-mt-6 text-[28px] font-bold tracking-[-0.02em] md:text-[34px]">
              Come si installa l&apos;app per autodemolizioni su iPhone
            </h2>
            <p className="mt-3 max-w-[64ch] text-[17px] leading-[1.6] text-ink-2">
              Su iPhone non c&apos;è un file da scaricare: infatti Piazzale si aggiunge dal sito alla schermata Home e da lì si apre come un&apos;app, a tutto schermo e con la sua
              icona. Fotocamera, scansioni e foto dei pezzi funzionano come su Android.
            </p>
            <ol className="mt-8 grid gap-px overflow-hidden rounded-md border border-hair bg-hair md:grid-cols-2">
              {PASSI_IPHONE.map(([titolo, testo], i) => (
                <li key={titolo} className="bg-label p-6 md:p-8">
                  <span className="code text-[17px] font-semibold text-band">{i + 1}</span>
                  <h3 className="mt-2 text-[21px] font-bold leading-tight">{titolo}</h3>
                  <p className="mt-2 text-[16px] leading-[1.6] text-ink-2">{testo}</p>
                </li>
              ))}
            </ol>
            <div className="mt-10 grid gap-6 text-[16px] leading-[1.6] text-ink-2 md:grid-cols-2">

              <p>
                <b className="text-ink">Ti serve internet.</b> L&apos;app lavora sui dati del gestionale online, quindi in piazzale serve il Wi-Fi o la rete dati del telefono.
              </p>
            </div>
            <section id="domande" aria-labelledby="domande-titolo" className="mt-14">
              <h2 id="domande-titolo" className="text-[28px] font-bold tracking-[-0.02em] md:text-[34px]">
                Domande sull&apos;app per autodemolizioni
              </h2>
              <div className="mt-6 divide-y divide-hair-soft rounded-md border border-hair bg-label">
                {DOMANDE.map((q) => (
                  <div key={q.d} className="p-5">
                    <h3 className="text-[19px] font-bold leading-snug">{q.d}</h3>
                    <p className="mt-2 text-[17px] leading-[1.6] text-ink-2">{q.r}</p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[15px] text-ink-3">
                Pagina aggiornata il <time dateTime={AGGIORNATO}>{dataLunga(AGGIORNATO)}</time>
              </p>
            </section>
            <p className="mt-10 text-[16px] text-ink-2">
              Prima vuoi capire cosa fa tutto il resto?{" "}
              <Link href={HOME} className="font-semibold text-band underline">
                Guarda il gestionale per autodemolizioni completo
              </Link>
              .
            </p>
          </div>
        </section>
      </main>
      <Piede />
    </div>
  );
}
