// Archivio eBay e cambio di applicazione (per esempio dalla Sandbox al vero eBay.it). Modulo puro.
import { createHash } from "node:crypto";
import type { ArchivioEbay } from "./archivio";
import type { AmbienteEbay } from "./indirizzi";

/**
 * Al collegamento con un'altra applicazione eBay si dimentica quello che apparteneva all'ambiente vecchio: foto e
 * annunci della Sandbox non esistono sul vero eBay.it, e lo stesso vale per ordini letti, ritiri, politiche e
 * magazzino. Le categorie restano (l'albero di eBay Italia è lo stesso). Con la stessa applicazione non cambia niente.
 */
export function nuovoConto(a: ArchivioEbay, appId: string): void {
  if (a.conto === appId) return;
  a.conto = appId;
  a.consegnati = {};
  a.foto = {};
  a.pubblicati = {};
  a.ritirati = {};
  a.politiche = {};
  delete a.magazzino;
  delete a.ultimoControllo;
}

/** Impronta dell'applicazione eBay per StatoPonte.conto: dice al gestionale se un annuncio è stato mandato a questo eBay. */
export function impronta(ambiente: AmbienteEbay, appId: string): string {
  return `${ambiente}-${createHash("sha256").update(appId).digest("hex").slice(0, 8)}`;
}
