// Avvisa i motori che usano IndexNow (Bing, che alimenta anche ChatGPT e Copilot, poi Yandex, Seznam, Naver) che le
// pagine pubbliche sono cambiate. Si lancia dopo una pubblicazione:  node scripts/indexnow.mjs
// Legge gli indirizzi dalla sitemap online; la chiave è quella di src/app/robots.ts (file in public/<chiave>.txt).
import { readFileSync } from "node:fs";

const SITO = (process.env.SITO_PUBBLICO ?? "https://miopiazzale.it").replace(/\/$/, "");
const chiave = readFileSync(new URL("../src/app/robots.ts", import.meta.url), "utf8").match(/INDEXNOW = "([0-9a-f]{32})"/)?.[1];
if (!chiave) throw new Error("Chiave IndexNow non trovata in src/app/robots.ts");

const sitemap = await (await fetch(`${SITO}/sitemap.xml`)).text();
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urlList.length) throw new Error("Sitemap vuota");

const verifica = await fetch(`${SITO}/${chiave}.txt`);
if (!verifica.ok || (await verifica.text()).trim() !== chiave) throw new Error("Il file della chiave non è online: pubblica prima il sito");

const r = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(SITO).host, key: chiave, keyLocation: `${SITO}/${chiave}.txt`, urlList }),
});
console.log(`IndexNow: ${r.status} ${r.statusText} · ${urlList.length} indirizzi`);
