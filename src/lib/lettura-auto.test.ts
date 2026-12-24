// Lettura dell'auto dalla foto: valori dubbi scartati, campi scritti a mano intatti, errori di Gemini in chiaro.
import { test } from "node:test";
import assert from "node:assert/strict";
import { daFoto, pulisciLettura } from "./lettura-auto.ts";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { completo, servizioById } from "./collegamenti.ts";
import { modificaServizio } from "./collegamenti-server.ts";
import { credenzialiGemini, ErroreGemini, leggiAuto } from "./gemini-server.ts";

const CRED = { chiave: "k", modello: "gemini-3.5-flash-lite" };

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
  assert.equal((await leggiAuto(CRED, "AAAA")).targa, "AB123CD");
  assert.doesNotMatch(chiesta!.url, /key=/);
  assert.equal((chiesta!.init.headers as Record<string, string>)["x-goog-api-key"], "k");
  const con = (re: RegExp) => (e: unknown) => e instanceof ErroreGemini && re.test(e.message);
  risponde(400, { error: { details: [{ reason: "API_KEY_INVALID" }] } });
  await assert.rejects(leggiAuto(CRED, "AAAA"), con(/chiave/));
  risponde(404, {});
  await assert.rejects(leggiAuto(CRED, "AAAA"), con(/modello/));
  await assert.rejects(leggiAuto({ ...CRED, modello: "../x" }, "AAAA"), con(/modello/));
  risponde(429, {});
  await assert.rejects(leggiAuto(CRED, "AAAA"), con(/Troppe/));
  risponde(200, { promptFeedback: { blockReason: "OTHER" } });
  await assert.rejects(leggiAuto(CRED, "AAAA"), con(/non ha saputo/));
});

test("credenziali: voce «ia» già esistente, solo con fornitore Google; modello vuoto = quello di serie", async (t) => {
  process.env.CHIAVE_COLLEGAMENTI = "0123456789abcdef".repeat(4);
  process.env.DATI_DIR = await mkdtemp(path.join(tmpdir(), "gemini-"));
  t.after(() => rm(process.env.DATI_DIR!, { recursive: true, force: true }));
  const ia = servizioById("ia")!;
  const salva = (valori: Record<string, string>) => modificaServizio("az-prova", ia, { id: "ia", valori, segreti: { chiave: "k" } });
  await salva({ fornitore: "OpenAI" });
  assert.equal(await credenzialiGemini("az-prova"), undefined);
  assert.ok(completo(ia, await salva({ fornitore: "Google (Gemini)" })));
  assert.deepEqual(await credenzialiGemini("az-prova"), CRED);
  await salva({ fornitore: "Google (Gemini)", modello: "Gemini 3.5 Flash" });
  assert.equal((await credenzialiGemini("az-prova"))?.modello, "gemini-3.5-flash");
});
