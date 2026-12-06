// Allegati che si aprono nel visore con la X per chiudere. Si eseguono con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { tipoAllegato } from "./allegati-visore.ts";

test("si aprono nel visore solo gli allegati della pratica", () => {
  assert.equal(tipoAllegato("/api/allegati/mx6nzbij2252934abba2a370af.pdf"), "pdf");
  assert.equal(tipoAllegato("/api/allegati/abc123.jpg"), "jpg");
  assert.equal(tipoAllegato("/api/visura/Ab12-x_9/pdf"), "pdf");
  for (const p of ["/api/allegati/../x.pdf", "/api/demo-state", "/certificato/V-1", "/radiazione/RC-2026-001", "/api/allegati/a.png"]) assert.equal(tipoAllegato(p), undefined, p);
});
