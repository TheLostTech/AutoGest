import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Apertura dal telefono sulla rete locale (es. http://192.168.1.100:3210):
  // senza questa voce Next blocca il canale di sviluppo e la pagina resta in caricamento.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
  cacheComponents: true,
  // Link delle email aperti nell'app Android: Android vuole questo file come JSON
  async headers() {
    return [{ source: "/.well-known/assetlinks.json", headers: [{ key: "Content-Type", value: "application/json" }] }];
  },
  // La presentazione si è spostata su un indirizzo con la frase chiave: il vecchio resta valido per sempre
  async redirects() {
    return [{ source: "/scopri", destination: "/gestionale-autodemolizioni", permanent: true }];
  },
  // L'app Android la consegna /app/scarica, solo alle aziende registrate: il file va portato nella funzione
  outputFileTracingIncludes: { "/app/scarica": ["./scaricabili/piazzale.apk"] },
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

export default nextConfig;
