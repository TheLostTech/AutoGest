import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { Download, Smartphone } from "lucide-react";
import { BRAND } from "@/lib/config";
import { APK, Piede, REGISTRAZIONE, SITO, Testata } from "@/components/sito/Sito";
import "../scopri/scopri.css";

// L'app Android: stessa Piazzale del computer, con fotocamera, foto e stampa dal piazzale.
// Il file è scaricabili/piazzale.apk (firmato con la chiave in ~/.piazzale-android, vedi android/README.md) e lo consegna
// /app/scarica solo a chi è entrato con un'azienda registrata. A ogni versione nuova si aggiornano il file e queste voci.
const APP = { file: APK, versione: "1.0", peso: "2,7 MB", android: "Android 8 o successivo" };

const TITOLO = "Piazzale sul telefono: l'app per Android e iPhone";
const DESCRIZIONE = "Scansioni le etichette con la fotocamera, fotografi i pezzi e stampi le etichette dal piazzale. Stesso account e stessi dati del computer.";

export const metadata: Metadata = {
  metadataBase: new URL(SITO),
  title: `${TITOLO} · ${BRAND.azienda}`,
  description: DESCRIZIONE,
  alternates: { canonical: "/app" },
  openGraph: { type: "website", locale: "it_IT", title: TITOLO, description: DESCRIZIONE, url: "/app", siteName: BRAND.azienda },
};

const PASSI = [
  ["Scarica il file", "Dal telefono tocca «Scarica l'app per Android» e accedi con l'account della tua azienda. Quando lo scarico finisce, apri il file dalla notifica o dalla cartella Download."],
  ["Consenti l'installazione", "Android chiede di consentire le installazioni dall'app con cui l'hai aperto (per esempio Chrome): tocca Impostazioni, attiva «Consenti da questa fonte» e torna indietro."],
  ["Installa", "Tocca Installa. Se compare Google Play Protect, tocca «Altri dettagli» e poi «Installa comunque»: l'app non è ancora sul Play Store."],
  ["Entra", "Apri Piazzale e accedi con lo stesso account che usi sul computer."],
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

  return (
    <div className="min-h-dvh bg-ground text-ink">
      <Testata />
      <main id="contenuto">
        <section className="border-b border-hair">
          <div className="mx-auto grid max-w-[1240px] gap-10 px-4 pb-14 pt-16 md:grid-cols-[1.4fr_1fr] md:items-center md:px-8 md:pb-20 md:pt-24">
            <div>
              <h1 className="scopri-titolo max-w-[14ch] text-balance">Piazzale sul telefono.</h1>
              <p className="mt-6 max-w-[56ch] text-[18px] leading-[1.6] text-ink-2 md:text-[20px]">
                L&apos;app porta in piazzale quello che fai al computer: scansioni le etichette con la fotocamera, fotografi i pezzi mentre li smonti e stampi le
                etichette. Account, dati e abbonamento sono gli stessi. Funziona su Android e su iPhone.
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
                <b className="text-ink">L&apos;app si scarica dopo aver registrato la tua azienda.</b> Se hai già un account, tocca il pulsante: ti chiediamo di
                accedere e poi lo scarico parte da solo. Se non ce l&apos;hai,{" "}
                <a href={REGISTRAZIONE} className="font-semibold text-band underline">
                  registra l&apos;azienda
                </a>
                .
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
          <h2 className="text-[28px] font-bold tracking-[-0.02em] md:text-[34px]">Come si installa su Android</h2>
          <ol className="mt-8 grid gap-px overflow-hidden rounded-md border border-hair bg-hair md:grid-cols-2">
            {PASSI.map(([titolo, testo], i) => (
              <li key={titolo} className="bg-label p-6 md:p-8">
                <span className="code text-[17px] font-semibold text-band">{i + 1}</span>
                <h3 className="mt-2 text-[21px] font-bold leading-tight">{titolo}</h3>
                <p className="mt-2 text-[16px] leading-[1.6] text-ink-2">{testo}</p>
              </li>
            ))}
          </ol>
          <h2 id="iphone" className="mt-16 scroll-mt-6 text-[28px] font-bold tracking-[-0.02em] md:text-[34px]">
            Come si installa su iPhone
          </h2>
          <p className="mt-3 max-w-[64ch] text-[17px] leading-[1.6] text-ink-2">
            Su iPhone non c&apos;è un file da scaricare: Piazzale si aggiunge dal sito alla schermata Home e da lì si apre come un&apos;app, a tutto schermo e con la sua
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
              <b className="text-ink">Ti serve internet.</b> L&apos;app lavora sui dati del gestionale online: in piazzale serve il Wi-Fi o la rete dati del telefono.
            </p>
          </div>
          <p className="mt-10 text-[16px] text-ink-2">
            Non conosci ancora Piazzale?{" "}
            <Link href="/scopri" className="font-semibold text-band underline">
              Guarda cosa fa
            </Link>
            .
          </p>
        </section>
      </main>
      <Piede />
    </div>
  );
}
