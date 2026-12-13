import { test } from "node:test";
import assert from "node:assert/strict";
import { eAppNativa } from "./app-nativa.ts";

test("riconosce le app di App Store e Google Play dall'identificativo del browser", () => {
  assert.ok(eAppNativa("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari/604.1 PiazzaleApp/1.0"));
  assert.ok(eAppNativa("Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 PiazzaleApp/1.0"));
  assert.ok(!eAppNativa("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1"));
  assert.ok(!eAppNativa(null));
});
