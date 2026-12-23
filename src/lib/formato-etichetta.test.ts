import { test } from "node:test";
import assert from "node:assert/strict";
import { datiFormato, formatoValido } from "./formato-etichetta.ts";

test("senza una scelta, o con un valore sconosciuto, si stampa su etichette 100 × 50", () => {
  assert.equal(formatoValido(undefined), "100x50");
  assert.equal(formatoValido(null), "100x50");
  assert.equal(formatoValido("altro"), "100x50");
  assert.equal(formatoValido("rotolo62"), "rotolo62");
});

test("sul rotolo la pagina è verticale, larga quanto il rotolo", () => {
  assert.equal(datiFormato("rotolo62").pagina, "62mm 100mm");
  assert.equal(datiFormato("100x50").pagina, "100mm 50mm");
});
