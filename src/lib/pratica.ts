// Pratica di demolizione secondo il flusso RVFU (Registro unico telematico dei veicoli fuori uso,
// DPR 177/2022, obbligatorio dal 7 giugno 2024): presa in carico, Certificato di Rottamazione
// Digitale (CRD), fascicolo digitale, radiazione dal PRA entro 30 giorni dalla consegna.
// Fonti e date in docs/INTEGRAZIONI.md. Il collegamento al RVFU è SIMULATO nel prototipo.
import type { ConferenteTipo, Vehicle } from "./types";

export const CONFERENTI: { value: ConferenteTipo; label: string }[] = [
  { value: "privato", label: "Privato" },
  { value: "azienda", label: "Società o ditta" }, // un'azienda che rottama il suo veicolo
  { value: "concessionaria", label: "Concessionaria" },
  { value: "assicurazione", label: "Compagnia assicurativa" },
  { value: "ente", label: "Ente o forze dell'ordine" },
];

// Documenti per la radiazione (fonte: ACI, "Demolizione di un veicolo", agg. 06/05/2026)
export const DOCUMENTI: { key: string; label: string; for?: ConferenteTipo[] }[] = [
  { key: "targa-ant", label: "Targa anteriore (o denuncia di smarrimento/furto)" },
  { key: "targa-post", label: "Targa posteriore (o denuncia di smarrimento/furto)" },
  { key: "libretto", label: "Carta di circolazione o Documento Unico" },
  { key: "proprieta", label: "Certificato di proprietà o foglio complementare" },
  { key: "identita", label: "Documento d'identità di chi consegna" },
  { key: "delega", label: "Delega del proprietario", for: ["concessionaria", "assicurazione"] },
];

export const docsFor = (v: Vehicle) => DOCUMENTI.filter((d) => !d.for || (v.conferente && d.for.includes(v.conferente.tipo)));

// Con fermo amministrativo la radiazione per demolizione è ammessa con un'attestazione di inutilizzabilità
// (art. 5, c. 8-bis/8-ter, D.Lgs. 209/2003 come modificato dalla L. 14/2026; lettera circolare ACI 9626 del 19/02/2026).
// Serve per la cancellazione dal PRA, non per la presa in carico: la pratica va avanti e l'attestazione si chiede alla radiazione.
export const ATTESTAZIONE = { key: "inutilizzabilita", label: "Attestazione di inutilizzabilità del veicolo (fermo presente)" };

/** C'è un fermo amministrativo e manca ancora l'attestazione: la radiazione non si può chiedere. */
export const serveAttestazione = (v: Pick<Vehicle, "visura" | "documenti">) => !!v.visura?.fermo && !v.documenti?.includes(ATTESTAZIONE.key);

// Radiazione per demolizione (fonte: ACI, agg. 06/05/2026). I diritti MIT nel flusso RVFU sono da confermare.
export const RADIAZIONE = {
  terminiGiorni: 30, // dalla consegna del veicolo (ACI)
  codicePratica: "C05332", // DU, radiazione per demolizione (C05333 se c'è un provvedimento della PA: esente)
  fascicolo: "Fascicolo digitale da pagare e inoltrare entro le 16:00 del secondo giorno lavorativo",
  costi: [
    { voce: "Imposta di bollo", euro: 32 },
    { voce: "Emolumenti ACI (PRA)", euro: 13.5 },
  ],
  nota: "Diritti Motorizzazione 10,20 € indicati da ACI ma assenti nella circolare RVFU: da confermare",
  conservazioneGiorni: 120, // targhe e documenti si distruggono non prima di 120 giorni dal CRD
};

export type CodiceRadiazione = "C05332" | "C05333";
export const CODICI_RADIAZIONE: { value: CodiceRadiazione; label: string; esente?: boolean }[] = [
  { value: "C05332", label: "Demolizione" },
  { value: "C05333", label: "Provvedimento PA", esente: true },
];

// Fascicolo digitale della radiazione (circolare MIT n. 15 del 17/02/2025, par. 5.3; riassunto in docs/INTEGRAZIONI.md).
// "da" = documento già registrato in un passo precedente: si spunta da solo.
export const FASCICOLO: { key: string; label: string; da?: string; solo?: CodiceRadiazione }[] = [
  { key: "libretto", label: "Carta di circolazione o Documento Unico", da: "passo 1" },
  { key: "proprieta", label: "Certificato di proprietà (cartaceo o digitale), se il veicolo non ha il Documento Unico", da: "passo 1" },
  { key: "crd", label: "Certificato di rottamazione digitale (CRD)", da: "passo 3" },
  { key: "istanza", label: "Istanza unificata compilata e firmata" },
  { key: "provvedimento", label: "Provvedimento della Pubblica Amministrazione", solo: "C05333" },
];

export const fascicoloFor = (codice: CodiceRadiazione) => FASCICOLO.filter((d) => !d.solo || d.solo === codice);

/** Fascicolo di un veicolo: con il fermo amministrativo c'è anche l'attestazione di inutilizzabilità. */
export const fascicoloVeicolo = (v: Vehicle, codice: CodiceRadiazione) => [
  ...fascicoloFor(codice),
  ...(v.visura?.fermo ? [{ key: ATTESTAZIONE.key, label: "Attestazione di inutilizzabilità del veicolo (c'è un fermo amministrativo)", da: "passo 2" }] : []),
];

/** Voci del fascicolo già pronte da sole: documenti ricevuti al passo 1 e CRD del passo 3. */
export function fascicoloAuto(v: Vehicle) {
  const auto = new Set<string>();
  if (v.documenti?.includes("libretto")) auto.add("libretto");
  if (v.documenti?.includes("proprieta")) auto.add("proprieta");
  if (v.presaInCarico && v.dossier.number) auto.add("crd");
  if (v.documenti?.includes(ATTESTAZIONE.key)) auto.add(ATTESTAZIONE.key);
  return auto;
}

// Dopo la radiazione il centro distrugge targhe e documenti e annota le date nel RVFU
export const DISTRUZIONE: { key: string; label: string }[] = [
  { key: "targa-ant", label: "Targa anteriore" },
  { key: "targa-post", label: "Targa posteriore" },
  { key: "libretto", label: "Carta di circolazione o Documento Unico" },
  { key: "proprieta", label: "Certificato di proprietà cartaceo" },
];

/** Primo giorno in cui targhe e documenti si possono distruggere: 120 giorni dal CRD. */
export const distruzioneDal = (v: Vehicle) =>
  v.presaInCarico ? new Date(new Date(v.presaInCarico.at).getTime() + RADIAZIONE.conservazioneGiorni * 864e5).toISOString() : undefined;

export type StepState = "fatto" | "attuale" | "dopo";

// Il RVFU identifica il veicolo da targa e telaio: senza telaio verificato non si prende in carico
export const identOk = (v: Vehicle) => /^[A-HJ-NPR-Z0-9]{17}$/.test(v.vin) && v.verification === "verificato";

export function praticaSteps(v: Vehicle) {
  const docs = docsFor(v);
  const docsOk = !!v.conferente?.cf && docs.every((d) => v.documenti?.includes(d.key));
  const preso = !!v.presaInCarico;
  const radiato = v.radiazione?.stato === "completata";
  const st = (done: boolean, ready: boolean): StepState => (done ? "fatto" : ready ? "attuale" : "dopo");
  return {
    docs: st(docsOk || preso, true),
    // Dal 20/02/2026 (L. 14/2026) il fermo amministrativo non impedisce la radiazione per demolizione:
    // si registra e si avvisa il proprietario, ma non blocca la presa in carico (l'attestazione serve alla radiazione).
    visura: st(!!v.visura, docsOk || preso),
    presa: st(preso, docsOk && !!v.visura && identOk(v)),
    radiazione: st(radiato, preso),
    distruzione: st(!!v.distruzione, radiato),
    docsMissing: docs.filter((d) => !v.documenti?.includes(d.key)),
  };
}

// Visura PRA simulata (nel reale: ACI Visurenet o intermediario via API). La targa demo FA377TP ha un fermo.
export async function simulateVisura(v: Vehicle) {
  await new Promise((r) => setTimeout(r, 900));
  return { at: new Date().toISOString(), fermo: v.plate === "FA377TP", intestatario: v.conferente?.nome ?? "Intestatario da documenti" };
}

export const nextCertNumber = (vehicles: Vehicle[]) => {
  const max = Math.max(4800, ...vehicles.map((v) => Number(v.dossier.number.split("-").pop()) || 0));
  return `CR-2026-${String(max + 1).padStart(6, "0")}`;
};

// Codice fiscale o partita IVA come si scrivono davvero: senza spazi, in maiuscolo, la partita IVA anche con «IT» davanti
export const cfNorm = (x: string) => x.replace(/\s/g, "").toUpperCase().replace(/^IT(?=\d{11}$)/, "");

// Formato base: codice fiscale di persona (16) o partita IVA (11 cifre)
export const cfOk = (x: string) => /^[A-Z0-9]{16}$/.test(cfNorm(x)) || /^\d{11}$/.test(cfNorm(x));
