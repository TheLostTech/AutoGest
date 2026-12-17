// Quali richieste passano dal proxy (src/proxy.ts). Si eseguono con: npm test
// Il matcher è una regex completa (vedi la documentazione di Next sul proxy). Next lo vuole scritto per esteso in
// proxy.ts, che però importa next/server (non si carica in node --test): lo si legge dal testo del file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const testo = readFileSync(new URL("../../proxy.ts", import.meta.url), "utf8");
const voce = /matcher:\s*\[\s*"((?:[^"\\]|\\.)*)"\s*\]/.exec(testo);
if (!voce) throw new Error("matcher non trovato in src/proxy.ts");
const matcher = new RegExp(`^${JSON.parse(`"${voce[1]}"`)}$`);
const passa = (percorso: string) => matcher.test(percorso);

test("gli avvisi e i ritorni di eBay non passano dal proxy, così rispondono subito anche da freddo", () => {
  for (const p of ["/api/ebay/cancellazione", "/api/ebay/ritorno", "/api/ebay/collega"]) assert.equal(passa(p), false, p);
});

test("le pagine del gestionale e le altre API passano ancora dal proxy", () => {
  for (const p of ["/", "/magazzino", "/accesso", "/api/ebay", "/api/ebayx", "/api/stripe/webhook", "/impostazioni/collegamenti"]) {
    assert.equal(passa(p), true, p);
  }
});

test("i file statici restano fuori dal proxy", () => {
  for (const p of ["/_next/static/chunks/a.js", "/renders/video.mp4", "/robots.txt", "/icon.svg"]) assert.equal(passa(p), false, p);
});
