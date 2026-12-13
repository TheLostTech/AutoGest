// «Elimina account» (App Store 5.1.1(v), Google Play «eliminazione dell'account»): regole pure, senza disco né rete.
// Scelta di Alessandro del 13/12/2026, «chiude e conserva»: l'account e i dati personali di accesso si tolgono subito;
// se chi elimina era l'ultimo titolare attivo, l'azienda si chiude (nessuno entra più, abbonamento annullato) e il suo
// archivio resta 12 mesi, come dicono le condizioni (copia su richiesta alla PEC), poi si cancella da solo.
// Restano 10 anni solo la scheda dei consensi e le fatture, come dice l'informativa privacy.
import type { MembroRuoli } from "./persone-regole.ts";

export const CONFERMA_ELIMINA = "ELIMINA";
export const MESI_CONSERVAZIONE = 12;

export type AziendaDelPiano = { id: string; nome: string; demo: boolean; chiusa?: string | null; membri: MembroRuoli[] };
export type PianoEliminazione = { chiudi: { id: string; nome: string }[]; lascia: string[] } | { negato: string };

const titolareAttivo = (m: MembroRuoli) => !m.sospeso && m.ruoli.includes("responsabile");

/** Cosa succede eliminando l'account `userId`, membro di `aziende`: quali aziende si chiudono e da quali esce soltanto. */
export function pianoEliminazione(d: { userId: string; superadmin: boolean; aziende: AziendaDelPiano[] }): PianoEliminazione {
  if (d.superadmin) return { negato: "L'accesso del super admin non si elimina da qui." };
  if (d.aziende.some((a) => a.demo)) return { negato: "Questo è un account dimostrativo: non si elimina." };
  const chiudi: { id: string; nome: string }[] = [];
  const lascia: string[] = [];
  for (const a of d.aziende) {
    const io = a.membri.find((m) => m.userId === d.userId);
    const altriTitolari = a.membri.some((m) => m.userId !== d.userId && titolareAttivo(m));
    if (!a.chiusa && io && titolareAttivo(io) && !altriTitolari) chiudi.push({ id: a.id, nome: a.nome });
    else lascia.push(a.id);
  }
  return { chiudi, lascia };
}

export const confermaValida = (v: unknown) => typeof v === "string" && v.trim().toUpperCase() === CONFERMA_ELIMINA;

function oggetto(metadata: unknown): Record<string, unknown> {
  try {
    const m = typeof metadata === "string" ? JSON.parse(metadata) : metadata;
    return typeof m === "object" && m !== null && !Array.isArray(m) ? (m as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
const data = (v: unknown) => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null);

/** Data di chiusura e di cancellazione dei dati scritte nei metadata dell'azienda (stringa JSON). */
export function chiusuraDaMetadata(metadata: unknown): { chiusa: string | null; cancellata: string | null } {
  const m = oggetto(metadata);
  return { chiusa: data(m.chiusa), cancellata: data(m.cancellata) };
}

export const metadataChiusa = (metadata: unknown, quando: string) => JSON.stringify({ ...oggetto(metadata), chiusa: quando });
export const metadataCancellata = (metadata: unknown, quando: string) => JSON.stringify({ ...oggetto(metadata), cancellata: quando });

/** Fino a quando (ms) si conserva l'archivio di un'azienda chiusa. */
export function fineConservazione(chiusa: string): number {
  const d = new Date(chiusa);
  d.setUTCMonth(d.getUTCMonth() + MESI_CONSERVAZIONE);
  return d.getTime();
}

/** Le aziende chiuse da almeno 12 mesi e non ancora cancellate. */
export function daCancellare(orgs: { id: string; metadata?: unknown }[], ora: number): string[] {
  return orgs
    .filter((o) => {
      const { chiusa, cancellata } = chiusuraDaMetadata(o.metadata);
      return chiusa !== null && cancellata === null && ora >= fineConservazione(chiusa);
    })
    .map((o) => o.id);
}
