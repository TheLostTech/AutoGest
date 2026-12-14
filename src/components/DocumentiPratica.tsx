"use client";

// Documenti della pratica: tutte le foto dei documenti ricevuti e i PDF (CRD, ricevuta del PRA) in un posto solo,
// da guardare a schermo intero. Le foto sono documenti d'identità: le vede solo l'ufficio (come sul server).
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, FileText, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { allegatoValido, fotoInfo, fotoValida, SEZIONI } from "@/lib/acquisizione";
import { dateIt } from "@/lib/logic";
import type { Vehicle } from "@/lib/types";
import { Panel } from "./ui";
import { ScaricaFascicolo } from "./ScaricaFascicolo";

interface Foto {
  url: string;
  titolo: string;
  at: string;
}

export function DocumentiPratica({ v }: { v: Vehicle & { crdAllegato?: string } }) {
  const role = useStore((s) => s.role);
  const [aperta, setAperta] = useState<number | null>(null);
  const ufficio = role === "accettazione" || role === "responsabile";

  const foto: (Foto & { sezione: string })[] = SEZIONI.flatMap((s) =>
    (v.fotoDocumenti ?? [])
      .filter((f) => fotoValida(f.url) && fotoInfo(f.cosa)?.sezione === s.key)
      .map((f) => ({ url: f.url, titolo: fotoInfo(f.cosa).label, at: f.at, sezione: s.label })),
  );
  const pdf = [
    { titolo: "Certificato di rottamazione (CRD)", url: [v.presaInCarico?.crd, v.crdAllegato].find(allegatoValido) },
    { titolo: "Ricevuta di avvenuta radiazione", url: allegatoValido(v.radiazione?.ricevuta) ? v.radiazione!.ricevuta : undefined },
    { titolo: "Ricevuta del pagamento pagoPA", url: allegatoValido(v.radiazione?.pagamento) ? v.radiazione!.pagamento : undefined },
  ].filter((p): p is { titolo: string; url: string } => !!p.url);

  const chiudi = useCallback(() => setAperta(null), []);
  const sposta = useCallback((d: number) => setAperta((i) => (i === null ? i : (i + d + foto.length) % foto.length)), [foto.length]);
  useEffect(() => {
    if (aperta === null) return;
    const tasti = (e: KeyboardEvent) => {
      if (e.key === "Escape") chiudi();
      if (e.key === "ArrowRight") sposta(1);
      if (e.key === "ArrowLeft") sposta(-1);
    };
    window.addEventListener("keydown", tasti);
    return () => window.removeEventListener("keydown", tasti);
  }, [aperta, chiudi, sposta]);

  if (!ufficio) return null;
  const sezioni = [...new Set(foto.map((f) => f.sezione))];
  const corrente = aperta === null ? undefined : foto[aperta];

  return (
    <Panel title={`Documenti della pratica · ${foto.length + pdf.length}`}>
      {foto.length + pdf.length === 0 ? (
        <p className="p-4 text-[15px] text-ink-2">Nessun documento ancora. Si fotografano al passo 1 della pratica, con «Acquisisci documenti».</p>
      ) : (
        <div className="space-y-4 p-4">
          {sezioni.map((s) => (
            <section key={s}>
              <h3 className="mb-2 text-sm font-semibold text-ink-2">{s}</h3>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {foto.map((f, i) =>
                  f.sezione !== s ? null : (
                    <li key={f.url}>
                      <button type="button" onClick={() => setAperta(i)} className="group block w-full text-left" aria-label={`Apri a schermo intero: ${f.titolo}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- foto privata servita dall'API con la sessione */}
                        <img src={f.url} alt="" loading="lazy" className="aspect-[4/3] w-full rounded border border-hair bg-carton object-cover group-hover:border-ink-3" />
                        <span className="mt-1 block text-[13px] font-semibold leading-tight text-ink">{f.titolo}</span>
                        <span className="block text-[12px] text-ink-3">{f.at ? dateIt(f.at, true) : ""}</span>
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </section>
          ))}
          {pdf.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold text-ink-2">PDF della pratica</h3>
              <ul className="space-y-1">
                {pdf.map((p) => (
                  <li key={p.url}>
                    <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 text-[15px] font-semibold text-band underline-offset-2 hover:underline">
                      <FileText className="size-4" aria-hidden /> {p.titolo}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ScaricaFascicolo v={v} />
        </div>
      )}

      {corrente && (
        <div role="dialog" aria-modal="true" aria-label={corrente.titolo} className="fixed inset-0 z-50 flex flex-col bg-ink/95 text-white" onClick={chiudi}>
          <div className="flex items-center justify-between gap-3 px-4 py-3" onClick={(e) => e.stopPropagation()}>
            <p className="min-w-0 truncate text-[15px] font-semibold">
              {corrente.titolo} <span className="font-normal text-white/70">· {aperta! + 1} di {foto.length}</span>
            </p>
            <span className="flex shrink-0 items-center gap-1">
              <a href={corrente.url} target="_blank" rel="noreferrer" className="inline-flex size-11 items-center justify-center rounded hover:bg-white/10" aria-label="Apri la foto da sola">
                <ExternalLink className="size-5" aria-hidden />
              </a>
              <button type="button" onClick={chiudi} className="inline-flex size-11 items-center justify-center rounded hover:bg-white/10" aria-label="Chiudi">
                <X className="size-6" aria-hidden />
              </button>
            </span>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- foto privata servita dall'API con la sessione */}
            <img src={corrente.url} alt={corrente.titolo} className="max-h-full max-w-full rounded bg-white object-contain" onClick={(e) => e.stopPropagation()} />
            {foto.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    sposta(-1);
                  }}
                  className="absolute left-2 top-1/2 inline-flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-ink/70 hover:bg-ink"
                  aria-label="Foto precedente"
                >
                  <ChevronLeft className="size-7" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    sposta(1);
                  }}
                  className="absolute right-2 top-1/2 inline-flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-ink/70 hover:bg-ink"
                  aria-label="Foto successiva"
                >
                  <ChevronRight className="size-7" aria-hidden />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}
