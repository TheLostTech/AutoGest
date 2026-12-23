import type { MetadataRoute } from "next";
import { ARTICOLI } from "@/lib/news";
import { APPROFONDIMENTI } from "@/lib/approfondimenti";
import { AGGIORNATO, HOME, SITO } from "@/components/sito/Sito";
import { INFORMATIVA_PRIVACY } from "@/lib/legale/privacy";
import { CONDIZIONI } from "@/lib/legale/condizioni";

// Solo le pagine pubbliche: il gestionale vero e proprio non va nei motori di ricerca.
// Ogni voce ha la data dell'ultima modifica e l'immagine principale (Google la usa per la ricerca immagini).
export default function sitemap(): MetadataRoute.Sitemap {
  const ultima = [AGGIORNATO, ...ARTICOLI.map((a) => a.aggiornato ?? a.data)].sort().at(-1);
  return [
    { url: `${SITO}${HOME}`, lastModified: AGGIORNATO, changeFrequency: "monthly", priority: 1, images: [`${SITO}/renders/scatola-wide.png`] },
    ...APPROFONDIMENTI.map((a) => ({
      url: `${SITO}${a.percorso}`,
      lastModified: a.aggiornato,
      changeFrequency: "monthly" as const,
      priority: 0.9,
      images: [`${SITO}${a.percorso}/copertina.png`],
    })),
    { url: `${SITO}/news`, lastModified: ultima, changeFrequency: "weekly", priority: 0.8, images: [`${SITO}/news/copertina.png`] },
    { url: `${SITO}/app`, lastModified: AGGIORNATO, changeFrequency: "monthly", priority: 0.6, images: [`${SITO}/app/copertina.png`] },
    { url: `${SITO}/privacy`, lastModified: INFORMATIVA_PRIVACY.versione, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITO}/condizioni`, lastModified: CONDIZIONI.versione, changeFrequency: "yearly", priority: 0.3 },
    ...ARTICOLI.map((a) => ({
      url: `${SITO}/news/${a.slug}`,
      lastModified: a.aggiornato ?? a.data,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      images: [`${SITO}/news/${a.slug}/copertina.png`],
    })),
  ];
}
