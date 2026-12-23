import { test } from "node:test";
import assert from "node:assert/strict";
import { abbonamentoModificabile, differenzaDalListino, importoSenzaTasse, pagamentoRifiutato, risorsaMancante, rifiutoAvanzamento, scontiValidi, subMinima, voceDelModulo } from "./forma.ts";

const voce = (product: unknown, interval: string | null, fine = 1_800_000_000) => ({
  price: { recurring: interval ? { interval } : null, product },
  current_period_end: fine,
});

test("subMinima: le voci passano da items.data a una lista, con il prodotto espanso", () => {
  const s = subMinima({
    id: "sub_1", status: "active", cancel_at_period_end: false, created: 100,
    items: { data: [voce({ id: "prod_1", metadata: { modulo: "ambiente" } }, "month", 123)] },
  });
  assert.deepEqual(s, {
    id: "sub_1", status: "active", cancel_at_period_end: false, cancel_at: null, created: 100,
    items: [{ price: { recurring: { interval: "month" }, product: { metadata: { modulo: "ambiente" } } }, current_period_end: 123 }],
  });
});

test("subMinima: cancel_at passa così com'è (secondi), assente vale null", () => {
  const s = subMinima({ id: "s", status: "active", cancel_at_period_end: false, cancel_at: 1_800_000_000, created: 1, items: { data: [voce("prod_x", "month")] } });
  assert.equal(s.cancel_at, 1_800_000_000);
  assert.equal(subMinima({ id: "s", status: "active", cancel_at_period_end: false, cancel_at: null, created: 1, items: { data: [] } }).cancel_at, null);
});

test("subMinima: anno resta anno, ogni altro intervallo vale mese", () => {
  const s = subMinima({ id: "s", status: "active", cancel_at_period_end: false, created: 1, items: { data: [voce("prod_x", "year"), voce("prod_y", "week"), voce("prod_z", null)] } });
  assert.deepEqual(s.items.map((i) => i.price.recurring), [{ interval: "year" }, { interval: "month" }, null]);
});

test("subMinima: prodotto non espanso o cancellato resta una stringa (il modulo si scarta)", () => {
  const s = subMinima({ id: "s", status: "active", cancel_at_period_end: false, created: 1, items: { data: [voce("prod_a", "month"), voce({ id: "prod_b", deleted: true }, "month")] } });
  assert.deepEqual(s.items.map((i) => i.price.product), ["prod_a", "prod_b"]);
});

test("subMinima: metadata assente diventa un oggetto vuoto", () => {
  const s = subMinima({ id: "s", status: "active", cancel_at_period_end: false, created: 1, items: { data: [voce({ id: "prod_c" }, "month")] } });
  assert.deepEqual(s.items[0].price.product, { metadata: {} });
});

test("voceDelModulo: la voce dell'abbonamento si trova da metadata.modulo del prodotto", () => {
  const voci = [
    { id: "si_mag", price: { product: { id: "prod_m", metadata: { modulo: "magazzino" } } } },
    { id: "si_amb", price: { product: { id: "prod_a", metadata: { modulo: "ambiente" } } } },
    { id: "si_str", price: { product: "prod_non_espanso" } },
    { id: "si_del", price: { product: { id: "prod_d", deleted: true } } },
  ];
  assert.equal(voceDelModulo(voci, "ambiente"), "si_amb");
  assert.equal(voceDelModulo(voci, "magazzino"), "si_mag");
  assert.equal(voceDelModulo(voci, "vendite"), null);
  assert.equal(voceDelModulo([], "ambiente"), null);
});

test("importoSenzaTasse: il totale della fattura IVA esclusa (total_excluding_tax), mai sotto zero", () => {
  assert.equal(importoSenzaTasse({ total_excluding_tax: 1000 }), 1000);
  // Rimborso proporzionale più grande dell'addebito: niente importi negativi
  assert.equal(importoSenzaTasse({ total_excluding_tax: -300 }), 0);
  assert.equal(importoSenzaTasse({ total_excluding_tax: null }), 0);
});

const prezzoStripe = (o: Partial<{ unit_amount: number | null; currency: string; recurring: { interval: string } | null; tax_behavior: string | null }> = {}) => ({
  unit_amount: 1990, currency: "eur", recurring: { interval: "month" }, tax_behavior: "exclusive", ...o,
});

test("differenzaDalListino: il prezzo di Stripe va con il listino (importo, euro, periodo, IVA esclusa)", () => {
  assert.equal(differenzaDalListino(prezzoStripe(), "accettazione", "mese"), null);
  assert.equal(differenzaDalListino(prezzoStripe({ unit_amount: 319900, recurring: { interval: "year" } }), "magazzino", "anno"), null);
  assert.match(differenzaDalListino(prezzoStripe({ unit_amount: 1999 }), "accettazione", "mese") ?? "", /importo 1999.*1990/);
  assert.match(differenzaDalListino(prezzoStripe({ unit_amount: null }), "accettazione", "mese") ?? "", /importo/);
  assert.match(differenzaDalListino(prezzoStripe({ currency: "usd" }), "accettazione", "mese") ?? "", /valuta usd/);
  assert.match(differenzaDalListino(prezzoStripe({ recurring: { interval: "year" } }), "accettazione", "mese") ?? "", /periodo year/);
  assert.match(differenzaDalListino(prezzoStripe({ recurring: null }), "accettazione", "mese") ?? "", /periodo/);
  assert.match(differenzaDalListino(prezzoStripe({ tax_behavior: "inclusive" }), "accettazione", "mese") ?? "", /IVA inclusive/);
  assert.match(differenzaDalListino(prezzoStripe({ tax_behavior: null }), "accettazione", "mese") ?? "", /IVA/);
  // Più differenze insieme: tutte nel messaggio
  const tutte = differenzaDalListino(prezzoStripe({ unit_amount: 1, currency: "usd" }), "accettazione", "mese") ?? "";
  assert.match(tutte, /importo/);
  assert.match(tutte, /valuta/);
});

test("risorsaMancante: solo resource_missing di Stripe (cliente o abbonamento cancellati)", () => {
  assert.equal(risorsaMancante({ type: "StripeInvalidRequestError", code: "resource_missing", statusCode: 404 }), true);
  assert.equal(risorsaMancante({ type: "StripeInvalidRequestError", code: "parameter_invalid_empty", statusCode: 400 }), false);
  assert.equal(risorsaMancante({ type: "StripeConnectionError" }), false);
  assert.equal(risorsaMancante(new Error("rete")), false);
  assert.equal(risorsaMancante(null), false);
});

test("abbonamentoModificabile: i moduli si cambiano solo su un abbonamento active o trialing", () => {
  for (const azione of ["aggiungi", "togli", "anteprima"] as const) {
    assert.equal(abbonamentoModificabile({ status: "active", cancel_at_period_end: false }, azione), true);
    assert.equal(abbonamentoModificabile({ status: "trialing", cancel_at_period_end: false }, azione), true);
    assert.equal(abbonamentoModificabile({ status: "active", cancel_at_period_end: true }, azione), true); // disdetto
    for (const status of ["past_due", "canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]) {
      assert.equal(abbonamentoModificabile({ status, cancel_at_period_end: false }, azione), false, status);
    }
  }
});

test("abbonamentoModificabile: la disdetta a una data (cancel_at) si riattiva come quella a fine periodo", () => {
  assert.equal(abbonamentoModificabile({ status: "active", cancel_at_period_end: false, cancel_at: 1_800_000_000 }, "riattiva"), true);
  assert.equal(abbonamentoModificabile({ status: "active", cancel_at_period_end: false, cancel_at: null }, "riattiva"), false);
  assert.equal(abbonamentoModificabile({ status: "past_due", cancel_at_period_end: false, cancel_at: 1_800_000_000 }, "riattiva"), false);
  assert.equal(abbonamentoModificabile({ status: "active", cancel_at_period_end: false, cancel_at: 1_800_000_000 }, "aggiungi"), true);
});

test("abbonamentoModificabile: riattiva solo un abbonamento active o trialing con la disdetta", () => {
  assert.equal(abbonamentoModificabile({ status: "active", cancel_at_period_end: true }, "riattiva"), true);
  assert.equal(abbonamentoModificabile({ status: "trialing", cancel_at_period_end: true }, "riattiva"), true);
  assert.equal(abbonamentoModificabile({ status: "active", cancel_at_period_end: false }, "riattiva"), false);
  assert.equal(abbonamentoModificabile({ status: "canceled", cancel_at_period_end: true }, "riattiva"), false);
  assert.equal(abbonamentoModificabile({ status: "past_due", cancel_at_period_end: true }, "riattiva"), false);
});

test("pagamentoRifiutato: errore della carta o 402 di Stripe, non gli altri errori", () => {
  assert.equal(pagamentoRifiutato({ type: "StripeCardError", statusCode: 402, code: "card_declined" }), true);
  assert.equal(pagamentoRifiutato({ type: "StripeInvalidRequestError", statusCode: 402 }), true);
  assert.equal(pagamentoRifiutato({ type: "StripeInvalidRequestError", statusCode: 400 }), false);
  assert.equal(pagamentoRifiutato({ type: "StripeConnectionError" }), false);
  assert.equal(pagamentoRifiutato(new Error("rete")), false);
  assert.equal(pagamentoRifiutato(null), false);
});

test("rifiutoAvanzamento: oltre due periodi → 400, orologio già in avanzamento → 409, il resto null", () => {
  const troppo = { stato: 400, messaggio: "Stripe fa avanzare l'orologio al massimo di due periodi alla volta" };
  assert.deepEqual(rifiutoAvanzamento({ type: "StripeInvalidRequestError", statusCode: 400, message: "You can't advance the test clock more than two intervals from the shortest subscription interval." }), troppo);
  assert.deepEqual(rifiutoAvanzamento({ type: "StripeInvalidRequestError", statusCode: 400, message: "Test clock cannot be advanced more than 2 intervals into the future" }), troppo);
  assert.deepEqual(rifiutoAvanzamento({ type: "StripeInvalidRequestError", statusCode: 400, message: "The test clock is currently advancing." }), { stato: 409, messaggio: "L'orologio sta già avanzando" });
  assert.equal(rifiutoAvanzamento({ type: "StripeInvalidRequestError", statusCode: 404, message: "No such test_clock" }), null);
  assert.equal(rifiutoAvanzamento({ type: "StripeConnectionError", message: "advancing" }), null);
  assert.equal(rifiutoAvanzamento(new Error("rete")), null);
  assert.equal(rifiutoAvanzamento(null), null);
});

test("scontiValidi: solo gli sconti che contano sul prossimo addebito", () => {
  const d = (coupon: unknown, end: number | null = null) => ({ end, source: { coupon } });
  const fisso = { amount_off: 14960, percent_off: null, currency: "eur", duration: "forever" };
  assert.deepEqual(scontiValidi([d(fisso)], 100), [{ importo: 14960 }]);
  assert.deepEqual(scontiValidi([d({ amount_off: null, percent_off: 10, currency: null, duration: "repeating" }, 200)], 100), [{ percento: 10 }]);
  assert.deepEqual(scontiValidi([d(fisso, 100)], 100), []);
  assert.deepEqual(scontiValidi([d({ ...fisso, duration: "once" }), d({ ...fisso, currency: "usd" }), d("coupon_1"), "di_1", null], 100), []);
  assert.deepEqual(scontiValidi(undefined, 100), []);
});

test("subMinima: lo sconto passa, senza sconto il campo non c'è", () => {
  const base = { id: "s", status: "active", cancel_at_period_end: false, created: 1, items: { data: [voce("prod_x", "month")] } };
  assert.deepEqual(subMinima({ ...base, discounts: [{ end: null, source: { coupon: { amount_off: 14960, currency: "eur", duration: "forever" } } }] }).sconti, [{ importo: 14960 }]);
  assert.equal("sconti" in subMinima({ ...base, discounts: [] }), false);
});
