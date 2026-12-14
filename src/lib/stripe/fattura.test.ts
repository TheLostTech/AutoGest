import { test } from "node:test";
import assert from "node:assert/strict";
import { CAMPI_FATTURA, CAMPO_SDI, datiFatturaCliente, destinatarioSdi, sdiDallaSessione, TESTO_FATTURA } from "./fattura.ts";

test("CAMPI_FATTURA: un campo obbligatorio, etichetta nei 50 caratteri di Stripe", () => {
  assert.equal(CAMPI_FATTURA.length, 1);
  assert.equal(CAMPI_FATTURA[0].key, CAMPO_SDI);
  assert.equal(CAMPI_FATTURA[0].optional, false);
  assert.ok(CAMPI_FATTURA[0].label.custom.length <= 50);
  assert.ok(TESTO_FATTURA.length <= 1200);
  assert.match(TESTO_FATTURA, /LOSTAR S\.R\.L\.S\./);
});

test("destinatarioSdi: codice di 7 caratteri in maiuscolo, PEC in minuscolo", () => {
  assert.deepEqual(destinatarioSdi(" m5uxcr1 "), { tipo: "codice", valore: "M5UXCR1" });
  assert.deepEqual(destinatarioSdi("0000000"), { tipo: "codice", valore: "0000000" });
  assert.deepEqual(destinatarioSdi("Demolizioni.Rossi@PEC.it"), { tipo: "pec", valore: "demolizioni.rossi@pec.it" });
});

test("destinatarioSdi: né codice né PEC vale null", () => {
  for (const v of ["", "   ", "ABC12", "ABCDEFGH", "rossi@pec", "con spazio@pec.it", null, undefined]) {
    assert.equal(destinatarioSdi(v), null, String(v));
  }
});

test("sdiDallaSessione: legge il campo giusto, null se manca o è vuoto", () => {
  assert.equal(sdiDallaSessione({ custom_fields: [{ key: "altro", text: { value: "x" } }, { key: CAMPO_SDI, text: { value: " M5UXCR1 " } }] }), "M5UXCR1");
  assert.equal(sdiDallaSessione({ custom_fields: [{ key: CAMPO_SDI, text: { value: "  " } }] }), null);
  assert.equal(sdiDallaSessione({ custom_fields: [{ key: CAMPO_SDI, text: null }] }), null);
  assert.equal(sdiDallaSessione({ custom_fields: [] }), null);
  assert.equal(sdiDallaSessione({}), null);
});

test("datiFatturaCliente: codice e PEC con il loro nome sulle fatture, niente da controllare", () => {
  assert.deepEqual(datiFatturaCliente("m5uxcr1"), {
    metadata: { sdi_pec: "M5UXCR1", sdi_pec_da_controllare: "" },
    invoice_settings: { custom_fields: [{ name: "Codice destinatario SDI", value: "M5UXCR1" }] },
  });
  assert.deepEqual(datiFatturaCliente("Rossi@Pec.it").invoice_settings.custom_fields, [{ name: "PEC", value: "rossi@pec.it" }]);
});

test("datiFatturaCliente: un valore strano si salva lo stesso, segnato da controllare e nei 140 caratteri", () => {
  const d = datiFatturaCliente(" chiedere al commercialista " + "x".repeat(200));
  assert.equal(d.metadata.sdi_pec_da_controllare, "1");
  assert.ok(d.metadata.sdi_pec.startsWith("chiedere al commercialista"));
  assert.equal(d.invoice_settings.custom_fields[0].value.length, 140);
  assert.ok(d.invoice_settings.custom_fields[0].name.length <= 40);
});
