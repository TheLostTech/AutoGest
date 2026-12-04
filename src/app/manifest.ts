import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/config";

// L'app installata dal sito: su iPhone da Safari → Condividi → «Aggiungi alla schermata Home» (niente App Store),
// su Android e computer da Chrome → «Installa app». Si apre a tutto schermo, senza la barra del browser.
// Le icone si rifanno con scripts/icone-app.mjs.
// start_url porta ?app=1: chi non ha ancora fatto l'accesso va alla pagina di accesso, non alla presentazione (vedi proxy).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: BRAND.azienda,
    short_name: BRAND.azienda,
    description: "Il gestionale dell'autodemolizione: veicoli, smontaggio, magazzino, etichette e vendite.",
    lang: "it",
    start_url: "/?app=1",
    scope: "/",
    display: "standalone",
    background_color: "#1240a8",
    theme_color: "#1240a8",
    icons: [
      { src: "/icone/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icone/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icone/app-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
