// Piantina del magazzino: scaffali e file in cortile. Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Location, Part } from "./types.ts";
import { WAREHOUSES, isPila, locLong, locToString, parseShelf, shelfPath, splitShelfCode, type Warehouse } from "./warehouse.ts";
import {
  altezzaInPila,
  elementoDi,
  filaPerTipo,
  fuoriPiantina,
  lato,
  piantinaAuto,
  pila,
  posizioni,
  postoLibero,
  primaLibera,
  problemi,
  prossimaFila,
  prossimoScaffale,
  pezziSenzaPosto,
  spiegaSenzaPosto,
  staQui,
  type ElFila,
  type ElScaffale,
  type Piantina,
} from "./piantina.ts";

let n = 0;
const pezzo = (location: Location | undefined, extra: Partial<Part> = {}): Part =>
  ({ id: `R-${String(++n).padStart(6, "0")}`, vehicleId: "", typeId: "porta", description: "", condition: "B", status: "disponibile", oemVerified: false, photos: [], labelPrints: 0, createdAt: "2026-12-01T08:00:00Z", createdBy: "t", location, ...extra }) as Part;

const sc = (x: Partial<ElScaffale> = {}): ElScaffale => ({ tipo: "scaffale", id: `s${++n}`, x: 0, y: 0, taglia: "piccolo", corsia: "T01", scaffale: "101", ripiani: 3, colonne: 2, ...x });
const fi = (x: Partial<ElFila> = {}): ElFila => ({ tipo: "fila", id: `f${++n}`, x: 0, y: 4, codice: "F1", nome: "Porte", pile: 3, ...x });
const mag = (piantina?: Piantina): Warehouse => ({ id: "P", name: "Piazzale", desc: "", categories: [], corsie: 0, scaffali: 0, ripiani: "", contenitori: 0, perSlot: 2, piantina });

test("pila: codice P/F1-2, scritto, letto dal QR, descritto", () => {
  const l: Location = { mag: "P", corsia: "F1", scaffale: "2", ripiano: "" };
  assert.ok(isPila(l));
  assert.ok(!isPila({ corsia: "T01", ripiano: "" }));
  assert.ok(!isPila({ corsia: "F1", ripiano: "A" }));
  assert.equal(locToString(l), "P/F1-2");
  assert.equal(locLong(l), "Mag P · Fila F1 · Pila 2");
  assert.equal(shelfPath(l), "/u/P/F1-2");
  assert.deepEqual(splitShelfCode("p/f1-02"), l);
  assert.deepEqual(splitShelfCode("https://miopiazzale.it/u/P/F1-2"), l);
  assert.deepEqual(parseShelf("P/F1-2", WAREHOUSES), l);
  // Le ubicazioni di sempre non cambiano
  assert.equal(locToString({ mag: "1", corsia: "T01", scaffale: "103", ripiano: "B", contenitore: "2" }), "1/T01-103-B-2");
  assert.deepEqual(splitShelfCode("1/T01-103-B-2"), { mag: "1", corsia: "T01", scaffale: "103", ripiano: "B", contenitore: "2" });
  assert.equal(splitShelfCode("1/T01-103"), undefined);
});

test("piantina: misure degli elementi, sovrapposizioni, bordi", () => {
  assert.deepEqual(lato(sc({ taglia: "grande" })), { w: 3, h: 1 });
  assert.deepEqual(lato(sc({ taglia: "piccolo", ruotato: true })), { w: 1, h: 2 });
  assert.deepEqual(lato(fi({ pile: 4 })), { w: 4, h: 1 });
  const a = sc({ x: 0, y: 0 });
  const p: Piantina = { larghezza: 6, altezza: 6, elementi: [a] };
  assert.ok(staQui(p, a));
  assert.ok(!staQui(p, sc({ x: 1, y: 0 })), "si sovrappone");
  assert.ok(staQui(p, sc({ x: 2, y: 0 })));
  assert.ok(!staQui(p, sc({ x: 5, y: 0 })), "esce a destra");
  assert.deepEqual(postoLibero(p, sc()), { x: 2, y: 0 });
  assert.equal(postoLibero({ larghezza: 2, altezza: 1, elementi: [a] }, sc()), undefined);
});

test("piantina: posizioni di scaffali (ripiani dal basso, colonne) e pile", () => {
  const p: Piantina = { larghezza: 10, altezza: 10, elementi: [sc({ ripiani: 2, colonne: 2 }), sc({ scaffale: "102", x: 3, ripiani: 1, colonne: 0 }), fi({ pile: 2 })] };
  assert.deepEqual(posizioni("P", p).map(locToString), ["P/T01-101-A-1", "P/T01-101-A-2", "P/T01-101-B-1", "P/T01-101-B-2", "P/T01-102-A", "P/F1-1", "P/F1-2"]);
  assert.equal(elementoDi(p, { mag: "P", corsia: "T01", scaffale: "101", ripiano: "B", contenitore: "2" })?.tipo, "scaffale");
  // Sul ripiano senza contenitore va bene, come oggi
  assert.ok(elementoDi(p, { mag: "P", corsia: "T01", scaffale: "101", ripiano: "B" }));
  assert.equal(elementoDi(p, { mag: "P", corsia: "T01", scaffale: "101", ripiano: "C" }), undefined, "ripiano che non c'è");
  assert.equal(elementoDi(p, { mag: "P", corsia: "T01", scaffale: "101", ripiano: "A", contenitore: "3" }), undefined, "colonna che non c'è");
  assert.equal(elementoDi(p, { mag: "P", corsia: "T01", scaffale: "102", ripiano: "A", contenitore: "1" }), undefined, "ripiano intero");
  assert.equal(elementoDi(p, { mag: "P", corsia: "F1", scaffale: "2", ripiano: "" })?.tipo, "fila");
  assert.equal(elementoDi(p, { mag: "P", corsia: "F1", scaffale: "3", ripiano: "" }), undefined, "pila che non c'è");
});

test("pila: il pezzo nuovo va in cima, l'altezza viene dall'ordine di arrivo", () => {
  const l: Location = { mag: "P", corsia: "F1", scaffale: "1", ripiano: "" };
  const sotto = pezzo(l, { posatoAt: "2026-12-01T09:00:00Z" });
  const mezzo = pezzo(l, { createdAt: "2026-12-02T09:00:00Z" }); // senza posatoAt vale la data di creazione
  const sopra = pezzo(l, { posatoAt: "2026-12-03T09:00:00Z" });
  const venduto = pezzo(l, { posatoAt: "2026-12-04T09:00:00Z", status: "venduto" });
  const altra = pezzo({ ...l, scaffale: "2" }, { posatoAt: "2026-12-05T09:00:00Z" });
  const parts = [sotto, mezzo, sopra, venduto, altra];
  assert.deepEqual(pila("P", "F1", "1", parts).map((p) => p.id), [sopra.id, mezzo.id, sotto.id]);
  assert.equal(altezzaInPila(sopra, parts), 1);
  assert.equal(altezzaInPila(sotto, parts), 3);
  assert.equal(altezzaInPila(pezzo({ mag: "1", corsia: "T01", scaffale: "101", ripiano: "A" }), parts), undefined);
});

test("piantina automatica: i magazzini di oggi diventano scaffali, i codici dei pezzi non cambiano", () => {
  const w = WAREHOUSES.find((x) => x.id === "1")!;
  const strano = pezzo({ mag: "1", corsia: "T09", scaffale: "150", ripiano: "B", contenitore: "1" });
  const fuoriRipiano = pezzo({ mag: "1", corsia: "T01", scaffale: "101", ripiano: "Z" });
  const normale = pezzo({ mag: "1", corsia: "T02", scaffale: "104", ripiano: "C", contenitore: "3" });
  const parts = [strano, fuoriRipiano, normale];
  const p = piantinaAuto(w, parts);
  // 6 corsie × 8 scaffali previsti + quello scritto a mano in una corsia in più
  assert.equal(p.elementi.length, 6 * 8 + 1);
  assert.deepEqual(problemi(p), []);
  const t01 = p.elementi.find((e) => e.tipo === "scaffale" && e.corsia === "T01" && e.scaffale === "101") as ElScaffale;
  assert.equal(t01.ripiani, 5);
  assert.equal(t01.colonne, 4);
  assert.equal(t01.taglia, "piccolo");
  assert.ok(elementoDi(p, strano.location!));
  assert.ok(elementoDi(p, normale.location!));
  // Il ripiano Z non è una lettera dei ripiani: il pezzo resta dov'è e compare tra quelli fuori piantina
  assert.deepEqual(fuoriPiantina("1", p, parts).map((x) => x.id), [fuoriRipiano.id]);
  // Magazzino senza struttura: la piantina nasce dalle ubicazioni scritte
  const libero = { ...mag(), id: "9" };
  const scritti = [pezzo({ mag: "9", corsia: "A", scaffale: "3", ripiano: "B" }), pezzo({ mag: "9", corsia: "B", scaffale: "1", ripiano: "A" })];
  const pl = piantinaAuto(libero, scritti);
  assert.deepEqual(pl.elementi.map((e) => (e.tipo === "scaffale" ? `${e.corsia}-${e.scaffale}:${e.ripiani}` : "")), ["A-3:2", "B-1:1"]);
  assert.deepEqual(fuoriPiantina("9", pl, scritti), []);
});

test("piantina: non si toglie uno scaffale, un ripiano o una pila con pezzi sopra", () => {
  const s = sc({ ripiani: 3, colonne: 2 });
  const f = fi({ pile: 3 });
  const prima: Piantina = { larghezza: 10, altezza: 10, elementi: [s, f] };
  const suC = pezzo({ mag: "P", corsia: "T01", scaffale: "101", ripiano: "C", contenitore: "1" });
  const inPila3 = pezzo({ mag: "P", corsia: "F1", scaffale: "3", ripiano: "" });
  const giaFuori = pezzo({ mag: "P", corsia: "T07", scaffale: "1", ripiano: "A" });
  const parts = [suC, inPila3, giaFuori];
  assert.deepEqual(pezziSenzaPosto("P", prima, { ...prima, elementi: [{ ...s, ripiani: 2 }, f] }, parts).map((x) => x.id), [suC.id]);
  assert.deepEqual(pezziSenzaPosto("P", prima, { ...prima, elementi: [s, { ...f, pile: 2 }] }, parts).map((x) => x.id), [inPila3.id]);
  assert.deepEqual(pezziSenzaPosto("P", prima, { ...prima, elementi: [f] }, parts).map((x) => x.id), [suC.id]);
  assert.deepEqual(pezziSenzaPosto("P", prima, { ...prima, elementi: [{ ...s, scaffale: "201" }, f] }, parts).map((x) => x.id), [suC.id], "cambiare numero è come togliere");
  // Spostare o ruotare non toglie niente; un pezzo già fuori piantina non blocca
  assert.deepEqual(pezziSenzaPosto("P", prima, { ...prima, elementi: [{ ...s, x: 5, ruotato: true }, { ...f, y: 8 }] }, parts), []);
  assert.match(spiegaSenzaPosto([suC, inPila3]), /T01-101-C-1 \(1 pezzo\), pila F1-3 \(1 pezzo\)/);
});

test("piantina: problemi che impediscono di salvare", () => {
  const a = sc();
  assert.deepEqual(problemi({ larghezza: 10, altezza: 10, elementi: [a] }), []);
  assert.ok(problemi({ larghezza: 10, altezza: 10, elementi: [a, sc({ x: 4 })] }).some((x) => /due volte lo scaffale T01-101/.test(x)));
  assert.ok(problemi({ larghezza: 10, altezza: 10, elementi: [fi(), fi({ y: 6 })] }).some((x) => /due volte la fila F1/.test(x)));
  assert.ok(problemi({ larghezza: 10, altezza: 10, elementi: [a, sc({ scaffale: "102", x: 1 })] }).some((x) => /copre/.test(x)));
  assert.ok(problemi({ larghezza: 10, altezza: 10, elementi: [fi({ codice: "X" })] }).some((x) => /F e un numero/.test(x)));
});

test("piantina: numerazione dei nuovi scaffali e delle nuove file", () => {
  const p: Piantina = { larghezza: 20, altezza: 10, elementi: [sc({ scaffale: "101" }), sc({ scaffale: "104", x: 3 }), fi({ codice: "F1" }), fi({ codice: "F3", y: 6 })] };
  assert.equal(prossimoScaffale(p, "T01", {}), "105");
  assert.equal(prossimoScaffale(p, "T02", {}), "101");
  assert.equal(prossimoScaffale(p, "T02", { primoScaffale: 1 }), "1");
  assert.equal(prossimaFila(p), "F2");
});

test("prima posizione libera: porte nella pila più bassa della loro fila, gli altri sugli scaffali della piantina", () => {
  const f = fi({ pile: 3, tipi: ["porta", "cofano"] });
  const s = sc({ ripiani: 2, colonne: 0 });
  const w = mag({ larghezza: 10, altezza: 10, elementi: [s, f] });
  const pileLoc = (k: string): Location => ({ mag: "P", corsia: "F1", scaffale: k, ripiano: "" });
  const parts = [pezzo(pileLoc("1")), pezzo(pileLoc("1")), pezzo(pileLoc("2")), pezzo(pileLoc("3")), pezzo(pileLoc("3"))];
  assert.deepEqual(primaLibera(w, parts, "porta", [w]), pileLoc("2"));
  assert.deepEqual(filaPerTipo([WAREHOUSES[0], w], "cofano")?.fila.codice, "F1");
  assert.equal(filaPerTipo([w], "alternatore"), undefined);
  // perSlot 2: il ripiano A è pieno con due pezzi, si passa al B
  const full = [pezzo({ mag: "P", corsia: "T01", scaffale: "101", ripiano: "A" }), pezzo({ mag: "P", corsia: "T01", scaffale: "101", ripiano: "A" })];
  assert.deepEqual(primaLibera(w, full, "alternatore", [w]), { mag: "P", corsia: "T01", scaffale: "101", ripiano: "B", contenitore: undefined });
  // Senza piantina salvata: come sempre
  const m1 = WAREHOUSES[0];
  assert.deepEqual(primaLibera(m1, [], "alternatore", WAREHOUSES), { mag: "1", corsia: "T01", scaffale: "101", ripiano: "A", contenitore: "1" });
});
