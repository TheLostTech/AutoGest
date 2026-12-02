// Cornice per le foto dei documenti: forme e ritaglio. Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { corniceSulloSchermo, formaPer, ritaglioCornice } from "./cornice.ts";

test("ogni documento ha la sua forma", () => {
  assert.equal(formaPer("fronte").rapporto.toFixed(3), "1.585", "tessera ID-1");
  assert.equal(formaPer("cf"), formaPer("prop-retro"));
  assert.ok(formaPer("libretto").rapporto < 1, "libretto in verticale");
  assert.ok(formaPer("targa-post").rapporto > 4, "targa lunga e bassa");
  assert.equal(formaPer("proprieta").rapporto.toFixed(3), "0.707", "foglio A4");
  assert.equal(formaPer("delega"), formaPer("denuncia"));
});

test("cornice sullo schermo: centrata, nel 90% della larghezza e nel 70% dell'altezza", () => {
  const telefono = { w: 400, h: 800 };
  const t = corniceSulloSchermo(telefono, 85.6 / 54);
  assert.equal(Math.round(t.w), 360);
  assert.equal(Math.round(t.x), 20);
  assert.ok(Math.abs(t.y + t.h / 2 - 400) < 1, "al centro");
  const foglio = corniceSulloSchermo(telefono, 0.707);
  assert.ok(foglio.h <= 560 + 0.01 && foglio.w <= 360 + 0.01);
});

test("ritaglio: la cornice dello schermo diventa la parte giusta del fotogramma", () => {
  // Fotogramma 4:3 orizzontale 4000×3000 su schermo verticale 400×800 (object-fit: cover): scala 800/3000
  const video = { w: 4000, h: 3000 };
  const schermo = { w: 400, h: 800 };
  const cornice = { x: 20, y: 286, w: 360, h: 228 };
  const r = ritaglioCornice(video, schermo, cornice, 0);
  const scala = 800 / 3000;
  const dx = (4000 * scala - 400) / 2;
  assert.equal(r.x, Math.round((20 + dx) / scala));
  assert.equal(r.y, Math.round(286 / scala));
  assert.equal(r.w, Math.round(360 / scala));
  assert.equal(r.h, Math.round(228 / scala));
  // Con il margine si allarga, ma mai fuori dal fotogramma
  const largo = ritaglioCornice(video, schermo, { x: 0, y: 0, w: 400, h: 800 }, 0.2);
  assert.ok(largo.x >= 0 && largo.y >= 0 && largo.x + largo.w <= 4000 && largo.y + largo.h <= 3000);
});
