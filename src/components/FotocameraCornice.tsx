"use client";

// Fotocamera dentro il gestionale con la cornice del documento (tessera, libretto, targa, foglio), come nelle app
// delle banche: si inquadra, si scatta, la foto si ritaglia sulla cornice. Così è della misura giusta e si legge meglio.
// Se il telefono non lascia usare la fotocamera nella pagina, si usa la fotocamera normale (onRipiego).
import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, X } from "lucide-react";
import { corniceSulloSchermo, formaPer, ritaglioCornice } from "@/lib/cornice";
import type { CosaFoto } from "@/lib/types";

export function FotocameraCornice({ cosa, titolo, onScatto, onChiudi, onRipiego }: { cosa: CosaFoto; titolo: string; onScatto: (f: File) => void; onChiudi: () => void; onRipiego: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [stato, setStato] = useState<"avvio" | "pronta" | "errore">("avvio");
  const [cornice, setCornice] = useState<{ x: number; y: number; w: number; h: number }>();
  const [scatto, setScatto] = useState(false);
  const forma = formaPer(cosa);

  // Fotocamera posteriore alla risoluzione più alta che dà il telefono
  useEffect(() => {
    let flusso: MediaStream | undefined;
    let fermo = false;
    (async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return setStato("errore");
      try {
        flusso = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 3840 }, height: { ideal: 2160 } } });
        if (fermo) return flusso.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = flusso;
        await v.play();
        setStato("pronta");
      } catch {
        setStato("errore");
      }
    })();
    return () => {
      fermo = true;
      flusso?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // La cornice segue la misura dello schermo (anche se si gira il telefono)
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const misura = () => setCornice(corniceSulloSchermo({ w: el.clientWidth, h: el.clientHeight }, forma.rapporto));
    misura();
    const ro = new ResizeObserver(misura);
    ro.observe(el);
    return () => ro.disconnect();
  }, [forma.rapporto]);

  const scatta = async () => {
    const v = video.current;
    const el = area.current;
    if (!v || !el || !cornice || !v.videoWidth) return;
    setScatto(true);
    const r = ritaglioCornice({ w: v.videoWidth, h: v.videoHeight }, { w: el.clientWidth, h: el.clientHeight }, cornice);
    const c = document.createElement("canvas");
    c.width = r.w;
    c.height = r.h;
    c.getContext("2d")!.drawImage(v, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.92));
    setScatto(false);
    if (!blob) return;
    onScatto(new File([blob], `${cosa}.jpg`, { type: "image/jpeg" }));
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={`Foto: ${titolo}`} className="fixed inset-0 z-50 flex flex-col bg-ink text-white">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="min-w-0 truncate text-[15px] font-semibold">{titolo}</p>
        <button type="button" onClick={onChiudi} className="inline-flex size-11 shrink-0 items-center justify-center rounded hover:bg-white/10" aria-label="Chiudi la fotocamera">
          <X className="size-6" aria-hidden />
        </button>
      </div>

      <div ref={area} className="relative min-h-0 flex-1 overflow-hidden">
        <video ref={video} playsInline muted className="absolute inset-0 size-full object-cover" />
        {cornice && stato !== "errore" && (
          <div
            className="pointer-events-none absolute rounded-lg border-[3px] border-white"
            style={{ left: cornice.x, top: cornice.y, width: cornice.w, height: cornice.h, boxShadow: "0 0 0 9999px rgba(10,14,20,0.62)" }}
            aria-hidden
          />
        )}
        {cornice && stato === "pronta" && (
          <p className="absolute inset-x-4 text-center text-[15px] font-semibold drop-shadow" style={{ top: cornice.y + cornice.h + 14 }}>
            {forma.testo}
          </p>
        )}
        {stato === "avvio" && (
          <p className="absolute inset-0 flex items-center justify-center gap-2 text-[15px]">
            <Loader2 className="size-5 animate-spin" aria-hidden /> Apro la fotocamera…
          </p>
        )}
        {stato === "errore" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-[15px]">Qui la fotocamera con la cornice non si apre (permesso negato o telefono che non la permette).</p>
            <button type="button" onClick={onRipiego} className="inline-flex min-h-12 items-center gap-2 rounded-md bg-white px-5 font-semibold text-ink">
              <Camera className="size-5" aria-hidden /> Usa la fotocamera del telefono
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <button type="button" onClick={onRipiego} className="min-h-11 text-sm font-semibold text-white/80 underline-offset-2 hover:underline">
          Fotocamera del telefono
        </button>
        <button
          type="button"
          onClick={() => void scatta()}
          disabled={stato !== "pronta" || scatto}
          className="grid size-[72px] place-items-center rounded-full border-4 border-white bg-white/20 disabled:opacity-40"
          aria-label="Scatta la foto"
        >
          {scatto ? <Loader2 className="size-7 animate-spin" aria-hidden /> : <span className="size-[54px] rounded-full bg-white" />}
        </button>
        <span className="w-[120px]" aria-hidden />
      </div>
    </div>
  );
}
