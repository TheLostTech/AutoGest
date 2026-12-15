// Avvisi di cancellazione account di eBay (Marketplace Account Deletion). Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import { firmaAvvisoValida, firmaValida, leggiFirma, scorriAPagine, pem, rispostaSfida, stessoVenditore, utenteDaAvviso, venditoreDaGetUser } from "./cancellazione.ts";

test("rispostaSfida: SHA-256 esadecimale di codice + token + indirizzo", () => {
  const atteso = createHash("sha256").update("abctokhttps://x/api/ebay/cancellazione").digest("hex");
  assert.equal(rispostaSfida("abc", "tok", "https://x/api/ebay/cancellazione"), atteso);
});

const header = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64");

test("leggiFirma: header assente o rovinato → null", () => {
  assert.equal(leggiFirma(null), null);
  assert.equal(leggiFirma("non-base64!"), null);
  assert.equal(leggiFirma(header({ alg: "ECDSA" })), null);
});

test("leggiFirma: kid e firma dall'header di eBay", () => {
  assert.deepEqual(leggiFirma(header({ alg: "ECDSA", kid: "k1", signature: "c2ln", digest: "SHA1" })), { kid: "k1", firma: "c2ln" });
});

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const chiave = publicKey.export({ type: "spki", format: "pem" }).toString();
const corpo = JSON.stringify({ metadata: { topic: "MARKETPLACE_ACCOUNT_DELETION" }, notification: { data: { username: "u1" } } });
const firma = sign("sha1", Buffer.from(corpo), { key: privateKey, dsaEncoding: "der" }).toString("base64");

test("firmaValida: vera sul corpo giusto, falsa su corpo cambiato o chiave rovinata", () => {
  assert.equal(firmaValida(corpo, firma, chiave), true);
  assert.equal(firmaValida(corpo.replace("u1", "u2"), firma, chiave), false);
  assert.equal(firmaValida(corpo, firma, "-----BEGIN PUBLIC KEY-----xx-----END PUBLIC KEY-----"), false);
});

test("pem: chiave su una riga sola diventa una chiave leggibile", () => {
  const riga = chiave.replace(/\n/g, "");
  assert.doesNotThrow(() => createPublicKey(pem(riga)));
  assert.equal(firmaValida(corpo, firma, pem(riga)), true);
});

test("utenteDaAvviso: username, userId ed eias dall'avviso; altro topic → null", () => {
  const avviso = { metadata: { topic: "MARKETPLACE_ACCOUNT_DELETION" }, notification: { data: { username: "u1", userId: "i1", eiasToken: "e1" } } };
  assert.deepEqual(utenteDaAvviso(avviso), { username: "u1", userId: "i1", eias: "e1" });
  assert.equal(utenteDaAvviso({ ...avviso, metadata: { topic: "ALTRO" } }), null);
  assert.equal(utenteDaAvviso("x"), null);
  assert.equal(utenteDaAvviso({ metadata: { topic: "MARKETPLACE_ACCOUNT_DELETION" }, notification: { data: {} } }), null);
});

test("stessoVenditore: username senza badare alle maiuscole, oppure eias; mai su campi vuoti", () => {
  assert.equal(stessoVenditore({ username: "Demo_Ricambi" }, { username: "demo_ricambi" }), true);
  assert.equal(stessoVenditore({ username: "a", eias: "E9" }, { username: "b", eias: "E9" }), true);
  assert.equal(stessoVenditore({ username: "a" }, { username: "b" }), false);
  assert.equal(stessoVenditore({ username: "a" }, { userId: "i1" }), false);
  assert.equal(stessoVenditore(undefined, { username: "a" }), false);
});

test("venditoreDaGetUser: UserID ed EIASToken dalla risposta XML; errore → null", () => {
  const xml = `<?xml version="1.0"?><GetUserResponse xmlns="urn:ebay:apis:eBLBaseComponents"><Ack>Success</Ack><User><EIASToken>nY+sHZ2PrBmdj6</EIASToken><UserID>demo_ricambi</UserID></User></GetUserResponse>`;
  assert.deepEqual(venditoreDaGetUser(xml), { username: "demo_ricambi", eias: "nY+sHZ2PrBmdj6" });
  assert.deepEqual(venditoreDaGetUser(xml.replace(/<EIASToken>[^<]*<\/EIASToken>/, "")), { username: "demo_ricambi" });
  assert.equal(venditoreDaGetUser("<GetUserResponse><Ack>Failure</Ack></GetUserResponse>"), null);
  assert.equal(venditoreDaGetUser(undefined), null);
});

test("firmaAvvisoValida: vale anche se eBay ha firmato il JSON ricomposto e il corpo ha spazi in più", () => {
  const ricomposto = JSON.stringify(JSON.parse(corpo));
  const f = sign("sha1", Buffer.from(ricomposto), { key: privateKey, dsaEncoding: "der" }).toString("base64");
  const conSpazi = corpo.replace(/,/g, ", ");
  assert.equal(firmaAvvisoValida(conSpazi, f, chiave), true);
  assert.equal(firmaAvvisoValida(corpo, firma, chiave), true);
  assert.equal(firmaAvvisoValida(conSpazi.replace("u1", "u2"), f, chiave), false);
  assert.equal(firmaAvvisoValida("{rotto", f, chiave), false);
});

test("scorriAPagine: legge tutte le pagine, anche oltre le prime 100", async () => {
  const tutte = Array.from({ length: 250 }, (_, i) => i);
  const chieste: [number, number][] = [];
  const r = await scorriAPagine(async (offset, limit) => {
    chieste.push([offset, limit]);
    return tutte.slice(offset, offset + limit);
  }, 100);
  assert.equal(r.length, 250);
  assert.deepEqual(chieste, [[0, 100], [100, 100], [200, 100]]);
});
