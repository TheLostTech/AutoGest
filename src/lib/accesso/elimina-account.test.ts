// Regole di «Elimina account» (App Store 5.1.1(v), Google Play). Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONFERMA_ELIMINA,
  chiusuraDaMetadata,
  confermaValida,
  daCancellare,
  fineConservazione,
  metadataChiusa,
  metadataCancellata,
  pianoEliminazione,
  type AziendaDelPiano,
} from "./elimina-account.ts";

const az = (id: string, membri: AziendaDelPiano["membri"], extra: Partial<AziendaDelPiano> = {}): AziendaDelPiano => ({ id, nome: `Azienda ${id}`, demo: false, membri, ...extra });
const tit = (userId: string, sospeso = false) => ({ userId, ruoli: ["responsabile" as const], sospeso });
const dip = (userId: string) => ({ userId, ruoli: ["vendite" as const], sospeso: false });

test("il dipendente elimina solo il suo account: l'azienda continua", () => {
  const p = pianoEliminazione({ userId: "u2", superadmin: false, aziende: [az("a", [tit("u1"), dip("u2")])] });
  assert.deepEqual(p, { chiudi: [], lascia: ["a"] });
});

test("l'ultimo titolare chiude anche l'azienda", () => {
  const p = pianoEliminazione({ userId: "u1", superadmin: false, aziende: [az("a", [tit("u1"), dip("u2")])] });
  assert.deepEqual(p, { chiudi: [{ id: "a", nome: "Azienda a" }], lascia: [] });
});

test("con un altro titolare attivo l'azienda continua; uno sospeso non conta", () => {
  assert.deepEqual(pianoEliminazione({ userId: "u1", superadmin: false, aziende: [az("a", [tit("u1"), tit("u3")])] }), { chiudi: [], lascia: ["a"] });
  assert.deepEqual(pianoEliminazione({ userId: "u1", superadmin: false, aziende: [az("a", [tit("u1"), tit("u3", true)])] }).chiudi, [
    { id: "a", nome: "Azienda a" },
  ]);
});

test("più aziende: si chiudono solo quelle dove era l'ultimo titolare", () => {
  const p = pianoEliminazione({ userId: "u1", superadmin: false, aziende: [az("a", [tit("u1")]), az("b", [tit("u1"), tit("u9")]), az("c", [dip("u1"), tit("u7")])] });
  assert.deepEqual(p, { chiudi: [{ id: "a", nome: "Azienda a" }], lascia: ["b", "c"] });
});

test("niente eliminazione per il super admin e nelle aziende dimostrative", () => {
  assert.ok("negato" in pianoEliminazione({ userId: "u1", superadmin: true, aziende: [] }));
  const demo = pianoEliminazione({ userId: "u2", superadmin: false, aziende: [az("a", [tit("u1"), dip("u2")], { demo: true })] });
  assert.ok("negato" in demo);
});

test("un'azienda già chiusa non si richiude", () => {
  const p = pianoEliminazione({ userId: "u1", superadmin: false, aziende: [az("a", [tit("u1")], { chiusa: "2026-12-01T00:00:00.000Z" })] });
  assert.deepEqual(p, { chiudi: [], lascia: ["a"] });
});

test("conferma: la parola scritta, senza badare a maiuscole e spazi", () => {
  assert.equal(CONFERMA_ELIMINA, "ELIMINA");
  assert.ok(confermaValida(" elimina "));
  assert.ok(confermaValida("ELIMINA"));
  assert.ok(!confermaValida("elimin"));
  assert.ok(!confermaValida(undefined));
  assert.ok(!confermaValida(42));
});

test("metadata: chiusa e cancellata si scrivono senza perdere il resto", () => {
  const m = metadataChiusa(JSON.stringify({ registrata: true }), "2026-12-14T10:00:00.000Z");
  assert.deepEqual(JSON.parse(m), { registrata: true, chiusa: "2026-12-14T10:00:00.000Z" });
  assert.deepEqual(chiusuraDaMetadata(m), { chiusa: "2026-12-14T10:00:00.000Z", cancellata: null });
  const c = metadataCancellata(m, "2027-12-15T03:00:00.000Z");
  assert.deepEqual(chiusuraDaMetadata(c), { chiusa: "2026-12-14T10:00:00.000Z", cancellata: "2027-12-15T03:00:00.000Z" });
  assert.deepEqual(chiusuraDaMetadata(null), { chiusa: null, cancellata: null });
  assert.deepEqual(chiusuraDaMetadata("non json"), { chiusa: null, cancellata: null });
  assert.deepEqual(JSON.parse(metadataChiusa("rotto", "2026-12-14T10:00:00.000Z")), { chiusa: "2026-12-14T10:00:00.000Z" });
});

test("i dati si conservano 12 mesi dalla chiusura, poi si cancellano una volta sola", () => {
  assert.equal(fineConservazione("2026-12-14T10:00:00.000Z"), Date.parse("2027-12-14T10:00:00.000Z"));
  const orgs = [
    { id: "vecchia", metadata: JSON.stringify({ chiusa: "2025-12-01T00:00:00.000Z" }) },
    { id: "recente", metadata: JSON.stringify({ chiusa: "2026-12-01T00:00:00.000Z" }) },
    { id: "fatta", metadata: JSON.stringify({ chiusa: "2025-01-01T00:00:00.000Z", cancellata: "2026-01-02T00:00:00.000Z" }) },
    { id: "aperta", metadata: JSON.stringify({ registrata: true }) },
  ];
  assert.deepEqual(daCancellare(orgs, Date.parse("2026-12-14T00:00:00.000Z")), ["vecchia"]);
});
