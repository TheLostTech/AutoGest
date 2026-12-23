import { test } from "node:test";
import assert from "node:assert/strict";
import { unisciConNumeri, type Stored } from "./archivio-unione.ts";
import { aggiungiInSospeso, applicaCoda, fotoCaricata, leggiCoda, primaFoto, prossimoInvio, quante, segnaPartite, sostituisci, togliInviate, vuota, type CodaInSospeso, type Modifica } from "./sync-in-sospeso.ts";

const ORA = 1_800_000_000_000;
const S = "s-v12";
const L = { liste: ["vehicles", "parts", "audit", "wasteMoves"], interi: ["listini"] };
const salva = (c: unknown) => JSON.parse(JSON.stringify(c)) as CodaInSospeso; // come nel browser
const agg = (c: CodaInSospeso | null, modifiche: Modifica[], altro: { interi?: Record<string, unknown>; counters?: unknown } = {}, ora = ORA) => salva(aggiungiInSospeso(c, S, L, { modifiche, ...altro }, ora));

test("un record nuovo parte con il suo gettone, anche dopo settimane e dopo altre modifiche", () => {
  const v = { id: "V-000005", plate: "AA111AA" };
  let c = agg(null, [{ k: "vehicles", r: v }], { counters: { vehicle: 5 } });
  const g = prossimoInvio(c)!.corpo.nuovi!.vehicles!["V-000005"];
  assert.ok(g);
  c = agg(c, [{ k: "vehicles", r: { ...v, km: 3 }, prima: v }], {}, ORA + 60 * 86_400_000);
  const i = prossimoInvio(leggiCoda(c, S, L))!;
  assert.equal(i.corpo.nuovi!.vehicles!["V-000005"], g);
  assert.deepEqual(i.corpo.changes!.vehicles, [{ ...v, km: 3 }]);
  assert.deepEqual(i.corpo.counters, { vehicle: 5 });
});

test("di un record già noto si mandano i campi cambiati, sommando le modifiche", () => {
  const p0 = { id: "R-1", a: 1, b: 1, c: 1 };
  const p1 = { ...p0, a: 2 };
  let c = agg(null, [{ k: "parts", r: p1, prima: p0 }]);
  c = agg(c, [{ k: "parts", r: { ...p1, c: 2 }, prima: p1 }]);
  assert.deepEqual(prossimoInvio(c)!.corpo.campi, { parts: { "R-1": ["a", "c"] } });
  assert.equal(quante(c), 1);
});

test("dopo la conferma del server il diario si svuota", () => {
  const c = agg(null, [{ k: "vehicles", r: { id: "V-1" } }], { interi: { listini: [{ id: "base" }] }, counters: { vehicle: 1 } });
  const i = prossimoInvio(c)!;
  assert.deepEqual(i.corpo.whole, { listini: [{ id: "base" }] });
  assert.equal(togliInviate(c, i), null);
  assert.ok(vuota(null));
  assert.equal(prossimoInvio(null), null);
});

test("una modifica fatta mentre l'invio è in viaggio resta nel diario", () => {
  const v = { id: "V-000005", plate: "AA111AA" };
  let c = agg(null, [{ k: "vehicles", r: v }]);
  const i = prossimoInvio(c)!;
  c = agg(c, [{ k: "vehicles", r: { ...v, km: 9 }, prima: v }, { k: "vehicles", r: { id: "V-000006" } }]);
  const resto = togliInviate(c, i)!;
  const dopo = prossimoInvio(resto)!.corpo;
  assert.deepEqual(dopo.changes!.vehicles!.map((r) => r.id), ["V-000005", "V-000006"]);
  assert.deepEqual(Object.keys(dopo.nuovi!.vehicles!), ["V-000006"]); // V-000005 ora è noto al server
  assert.ok(dopo.campi!.vehicles!["V-000005"].includes("km"));
});

test("righe del registro attività con lo stesso numero ma ora diversa restano tutte e due", () => {
  const c = agg(null, [{ k: "audit", r: { id: "E-1", at: "t1" } }, { k: "audit", r: { id: "E-1", at: "t2" } }]);
  assert.equal(prossimoInvio(c)!.corpo.changes!.audit!.length, 2);
  assert.equal(quante(c), 0); // non si contano come lavoro da inviare
});

test("con molti dati l'invio si divide, i veicoli per primi, e alla fine parte tutto", () => {
  const grande = "x".repeat(400);
  let c: CodaInSospeso | null = agg(null, [
    ...[1, 2, 3].map((n) => ({ k: "parts", r: { id: `R-${n}`, grande } })),
    { k: "vehicles", r: { id: "V-1", grande } },
  ], { interi: { listini: [] }, counters: { part: 3 } });
  const ordine: unknown[] = [];
  let giri = 0;
  for (let i = prossimoInvio(c, 900); i; i = prossimoInvio(c, 900)) {
    ordine.push(...Object.values(i.corpo.changes!).flat().map((r) => r!.id));
    if (!i.ultimo) assert.equal(i.corpo.whole, undefined);
    c = togliInviate(c, i);
    assert.ok(++giri < 10);
  }
  assert.deepEqual(ordine, ["V-1", "R-1", "R-2", "R-3"]);
  assert.equal(giri, 2);
});

test("il diario manomesso o rovinato non passa; quello di un altro schema nemmeno", () => {
  const c = agg(null, [{ k: "parts", r: { id: "R-1" } }]);
  const i = prossimoInvio(leggiCoda({ ...c, replace: true, state: {}, voci: [...c.voci, { k: "segreto", r: { id: "X" } }, { k: "parts", r: { senza: 1 } }, 7] }, S, L))!;
  assert.deepEqual(Object.keys(i.corpo).sort(), ["changes", "nuovi", "schema"]);
  assert.equal(i.corpo.changes!.parts!.length, 1);
  assert.equal(leggiCoda(c, "altro", L), null);
  for (const x of [null, "x", { v: 1, schema: S, voci: "x" }]) assert.equal(leggiCoda(x, S, L), null);
});

test("le code della versione precedente si mandano ancora, con il record intero", () => {
  const vecchia = { v: 1, schema: S, voci: [{ k: "vehicles", r: { id: "V-2", km: 1 }, at: 0 }], counters: { valori: { vehicle: 2, docs: { FT: 5, testo: "x" } }, at: 0 }, pagamento: true };
  const i = prossimoInvio(leggiCoda(vecchia, S, L))!.corpo;
  assert.deepEqual(i, { schema: S, changes: { vehicles: [{ id: "V-2", km: 1 }] }, counters: { vehicle: 2, docs: { FT: 5 } } });
});

test("riaperta l'app, le modifiche del diario tornano sopra la copia vecchia", () => {
  const v = { id: "V-1", km: 1, colore: "rosso" };
  const c = agg(null, [{ k: "vehicles", r: { ...v, km: 2 }, prima: v }, { k: "vehicles", r: { id: "V-2" } }], { counters: { vehicle: 2 } });
  const s = applicaCoda({ vehicles: [{ ...v, colore: "blu" }], counters: { vehicle: 1, part: 4 } }, c);
  assert.deepEqual(s.vehicles, [{ id: "V-2" }, { id: "V-1", km: 2, colore: "blu" }]);
  assert.deepEqual(s.counters, { vehicle: 2, part: 4 });
  assert.deepEqual(applicaCoda({}, null), {});
});

test("foto rimaste nel telefono: si trovano e si sostituiscono con l'indirizzo", () => {
  const f = "data:image/jpeg;base64,AAAA";
  const c = agg(null, [{ k: "parts", r: { id: "R-1", photos: ["/api/foto/a.jpg", f] } }]);
  assert.equal(primaFoto(c, new Set()), f);
  assert.equal(primaFoto(c, new Set([f])), null);
  const d = sostituisci(c, f, "/api/foto/b.jpg");
  assert.deepEqual(d.voci[0].r.photos, ["/api/foto/a.jpg", "/api/foto/b.jpg"]);
  assert.equal(sostituisci(d, f, "x"), d);
});

test("mille giri a caso con due telefoni, reti che cadono e risposte perse: nessun veicolo sparisce", () => {
  let seme = 7;
  const caso = (n: number) => (seme = (seme * 1103515245 + 12345) % 2147483648) % n;
  let server: Stored = { schema: S, version: 1, state: { vehicles: [], parts: [], audit: [], wasteMoves: [], counters: { vehicle: 0 } } };
  type Tel = { st: { vehicles: Record<string, unknown>[]; counters: { vehicle: number } }; c: CodaInSospeso | null };
  const tel: Tel[] = [0, 1].map(() => ({ st: { vehicles: [], counters: { vehicle: 0 } }, c: null }));
  const targhe = new Map<string, number>(); // targa → km dell'ultima modifica
  for (let g = 0; g < 1000; g++) {
    const t = tel[caso(2)];
    const azione = caso(4);
    if (azione === 0) {
      const n = t.st.counters.vehicle + 1;
      const r = { id: `V-${String(n).padStart(6, "0")}`, targa: `T${g}`, km: 0 };
      t.st = { vehicles: [r, ...t.st.vehicles], counters: { vehicle: n } };
      targhe.set(`T${g}`, 0);
      t.c = agg(t.c, [{ k: "vehicles", r }], { counters: t.st.counters });
    } else if (azione === 1 && t.st.vehicles.length) {
      const prima = t.st.vehicles[caso(t.st.vehicles.length)];
      const r = { ...prima, km: g };
      t.st = { ...t.st, vehicles: t.st.vehicles.map((v) => (v === prima ? r : v)) };
      targhe.set(prima.targa as string, g);
      t.c = agg(t.c, [{ k: "vehicles", r, prima }]);
    } else {
      const i = prossimoInvio(t.c);
      if (i) {
        const esito = caso(3);
        if (esito === 0) continue; // rete assente
        const u = unisciConNumeri(server, salva(i.corpo) as never);
        server = u.stored;
        if (esito === 1) continue; // scritto, ma la risposta si è persa
        const m = u.rinominati;
        const cambia = (x: string) => m[x] ?? x;
        t.c = togliInviate(t.c, i);
        t.st = { ...t.st, vehicles: t.st.vehicles.map((v) => ({ ...v, id: cambia(v.id as string) })) };
      }
      if (!t.c) t.st = salva(server.state) as unknown as Tel["st"];
    }
  }
  for (const t of tel) for (let i = prossimoInvio(t.c); i; i = prossimoInvio(t.c)) {
    server = unisciConNumeri(server, i.corpo).stored;
    t.c = togliInviate(t.c, i);
  }
  const v = server.state!.vehicles as { id: string; targa: string }[];
  assert.deepEqual(v.map((x) => x.targa).sort(), [...targhe.keys()].sort());
  assert.equal(new Set(v.map((x) => x.id)).size, v.length);
});

const FOTO = "data:image/jpeg;base64,AAAA";
const vuoto = (): Stored => ({ schema: S, version: 1, state: { vehicles: [], parts: [], audit: [], wasteMoves: [], counters: {} } });
const manda = (s: Stored, c: CodaInSospeso | null) => unisciConNumeri(s, salva(prossimoInvio(c)!.corpo) as never).stored;

test("una foto che non si carica non ferma il veicolo; caricata, arriva anche lei", () => {
  let c: CodaInSospeso | null = agg(null, [{ k: "vehicles", r: { id: "V-1", plate: "A", photos: ["/1", FOTO] } }]);
  const i = prossimoInvio(c)!;
  assert.deepEqual(i.corpo.changes!.vehicles![0].photos, ["/1"]);
  c = segnaPartite(c, i);
  let s = manda(vuoto(), c);
  c = togliInviate(c, i);
  assert.equal(prossimoInvio(c), null); // niente giri a vuoto mentre la foto aspetta
  assert.equal(quante(c), 1);
  c = fotoCaricata(c, FOTO, "/2");
  s = manda(s, c);
  assert.deepEqual((s.state!.vehicles as { photos: string[] }[])[0].photos, ["/1", "/2"]);
  assert.equal(togliInviate(c, prossimoInvio(c)!), null);
});

test("risposta persa e foto caricata nel frattempo: la foto arriva lo stesso, su un record nuovo e su uno noto", () => {
  for (const prima of [undefined, { id: "V-1", photos: ["/1"] }]) {
    const s0 = vuoto();
    if (prima) s0.state!.vehicles = [prima];
    let c: CodaInSospeso | null = agg(null, [{ k: "vehicles", r: { id: "V-1", photos: ["/1", FOTO] }, prima }]);
    const i = prossimoInvio(c)!;
    c = segnaPartite(c, i);
    let s = unisciConNumeri(s0, salva(i.corpo) as never).stored; // scritto, risposta persa
    c = fotoCaricata(c, FOTO, "/2");
    s = manda(s, c);
    assert.deepEqual((s.state!.vehicles as { photos: string[] }[])[0].photos, ["/1", "/2"]);
  }
});

test("risposta persa: l'invio ripetuto non annulla quello che un altro ha cambiato dopo", () => {
  const p = { id: "R-1", status: "bozza", photos: ["/1"] };
  const c = agg(null, [{ k: "parts", r: { ...p, status: "disponibile", photos: ["/1", "/2"] }, prima: p }]);
  let s = vuoto();
  s.state!.parts = [p];
  s = manda(s, c);
  s.state!.parts = [{ ...p, status: "venduto", photos: ["/1"] }];
  s = manda(s, c);
  assert.deepEqual(s.state!.parts, [{ ...p, status: "venduto", photos: ["/1"] }]);
});

test("record nuovo rimandato dopo che un altro ci ha lavorato: restano le sue modifiche e le mie successive", () => {
  const v = { id: "V-000001", plate: "A", note: "" };
  let c: CodaInSospeso | null = agg(null, [{ k: "vehicles", r: v }]);
  const i = prossimoInvio(c)!;
  c = segnaPartite(c, i);
  let s = unisciConNumeri(vuoto(), salva(i.corpo) as never).stored; // scritto, risposta persa
  s.state!.vehicles = (s.state!.vehicles as Record<string, unknown>[]).map((x) => ({ ...x, bonifica: { by: "B" } }));
  c = agg(c, [{ k: "vehicles", r: { ...v, note: "mia" }, prima: v }]);
  s = manda(s, c);
  const [x] = s.state!.vehicles as Record<string, unknown>[];
  assert.deepEqual([x.note, x.bonifica, (s.state!.vehicles as unknown[]).length], ["mia", { by: "B" }, 1]);
});
