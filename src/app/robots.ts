import type { MetadataRoute } from "next";
import { HOME, SITO } from "@/components/sito/Sito";
import { APPROFONDIMENTI } from "@/lib/approfondimenti";

// Chiave IndexNow (Bing, Yandex, Seznam, Naver; Bing alimenta anche la ricerca di ChatGPT e Copilot): il file con la
// chiave sta in public/ e scripts/indexnow.mjs avvisa i motori quando cambiano le pagine.
export const INDEXNOW = "7e3596e0b91e9bfb38aaba5a27728e4c";

// Si indicizzano solo presentazione, news, app, informativa privacy, condizioni del servizio e llms.txt (indice per gli assistenti AI); tutto il resto è il
// gestionale dell'azienda. Gli assistenti AI (GPTBot, OAI-SearchBot, ChatGPT-User, PerplexityBot, ClaudeBot,
// Claude-SearchBot, Google-Extended, Applebot) seguono la stessa regola: possono leggere le pagine pubbliche.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/$", "/scopri", HOME, ...APPROFONDIMENTI.map((a) => a.percorso), "/news", "/app", "/privacy", "/condizioni", "/sitemap.xml", "/llms.txt", "/icon.svg", `/${INDEXNOW}.txt`, "/_next/", "/renders/"],
      disallow: ["/"],
    },
    sitemap: `${SITO}/sitemap.xml`,
    host: SITO,
  };
}
