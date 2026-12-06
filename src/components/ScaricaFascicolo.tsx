"use client";

// Passo 4: il fascicolo della radiazione in un PDF unico, fatto con gli allegati della pratica, da caricare sul portale.
// Sul telefono il PDF si salva dal menu Condividi (lib/salva-file.ts), che si apre solo subito dopo un tocco: prima si
// prepara il PDF, poi un secondo tocco lo salva. Sul computer si scarica appena pronto.
import { useState } from "react";
import { FileDown, Loader2, Share } from "lucide-react";
import { pagineFascicolo } from "@/lib/acquisizione";
import { puoCondividere, salvaFile } from "@/lib/salva-file";
import type { Vehicle } from "@/lib/types";

export function ScaricaFascicolo({ v }: { v: Vehicle }) {
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState("");
  const [pronto, setPronto] = useState<Blob | null>(null);
  const pagine = pagineFascicolo(v);
  if (!pagine.length) return null;
  const voci = [...new Set(pagine.map((p) => p.titolo))];
  const nome = `fascicolo-${v.plate || v.id}.pdf`;

  const salva = (pdf: Blob) => {
    setErrore("");
    salvaFile(pdf, nome).catch((e: Error) => setErrore(e.message));
  };

  const prepara = async () => {
    setErrore("");
    setBusy(true);
    try {
      const { creaFascicoloPdf } = await import("@/lib/fascicolo-pdf");
      const pdf = await creaFascicoloPdf(pagine, `Fascicolo ${v.plate} · ${v.dossier.number || v.id}`);
      if (puoCondividere(pdf, nome)) setPronto(pdf);
      else await salvaFile(pdf, nome);
    } catch (e) {
      setErrore((e as Error).message || "Il PDF non si è potuto fare");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1">
      {pronto ? (
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-band px-4 text-[15px] font-semibold text-white" onClick={() => salva(pronto)}>
          <Share className="size-4" aria-hidden />
          Salva o condividi il fascicolo
        </button>
      ) : (
        <button type="button" className="inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-band disabled:opacity-60" disabled={busy} onClick={() => void prepara()}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileDown className="size-4" aria-hidden />}
          {busy ? "Preparo il PDF…" : "Scarica il fascicolo in un PDF unico"}
        </button>
      )}
      <p className="text-[13px] text-ink-3">
        {pronto ? "Il PDF è pronto: tocca per salvarlo in «File» o mandarlo. " : ""}
        Dentro: {voci.join(", ")}. L&apos;istanza unificata si compila sul portale.
      </p>
      {errore && <p className="text-sm text-danger">{errore}</p>}
    </div>
  );
}
