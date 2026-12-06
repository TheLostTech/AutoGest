"use client";

// Visore degli allegati della pratica (PDF del CRD, ricevute, visure, foto dei documenti) con la X per chiudere.
// Sull'iPhone con l'app dalla schermata Home un PDF aperto da un link riempiva lo schermo senza modo di tornare;
// nell'app Android il PDF non si vede proprio. Qui ogni link a un allegato si apre nel gestionale: le pagine del PDF
// le disegna pdf.js (copiato in /pdfjs da scripts/copia-lettori.mjs), le foto si mostrano così come sono.
// «Scarica» sul telefono apre il menu Condividi (Salva su File, Mail, WhatsApp, Stampa): vedi lib/salva-file.ts.
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, X } from "lucide-react";
import { fetchAzienda } from "@/lib/accesso/azienda-client";
import { nomeAllegato, tipoAllegato } from "@/lib/allegati-visore";
import { salvaFile } from "@/lib/salva-file";

type Aperto = { url: string; tipo: "pdf" | "jpg"; titolo: string };
type File_ = { stato: "carico" } | { stato: "pronto"; dati: Blob } | { stato: "errore"; motivo: string };

export function VisoreAllegati() {
  const [aperto, setAperto] = useState<Aperto | null>(null);

  // Un solo ascoltatore per tutta l'app: i link restano link (si possono anche copiare), ma il tocco apre il visore
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin) return;
      const tipo = tipoAllegato(u.pathname);
      if (!tipo) return;
      e.preventDefault();
      setAperto({ url: u.pathname, tipo, titolo: (a.getAttribute("aria-label") || a.innerText || "Documento").trim().slice(0, 80) });
    };
    document.addEventListener("click", clic, true);
    return () => document.removeEventListener("click", clic, true);
  }, []);

  const chiudi = useCallback(() => setAperto(null), []);
  useEffect(() => {
    if (!aperto) return;
    const tasti = (e: KeyboardEvent) => e.key === "Escape" && chiudi();
    window.addEventListener("keydown", tasti);
    // La pagina sotto non scorre mentre il visore è aperto
    const prima = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tasti);
      document.body.style.overflow = prima;
    };
  }, [aperto, chiudi]);

  if (!aperto) return null;
  // key: un altro documento riparte da capo (file da scaricare di nuovo, pagine da ridisegnare)
  return <Visore key={aperto.url} aperto={aperto} chiudi={chiudi} />;
}

function Visore({ aperto, chiudi }: { aperto: Aperto; chiudi: () => void }) {
  // Il file si scarica una volta, all'apertura: serve per le pagine del PDF e per «Scarica», che sul telefono deve
  // aprire il menu Condividi subito al tocco (dopo un'attesa il telefono lo rifiuta)
  const [file, setFile] = useState<File_>({ stato: "carico" });
  const [avviso, setAvviso] = useState("");
  const nome = nomeAllegato(aperto.url, aperto.titolo);

  useEffect(() => {
    let fermo = false;
    (async () => {
      try {
        const r = await fetchAzienda(aperto.url, { cache: "no-store" });
        if (!r.ok) throw new Error(`il file non si apre (${r.status})`);
        const dati = await r.blob();
        if (!fermo) setFile({ stato: "pronto", dati });
      } catch (e) {
        if (!fermo) setFile({ stato: "errore", motivo: (e as Error).message || "" });
      }
    })();
    return () => {
      fermo = true;
    };
  }, [aperto.url]);

  const scarica = () => {
    setAvviso("");
    // Senza il file in mano (non arrivato) resta il download dal server
    salvaFile(file.stato === "pronto" ? file.dati : null, nome, aperto.url).catch((e: Error) => setAvviso(e.message));
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={aperto.titolo} className="fixed inset-0 z-[60] flex flex-col bg-ink text-white">
      <div className="flex items-center gap-2 px-3 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <button type="button" onClick={chiudi} className="inline-flex min-h-12 items-center gap-1.5 rounded-md bg-white px-4 font-semibold text-ink" aria-label="Chiudi e torna alla pratica">
          <X className="size-5" aria-hidden /> Chiudi
        </button>
        <p className="min-w-0 flex-1 truncate px-1 text-[15px] font-semibold">{aperto.titolo}</p>
        <button
          type="button"
          onClick={scarica}
          disabled={file.stato === "carico"}
          className="inline-flex size-12 shrink-0 items-center justify-center rounded hover:bg-white/10 disabled:opacity-40"
          aria-label="Salva o condividi il file"
        >
          <Download className="size-5" aria-hidden />
        </button>
      </div>
      {avviso && <p className="bg-white px-4 py-2 text-sm font-semibold text-danger">{avviso}</p>}
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain bg-ink/95 px-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {file.stato === "carico" && (
          <p className="flex items-center justify-center gap-2 py-10 text-[15px]">
            <Loader2 className="size-5 animate-spin" aria-hidden /> Apro il documento…
          </p>
        )}
        {file.stato === "errore" && <NonSiVede motivo={file.motivo} onScarica={scarica} />}
        {file.stato === "pronto" &&
          (aperto.tipo === "jpg" ? (
            // eslint-disable-next-line @next/next/no-img-element -- foto privata servita dall'API con la sessione
            <img src={aperto.url} alt={aperto.titolo} className="mx-auto max-w-full rounded bg-white" />
          ) : (
            <PaginePdf dati={file.dati} onScarica={scarica} />
          ))}
      </div>
    </div>
  );
}

function NonSiVede({ motivo, onScarica }: { motivo: string; onScarica: () => void }) {
  return (
    <div className="space-y-3 py-10 text-center text-[15px]">
      <p>Il documento non si riesce a mostrare qui{motivo ? ` (${motivo})` : ""}.</p>
      <button type="button" onClick={onScarica} className="inline-flex min-h-12 items-center gap-2 rounded-md bg-white px-5 font-semibold text-ink">
        <Download className="size-5" aria-hidden /> Salvalo
      </button>
    </div>
  );
}

function PaginePdf({ dati, onScarica }: { dati: Blob; onScarica: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [stato, setStato] = useState<"carico" | "fatto" | "errore">("carico");
  const [errore, setErrore] = useState("");

  useEffect(() => {
    let fermo = false;
    const el = box.current!;
    (async () => {
      try {
        const byte = new Uint8Array(await dati.arrayBuffer());
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
        const doc = await pdfjs.getDocument({ data: byte }).promise;
        const larghezza = Math.max(280, el.clientWidth);
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        for (let n = 1; n <= doc.numPages && !fermo; n++) {
          const pagina = await doc.getPage(n);
          const base = pagina.getViewport({ scale: 1 });
          const vista = pagina.getViewport({ scale: (larghezza / base.width) * dpr });
          const c = document.createElement("canvas");
          c.width = Math.round(vista.width);
          c.height = Math.round(vista.height);
          c.style.width = `${larghezza}px`;
          c.className = "mx-auto mb-3 block rounded bg-white";
          await pagina.render({ canvas: c, viewport: vista }).promise;
          if (!fermo) el.appendChild(c);
        }
        if (!fermo) setStato("fatto");
        await doc.cleanup?.();
      } catch (e) {
        if (fermo) return;
        setErrore((e as Error).message || "");
        setStato("errore");
      }
    })();
    return () => {
      fermo = true;
      el.replaceChildren();
    };
  }, [dati]);

  return (
    <div>
      {stato === "carico" && (
        <p className="flex items-center justify-center gap-2 py-10 text-[15px]">
          <Loader2 className="size-5 animate-spin" aria-hidden /> Apro il documento…
        </p>
      )}
      {stato === "errore" && <NonSiVede motivo={errore} onScarica={onScarica} />}
      <div ref={box} />
    </div>
  );
}
