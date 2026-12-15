// Sceglie il ponte eBay: chiavi dell'applicazione di Piazzale nelle variabili del server, altrimenti Simulato. Solo server.
import type { Ponte } from "./contratto";
import { chiaviDalServer } from "./indirizzi";
import { ErroreEbay } from "./payload";
import { creaPonteEbay, type CredEbay } from "./ponte";
import { creaPonteSimulato } from "./simulato";

/** Chiavi di Piazzale (EBAY_AMBIENTE, EBAY_APP_ID, EBAY_CERT_ID, EBAY_RU_NAME) per questa azienda; undefined se mancano. */
export function credenzialiEbay(aziendaId: string): CredEbay | undefined {
  const k = chiaviDalServer(process.env);
  return k ? { aziendaId, ...k } : undefined;
}

/** eBay vero o Sandbox con le chiavi; altrimenti Simulato. */
export async function scegliPonte(aziendaId: string): Promise<Ponte> {
  const cred = credenzialiEbay(aziendaId);
  return cred ? creaPonteEbay(cred) : creaPonteSimulato();
}

/** Messaggio da mostrare all'operatore: solo i nostri testi in italiano, mai il testo grezzo di un errore. */
export function messaggioPerUtente(e: unknown, predefinito = "eBay non risponde. Cosa fare: niente, il gestionale riprova da solo tra poco."): string {
  if (e instanceof ErroreEbay) return e.message;
  console.error("[ebay]", e);
  return predefinito;
}
