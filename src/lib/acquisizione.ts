// Acquisizione dei documenti al passo 1: tutto quello che si riceve si fotografa una volta sola.
// Ogni foto compila i suoi campi (lettore-documenti.ts), spunta il documento ritirato e diventa un allegato
// dove serve: copia per la presa in carico sul portale, fascicolo della radiazione, distruzione delle targhe.
// Qui solo regole pure, provate con npm test.
import { ATTESTAZIONE } from "./pratica";
import type { CosaFoto, FotoDocumento, Vehicle } from "./types";

export type Sezione = "consegna" | "proprietario" | "veicolo" | "altri";

export const SEZIONI: { key: Sezione; label: string }[] = [
  { key: "consegna", label: "Chi consegna" },
  { key: "proprietario", label: "Proprietario, se è un'altra persona" },
  { key: "veicolo", label: "Veicolo" },
  { key: "altri", label: "Altri documenti" },
];

// spunta = documento ritirato del passo 1 (DOCUMENTI e ATTESTAZIONE in pratica.ts) che la foto mette da sola
export const FOTO: { cosa: CosaFoto; sezione: Sezione; label: string; aiuto: string; spunta?: string }[] = [
  { cosa: "fronte", sezione: "consegna", label: "Documento d'identità, fronte", aiuto: "Con il comune e la scadenza", spunta: "identita" },
  { cosa: "retro", sezione: "consegna", label: "Documento d'identità, retro", aiuto: "Con il codice fiscale e le righe <<<, se ci sono", spunta: "identita" },
  // Per ultima: se il codice fiscale si legge già dal documento d'identità, questa foto non serve
  { cosa: "cf", sezione: "consegna", label: "Codice fiscale o tessera sanitaria", aiuto: "Solo se il documento non riporta il codice fiscale: il lato con il codice a barre" },
  { cosa: "prop-fronte", sezione: "proprietario", label: "Documento del proprietario, fronte", aiuto: "Carta d'identità, patente o passaporto" },
  { cosa: "prop-retro", sezione: "proprietario", label: "Documento del proprietario, retro", aiuto: "Con le righe <<< o il codice fiscale" },
  { cosa: "libretto", sezione: "veicolo", label: "Carta di circolazione o DU", aiuto: "Da vicino, solo la pagina con le sigle: codice motore (P.5), telaio (E)", spunta: "libretto" },
  { cosa: "libretto-retro", sezione: "veicolo", label: "Carta di circolazione, altro lato", aiuto: "Facoltativo", spunta: "libretto" },
  { cosa: "proprieta", sezione: "veicolo", label: "Certificato di proprietà", aiuto: "O foglio complementare", spunta: "proprieta" },
  { cosa: "targa-ant", sezione: "veicolo", label: "Targa anteriore", aiuto: "Staccata dal veicolo", spunta: "targa-ant" },
  { cosa: "targa-post", sezione: "veicolo", label: "Targa posteriore", aiuto: "Staccata dal veicolo", spunta: "targa-post" },
  { cosa: "delega", sezione: "altri", label: "Delega del proprietario", aiuto: "Se consegna qualcuno per suo conto", spunta: "delega" },
  { cosa: "denuncia", sezione: "altri", label: "Denuncia di smarrimento o furto", aiuto: "Di targhe o documenti mancanti" },
  { cosa: "attestazione", sezione: "altri", label: "Attestazione di inutilizzabilità", aiuto: "Solo se c'è un fermo amministrativo", spunta: ATTESTAZIONE.key },
];

export const fotoInfo = (cosa: CosaFoto) => FOTO.find((f) => f.cosa === cosa)!;

/** Documenti ritirati che le foto spuntano da sole, tra quelli che servono a questa pratica. */
export function documentiDaFoto(foto: Pick<FotoDocumento, "cosa">[], servono: string[]): string[] {
  const chiavi = new Set(foto.map((f) => fotoInfo(f.cosa)?.spunta).filter((k): k is string => !!k));
  return servono.filter((k) => chiavi.has(k));
}

/** Le spunte nuove si aggiungono a quelle che ci sono: una spunta tolta a mano non torna se non c'è una foto nuova. */
export const conSpunte = (documenti: string[] | undefined, nuove: string[]) => [...new Set([...(documenti ?? []), ...nuove])];

// Indirizzi degli allegati come li genera il server (/api/allegati/<nome>.pdf|jpg). L'archivio è condiviso tra i dispositivi:
// un indirizzo alterato non deve far chiamare o cancellare altro (con la sessione di chi apre la pratica) né aprire un link javascript:.
const ALLEGATO = /^\/api\/allegati\/[a-z0-9]+\.(pdf|jpg)$/;
export const allegatoValido = (url: unknown): url is string => typeof url === "string" && ALLEGATO.test(url);
export const fotoValida = (url: unknown): url is string => allegatoValido(url) && url.endsWith(".jpg");

/** Foto dei documenti di quel tipo, solo con indirizzi validi. */
export const fotoDi = (v: Pick<Vehicle, "fotoDocumenti">, ...cosa: CosaFoto[]) => (v.fotoDocumenti ?? []).filter((f) => cosa.includes(f.cosa) && fotoValida(f.url));

// Copie per la presa in carico sul portale: documenti di chi consegna e del proprietario, libretto
export const PER_PRESA: CosaFoto[] = ["fronte", "retro", "prop-fronte", "prop-retro", "libretto", "libretto-retro", "proprieta", "delega"];
// Per la distruzione: le targhe, o la denuncia se mancano
export const PER_DISTRUZIONE: CosaFoto[] = ["targa-ant", "targa-post", "denuncia"];

export interface Pagina {
  titolo: string;
  url: string;
  tipo: "jpg" | "pdf";
}

/**
 * Pagine del fascicolo digitale della radiazione, nell'ordine in cui vanno nel PDF unico
 * (circ. MIT-ACI 15356 §5.3: un PDF per veicolo): carta di circolazione o DU, certificato di proprietà, CRD,
 * attestazione di inutilizzabilità se c'è, documento d'identità del proprietario (o di chi consegna), delega, denuncia.
 * L'istanza unificata si compila sul portale e non è qui.
 */
export function pagineFascicolo(v: Vehicle & { crdAllegato?: string }): Pagina[] {
  const jpg = (titolo: string, ...cosa: CosaFoto[]) => fotoDi(v, ...cosa).map((f) => ({ titolo, url: f.url, tipo: "jpg" as const }));
  const crd = [v.presaInCarico?.crd, v.crdAllegato].find(allegatoValido);
  const proprietario = fotoDi(v, "prop-fronte", "prop-retro").length > 0;
  return [
    ...jpg("Carta di circolazione o Documento Unico", "libretto", "libretto-retro"),
    ...jpg("Certificato di proprietà", "proprieta"),
    ...(crd ? [{ titolo: "Certificato di rottamazione digitale (CRD)", url: crd, tipo: "pdf" as const }] : []),
    ...jpg("Attestazione di inutilizzabilità", "attestazione"),
    ...(proprietario ? jpg("Documento d'identità del proprietario", "prop-fronte", "prop-retro") : jpg("Documento d'identità di chi consegna", "fronte", "retro")),
    ...jpg("Delega del proprietario", "delega"),
    ...jpg("Denuncia di smarrimento o furto", "denuncia"),
  ];
}
