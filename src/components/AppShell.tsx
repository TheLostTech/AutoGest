"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Boxes, Briefcase, CarFront, ClipboardList, ExternalLink, LayoutGrid, Leaf, Lock, Menu, Package, ScanLine, Send, Settings, ShoppingCart, Trash2, Warehouse, Wrench, X, type LucideIcon } from "lucide-react";
import { attivo, moduloDi, tabsAttive } from "@/lib/moduli";
import { useModuli } from "@/lib/use-moduli";
import { ModuloBloccato } from "./ModuloBloccato";
import { useDeviceStorageFull, useStore } from "@/lib/store";
import { RUOLO_LABEL } from "@/lib/accesso/ruoli";
import { scritturaPersoneNegata } from "@/lib/accesso/persone-regole";
import { esci, esciDallAssistenza, useSessione } from "@/lib/accesso/client";
import type { Role } from "@/lib/types";
import { BRAND } from "@/lib/config";
import { Logo } from "@/components/Logo";
import { GlobalSearch } from "./GlobalSearch";
import { LostarCredit } from "./Lostar";
import { inAttesaDiPagamento, inviaInSospeso, useDaInviare, useSyncAvviso } from "@/lib/sync";
import { bloccato } from "@/lib/abbonamento";
import { useAbbonamento } from "@/lib/use-abbonamento";
import { useOra } from "@/lib/use-ora";
import { RiquadroPagamento } from "./RiquadroPagamento";
import { FasciaAbbonamento } from "./FasciaAbbonamento";
import { useEbaySync } from "@/lib/ebay-sync";

// Navigazione per aree di lavoro: poche voci, le sottosezioni compaiono solo dentro l'area aperta.
// Un'area senza sottosezioni visibili per il ruolo non compare; quelle di un modulo non attivo compaiono bloccate, in fondo.
const ALL_ROLES: Role[] = ["accettazione", "smontatore", "magazziniere", "responsabile", "vendite"];

interface Sub {
  href: string;
  label: string;
  roles: Role[];
  esterno?: boolean; // sito esterno: si apre in un'altra scheda (nell'app Android, nel browser)
}
interface Area {
  id: string;
  label: string;
  icon: LucideIcon;
  subs: Sub[];
}

const AREAS: Area[] = [
  { id: "oggi", label: "Oggi", icon: LayoutGrid, subs: [{ href: "/", label: "Da fare", roles: [...ALL_ROLES, "consulente"] }] },
  {
    id: "veicoli",
    label: "Veicoli",
    icon: CarFront,
    subs: [
      { href: "/veicoli", label: "Elenco veicoli", roles: ALL_ROLES },
      { href: "/veicoli/nuovo", label: "Nuovo ingresso", roles: ["accettazione", "responsabile"] },
      { href: "/veicoli/radiazioni", label: "Radiazioni", roles: ["accettazione", "responsabile"] },
      { href: "/campo", label: "Smontaggio", roles: ["smontatore", "responsabile"] },
    ],
  },
  {
    id: "ricambi",
    label: "Ricambi",
    icon: Boxes,
    subs: [
      { href: "/ricambi", label: "Magazzino", roles: ["smontatore", "magazziniere", "responsabile", "vendite"] },
      { href: "/magazzino", label: "Ubicazioni", roles: ["magazziniere", "responsabile", "vendite"] },
      { href: "/inventario", label: "Inventario", roles: ["magazziniere", "responsabile"] },
      { href: "/rottami", label: "Area rottami", roles: ["smontatore", "magazziniere", "responsabile"] },
      { href: "/pubblicazione", label: "Pubblicazione", roles: ["responsabile"] },
      { href: "/ordini", label: "Ordini online", roles: ["magazziniere", "responsabile", "vendite"] },
      { href: "/negozio", label: "Negozio online", roles: ["vendite", "responsabile"] },
      { href: "/regole", label: "Scorte minime", roles: ["responsabile"] },
    ],
  },
  {
    id: "vendite",
    label: "Vendite",
    icon: ShoppingCart,
    subs: [
      { href: "/vendite", label: "Banco e ordini", roles: ["vendite", "responsabile"] },
      { href: "/vendite/documenti", label: "Documenti", roles: ["vendite", "responsabile"] },
    ],
  },
  {
    id: "ambiente",
    label: "Ambiente",
    icon: Leaf,
    subs: [
      { href: "/ambiente/periodo", label: "Periodo RENTRI", roles: ["accettazione", "responsabile", "consulente"] },
      { href: "/ambiente", label: "Registro rifiuti", roles: ["accettazione", "responsabile", "consulente"] },
      { href: "/ambiente/formulari", label: "Formulari", roles: ["accettazione", "responsabile", "consulente"] },
      { href: "/ambiente/soggetti", label: "Soggetti", roles: ["accettazione", "responsabile", "consulente"] },
    ],
  },
  {
    id: "ufficio",
    label: "Ufficio",
    icon: Briefcase,
    subs: [
      { href: "/registro", label: "Registro attività", roles: ["accettazione", "magazziniere", "responsabile"] },
      { href: "/listini", label: "Listini", roles: ["responsabile"] },
    ],
  },
  {
    id: "impostazioni",
    label: "Impostazioni",
    icon: Settings,
    subs: [
      { href: "/impostazioni/collegamenti", label: "Collegamenti", roles: ["responsabile"] },
      { href: "/impostazioni/dispositivi", label: "Dispositivi", roles: ["responsabile"] },
      { href: "/impostazioni/persone", label: "Persone", roles: ["responsabile"] },
      { href: "/impostazioni/moduli", label: "Moduli", roles: ["responsabile"] },
      // Per tutti: chi sei ed «Elimina account» (richiesto da App Store e Google Play)
      { href: "/account", label: "Il mio account", roles: ["accettazione", "smontatore", "magazziniere", "responsabile", "vendite", "consulente"] },
      // Portale del Trasporto (Ministero): certificato di rottamazione, radiazioni e comunicazioni col PRA.
      // Attenzione: senza «il» (portaledeltrasporto.it) è un sito di pubblicità, non quello ufficiale.
      { href: "https://www.ilportaledeltrasporto.it/web/ptr/", label: "Portale del Trasporto", roles: ["responsabile"], esterno: true },
    ],
  },
];

// Barra inferiore del telefono: le cose che il ruolo usa davvero sul campo.
// Sempre 4 voci: Scansiona va in mezzo, due a sinistra e due a destra (vedi SCAN_CENTRALE).
// Tutte le aree stanno nel menu in alto a sinistra
type Tab = { label: string; icon: LucideIcon } & ({ area: string } | { href: string });
const MOBILE_TABS: Record<Role, Tab[]> = {
  accettazione: [
    { area: "oggi", label: "Oggi", icon: LayoutGrid },
    { area: "veicoli", label: "Veicoli", icon: CarFront },
    { area: "ambiente", label: "Ambiente", icon: Leaf },
    { area: "ufficio", label: "Ufficio", icon: Briefcase },
  ],
  smontatore: [
    { area: "oggi", label: "Oggi", icon: LayoutGrid },
    { href: "/campo", label: "Smontaggio", icon: Wrench },
    { area: "ricambi", label: "Ricambi", icon: Boxes },
    { href: "/rottami", label: "Rottami", icon: Trash2 },
  ],
  magazziniere: [
    { area: "oggi", label: "Oggi", icon: LayoutGrid },
    { href: "/inventario", label: "Inventario", icon: ClipboardList },
    { area: "ricambi", label: "Ricambi", icon: Boxes },
    { href: "/magazzino", label: "Ubicazioni", icon: Warehouse },
  ],
  responsabile: [
    { area: "oggi", label: "Oggi", icon: LayoutGrid },
    { area: "veicoli", label: "Veicoli", icon: CarFront },
    { area: "ricambi", label: "Ricambi", icon: Boxes },
    { area: "vendite", label: "Vendite", icon: ShoppingCart },
  ],
  vendite: [
    { area: "oggi", label: "Oggi", icon: LayoutGrid },
    { area: "vendite", label: "Vendite", icon: ShoppingCart },
    { area: "ricambi", label: "Ricambi", icon: Boxes },
    { href: "/ordini", label: "Ordini", icon: Package },
  ],
  consulente: [
    { area: "oggi", label: "Oggi", icon: LayoutGrid },
    { href: "/ambiente/periodo", label: "Periodo", icon: Send },
    { href: "/ambiente", label: "Registro", icon: Leaf },
    { href: "/ambiente/formulari", label: "Formulari", icon: ClipboardList },
  ],
};

// Le modifiche aspettano il pagamento (rifiuto 402 del server): lo dice la sincronizzazione, che non manda eventi.
// Si rilegge ogni 2 secondi.
function useAttesaPagamento(): boolean {
  const [attesa, setAttesa] = useState(false);
  useEffect(() => {
    const leggi = () => setAttesa(inAttesaDiPagamento());
    const t = setInterval(leggi, 2000);
    leggi();
    return () => clearInterval(t);
  }, []);
  return attesa;
}
// Chi tocca pezzi e scaffali ha Scansiona come tasto principale, al centro della barra inferiore.
// Il consulente ambientale non maneggia pezzi: per lui resta l'icona nella testata
const SCAN_CENTRALE: Record<Role, boolean> = {
  accettazione: true,
  smontatore: true,
  magazziniere: true,
  responsabile: true,
  vendite: true,
  consulente: false,
};
const GRID_COLS: Record<number, string> = { 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5", 6: "grid-cols-6" };

const matches = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

// Aziende registrate: al posto di "Moduli" (gli interruttori) c'è "Abbonamento" (i moduli si pagano con Stripe)
const ABBONAMENTO: Sub = { href: "/impostazioni/abbonamento", label: "Abbonamento", roles: ["responsabile"] };
const AREE_REGISTRATA: Area[] = AREAS.map((a) => ({ ...a, subs: a.subs.map((s) => (s.href === "/impostazioni/moduli" ? ABBONAMENTO : s)) }));
const aree = (registrata: boolean) => (registrata ? AREE_REGISTRATA : AREAS);

function visibleAreas(role: Role, registrata: boolean) {
  return aree(registrata).map((a) => ({ ...a, subs: a.subs.filter((s) => s.roles.includes(role)) })).filter((a) => a.subs.length > 0);
}

// La sottosezione più specifica che corrisponde al percorso (es. /veicoli/nuovo batte /veicoli)
function currentSub(path: string, areas: Area[], registrata: boolean) {
  let best: { area: Area; sub: Sub } | undefined;
  for (const area of aree(registrata)) {
    for (const sub of area.subs) {
      if (matches(path, sub.href) && (!best || sub.href.length > best.sub.href.length)) best = { area, sub };
    }
  }
  if (!best) return undefined;
  // Se il ruolo non vede quella sottosezione, resta comunque evidenziata l'area
  const visible = areas.find((a) => a.id === best!.area.id);
  return { areaId: best.area.id, subHref: best.sub.href, area: visible };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const role = useStore((s) => s.role);
  const setRole = useStore((s) => s.setRole);
  const ruoliPermessi = useStore((s) => s.ruoliPermessi);
  const operatore = useStore((s) => s.operatore);
  const { accesso } = useSessione();
  const avviso = useSyncAvviso();
  const daInviare = useDaInviare();
  const [uscendo, setUscendo] = useState(false);
  const storageFull = useDeviceStorageFull();
  useEbaySync();
  const moduli = useModuli();
  // Riquadro di pagamento, solo per le aziende registrate: finita la prova di 15 giorni (o a scadenza) finché non si paga.
  // L'ora è quella del browser, riletta una volta al minuto: il server decide comunque da sé (402).
  const { dati: abbonamento, ricarica: ricaricaAbbonamento } = useAbbonamento();
  const ora = useOra();
  // Un salvataggio normale dura meno di un secondo: si avvisa solo se qualcosa aspetta da più di 10 secondi
  const inRitardo = useInRitardo(daInviare?.da, 10_000);
  const attesaPagamento = useAttesaPagamento();
  // Il server ha rifiutato una scrittura con 402: lo stato in memoria è vecchio, si rilegge da Stripe
  // (al massimo una volta ogni 15 secondi per azienda) per il titolo e la scelta del riquadro
  useEffect(() => {
    if (attesaPagamento) void ricaricaAbbonamento(true);
  }, [attesaPagamento, ricaricaAbbonamento]);
  // «Il mio account» resta aperta anche ad abbonamento bloccato: eliminare l'account si deve poter sempre (App Store 5.1.1(v))
  const pagamento =
    path !== "/account" &&
    !!accesso?.azienda.registrata && !!abbonamento?.registrata && ((!!abbonamento.abbonamento && bloccato(abbonamento.abbonamento, ora)) || attesaPagamento);
  const registrata = !!accesso?.azienda.registrata;
  const titolare = !!accesso && (accesso.ruoli.includes("responsabile") || !!accesso.assistenza);
  const subAperta = (s: { href: string }) => attivo(moduli, moduloDi(s.href));
  // Aree con almeno una sottosezione aperta prima, poi quelle dei moduli non attivi
  const tutte = visibleAreas(role, registrata);
  const areaAperta = (a: Area) => a.subs.some(subAperta);
  const areas = [...tutte.filter(areaAperta), ...tutte.filter((a) => !areaAperta(a))];
  const cur = currentSub(path, areas, registrata);
  const tabAperta = (t: Tab) => ("href" in t ? subAperta(t) : areas.some((a) => a.id === t.area && areaAperta(a)));
  const tabs = tabsAttive<Tab>(
    MOBILE_TABS[role],
    areas.filter(areaAperta).map((a) => ({ area: a.id, label: a.label, icon: a.icon })),
    tabAperta,
  );
  const hasScanTab = SCAN_CENTRALE[role] && subAperta({ href: "/scansione" });
  const [more, setMore] = useState(false);
  const moreRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = moreRef.current;
    if (!d) return;
    if (more && !d.open) d.showModal();
    if (!more && d.open) d.close();
  }, [more]);
  const subTabs = cur?.area && cur.area.subs.length > 1 ? cur.area.subs : [];

  // Nella barra inferiore vince la voce più specifica: se una scheda punta proprio a questa pagina, l'area non si accende
  const hrefTabActive = tabs.some((t) => "href" in t && matches(path, t.href));
  const tabActive = (t: Tab) => ("href" in t ? matches(path, t.href) : !hrefTabActive && cur?.areaId === t.area);
  const tabHref = (t: Tab) => ("href" in t ? t.href : (areas.find((a) => a.id === t.area)?.subs[0].href ?? "/"));

  return (
    <div className={`min-h-dvh md:grid md:grid-cols-[232px_1fr] ${accesso?.assistenza ? "pt-11" : ""}`}>
      {accesso?.assistenza && (
        <div role="status" className="no-print fixed inset-x-0 top-0 z-50 flex h-11 items-center justify-center gap-3 bg-ink px-4 text-[14px] font-semibold text-white">
          <span className="truncate">Assistenza in corso · {accesso.azienda.nome}</span>
          <button
            onClick={async () => {
              // Prima le modifiche non ancora inviate, con l'assistenza ancora aperta; poi l'uscita
              setUscendo(true);
              await inviaInSospeso().catch(() => false);
              await esciDallAssistenza();
              window.location.assign("/piattaforma");
            }}
            disabled={uscendo}
            className="shrink-0 rounded border border-white/60 px-3 py-1 hover:bg-white/15"
          >
            Esci
          </button>
        </div>
      )}
      {pagamento && abbonamento && (
        <RiquadroPagamento
          abbonamento={abbonamento.abbonamento}
          modalita={abbonamento.modalita}
          titolare={titolare}
          negata={accesso ? scritturaPersoneNegata(accesso.tipo) : null}
          assistenza={!!accesso?.assistenza}
        />
      )}
      {/* Fascia blu: come la stampa sulla scatola */}
      <aside inert={pagamento} className="no-print hidden bg-band text-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col">
        <div className="px-5 pb-4 pt-6">
          <Logo className="text-[32px]" />
          <div className="mt-1 text-[13px] font-medium text-white/75">Gestionale autodemolizione</div>
        </div>
        <div className="space-y-2 px-3 pb-4">
          <GlobalSearch variant="sidebar" />
          <Link
            href="/scansione"
            className={`flex min-h-11 items-center justify-center gap-2 rounded-md text-[15px] font-semibold transition-colors ${matches(path, "/scansione") ? "bg-white text-band" : "bg-band-deep text-white hover:bg-white hover:text-band"}`}
          >
            <ScanLine className="size-[18px]" aria-hidden />
            Scansiona etichetta
          </Link>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2" aria-label="Aree">
          {areas.map((a) => {
            const open = cur?.areaId === a.id;
            const chiusa = !areaAperta(a);
            return (
              <div key={a.id}>
                <Link
                  href={(a.subs.find(subAperta) ?? a.subs[0]).href}
                  className={`flex min-h-11 items-center gap-3 rounded px-3 text-[15px] font-semibold transition-colors ${
                    open ? (a.subs.length > 1 ? "text-white" : "bg-white text-band") : chiusa ? "text-white/50 hover:bg-white/12" : "text-white/85 hover:bg-white/12"
                  }`}
                  aria-current={open && a.subs.length === 1 ? "page" : undefined}
                >
                  <a.icon className="size-[18px]" strokeWidth={2} aria-hidden />
                  {a.label}
                  {chiusa && <Lock className="ml-auto size-4" aria-label="modulo non attivo" />}
                </Link>
                {open && a.subs.length > 1 && (
                  <ul className="mb-2 ml-[22px] space-y-0.5 border-l border-white/25 pl-2">
                    {a.subs.map((s) => {
                      const on = cur?.subHref === s.href;
                      return (
                        <li key={s.href}>
                          {s.esterno ? (
                            <a href={s.href} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-2 rounded px-3 text-[15px] text-white/85 transition-colors hover:bg-white/12">
                              {s.label}
                              <ExternalLink className="ml-auto size-3.5" aria-label="si apre in un'altra scheda" />
                            </a>
                          ) : (
                            <Link
                              href={s.href}
                              className={`flex min-h-10 items-center gap-2 rounded px-3 text-[15px] transition-colors ${on ? "bg-white font-semibold text-band" : subAperta(s) ? "text-white/85 hover:bg-white/12" : "text-white/50 hover:bg-white/12"}`}
                              aria-current={on ? "page" : undefined}
                            >
                              {s.label}
                              {!subAperta(s) && <Lock className="ml-auto size-3.5" aria-label="modulo non attivo" />}
                            </Link>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>
        <RoleSwitch role={role} setRole={setRole} ruoli={ruoliPermessi} />
        {operatore && (
          <div className="border-t border-white/20 px-4 py-3 text-[13px] text-white/80">
            <p className="font-semibold text-white">{operatore.nome}{operatore.assistenza ? " (assistenza)" : ""}</p>
            <p>{operatore.dispositivo}</p>
            <button onClick={() => { setUscendo(true); void esci(); }} disabled={uscendo} className="mt-1 font-semibold underline hover:text-white">
              Esci
            </button>
          </div>
        )}
        <div className="border-t border-white/20 px-4 py-3">
          <LostarCredit className="text-white/75 hover:text-white" />
          <p className="mt-1 flex gap-3 text-[13px] text-white/75">
            <Link href="/privacy" target="_blank" className="inline-flex min-h-8 items-center py-1 hover:text-white hover:underline">
              Privacy
            </Link>
            <Link href="/condizioni" target="_blank" className="inline-flex min-h-8 items-center py-1 hover:text-white hover:underline">
              Condizioni
            </Link>
          </p>
        </div>
      </aside>

      <div inert={pagamento} className="flex min-h-dvh min-w-0 flex-col">
        {/* Testata mobile */}
        <header className="no-print sticky top-0 z-30 bg-band text-white md:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            {/* Menu con tutte le aree, prima del marchio: la barra in basso resta per le 4 voci e Scansiona */}
            <button onClick={() => setMore(true)} className="-ml-1.5 grid size-10 shrink-0 place-items-center rounded" aria-label="Menu" aria-haspopup="dialog">
              <Menu className="size-6" aria-hidden />
            </button>
            <Link href="/" className="mr-auto shrink-0" aria-label={`${BRAND.azienda}, pagina iniziale`}>
              <Logo className="text-[27px]" />
            </Link>
            <div className="flex shrink-0 items-center gap-2">
              <GlobalSearch variant="icon" />
              {!hasScanTab && (
                <Link href="/scansione" className="grid size-10 place-items-center rounded border border-white/40" aria-label="Scansiona etichetta">
                  <ScanLine className="size-5" aria-hidden />
                </Link>
              )}
              <button onClick={() => { setUscendo(true); void esci(); }} disabled={uscendo} className="grid h-10 place-items-center rounded border border-white/40 px-2.5 text-[14px] font-semibold md:hidden">
                Esci
              </button>
            </div>
          </div>
          {/* Il ruolo su una riga sua: accanto al nome la tendina prende la larghezza della voce più lunga e lo copriva */}
          {ruoliPermessi.length > 1 && (
            <label className="flex items-center gap-2 px-4 pb-2.5">
              <span className="shrink-0 text-[14px] text-white/80">Stai usando come</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="h-9 min-w-0 flex-1 truncate rounded border border-white/40 bg-band-deep px-2 text-[15px] font-semibold text-white"
              >
                {ruoliPermessi.map((r) => (
                  <option key={r} value={r}>
                    {RUOLO_LABEL[r]}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* Sottosezioni dell'area aperta */}
          {subTabs.length > 0 && (
            <nav className="flex gap-1 overflow-x-auto px-3 pb-2" aria-label={`Sezioni di ${cur?.area?.label}`}>
              {subTabs.map((s) => {
                const on = cur?.subHref === s.href;
                if (s.esterno)
                  return (
                    <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold text-white/85 hover:bg-white/12">
                      {s.label}
                      <ExternalLink className="size-3.5" aria-label="si apre in un'altra scheda" />
                    </a>
                  );
                return (
                  <Link
                    key={s.href}
                    href={s.href}
                    className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold ${on ? "bg-white text-band" : subAperta(s) ? "text-white/85 hover:bg-white/12" : "text-white/50 hover:bg-white/12"}`}
                    aria-current={on ? "page" : undefined}
                  >
                    {s.label}
                    {!subAperta(s) && <Lock className="size-3.5" aria-label="modulo non attivo" />}
                  </Link>
                );
              })}
            </nav>
          )}
        </header>
        <div className="no-print border-b border-hair bg-carton px-4 py-1.5 text-center text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-3 code md:text-right">
          {accesso?.azienda.nome}
          {operatore ? ` · ${operatore.nome}${operatore.assistenza ? " (assistenza)" : ""} · ${operatore.dispositivo}` : ""}
        </div>
        {/* Pagamento non riuscito o disdetta agli ultimi giorni: solo per il titolare */}
        {registrata && titolare && !pagamento && abbonamento?.abbonamento && (
          <FasciaAbbonamento abbonamento={abbonamento.abbonamento} qui={matches(path, ABBONAMENTO.href)} />
        )}
        {avviso && (
          <p role="alert" className="no-print border-b border-warn/40 bg-warn-bg px-4 py-2 text-center text-[14px] text-ink">
            <b>{avviso.titolo}</b> {avviso.testo}
            {avviso.ricarica && (
              <button onClick={() => window.location.reload()} className="ml-2 rounded border border-ink/40 px-2 py-0.5 font-semibold hover:bg-white/60">
                Ricarica
              </button>
            )}
          </p>
        )}
        {daInviare && (inRitardo || daInviare.aRischio) && !pagamento && (
          <p role="status" className="no-print border-b border-warn/40 bg-warn-bg px-4 py-2 text-center text-[14px] text-ink">
            <b>{daInviare.quante === 1 ? "1 modifica da inviare." : `${daInviare.quante} modifiche da inviare.`}</b>{" "}
            {daInviare.aRischio
              ? "La memoria del telefono è piena: non chiudere questa pagina finché non torna la rete."
              : "Sono al sicuro su questo dispositivo e partono da sole appena torna la rete. Gli altri dispositivi non le vedono ancora."}
          </p>
        )}
        {storageFull && !daInviare && (
          <p role="status" className="no-print border-b border-warn/40 bg-warn-bg px-4 py-2 text-center text-[14px] text-ink">
            <b>Memoria di questo dispositivo piena.</b> Il lavoro si salva sul server dell&apos;azienda: tieni il telefono collegato alla rete.
          </p>
        )}
        {/* Pagina di un modulo non attivo, anche aperta a mano dall'indirizzo: si vede cosa fa, non il contenuto */}
        <main className="flex-1 px-4 pb-6 pt-5 md:px-8 md:pb-12 md:pt-7">{attivo(moduli, moduloDi(path)) ? children : <ModuloBloccato modulo={moduloDi(path)} />}</main>
        <footer className="no-print flex flex-col items-center gap-1 px-4 pb-28 md:hidden">
          <LostarCredit className="text-ink-3" />
          <p className="flex gap-4 text-[13px] text-ink-3">
            <Link href="/privacy" target="_blank" className="inline-flex min-h-11 items-center underline">
              Privacy
            </Link>
            <Link href="/condizioni" target="_blank" className="inline-flex min-h-11 items-center underline">
              Condizioni
            </Link>
          </p>
        </footer>

        {/* Barra inferiore mobile: bersagli grandi, usabili coi guanti */}
        <nav className={`no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-hair bg-label pb-[env(safe-area-inset-bottom)] md:hidden ${GRID_COLS[tabs.length + (hasScanTab ? 1 : 0)] ?? "grid-cols-5"}`} aria-label="Aree">
          {tabs.flatMap((t, i) => {
            const on = tabActive(t);
            // Scansiona al centro: dopo la metà delle voci
            const centro = i === Math.floor(tabs.length / 2);
            const scan =
              hasScanTab && centro ? (
                <Link
                  key="scansiona"
                  href="/scansione"
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[12px] font-semibold ${matches(path, "/scansione") ? "text-band" : "text-ink-2"}`}
                  aria-current={matches(path, "/scansione") ? "page" : undefined}
                >
                  {/* Stesso ingombro delle altre icone, così la scritta resta in riga; il cerchio sporge sopra la barra */}
                  <span className="relative h-8 w-14">
                    <span className={`absolute bottom-0 left-0 grid size-14 place-items-center rounded-full text-white shadow-md ring-4 ring-label ${matches(path, "/scansione") ? "bg-band-deep" : "bg-band"}`}>
                      <ScanLine className="size-7" strokeWidth={2.25} aria-hidden />
                    </span>
                  </span>
                  Scansiona
                </Link>
              ) : null;
            return [scan, (
              <Link
                key={t.label}
                href={tabHref(t)}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[12px] font-semibold ${on ? "text-band" : "text-ink-2"}`}
                aria-current={on ? "page" : undefined}
              >
                <span className={`grid h-8 w-14 place-items-center rounded-full ${on ? "bg-band-tint" : ""}`}>
                  <t.icon className="size-[22px]" strokeWidth={2} aria-hidden />
                </span>
                {t.label}
              </Link>
            )];
          })}
        </nav>

        {/* Menu: tutte le aree, si apre dal pulsante in alto a sinistra */}
        <dialog
          ref={moreRef}
          onClose={() => setMore(false)}
          onClick={(e) => e.target === e.currentTarget && setMore(false)}
          aria-label="Menu"
          className="sheet m-0 mt-auto w-full max-w-full rounded-t-xl bg-label p-0 text-ink backdrop:bg-ink/50 md:hidden"
        >
          <div className="flex items-center justify-between border-b border-hair-soft px-4 py-3">
            <span className="code text-[15px] font-bold uppercase tracking-wide text-ink-2">Menu</span>
            <button onClick={() => setMore(false)} className="grid size-10 place-items-center text-ink-3" aria-label="Chiudi">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <ul className="px-2 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
            {areas.map((a) => (
              <li key={a.id} className="mb-2">
                <p className={`flex items-center gap-2 px-2 py-1 font-semibold ${areaAperta(a) ? "" : "text-ink-3"}`}>
                  <a.icon className="size-5 text-ink-3" aria-hidden /> {a.label}
                  {!areaAperta(a) && <Lock className="size-4" aria-label="modulo non attivo" />}
                </p>
                <ul className="grid grid-cols-2 gap-1.5 px-2">
                  {a.subs.map((sub) => (
                    <li key={sub.href}>
                      {sub.esterno ? (
                        <a
                          href={sub.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setMore(false)}
                          className="flex min-h-12 items-center gap-2 rounded-md border border-hair px-3 text-[15px] font-semibold text-ink"
                        >
                          {sub.label}
                          <ExternalLink className="ml-auto size-4 shrink-0" aria-label="si apre in un'altra scheda" />
                        </a>
                      ) : (
                        <Link
                          href={sub.href}
                          onClick={() => setMore(false)}
                          className={`flex min-h-12 items-center gap-2 rounded-md border px-3 text-[15px] font-semibold ${cur?.subHref === sub.href ? "border-band bg-band-tint text-band" : subAperta(sub) ? "border-hair text-ink" : "border-hair text-ink-3"}`}
                        >
                          {sub.label}
                          {!subAperta(sub) && <Lock className="ml-auto size-4 shrink-0" aria-label="modulo non attivo" />}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </dialog>
      </div>
    </div>
  );
}

/** Vero quando `da` è passato da più di `ms`. */
function useInRitardo(da: number | undefined, ms: number): boolean {
  const [scaduto, setScaduto] = useState<number | undefined>();
  useEffect(() => {
    if (da === undefined) return;
    const t = setTimeout(() => setScaduto(da), Math.max(0, da + ms - Date.now()));
    return () => clearTimeout(t);
  }, [da, ms]);
  return da !== undefined && scaduto === da;
}

function RoleSwitch({ role, setRole, ruoli }: { role: Role; setRole: (r: Role) => void; ruoli: Role[] }) {
  if (ruoli.length <= 1) return null;
  return (
    <div className="border-t border-white/20 p-4">
      <label className="block">
          <span className="code mb-1 block text-[12px] font-semibold uppercase tracking-[0.14em] text-white/70">Stai usando come</span>
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="h-10 w-full rounded border border-white/40 bg-band-deep px-2 text-[15px] font-semibold text-white">
            {ruoli.map((r) => (
              <option key={r} value={r}>
                {RUOLO_LABEL[r]}
              </option>
            ))}
          </select>
      </label>
    </div>
  );
}
