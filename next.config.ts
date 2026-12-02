import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Apertura dal telefono sulla rete locale (es. http://192.168.1.100:3210):
  // senza questa voce Next blocca il canale di sviluppo e la pagina resta in caricamento.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
  cacheComponents: true,
  // L'app Android: Android la riconosce come pacchetto da installare e non la apre come testo
  async headers() {
    return [
      {
        source: "/piazzale.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="piazzale.apk"' },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
      { source: "/.well-known/assetlinks.json", headers: [{ key: "Content-Type", value: "application/json" }] },
    ];
  },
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
