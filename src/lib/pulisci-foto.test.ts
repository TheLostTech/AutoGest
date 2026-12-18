// Pulizia dello sfondo prima della lettura del libretto. Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { media, senzaSfondo } from "./pulisci-foto.ts";

test("media mobile: uguale al conto fatto a mano, anche ai bordi", () => {
  const w = 7, h = 5;
  const src = Array.from({ length: w * h }, (_, i) => (i * 37) % 251);
  for (const r of [1, 2, 9]) {
    const m = media(src, w, h, r);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let j = Math.max(0, y - r); j <= Math.min(h - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) { s += src[j * w + i]; n++; }
      assert.ok(Math.abs(m[y * w + x] - s / n) < 0.01, `r ${r} punto ${x},${y}`);
    }
  }
});

test("la trama chiara sparisce, la scritta scura resta, anche con un'ombra su metà foglio", () => {
  const w = 200, h = 100;
  const g = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const luce = x < 100 ? 220 : 120; // metà in ombra
    g[y * w + x] = (x + y) % 6 === 0 ? luce * 0.85 : luce; // trama
    if (y >= 45 && y < 53 && ((x >= 30 && x < 60) || (x >= 140 && x < 170))) g[y * w + x] = luce * 0.25; // scritta
  }
  const out = senzaSfondo(g, w, h, 1, 0.72);
  assert.equal(out[49 * w + 45], 0, "scritta in luce");
  assert.equal(out[49 * w + 155], 0, "scritta in ombra");
  let neri = 0;
  for (let y = 0; y < 30; y++) for (let x = 0; x < 90; x++) if (!out[y * w + x]) neri++;
  assert.equal(neri, 0, "la trama non si vede più");
});
