# Piazzale per iPhone e iPad

App iOS gemella di quella Android (`android/`): il gestionale di https://miopiazzale.it a tutto schermo, con quello che una finestra web dentro un'app non fa da sola.

- Progetto Xcode: `ios/Piazzale.xcodeproj` (Swift, UIKit + WKWebView, nessuna libreria esterna, iOS 16.4 o successivo).
- Identificativo `it.lostar.piazzale`, team **LOSTAR SRLS** (`236YG4QFYP`), firma automatica.
- Icona: `node scripts/icone-app.mjs` rifà anche `Assets.xcassets/AppIcon.appiconset/icona-1024.png`.

## Cosa fa oltre al browser

- **Scansiona**: la fotocamera della pagina (getUserMedia) è concessa solo al nostro server, mai il microfono. iOS chiede il permesso la prima volta.
- **Foto dai moduli** (`<input type="file" capture>`): ci pensa iOS (fotocamera, libreria, file).
- **Stampa**: `window.print()` apre la stampa di iOS (AirPrint) con la pagina; vale solo per il nostro server.
- **PDF e file scaricati**: anteprima con Condividi (Salva su File, AirDrop, WhatsApp, Stampa).
- **Link**: dentro l'app solo il nostro server e il pagamento Stripe (`checkout.stripe.com`, `billing.stripe.com`); tutto il resto si apre fuori (Safari, WhatsApp, telefono, mail).
- **Indietro**: scorrere dal bordo sinistro. **Ricarica**: tirare giù la pagina.
- **Senza accesso** si apre la pagina di accesso, non la presentazione del sito (`/?app=1`, e `/scopri` → `/accesso`).
- **Cambia server**: tenere premuta l'icona → «Cambia server», poi inquadrare il QR del server o scrivere l'indirizzo. Si apre da sola anche se il server non risponde.
- **Link delle email** `https://miopiazzale.it/conferma…`: si aprono nell'app (Associated Domains + `public/.well-known/apple-app-site-association`).

## Compilare e provare

Nel simulatore, da Xcode: apri `Piazzale.xcodeproj`, scegli un iPhone, ▶︎. Da terminale:

```bash
cd ios && xcodebuild -project Piazzale.xcodeproj -scheme Piazzale -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -derivedDataPath build/dd build
```

L'indirizzo con cui l'app parte è l'impostazione `PIAZZALE_INDIRIZZO` (predefinito `https://miopiazzale.it`). Per l'anteprima di un ramo o per il gestionale acceso sul Mac:

```bash
xcodebuild … PIAZZALE_INDIRIZZO=https://<anteprima>.vercel.app
```

Solo nella versione Debug è accettato anche `http://127.0.0.1:<porta>` (il simulatore vede il Mac come 127.0.0.1). La versione Release accetta solo https.

Installata sopra una versione con un altro indirizzo, l'app prende quello nuovo da sola.

## Sul proprio iPhone

1. Collega l'iPhone al Mac, sblocca e conferma «Autorizza questo computer».
2. Sull'iPhone: Impostazioni → Privacy e sicurezza → **Modalità sviluppatore** attiva (chiede il riavvio).
3. In Xcode scegli l'iPhone come destinazione e premi ▶︎. Xcode registra il telefono nel team LOSTAR SRLS la prima volta.

## Distribuzione

- **TestFlight** (consigliato per le prove con i clienti): in Xcode Product → Archive → Distribute App → App Store Connect. Prima serve creare l'app su App Store Connect con l'identificativo `it.lostar.piazzale`. Fino a 10.000 tester con un link, senza revisione completa per i tester interni.
- **App Store**: stessa strada, poi «Invia per la revisione». Punti da preparare prima, perché Apple li controlla:
  - *Guideline 4.2* (app che sono solo un sito): le funzioni dell'app (fotocamera per Scansiona, stampa, PDF, link delle email) vanno mostrate nella nota per i revisori, con un account di prova.
  - *Guideline 3.1.1* (pagamenti): l'abbonamento con Stripe dentro l'app può essere contestato. La strada più sicura per la prima revisione è non mostrare prezzi e pagamento nell'app (si paga dal sito).
  - *Guideline 5.1.1(v)*: se ci si registra dall'app, ci dev'essere anche «Elimina account» dentro l'app.
  - Privacy: `PrivacyInfo.xcprivacy` è già nel progetto; su App Store Connect va compilata la scheda «Privacy dell'app» e l'URL dell'informativa.

Prima di ogni nuova versione alza `MARKETING_VERSION` (1.0, 1.1…) e `CURRENT_PROJECT_VERSION` (1, 2, 3…) nel progetto.
