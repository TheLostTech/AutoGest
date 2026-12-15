// Avvisi di cancellazione account di eBay (Marketplace Account Deletion), obbligatori per le chiavi di produzione.
// eBay prima verifica l'indirizzo con una prova (GET ?challenge_code=…), poi manda un POST firmato ogni volta che
// un utente eBay chiede di cancellare il suo account. Qui solo la parte pura: prova, firma e lettura dell'avviso.
// https://developer.ebay.com/marketplace-account-deletion
import { createHash, createPublicKey, verify } from "node:crypto";

/** Risposta alla prova di eBay: SHA-256 esadecimale di challenge_code + token di verifica + indirizzo dell'avviso. */
export function rispostaSfida(codice: string, token: string, indirizzo: string): string {
  return createHash("sha256").update(codice).update(token).update(indirizzo).digest("hex");
}

/** Header X-EBAY-SIGNATURE: JSON in base64 con alg, kid, signature e digest. Null se manca o è rovinato. */
export function leggiFirma(header: string | null): { kid: string; firma: string } | null {
  if (!header) return null;
  try {
    const o = JSON.parse(Buffer.from(header, "base64").toString("utf8")) as { kid?: unknown; signature?: unknown };
    if (typeof o.kid !== "string" || !o.kid || typeof o.signature !== "string" || !o.signature) return null;
    return { kid: o.kid, firma: o.signature };
  } catch {
    return null;
  }
}

/** Rimette a capo una chiave PEM che eBay può mandare su una riga sola. */
export function pem(chiave: string): string {
  const m = chiave.trim().match(/^-----BEGIN PUBLIC KEY-----\s*([\s\S]*?)\s*-----END PUBLIC KEY-----$/);
  if (!m) return chiave;
  const corpo = m[1].replace(/\s+/g, "");
  return `-----BEGIN PUBLIC KEY-----\n${corpo.match(/.{1,64}/g)?.join("\n") ?? ""}\n-----END PUBLIC KEY-----\n`;
}

/** Firma ECDSA (SHA-1, DER) del corpo esatto dell'avviso. False anche se la chiave non si legge. */
export function firmaValida(corpo: string, firma: string, chiavePem: string): boolean {
  try {
    return verify("sha1", Buffer.from(corpo, "utf8"), { key: createPublicKey(pem(chiavePem)), dsaEncoding: "der" }, Buffer.from(firma, "base64"));
  } catch {
    return false;
  }
}

export interface UtenteEbay { username?: string; userId?: string; eias?: string }

/** L'utente eBay da cancellare; null se non è un avviso di cancellazione o non dice chi. */
export function utenteDaAvviso(json: unknown): UtenteEbay | null {
  if (typeof json !== "object" || json === null) return null;
  const o = json as { metadata?: { topic?: unknown }; notification?: { data?: Record<string, unknown> } };
  if (o.metadata?.topic !== "MARKETPLACE_ACCOUNT_DELETION") return null;
  const d = o.notification?.data ?? {};
  const s = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : undefined);
  const u: UtenteEbay = { username: s(d.username), userId: s(d.userId), eias: s(d.eiasToken) };
  return u.username || u.userId || u.eias ? u : null;
}

/** Il venditore collegato a un'azienda è l'utente dell'avviso? Username senza badare alle maiuscole, oppure eias. */
export function stessoVenditore(v: { username: string; eias?: string } | undefined, u: UtenteEbay): boolean {
  if (!v) return false;
  if (u.username && v.username && u.username.toLowerCase() === v.username.toLowerCase()) return true;
  return !!u.eias && !!v.eias && u.eias === v.eias;
}

/** Venditore collegato dalla risposta XML di GetUser (Trading API): UserID ed EIASToken. Null se eBay non risponde Success/Warning. */
export function venditoreDaGetUser(xml: unknown): { username: string; eias?: string } | null {
  if (typeof xml !== "string") return null;
  const ack = xml.match(/<Ack>(\w+)<\/Ack>/)?.[1];
  if (ack !== "Success" && ack !== "Warning") return null;
  const username = xml.match(/<UserID>([^<]+)<\/UserID>/)?.[1]?.trim();
  if (!username) return null;
  const eias = xml.match(/<EIASToken>([^<]+)<\/EIASToken>/)?.[1]?.trim();
  return eias ? { username, eias } : { username };
}

/**
 * Firma dell'avviso: sul corpo così come arriva e, se non vale, sul JSON ricomposto (gli SDK di eBay verificano
 * JSON.stringify del messaggio letto, quindi spazi o escape diversi nel corpo non devono far rifiutare un avviso vero).
 */
export function firmaAvvisoValida(corpo: string, firma: string, chiavePem: string): boolean {
  if (firmaValida(corpo, firma, chiavePem)) return true;
  try {
    const ricomposto = JSON.stringify(JSON.parse(corpo));
    return ricomposto !== corpo && firmaValida(ricomposto, firma, chiavePem);
  } catch {
    return false;
  }
}

/** Legge tutte le pagine (offset, limit) finché una non torna più corta del limite. */
export async function scorriAPagine<T>(pagina: (offset: number, limit: number) => Promise<T[]>, dim = 100): Promise<T[]> {
  const tutte: T[] = [];
  for (let offset = 0; ; offset += dim) {
    const p = await pagina(offset, dim);
    tutte.push(...p);
    if (p.length < dim) return tutte;
  }
}
