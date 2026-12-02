// Foto dei documenti leggere: bianco e nero, misura massima, peso. Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { FOTO_DOCUMENTO, grigio, misura, pesoDataUrl } from "./foto-documento.ts";

test("misura: lato lungo al massimo, mai ingrandita", () => {
  assert.deepEqual(misura(4000, 3000, 1280), { w: 1280, h: 960 });
  assert.deepEqual(misura(3000, 4000, 1280), { w: 960, h: 1280 }, "foto in verticale");
  assert.deepEqual(misura(800, 600, 1280), { w: 800, h: 600 }, "una foto piccola resta com'è");
  assert.deepEqual(misura(12000, 9000, 1280), { w: 1280, h: 960 }, "anche da un telefono da 108 megapixel");
});

test("grigio: niente colore, testo scuro e fondo chiaro stesi su tutta la scala", () => {
  // Fondo grigio chiaro (180) con testo grigio scuro (90), come una foto con poca luce
  const n = 100;
  const px = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const testo = i < 10;
    px.set(testo ? [80, 90, 100, 255] : [200, 180, 160, 255], i * 4);
  }
  grigio(px);
  for (let i = 0; i < n; i++) {
    assert.equal(px[i * 4], px[i * 4 + 1]);
    assert.equal(px[i * 4 + 1], px[i * 4 + 2]);
  }
  assert.equal(px[0], 0, "il testo diventa nero");
  assert.equal(px[50 * 4], 255, "il fondo diventa bianco");
});

test("grigio: una foto quasi uniforme non si stira (niente rumore)", () => {
  const px = new Uint8ClampedArray([200, 200, 200, 255, 205, 205, 205, 255]);
  grigio(px);
  assert.deepEqual([...px], [200, 200, 200, 255, 205, 205, 205, 255]);
});

test("peso del data URL e soglia di 150 KB", () => {
  assert.equal(pesoDataUrl("data:image/jpeg;base64,AAAA"), 3);
  assert.equal(pesoDataUrl("data:image/jpeg;base64,AAA="), 2);
  assert.equal(pesoDataUrl("data:image/jpeg;base64,AA=="), 1);
  assert.equal(FOTO_DOCUMENTO.pesoMax, 150 * 1024);
  // I tentativi vanno dal più nitido al più leggero
  const t = FOTO_DOCUMENTO.tentativi;
  for (let i = 1; i < t.length; i++) assert.ok(t[i].lato < t[i - 1].lato || t[i].qualita < t[i - 1].qualita);
});
