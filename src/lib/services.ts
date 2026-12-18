// Foto dei pezzi e dei veicoli, formato di targa e telaio.
import { fetchAzienda } from "./accesso/azienda-client";

export const PLATE_RE = /^[A-Z]{2}\d{3}[A-Z]{2}$/;
export const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;

// Scatta → rimpicciolisce → manda la foto al server dell'azienda. Nel telefono resta solo l'indirizzo,
// così la memoria del browser non si riempie. Se il server non risponde la foto resta nel telefono
// e si salva comunque (meglio una foto pesante che una foto persa).
export async function savePhoto(file: File, max = 1000): Promise<string> {
  const data = await compressImage(file, max);
  try {
    const r = await fetchAzienda("/api/foto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) });
    if (!r.ok) return data;
    const { url } = (await r.json()) as { url?: string };
    return url ?? data;
  } catch {
    return data;
  }
}

export async function compressImage(file: File, max = 1000): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}
