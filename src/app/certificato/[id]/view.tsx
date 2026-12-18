"use client";

import { useParams } from "next/navigation";
import { FileText, Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { BRAND } from "@/lib/config";
import { CONFERENTI, docsFor } from "@/lib/pratica";
import { fmtKg } from "@/lib/ambiente";
import { moduloDi } from "@/lib/moduli";
import { useModuli } from "@/lib/use-moduli";
import { ModuloBloccato } from "@/components/ModuloBloccato";
import { TornaIndietro } from "@/components/TornaIndietro";
import { useSessione } from "@/lib/accesso/client";
import { allegatoValido } from "@/lib/acquisizione";

// Riepilogo della presa in carico per chi consegna il veicolo. Il certificato valido è il CRD che emette il portale
// del RVFU (DPR 177/2022, art. 2): se il PDF è allegato alla pratica, qui c'è il pulsante per stamparlo.
// I dati sono quelli dell'Allegato IV del D.Lgs. 209/2003 (certificato di rottamazione).
export default function Certificato() {
  const { id } = useParams<{ id: string }>();
  const v = useStore((s) => s.vehicles.find((x) => x.id === id));
  const impianto = useStore((s) => s.soggetti.find((x) => x.ruolo === "impianto"));
  const moduli = useModuli();
  const { accesso } = useSessione();
  // Pagina di stampa fuori dall'area dell'app: il controllo del modulo va fatto qui
  if (!moduli.has(moduloDi(`/certificato/${id}`)))
    return (
      <div className="min-h-dvh bg-ground p-4 sm:p-8">
        <ModuloBloccato modulo={moduloDi(`/certificato/${id}`)} />
      </div>
    );
  if (!v) return <p className="p-8">Veicolo {id} non trovato.</p>;
  if (!v.presaInCarico) return <p className="p-8">Il veicolo {id} non è ancora stato preso in carico: il certificato non è disponibile.</p>;

  const row = (k: string, val: React.ReactNode) => (
    <>
      <dt className="text-ink-3">{k}</dt>
      <dd className="font-semibold">{val}</dd>
    </>
  );

  return (
    <div className="min-h-dvh bg-ground p-4 print:bg-white print:p-0 sm:p-8">
      <style>{`@page { size: A4; margin: 16mm; }`}</style>
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3">
        <TornaIndietro dove={`/veicoli/${v.id}#pratica`} etichetta="Torna alla pratica" />
        <p className="max-w-[60ch] text-sm text-ink-2">
          Il certificato valido è il CRD stampato dal portale del RVFU, in due copie: una al cliente, l&apos;altra firmata resta a te. Questo è il riepilogo dei dati della pratica.
        </p>
        <span className="flex flex-wrap gap-2">
          {allegatoValido(v.presaInCarico.crd) && (
            <a href={v.presaInCarico.crd} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-band px-4 font-semibold text-white">
              <FileText className="size-5" aria-hidden /> Apri il CRD del portale
            </a>
          )}
          <button
            onClick={() => window.print()}
            className={`inline-flex min-h-11 items-center gap-2 rounded-md px-4 font-semibold ${v.presaInCarico.crd ? "border border-hair bg-label text-ink" : "bg-band text-white"}`}
          >
            <Printer className="size-5" aria-hidden /> Stampa il riepilogo
          </button>
        </span>
      </div>

      <article className="mx-auto max-w-[210mm] rounded-md border border-hair bg-white p-8 text-[15px] text-ink print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-6 border-b-4 border-band pb-4">
          <div>
            <p className="code text-[22px] font-bold uppercase leading-none tracking-wide">{accesso?.azienda.nome ?? BRAND.azienda}</p>
            <p className="mt-1 text-sm text-ink-2">{impianto?.sede ? `${impianto.sede} · ` : ""}Centro di raccolta veicoli fuori uso</p>
            <p className="text-sm text-ink-2">{impianto?.autorizzazione ?? "Autorizzazione: scrivila in Ambiente → Soggetti"}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-ink-3">Numero del CRD (RVFU)</p>
            <p className="code text-[24px] font-bold leading-none">{v.dossier.number}</p>
          </div>
        </header>

        <h1 className="mt-6 text-[26px] font-bold">Presa in carico per la demolizione</h1>
        <p className="text-ink-2">Riepilogo per chi consegna il veicolo · il certificato valido è il CRD del portale</p>
        <p className="mt-1 text-ink-2">
          Consegna e presa in carico del {new Date(v.presaInCarico.at).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })} · ID interno {v.id}
        </p>

        <section className="mt-6">
          <h2 className="code mb-2 text-[13px] font-bold uppercase tracking-[0.14em] text-ink-2">Veicolo</h2>
          <dl className="grid grid-cols-[160px_1fr] gap-x-6 gap-y-1.5">
            {row("Targa", <span className="code text-[18px]">{v.plate}</span>)}
            {row("Telaio (VIN)", <span className="code text-[18px]">{v.vin || "non acquisito"}</span>)}
            {row("Marca e modello", `${v.make} ${v.model} ${v.version}`)}
            {row("Anno · alimentazione", `${v.year || "—"} · ${v.fuel}`)}
            {row("Peso in ingresso", v.weightKg ? fmtKg(v.weightKg) : "—")}
          </dl>
        </section>

        <section className="mt-6">
          <h2 className="code mb-2 text-[13px] font-bold uppercase tracking-[0.14em] text-ink-2">Chi conferisce</h2>
          <dl className="grid grid-cols-[160px_1fr] gap-x-6 gap-y-1.5">
            {row("Tipo", CONFERENTI.find((c) => c.value === v.conferente?.tipo)?.label ?? "—")}
            {row("Nome", v.conferente?.nome ?? "—")}
            {row("Codice fiscale / P. IVA", <span className="code">{v.conferente?.cf ?? "—"}</span>)}
            {row("Documento d'identità", v.conferente?.documento ?? "—")}
            {row("Intestatario da visura", v.visura?.intestatario || "—")}
            {row("Fermo amministrativo", v.visura ? (v.visura.fermo ? `presente${v.documenti?.includes("inutilizzabilita") ? " · attestazione di inutilizzabilità acquisita" : ""}` : "assente") : "—")}
          </dl>
        </section>

        <section className="mt-6">
          <h2 className="code mb-2 text-[13px] font-bold uppercase tracking-[0.14em] text-ink-2">Documenti e targhe ritirati</h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1">
            {docsFor(v).map((d) => (
              <li key={d.key} className="flex items-center gap-2">
                <span className="code w-5 font-bold">{v.documenti?.includes(d.key) ? "✓" : "—"}</span>
                {d.label}
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-8 max-w-[70ch] text-ink-2">
          Il centro di raccolta dichiara di aver preso in carico il veicolo sopra descritto per la demolizione e si impegna a chiederne la cancellazione dal Pubblico Registro Automobilistico entro 30 giorni dalla consegna e dall&apos;emissione del certificato di rottamazione (art. 5, comma 8, D.Lgs. 209/2003). Con il rilascio del certificato il detentore è sollevato da ogni responsabilità penale, civile e amministrativa connessa alla proprietà del veicolo (art. 5, comma 12, D.Lgs. 209/2003).
        </p>

        <div className="mt-14 grid grid-cols-2 gap-10">
          <div className="border-t border-ink pt-2 text-sm text-ink-2">Firma di chi conferisce</div>
          <div className="border-t border-ink pt-2 text-sm text-ink-2">Timbro e firma del centro di raccolta</div>
        </div>

        <p className="mt-10 border-t border-hair-soft pt-3 text-[12px] text-ink-3">Riepilogo generato da Piazzale con i dati della pratica. Non sostituisce il Certificato di Rottamazione Digitale emesso dal RVFU.</p>
      </article>
    </div>
  );
}
