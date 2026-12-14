// Dati per la fattura elettronica (SDI). Le fatture di Stripe non valgono per lo SDI: le emette Lostar con il suo
// strumento, e per farlo servono partita IVA (tax_id_collection obbligatoria nel Checkout) e codice destinatario o PEC
// (il campo qui sotto). Il valore si copia sul cliente Stripe: metadata.sdi_pec e campo personalizzato delle fatture.
// Pura: i tipi sono strutturali, così il test non dipende dalla libreria.
import { PRODUTTORE } from "../config.ts";

export const CAMPO_SDI = "sdi_pec";

/** Il campo del Checkout: obbligatorio, testo libero (7 caratteri per il codice, di più per una PEC). */
export const CAMPI_FATTURA = [
  {
    key: CAMPO_SDI,
    label: { type: "custom" as const, custom: "Codice destinatario SDI o PEC" },
    type: "text" as const,
    text: { minimum_length: 7, maximum_length: 255 },
    optional: false,
  },
];

/** Il testo vicino al pulsante di pagamento. */
export const TESTO_FATTURA = `La fattura elettronica arriva da ${PRODUTTORE.ragioneSociale} tramite SDI, al codice destinatario o alla PEC che hai indicato.`;

export type DestinatarioSdi = { tipo: "codice" | "pec"; valore: string };

/** Codice destinatario (7 lettere o cifre, in maiuscolo) o PEC (in minuscolo). null se non è nessuno dei due. */
export function destinatarioSdi(grezzo: string | null | undefined): DestinatarioSdi | null {
  const v = (grezzo ?? "").trim();
  if (/^[A-Za-z0-9]{7}$/.test(v)) return { tipo: "codice", valore: v.toUpperCase() };
  if (v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { tipo: "pec", valore: v.toLowerCase() };
  return null;
}

type SessioneConCampi = { custom_fields?: { key: string; text?: { value?: string | null } | null }[] | null };

/** Il valore scritto dal cliente nel campo SDI/PEC, così com'è; null se la sessione non lo ha. */
export function sdiDallaSessione(s: SessioneConCampi): string | null {
  const v = s.custom_fields?.find((c) => c.key === CAMPO_SDI)?.text?.value?.trim();
  return v || null;
}

/**
 * Cosa scrivere sul cliente Stripe. Un valore che non sembra né codice né PEC si salva lo stesso (meglio di niente),
 * con metadata.sdi_pec_da_controllare = "1" da guardare prima di emettere la fattura.
 */
export function datiFatturaCliente(grezzo: string): {
  metadata: Record<string, string>;
  invoice_settings: { custom_fields: { name: string; value: string }[] };
} {
  const d = destinatarioSdi(grezzo);
  const valore = (d?.valore ?? grezzo.trim()).slice(0, 140);
  return {
    metadata: { sdi_pec: valore, sdi_pec_da_controllare: d ? "" : "1" },
    invoice_settings: { custom_fields: [{ name: d?.tipo === "pec" ? "PEC" : "Codice destinatario SDI", value: valore }] },
  };
}
