// Lettura dei documenti di chi consegna: codice fiscale, fascia MRZ, testo del fronte, unione delle letture.
// Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cfDaTesto,
  cfDiAltraPersona,
  cfValido,
  cifraMrz,
  controlloCf,
  documentoInRiga,
  documentoScaduto,
  leggiMrz,
  leggiTestoDocumento,
  nascitaDaCf,
  unisciLetture,
} from "./documenti-identita.ts";

const oggi = new Date("2026-12-02T10:00:00");

test("codice fiscale: struttura e carattere di controllo", () => {
  assert.ok(cfValido("RSSMRA80A01H501U"));
  assert.ok(cfValido("rssmra80a01h501u"), "anche minuscolo");
  assert.ok(!cfValido("RSSMRA80A01H501X"), "controllo sbagliato");
  assert.ok(!cfValido("RSSMRA80Z01H501U"), "mese inesistente");
  assert.ok(!cfValido("12345678901"), "una partita IVA non è un codice fiscale di persona");
  // Omocodia: le cifre diventano lettere (1 → M), il controllo si ricalcola
  const omo = "RSSMRA80A01H50M";
  assert.ok(cfValido(omo + controlloCf(omo)));
  assert.deepEqual(nascitaDaCf(omo + controlloCf(omo), oggi), { nascita: "1980-01-01", sesso: "M" });
});

test("data di nascita e sesso dal codice fiscale (donne: giorno + 40)", () => {
  const f = "BNCLRA85T41F205";
  assert.deepEqual(nascitaDaCf(f + controlloCf(f), oggi), { nascita: "1985-12-01", sesso: "F" });
  const giovane = "VRDLCU05E15F205";
  assert.equal(nascitaDaCf(giovane + controlloCf(giovane), oggi)?.nascita, "2005-05-15");
});

test("codice fiscale dal codice a barre della tessera sanitaria", () => {
  assert.equal(cfDaTesto("RSSMRA80A01H501U"), "RSSMRA80A01H501U");
  assert.equal(cfDaTesto("*RSSMRA80A01H501U*"), "RSSMRA80A01H501U", "Code 39 con gli asterischi");
  assert.equal(cfDaTesto("80380001234567890123"), undefined, "il numero della tessera non è il codice fiscale");
  assert.equal(cfDaTesto("RSSMRA80A01H501X"), undefined, "controllo sbagliato: meglio niente che un codice sbagliato");
  assert.equal(cfDaTesto("CODICE FISCALE / FISCAL CODE RSSMRA 80A01 H501U"), "RSSMRA80A01H501U", "letto con gli spazi");
});

test("cifra di controllo MRZ sugli esempi ICAO 9303", () => {
  assert.equal(cifraMrz("D23145890"), 7);
  assert.equal(cifraMrz("740812"), 2);
  assert.equal(cifraMrz("120415"), 9);
  assert.equal(cifraMrz("L898902C3"), 6);
});

test("MRZ di carta d'identità (3 righe) e passaporto (2 righe), esempi ICAO", () => {
  const td1 = leggiMrz("I<UTOD231458907<<<<<<<<<<<<<<<\n7408122F1204159UTO<<<<<<<<<<<6\nERIKSSON<<ANNA<MARIA<<<<<<<<<<", oggi);
  assert.equal(td1?.numero, "D23145890");
  assert.equal(td1?.cognome, "ERIKSSON");
  assert.equal(td1?.nome, "ANNA MARIA");
  assert.equal(td1?.nascita, "1974-08-12");
  assert.equal(td1?.scadenza, "2012-04-15");
  assert.equal(td1?.sesso, "F");
  assert.equal(td1?.controlliOk, true);

  const td3 = leggiMrz("P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36UTO7408122F1204159ZE184226B<<<<<10", oggi);
  assert.equal(td3?.tipo, "passaporto");
  assert.equal(td3?.numero, "L898902C3");
  assert.equal(td3?.controlliOk, true);
});

// Carta d'identità elettronica italiana di prova (cifre di controllo calcolate come sul documento vero)
const CIE = ["C<ITACA12345BD3<<<<<<<<<<<<<<<", "8001014M3012316ITA<<<<<<<<<<<8", "ROSSI<<MARIO<<<<<<<<<<<<<<<<<<"];

test("MRZ della carta d'identità elettronica italiana", () => {
  const m = leggiMrz(CIE.join("\n"), oggi);
  assert.deepEqual(m, {
    tipo: "cie",
    numero: "CA12345BD",
    cognome: "ROSSI",
    nome: "MARIO",
    nascita: "1980-01-01",
    sesso: "M",
    scadenza: "2030-12-31",
    stato: "ITA",
    controlliOk: true,
  });
});

test("MRZ letta sporca: lettere al posto di cifre, spazi, riempimento lungo o corto, K al posto di <", () => {
  const sporca = [
    "C < ITACA1234SBD3<<<<<<<<<<<<<<", // S al posto di 5, un < in meno, spazi
    "8OO1O14M3O12316ITA<<<<<<<<<<<<<8", // O al posto di 0, due < in più
    "ROSSI<<MARIO<<<K<<<<<<<<<<<<<<",
  ].join("\n");
  const m = leggiMrz(`REPUBBLICA ITALIANA\n${sporca}\n`, oggi);
  assert.equal(m?.numero, "CA12345BD");
  assert.equal(m?.nascita, "1980-01-01");
  assert.equal(m?.scadenza, "2030-12-31");
  assert.equal(m?.nome, "MARIO");
  assert.equal(m?.controlliOk, true);
});

test("MRZ con una cifra di controllo che non torna: la lettura non è affidabile", () => {
  const m = leggiMrz([CIE[0], CIE[1].replace("8001014", "8001024"), CIE[2]].join("\n"), oggi);
  assert.equal(m?.controlliOk, false);
  assert.equal(leggiMrz("Testo qualsiasi senza fascia\nCOGNOME ROSSI", oggi), undefined);
});

test("fronte della carta d'identità elettronica: comune di emissione, scadenza, numero", () => {
  const t = leggiTestoDocumento(
    [
      "REPUBBLICA ITALIANA",
      "CARTA DI IDENTITA / IDENTITY CARD",
      "COMUNE DI / MUNICIPALITY CA12345BD",
      "SAN GIOVANNI IN PERSICETO",
      "COGNOME / SURNAME",
      "ROSSI",
      "LUOGO E DATA DI NASCITA / PLACE AND DATE OF BIRTH",
      "ROMA (RM) 01.01.1980",
      "EMISSIONE / DATE OF ISSUE SCADENZA / EXPIRY",
      "01.01.2020 31.12.2030",
    ].join("\n"),
  );
  assert.equal(t.tipo, "cie");
  assert.equal(t.rilasciatoDa, "Comune di San Giovanni in Persiceto");
  assert.equal(t.scadenza, "2030-12-31", "la scadenza, non la data di emissione affiancata");
  assert.equal(t.numero, "CA12345BD");
});

test("carta d'identità cartacea: «COMUNE DI» sulla stessa riga, numero AA 1234567", () => {
  const t = leggiTestoDocumento("COMUNE DI REGGIO NELL'EMILIA\nCARTA D'IDENTITÀ N. AS 1234567\nCognome ROSSI\nScadenza 15/06/2027");
  assert.equal(t.tipo, "ci");
  assert.equal(t.rilasciatoDa, "Comune di Reggio nell'Emilia");
  assert.equal(t.numero, "AS1234567");
  assert.equal(t.scadenza, "2027-06-15");
});

test("patente: campi numerati 4b scadenza, 4c ufficio, 5 numero", () => {
  const t = leggiTestoDocumento(
    ["PATENTE DI GUIDA REPUBBLICA ITALIANA", "1. ROSSI", "2. MARIO", "3. 01/01/80 ROMA (RM)", "4a. 15/03/13 4c. MIT-UCO", "4b. 01/01/33", "5. U1A23B456C", "9. AM/B1/B"].join("\n"),
  );
  assert.equal(t.tipo, "patente");
  assert.equal(t.scadenza, "2033-01-01");
  assert.equal(t.rilasciatoDa, "MIT-UCO");
  assert.equal(t.numero, "U1A23B456C");
  assert.equal(t.nome, "Mario");
  assert.equal(t.cognome, "Rossi");
});

test("codice fiscale stampato sul retro, solo se valido", () => {
  assert.equal(leggiTestoDocumento("CODICE FISCALE / FISCAL CODE\nRSSMRA80A01H501U").cf, "RSSMRA80A01H501U");
  assert.equal(leggiTestoDocumento("CODICE FISCALE / FISCAL CODE\nRSSMRA80A01H501X").cf, undefined, "controllo sbagliato");
});

test("codice fiscale sul documento con lettere e cifre scambiate dal lettore: si corregge solo se il controllo torna", () => {
  const cf = (riga: string) => leggiTestoDocumento(`CODICE FISCALE / FISCAL CODE\n${riga}`).cf;
  assert.equal(cf("RSSMRA80A01H5O1U"), "RSSMRA80A01H501U", "O al posto di 0");
  assert.equal(cf("R5SMRA8OA01H501U"), "RSSMRA80A01H501U", "5 al posto di S e O al posto di 0");
  assert.equal(cf("RSSMRA 8OAO1 H501U"), "RSSMRA80A01H501U", "con gli spazi");
  assert.equal(cf("RSSMRA8OAOIHSOIU"), undefined, "troppi scambi: meglio niente");
  assert.equal(cf("RSSMRA8OA01H501X"), undefined, "scambio corretto, ma il controllo non torna");
  const omo = "RSSMRA80A01H50M";
  assert.equal(cf(omo + controlloCf(omo)), omo + controlloCf(omo), "l'omocodia non si tocca");
  // Dal codice a barre non si corregge niente
  assert.equal(cfDaTesto("RSSMRA80A01H5O1U"), undefined);
  // Il testo del documento e la fascia MRZ non devono sembrare un codice fiscale
  assert.equal(leggiTestoDocumento(["REPUBBLICA ITALIANA", "MINISTERO DELL'INTERNO", "CARTA DI IDENTITA / IDENTITY CARD", "COMUNE DI SAN GIOVANNI IN PERSICETO", "EMISSIONE 01.01.2020 SCADENZA 31.12.2030", ...CIE].join("\n")).cf, undefined);
});

test("il codice fiscale arriva dalla carta d'identità, senza tessera sanitaria", () => {
  const retro = ["CODICE FISCALE / FISCAL CODE", "RSSMRA80A01H501U", ...CIE].join("\n");
  const p = unisciLetture([{ testo: leggiTestoDocumento(retro), mrz: leggiMrz(retro, oggi) }]);
  assert.deepEqual(p.cf, { valore: "RSSMRA80A01H501U", fonte: "testo" });
  assert.deepEqual(p.nome, { valore: "Mario Rossi", fonte: "mrz" });
  assert.deepEqual(unisciLetture([{ testo: leggiTestoDocumento(retro), cf: "RSSMRA80A01H501U" }]).cf?.fonte, "barre", "il codice a barre sul retro vince");
});

test("unione delle letture: vince il codice a barre, poi la MRZ con i controlli giusti, poi il testo", () => {
  const mrz = leggiMrz(CIE.join("\n"), oggi)!;
  const testo = leggiTestoDocumento("CARTA DI IDENTITA / IDENTITY CARD\nCOMUNE DI / MUNICIPALITY\nROMA\nSCADENZA / EXPIRY\n31.12.2031\nCA12345BO");
  const p = unisciLetture([{ testo }, { mrz }, { cf: "RSSMRA80A01H501U" }]);
  assert.deepEqual(p.cf, { valore: "RSSMRA80A01H501U", fonte: "barre" });
  assert.deepEqual(p.nome, { valore: "Mario Rossi", fonte: "mrz" });
  assert.deepEqual(p.numero, { valore: "CA12345BD", fonte: "mrz" });
  assert.deepEqual(p.scadenza, { valore: "2030-12-31", fonte: "mrz" }, "il testo diceva 2031, la MRZ controllata vince");
  assert.deepEqual(p.tipo, { valore: "cie", fonte: "mrz" });
  assert.deepEqual(p.rilasciatoDa, { valore: "Comune di Roma", fonte: "testo" }, "il comune c'è solo nel testo");
  assert.equal(p.nascita, "1980-01-01");

  const dubbia = leggiMrz([CIE[0], CIE[1].replace("8001014", "8001024"), CIE[2]].join("\n"), oggi)!;
  assert.equal(unisciLetture([{ mrz: dubbia }]).numero?.fonte, "mrz-dubbia");
  const fronte = leggiTestoDocumento("CARTA DI IDENTITA / IDENTITY CARD\nCA12345BD");
  assert.deepEqual(unisciLetture([{ testo: fronte }, { mrz: { ...dubbia, numero: "CA12354BD" } }]).numero, { valore: "CA12345BD", fonte: "testo" }, "una MRZ che non torna non vince sul fronte");
  assert.equal(unisciLetture([{ mrz: dubbia }]).nascita, undefined, "una nascita non controllata non serve per il confronto");
});

test("codice fiscale di un'altra persona: la nascita non torna con il documento", () => {
  assert.equal(cfDiAltraPersona("RSSMRA80A01H501U", "1980-01-01"), false);
  assert.equal(cfDiAltraPersona("RSSMRA80A01H501U", "1981-01-01"), true);
  assert.equal(cfDiAltraPersona("RSSMRA80A01H501U", undefined), false);
});

test("documento scaduto e documento in una riga", () => {
  assert.equal(documentoScaduto("2026-12-01", oggi), true);
  assert.equal(documentoScaduto("2026-12-02", oggi), false, "il giorno della scadenza vale ancora");
  assert.equal(documentoScaduto(undefined, oggi), false);
  assert.equal(
    documentoInRiga({ tipo: "cie", numero: "CA12345BD", rilasciatoDa: "Comune di Roma", scadenza: "2030-12-31" }),
    "Carta d'identità elettronica CA12345BD · Comune di Roma · scade il 31/12/2030",
  );
  assert.equal(documentoInRiga({ tipo: "patente", numero: "U1A23B456C", intestatario: "Mario Rossi" }), "Patente di guida U1A23B456C · di Mario Rossi");
});
