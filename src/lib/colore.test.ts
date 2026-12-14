// Colore del veicolo sui pezzi di carrozzeria. Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { colorePezzo, hexColore, normColore, verniciato } from "./colore.ts";

test("colore: scrittura pulita, i colori dell'elenco col loro nome", () => {
  assert.equal(normColore("  grigio "), "Grigio");
  assert.equal(normColore("NERO"), "Nero");
  assert.equal(normColore("blu  notte"), "Blu notte");
  assert.equal(normColore(""), undefined);
  assert.equal(normColore(undefined), undefined);
  assert.equal(hexColore("rosso"), "#b3201f");
  assert.equal(hexColore("Blu notte"), undefined);
});

test("colore: lo ereditano solo i pezzi verniciati", () => {
  const v = { color: "grigio" };
  assert.equal(colorePezzo({ typeId: "porta" }, v), "Grigio");
  assert.equal(colorePezzo({ typeId: "cofano" }, v), "Grigio");
  assert.equal(colorePezzo({ typeId: "portellone" }, v), "Grigio");
  assert.equal(colorePezzo({ typeId: "alternatore" }, v), undefined);
  assert.equal(colorePezzo({ typeId: "cristallo" }, v), undefined);
  assert.equal(colorePezzo({ typeId: "porta" }, { color: "" }), undefined);
  assert.equal(colorePezzo({ typeId: "porta" }, undefined), undefined);
  assert.ok(verniciato("paraurti-post"));
  assert.ok(!verniciato("cerniera-porta"));
});

test("colore: i pezzi verniciati sono tipi veri del catalogo", async () => {
  const { PART_TYPES } = await import("./catalog.ts");
  const { VERNICIATI } = await import("./colore.ts");
  const ids = new Set(PART_TYPES.map((t) => t.id));
  for (const id of VERNICIATI) assert.ok(ids.has(id), id);
});

test("colore negli annunci: titolo, caratteristiche, descrizione", async () => {
  const { aspectsFor, generateText, buildTitle } = await import("./annuncio-testo.ts");
  assert.equal(aspectsFor({ tipo: "Porta", marca: "Fiat", colore: "Grigio" })["Colore"], "Grigio");
  assert.ok(!("Colore" in aspectsFor({ tipo: "Alternatore", marca: "Fiat" })));
  const t = generateText({ tipo: "Porta", lato: "Anteriore sx", colore: "Grigio", marca: "Fiat", modello: "Panda", anno: 2015, condizione: "Buono", spiegazione: "", spedibile: false, quanti: 1 });
  assert.match(t.titolo, /^Porta Anteriore sx grigio Fiat Panda/);
  assert.match(t.descrizione, /Colore: Grigio/);
  // Titolo troppo lungo: il colore si toglie per primo, resta nelle caratteristiche
  const lungo = buildTitle({ tipo: "Paraurti posteriore completo di sensori", colore: "Argento", marca: "Alfa Romeo", modello: "Giulietta Sprint", versione: "1.4 T-Jet 120 CV", anni: "2014", oem: "156123456" });
  assert.ok(lungo.length <= 80);
  assert.ok(!/argento/.test(lungo));
});

test("colore negli annunci: porte uguali di colore diverso non vanno nello stesso annuncio", async () => {
  const { groupKey } = await import("./annunci.ts");
  const p = { typeId: "porta", oem: "51842512", oemVerified: true, side: "Anteriore sx", condition: "B" } as Parameters<typeof groupKey>[0];
  assert.notEqual(groupKey(p, false, "Rosso"), groupKey(p, false, "Grigio"));
  assert.equal(groupKey(p, false, "Grigio"), groupKey(p, false, "grigio"));
  assert.equal(groupKey(p, false), groupKey(p, false, undefined));
});

test("colore cambiato sul veicolo: gli annunci riscrivono il testo", async () => {
  const { listingFieldsChanged } = await import("./annunci.ts");
  const v = { make: "Fiat", model: "Panda", version: "", year: 2015, km: 1000 };
  assert.equal(listingFieldsChanged({ ...v, color: "Grigio" }, { ...v, color: "Rosso" }).text, true);
  assert.equal(listingFieldsChanged({ ...v, color: "Grigio" }, { ...v, color: "Grigio" }).text, false);
});
