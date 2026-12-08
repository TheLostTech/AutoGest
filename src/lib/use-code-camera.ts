"use client";

import { useEffect, useRef, useState } from "react";
import { unlockAudio } from "@/lib/feedback";

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorClass = { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };
const FORMATS = ["qr_code", "code_128"];

// Lettore dei codici: quello del browser se c'è (Chrome su Android), altrimenti il nostro
// (ZXing in WebAssembly, servito dal gestionale stesso: funziona su iPhone e senza internet).
let ponyfillReady = false;
async function getDetector(): Promise<{ det: Detector; native: boolean }> {
  const Native = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (Native) {
    try {
      const f = (await Native.getSupportedFormats?.()) ?? FORMATS;
      if (FORMATS.every((x) => f.includes(x))) return { det: new Native({ formats: FORMATS }), native: true };
    } catch {}
  }
  const mod = await import("barcode-detector/ponyfill");
  if (!ponyfillReady) {
    mod.prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? "/zxing/zxing_reader.wasm" : prefix + path) } });
    ponyfillReady = true;
  }
  return { det: new mod.BarcodeDetector({ formats: FORMATS as never }), native: false };
}

export type CameraState = "off" | "starting" | "on" | "insecure" | "unsupported" | "denied";

// Fotocamera che legge QR e codici a barre e passa ogni codice a onCode.
// La usano la pagina Scansiona e il banco vendite.
export function useCodeCamera(onCode: (raw: string) => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastRef = useRef<{ raw: string; at: number }>({ raw: "", at: 0 });
  const [camera, setCamera] = useState<CameraState>("off");

  // Il ciclo della fotocamera chiama sempre la versione aggiornata (lo stato cambia a ogni scansione)
  const onCodeRef = useRef(onCode);
  useEffect(() => {
    onCodeRef.current = onCode;
  });

  async function start() {
    unlockAudio();
    // La fotocamera nel browser si apre solo da un indirizzo sicuro (https) o dal computer stesso
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCamera(window.isSecureContext ? "unsupported" : "insecure");
      return;
    }
    setCamera("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    } catch {
      setCamera("denied");
      return;
    }
    let reader: Awaited<ReturnType<typeof getDetector>>;
    try {
      reader = await getDetector();
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      setCamera("unsupported");
      return;
    }
    streamRef.current = stream;
    setCamera("on");
    const video = videoRef.current!;
    video.srcObject = stream;
    await video.play().catch(() => undefined);
    const loop = async () => {
      if (!streamRef.current?.active) return;
      try {
        const r = video.readyState >= 2 ? await reader.det.detect(video) : [];
        const raw = r[0]?.rawValue;
        // Lo stesso codice inquadrato di continuo conta una volta sola
        if (raw && (raw !== lastRef.current.raw || Date.now() - lastRef.current.at > 2500)) {
          lastRef.current = { raw, at: Date.now() };
          onCodeRef.current(raw);
        }
      } catch {}
      // Il lettore del browser regge ogni fotogramma; il nostro legge circa 6 volte al secondo per non scaldare il telefono
      if (reader.native) requestAnimationFrame(loop);
      else setTimeout(loop, 160);
    };
    loop();
  }

  function stop() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamera((c) => (c === "on" || c === "starting" ? "off" : c));
  }

  // Uscendo dalla pagina la fotocamera si spegne; tornando si riaccende col pulsante (non resta un riquadro nero)
  useEffect(() => stop, []);

  return { videoRef, camera, start, stop };
}
