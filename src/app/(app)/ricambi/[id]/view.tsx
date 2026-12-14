"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowUpFromLine, BadgeCheck, Camera, CircleCheck, CircleX, MapPin, Printer, ShoppingCart, Upload, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { CONDITIONS, typeById } from "@/lib/catalog";
import { dateIt, euro, openOrderFor, publishChecks } from "@/lib/logic";
import { locLong, locToString, normLoc, warehouseFor } from "@/lib/warehouse";
import { altezzaInPila, primaLibera } from "@/lib/piantina";
import { LocationPicker, locComplete, startLocation } from "@/components/LocationPicker";
import { CodiciPezzo } from "@/components/CodiciPezzo";
import { colorePezzo } from "@/lib/colore";
import { PallinoColore } from "@/components/SceltaColore";
import { catalogFor } from "@/lib/partsdb";
import { ShippingChoice } from "@/components/ShippingChoice";
import { asksShipping, isShippable } from "@/lib/spedizione";
import { listPrice, ONLINE_FEE_PCT, onlinePrice, suggestUsedPrice } from "@/lib/pricing";
import { savePhoto } from "@/lib/services";
import { listingOf, negozioStato, partsOf, quantityOf } from "@/lib/annunci";
import type { Location } from "@/lib/types";
import { PartLabel } from "@/components/PartLabel";
import { Lifecycle } from "@/components/Lifecycle";
import { Bloccato } from "@/components/ModuloBloccato";
import { MotivoScarto } from "@/components/MotivoScarto";
import { hrefOrdine, ordineBancoDaLiberare } from "@/lib/moduli";
import { useModuli } from "@/lib/use-moduli";
import { Button, Empty, ListingChip, Notice, Panel, PartImage, Plate, StatusChip } from "@/components/ui";

export default function SchedaRicambio() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const s = useStore();
  const moduli = useModuli();
  const p = s.parts.find((x) => x.id === id);
  const v = p ? s.vehicles.find((x) => x.id === p.vehicleId) : undefined;
  const [loc, setLoc] = useState<Location | undefined>(p?.location);
  const [editLoc, setEditLoc] = useState(false);
  const [butta, setButta] = useState(false);
  const [price, setPrice] = useState(p?.price ? String(p.price) : "");
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);

  if (!p) return <Empty title={`Ricambio ${id} non trovato`}>Controlla il codice sull&apos;etichetta o cerca nel magazzino.</Empty>;
  const t = typeById(p.typeId);
  const suggestedWh = warehouseFor(t.category, t.shippable, s.warehouses);
  const pickLoc = loc ?? primaLibera(suggestedWh, s.parts, p.typeId, s.warehouses) ?? startLocation(suggestedWh.id, s.warehouses, s.parts);
  const listing = listingOf(p, s.annunci);
  const annuncio = p.annuncioId ? s.annunci.find((a) => a.id === p.annuncioId) : undefined;
  const annuncioQty = annuncio ? quantityOf(annuncio, s.parts) : 0;
  // Pezzi che dividono il prezzo con questo: quelli dell'annuncio non ancora venduti
  const sharing = annuncio ? partsOf(annuncio, s.parts).filter((x) => x.status !== "venduto").length : 0;
  const priceMissing = !!annuncio && !(Number(price) > 0);
  const checks = publishChecks(p, v);
  const blocking = checks.filter((c) => c.blocking && !c.ok);
  const history = s.audit.filter((e) => e.entityId === p.id || e.detail?.includes(p.id)).reverse();
  const order = s.orders.find((o) => o.partIds.includes(p.id) && o.status !== "annullato");
  const cat = v ? catalogFor(p.typeId, v.platform, p.side) : null;
  const rule = s.rules.find((r) => r.typeId === p.typeId);
  const inStock = s.parts.filter((x) => x.typeId === p.typeId && x.status === "disponibile" && x.id !== p.id).length;
  const suggested = cat ? suggestUsedPrice(cat.newPrice, p.condition, inStock, rule?.max ?? 99) : undefined;

  const flash = (tone: "ok" | "danger", text: string) => {
    setMsg({ tone, text });
    setTimeout(() => setMsg(null), 3500);
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-4 flex flex-wrap items-center gap-3 text-[15px]">
        <StatusChip status={p.status} />
        <ListingChip listing={listing} />
        <span className="text-ink-3">catalogato {dateIt(p.createdAt, true)} da {p.createdBy}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <PartLabel part={p} vehicle={v} />
          <p className="-mt-3 text-[15px] font-semibold text-ink-2">
            {p.status === "scartato" ? (
              p.scrap?.pickup ? (
                <>Rottame ritirato il {dateIt(p.scrap.pickup.at)} da {p.scrap.pickup.buyer} ({p.scrap.pickup.id})</>
              ) : (
                <>Nell&apos;<Link href="/rottami" className="text-band underline">area rottami</Link>, in attesa di ritiro{p.scrap?.reason ? ` · ${p.scrap.reason}` : ""}</>
              )
            ) : (
              <>
                {locLong(p.location)}
                {altezzaInPila(p, s.parts) && ` · ${altezzaInPila(p, s.parts)}° dall'alto`}
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                s.printLabel(p.id);
                window.open(`/etichetta/${p.id}`, "_blank");
              }}
            >
              <Printer className="size-5" aria-hidden />
              {p.labelPrints > 0 ? `Ristampa etichetta (${p.labelPrints})` : "Stampa etichetta"}
            </Button>
            {p.status !== "venduto" && p.status !== "scartato" && (
              <Button variant="secondary" onClick={() => setEditLoc(true)}>
                <MapPin className="size-5" aria-hidden />
                {p.location ? "Sposta" : "Assegna posizione"}
              </Button>
            )}
            {p.location && (
              // Scarico manuale: lo stesso della scansione scaffale → pezzo
              <Button
                variant="secondary"
                onClick={() => {
                  const from = locToString(p.location);
                  const order = openOrderFor(p.id, s.orders);
                  s.pickPart(p.id, order ? `per ${order.id}` : "manuale");
                  setLoc(undefined);
                  flash("ok", `${p.id} prelevato da ${from}${order ? ` per l'ordine ${order.id}` : ""}`);
                }}
              >
                <ArrowUpFromLine className="size-5" aria-hidden />
                Preleva dallo scaffale
              </Button>
            )}
            {p.status === "disponibile" && (
              <Bloccato modulo="vendite" funzione="Vendita al banco">
                <Button variant="secondary" onClick={() => router.push(`/vendite?pezzo=${p.id}`)}>
                  <ShoppingCart className="size-5" aria-hidden />
                  Vendi al banco
                </Button>
              </Bloccato>
            )}
          </div>

          <Panel title="Percorso del pezzo">
            <div className="p-4">
              <Lifecycle part={p} />
            </div>
          </Panel>

          {editLoc && (
            <Panel title="Posizione di magazzino">
              <div className="space-y-4 p-4">
                <LocationPicker value={pickLoc} onChange={setLoc} typeId={p.typeId} />
                <div className="flex gap-2">
                  <Button disabled={!locComplete(pickLoc)} onClick={() => { const l = normLoc(pickLoc.mag, pickLoc.corsia, pickLoc.scaffale, pickLoc.ripiano, pickLoc.contenitore); s.setLocation(p.id, l); setLoc(l); setEditLoc(false); flash("ok", `Posizione ${locToString(l)} registrata`); }}>Conferma posizione</Button>
                  <Button variant="quiet" onClick={() => setEditLoc(false)}>Annulla</Button>
                </div>
              </div>
            </Panel>
          )}

          <Panel title="Provenienza">
            {v ? (
              <Link href={`/veicoli/${v.id}`} className="block p-4 hover:bg-carton">
                <div className="code text-[34px] font-bold leading-none">{v.id}</div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Plate plate={v.plate} size="sm" />
                  <span className="font-semibold">{v.make} {v.model}</span>
                  <span className="text-ink-2">{v.version} · {v.year}</span>
                </div>
                <dl className="mt-3 grid grid-cols-[110px_1fr] gap-y-1.5 text-[15px]">
                  <dt className="text-ink-3">Telaio</dt>
                  <dd className="code font-semibold">{v.vin || "—"}</dd>
                  {v.codiceMotore && (
                    <>
                      <dt className="text-ink-3">Codice motore</dt>
                      <dd className="code font-semibold">{v.codiceMotore}</dd>
                    </>
                  )}
                  {colorePezzo(p, v) && (
                    <>
                      <dt className="text-ink-3">Colore</dt>
                      <dd className="font-semibold"><PallinoColore nome={colorePezzo(p, v)} /></dd>
                    </>
                  )}
                  {v.tipoVariante && (
                    <>
                      <dt className="text-ink-3">Tipo (D.2)</dt>
                      <dd className="code font-semibold">{v.tipoVariante}</dd>
                    </>
                  )}
                  <dt className="text-ink-3">Pratica</dt>
                  <dd className="code font-semibold">{v.dossier.number || "da registrare"} <span className="font-sans font-normal text-ink-3">· {v.dossier.status}</span></dd>
                  <dt className="text-ink-3">Km veicolo</dt>
                  <dd className="code">{v.km?.toLocaleString("it-IT") ?? "—"}</dd>
                  <dt className="text-ink-3">Verifica</dt>
                  <dd className={v.verification === "verificato" ? "font-semibold text-ok" : "font-semibold text-warn"}>{v.verification}</dd>
                </dl>
              </Link>
            ) : (
              <PastOrigin p={p} />
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

          <Panel title={`Foto · ${p.photos.length}`}>
            <div className="grid grid-cols-2 gap-2 p-3">
              {p.photos.map((src, i) => (
                <div key={`${src}-${i}`} className="relative">
                  <PartImage src={src} typeId={p.typeId} className="aspect-square w-full rounded border border-hair-soft bg-white" />
                  <button
                    onClick={() => {
                      if (!confirm("Togliere questa foto dalla scheda?")) return;
                      s.updatePart(p.id, { photos: p.photos.filter((_, j) => j !== i) }, "Foto rimossa", `${p.photos.length - 1} foto`);
                    }}
                    className="absolute right-1 top-1 grid size-9 place-items-center rounded-full bg-ink/80 text-white hover:bg-ink"
                    aria-label={`Togli la foto ${i + 1}`}
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
              {/* Foto da aggiungere anche dopo la catalogazione: scattate col telefono o scelte dalla galleria */}
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading > 0}
                className={`flex flex-col items-center justify-center gap-1 rounded border-2 border-dashed font-semibold disabled:opacity-60 ${p.photos.length ? "aspect-square border-hair text-band" : "col-span-2 aspect-[2/1] border-band bg-band-tint text-band"}`}
              >
                <Camera className={p.photos.length ? "size-7" : "size-10"} aria-hidden />
                {uploading ? `Carico ${uploading} ${uploading === 1 ? "foto" : "foto"}…` : p.photos.length ? "Altra foto" : "Scatta o aggiungi una foto"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="hidden"
                onChange={async (e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (!files.length) return;
                  setUploading(files.length);
                  try {
                    const urls = await Promise.all(files.map((f) => savePhoto(f)));
                    const cur = useStore.getState().parts.find((x) => x.id === p.id)?.photos ?? [];
                    s.updatePart(p.id, { photos: [...cur, ...urls] }, "Foto aggiunta", `${urls.length} ${urls.length === 1 ? "foto" : "foto"} · ora ${cur.length + urls.length}`);
                    flash("ok", urls.length === 1 ? "Foto aggiunta" : `${urls.length} foto aggiunte`);
                  } catch {
                    flash("danger", "Non sono riuscito a leggere la foto: riprova");
                  } finally {
                    setUploading(0);
                  }
                }}
              />
            </div>
          </Panel>

          <Panel title="Dati commerciali">
            <dl className="grid grid-cols-[130px_1fr] gap-x-4 gap-y-2.5 p-4 text-[15px]">
              <dt className="text-ink-3">Tipologia</dt>
              <dd>{t.name} · {t.category}</dd>
              <dt className="text-ink-3">Condizioni</dt>
              <dd><b className="code text-[18px]">{p.condition}</b> {CONDITIONS[p.condition].label}{p.defects ? ` · ${p.defects}` : ""}</dd>
              <dt className="text-ink-3">Spedizione</dt>
              <dd>
                {asksShipping(t.shippable) ? (
                  <ShippingChoice
                    value={isShippable(p, t.shippable)}
                    onChange={(spedibile) => {
                      s.updatePart(p.id, { spedibile }, "Spedizione modificata", spedibile ? "Spedibile con corriere" : "Solo ritiro in sede");
                      flash("ok", "Spedizione aggiornata");
                    }}
                  />
                ) : (
                  "Spedibile"
                )}
              </dd>
              <dt className="text-ink-3">Prezzo</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <input className="field code h-11 min-h-0 w-28 text-[18px] font-bold" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ""))} aria-label="Prezzo in euro" />
                <span className="text-ink-3">€</span>
                {price !== String(p.price ?? "") && (
                  <Button
                    size="sm"
                    disabled={priceMissing}
                    onClick={() => {
                      // Un pezzo non venduto di un annuncio cambia prezzo sempre dall'annuncio; un pezzo venduto resta fuori
                      if (annuncio && p.status !== "venduto") {
                        if (sharing > 1 && !confirm(`Cambia il prezzo di tutti e ${sharing} i pezzi dell'annuncio ${annuncio.id}: da ${euro(annuncio.price)} a ${euro(Number(price))}. Continuare?`)) return;
                        s.setAnnuncioPrice(annuncio.id, Number(price));
                        flash("ok", sharing > 1 ? `Prezzo aggiornato su tutti e ${sharing} i pezzi dell'annuncio ${annuncio.id}` : "Prezzo aggiornato");
                        return;
                      }
                      s.updatePart(p.id, { price: price ? Number(price) : undefined }, "Prezzo modificato", `${euro(p.price)} → ${euro(Number(price))}`);
                      flash("ok", "Prezzo aggiornato");
                    }}
                  >
                    Salva
                  </Button>
                )}
                {priceMissing && <span className="basis-full text-sm font-medium text-danger">Un pezzo in un annuncio deve avere un prezzo</span>}
              </dd>
              {cat && (
                <>
                  <dt className="text-ink-3">Nuovo originale</dt>
                  <dd>
                    <span className="code text-[18px]">{euro(cat.newPrice)}</span>
                    {suggested !== undefined && (
                      <span className="text-sm text-ink-2">
                        {" "}· suggerito <b className="code">{euro(suggested)}</b>
                        {String(suggested) !== price && (
                          <button className="ml-2 font-semibold text-band underline" onClick={() => setPrice(String(suggested))}>usa</button>
                        )}
                      </span>
                    )}
                  </dd>
                </>
              )}
              {p.price !== undefined && (
                <>
                  <dt className="text-ink-3">Listini</dt>
                  <dd className="flex flex-wrap gap-x-4 gap-y-1">
                    {s.listini.map((l) => (
                      <span key={l.id} className="text-sm">
                        <span className="text-ink-2">{l.name}</span> <b className="code text-[16px]">{euro(listPrice(p.price, l))}</b>
                      </span>
                    ))}
                    <span className="text-sm" title={`Negozio online e marketplace: prezzo + ${ONLINE_FEE_PCT}% di gestione del venduto`}>
                      <span className="text-ink-2">Online (+{ONLINE_FEE_PCT}%)</span> <b className="code text-[16px]">{euro(onlinePrice(p.price))}</b>
                    </span>
                  </dd>
                </>
              )}
              {order && (
                <>
                  <dt className="text-ink-3">Ordine</dt>
                  <dd>
                    <Link href={hrefOrdine(order)} className="code font-semibold text-band underline">{order.id}</Link> · {order.channel} · {order.status}
                    {/* Senza Vendite l'ordine al banco non si gestisce più: dalla base si annulla per liberare il pezzo */}
                    {ordineBancoDaLiberare(p.id, s.orders, moduli) && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="mt-2 block"
                        onClick={() => {
                          if (confirm(`Annullare l'ordine al banco ${order.id}? I suoi pezzi tornano disponibili.`)) s.cancelOrder(order.id, "Annullato dalla scheda ricambio (modulo Vendite non attivo)");
                        }}
                      >
                        Libera dall&apos;ordine al banco
                      </Button>
                    )}
                  </dd>
                </>
              )}
            </dl>
          </Panel>

          <CodiciPezzo part={p} vehicle={v} />

          {annuncio && (
            <Panel title="Annuncio">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-4 text-[15px]">
                <span>
                  <b className="code">Annuncio {annuncio.id}</b> · {annuncioQty} {annuncioQty === 1 ? "disponibile" : "disponibili"}
                  {annuncio.negozio && <> · negozio {negozioStato(annuncio, annuncioQty)}</>}
                  {annuncio.ebay && <> · eBay {annuncio.ebay.stato}{annuncio.ebay.daRiallineare ? " (da riallineare)" : ""}</>}
                </span>
                <Link href="/pubblicazione" className="font-semibold text-band underline">Vai a Pubblicazione</Link>
                {annuncio.ebay?.url && <a href={annuncio.ebay.url} target="_blank" rel="noreferrer" className="font-semibold text-band underline">Vedi su eBay</a>}
                {annuncio.ebay?.errore && <span className="basis-full font-semibold text-danger">{annuncio.ebay.errore}</span>}
              </div>
            </Panel>
          )}

          <Panel title="Controlli per la pubblicazione">
            <ul className="space-y-2 p-4">
              {checks.map((c) => (
                <li key={c.label} className="flex items-start gap-2.5 text-[15px]">
                  {c.ok ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden /> : <CircleX className={`mt-0.5 size-5 shrink-0 ${c.blocking ? "text-danger" : "text-ink-3"}`} aria-hidden />}
                  <span className={c.ok ? "" : c.blocking ? "font-semibold" : "text-ink-2"}>
                    {c.label}
                    {!c.ok && c.hint && <span className="block text-sm font-normal text-ink-3">{c.hint}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 border-t border-hair-soft p-4">
              {p.status === "bozza" && (
                <Button variant="secondary" onClick={() => { s.setPartStatus(p.id, "disponibile", "Scheda approvata dal responsabile"); flash("ok", "Scheda approvata: ora è disponibile"); }}>
                  <BadgeCheck className="size-5" aria-hidden />
                  Approva scheda
                </Button>
              )}
              {listing !== "pubblicato" ? (
                // La pubblicazione si fa dalla pagina Pubblicazione, con l'anteprima del testo
                <Button disabled={blocking.length > 0} onClick={() => router.push("/pubblicazione")}>
                  <Upload className="size-5" aria-hidden />
                  {blocking.length ? `Pubblica (${blocking.length} da sistemare)` : "Vai a Pubblicazione"}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (!p.annuncioId) return;
                    // Il ritiro vale per tutto l'annuncio: con altri pezzi dentro si chiede conferma
                    if (sharing > 1) {
                      const canali = [annuncio?.negozio && annuncio.negozio.stato !== "ritirato" && "negozio", annuncio?.ebay && annuncio.ebay.stato !== "ritirato" && "eBay"].filter(Boolean).join(" ed ");
                      if (!confirm(`Ritira l'annuncio ${p.annuncioId} con tutti e ${sharing} i pezzi${canali ? ` da ${canali}` : ""}?`)) return;
                    }
                    const r = s.withdrawAnnuncio(p.annuncioId, "tutti");
                    if (r.ok) flash("ok", `Annuncio ${p.annuncioId} ritirato`);
                    else flash("danger", r.error);
                  }}
                >
                  Ritira l&apos;annuncio
                </Button>
              )}
            </div>
          </Panel>

          <Panel title="Altre azioni">
            <div className="flex flex-wrap gap-2 p-4">
              {p.status !== "invendibile" && p.status !== "venduto" && p.status !== "scartato" && p.status !== "riservato" && (
                <Button variant="danger" size="sm" onClick={() => { const r = prompt("Motivo (es. danneggiato in magazzino):"); if (r) s.setPartStatus(p.id, "invendibile", r); }}>Segna invendibile</Button>
              )}
              {p.status === "invendibile" && (
                <Button variant="secondary" size="sm" onClick={() => s.setPartStatus(p.id, "bozza", "Rimesso in lavorazione per verifica")}>Rimetti in verifica</Button>
              )}
              {p.status !== "venduto" && p.status !== "scartato" && p.status !== "riservato" && !butta && (
                // Scarto: deteriorato o testato e non funzionante. Esce dal magazzino e dalle vendite, va nell'area rottami
                <Button variant="danger" size="sm" onClick={() => setButta(true)}>
                  Butta il pezzo
                </Button>
              )}
              {butta && p.status !== "scartato" && (
                <MotivoScarto
                  onAnnulla={() => setButta(false)}
                  onConferma={(motivo) => {
                    const res = s.scrapPart(p.id, motivo);
                    setButta(false);
                    if (!res.ok) return flash("danger", res.error);
                    setLoc(undefined);
                    flash("ok", `${p.id} buttato (${motivo}): non è più in magazzino né in vendita. Portalo nell'area rottami.`);
                  }}
                />
              )}
              <Button variant="quiet" size="sm" onClick={() => { s.printLabel(p.id); s.log({ entity: "ricambio", entityId: p.id, action: "Etichetta danneggiata segnalata", detail: "Sostituita con ristampa, stesso ID" }); flash("ok", "Ristampa registrata: l'ID non cambia"); window.open(`/etichetta/${p.id}`, "_blank"); }}>
                Etichetta danneggiata
              </Button>
            </div>
          </Panel>

          <Panel title="Storico del pezzo">
            <ol className="divide-y divide-hair-soft text-[15px]">
              {history.map((e) => (
                <li key={e.id} className="px-4 py-2.5">
                  <span className="font-semibold">{e.action}</span>
                  {e.detail && <span className="text-ink-2"> · {e.detail}</span>}
                  <span className="block text-sm text-ink-3">{dateIt(e.at, true)} · {e.user} · {e.device}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}

// Pezzo dal magazzino preesistente: pratica passata (vecchio archivio) o provenienza non documentata
function PastOrigin({ p }: { p: import("@/lib/types").Part }) {
  if (!p.pastDossier)
    return <p className="p-4 text-[15px] text-warn">Provenienza non documentata: pezzo trovato nel magazzino preesistente{p.legacyCode ? ` (vecchio codice ${p.legacyCode})` : ""}.</p>;
  const d = p.pastDossier;
  return (
    <dl className="grid grid-cols-[110px_1fr] gap-y-1.5 p-4 text-[15px]">
      <dt className="text-ink-3">Pratica</dt>
      <dd className="code font-semibold">{d.number} <span className="font-sans font-normal text-ink-3">· archivio precedente</span></dd>
      <dt className="text-ink-3">Targa</dt>
      <dd className="code">{d.plate || "—"}</dd>
      <dt className="text-ink-3">Telaio</dt>
      <dd className="code">{d.vin || "—"}</dd>
      <dt className="text-ink-3">Modello</dt>
      <dd>{d.model || "—"}</dd>
    </dl>
  );
}
