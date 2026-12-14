// Codici del libretto sul pezzo. Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { codiciLibretto } from "./codici-libretto.ts";

test("codici del libretto: il motore per primo, solo quelli presenti", () => {
  const c = codiciLibretto({ codiceMotore: "188A4000", vin: "ZFA18800000123456", cilindrataCc: 1242, potenzaKw: 44, fuel: "Benzina", primaImmatricolazione: "2005-03-14" });
  assert.deepEqual(c.map((x) => x.sigla), ["P.5", "E", "P.1", "P.2", "P.3", "B"]);
  assert.equal(c[0].valore, "188A4000");
  assert.equal(c[2].valore, "1242 cc");
  assert.equal(c[5].valore, "14/03/2005");
  assert.deepEqual(codiciLibretto({ vin: "", fuel: "Diesel" }).map((x) => x.sigla), ["P.3"]);
});
