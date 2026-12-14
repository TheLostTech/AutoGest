import type { NextConfig } from "next";
import { withBotId } from "botid/next/config";

// Su Vercel (VERCEL=1 anche durante la build): solo lì c'è BotID, il controllo dei robot sulla registrazione
const suVercel = process.env.VERCEL === "1";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Costante scritta nel codice al momento della build: instrumentation-client.ts avvia BotID solo su Vercel
  env: { PIAZZALE_BOTID: suVercel ? "1" : "0" },
  // Apertura dal telefono sulla rete locale (es. http://192.168.1.100:3210):
  // senza questa voce Next blocca il canale di sviluppo e la pagina resta in caricamento.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
  cacheComponents: true,
  // Link delle email aperti nelle app Android e iPhone: entrambi vogliono questi file come JSON
  async headers() {
    return [
      { source: "/.well-known/assetlinks.json", headers: [{ key: "Content-Type", value: "application/json" }] },
      { source: "/.well-known/apple-app-site-association", headers: [{ key: "Content-Type", value: "application/json" }] },
    ];
  },
  // La presentazione si è spostata su un indirizzo con la frase chiave: il vecchio resta valido per sempre
  async redirects() {
    return [{ source: "/scopri", destination: "/gestionale-autodemolizioni", permanent: true }];
  },
  // Certificato di Supabase letto a runtime con fs (db/pool.ts): non è un import, quindi va incluso a mano
  // nei file di ogni funzione (su Vercel). '/*' con contains: tutte le route.
  // L'app Android la consegna /app/scarica, solo alle aziende registrate: il file va portato nella funzione
  outputFileTracingIncludes: { "/*": ["src/lib/db/supabase-ca.crt"], "/app/scarica": ["./scaricabili/piazzale.apk"] },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// BotID di Vercel: aggiunge i percorsi che girano la verifica a Vercel. Fuori da Vercel niente rewrite verso api.vercel.com
export default suVercel ? withBotId(nextConfig) : nextConfig;
