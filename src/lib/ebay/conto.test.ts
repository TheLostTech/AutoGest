// Archivio eBay quando cambia l'applicazione (Sandbox → eBay vero). Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { impronta, nuovoConto } from "./conto.ts";
import type { ArchivioEbay } from "./archivio.ts";

const pieno = (): ArchivioEbay => ({
  conto: "APP-SBX", consegnati: { O1: "T" }, foto: { "/f/1.jpg": { url: "https://sandbox/x" } }, categorie: { faro: { id: "33710", nome: "Fari" } },
  politiche: { pagamento: { id: "p", nome: "P" } }, magazzino: { id: "sede", nome: "Sede" }, pubblicati: { "A-1": "110" }, ritirati: { "A-2": true },
  ultimoControllo: "2026-12-01T00:00:00Z", esauritoAttivo: true,
});

test("nuovoConto: con un'altra applicazione si dimentica tutto quello che era dell'ambiente vecchio", () => {
  const a = pieno();
  nuovoConto(a, "APP-PRD");
  assert.equal(a.conto, "APP-PRD");
  assert.deepEqual([a.consegnati, a.foto, a.pubblicati, a.ritirati, a.politiche], [{}, {}, {}, {}, {}]);
  assert.equal(a.magazzino, undefined);
  assert.equal(a.ultimoControllo, undefined);
  assert.deepEqual(a.categorie, { faro: { id: "33710", nome: "Fari" } });
});

test("nuovoConto: stessa applicazione (ricollegamento) non tocca niente", () => {
  const a = pieno();
  nuovoConto(a, "APP-SBX");
  assert.deepEqual(a, pieno());
});

test("impronta: diversa per ambiente e applicazione, senza mostrare l'App ID", () => {
  const p = impronta("produzione", "APP-PRD");
  assert.match(p, /^produzione-[0-9a-f]{8}$/);
  assert.notEqual(p, impronta("sandbox", "APP-PRD"));
  assert.notEqual(p, impronta("produzione", "APP-ALTRA"));
  assert.ok(!p.includes("APP"));
});
