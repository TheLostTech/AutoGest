// Sceglie il ponte eBay: chiavi dell'applicazione di Piazzale nelle variabili del server, altrimenti spento. Solo server.
import { contesto } from "@/lib/piattaforma/server";
import { leggiArchivio } from "./archivio";
import { scorriAPagine, stessoVenditore, type UtenteEbay } from "./cancellazione";
import type { Ponte } from "./contratto";
import { chiaviDalServer } from "./indirizzi";
import { ErroreEbay } from "./payload";
import { creaPonteEbay, scollega, type CredEbay } from "./ponte";

/** Chiavi di Piazzale (EBAY_AMBIENTE, EBAY_APP_ID, EBAY_CERT_ID, EBAY_RU_NAME) per questa azienda; undefined se mancano. */
export function credenzialiEbay(aziendaId: string): CredEbay | undefined {
  const k = chiaviDalServer(process.env);
  return k ? { aziendaId, ...k } : undefined;
}

const NON_ATTIVO = "eBay non è attivo su questo server.";
/** Senza chiavi: nessun annuncio parte e nessuno risulta pubblicato. */
const PONTE_SPENTO: Ponte = {
  allinea: async () => ({ stato: "errore", avvisi: [], errore: NON_ATTIVO }),
  vendite: async () => [],
  stato: async () => ({ modo: "Non attivo", collegato: false }),
};

/** eBay vero o Sandbox con le chiavi; altrimenti spento. */
export async function scegliPonte(aziendaId: string): Promise<Ponte> {
  const cred = credenzialiEbay(aziendaId);
  return cred ? creaPonteEbay(cred) : PONTE_SPENTO;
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
  // Tutte le aziende, a pagine (l'adapter senza limite ne dà solo 100), con le letture di una pagina in parallelo
  const pagine = await scorriAPagine(async (offset, limit) => {
    const orgs = await c.adapter.findMany<{ id: string }>({ model: "organization", limit, offset });
    const trovate = await Promise.all(orgs.map(async (o) => (stessoVenditore((await leggiArchivio(o.id)).venditore, u) ? o.id : null)));
    return orgs.map((o, i) => trovate[i]);
  });
  const daTogliere = pagine.filter((id): id is string => id !== null);
  for (const id of daTogliere) await scollega(id);
  return daTogliere.length;
}
