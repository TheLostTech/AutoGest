// Radiazione cumulativa: scadenza dei 30 giorni, scelta dei veicoli, elenco, esito per tutti insieme.
// Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  costiCumulativa,
  elencoCsv,
  elencoDaRadiare,
  giorniAllaScadenza,
  gruppoTarga,
  livelloScadenza,
  motivoEscluso,
  nuovoNumeroRichiesta,
  piuUrgenti,
  preparaRichiesta,
  registraRadiazione,
  richieste,
  scadenzaRadiazione,
  togliDallaRichiesta,
} from "./radiazioni.ts";
import { buildAgenda } from "./agenda.ts";
import type { Vehicle } from "./types.ts";

// A mezzogiorno: il fuso orario non sposta il giorno
const giorno = (g: string) => new Date(`${g}T12:00:00`).toISOString();

const veicolo = (id: string, presa: string | undefined, extra: Partial<Vehicle> = {}) =>
  ({
    id,
    plate: `GA${id.slice(-3)}ZK`,
    vin: "ZFA31200000123456",
    make: "Fiat",
    model: "Punto",
    verification: "verificato",
    intakeAt: presa ? giorno(presa) : giorno("2026-11-01"),
    dossier: { number: presa ? `CRD-${id.slice(-3)}` : "", kind: "Certificato di Rottamazione Digitale", status: "in corso" },
    conferente: { tipo: "privato", nome: "Mario Demo", cf: "DMOMRA80A01L219X" },
    documenti: ["libretto", "proprieta"],
    visura: { at: giorno("2026-11-01"), fermo: false, intestatario: "Mario Demo" },
    presaInCarico: presa ? { at: giorno(presa), by: "Giulia" } : undefined,
    radiazione: presa ? { stato: "da richiedere" } : undefined,
    ...extra,
  }) as unknown as Vehicle;

test("la scadenza è 30 giorni di calendario dalla presa in carico", () => {
  const v = veicolo("V-000001", "2026-11-02");
  assert.equal(new Date(scadenzaRadiazione(v)!).getDate(), 2);
  assert.equal(new Date(scadenzaRadiazione(v)!).getMonth(), 11); // dicembre
  assert.equal(giorniAllaScadenza(v, new Date(giorno("2026-11-25"))), 7);
  assert.equal(giorniAllaScadenza(v, new Date(giorno("2026-12-02"))), 0);
  assert.equal(giorniAllaScadenza(v, new Date(`2026-12-02T23:30:00`)), 0, "fino a sera è ancora oggi");
  assert.equal(giorniAllaScadenza(v, new Date(giorno("2026-12-04"))), -2);
  assert.equal(scadenzaRadiazione(veicolo("V-000002", undefined)), undefined);
});

test("avviso per i veicoli vicini alla scadenza", () => {
  assert.equal(livelloScadenza(-1), "scaduta");
  assert.equal(livelloScadenza(0), "oggi");
  assert.equal(livelloScadenza(7), "vicina");
  assert.equal(livelloScadenza(8), "in tempo");
});

test("elenco: solo i presi in carico non ancora radiati né inviati, dal più urgente", () => {
  const vs = [
    veicolo("V-000010", "2026-11-20"),
    veicolo("V-000011", "2026-10-30"),
    veicolo("V-000012", undefined), // non preso in carico
    veicolo("V-000013", "2026-11-01", { radiazione: { stato: "completata", completataAt: giorno("2026-11-10"), estremi: "1" } }),
    veicolo("V-000014", "2026-11-01", { radiazione: { stato: "richiesta", lotto: "RC-2026-001", richiestaAt: giorno("2026-11-20") } }),
    veicolo("V-000015", "2026-11-12", { radiazione: { stato: "da integrare", integrazione: { at: giorno("2026-11-20"), nota: "firma" } } }),
  ];
  const righe = elencoDaRadiare(vs, new Date(giorno("2026-12-02")));
  assert.deepEqual(righe.map((r) => r.v.id), ["V-000011", "V-000015", "V-000010"]);
  assert.deepEqual(righe.map((r) => r.livello), ["scaduta", "in tempo", "in tempo"]);
  assert.deepEqual(piuUrgenti(righe, 2), ["V-000011", "V-000015"]);
});

test("con 50 veicoli si paga un bollo solo invece di 50", () => {
  const c = costiCumulativa(50);
  assert.equal(c.bollo, 32);
  assert.equal(c.emolumenti, 675);
  assert.equal(c.cumulativa, 707);
  assert.equal(c.singole, 2275);
  assert.equal(c.risparmio, 1568);
  assert.equal(costiCumulativa(0).cumulativa, 0);
});

test("numero della richiesta: progressivo nell'anno", () => {
  const vs = [veicolo("V-000020", "2026-11-01", { radiazione: { stato: "completata", lotto: "RC-2026-004" } }), veicolo("V-000021", "2026-11-01", { radiazione: { stato: "richiesta", lotto: "RC-2025-009" } })];
  assert.equal(nuovoNumeroRichiesta(vs, giorno("2026-12-02")), "RC-2026-005");
  assert.equal(nuovoNumeroRichiesta(vs, giorno("2027-01-04")), "RC-2027-001");
  assert.equal(nuovoNumeroRichiesta([], giorno("2026-12-02")), "RC-2026-001");
});

test("prepara la richiesta: tutti i veicoli scelti con lo stesso numero, uno per veicolo", () => {
  const vs = [veicolo("V-000030", "2026-11-03"), veicolo("V-000031", "2026-11-04", { documenti: ["libretto"] })];
  const r = preparaRichiesta(vs, ["V-000030", "V-000031", "V-000030"], giorno("2026-12-02"));
  assert.ok(r.ok);
  assert.equal(r.value.id, "RC-2026-001");
  assert.equal(r.value.modifiche.length, 2);
  for (const m of r.value.modifiche) {
    assert.equal(m.patch.radiazione?.stato, "richiesta");
    assert.equal(m.patch.radiazione?.lotto, "RC-2026-001");
    assert.equal(m.patch.radiazione?.codice, "C05332");
  }
  // Senza certificato di proprietà cartaceo (Documento Unico) la voce non entra nel fascicolo
  assert.deepEqual(r.value.modifiche[1].patch.radiazione?.fascicolo, ["libretto", "crd", "istanza"]);
});

test("prepara la richiesta: rifiuta i veicoli che non possono entrarci", () => {
  const vs = [
    veicolo("V-000040", "2026-11-03"),
    veicolo("V-000041", undefined),
    veicolo("V-000042", "2026-11-03", { radiazione: { stato: "richiesta", lotto: "RC-2026-001" } }),
    veicolo("V-000043", "2026-11-03", { dossier: { number: "", kind: "", status: "in corso" } }),
  ];
  assert.equal(motivoEscluso(vs[0]), undefined);
  assert.match(motivoEscluso(vs[1])!, /preso in carico/);
  assert.match(motivoEscluso(vs[2])!, /RC-2026-001/);
  assert.match(motivoEscluso(vs[3])!, /numero del certificato/);
  const r = preparaRichiesta(vs, ["V-000040", "V-000042"]);
  assert.ok(!r.ok);
  assert.match(r.error, /V-000042/);
  assert.ok(!preparaRichiesta(vs, []).ok);
});

test("registra la radiazione: tutti radiati insieme con data ed estremi", () => {
  const prep = preparaRichiesta([veicolo("V-000050", "2026-11-03"), veicolo("V-000051", "2026-11-04")], ["V-000050", "V-000051"], giorno("2026-11-28"));
  assert.ok(prep.ok);
  const vs = [veicolo("V-000050", "2026-11-03", prep.value.modifiche[0].patch), veicolo("V-000051", "2026-11-04", prep.value.modifiche[1].patch)];
  const r = registraRadiazione(vs, "RC-2026-001", { data: giorno("2026-12-01"), estremi: " 2026/123456 ", ricevuta: "/allegati/r.pdf" }, new Date(giorno("2026-12-02")));
  assert.ok(r.ok);
  for (const m of r.value) {
    assert.equal(m.patch.radiazione?.stato, "completata");
    assert.equal(m.patch.radiazione?.estremi, "2026/123456");
    assert.equal(m.patch.radiazione?.completataAt, giorno("2026-12-01"));
    assert.equal(m.patch.radiazione?.ricevuta, "/allegati/r.pdf");
    assert.equal(m.patch.radiazione?.lotto, "RC-2026-001", "resta il numero della richiesta");
    assert.equal(m.patch.dossier?.status, "completata");
  }
  const dopo = vs.map((v, i) => ({ ...v, ...r.value[i].patch }) as Vehicle);
  const [rc] = richieste(dopo);
  assert.equal(rc.stato, "registrata");
  assert.equal(rc.veicoli.length, 2);
  assert.equal(rc.estremi, "2026/123456");
});

test("registra la radiazione: chi il PRA non ha radiato torna da radiare", () => {
  const base = [veicolo("V-000060", "2026-11-03"), veicolo("V-000061", "2026-11-04"), veicolo("V-000062", "2026-11-05")];
  const prep = preparaRichiesta(base, base.map((v) => v.id), giorno("2026-11-28"));
  assert.ok(prep.ok);
  const vs = base.map((v, i) => ({ ...v, ...prep.value.modifiche[i].patch }) as Vehicle);
  const ora = new Date(giorno("2026-12-02"));
  const r = registraRadiazione(vs, "RC-2026-001", { data: giorno("2026-12-01"), estremi: "X1", nonRadiati: ["V-000061"] }, ora);
  assert.ok(r.ok);
  const p = Object.fromEntries(r.value.map((m) => [m.id, m.patch]));
  assert.equal(p["V-000060"].radiazione?.stato, "completata");
  assert.equal(p["V-000061"].radiazione?.stato, "da richiedere");
  assert.equal(p["V-000061"].radiazione?.lotto, undefined);
  // Con la nota del PRA il veicolo resta da integrare
  const r2 = registraRadiazione(vs, "RC-2026-001", { data: giorno("2026-12-01"), estremi: "X1", nonRadiati: ["V-000062"], nota: "manca la firma" }, ora);
  assert.ok(r2.ok);
  const p2 = r2.value.find((m) => m.id === "V-000062")!.patch;
  assert.equal(p2.radiazione?.stato, "da integrare");
  assert.equal(p2.radiazione?.integrazione?.nota, "manca la firma");
  // Tutti esclusi, estremi vuoti, data futura o prima della richiesta: no
  assert.ok(!registraRadiazione(vs, "RC-2026-001", { data: giorno("2026-12-01"), estremi: "X1", nonRadiati: base.map((v) => v.id) }, ora).ok);
  assert.ok(!registraRadiazione(vs, "RC-2026-001", { data: giorno("2026-12-01"), estremi: " " }, ora).ok);
  assert.ok(!registraRadiazione(vs, "RC-2026-001", { data: giorno("2026-12-05"), estremi: "X1" }, ora).ok);
  assert.ok(!registraRadiazione(vs, "RC-2026-001", { data: giorno("2026-11-20"), estremi: "X1" }, ora).ok);
  assert.ok(!registraRadiazione(vs, "RC-2026-009", { data: giorno("2026-12-01"), estremi: "X1" }, ora).ok);
});

test("un veicolo si toglie dalla richiesta finché non è registrata", () => {
  const v = veicolo("V-000070", "2026-11-03", { radiazione: { stato: "richiesta", lotto: "RC-2026-001", richiestaAt: giorno("2026-11-28") } });
  const m = togliDallaRichiesta(v)!;
  assert.equal(m.patch.radiazione?.stato, "da richiedere");
  assert.equal(m.patch.radiazione?.lotto, undefined);
  assert.equal(togliDallaRichiesta(veicolo("V-000071", "2026-11-03", { radiazione: { stato: "completata", lotto: "RC-2026-001" } })), undefined);
});

test("elenco CSV per Excel: punto e virgola, una riga per veicolo, virgolette quando servono", () => {
  const csv = elencoCsv([veicolo("V-000080", "2026-11-03"), veicolo("V-000081", "2026-11-04", { visura: { at: "", fermo: false, intestatario: 'Rossi; "Auto" srl' } })]);
  assert.ok(csv.startsWith("﻿"));
  const righe = csv.slice(1).trim().split("\r\n");
  assert.equal(righe.length, 3);
  assert.match(righe[0], /^n;targa;telaio;/);
  assert.match(righe[1], /^1;GA080ZK;ZFA31200000123456;Fiat;Punto;CRD-080;03\/11\/2026;03\/12\/2026;Mario Demo;/);
  assert.ok(righe[2].includes('"Rossi; ""Auto"" srl"'));
});

test("elenco CSV: un nome che inizia come una formula resta testo in Excel", () => {
  const csv = elencoCsv([
    veicolo("V-000082", "2026-11-03", { visura: { at: "", fermo: false, intestatario: '=HYPERLINK("http://x","clic")' } }),
    veicolo("V-000083", "2026-11-03", { visura: undefined, conferente: { tipo: "privato", nome: "@SOMMA(A1)", cf: "-1+2" } }),
  ]);
  const righe = csv.slice(1).trim().split("\r\n");
  assert.ok(righe[1].includes(`"'=HYPERLINK(""http://x"",""clic"")"`));
  assert.ok(righe[2].includes(";'@SOMMA(A1);'-1+2;"));
  assert.ok(!/;[=+\-@]/.test(righe.slice(1).join("\n")), "nessuna cella inizia con un segno di formula");
});

test("formato della targa: auto, vecchio formato, moto e rimorchi vanno in richieste separate", () => {
  assert.equal(gruppoTarga("GA771ZK"), "auto");
  assert.equal(gruppoTarga("ga 771 zk"), "auto");
  assert.equal(gruppoTarga("XA123BC"), "rimorchio");
  assert.equal(gruppoTarga("AB12345"), "moto");
  assert.equal(gruppoTarga("MI A12345"), "auto-vecchia");
  assert.equal(gruppoTarga("ROMA12345"), "auto-vecchia");
  const vs = [veicolo("V-000090", "2026-11-03"), veicolo("V-000091", "2026-11-03", { plate: "MIA12345" })];
  const r = preparaRichiesta(vs, ["V-000090", "V-000091"]);
  assert.ok(!r.ok);
  assert.match(r.error, /stesso formato di targa/);
  assert.equal(elencoDaRadiare(vs, new Date(giorno("2026-11-20")))[1].gruppo, "auto-vecchia");
});

test("registra la radiazione: ogni veicolo può avere il numero della sua ricevuta", () => {
  const base = [veicolo("V-000100", "2026-11-03"), veicolo("V-000101", "2026-11-04")];
  const prep = preparaRichiesta(base, base.map((v) => v.id), giorno("2026-11-28"));
  assert.ok(prep.ok);
  const vs = base.map((v, i) => ({ ...v, ...prep.value.modifiche[i].patch }) as Vehicle);
  const r = registraRadiazione(vs, "RC-2026-001", { data: giorno("2026-12-01"), estremi: "IST-77", ricevute: { "V-000101": " R-555 " } }, new Date(giorno("2026-12-02")));
  assert.ok(r.ok);
  const p = Object.fromEntries(r.value.map((m) => [m.id, m.patch.radiazione]));
  assert.equal(p["V-000100"]?.estremi, "IST-77");
  assert.equal(p["V-000101"]?.estremi, "R-555");
  assert.equal(p["V-000101"]?.estremiIstanza, "IST-77");
  const dopo = vs.map((v, i) => ({ ...v, ...r.value[i].patch }) as Vehicle);
  assert.equal(richieste(dopo)[0].estremi, "IST-77");
});

test("Oggi: una voce sola per i veicoli da radiare e una per ogni richiesta aperta", () => {
  const vs = [
    veicolo("V-000110", "2026-11-03"),
    veicolo("V-000111", "2026-11-04"),
    veicolo("V-000112", "2026-11-05", { radiazione: { stato: "richiesta", lotto: "RC-2026-001", richiestaAt: giorno("2026-11-28") } }),
    veicolo("V-000113", "2026-11-05", { radiazione: { stato: "da integrare", integrazione: { at: giorno("2026-11-28"), nota: "firma" } } }),
  ];
  const pratica = buildAgenda({ vehicles: vs, parts: [], orders: [], rules: [] }, "accettazione").filter((i) => i.kind === "pratica");
  assert.deepEqual(pratica.map((i) => i.id).sort(), ["radiazione-RC-2026-001", "radiazione-V-000113", "radiazione-cumulativa"]);
  const unica = pratica.find((i) => i.id === "radiazione-cumulativa")!;
  assert.equal(unica.title, "2 veicoli da radiare");
  assert.equal(unica.href, "/veicoli/radiazioni");
  assert.equal(unica.due, scadenzaRadiazione(vs[0]), "scadenza del più urgente");
});

test("fermo senza attestazione: il veicolo si vede tra i da radiare ma non entra in richiesta", () => {
  const fermo = veicolo("V-000120", "2026-11-03", { visura: { at: giorno("2026-11-03"), fermo: true, intestatario: "Mario Demo" } });
  const libero = veicolo("V-000121", "2026-11-04");
  const righe = elencoDaRadiare([fermo, libero], new Date(giorno("2026-11-20")));
  assert.equal(righe.length, 2);
  assert.match(motivoEscluso(fermo)!, /attestazione di inutilizzabilità/);
  assert.deepEqual(piuUrgenti(righe), ["V-000121"]);
  assert.ok(!preparaRichiesta([fermo, libero], ["V-000120"]).ok);
  const conAttestazione = { ...fermo, documenti: ["libretto", "proprieta", "inutilizzabilita"] } as Vehicle;
  const r = preparaRichiesta([conAttestazione], ["V-000120"], giorno("2026-11-20"));
  assert.ok(r.ok);
  assert.ok(r.value.modifiche[0].patch.radiazione?.fascicolo?.includes("inutilizzabilita"));
  // In Oggi la voce del fermo compare dopo la presa in carico, con l'invito a spuntare l'attestazione
  const voci = buildAgenda({ vehicles: [fermo], parts: [], orders: [], rules: [] }, "accettazione").filter((i) => i.kind === "pratica");
  assert.ok(voci.some((i) => i.id === "fermo-V-000120" && /attestazione/.test(i.title)));
  const prima = buildAgenda({ vehicles: [{ ...fermo, presaInCarico: undefined, radiazione: undefined } as Vehicle], parts: [], orders: [], rules: [] }, "accettazione");
  assert.ok(prima.some((i) => i.id === "pratica-V-000120"), "prima della presa in carico si va avanti con la pratica");
  assert.ok(!prima.some((i) => i.id === "fermo-V-000120"));
});

test("registra la radiazione: la ricevuta del pagamento pagoPA resta su ogni veicolo radiato", () => {
  const base = [veicolo("V-000130", "2026-11-03"), veicolo("V-000131", "2026-11-04")];
  const prep = preparaRichiesta(base, base.map((v) => v.id), giorno("2026-11-28"));
  assert.ok(prep.ok);
  const vs = base.map((v, i) => ({ ...v, ...prep.value.modifiche[i].patch }) as Vehicle);
  const r = registraRadiazione(vs, "RC-2026-001", { data: giorno("2026-12-01"), estremi: "IST-1", pagamento: "/api/allegati/pagopa1.pdf" }, new Date(giorno("2026-12-02")));
  assert.ok(r.ok);
  for (const m of r.value) assert.equal(m.patch.radiazione?.pagamento, "/api/allegati/pagopa1.pdf");
});
