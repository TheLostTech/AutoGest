// Attesa dello smontaggio: il veicolo bonificato resta intero finché c'è posto nello smontaggio, al massimo
// 11 mesi dall'ingresso. Si eseguono con: npm test
process.env.TZ = "Europe/Rome";

import { test } from "node:test";
import assert from "node:assert/strict";
import { attesaStato, scadenzaAttesa } from "./periodo.ts";
import { attesaClock, buildAgenda } from "./agenda.ts";
import type { Vehicle } from "./types.ts";

const giornoDi = (iso: string) => {
  const d = new Date(iso);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()];
};

test("scadenza: 11 mesi dall'ingresso, a fine giornata", () => {
  const due = new Date(scadenzaAttesa("2026-11-16T09:00:00+01:00"));
  assert.deepEqual(giornoDi(due.toISOString()), [2027, 10, 16]);
  assert.deepEqual([due.getHours(), due.getMinutes()], [23, 59]);
});

test("scadenza: se il giorno non esiste si prende l'ultimo del mese", () => {
  assert.deepEqual(giornoDi(scadenzaAttesa("2027-03-31T10:00:00+02:00")), [2028, 2, 29]);
  assert.deepEqual(giornoDi(scadenzaAttesa("2026-01-31T10:00:00+01:00")), [2026, 12, 31]);
});

test("ingresso alle 23:30 italiane: conta il giorno italiano", () => {
  assert.deepEqual(giornoDi(scadenzaAttesa("2026-11-30T23:30:00+01:00")), [2027, 10, 30]);
});

test("lontano dalla scadenza: giorni rimasti, livello ok", () => {
  const s = attesaStato("2026-11-16T09:00:00+01:00", new Date("2026-11-18T10:00:00+01:00"));
  assert.equal(s.days, 2);
  assert.equal(s.left, 332);
  assert.equal(s.level, "ok");
  assert.equal(s.label, "In attesa · mancano 332 giorni");
});

test("livelli: oltre 60 ok, da 60 attenzione, da 30 vicina, dopo la data scaduta", () => {
  const intake = "2026-01-10T09:00:00+01:00"; // scade il 10/12/2026
  const a = (giorno: string) => attesaStato(intake, new Date(`${giorno}T10:00:00+01:00`));
  assert.equal(a("2026-10-10").left, 61);
  assert.equal(a("2026-10-10").level, "ok");
  assert.equal(a("2026-10-11").level, "attenzione");
  assert.equal(a("2026-11-09").level, "attenzione");
  assert.equal(a("2026-11-10").level, "vicina");
  const oggi = a("2026-12-10");
  assert.equal(oggi.left, 0);
  assert.equal(oggi.level, "vicina");
  assert.equal(oggi.label, "Attesa: scade oggi");
  const dopo = a("2026-12-13");
  assert.equal(dopo.level, "scaduta");
  assert.equal(dopo.label, "Attesa scaduta da 3 giorni");
});

const veicolo = (giorniFa: number, extra: Partial<Vehicle> = {}): Vehicle => {
  const intake = new Date();
  intake.setDate(intake.getDate() - giorniFa);
  intake.setHours(12, 0, 0, 0);
  return {
    id: "V-000200",
    plate: "GA200ZK",
    vin: "ZFA31200000123456",
    make: "Fiat",
    model: "Punto",
    version: "",
    platform: "fiat-punto",
    year: 2010,
    fuel: "benzina",
    intakeAt: intake.toISOString(),
    dossier: { number: "", kind: "", status: "da registrare" },
    verification: "verificato",
    work: "accettato",
    createdBy: "prova",
    bonifica: { at: intake.toISOString(), by: "prova", items: [], residualKg: 900, semplice: true },
    ...extra,
  };
};
const smonta = (v: Vehicle) => buildAgenda({ vehicles: [v], parts: [], orders: [], rules: [] }, "smontatore").find((i) => i.id === `smonta-${v.id}`);

test("agenda: niente «Avvia lo smontaggio» finché la scadenza è lontana", () => {
  assert.equal(smonta(veicolo(30)), undefined);
});

test("agenda: negli ultimi 30 giorni la voce c'è, con la scadenza dell'attesa", () => {
  const v = veicolo(320);
  const voce = smonta(v);
  assert.ok(voce);
  assert.equal(voce.due, scadenzaAttesa(v.intakeAt));
});

test("niente conto se non è bonificato o se lo smontaggio è partito", () => {
  assert.equal(attesaClock(veicolo(320, { bonifica: undefined })), null);
  assert.equal(smonta(veicolo(320, { bonifica: undefined })), undefined);
  assert.equal(attesaClock(veicolo(320, { work: "in smontaggio" })), null);
  assert.equal(attesaClock(veicolo(320, { work: "smontato" })), null);
  assert.ok(attesaClock(veicolo(320)));
});
