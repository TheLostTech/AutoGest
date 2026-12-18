// Lettura della carta di circolazione dal testo riconosciuto. Testi di prova inventati, con gli errori tipici
// del riconoscimento visti su un libretto vero: «(P.:2)», «/188A7000», un carattere in più nel telaio.
// Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { alimentazioneDa, campiLibretto, concorda, confrontoTarga, confrontoTelaio, leggiLibretto, letturaSicura, quasiUguali, targaDa, unisciLibretto, targaNelTesto, telaioDa, telaioNelTesto } from "./libretto.ts";

const VECCHIO = [
  "(D.1) FIAT AUTO SPA 188BXG1A 14",
  "FIAT PUNTO",
  "",
  "(D.2)",
  "(D.3)",
  "(E) ZFA18800000123456",
  "(F.1)",
  "(F.2) 1565 (F.3) 2665 (G)",
  "(1) 20.05.2026",
  "(3.1) AUTOVETTURA PER TRASPORTO DI",
  "PERSONE -USO PROPRIO",
  "(0.1) 1100 (0.2)",
  "(P.1) 1910,00 (P.:2) 063,00 (P.3) GASOL",
  "(P.5) /188A7000",
  "(9) (S. 1) 5 (S 2)",
  "(Vv .6) (V.7) 130,0 IMPE",
  "N° 1234567NO26 | (A) AB123CD",
].join("\n");

test("sigle del libretto lette anche sporche, una o più per riga", () => {
  const c = campiLibretto(VECCHIO);
  assert.deepEqual(c.get("D.1"), ["FIAT AUTO SPA 188BXG1A 14", "FIAT PUNTO"], "la riga senza sigla continua (D.1)");
  assert.deepEqual(c.get("P.2"), ["063,00"], "«(P.:2)» è (P.2)");
  assert.deepEqual(c.get("F.3"), ["2665"]);
  assert.deepEqual(c.get("G"), [], "(G) vuoto");
  assert.deepEqual(c.get("A"), ["AB123CD"]);
});

test("libretto vecchio: marca e modello, codice motore (P.5), cilindrata, potenza, alimentazione", () => {
  assert.deepEqual(leggiLibretto(VECCHIO), {
    targa: "AB123CD",
    telaio: "ZFA18800000123456",
    marca: "Fiat",
    modello: "Punto",
    tipoVariante: "188BXG1A 14",
    codiceMotore: "188A7000",
    cilindrataCc: 1910,
    potenzaKw: 63,
    alimentazione: "Diesel",
  });
});

test("(I) non è la prima immatricolazione: si legge solo (B); (G) dà la massa", () => {
  const l = leggiLibretto("(B) 14.03.2009\n(G) 1165\n(I) 20.05.2026\n(P.5) 199A2000 (P.3) BENZINA");
  assert.equal(l.primaImmatricolazione, "2009-03-14");
  assert.equal(l.massaKg, 1165);
  assert.equal(l.codiceMotore, "199A2000");
  assert.equal(l.alimentazione, "Benzina");
  assert.equal(leggiLibretto("(8) 01/02/2011").primaImmatricolazione, "2011-02-01", "(8) letto al posto di (B)");
});

test("Documento Unico con (D.3) e marca di due parole", () => {
  const l = leggiLibretto("(D.1) ALFA ROMEO S.P.A.\n(D.3) GIULIETTA\n(E) ZAR94000007123456\n(P.5) 940A2000");
  assert.equal(l.marca, "Alfa Romeo");
  assert.equal(l.modello, "Giulietta");
  assert.equal(l.telaio, "ZAR94000007123456");
});

test("telaio letto male: Z letta come 2, un carattere in più, costruttore conosciuto", () => {
  assert.equal(telaioDa("2FA18800000123456"), "ZFA18800000123456", "«2FA» è ZFA (Fiat)");
  assert.equal(telaioDa("Z2FA18800000123456"), "ZFA18800000123456", "un carattere in più");
  assert.equal(telaioDa("VVWZZZ1KZCW208519"), "WVWZZZ1KZCW208519");
  assert.equal(telaioDa("XYZ12345678901234"), "XYZ12345678901234", "costruttore sconosciuto ma telaio valido: come letto");
  assert.equal(telaioDa("Q2FA188000001234567"), undefined);
  const l = leggiLibretto("(E) Z2FA1880000012345X6");
  assert.equal(l.telaio, undefined);
  assert.equal(l.telaioIncerto, "Z2FA1880000012345X6");
  assert.equal(confrontoTelaio({ telaioIncerto: "ZFA188000001234567" }, "ZFA18800000123456"), "quasi");
  assert.equal(confrontoTelaio(l, "WVWZZZ1KZCW208519"), "diverso");
  assert.equal(confrontoTelaio(leggiLibretto("(E) ZFA18800000123456"), "ZFA18800000123456"), "uguale");
  assert.equal(confrontoTelaio(l, ""), "nessuno");
  assert.equal(leggiLibretto("(E) ZFA1880000O123456").telaio, "ZFA18800000123456", "nel telaio la O è uno 0");
});

test("targa letta male: lettere e cifre al loro posto, un carattere in più", () => {
  assert.equal(targaDa("AB123CD"), "AB123CD");
  assert.equal(targaDa("AB123C2"), "AB123CZ", "nell'ultima posizione c'è una lettera");
  assert.equal(targaDa("A8I23CD"), "AB123CD");
  assert.equal(targaDa("AB123C2D"), "AB123CD", "un carattere in più");
  assert.equal(targaDa("RM123456"), "RM123456", "targa vecchia: come letta");
  assert.equal(leggiLibretto("(A) AB123C2D").targa, "AB123CD");
  assert.equal(confrontoTarga("AB123CD", "AB123CD"), "uguale");
  assert.equal(confrontoTarga("AB123CE", "AB123CD"), "quasi");
  assert.equal(confrontoTarga("EZ913AL", "AB123CD"), "diversa");
});

test("alimentazione come nel gestionale", () => {
  assert.equal(alimentazioneDa("GASOLIO"), "Diesel");
  assert.equal(alimentazioneDa("BENZ/GPL"), "GPL");
  assert.equal(alimentazioneDa("BENZINA/METANO"), "Metano");
  assert.equal(alimentazioneDa("ELETTR/BENZ"), "Ibrida");
  assert.equal(alimentazioneDa("ELETTRICA"), "Elettrica");
  assert.equal(alimentazioneDa("???"), undefined);
});

test("codici quasi uguali: un carattere in più, in meno o sbagliato", () => {
  assert.ok(quasiUguali("188A7000", "188A7000"));
  assert.ok(quasiUguali("188A7000", "188A70000"));
  assert.ok(quasiUguali("188A7000", "188A700"));
  assert.ok(quasiUguali("188A7000", "188B7000"));
  assert.ok(!quasiUguali("188A7000", "199A2000"));
});

test("testo senza libretto: nessuna proposta", () => {
  assert.deepEqual(leggiLibretto("REPUBBLICA ITALIANA\nCARTA DI IDENTITA"), {});
});

test("targa e telaio trovati in un testo qualsiasi: foto della targa, certificato di proprietà", () => {
  assert.equal(targaNelTesto("I\nAB 123CD\n"), "AB123CD", "la targa con la I della banda blu e lo spazio");
  assert.equal(targaNelTesto("TARGA: AB123C0"), "AB123CD");
  assert.equal(targaNelTesto("niente da leggere"), undefined);
  assert.equal(targaNelTesto("CERTIFICATO DI PROPRIETA'\nTARGA GA771ZK"), "GA771ZK", "un pezzo di «CERTIFICATO DI PROPRIETA» non è una targa");
  assert.equal(telaioNelTesto("TELAIO ZFA18800000123456 TIPO 188"), "ZFA18800000123456");
  assert.equal(telaioNelTesto("TELAIO 2FA18800000123456"), "ZFA18800000123456");
  assert.equal(telaioNelTesto("CODICE 12345"), undefined);
});

test("libretto letto in bianco e nero: «(P_5)» vale come (P.5), la targa sporca non vince", () => {
  const testo = "_ ao28299moze || (A) mpasaPz___ i\n(D.1) FIAT AUTO SPA 188BXG1A 14\nFIAT PUNTO\n(E) ZFA18800004572925\n(P_1) 1910,00 (P.2) 063,00 (P.3)GASOI\n(P_5) 188A7000\nN° 1028299N026 | | (A) HD853PZ\n";
  const l = leggiLibretto(testo);
  assert.equal(l.codiceMotore, "188A7000");
  assert.equal(l.cilindrataCc, 1910);
  assert.equal(l.targa, "HD853PZ");
  assert.equal(l.telaio, "ZFA18800004572925");
});

// Sigle storpiate come escono da una foto vera con il fondo a trama (dati inventati)
const SPORCO = [
  "CD. 1) FIAT AUTO SPA 188BXG1A O1B FIA!",
  "PUNTO",
  "(D.2)",
  "(DD. 3)",
  "CE) ZFA18800000123456 ARA",
  "CF.1)",
  "(T.2) 1385  (F.3) 2385 (6)",
  "CI) 19.04.2001 |",
  "(CJ. 1) AUTOVETTURA PER TRASPORTO DI",
  "PERSONE -USO PROPRIO",
  "(J.2) AB CDUE VOLUMI)",
  "co. 1) 1000 (0.2)",
  "(P. 1) 1242 (P.2) ‘44,00 (P.3) BENZ",
  "(P.5) 188A9000",
  "<a) (35.1) 5 ($.2)",
].join("\n");

test("sigle sporcate dal fondo a trama: i dati accanto si leggono lo stesso", () => {
  assert.deepEqual(leggiLibretto(SPORCO), {
    telaio: "ZFA18800000123456",
    marca: "Fiat",
    modello: "Punto",
    tipoVariante: "188BXG1A 01B",
    codiceMotore: "188A9000",
    cilindrataCc: 1242,
    potenzaKw: 44,
    alimentazione: "Benzina",
  });
  assert.equal(leggiLibretto("A SAVONA (SV)\nAB (DUE VOLUMI)").telaio, undefined);
});

test("tipo, variante, versione: (D.2) se c'è, altrimenti da (D.1)", () => {
  assert.equal(leggiLibretto("(D.1) VOLKSWAGEN, VW\n(D.2) 1K/AXX/CAXCA\n(D.3) GOLF").tipoVariante, "1K/AXX/CAXCA");
  assert.equal(leggiLibretto("(D.1) VOLKSWAGEN, VW\n(D.2)\n(E) WVWZZZ1KZCW208519").tipoVariante, undefined, "vuoto: niente dalla riga sotto");
});

test("una cifra persa non entra: 242 cc su un'auto no, su una moto sì", () => {
  assert.equal(leggiLibretto("(J) M1\n(P.1) 242").cilindrataCc, undefined);
  assert.equal(leggiLibretto("(J) L3E\n(P.1) 124,00").cilindrataCc, 124);
  assert.equal(leggiLibretto("(P.1)\n1385 2385").cilindrataCc, undefined, "un numero della riga sotto non è la cilindrata");
});

test("più letture: vince il valore che torna, un codice letto una volta sola resta da confermare", () => {
  const a = { telaio: "ZFA18800000123456", codiceMotore: "188A9000", cilindrataCc: 1242 };
  const b = { telaio: "ZFA18800000123456", codiceMotore: "188A9009", cilindrataCc: 1242, potenzaKw: 44 };
  const due = concorda([a, b]);
  assert.equal(due.telaio, "ZFA18800000123456");
  assert.equal(due.cilindrataCc, 1242);
  assert.equal(due.potenzaKw, 44);
  assert.deepEqual(due.incerti, ["codiceMotore"]);
  const tre = concorda([b, a, { codiceMotore: "188A9000" }]);
  assert.equal(tre.codiceMotore, "188A9000");
  assert.equal(tre.incerti, undefined);
  const uno = concorda([{ telaio: "ZFA18800000123456" }, {}]);
  assert.equal(uno.telaio, undefined, "un telaio letto una volta sola non entra da solo");
  assert.equal(uno.telaioIncerto, "ZFA18800000123456");
  assert.equal(letturaSicura([a, a]), false, "manca la potenza");
});

test("due foto dello stesso libretto: il dato sicuro batte quello incerto", () => {
  const u = unisciLibretto({ codiceMotore: "188A9009", incerti: ["codiceMotore"], cilindrataCc: 1242 }, { codiceMotore: "188A9000", cilindrataCc: 1300, potenzaKw: 44 })!;
  assert.deepEqual(u, { codiceMotore: "188A9000", cilindrataCc: 1242, potenzaKw: 44 });
  assert.equal(unisciLibretto(undefined, undefined), undefined);
});
