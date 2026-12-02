// Acquisizione dei documenti: spunte automatiche e pagine del fascicolo. Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { conSpunte, documentiDaFoto, FOTO, pagineFascicolo } from "./acquisizione.ts";
import type { CosaFoto, Vehicle } from "./types.ts";

const foto = (...cosa: CosaFoto[]) => cosa.map((c, i) => ({ cosa: c, url: `/api/allegati/f${i}${c}.jpg`, at: "2026-12-02T10:00:00.000Z" }));
const SERVONO = ["targa-ant", "targa-post", "libretto", "proprieta", "identita"];

test("ogni foto ha una sezione e una sola voce per tipo", () => {
  assert.equal(new Set(FOTO.map((f) => f.cosa)).size, FOTO.length);
});

test("la foto di un documento lo spunta tra i ritirati, solo se serve a questa pratica", () => {
  assert.deepEqual(documentiDaFoto(foto("libretto", "targa-ant", "fronte"), SERVONO).sort(), ["identita", "libretto", "targa-ant"]);
  assert.deepEqual(documentiDaFoto(foto("delega"), SERVONO), [], "la delega serve solo a concessionaria e assicurazione");
  assert.deepEqual(documentiDaFoto(foto("delega"), [...SERVONO, "delega"]), ["delega"]);
  assert.deepEqual(documentiDaFoto(foto("cf", "denuncia", "prop-fronte"), SERVONO), [], "codice fiscale, denuncia e documento del proprietario non spuntano niente");
  assert.deepEqual(documentiDaFoto(foto("attestazione"), [...SERVONO, "inutilizzabilita"]), ["inutilizzabilita"]);
});

test("le spunte si aggiungono, non tolgono quelle che ci sono", () => {
  assert.deepEqual(conSpunte(["proprieta"], ["libretto", "proprieta"]), ["proprieta", "libretto"]);
  assert.deepEqual(conSpunte(undefined, []), []);
});

test("fascicolo: libretto, proprietà, CRD, documento del proprietario, nell'ordine; l'istanza no", () => {
  const v = {
    fotoDocumenti: foto("targa-ant", "fronte", "libretto", "proprieta", "prop-fronte", "libretto-retro"),
    presaInCarico: { at: "2026-12-02", by: "Giulia", crd: "/api/allegati/crd.pdf" },
  } as unknown as Vehicle;
  const p = pagineFascicolo(v);
  assert.deepEqual(
    p.map((x) => [x.titolo, x.tipo]),
    [
      ["Carta di circolazione o Documento Unico", "jpg"],
      ["Carta di circolazione o Documento Unico", "jpg"],
      ["Certificato di proprietà", "jpg"],
      ["Certificato di rottamazione digitale (CRD)", "pdf"],
      ["Documento d'identità del proprietario", "jpg"],
    ],
  );
  assert.ok(!p.some((x) => x.url.includes("targa")), "le targhe non vanno nel fascicolo");
});

test("fascicolo senza documenti del proprietario: quello di chi consegna; CRD allegato prima della presa in carico", () => {
  const v = { fotoDocumenti: foto("fronte", "retro"), crdAllegato: "/api/allegati/crd.pdf" } as unknown as Vehicle & { crdAllegato: string };
  assert.deepEqual(
    pagineFascicolo(v).map((x) => x.titolo),
    ["Certificato di rottamazione digitale (CRD)", "Documento d'identità di chi consegna", "Documento d'identità di chi consegna"],
  );
  assert.deepEqual(pagineFascicolo({} as Vehicle), []);
});
