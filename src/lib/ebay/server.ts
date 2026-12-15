// Sceglie il ponte eBay: chiavi dell'applicazione di Piazzale nelle variabili del server, altrimenti Simulato. Solo server.
import { contesto } from "@/lib/piattaforma/server";
import { leggiArchivio } from "./archivio";
import { stessoVenditore, type UtenteEbay } from "./cancellazione";
import type { Ponte } from "./contratto";
import { chiaviDalServer } from "./indirizzi";
import { ErroreEbay } from "./payload";
import { creaPonteEbay, scollega, type CredEbay } from "./ponte";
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

/**
 * Avviso di cancellazione account: scollega il conto eBay dalle aziende il cui venditore collegato è quell'utente
 * (token, scelte e nome del venditore via). Restituisce quante. Se una lettura fallisce l'errore sale, così eBay riprova.
 */
export async function togliVenditoreEbay(u: UtenteEbay): Promise<number> {
  const c = await contesto();
  const orgs = await c.adapter.findMany<{ id: string }>({ model: "organization" });
  let tolte = 0;
  for (const o of orgs) {
    const a = await leggiArchivio(o.id);
    if (!stessoVenditore(a.venditore, u)) continue;
    await scollega(o.id);
    tolte++;
  }
  return tolte;
}
