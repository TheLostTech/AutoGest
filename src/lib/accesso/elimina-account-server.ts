// «Elimina account»: lettura delle aziende della persona ed esecuzione del piano (regole in elimina-account.ts). Solo server.
// Ordine: prima l'abbonamento Stripe (se non si annulla non si tocca nulla: niente addebiti a un'azienda chiusa), poi
// la chiusura delle aziende, poi le persone. Il guasto di un passo dopo Stripe finisce nel log: l'utente va comunque tolto.
import { ABBONAMENTO_NUOVO } from "@/lib/abbonamento";
import { aggiornaAbbonamento, leggiAbbonamento } from "@/lib/abbonamento-server";
import { aggiungiEventi } from "@/lib/archivio-azienda";
import { STATI_IN_CORSO, modalitaStripe, stripe } from "@/lib/stripe/server";
import type { Contesto } from "@/lib/piattaforma/server";
import { righeMembri } from "@/lib/piattaforma/utenti";
import { chiusuraDaMetadata, metadataChiusa, type AziendaDelPiano } from "./elimina-account";

type Org = { id: string; name: string; metadata?: unknown };

function demo(metadata: unknown): boolean {
  try {
    const m = typeof metadata === "string" ? JSON.parse(metadata) : metadata;
    return typeof m === "object" && m !== null && (m as { demo?: unknown }).demo === true;
  } catch {
    return false;
  }
}

/** Le aziende di cui la persona è membro, con i membri (ruoli e sospensione) per decidere quali si chiudono. */
export async function aziendeDellUtente(c: Contesto, userId: string): Promise<AziendaDelPiano[]> {
  const membri = await c.adapter.findMany<{ organizationId: string }>({ model: "member", where: [{ field: "userId", value: userId }] });
  const out: AziendaDelPiano[] = [];
  for (const { organizationId } of membri) {
    const o = await c.adapter.findOne<Org>({ model: "organization", where: [{ field: "id", value: organizationId }] });
    if (!o) continue;
    const righe = await righeMembri(c, o.id);
    out.push({
      id: o.id,
      nome: o.name,
      demo: demo(o.metadata),
      chiusa: chiusuraDaMetadata(o.metadata).chiusa,
      membri: righe.map((r) => ({ userId: r.id, ruoli: r.ruoli, sospeso: !r.attivo })),
    });
  }
  return out;
}

/** Toglie la persona: sessioni, password, PIN, secondo fattore, appartenenze e l'utente stesso (nome ed email). */
export async function togliUtente(c: Contesto, userId: string): Promise<void> {
  for (const model of ["session", "account", "pinUtente", "twoFactor", "member"]) {
    try {
      await c.adapter.deleteMany({ model, where: [{ field: "userId", value: userId }] });
    } catch (e) {
      // twoFactor o pinUtente possono non esistere in un'installazione: il resto deve andare avanti
      console.error("Elimina account: non tolto", model, e instanceof Error ? e.message : e);
    }
  }
  await c.adapter.delete({ model: "user", where: [{ field: "id", value: userId }] });
}

/** Annulla subito l'abbonamento Stripe in corso dell'azienda. Lancia se Stripe non risponde. */
async function annullaAbbonamento(aziendaId: string): Promise<void> {
  const a = await leggiAbbonamento(aziendaId);
  if (!a?.subscriptionId || !STATI_IN_CORSO.has(a.stato)) return;
  if (modalitaStripe() === "spenta") throw new Error("Stripe non configurato: abbonamento in corso non annullabile");
  try {
    await stripe().subscriptions.cancel(a.subscriptionId);
  } catch (e) {
    // Già annullato su Stripe: va bene così
    if ((e as { code?: string }).code !== "resource_missing") throw e;
  }
}

export type EsitoEliminazione = { ok: true; chiuse: number } | { errore: string; stato: number };

export async function eseguiEliminazione(
  c: Contesto,
  utente: { id: string; nome: string },
  piano: { chiudi: { id: string; nome: string }[]; lascia: string[] },
  ora: number,
): Promise<EsitoEliminazione> {
  for (const a of piano.chiudi) {
    try {
      await annullaAbbonamento(a.id);
    } catch (e) {
      console.error("Elimina account: abbonamento non annullato", a.id, e instanceof Error ? e.message : e);
      return { errore: "Non riesco ad annullare l'abbonamento adesso: riprova tra qualche minuto. Non è stato eliminato nulla.", stato: 503 };
    }
  }

  const quando = new Date(ora).toISOString();
  const firma = { user: utente.nome, role: "responsabile" as const, device: "Browser" };
  for (const a of piano.chiudi) {
    const passi: [string, () => Promise<unknown>][] = [
      [
        "registro",
        () => aggiungiEventi(a.id, [{ ...firma, entity: "azienda", entityId: a.id, action: "Azienda chiusa", detail: "Account del titolare eliminato: accessi tolti, archivio conservato 12 mesi" }]),
      ],
      [
        "azienda",
        async () => {
          const o = await c.adapter.findOne<Org>({ model: "organization", where: [{ field: "id", value: a.id }] });
          await c.adapter.update({ model: "organization", where: [{ field: "id", value: a.id }], update: { metadata: metadataChiusa(o?.metadata, quando) } });
        },
      ],
      // Bloccata per sempre: scaduta e con la prova finita adesso (vale anche se Stripe la rilegge come "nuovo")
      ["abbonamento", () => aggiornaAbbonamento(a.id, (prima) => ({ ...(prima ?? ABBONAMENTO_NUOVO(modalitaStripe() !== "live", ora)), stato: "scaduto", fineProva: Math.min(prima?.fineProva ?? ora, ora), aggiornato: ora }))],
      [
        "persone",
        async () => {
          const membri = await c.adapter.findMany<{ userId: string }>({ model: "member", where: [{ field: "organizationId", value: a.id }] });
          for (const m of membri) {
            if (m.userId === utente.id) continue;
            const altrove = await c.adapter.findMany<{ organizationId: string }>({ model: "member", where: [{ field: "userId", value: m.userId }] });
            if (altrove.some((x) => x.organizationId !== a.id)) {
              await c.adapter.deleteMany({ model: "member", where: [{ field: "userId", value: m.userId }, { field: "organizationId", value: a.id }] });
              await c.adapter.deleteMany({ model: "pinUtente", where: [{ field: "userId", value: m.userId }, { field: "organizationId", value: a.id }] });
            } else {
              await togliUtente(c, m.userId);
            }
          }
          await c.adapter.deleteMany({ model: "dispositivo", where: [{ field: "organizationId", value: a.id }] });
        },
      ],
    ];
    for (const [nome, passo] of passi) {
      try {
        await passo();
      } catch (e) {
        console.error("Elimina account: chiusura a metà, passo non riuscito", nome, a.id, e instanceof Error ? e.message : e);
      }
    }
  }

  for (const id of piano.lascia) {
    await aggiungiEventi(id, [{ ...firma, role: "sistema", entity: "utente", entityId: utente.id, action: "Account eliminato", detail: `${utente.nome} ha eliminato il proprio account` }]).catch(
      (e) => console.error("Elimina account: registro non aggiornato", id, e instanceof Error ? e.message : e),
    );
  }

  await togliUtente(c, utente.id);
  return { ok: true, chiuse: piano.chiudi.length };
}
