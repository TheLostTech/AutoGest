import { ARTICOLI } from "@/lib/news";
import { APPROFONDIMENTI } from "@/lib/approfondimenti";
import { BRAND, PRODUTTORE } from "@/lib/config";
import { DOMANDE } from "@/app/gestionale-autodemolizioni/domande";
import { AGGIORNATO, HOME, SITO } from "@/components/sito/Sito";
import { ORDINE_MODULI } from "@/lib/moduli";
import { GIORNI_PROVA } from "@/lib/abbonamento";
import { COMMISSIONE_ONLINE, LISTINO, euro } from "@/lib/listino";

// Indice per gli assistenti AI (convenzione llms.txt, https://llmstxt.org): chi siamo, le pagine pubbliche e,
// per ogni scheda normativa, la risposta in breve con le fonti. Si aggiorna da solo da src/lib/news.ts.
// Nessun dato dinamico: con Cache Components la risposta si genera una volta in fase di build.
export function GET() {
  const schede = [...ARTICOLI]
    .sort((a, b) => b.data.localeCompare(a.data))
    .map((a) =>
      [
        `### [${a.titolo}](${SITO}/news/${a.slug})`,
        `Norma: ${a.norma}. Aggiornato il ${a.aggiornato ?? a.data}.`,
        "",
        a.inBreve ?? a.descrizione,
        ...(a.domande?.length ? ["", ...a.domande.map((q) => `- ${q.d} ${q.r}`)] : []),
        "",
        `Fonti ufficiali: ${a.fonti.map((f) => `[${f.nome}](${f.url})`).join(" · ")}`,
      ].join("\n"),
    );
  const testo = [
    `# ${BRAND.azienda}`,
    "",
    `> ${BRAND.azienda} è il gestionale per autodemolizioni (centri di raccolta dei veicoli fuori uso) di ${PRODUTTORE.nome}: accettazione dei veicoli, pratiche di demolizione e radiazione, bonifica, registro rifiuti per il RENTRI, formulari, magazzino ricambi usati con etichette QR, vendita al banco e negozio online.`,
    "",
    `Aggiornato il ${AGGIORNATO}. Sito: ${SITO}${HOME}. Contatti: ${PRODUTTORE.sito}.`,
    "",
    "## In breve",
    "",
    "- Per chi: autodemolizioni e centri di raccolta dei veicoli fuori uso in Italia, con i loro dipendenti (smontaggio, banco, pratiche).",
    "- Dove funziona: nel browser (computer e telefono) e con l'app per Android.",
    "- Cosa fa: registra il veicolo una volta sola e porta i dati a pratica, bonifica, registro di carico e scarico e ricambi; conta le scadenze (10 giorni lavorativi per la messa in sicurezza, 2 per l'annotazione nel registro, 30 giorni per la radiazione); stampa etichette 100×50 con QR e codice a barre; registra il posto a scaffale; riserva il pezzo venduto su tutti i canali.",
    "- Cosa resta al demolitore: le trasmissioni al RENTRI e al RVFU si fanno a suo nome, con le sue credenziali; il gestionale prepara i dati.",
    `- Prezzi (al mese, IVA esclusa): ${ORDINE_MODULI.map((m) => `${LISTINO[m].nome} ${euro(LISTINO[m].mese)}`).join(", ")}. Il Magazzino è la base, gli altri moduli si aggiungono. Ci si registra dal sito (/registrati) e si prova tutto gratis per ${GIORNI_PROVA} giorni, senza carta. Sui pezzi venduti online si aggiunge l'${Math.round(COMMISSIONE_ONLINE * 100)}%, al banco niente.`,
    "",
    "Le schede normative riassumono le norme italiane ed europee che toccano un'autodemolizione, con i riferimenti ufficiali. Sono informative: per il singolo impianto fa fede il testo ufficiale.",
    "",
    "## Pagine",
    "",
    `- [Gestionale per autodemolizioni](${SITO}${HOME}): cosa fa, per chi, quanto costa, domande frequenti`,
    ...APPROFONDIMENTI.map((a) => `- [${a.titoloSeo}](${SITO}${a.percorso}): ${a.descrizione}`),
    `- [News e normative per autodemolizioni](${SITO}/news): tutte le schede, con le fonti ufficiali`,
    `- [App per autodemolizioni](${SITO}/app): l'app Android e come si installa`,
    "",
    "## Domande frequenti",
    "",
    ...DOMANDE.map((q) => `- ${q.d} ${q.r}`),
    "",
    "## Schede normative",
    "",
    schede.join("\n\n"),
    "",
  ].join("\n");
  return new Response(testo, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
