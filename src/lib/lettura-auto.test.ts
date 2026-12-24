// Lettura dell'auto dalla foto: valori dubbi scartati, campi scritti a mano intatti, errori di Gemini in chiaro.
import { test } from "node:test";
import assert from "node:assert/strict";
import { daFoto, pulisciLettura } from "./lettura-auto.ts";
import { ErroreGemini, leggiAuto } from "./gemini-server.ts";

test("lettura pulita: targa normalizzata, piattaforma e colore solo dagli elenchi", () => {
  assert.deepEqual(pulisciLettura({ targa: "ab 123-cd", marca: " Fiat ", modello: "Panda", piattaforma: "fiat-panda-319", colore: "bianco" }), {
    targa: "AB123CD", marca: "Fiat", modello: "Panda", piattaforma: "fiat-panda-319", colore: "Bianco",
  });
  const vuota = { targa: "", marca: "", modello: "", piattaforma: "", colore: "" };
  assert.deepEqual(pulisciLettura({ targa: "AB12?CD", marca: 3, piattaforma: "inventata", colore: "fucsia" }), vuota);
  assert.deepEqual(pulisciLettura(null), vuota);
});

test("la foto riempie i campi vuoti o già riempiti dalla foto, mai quelli scritti a mano", () => {
  assert.equal(daFoto("", undefined, "Fiat"), "Fiat");
  assert.equal(daFoto("Fiat", "Fiat", "Ford"), "Ford");
  assert.equal(daFoto("Lancia", "Fiat", "Ford"), "Lancia");
  assert.equal(daFoto("Fiat", "Fiat", ""), ""); // nuova foto di un'altra auto non riconosciuta: il vecchio valore non resta
});

test("Gemini: chiave nell'intestazione, risposta letta, errori con un messaggio chiaro", async (t) => {
  const vero = globalThis.fetch;
  t.after(() => void (globalThis.fetch = vero));
  let chiesta: { url: string; init: RequestInit } | undefined;
  const risponde = (status: number, body: unknown) => {
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      chiesta = { url, init };
      return Response.json(body, { status });
    }) as unknown as typeof fetch;
  };
  risponde(200, { candidates: [{ content: { parts: [{ text: '{"targa":"AB123CD","marca":"Fiat","modello":"Panda","piattaforma":"","colore":"Blu"}' }] } }] });
  assert.equal((await leggiAuto("k", "AAAA")).targa, "AB123CD");
  assert.doesNotMatch(chiesta!.url, /key=/);
  assert.equal((chiesta!.init.headers as Record<string, string>)["x-goog-api-key"], "k");
  const con = (re: RegExp) => (e: unknown) => e instanceof ErroreGemini && re.test(e.message);
  risponde(400, { error: { details: [{ reason: "API_KEY_INVALID" }] } });
  await assert.rejects(leggiAuto("k", "AAAA"), con(/chiave/));
  risponde(429, {});
  await assert.rejects(leggiAuto("k", "AAAA"), con(/Troppe/));
  risponde(200, { promptFeedback: { blockReason: "OTHER" } });
  await assert.rejects(leggiAuto("k", "AAAA"), con(/non ha saputo/));
});
