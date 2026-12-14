"use client";

import { useParams } from "next/navigation";
import { Download, Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { BRAND } from "@/lib/config";
import { dateIt } from "@/lib/logic";
import { moduloDi } from "@/lib/moduli";
import { useModuli } from "@/lib/use-moduli";
import { useSessione } from "@/lib/accesso/client";
import { costiCumulativa, elencoCsv, richieste, scadenzaRadiazione } from "@/lib/radiazioni";
import { scaricaTesto } from "@/lib/scarica";
import { ModuloBloccato } from "@/components/ModuloBloccato";
import { TornaIndietro } from "@/components/TornaIndietro";

const eur = (n: number) => n.toLocaleString("it-IT", { style: "currency", currency: "EUR" });

// Elenco della richiesta di radiazione cumulativa: si stampa o si scarica per presentarla sul portale del RVFU
// (o per portarla all'agenzia). Dopo la registrazione mostra anche gli estremi della ricevuta del PRA.
export default function ElencoRadiazione() {
  const { id } = useParams<{ id: string }>();
  const vehicles = useStore((s) => s.vehicles);
  const moduli = useModuli();
  const { accesso } = useSessione();
  // Pagina di stampa fuori dall'area dell'app: il controllo del modulo va fatto qui
  if (!moduli.has(moduloDi(`/radiazione/${id}`)))
    return (
      <div className="min-h-dvh bg-ground p-4 sm:p-8">
        <ModuloBloccato modulo={moduloDi(`/radiazione/${id}`)} />
      </div>
    );
  const r = richieste(vehicles).find((x) => x.id === id);
  if (!r) return <p className="p-8">Richiesta {id} non trovata.</p>;
  // Finché non è registrata conta chi è ancora nella richiesta; dopo, chi è stato radiato con questa ricevuta
  const veicoli = r.veicoli.filter((v) => v.radiazione?.stato === (r.stato === "registrata" ? "completata" : "richiesta"));
  const costi = costiCumulativa(veicoli.length);

  return (
    <div className="min-h-dvh bg-ground p-4 print:bg-white print:p-0 sm:p-8">
      <style>{`@page { size: A4; margin: 12mm; }`}</style>
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3">
        <TornaIndietro dove="/veicoli/radiazioni" etichetta="Radiazioni" />
        <p className="order-last w-full text-sm text-ink-2 sm:order-none sm:w-auto">Elenco per la richiesta sul portale: non sostituisce la ricevuta del PRA.</p>
        <span className="flex gap-2">
          <button
            onClick={() => scaricaTesto(`radiazione-cumulativa-${r.id}.csv`, elencoCsv(veicoli))}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hair bg-label px-4 font-semibold text-ink"
          >
            <Download className="size-5" aria-hidden /> File Excel
          </button>
          <button onClick={() => window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-band px-4 font-semibold text-white">
            <Printer className="size-5" aria-hidden /> Stampa
          </button>
        </span>
      </div>

      <article className="mx-auto max-w-[210mm] rounded-md border border-hair bg-white p-4 text-[14px] text-ink sm:p-8 print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-6 border-b-4 border-band pb-4">
          <div>
            <p className="code text-[22px] font-bold uppercase leading-none tracking-wide">{accesso?.azienda.nome ?? BRAND.azienda}</p>
            <p className="mt-1 text-sm text-ink-2">Centro di raccolta veicoli fuori uso</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-ink-3">Richiesta cumulativa</p>
            <p className="code text-[24px] font-bold leading-none">{r.id}</p>
          </div>
        </header>

        <h1 className="mt-6 text-[24px] font-bold">Radiazione per demolizione · richiesta cumulativa</h1>
        <p className="text-ink-2">
          Preparata il {dateIt(r.at)} · {veicoli.length} {veicoli.length === 1 ? "veicolo" : "veicoli"} · codice pratica C05332
          {r.stato === "registrata" && r.completataAt && (
            <>
              {" "}
              · radiati il {dateIt(r.completataAt)}, ricevuta del PRA n. <b className="code text-ink">{r.estremi}</b>
            </>
          )}
        </p>

        {/* Sul telefono l'elenco scorre di lato; in stampa sta su A4 */}
        <div className="-mx-2 mt-5 overflow-x-auto px-2 print:mx-0 print:overflow-visible print:px-0">
        <table className="w-full min-w-[640px] border-collapse text-left print:min-w-0">
          <thead>
            <tr className="code border-b-2 border-ink text-[11px] uppercase tracking-wide text-ink-2">
              <th className="py-1.5 pr-2 font-bold">N.</th>
              <th className="py-1.5 pr-2 font-bold">Targa</th>
              <th className="py-1.5 pr-2 font-bold">Telaio</th>
              <th className="py-1.5 pr-2 font-bold">Veicolo</th>
              <th className="py-1.5 pr-2 font-bold">Certificato di rottamazione</th>
              <th className="py-1.5 pr-2 font-bold">Presa in carico</th>
              <th className="py-1.5 font-bold">Entro il</th>
            </tr>
          </thead>
          <tbody>
            {veicoli.map((v, i) => (
              <tr key={v.id} className="border-b border-hair-soft align-top [break-inside:avoid]">
                <td className="code py-1.5 pr-2 text-ink-3">{i + 1}</td>
                <td className="code py-1.5 pr-2 font-bold">{v.plate}</td>
                <td className="code py-1.5 pr-2 text-[12px]">{v.vin}</td>
                <td className="py-1.5 pr-2">
                  {v.make} {v.model}
                </td>
                <td className="code py-1.5 pr-2">{v.dossier.number}</td>
                <td className="py-1.5 pr-2">{v.presaInCarico ? dateIt(v.presaInCarico.at) : "—"}</td>
                <td className="py-1.5">{scadenzaRadiazione(v) ? dateIt(scadenzaRadiazione(v)!) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>

        <dl className="ml-auto mt-6 grid max-w-[320px] grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-0.5">
          <dt className="text-ink-2">Imposta di bollo (una per la richiesta)</dt>
          <dd className="code text-right">{eur(costi.bollo)}</dd>
          <dt className="text-ink-2">Emolumenti ACI ({veicoli.length} × {eur(costi.emolumenti / Math.max(1, veicoli.length))})</dt>
          <dd className="code text-right">{eur(costi.emolumenti)}</dd>
          <dt className="font-semibold">Totale stimato</dt>
          <dd className="code text-right font-bold">{eur(costi.cumulativa)}</dd>
        </dl>

        <p className="mt-10 border-t border-hair-soft pt-3 text-[12px] text-ink-3">
          Generato da Piazzale. Gli importi sono quelli indicati da ACI e dalla circolare RVFU: verificali sul portale prima di pagare.
        </p>
      </article>
    </div>
  );
}
