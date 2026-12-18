// Fusione dei salvataggi dei dispositivi. Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { esitoPush, righePerse, rinomina, unisciConNumeri, unisciPush, type Push, type Stored, fondi, mappaCompleta } from "./archivio-unione.ts";

const S = "schema-x";
const base = (state: Record<string, unknown>): Stored => ({ schema: S, version: 3, state });
type R = Record<string, unknown>;

test("nuovi record per parts in cima", () => {
  const r = unisciPush(base({ parts: [{ id: "A" }, { id: "B" }] }), { schema: S, changes: { parts: [{ id: "N" }] } });
  assert.deepEqual((r.state!.parts as { id: string }[]).map((x) => x.id), ["N", "A", "B"]);
  assert.equal(r.version, 4);
});
test("record esistente sostituito per id", () => {
  const r = unisciPush(base({ parts: [{ id: "A", n: 1 }] }), { schema: S, changes: { parts: [{ id: "A", n: 2 }] } });
  assert.deepEqual(r.state!.parts, [{ id: "A", n: 2 }]);
});
test("audit in fondo, chiave id+ora", () => {
  const cur = [{ id: "E-1", at: "t1" }];
  const r = unisciPush(base({ audit: cur }), { schema: S, changes: { audit: [{ id: "E-1", at: "t2" }, { id: "E-1", at: "t1" }] } });
  assert.deepEqual(r.state!.audit, [{ id: "E-1", at: "t1" }, { id: "E-1", at: "t2" }]);
});
test("moduli e listini sostituiti interi; le altre liste non si possono sostituire", () => {
  const moduli = [{ id: "ambiente", attivo: false }];
  const r = unisciPush(base({ moduli: [], soggetti: [{ id: "S-a" }] }), { schema: S, whole: { moduli, soggetti: [] } as Push["whole"] });
  assert.deepEqual(r.state!.moduli, moduli);
  assert.deepEqual(r.state!.soggetti, [{ id: "S-a" }]);
});
test("contatori al massimo", () => {
  const r = unisciPush(base({ counters: { order: 5, docs: { P: 1, FT: 9 } } }), { schema: S, counters: { order: 3, docs: { P: 4, FT: 2 } } });
  assert.deepEqual(r.state!.counters, { order: 5, docs: { P: 4, FT: 9 } });
});
test("nessuno può sostituire l'archivio: assente o di un altro schema è 409", () => {
  assert.equal(esitoPush(base({}), { schema: "x" }), 409);
  assert.equal(esitoPush({ schema: "", version: 0, state: null }, { schema: S }), 409);
  assert.equal(esitoPush(base({}), { schema: S, changes: {} }), "unisci");
  // Anche un vecchio «replace» non toglie nulla
  const r = unisciPush(base({ parts: [{ id: "A" }] }), { schema: S, replace: true, state: { parts: [] } } as Push);
  assert.deepEqual(r.state!.parts, [{ id: "A" }]);
});

const partenza = () => base({ vehicles: [{ id: "V-000004", plate: "ZZ000ZZ" }], parts: [], wasteMoves: [], audit: [], soggetti: [], counters: { vehicle: 4, move: 0 } });
const ingresso = (plate: string, uid: string): Push => ({
  schema: S,
  changes: {
    vehicles: [{ id: "V-000005", plate, foto: "/api/allegati/V-000005x.jpg" }],
    parts: [{ id: "R-000001", vehicleId: "V-000005", plate }],
    wasteMoves: [{ id: "M-000001", at: `t-${uid}`, origin: "V-000005", numero: 1, registeredAt: "2026-12-18T09:00:00.000Z", plate }],
    audit: [{ id: "E-000001", at: `t-${uid}`, entityId: "V-000005", detail: `V-000005 · ${plate}` }],
  },
  nuovi: { vehicles: { "V-000005": `v${uid}` }, parts: { "R-000001": `r${uid}` }, wasteMoves: { "M-000001": `m${uid}` } },
  counters: { vehicle: 5, part: 1, move: 1 },
});

test("due telefoni con lo stesso numero: restano tutti e due i veicoli, con i loro pezzi e il loro registro", () => {
  const a = unisciConNumeri(partenza(), ingresso("AA111AA", "a"));
  assert.deepEqual(a.rinominati, {});
  const b = unisciConNumeri(a.stored, ingresso("BB222BB", "b"));
  assert.deepEqual(b.rinominati, { "V-000005": "V-000006", "R-000001": "R-000002", "M-000001": "M-000002" });
  const st = b.stored.state as Record<string, R[]>;
  for (const targa of ["AA111AA", "BB222BB"]) {
    const v = st.vehicles.find((x) => x.plate === targa)!;
    assert.equal(st.parts.find((x) => x.plate === targa)!.vehicleId, v.id);
    assert.equal(st.wasteMoves.find((x) => x.plate === targa)!.origin, v.id);
    assert.ok(st.audit.some((x) => x.entityId === v.id && x.detail === `${v.id} · ${targa}`));
  }
  assert.deepEqual(st.wasteMoves.map((m) => m.numero), [1, 2]);
  assert.deepEqual(b.stored.state!.counters, { vehicle: 6, part: 2, move: 2 });
  assert.deepEqual(righePerse(a.stored.state, b.stored.state), []);
});

test("risposta persa: lo stesso invio ripetuto non crea doppioni e ritrova il numero già dato", () => {
  const a = unisciConNumeri(partenza(), ingresso("AA111AA", "a")).stored;
  const b = unisciConNumeri(a, ingresso("BB222BB", "b")).stored;
  const ancora = unisciConNumeri(b, ingresso("BB222BB", "b"));
  assert.equal(ancora.rinominati["V-000005"], "V-000006");
  for (const k of ["vehicles", "parts", "wasteMoves", "audit"]) assert.equal((ancora.stored.state![k] as R[]).length, (b.state![k] as R[]).length, k);
  assert.deepEqual((ancora.stored.state!.wasteMoves as R[]).map((m) => m.numero), [1, 2]);
  assert.equal((ancora.stored.state!.vehicles as R[]).find((v) => v.id === "V-000005")!.plate, "AA111AA");
});

test("due persone sullo stesso veicolo: si scrivono solo i campi cambiati", () => {
  const s = base({ vehicles: [{ id: "V-1", km: 1, colore: "rosso", nota: "x", uid: "u" }] });
  const a = unisciPush(s, { schema: S, changes: { vehicles: [{ id: "V-1", km: 2, colore: "rosso", nota: "x" }] }, campi: { vehicles: { "V-1": ["km"] } } });
  const b = unisciPush(a, { schema: S, changes: { vehicles: [{ id: "V-1", km: 1, colore: "blu" }] }, campi: { vehicles: { "V-1": ["colore", "nota"] } } });
  assert.deepEqual(b.state!.vehicles, [{ id: "V-1", km: 2, colore: "blu", uid: "u" }]);
});

test("soggetti e magazzini aggiunti da due dispositivi: restano tutti", () => {
  const a = unisciPush(partenza(), { schema: S, changes: { soggetti: [{ id: "S-a" }] }, nuovi: { soggetti: { "S-a": "1" } } });
  const b = unisciPush(a, { schema: S, changes: { soggetti: [{ id: "S-b" }] }, nuovi: { soggetti: { "S-b": "2" } } });
  assert.deepEqual((b.state!.soggetti as R[]).map((x) => x.id), ["S-a", "S-b"]);
});

test("rinomina: solo il numero intero, non uno più lungo", () => {
  const m = { "V-000005": "V-000006", "V-000006": "V-000007" };
  assert.deepEqual(rinomina({ a: "V-000005 e V-000006", b: ["/veicoli/V-000005"], c: "V-0000051", d: "AV-000005", e: 5 }, m), { a: "V-000006 e V-000007", b: ["/veicoli/V-000006"], c: "V-0000051", d: "AV-000005", e: 5 });
});

test("righePerse dice cosa manca", () => {
  assert.deepEqual(righePerse({ vehicles: [{ id: "V-1" }, { id: "V-2" }] }, { vehicles: [{ id: "V-2" }] }), ["vehicles:V-1"]);
  assert.deepEqual(righePerse({ vehicles: [{ id: "V-1" }] }, null), ["vehicles:V-1"]);
  assert.deepEqual(righePerse(null, {}), []);
});

test("fondi: restano le foto aggiunte da tutti e due, e quella tolta resta tolta", () => {
  assert.deepEqual(fondi(["a", "b"], ["b", "mia"], ["a", "b", "sua"]), ["b", "sua", "mia"]);
  assert.deepEqual(fondi(undefined, ["mia"], ["sua"]), ["sua", "mia"]);
  assert.deepEqual(fondi([{ cosa: "x", url: "1" }], [{ cosa: "x", url: "1" }, { cosa: "y", url: "2" }], [{ url: "1", cosa: "x" }]), [{ cosa: "x", url: "1" }, { cosa: "y", url: "2" }]);
  assert.deepEqual(fondi({ a: 1, b: 1, c: 1 }, { a: 2, b: 1 }, { a: 1, b: 3, c: 1 }), { a: 2, b: 3 });
  assert.deepEqual(fondi([{ id: "1", p: 1, q: 1 }], [{ id: "1", p: 2, q: 1 }], [{ id: "1", p: 1, q: 5 }]), [{ id: "1", p: 2, q: 5 }]);
});

test("numero assegnato dal server già usato qui da un record non ancora inviato: quello si sposta", () => {
  assert.deepEqual(mappaCompleta({ "V-000001": "V-000002" }, ["V-000001", "V-000002", "V-000003"]), { "V-000001": "V-000002", "V-000002": "V-000004" });
  assert.deepEqual(mappaCompleta({}, ["V-000001"]), {});
});

test("rinomina anche le chiavi: i prezzi di un ordine seguono il pezzo", () => {
  assert.deepEqual(rinomina({ partIds: ["R-000001"], prices: { "R-000001": 80 } }, { "R-000001": "R-000002" }), { partIds: ["R-000002"], prices: { "R-000002": 80 } });
});
