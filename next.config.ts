import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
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
