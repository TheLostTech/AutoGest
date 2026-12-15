// Ponte eBay: chiamate vere alle API di eBay Italia, sul vero eBay.it o sulla Sandbox di prova, secondo le chiavi
// dell'applicazione eBay di Piazzale (indirizzi.ts, variabili del server). Solo server.
//
// Collegamento (OAuth "authorization code grant"): il responsabile tocca "Collega account eBay", accede a eBay
// con l'account venditore dell'azienda e acconsente; eBay rimanda all'indirizzo collegato al RuName:
//   https://miopiazzale.it/api/ebay/ritorno (in produzione; sull'anteprima l'indirizzo dell'anteprima)
// (va scritto nel portale eBay Developers, sotto "User Tokens" → RuName → "auth accepted URL" e "auth declined URL").
// I token restano cifrati in ebay.json (archivio.ts); il browser vede solo lo StatoPonte.
//
// Forme e indirizzi verificati sulle specifiche ufficiali OpenAPI (vedi payload.ts). I punti marcati
// "da verificare in sandbox" non si possono provare senza un conto di prova.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { deposito } from "@/lib/deposito";
import path from "node:path";
import { cifra, decifra } from "@/lib/cifratura";
import type { EsitoAllinea, Ponte, RichiestaAllinea, SpedizioneEbay, StatoPonte, VenditaEbay } from "./contratto";
import {
  ALBERO_CATEGORIE, aspettiPerEbay, CATEGORIA_DA_SCRIVERE, categoriaFresca, categoriaRifiutata, controllaAspetti, daCreare, ErroreEbay, fileFoto,
  filtraConsegnate, INDIRIZZO_PROVA, inizioVendite, inventoryItemBody, LINGUA, magazzinoBody, MARKETPLACE,
  NOMI_POLITICHE, nomiCompat, nonAderente, offerBody, offerUpdateBody, politicaPagamentoBody, politicaResoBody, politicaSpedizioneBody,
  rinominaCompat, statoDaOfferta, traduciErrore, urlConsenso, veicoliEbay, venditeDaOrdini,
  type IndirizzoMagazzino, type MetaAspetti, type NomiCompat, type OffertaEbay, type Opzione, type OpzioniEbay, type OrdineEbay, type VeicoloEbay,
} from "./payload";
import type { CodiceCollegamento } from "./codici";
import { aggiornaArchivio, leggiArchivio, type ArchivioEbay, type RuoloPolitica } from "./archivio";
import { indirizziEbay, type ChiaviEbay } from "./indirizzi";
import { venditoreDaGetUser } from "./cancellazione";
import { impronta, nuovoConto } from "./conto";

export interface CredEbay extends ChiaviEbay { aziendaId: string }

/** Indirizzi di eBay per l'ambiente delle chiavi (vero eBay.it o Sandbox). */
const ind = (c: CredEbay) => indirizziEbay(c.ambiente);
const SITO_IT = "101";
const LIVELLO_TRADING = "1451"; // X-EBAY-API-COMPATIBILITY-LEVEL: versione recente della Trading API

const SCOPE_UTENTE = [
  "https://api.ebay.com/oauth/api_scope",
  "https://api.ebay.com/oauth/api_scope/sell.inventory",
  "https://api.ebay.com/oauth/api_scope/sell.account",
  "https://api.ebay.com/oauth/api_scope/sell.fulfillment",
];
const SCOPE_APP = ["https://api.ebay.com/oauth/api_scope"];
const MARGINE_TOKEN = 5 * 60_000; // si rinnova quando mancano meno di 5 minuti
const DURATA_STATE = 10 * 60_000;

const NON_COLLEGATO = "Il conto eBay non è collegato. Cosa fare: in Impostazioni → Collegamenti tocca «Collega account eBay».";
const RICOLLEGA = "Il collegamento salvato con eBay non si può più leggere sul server. Cosa fare: collega di nuovo l'account eBay (Impostazioni → Collegamenti, «Collega account eBay»).";
const IMPREVISTO ="Errore imprevisto nel collegamento con eBay. Cosa fare: niente, il gestionale riprova da solo tra poco.";

// ── HTTP ──
interface Risposta { status: number; corpo: unknown; headers: Headers }

/** fetch verso eBay: gli errori diventano ErroreEbay in italiano; il testo grezzo va solo nel registro del server. */
async function http(url: string, init: RequestInit, cosa: string, ammessi: number[] = []): Promise<Risposta> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(30_000) });
  } catch (e) {
    const t = traduciErrore(0, e instanceof Error ? e.message : String(e));
    console.error(`[ebay] ${cosa}: ${t.log}`);
    throw new ErroreEbay(t.messaggio, t.log);
  }
  const testo = await res.text();
  let corpo: unknown = testo;
  try {
    corpo = testo ? JSON.parse(testo) : undefined;
  } catch {
    // risposta non JSON (es. XML della Trading API)
  }
  if (!res.ok && !ammessi.includes(res.status)) {
    const t = traduciErrore(res.status, corpo);
    console.error(`[ebay] ${cosa}: ${t.log}`);
    throw new ErroreEbay(t.messaggio, t.log, res.status, corpo);
  }
  const avvisi = (corpo as { warnings?: unknown[] } | undefined)?.warnings;
  if (Array.isArray(avvisi) && avvisi.length) console.warn(`[ebay] ${cosa}: avvisi di eBay ${JSON.stringify(avvisi).slice(0, 800)}`);
  return { status: res.status, corpo, headers: res.headers };
}

const form = (v: Record<string, string>) => Object.entries(v).map(([k, x]) => `${k}=${encodeURIComponent(x)}`).join("&");
const basic = (c: CredEbay) => `Basic ${Buffer.from(`${c.appId}:${c.certId}`).toString("base64")}`;

// ── Token ──
interface RispostaToken { access_token?: string; expires_in?: number; refresh_token?: string; refresh_token_expires_in?: number }

async function chiediToken(c: CredEbay, corpo: Record<string, string>, cosa: string): Promise<RispostaToken> {
  const r = await http(ind(c).token, { method: "POST", headers: { Authorization: basic(c), "Content-Type": "application/x-www-form-urlencoded" }, body: form(corpo) }, cosa);
  const t = r.corpo as RispostaToken;
  if (!t?.access_token) throw new ErroreEbay("eBay non ha dato il permesso di accesso. Cosa fare: in Impostazioni → Collegamenti tocca «Collega account eBay».", "risposta token senza access_token");
  return t;
}

const traMs = (s: number | undefined, predefinito: number) => new Date(Date.now() + (s ?? predefinito) * 1000).toISOString();

// Un rinnovo alla volta per azienda: i token di un'azienda non passano mai a un'altra
const rinnovi = new Map<string, Promise<string>>();

async function rinnova(c: CredEbay): Promise<string> {
  const a = await leggiArchivio(c.aziendaId);
  if (!a.token || a.conto !== c.appId) throw new ErroreEbay(NON_COLLEGATO);
  if (Date.parse(a.token.refreshScade) <= Date.now()) {
    throw new ErroreEbay("Il collegamento con eBay è scaduto (dura circa 18 mesi). Cosa fare: in Impostazioni → Collegamenti tocca «Collega account eBay».");
  }
  let refresh: string;
  try {
    refresh = (await decifra(a.token.refresh)).toString("utf8");
  } catch {
    // Chiave di cifratura cambiata: il permesso salvato non si legge più
    throw new ErroreEbay(RICOLLEGA, "refresh token illeggibile (chiave cambiata)");
  }
  const t = await chiediToken(c, { grant_type: "refresh_token", refresh_token: refresh, scope: SCOPE_UTENTE.join(" ") }, "rinnovo del token");
  const access = await cifra(Buffer.from(t.access_token!, "utf8"));
  await aggiornaArchivio(c.aziendaId, (x) => {
    if (x.token) x.token = { ...x.token, access, scade: traMs(t.expires_in, 7200) };
  });
  return t.access_token!;
}

/** Token del conto collegato; si rinnova da solo quando mancano meno di 5 minuti (o se `forza`). */
async function tokenUtente(c: CredEbay, forza = false): Promise<string> {
  const a = await leggiArchivio(c.aziendaId);
  if (!a.token || a.conto !== c.appId) throw new ErroreEbay(NON_COLLEGATO);
  if (!forza && Date.parse(a.token.scade) - Date.now() > MARGINE_TOKEN) {
    try {
      return (await decifra(a.token.access)).toString("utf8");
    } catch {
      // token illeggibile (chiave cambiata): si prova a rinnovarlo
    }
  }
  let r = rinnovi.get(c.aziendaId);
  if (!r) {
    r = rinnova(c).finally(() => rinnovi.delete(c.aziendaId));
    rinnovi.set(c.aziendaId, r);
  }
  return r;
}

const tokenApp = new Map<string, { token: string; scade: number; conto: string }>();

/** Token dell'applicazione (client credentials) per la Taxonomy API. Solo in memoria. */
async function tokenApplicazione(c: CredEbay): Promise<string> {
  const gia = tokenApp.get(c.aziendaId);
  if (gia && gia.conto === c.appId && gia.scade - Date.now() > MARGINE_TOKEN) return gia.token;
  const t = await chiediToken(c, { grant_type: "client_credentials", scope: SCOPE_APP.join(" ") }, "token dell'applicazione");
  tokenApp.set(c.aziendaId, { token: t.access_token!, scade: Date.now() + (t.expires_in ?? 7200) * 1000, conto: c.appId });
  return t.access_token!;
}

// ── Chiamate alle API REST ──
interface Opz { corpo?: unknown; ammessi?: number[]; base?: string }

/** API "Sell" con il token del conto; con 401 rinnova il token una volta e riprova. */
async function sell(c: CredEbay, metodo: string, percorso: string, cosa: string, o: Opz = {}): Promise<Risposta> {
  const prova = async (token: string) => {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`, Accept: "application/json", "Accept-Language": LINGUA, "X-EBAY-C-MARKETPLACE-ID": MARKETPLACE,
    };
    if (o.corpo !== undefined) {
      headers["Content-Type"] = "application/json";
      headers["Content-Language"] = LINGUA;
    }
    return http(`${o.base ?? ind(c).api}${percorso}`, { method: metodo, headers, body: o.corpo === undefined ? undefined : JSON.stringify(o.corpo) }, cosa, [401, ...(o.ammessi ?? [])]);
  };
  let r = await prova(await tokenUtente(c));
  if (r.status === 401) r = await prova(await tokenUtente(c, true));
  if (r.status === 401) {
    const t = traduciErrore(401, r.corpo);
    console.error(`[ebay] ${cosa}: ${t.log}`);
    throw new ErroreEbay(t.messaggio, t.log, 401, r.corpo);
  }
  return r;
}

async function tassonomia(c: CredEbay, percorso: string, cosa: string): Promise<unknown> {
  const r = await http(`${ind(c).api}/commerce/taxonomy/v1/category_tree/${ALBERO_CATEGORIE}${percorso}`, {
    headers: { Authorization: `Bearer ${await tokenApplicazione(c)}`, Accept: "application/json", "Accept-Language": LINGUA },
  }, cosa);
  return r.corpo;
}

const enc = encodeURIComponent;

// ── Politiche e magazzino ──
async function leggiOpzioni(c: CredEbay, tollera = false): Promise<OpzioniEbay> {
  const leggi = async <T>(percorso: string, cosa: string, prendi: (x: unknown) => T[]): Promise<T[]> => {
    try {
      return prendi((await sell(c, "GET", percorso, cosa)).corpo);
    } catch (e) {
      // Solo il conto senza adesione alle politiche vale come "nessuna politica"; gli altri errori (5xx, 401…) restano errori
      if (tollera && e instanceof ErroreEbay && nonAderente(e.corpo)) return [];
      throw e;
    }
  };
  const q = `?marketplace_id=${MARKETPLACE}`;
  const [spedizione, pagamento, reso, magazzini] = await Promise.all([
    leggi(`/sell/account/v1/fulfillment_policy${q}`, "politiche di spedizione", (x) =>
      ((x as { fulfillmentPolicies?: { fulfillmentPolicyId: string; name: string; localPickup?: boolean }[] })?.fulfillmentPolicies ?? [])
        .map((p) => ({ id: p.fulfillmentPolicyId, nome: p.name, ritiro: !!p.localPickup }))),
    leggi(`/sell/account/v1/payment_policy${q}`, "politiche di pagamento", (x) =>
      ((x as { paymentPolicies?: { paymentPolicyId: string; name: string }[] })?.paymentPolicies ?? []).map((p) => ({ id: p.paymentPolicyId, nome: p.name }))),
    leggi(`/sell/account/v1/return_policy${q}`, "politiche di reso", (x) =>
      ((x as { returnPolicies?: { returnPolicyId: string; name: string }[] })?.returnPolicies ?? []).map((p) => ({ id: p.returnPolicyId, nome: p.name }))),
    leggi(`/sell/inventory/v1/location?limit=100`, "magazzini", (x) =>
      ((x as { locations?: { merchantLocationKey: string; name?: string; merchantLocationStatus?: string }[] })?.locations ?? [])
        .filter((l) => l.merchantLocationStatus !== "DISABLED").map((l) => ({ id: l.merchantLocationKey, nome: l.name || l.merchantLocationKey }))),
  ]);
  return { spedizione, pagamento, reso, magazzini };
}

/** POST di creazione; "esiste già" (nome politica 20418, magazzino 25803) non è un errore. */
async function crea(c: CredEbay, percorso: string, cosa: string, corpo: object): Promise<void> {
  try {
    await sell(c, "POST", percorso, cosa, { corpo });
  } catch (e) {
    if (e instanceof ErroreEbay && (e.codici.includes(20418) || e.codici.includes(25803))) return;
    throw e;
  }
}

/**
 * Solo Sandbox: crea quello che manca sul conto di prova, una voce per volta (pagamento, reso, ognuna delle
 * tre spedizioni, magazzino). Sul vero eBay.it non si chiama mai (prepara).
 */
async function creaPredefiniti(c: CredEbay, o: OpzioniEbay, a: ArchivioEbay): Promise<boolean> {
  const m = daCreare(o, { ...a.politiche, magazzino: a.magazzino });
  const politiche = m.pagamento || m.reso || m.spedizione.length > 0;
  if (!politiche && !m.magazzino) return false;
  if (politiche) {
    // Da verificare in sandbox: l'adesione (SELLING_POLICY_MANAGEMENT) può richiedere qualche minuto; 400 e 409 = già aderito
    await aderisci(c);
  }
  if (m.pagamento) await crea(c, "/sell/account/v1/payment_policy", "politica di pagamento", politicaPagamentoBody());
  if (m.reso) await crea(c, "/sell/account/v1/return_policy", "politica di reso", politicaResoBody());
  for (const t of m.spedizione) await crea(c, "/sell/account/v1/fulfillment_policy", `politica «${NOMI_POLITICHE[t]}»`, politicaSpedizioneBody(t));
  if (m.magazzino) await crea(c, "/sell/inventory/v1/location/sede", "magazzino", magazzinoBody(INDIRIZZO_PROVA));
  return true;
}

function scegli(o: OpzioniEbay, a: ArchivioEbay): Pick<ArchivioEbay, "politiche" | "magazzino"> {
  const valida = (lista: Opzione[], s?: { id: string }) => (s ? lista.find((x) => x.id === s.id) : undefined);
  const perNome = (lista: Opzione[], nome: string) => lista.find((x) => x.nome.trim().toLowerCase() === nome.toLowerCase());
  const togli = (x?: Opzione) => (x ? { id: x.id, nome: x.nome } : undefined);
  const corriere = valida(o.spedizione, a.politiche.corriere) ?? perNome(o.spedizione, NOMI_POLITICHE.corriere) ?? o.spedizione.find((x) => !x.ritiro) ?? o.spedizione[0];
  return {
    politiche: {
      pagamento: togli(valida(o.pagamento, a.politiche.pagamento) ?? o.pagamento[0]),
      reso: togli(valida(o.reso, a.politiche.reso) ?? o.reso[0]),
      corriere: togli(corriere),
      voluminoso: togli(valida(o.spedizione, a.politiche.voluminoso) ?? perNome(o.spedizione, NOMI_POLITICHE.voluminoso) ?? corriere),
      ritiro: togli(valida(o.spedizione, a.politiche.ritiro) ?? perNome(o.spedizione, NOMI_POLITICHE.ritiro) ?? o.spedizione.find((x) => x.ritiro)),
    },
    magazzino: togli(valida(o.magazzini, a.magazzino) ?? o.magazzini.find((x) => x.id === "sede") ?? o.magazzini[0]),
  };
}

/** Adesione alle politiche aziendali di eBay (SELLING_POLICY_MANAGEMENT): 400 e 409 = già aderito. Non crea politiche. */
async function aderisci(c: CredEbay): Promise<void> {
  await sell(c, "POST", "/sell/account/v1/program/opt_in", "adesione alle politiche", { corpo: { programType: "SELLING_POLICY_MANAGEMENT" }, ammessi: [400, 409] });
}

/**
 * Legge politiche e magazzini e sceglie quelli di serie dove non c'è una scelta.
 * Sandbox: crea quello che manca sul conto di prova. eBay vero: non crea niente di inventato; se il conto non
 * ha aderito alle politiche aziendali, aderisce e rilegge. Le regole mancanti le crea il venditore su eBay.
 */
async function prepara(c: CredEbay): Promise<void> {
  let o = await leggiOpzioni(c, true);
  const a = await leggiArchivio(c.aziendaId);
  if (c.ambiente === "produzione") {
    if (!o.pagamento.length && !o.reso.length && !o.spedizione.length) {
      await aderisci(c);
      o = await leggiOpzioni(c, true);
    }
  } else if (await creaPredefiniti(c, o, a)) o = await leggiOpzioni(c);
  const s = scegli(o, a);
  await aggiornaArchivio(c.aziendaId, (x) => {
    x.politiche = s.politiche;
    x.magazzino = s.magazzino;
  });
}

// ── "Esaurito": annunci a zero pezzi restano attivi (Trading API, SetUserPreferences) ──
async function attivaEsaurito(c: CredEbay): Promise<void> {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<SetUserPreferencesRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <OutOfStockControlPreference>true</OutOfStockControlPreference>
</SetUserPreferencesRequest>`;
  const r = await http(ind(c).trading, {
    method: "POST",
    headers: {
      "Content-Type": "text/xml", "X-EBAY-API-SITEID": SITO_IT, "X-EBAY-API-COMPATIBILITY-LEVEL": LIVELLO_TRADING,
      "X-EBAY-API-CALL-NAME": "SetUserPreferences", "X-EBAY-API-IAF-TOKEN": await tokenUtente(c),
    },
    body: xml,
  }, "attivazione di «esaurito»");
  const testo = String(r.corpo ?? "");
  const ack = testo.match(/<Ack>(\w+)<\/Ack>/)?.[1];
  if (ack !== "Success" && ack !== "Warning") {
    const codice = testo.match(/<ErrorCode>(\d+)<\/ErrorCode>/)?.[1];
    const log = `SetUserPreferences ${ack} [${codice}] ${testo.match(/<LongMessage>([^<]*)<\/LongMessage>/)?.[1] ?? ""}`;
    console.error(`[ebay] ${log}`);
    throw new ErroreEbay(`eBay non ha attivato «esaurito»${codice ? ` (codice ${codice})` : ""}. Cosa fare: in Impostazioni → Collegamenti tocca di nuovo «Collega account eBay».`, log);
  }
  await aggiornaArchivio(c.aziendaId, (x) => {
    x.esauritoAttivo = true;
  });
}

/** Chi è il venditore collegato (Trading API, GetUser): serve a riconoscerlo negli avvisi di cancellazione account. */
async function leggiVenditore(c: CredEbay): Promise<void> {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<GetUserRequest xmlns="urn:ebay:apis:eBLBaseComponents"></GetUserRequest>`;
  const r = await http(ind(c).trading, {
    method: "POST",
    headers: {
      "Content-Type": "text/xml", "X-EBAY-API-SITEID": SITO_IT, "X-EBAY-API-COMPATIBILITY-LEVEL": LIVELLO_TRADING,
      "X-EBAY-API-CALL-NAME": "GetUser", "X-EBAY-API-IAF-TOKEN": await tokenUtente(c),
    },
    body: xml,
  }, "lettura del venditore");
  const v = venditoreDaGetUser(r.corpo);
  if (!v) throw new Error("GetUser senza UserID");
  await aggiornaArchivio(c.aziendaId, (x) => {
    x.venditore = v;
  });
}

// ── Collegamento ──
/** Indirizzo della pagina di consenso di eBay, con un `state` casuale salvato per 10 minuti. */
export async function avviaCollegamento(c: CredEbay, userId: string): Promise<string> {
  const state = randomBytes(24).toString("base64url");
  await aggiornaArchivio(c.aziendaId, (x) => {
    x.state = { valore: state, userId, scade: new Date(Date.now() + DURATA_STATE).toISOString() };
  });
  return urlConsenso(ind(c).consenso, c.appId, c.ruName, SCOPE_UTENTE, state);
}

const uguali = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Ritorno dal consenso: controlla lo state, scambia il codice, salva i token cifrati, attiva "esaurito",
 * legge (o crea, in Sandbox) politiche e magazzino. Restituisce un messaggio in italiano se qualcosa non va.
 */
export async function completaCollegamento(c: CredEbay, userId: string, code: string, state: string): Promise<{ ok: true } | { ok: false; codice: CodiceCollegamento }> {
  // Senza codice (consenso rifiutato su eBay) non si scambia niente: basta dirlo
  if (!code) return { ok: false, codice: "rifiutato" };
  // Lo state si consuma solo dopo un confronto riuscito: un tentativo sbagliato (altro utente, valore diverso)
  // non deve poterlo bruciare. Confronto e consumo stanno nello stesso aggiornamento, quindi un solo uso.
  const valido = await aggiornaArchivio(c.aziendaId, (x) => {
    const s = x.state;
    if (!s || !state || s.userId !== userId || Date.parse(s.scade) < Date.now() || !uguali(s.valore, state)) return false;
    delete x.state;
    return true;
  });
  if (!valido) return { ok: false, codice: "stato" };
  // Il codice nell'indirizzo dice solo a che passo si è fermato; il dettaglio va in archivio.errore (StatoPonte.errore)
  let passo: CodiceCollegamento = "token";
  try {
    const t = await chiediToken(c, { grant_type: "authorization_code", code, redirect_uri: c.ruName }, "scambio del codice");
    if (!t.refresh_token) throw new ErroreEbay("eBay non ha dato il permesso di rinnovo. Cosa fare: tocca di nuovo «Collega account eBay».", "risposta senza refresh_token");
    const access = await cifra(Buffer.from(t.access_token!, "utf8"));
    const refresh = await cifra(Buffer.from(t.refresh_token, "utf8"));
    await aggiornaArchivio(c.aziendaId, (x) => {
      nuovoConto(x, c.appId);
      x.token = { access, scade: traMs(t.expires_in, 7200), refresh, refreshScade: traMs(t.refresh_token_expires_in, 47_304_000) };
      x.esauritoAttivo = false;
      delete x.errore;
    });
    // Se non si legge, il collegamento vale lo stesso: si riprova al prossimo «Ricollega»
    await leggiVenditore(c).catch((e) => console.error("[ebay] lettura del venditore non riuscita", e instanceof Error ? e.message : e));
    passo = "esaurito";
    await attivaEsaurito(c);
    passo = "politiche";
    await prepara(c);
    return { ok: true };
  } catch (e) {
    const noto = e instanceof ErroreEbay;
    if (!noto) console.error("[ebay] collegamento", e);
    await aggiornaArchivio(c.aziendaId, (x) => {
      x.errore = noto ? e.message : IMPREVISTO;
    });
    return { ok: false, codice: noto ? passo : "imprevisto" };
  }
}

/** Scollega il conto: toglie token e scelte (l'annuncio già su eBay resta lì). */
export async function scollega(aziendaId: string): Promise<void> {
  await aggiornaArchivio(aziendaId, (x) => {
    delete x.token;
    delete x.conto;
    delete x.venditore;
    delete x.state;
    delete x.errore;
    x.esauritoAttivo = undefined;
    x.politiche = {};
    delete x.magazzino;
  });
}

/** Politiche e magazzini del conto, con le scelte attuali (per la pagina Collegamenti). Nessun segreto. */
export async function politicheConScelte(c: CredEbay): Promise<{ opzioni: OpzioniEbay; scelte: ArchivioEbay["politiche"]; magazzino?: { id: string; nome: string } }> {
  const opzioni = await leggiOpzioni(c);
  const a = await leggiArchivio(c.aziendaId);
  return { opzioni, scelte: a.politiche, magazzino: a.magazzino };
}

const RUOLI: RuoloPolitica[] = ["pagamento", "reso", "corriere", "voluminoso", "ritiro"];

/** Salva le scelte: ogni id deve esistere tra le politiche del conto, del tipo giusto. */
export async function salvaScelte(c: CredEbay, b: unknown): Promise<{ ok: true } | { ok: false; messaggio: string }> {
  if (typeof b !== "object" || b === null) return { ok: false, messaggio: "Scelte non valide" };
  const v = b as Record<string, unknown>;
  const o = await leggiOpzioni(c);
  const lista = (r: RuoloPolitica) => (r === "pagamento" ? o.pagamento : r === "reso" ? o.reso : o.spedizione);
  const politiche: ArchivioEbay["politiche"] = {};
  for (const r of RUOLI) {
    if (v[r] === undefined || v[r] === "") continue;
    const x = lista(r).find((p) => p.id === v[r]);
    if (!x) return { ok: false, messaggio: "Una politica scelta non esiste più su eBay: ricarica la pagina." };
    politiche[r] = { id: x.id, nome: x.nome };
  }
  let magazzino: { id: string; nome: string } | undefined;
  if (typeof v.magazzino === "string" && v.magazzino) {
    const m = o.magazzini.find((x) => x.id === v.magazzino);
    if (!m) return { ok: false, messaggio: "Il magazzino scelto non esiste più su eBay: ricarica la pagina." };
    magazzino = { id: m.id, nome: m.nome };
  }
  await aggiornaArchivio(c.aziendaId, (x) => {
    x.politiche = { ...x.politiche, ...politiche };
    if (magazzino) x.magazzino = magazzino;
  });
  return { ok: true };
}

/** Crea il magazzino «sede» sul conto con l'indirizzo scritto dal responsabile ("esiste già" non è un errore), poi rilegge. */
export async function creaMagazzino(c: CredEbay, i: IndirizzoMagazzino): Promise<void> {
  await crea(c, "/sell/inventory/v1/location/sede", "magazzino", magazzinoBody(i));
  await prepara(c);
}

// ── Allineamento di un annuncio ──
async function offertaPer(c: CredEbay, sku: string): Promise<OffertaEbay & { format?: string; marketplaceId?: string } | undefined> {
  // Senza offerte eBay risponde 404, oppure con gli errori 25713 (offerta non disponibile) o 25702 (SKU sconosciuto):
  // tutti valgono come "nessuna offerta". Da verificare in sandbox: con quale stato HTTP arrivano 25713 e 25702.
  let r: Risposta;
  try {
    r = await sell(c, "GET", `/sell/inventory/v1/offer?sku=${enc(sku)}`, "lettura dell'offerta", { ammessi: [404] });
  } catch (e) {
    if (e instanceof ErroreEbay && (e.codici.includes(25713) || e.codici.includes(25702))) return undefined;
    throw e;
  }
  if (r.status === 404) return undefined;
  const offerte = ((r.corpo as { offers?: (OffertaEbay & { format?: string; marketplaceId?: string })[] })?.offers ?? []);
  return offerte.find((x) => x.format === "FIXED_PRICE" && x.marketplaceId === MARKETPLACE) ?? offerte.find((x) => x.format === "FIXED_PRICE");
}

async function categoriaPer(c: CredEbay, r: RichiestaAllinea, a: ArchivioEbay): Promise<{ id: string; nome?: string }> {
  if (r.categoriaId) return { id: r.categoriaId, nome: Object.values(a.categorie).find((x) => x.id === r.categoriaId)?.nome };
  const q = r.categoriaQuery.trim();
  if (!q) throw new ErroreEbay(`Manca la parola per cercare la categoria eBay. Cosa fare: ${CATEGORIA_DA_SCRIVERE}`);
  const chiave = q.toLowerCase();
  const gia = a.categorie[chiave];
  if (gia && categoriaFresca(gia, Date.now())) return { id: gia.id, nome: gia.nome };
  const corpo = (await tassonomia(c, `/get_category_suggestions?q=${enc(q)}`, "ricerca della categoria")) as { categorySuggestions?: { category?: { categoryId?: string; categoryName?: string } }[] };
  const cat = corpo?.categorySuggestions?.find((s) => s.category?.categoryId)?.category;
  if (!cat?.categoryId) throw new ErroreEbay(`eBay non trova una categoria per «${q.slice(0, 60)}». Cosa fare: ${CATEGORIA_DA_SCRIVERE}`);
  const trovata = { id: cat.categoryId, nome: cat.categoryName ?? cat.categoryId };
  await aggiornaArchivio(c.aziendaId, (x) => {
    x.categorie[chiave] = { ...trovata, at: new Date().toISOString() };
  });
  return trovata;
}

/** eBay ha rifiutato la categoria: si toglie dalla cache, così alla prossima ricerca si chiede di nuovo a eBay. */
async function dimenticaCategoria(aziendaId: string, id: string): Promise<void> {
  await aggiornaArchivio(aziendaId, (x) => {
    for (const [k, v] of Object.entries(x.categorie)) if (v.id === id) delete x.categorie[k];
  });
}

const GIORNO = 24 * 3600_000;
const cacheAspetti = new Map<string, { meta: MetaAspetti; at: number }>();

async function aspettiCategoria(c: CredEbay, categoria: string): Promise<MetaAspetti> {
  const x = cacheAspetti.get(categoria);
  if (x && Date.now() - x.at < GIORNO) return x.meta;
  const meta = (await tassonomia(c, `/get_item_aspects_for_category?category_id=${enc(categoria)}`, "caratteristiche della categoria")) as MetaAspetti;
  cacheAspetti.set(categoria, { meta, at: Date.now() });
  return meta;
}

/** Carica su eBay (createImageFromFile) le foto non ancora caricate; una volta per file. */
async function caricaFoto(c: CredEbay, foto: string[], a: ArchivioEbay, avvisi: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const url of foto.slice(0, 24)) {
    const gia = a.foto[url];
    if (gia && (!gia.scade || Date.parse(gia.scade) - Date.now() > GIORNO)) {
      out.push(gia.url);
      continue;
    }
    const f = fileFoto(url);
    if (!f) {
      avvisi.push("Una foto non è del gestionale e non è stata mandata a eBay.");
      continue;
    }
    let dati: Buffer | null;
    try {
      dati =
        f.cartella === "foto"
          ? await deposito().leggiFile(c.aziendaId, "foto", f.nome)
          : await readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", f.nome));
    } catch {
      dati = null;
    }
    if (!dati) {
      avvisi.push("Una foto non si trova più sul server e non è stata mandata a eBay.");
      continue;
    }
    const caricata = await caricaUna(c, dati, f.tipo, path.basename(f.nome));
    out.push(caricata.url);
    await aggiornaArchivio(c.aziendaId, (x) => {
      x.foto[url] = caricata;
    });
  }
  return out;
}

/** POST multipart con il campo "image"; eBay risponde 201 con imageUrl (e l'id nell'header Location). */
async function caricaUna(c: CredEbay, dati: Buffer, tipo: string, nome: string): Promise<{ url: string; scade?: string }> {
  const prova = async (token: string) => {
    const fd = new FormData();
    fd.append("image", new Blob([new Uint8Array(dati)], { type: tipo }), nome);
    // Content-Type multipart/form-data con il boundary lo mette fetch
    return http(`${ind(c).media}/image/create_image_from_file`, { method: "POST", headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, body: fd }, "caricamento di una foto", [401]);
  };
  let r = await prova(await tokenUtente(c));
  if (r.status === 401) r = await prova(await tokenUtente(c, true));
  if (r.status === 401) {
    const t = traduciErrore(401, r.corpo);
    console.error(`[ebay] caricamento di una foto: ${t.log}`);
    throw new ErroreEbay(t.messaggio, t.log, 401, r.corpo);
  }
  let img = r.corpo as { imageUrl?: string; expirationDate?: string } | undefined;
  if (!img?.imageUrl) {
    // Da verificare in sandbox: se il corpo è vuoto, l'URL si legge con getImage dall'id nell'header Location
    const id = r.headers.get("location")?.split("/").pop();
    if (id) img = (await sell(c, "GET", `/image/${enc(id)}`, "lettura di una foto", { base: ind(c).media })).corpo as typeof img;
  }
  if (!img?.imageUrl) throw new ErroreEbay("eBay non ha restituito l'indirizzo di una foto. Cosa fare: niente, il gestionale riprova da solo tra poco.");
  return { url: img.imageUrl, scade: img.expirationDate };
}

const MAX_VEICOLI = 100; // ogni veicolo costa fino a 4 chiamate alla Taxonomy API
const norm = (s: string) => s.toLowerCase().replace(/[\s._-]+/g, "");
const cacheValori = new Map<string, { valori: string[]; at: number }>();

async function valoriCompat(c: CredEbay, categoria: string, prop: string, filtro: [string, string][]): Promise<string[]> {
  const f = filtro.map(([n, v]) => `${n}:${v.replace(/,/g, "\\,")}`).join(",");
  const k = JSON.stringify([categoria, prop, f]);
  const x = cacheValori.get(k);
  if (x && Date.now() - x.at < GIORNO) return x.valori;
  const corpo = (await tassonomia(c, `/get_compatibility_property_values?category_id=${enc(categoria)}&compatibility_property=${enc(prop)}${f ? `&filter=${enc(f)}` : ""}`, "valori dei veicoli")) as { compatibilityPropertyValues?: { value?: string }[] };
  const valori = (corpo?.compatibilityPropertyValues ?? []).flatMap((v) => (v.value ? [v.value] : []));
  cacheValori.set(k, { valori, at: Date.now() });
  return valori;
}

/**
 * Veicoli compatibili tradotti con i valori di eBay Italia (getCompatibilityPropertyValues): marca, modello e anno devono
 * esistere; il motore, se eBay non lo riconosce, si toglie. I veicoli non trovati diventano avvisi.
 */
async function mandaCompatibilita(c: CredEbay, r: RichiestaAllinea, categoria: string, avvisi: string[]): Promise<void> {
  const tutti = veicoliEbay(r.compatibilita);
  const veicoli = tutti.slice(0, MAX_VEICOLI);
  if (!veicoli.length) return;
  if (tutti.length > MAX_VEICOLI) avvisi.push(`Compatibilità ridotta a ${MAX_VEICOLI} veicoli su ${tutti.length}.`);
  const props = (await tassonomia(c, `/get_compatibility_properties?category_id=${enc(categoria)}`, "proprietà dei veicoli").catch(() => undefined)) as { compatibilityProperties?: { name?: string; localizedName?: string }[] } | undefined;
  const nomi: NomiCompat | undefined = nomiCompat(props?.compatibilityProperties ?? []);
  if (!nomi) {
    avvisi.push("La categoria eBay non accetta i veicoli compatibili: l'annuncio esce senza.");
    return;
  }
  const trova = (lista: string[], v: string) => lista.find((x) => norm(x) === norm(v));
  const trovati: VeicoloEbay[] = [];
  const persi = new Set<string>();
  const senzaMotore = new Set<string>();
  for (const v of veicoli) {
    const nome = `${v.make} ${v.model}${v.year ? ` ${v.year}` : ""}`;
    const make = trova(await valoriCompat(c, categoria, nomi.make, []), v.make);
    const model = make && trova(await valoriCompat(c, categoria, nomi.model, [[nomi.make, make]]), v.model);
    const year = model && v.year ? trova(await valoriCompat(c, categoria, nomi.year, [[nomi.make, make], [nomi.model, model]]), v.year) : undefined;
    if (!make || !model || (v.year && !year)) {
      persi.add(nome);
      continue;
    }
    let engine: string | undefined;
    if (v.engine && nomi.engine) {
      const filtro: [string, string][] = [[nomi.make, make], [nomi.model, model], ...(year ? [[nomi.year, year] as [string, string]] : [])];
      engine = trova(await valoriCompat(c, categoria, nomi.engine, filtro), v.engine);
      if (!engine) senzaMotore.add(`${v.make} ${v.model} (${v.engine})`);
    }
    trovati.push({ make, model, ...(year ? { year } : {}), ...(engine ? { engine } : {}) });
  }
  for (const p of persi) avvisi.push(`Veicolo non trovato nell'elenco di eBay: ${p}. Non è tra i compatibili.`);
  for (const m of senzaMotore) avvisi.push(`Motore non riconosciuto da eBay per ${m}: compatibilità senza motore.`);
  if (!trovati.length) return;
  await sell(c, "PUT", `/sell/inventory/v1/inventory_item/${enc(r.sku)}/product_compatibility`, "veicoli compatibili", { corpo: rinominaCompat(trovati, nomi) });
}

const link = (c: CredEbay, listingId?: string) => (listingId ? `${ind(c).vista}${enc(listingId)}` : undefined);

/** `usata` riceve la categoria scelta, così chi chiama sa quale dimenticare se eBay la rifiuta. */
async function allineaEbay(c: CredEbay, r: RichiestaAllinea, usata: { categoria?: string }): Promise<EsitoAllinea> {
  const avvisi: string[] = [];
  const offerta = await offertaPer(c, r.sku);
  let a = await leggiArchivio(c.aziendaId);
  const statoOff = statoDaOfferta(offerta);
  const listingPrima = offerta?.listing?.listingId ?? a.pubblicati[r.sku];

  // Ritiro: basta togliere l'annuncio, il resto non serve
  if (!r.attivo) {
    if (offerta?.offerId && statoOff === "pubblicata") {
      await sell(c, "POST", `/sell/inventory/v1/offer/${enc(offerta.offerId)}/withdraw`, "ritiro dell'annuncio");
    }
    await aggiornaArchivio(c.aziendaId, (x) => {
      x.ritirati[r.sku] = true;
    });
    return { stato: "ritirato", listingId: listingPrima, url: link(c, listingPrima), avvisi };
  }

  // Annuncio chiuso da eBay (dopo molto tempo a zero pezzi) e non ritirato da noi: a zero resta chiuso, con pezzi si ripubblica
  const chiusoDaEbay = statoOff === "chiusa" || (statoOff === "non pubblicata" && !!listingPrima && !a.ritirati[r.sku]);
  if (chiusoDaEbay && r.quantita === 0) return { stato: "chiuso da eBay", listingId: listingPrima, url: link(c, listingPrima), avvisi };

  if (r.gpsr.tipo === "da confermare") throw new ErroreEbay("Mancano i dati di sicurezza del prodotto (GPSR). Cosa fare: conferma il GPSR nell'annuncio e riprova.");

  // Politiche e magazzino: se manca qualcosa si rilegge (e solo in Sandbox si crea)
  if (!a.politiche.pagamento || !a.politiche.reso || !a.politiche[r.spedizione] || !a.magazzino) {
    await prepara(c);
    a = await leggiArchivio(c.aziendaId);
  }
  const sped = a.politiche[r.spedizione];
  if (!a.politiche.pagamento || !a.politiche.reso || !sped || !a.magazzino) {
    if (!a.magazzino && a.politiche.pagamento && a.politiche.reso && sped) {
      throw new ErroreEbay("Su eBay manca il magazzino. Cosa fare: in Impostazioni → Collegamenti scrivi l'indirizzo della sede sotto Conto eBay.");
    }
    const manca = !sped ? `la politica «${NOMI_POLITICHE[r.spedizione as SpedizioneEbay]}»` : "una politica di pagamento o di reso";
    throw new ErroreEbay(c.ambiente === "produzione"
      ? `Su eBay manca ${manca}. Cosa fare: crea su eBay le regole di vendita (pagamento, spedizione, reso), poi in Impostazioni → Collegamenti tocca «Ricollega account eBay».`
      : `Su eBay manca ${manca}. Cosa fare: in Impostazioni → Collegamenti scegli le politiche eBay.`);
  }

  const categoria = await categoriaPer(c, r, a);
  usata.categoria = categoria.id;
  let aspetti = aspettiPerEbay(r.caratteristiche);
  try {
    const controllo = controllaAspetti(aspetti, await aspettiCategoria(c, categoria.id));
    aspetti = controllo.aspetti;
    avvisi.push(...controllo.avvisi);
  } catch (e) {
    if (!(e instanceof ErroreEbay)) throw e;
    avvisi.push("Non riesco a leggere da eBay le caratteristiche della categoria: mandate senza controllo.");
  }

  const foto = await caricaFoto(c, r.foto, a, avvisi);
  if (!foto.length) avvisi.push("Nessuna foto: eBay chiede almeno una foto per pubblicare.");

  await sell(c, "PUT", `/sell/inventory/v1/inventory_item/${enc(r.sku)}`, "salvataggio dell'articolo", { corpo: inventoryItemBody(r, foto, aspetti) });

  try {
    await mandaCompatibilita(c, r, categoria.id, avvisi);
  } catch (e) {
    if (!(e instanceof ErroreEbay)) throw e;
    avvisi.push(`Veicoli compatibili non mandati: ${e.message}`);
  }

  const corpo = offerBody(r, categoria.id, { pagamento: a.politiche.pagamento.id, reso: a.politiche.reso.id, spedizione: sped.id }, a.magazzino.id);
  let offerId = offerta?.offerId;
  if (!offerId) {
    offerId = ((await sell(c, "POST", "/sell/inventory/v1/offer", "creazione dell'offerta", { corpo })).corpo as { offerId?: string })?.offerId;
    if (!offerId) throw new ErroreEbay("eBay non ha restituito il numero dell'offerta. Cosa fare: niente, il gestionale riprova da solo tra poco.");
  } else {
    // updateOffer sostituisce tutta l'offerta; su un'offerta pubblicata aggiorna l'annuncio online
    await sell(c, "PUT", `/sell/inventory/v1/offer/${enc(offerId)}`, "aggiornamento dell'offerta", { corpo: offerUpdateBody(corpo) });
  }

  let listingId = statoOff === "pubblicata" ? offerta?.listing?.listingId : undefined;
  if (statoOff !== "pubblicata" && r.quantita > 0) {
    // Da verificare in sandbox: publishOffer su un annuncio finito (ENDED) lo rimette online con un nuovo numero
    listingId = ((await sell(c, "POST", `/sell/inventory/v1/offer/${enc(offerId)}/publish`, "pubblicazione dell'annuncio")).corpo as { listingId?: string })?.listingId;
    if (!listingId) {
      console.error(`[ebay] pubblicazione di ${r.sku}: risposta senza listingId`);
      throw new ErroreEbay("eBay non ha restituito il numero dell'annuncio pubblicato. Cosa fare: niente, il gestionale riprova da solo tra poco.");
    }
  }
  // "Ritirato da noi" si toglie solo con l'annuncio di nuovo online: riattivato a zero pezzi resta ritirato,
  // così al giro dopo non sembra chiuso da eBay
  await aggiornaArchivio(c.aziendaId, (x) => {
    if (!listingId) return;
    x.pubblicati[r.sku] = listingId;
    delete x.ritirati[r.sku];
  });
  if (r.quantita === 0 && listingId && !a.esauritoAttivo) {
    avvisi.push("Su eBay «esaurito» non risulta attivo: a zero pezzi eBay potrebbe chiudere l'annuncio. Cosa fare: ricollega il conto eBay.");
  }
  return {
    stato: listingId && r.quantita > 0 ? "online" : "esaurito",
    listingId,
    url: link(c, listingId),
    categoria: categoria.nome ? { id: categoria.id, nome: categoria.nome } : undefined,
    avvisi,
  };
}

// ── Vendite ──
// Più dispositivi controllano le vendite (ogni 5 minuti, più il pulsante). Per non perdere né doppiare un ordine:
// - il dispositivo chiede dal suo ultimo controllo meno un'ora (ordini che eBay mostra in ritardo, orologi sfasati);
// - il server non guarda prima dell'ultimo controllo di chiunque meno un'ora (ultimoControllo: inizio del controllo,
//   ora del server), così un dispositivo rimasto spento non richiede settimane di ordini già importati;
// - un ordine passato a un dispositivo non si ripassa ad altri per 15 minuti (consegnati, ultimi 500): nel frattempo
//   l'ordine arriva a tutti con i dati condivisi, e dopo chi lo riceve di nuovo lo scarta per numero d'ordine.
async function venditeEbay(c: CredEbay, da: string): Promise<VenditaEbay[]> {
  const avvio = Date.now();
  // getOrders restituisce al più due anni di ordini (inizioVendite non va oltre)
  const inizio = inizioVendite(da, (await leggiArchivio(c.aziendaId)).ultimoControllo, avvio);
  const ordini: OrdineEbay[] = [];
  const LIMITE = 200;
  for (let offset = 0, pagine = 0; pagine < 20; pagine++, offset += LIMITE) {
    const q = `filter=${enc(`creationdate:[${inizio}..]`)}&limit=${LIMITE}&offset=${offset}`;
    const corpo = (await sell(c, "GET", `/sell/fulfillment/v1/order?${q}`, "lettura degli ordini")).corpo as { orders?: OrdineEbay[]; total?: number };
    ordini.push(...(corpo?.orders ?? []));
    if (!corpo?.orders?.length || offset + LIMITE >= (corpo.total ?? 0)) break;
  }
  const tutte = venditeDaOrdini(ordini);
  // Lettura e scrittura nello stesso aggiornamento: due controlli insieme non si passano lo stesso ordine
  return aggiornaArchivio(c.aziendaId, (x) => {
    const quando = new Date(avvio).toISOString();
    if (!x.ultimoControllo || x.ultimoControllo < quando) x.ultimoControllo = quando;
    const f = filtraConsegnate(tutte, x.consegnati ?? {}, Date.now());
    x.consegnati = f.consegnati;
    return f.vendite;
  });
}

export function creaPonteEbay(cred: CredEbay): Ponte {
  return {
    async allinea(r: RichiestaAllinea): Promise<EsitoAllinea> {
      const usata: { categoria?: string } = {};
      try {
        return await allineaEbay(cred, r, usata);
      } catch (e) {
        if (e instanceof ErroreEbay && usata.categoria && categoriaRifiutata(e.codici)) {
          await dimenticaCategoria(cred.aziendaId, usata.categoria).catch(() => undefined);
          return { stato: "errore", avvisi: [], errore: e.message, categoriaRifiutata: true };
        }
        if (e instanceof ErroreEbay) return { stato: "errore", avvisi: [], errore: e.message };
        console.error("[ebay] allinea", e);
        return { stato: "errore", avvisi: [], errore: IMPREVISTO };
      }
    },
    vendite: (da: string) => venditeEbay(cred, da),
    async stato(): Promise<StatoPonte> {
      const a = await leggiArchivio(cred.aziendaId);
      const collegato = !!a.token && a.conto === cred.appId && Date.parse(a.token.refreshScade) > Date.now();
      const p = a.politiche;
      return {
        modo: cred.ambiente === "produzione" ? "Produzione" : "Sandbox",
        conto: impronta(cred.ambiente, cred.appId),
        collegato,
        esauritoAttivo: collegato ? !!a.esauritoAttivo : undefined,
        politiche: { pagamento: p.pagamento, reso: p.reso, corriere: p.corriere, voluminoso: p.voluminoso, ritiro: p.ritiro },
        errore: a.errore,
      };
    },
  };
}

// ── Avvisi di cancellazione account: chiave pubblica di eBay (Notification API), in memoria per un'ora ──
const chiavi = new Map<string, { pem: string; fino: number }>();

/** Chiave pubblica con cui eBay firma gli avvisi (kid dall'header X-EBAY-SIGNATURE). */
export async function chiavePubblica(c: CredEbay, kid: string): Promise<string> {
  const gia = chiavi.get(kid);
  if (gia && gia.fino > Date.now()) return gia.pem;
  const r = await http(`${ind(c).api}/commerce/notification/v1/public_key/${enc(kid)}`, {
    headers: { Authorization: `Bearer ${await tokenApplicazione(c)}`, Accept: "application/json" },
  }, "chiave pubblica degli avvisi");
  const k = (r.corpo as { key?: unknown } | undefined)?.key;
  if (typeof k !== "string" || !k) throw new ErroreEbay(IMPREVISTO, "public_key senza key");
  chiavi.set(kid, { pem: k, fino: Date.now() + 60 * 60_000 });
  return k;
}
