// Tre telefoni insieme sulla stessa azienda, con la sincronizzazione vera, la rete che cade, le risposte che si perdono e
// le foto che a volte non si caricano. Alla fine ogni auto, pezzo e foto deve esserci, una volta sola e al posto giusto.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { unisciConNumeri, righePerse, type Stored } from "./archivio-unione.ts";
import { STORE_SCHEMA } from "./schema.ts";
import { statoVuoto } from "./stato-iniziale.ts";

const esegui = promisify(execFile);
type R = Record<string, unknown> & { id: string };
// Il database restituisce gli oggetti con le chiavi in un altro ordine
const comeJsonb = (x: unknown): unknown =>
  Array.isArray(x) ? x.map(comeJsonb) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.length - b.length || (a < b ? -1 : 1)).map(([k, v]) => [k, comeJsonb(v)])) : x;

describe("tre telefoni con la rete che cade", { concurrency: true }, () => {
for (const seme of [11, 222, 3333])
  test(`non si perde niente (${seme})`, { timeout: 90_000 }, async () => {
    let s: Stored = { schema: STORE_SCHEMA, version: 1, state: { ...(statoVuoto({ listini: [], warehouses: [] }) as unknown as Record<string, unknown>), moduli: [] } };
    const perse: string[] = [];
    const server = createServer((req, res) => {
      let t = "";
      req.on("data", (c) => (t += c));
      req.on("end", () => {
        const di = (j: unknown) => res.end(JSON.stringify(j));
        if (req.url!.startsWith("/api/foto")) return di({ url: `/api/foto/${(JSON.parse(t) as { data: string }).data.split(",")[1]}.jpg` });
        if (req.method === "PUT") {
          const u = unisciConNumeri(s, JSON.parse(t));
          perse.push(...righePerse(s.state, u.stored.state));
          s = { ...u.stored, state: comeJsonb(JSON.parse(JSON.stringify(u.stored.state))) as Stored["state"] };
          return di({ version: s.version, schema: s.schema, counters: s.state!.counters, rinominati: u.rinominati });
        }
        const da = new URL(req.url!, "http://x").searchParams.get("da");
        di(da === String(s.version) ? { schema: s.schema, version: s.version, abbonamento: null } : { ...s, abbonamento: null });
      });
    });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    const porta = (server.address() as { port: number }).port;
    try {
      const telefoni = await Promise.all(
        ["A", "B", "C"].map(async (nome, i) => {
          const r = await esegui(process.execPath, ["--import", "./scripts/alias-ts.mjs", "scripts/prova/telefono-finto.mjs", `http://127.0.0.1:${porta}`, nome, String(seme + i * 7), "14"], { maxBuffer: 1e8 });
          return JSON.parse(r.stdout) as { targhe: string[]; pezzi: string[]; foto: string[]; rimasto: string | null; visti: number };
        }),
      );
      const veicoli = s.state!.vehicles as (R & { plate: string; fotoDocumenti?: { cosa: string; url: string }[] })[];
      const pezzi = s.state!.parts as (R & { description: string; vehicleId: string; photos: string[] })[];
      const carichi = (s.state!.wasteMoves as (R & { origin: string })[]).map((m) => m.origin);
      assert.deepEqual(telefoni.map((t) => t.rimasto), [null, null, null]);
      assert.deepEqual(perse, []);
      assert.deepEqual(veicoli.map((v) => v.plate).sort(), telefoni.flatMap((t) => t.targhe).sort());
      assert.equal(new Set(veicoli.map((v) => v.id)).size, veicoli.length);
      assert.deepEqual(carichi.sort(), veicoli.map((v) => v.id).sort()); // ogni auto ha il suo carico nel registro rifiuti
      assert.deepEqual(pezzi.map((p) => p.description).sort(), telefoni.flatMap((t) => t.pezzi).sort());
      const targa = new Map(veicoli.map((v) => [v.id, v.plate]));
      for (const p of pezzi) {
        assert.equal(p.description.split(" di ")[1], targa.get(p.vehicleId)); // attaccato all'auto giusta
        assert.equal(p.photos.length, 1);
        assert.match(p.photos[0], /^\/api\/foto\//);
      }
      assert.deepEqual(veicoli.flatMap((v) => (v.fotoDocumenti ?? []).map((f) => `${v.plate}|${f.cosa}`)).sort(), telefoni.flatMap((t) => t.foto).sort());
      assert.ok(veicoli.every((v) => (v.fotoDocumenti ?? []).every((f) => f.url === `/api/foto/${f.cosa}.jpg`)));
      assert.deepEqual(telefoni.map((t) => t.visti), telefoni.map(() => veicoli.length)); // e tutti vedono tutto
    } finally {
      server.close();
    }
  });
});
