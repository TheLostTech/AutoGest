import { test } from "node:test";
import assert from "node:assert/strict";
import { extractId, findPartByCode } from "./codice-pezzo.ts";

test("l'ID si legge dall'URL del QR, dal codice a barre e scritto abbreviato", () => {
  assert.equal(extractId("https://app.example.it/r/R-000005"), "R-000005");
  assert.equal(extractId("R-000005"), "R-000005");
  assert.equal(extractId("r-5"), "R-000005");
  assert.equal(extractId("2389"), "R-002389");
  assert.equal(extractId("faro panda"), undefined);
});

test("il pezzo si trova anche col codice del vecchio gestionale", () => {
  const parts = [{ id: "R-000005" }, { id: "R-000006", legacyCode: "VEC-77" }];
  assert.equal(findPartByCode(parts, "https://x/r/R-000005")?.id, "R-000005");
  assert.equal(findPartByCode(parts, "vec-77")?.id, "R-000006");
  assert.equal(findPartByCode(parts, "R-000099"), undefined);
});
