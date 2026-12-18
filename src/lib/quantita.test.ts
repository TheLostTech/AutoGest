// Quantità con la virgola (bonifica). Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { numeroQuantita, quantitaInCampo, testoQuantita } from "./quantita.ts";

test("3,5 scritto un tasto alla volta resta 3,5 e non diventa 35", () => {
  let campo = "";
  for (const tasto of "3,5") campo = testoQuantita(campo + tasto);
  assert.equal(campo, "3,5");
  assert.equal(numeroQuantita(campo), 3.5);
});

test("la virgola si può cancellare e riscrivere", () => {
  let campo = quantitaInCampo(4.5);
  assert.equal(campo, "4,5");
  campo = testoQuantita(campo.slice(0, -2)); // resta «4»
  for (const tasto of ",25") campo = testoQuantita(campo + tasto);
  assert.equal(campo, "4,25");
  assert.equal(numeroQuantita(campo), 4.25);
});

test("punto come virgola, una virgola sola, niente lettere, vuoto è zero", () => {
  assert.equal(testoQuantita("3.5"), "3,5");
  assert.equal(testoQuantita("3,5,2"), "3,52");
  assert.equal(testoQuantita("a3 l"), "3");
  assert.equal(numeroQuantita(""), 0);
  assert.equal(numeroQuantita(","), 0);
  assert.equal(numeroQuantita("3,"), 3);
  assert.equal(numeroQuantita(",5"), 0.5);
});
