"use client";

import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { locToString } from "@/lib/warehouse";
import { Button, Notice, OrderChip, Panel } from "@/components/ui";
import { dateIt, euro } from "@/lib/logic";
import type { Order } from "@/lib/types";

// Ordini di tutti i canali (banco e ordini, modulo Vendite) o solo online (eBay e negozio, nel Magazzino):
// stessi passi in entrambi i casi, dall'incasso al documento fiscale e al reso.
export function OrdiniPanel({ canali, className = "" }: { canali: "online" | "tutti"; className?: string }) {
  const s = useStore();
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: React.ReactNode } | null>(null);
  const [chan, setChan] = useState<"tutti" | "ebay" | Order["channel"]>("tutti");
  const [which, setWhich] = useState<"da-gestire" | "tutti">("da-gestire");
  const docLink = (id: string) => <Link href={`/documento/${id}`} target="_blank" className="code font-semibold underline">{id}</Link>;

  // "Da gestire": ordini con un'azione aperta (incasso, consegna/spedizione, documento mancante)
  const hasDoc = (id: string) => s.docs.some((d) => d.orderId === id && d.type !== "preventivo" && d.type !== "nota di credito");
  const paidStates: Order["status"][] = ["pagato", "spedito", "consegnato"];
  const open = (o: Order) => o.status === "in attesa di pagamento" || o.status === "pagato" || (paidStates.includes(o.status) && !hasDoc(o.id)) || !!o.daGestire;
  const orders = s.orders.filter(
    (o) =>
      (canali === "tutti" || o.channel !== "banco") &&
      (chan === "tutti" || (chan === "ebay" ? !!o.ebayOrderId : o.channel === chan && !o.ebayOrderId)) &&
      (which === "tutti" || open(o)),
  );

  return (
    <Panel
      title={canali === "online" ? "Ordini online" : "Ordini"}
      className={className}
      action={
        <span className="flex gap-2">
          <select className="h-10 rounded border border-hair bg-label px-2 text-sm font-semibold" value={which} onChange={(e) => setWhich(e.target.value as typeof which)} aria-label="Quali ordini">
            <option value="da-gestire">Da gestire</option>
            <option value="tutti">Tutti</option>
          </select>
          <select className="h-10 rounded border border-hair bg-label px-2 text-sm font-semibold" value={chan} onChange={(e) => setChan(e.target.value as typeof chan)} aria-label="Canale">
            <option value="tutti">Tutti i canali</option>
            {canali === "tutti" && <option value="banco">Banco</option>}
            <option value="negozio">Negozio online</option>
            <option value="marketplace">Marketplace</option>
            <option value="ebay">eBay</option>
          </select>
        </span>
      }
    >
      {msg && (
        <div className="border-b border-hair-soft p-4">
          <Notice tone={msg.tone}>{msg.text}</Notice>
        </div>
      )}
      <ul className="divide-y divide-hair-soft">
        {orders.length === 0 && <li className="px-4 py-6 text-ink-2">{which === "da-gestire" ? "Nessun ordine da gestire." : "Nessun ordine."}</li>}
        {orders.slice(0, which === "tutti" ? 60 : 200).map((o) => (
          // A scheda: in alto ordine, canale, stato e prezzo; sotto i pezzi con la posizione; in fondo le azioni.
          // Le colonne fisse di prima su tablet sovrapponevano pezzo, posizione, cliente e prezzo.
          <li key={o.id} className={`px-4 py-3 ${o.daGestire ? "bg-warn-bg" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
              <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <span className="code text-[22px] font-bold leading-none">{o.id}</span>
                <span className="code text-sm font-semibold uppercase tracking-wide text-ink-2">
                  {o.ebayOrderId ? "eBay" : o.channel === "negozio" ? "Negozio online" : o.channel}
                  {o.ebayOrderId && <span className="ml-1.5 normal-case tracking-normal text-ink-3">n. {o.ebayOrderId}</span>}
                </span>
                <OrderChip status={o.status} />
              </span>
              <span className="code text-[22px] font-bold leading-none">{euro(o.amount)}</span>
            </div>
            <div className="mt-2.5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="min-w-0 text-[15px]">
                <ul className="space-y-1">
                {o.partIds.map((pid) => {
                  // Ordine aperto: dove andare a prendere il pezzo (o se è già stato prelevato)
                  const part = s.parts.find((x) => x.id === pid);
                  const loc = part?.location;
                  const isOpen = o.status === "in attesa di pagamento" || o.status === "pagato";
                  return (
                    <li key={pid} className="flex flex-wrap items-baseline gap-x-2">
                      <Link href={`/ricambi/${pid}`} className="code font-semibold text-band underline">{pid}</Link>
                      {part && <span className="min-w-0 text-ink-2">{part.description}</span>}
                      {isOpen && <span className="code text-sm font-semibold text-ink">{loc ? `· prendi in ${locToString(loc)}` : "· prelevato"}</span>}
                    </li>
                  );
                })}
                </ul>
                {o.daGestire && <span className="mt-1 block text-sm font-semibold text-warn">Da gestire: {o.daGestire}</span>}
                <span className="mt-1 block text-sm text-ink-3">
                  {o.customer} · {dateIt(o.createdAt, true)}
                  {s.docs.filter((d) => d.orderId === o.id && d.type !== "preventivo").map((d) => (
                    <span key={d.id}> · <Link href={`/documento/${d.id}`} target="_blank" className="code font-semibold text-band underline">{d.id}</Link></span>
                  ))}
                </span>
              </div>
              <span className="flex flex-wrap items-center gap-2 lg:justify-end">
                {o.status === "in attesa di pagamento" && (
                  <>
                    <Button size="sm" onClick={() => s.payOrder(o.id, true)}>Pagato</Button>
                    <Button size="sm" variant="secondary" onClick={() => s.payOrder(o.id, false)}>Pagamento fallito</Button>
                    <Button size="sm" variant="quiet" onClick={() => s.cancelOrder(o.id, "Annullato dall'operatore")}>Annulla</Button>
                  </>
                )}
                {o.daGestire && <Button size="sm" variant="secondary" onClick={() => s.markOrderHandled(o.id)}>Segna come gestito</Button>}
                {o.status === "pagato" && <Button size="sm" onClick={() => s.shipOrder(o.id)}>{o.channel === "banco" || o.delivery === "ritiro" ? "Consegnato" : "Spedito"}</Button>}
                {paidStates.includes(o.status) && !hasDoc(o.id) && (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => setMsg({ tone: "ok", text: <>Riepilogo {docLink(s.issueDoc(o.id, "documento commerciale", { name: o.customer }))} pronto per {o.id}: ora batti lo scontrino al registratore.</> })}>
                      Prepara scontrino
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const tax = prompt(`Partita IVA o codice fiscale di ${o.customer}:`)?.replace(/\s/g, "").toUpperCase();
                        if (!tax) return;
                        if (!/^(IT)?\d{11}$|^[A-Z0-9]{16}$/.test(tax)) return setMsg({ tone: "danger", text: "Partita IVA (11 cifre) o codice fiscale (16 caratteri) non valido." });
                        setMsg({ tone: "ok", text: <>Fattura {docLink(s.issueDoc(o.id, "fattura", { name: o.customer, taxId: tax }))} pronta per {o.id}: ora emetti la fattura elettronica dal tuo programma.</> });
                      }}
                    >
                      Prepara fattura
                    </Button>
                  </>
                )}
                {(o.status === "spedito" || o.status === "consegnato") && <Button size="sm" variant="secondary" onClick={() => s.returnOrder(o.id)}>Registra reso</Button>}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
