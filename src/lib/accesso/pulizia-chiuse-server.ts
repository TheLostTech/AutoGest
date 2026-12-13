// Giro giornaliero: le aziende chiuse con «Elimina account» da almeno 12 mesi perdono archivio, file e documenti.
// Resta solo la scheda della registrazione con i consensi (prova del consenso, 10 anni: informativa privacy); le
// fatture stanno su Stripe. L'azienda resta come riga con nome e date (chiusa, cancellata), senza membri. Solo server.
import { deposito } from "@/lib/deposito";
import type { Contesto } from "@/lib/piattaforma/server";
import { daCancellare, metadataCancellata } from "./elimina-account";

export async function cancellaAziendeChiuse(c: Contesto, ora: number): Promise<{ cancellate: number; errori: number }> {
  const orgs = await c.adapter.findMany<{ id: string; metadata?: unknown }>({ model: "organization" });
  let cancellate = 0;
  let errori = 0;
  for (const id of daCancellare(orgs, ora)) {
    try {
      const d = deposito();
      const scheda = await d.leggiDocumento<unknown>(id, "registrazione").catch(() => null);
      await d.togliAzienda(id);
      if (scheda) await d.creaDocumento(id, "registrazione", scheda);
      const o = orgs.find((x) => x.id === id);
      await c.adapter.update({ model: "organization", where: [{ field: "id", value: id }], update: { metadata: metadataCancellata(o?.metadata, new Date(ora).toISOString()) } });
      cancellate++;
    } catch (e) {
      errori++;
      console.error("Pulizia aziende chiuse: non riuscita", id, e instanceof Error ? e.message : e);
    }
  }
  return { cancellate, errori };
}
