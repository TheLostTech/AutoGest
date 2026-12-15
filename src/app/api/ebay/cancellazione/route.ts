// Avvisi di cancellazione account di eBay (Marketplace Account Deletion), obbligatori per le chiavi di produzione.
// Indirizzo da scrivere sul portale eBay Developers: https://miopiazzale.it/api/ebay/cancellazione, con il token di
// verifica uguale a EBAY_TOKEN_VERIFICA.
//  - GET ?challenge_code=…: prova dell'indirizzo, risponde { challengeResponse }.
//  - POST: avviso firmato (X-EBAY-SIGNATURE). Firma verificata con la chiave pubblica di eBay; se l'utente è il
//    venditore collegato a un'azienda, il conto eBay si scollega. 204 = ricevuto, 412 = firma non valida,
//    500 = non verificabile ora (eBay riprova). Nel registro solo conteggi, mai nomi o id di utenti eBay.
// Chiamato da eBay, non da un browser: niente sessione né controllo di Origin.
import { connection } from "next/server";
import { firmaAvvisoValida, leggiFirma, rispostaSfida, utenteDaAvviso } from "@/lib/ebay/cancellazione";
import { ErroreEbay } from "@/lib/ebay/payload";
import { chiavePubblica } from "@/lib/ebay/ponte";
import { credenzialiEbay, togliVenditoreEbay } from "@/lib/ebay/server";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_CORPO = 64 * 1024;
const vuota = (status: number) => new Response(null, { status, headers: NO_STORE });

/** L'indirizzo esatto chiamato da eBay (è quello registrato sul portale), senza parametri. */
const indirizzo = (req: Request) => {
  const u = new URL(req.url);
  return `${u.origin}${u.pathname}`;
};

export async function GET(req: Request) {
  await connection();
  const token = process.env.EBAY_TOKEN_VERIFICA?.trim();
  const codice = new URL(req.url).searchParams.get("challenge_code") ?? "";
  if (!codice) return vuota(400);
  if (!token) {
    console.error("[ebay] avvisi di cancellazione: manca EBAY_TOKEN_VERIFICA");
    return vuota(500);
  }
  return Response.json({ challengeResponse: rispostaSfida(codice, token, indirizzo(req)) }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  await connection();
  const cred = credenzialiEbay("piazzale");
  if (!cred) {
    console.error("[ebay] avvisi di cancellazione: chiavi eBay mancanti");
    return vuota(500);
  }
  const corpo = await req.text().catch(() => "");
  if (!corpo || corpo.length > MAX_CORPO) return vuota(400);
  const firma = leggiFirma(req.headers.get("x-ebay-signature"));
  if (!firma) return vuota(412);
  let chiave: string;
  try {
    chiave = await chiavePubblica(cred, firma.kid);
  } catch (e) {
    // Chiave che eBay non conosce: avviso non suo. Ogni altro errore: si risponde 500 e eBay riprova
    return vuota(e instanceof ErroreEbay && e.status === 404 ? 412 : 500);
  }
  if (!firmaAvvisoValida(corpo, firma.firma, chiave)) return vuota(412);
  let json: unknown;
  try {
    json = JSON.parse(corpo);
  } catch {
    return vuota(400);
  }
  const utente = utenteDaAvviso(json);
  if (!utente) return vuota(204);
  try {
    const tolte = await togliVenditoreEbay(utente);
    if (tolte > 0) console.info(`[ebay] avviso di cancellazione: conto eBay scollegato da ${tolte} aziend${tolte === 1 ? "a" : "e"}`);
    return vuota(204);
  } catch (e) {
    console.error("[ebay] avviso di cancellazione non applicato", e instanceof Error ? e.message : "errore");
    return vuota(500);
  }
}
