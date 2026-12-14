// Prodotti e prezzi di Stripe uguali al listino (src/lib/listino.ts): un prodotto per modulo con metadata.modulo,
// un prezzo mensile e uno annuale con lookup key <nome>_mese / <nome>_anno, euro, IVA esclusa.
// Legge la chiave da STRIPE_SECRET_KEY (mai stampata). Senza argomenti controlla e basta; con --crea aggiunge
// quello che manca. Un prezzo che c'è ma è diverso dal listino non si tocca: si segnala.
//   node --import ./scripts/alias-ts.mjs scripts/stripe-listino.ts [--crea]
import Stripe from "stripe";
import { LISTINO, type Periodo } from "../src/lib/listino.ts";
import { ORDINE_MODULI, type Modulo } from "../src/lib/moduli.ts";
import { lookupKey, nomeStripe } from "../src/lib/abbonamento.ts";
import { differenzaDalListino } from "../src/lib/stripe/forma.ts";

const chiave = process.env.STRIPE_SECRET_KEY?.trim();
if (!chiave) throw new Error("Manca STRIPE_SECRET_KEY");
const live = chiave.startsWith("sk_live_") || chiave.startsWith("rk_live_");
const crea = process.argv.includes("--crea");
const s = new Stripe(chiave, { apiVersion: "2026-11-18.endive", appInfo: { name: "Piazzale" } });
const conto = await s.accounts.retrieveCurrent();
console.log(`Conto ${conto.settings?.dashboard?.display_name ?? conto.id} (${live ? "LIVE" : "prova"})${crea ? ", crea quello che manca" : ", solo controllo"}`);

const PERIODI: Periodo[] = ["mese", "anno"];
const chiavi = ORDINE_MODULI.flatMap((m) => PERIODI.map((p) => lookupKey(m, p)));
const esistenti = new Map((await s.prices.list({ lookup_keys: chiavi, limit: 100, expand: ["data.product"] })).data.map((p) => [p.lookup_key, p]));

// Prodotti già marcati con metadata.modulo (anche senza prezzi)
const prodotti = new Map<string, Stripe.Product>();
for await (const p of s.products.list({ active: true, limit: 100 })) {
  const m = p.metadata?.modulo;
  if (m && !prodotti.has(m)) prodotti.set(m, p);
}

let problemi = 0;
for (const m of ORDINE_MODULI as Modulo[]) {
  let prodotto = prodotti.get(m);
  for (const periodo of PERIODI) {
    const k = lookupKey(m, periodo);
    const p = esistenti.get(k);
    if (p) {
      const no = differenzaDalListino(p, m, periodo);
      const prod = p.product as Stripe.Product;
      const altroModulo = prod.metadata?.modulo !== m;
      if (no || !p.active || altroModulo) {
        problemi++;
        console.log(`✖ ${k} (${p.id}): ${[no, !p.active && "non attivo", altroModulo && `prodotto con modulo ${prod.metadata?.modulo ?? "assente"}`].filter(Boolean).join(", ")}`);
      } else console.log(`✔ ${k} ${p.id} su «${prod.name}»`);
      prodotto ??= prod;
      continue;
    }
    if (!crea) {
      problemi++;
      console.log(`… manca ${k}`);
      continue;
    }
    prodotto ??= await s.products.create({ name: `Piazzale ${LISTINO[m].nome}`, metadata: { modulo: m }, tax_code: "txcd_10103001" });
    prodotti.set(m, prodotto);
    const nuovo = await s.prices.create({
      product: prodotto.id,
      currency: "eur",
      unit_amount: LISTINO[m][periodo],
      recurring: { interval: periodo === "anno" ? "year" : "month" },
      tax_behavior: "exclusive",
      lookup_key: k,
      nickname: `${LISTINO[m].nome} ${periodo === "anno" ? "annuale" : "mensile"}`,
      metadata: { modulo: m, nome: nomeStripe(m) },
    });
    console.log(`＋ ${k} ${nuovo.id} su «${prodotto.name}»`);
  }
}
console.log(problemi ? `${problemi} da sistemare` : "Listino a posto");
process.exitCode = problemi ? 1 : 0;
