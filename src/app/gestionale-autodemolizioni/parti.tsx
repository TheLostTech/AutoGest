"use client";

import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { Barcode, Qr } from "@/components/codes";
import { BRAND } from "@/lib/config";
import { ETICHETTA_FARO, type DatiEtichetta } from "./etichette";

// L'etichetta dell'apertura: esce dalla fessura della fascia blu come da una stampante termica.
export function EtichettaStampata({ dati = ETICHETTA_FARO }: { dati?: DatiEtichetta }) {
  return (
    <article className="scopri-etichetta label-sheet @container relative mx-auto flex w-full max-w-[460px] flex-col overflow-hidden" aria-label={`Etichetta del ricambio ${dati.id}`}>
      <div className="flex items-center justify-between bg-band px-4 py-1.5 text-white">
        <span className="code text-[12px] font-semibold uppercase tracking-[0.12em]">{BRAND.azienda}</span>
        <span className="code text-[12px] font-semibold uppercase tracking-[0.12em]">{dati.categoria}</span>
      </div>
      <div className="flex gap-3 px-4 pt-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="code whitespace-nowrap text-[min(15.5cqw,76px)] font-bold leading-[0.88] tracking-[-0.01em]">{dati.id}</div>
          <div className="mt-1.5 text-[17px] font-semibold leading-tight">{dati.nome}</div>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-2 text-[13px] leading-snug text-ink-2">
            <dt className="font-semibold text-ink-3">Da</dt>
            <dd className="code truncate font-semibold text-ink">{dati.da}</dd>
            <dt className="font-semibold text-ink-3">Pratica</dt>
            <dd className="code truncate">{dati.pratica}</dd>
            <dt className="font-semibold text-ink-3">Stato</dt>
            <dd className="truncate">{dati.stato}</dd>
          </dl>
        </div>
        <div className="flex shrink-0 flex-col items-center">
          <Qr value={dati.id} size={104} />
          <span className="code mt-0.5 text-[17px] font-bold">{dati.posto}</span>
        </div>
      </div>
      <div className="px-4 pb-3 pt-2">
        <Barcode value={dati.id} height={34} className="h-[30px] w-full" />
      </div>
    </article>
  );
}

// Sotto l'etichetta stampata, la stessa etichetta che si incolla su ammortizzatore, porta e cerchio su uno scaffale
// del magazzino, poi gli altri ricambi riempiono lo scaffale: video Blender (assets-src/blender/video-etichetta.py),
// decorativo. Parte quando l'animazione della stampa è finita e quando se ne vede almeno metà; fuori schermo, o con la
// pagina nascosta da una navigazione interna, si ferma. Va una volta sola e resta sull'ultimo fotogramma, lo scaffale
// pieno. Con le animazioni ridotte, o se il browser non lo fa partire da solo (iPhone in Risparmio energetico), resta
// l'immagine ferma. Il poster è il LCP della pagina: si carica subito con priorità alta.
const POSTER = "/renders/video-etichetta.webp";

export function VideoEtichetta() {
  preload(POSTER, { as: "image", fetchPriority: "high" });
  const ref = useRef<HTMLVideoElement>(null);
  const [ferma, setFerma] = useState(false);
  useEffect(() => {
    const v = ref.current;
    // Animazioni ridotte: il CSS mostra già l'immagine ferma, il video non si carica né parte
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let attivo = true;
    let visibile = false;
    let stampata = false;
    const parti = () => {
      // Solo il rifiuto del browser (autoplay bloccato) porta all'immagine ferma; una pausa che interrompe
      // l'avvio (AbortError, scorrendo via) no
      if (attivo && visibile && stampata && !v.ended) v.play().catch((e: DOMException) => e.name === "NotAllowedError" && setFerma(true));
    };
    // La fine vera dell'animazione di stampa: anche arrivando da un'altra pagina del sito, o con il primo disegno lento
    const stampa = document.querySelector(".scopri-uscita .scopri-etichetta")?.getAnimations()[0]?.finished;
    Promise.resolve(stampa).catch(() => {}).then(() => {
      stampata = true;
      parti();
    });
    const io = new IntersectionObserver(([e]) => {
      visibile = e.isIntersecting;
      if (!visibile) return v.pause();
      v.preload = "auto";
      parti();
    }, { threshold: 0.5 });
    io.observe(v);
    return () => {
      // Con le pagine tenute nascoste (Activity) il video non viene smontato: va fermato a mano
      attivo = false;
      io.disconnect();
      v.pause();
    };
  }, []);
  return (
    <div className="scopri-video" data-ferma={ferma || undefined} aria-hidden>
      <video ref={ref} muted playsInline preload="none" poster={POSTER} width={960} height={720} tabIndex={-1}>
        <source src="/renders/video-etichetta.mp4" type="video/mp4" />
      </video>
      {/* eslint-disable-next-line @next/next/no-img-element -- immagine ferma al posto del video, stesse misure */}
      <img className="scopri-video-ferma" src="/renders/video-etichetta-ferma.webp" alt="Scaffale di un'autodemolizione pieno di ricambi usati, ognuno con l'etichetta del gestionale Piazzale" width={960} height={720} loading="lazy" decoding="async" />
    </div>
  );
}

// La stessa etichetta, già stampata, nella fermata «Etichetta»
export function EtichettaPiccola() {
  return (
    <div className="relative">
      <div className="mx-auto max-w-[460px] -rotate-[1.2deg] lg:mx-0">
        <EtichettaStampata />
      </div>
      <p className="mt-4 text-[14px] text-ink-3">Formato 100×50 mm, per le stampanti di etichette più comuni.</p>
    </div>
  );
}

// La linea a fermate del percorso: si riempie di blu mentre scorri.
export function Percorso({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLOListElement>(null);
  const [fill, setFill] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const misura = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const punto = window.innerHeight * 0.55;
      const p = Math.min(1, Math.max(0, (punto - r.top) / r.height));
      setFill(p);
      el.querySelectorAll<HTMLElement>("[data-fermata]").forEach((li) => {
        const t = li.getBoundingClientRect().top + 14;
        li.toggleAttribute("data-raggiunta", t < punto);
      });
    };
    const chiedi = () => {
      if (!raf) raf = requestAnimationFrame(misura);
    };
    misura();
    window.addEventListener("scroll", chiedi, { passive: true });
    window.addEventListener("resize", chiedi);
    return () => {
      window.removeEventListener("scroll", chiedi);
      window.removeEventListener("resize", chiedi);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <ol ref={ref} className="scopri-percorso" style={{ "--riempimento": fill } as React.CSSProperties} aria-label="Le fermate di un ricambio">
      {children}
    </ol>
  );
}
