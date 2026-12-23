// Archivio condiviso dell'azienda: tiene allineati telefoni e computer collegati alla stessa azienda.
// L'azienda arriva sempre dalla sessione. La fusione dei salvataggi sta in archivio-unione.ts.
import { connection } from "next/server";
import { accessoDaRichiesta } from "@/lib/accesso/server";
import { aggiornaStato, leggiStato } from "@/lib/archivio-azienda";
import { leggiAbbonamento } from "@/lib/abbonamento-server";
import { ABBONAMENTO_NUOVO, scritturaAzienda, statoPerBrowser } from "@/lib/abbonamento";
import { modalitaStripe } from "@/lib/stripe/server";
import { esitoPush, unisciConNumeri, type Push, type Rinominati, type Stored } from "@/lib/archivio-unione";

const NOSTORE = { "Cache-Control": "no-store" };

function erroreArchivio(e: unknown): Response {
  console.error("Archivio non leggibile", e);
  return Response.json({ error: "L'archivio dell'azienda non si legge: non è stato modificato. Avvisa l'assistenza.", motivo: "archivio" }, { status: 500, headers: NOSTORE });
}

export async function GET(req: Request) {
  await connection();
  const a = await accessoDaRichiesta(req);
  if (a instanceof Response) return a;
  try {
    const s = await leggiStato(a.azienda.id);
    // aziendaId: la scheda controlla che la risposta sia della sua azienda (mai applicare i dati di un'altra)
    const reg = a.azienda.registrata;
    // Senza file un'azienda registrata è "nuovo", come per il PUT: GET e PUT devono dire la stessa cosa
    const ora = Date.now();
    const ab = reg ? ((await leggiAbbonamento(a.azienda.id)) ?? ABBONAMENTO_NUOVO(modalitaStripe() !== "live", ora)) : null;
    const state = statoPerBrowser(reg, ab, ora, s.state) as Stored["state"];
    const resto = { schema: s.schema, version: s.version, abbonamento: ab, aziendaId: a.azienda.id };
    // Il dispositivo ha già questa versione (chiede ogni 2,5 s): bastano i moduli, che cambiano con l'abbonamento
    if (state && new URL(req.url).searchParams.get("da") === String(s.version)) return Response.json({ ...resto, moduli: state.moduli }, { headers: NOSTORE });
    return Response.json({ ...resto, state }, { headers: NOSTORE });
  } catch (e) {
    return erroreArchivio(e);
  }
}

export async function PUT(req: Request) {
  const a = await accessoDaRichiesta(req);
  if (a instanceof Response) return a;
  const body = (await req.json().catch(() => null)) as Push | null;
  if (!body || typeof body.schema !== "string") return Response.json({ error: "Richiesta non valida" }, { status: 400, headers: NOSTORE });
  // La decisione si prende sull'archivio appena letto, dentro il blocco dell'azienda: nessuna corsa possibile.
  // Un salvataggio si unisce e basta: nessuno, con nessun ruolo, può sostituire l'archivio.
  type Esito = { version: number; schema: string; counters: unknown; rinominati: Rinominati } | 402 | 409;
  let r: Esito;
  try {
    const reg = a.azienda.registrata;
    const ab = reg ? ((await leggiAbbonamento(a.azienda.id)) ?? ABBONAMENTO_NUOVO(modalitaStripe() !== "live", Date.now())) : null;
    r = await aggiornaStato<Esito>(a.azienda.id, (cur) => {
      // Bloccata (prova non partita o finita, abbonamento scaduto): niente si scrive. L'ora si legge qui, dentro il blocco.
      const scr = scritturaAzienda(reg, ab, Date.now(), body);
      if (scr.esito === "bloccato") return { stored: cur, risultato: 402, nonScrivere: true };
      if (esitoPush(cur, scr.corpo) === 409) return { stored: cur, risultato: 409, nonScrivere: true };
      const { stored, rinominati } = unisciConNumeri(cur, scr.corpo);
      return { stored, risultato: { version: stored.version, schema: stored.schema, counters: stored.state?.counters, rinominati } };
    });
  } catch (e) {
    return erroreArchivio(e);
  }
  if (r === 402) return Response.json({ error: "Abbonamento non attivo", motivo: "abbonamento" }, { status: 402, headers: NOSTORE });
  if (r === 409) return Response.json({ error: "Archivio con versione diversa: serve un aggiornamento.", motivo: "versione" }, { status: 409, headers: NOSTORE });
  return Response.json(r, { headers: NOSTORE });
}
