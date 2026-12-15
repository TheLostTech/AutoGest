// Indirizzi di eBay per ambiente e chiavi di Piazzale dal server. Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { chiaviDalServer, indirizziEbay } from "./indirizzi.ts";

test("produzione: indirizzi del vero eBay.it", () => {
  assert.deepEqual(indirizziEbay("produzione"), {
    api: "https://api.ebay.com",
    media: "https://apim.ebay.com/commerce/media/v1_beta",
    consenso: "https://auth.ebay.com/oauth2/authorize",
    token: "https://api.ebay.com/identity/v1/oauth2/token",
    trading: "https://api.ebay.com/ws/api.dll",
    vista: "https://www.ebay.it/itm/",
  });
});

test("sandbox: indirizzi dell'eBay di prova", () => {
  assert.deepEqual(indirizziEbay("sandbox"), {
    api: "https://api.sandbox.ebay.com",
    media: "https://apim.sandbox.ebay.com/commerce/media/v1_beta",
    consenso: "https://auth.sandbox.ebay.com/oauth2/authorize",
    token: "https://api.sandbox.ebay.com/identity/v1/oauth2/token",
    trading: "https://api.sandbox.ebay.com/ws/api.dll",
    vista: "https://www.sandbox.ebay.it/itm/",
  });
});

const tutte = { EBAY_AMBIENTE: " sandbox ", EBAY_APP_ID: " app ", EBAY_CERT_ID: "cert ", EBAY_RU_NAME: " ru" };

test("chiaviDalServer: senza variabili niente chiavi (modo Simulato)", () => {
  assert.equal(chiaviDalServer({}), undefined);
});

test("chiaviDalServer: ambiente sconosciuto o una chiave vuota → niente chiavi", () => {
  assert.equal(chiaviDalServer({ ...tutte, EBAY_AMBIENTE: "prova" }), undefined);
  assert.equal(chiaviDalServer({ ...tutte, EBAY_CERT_ID: "  " }), undefined);
  assert.equal(chiaviDalServer({ ...tutte, EBAY_RU_NAME: undefined }), undefined);
});

test("chiaviDalServer: valori senza spazi, ambiente senza badare alle maiuscole", () => {
  assert.deepEqual(chiaviDalServer(tutte), { ambiente: "sandbox", appId: "app", certId: "cert", ruName: "ru" });
  assert.equal(chiaviDalServer({ ...tutte, EBAY_AMBIENTE: "Produzione" })?.ambiente, "produzione");
});
