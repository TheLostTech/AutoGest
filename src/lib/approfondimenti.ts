// Pagine pubbliche per le ricerche più precise di «gestionale per autodemolizioni»: una frase chiave per pagina
// (metodo Yoast, vedi seo-yoast.json). Sitemap, robots, llms.txt e piede si leggono da qui.
// Regola dei testi: si scrive solo quello che il gestionale fa davvero oggi. Il registro si trasmette sul portale
// RENTRI, a nome del demolitore; il formulario lo emette e lo vidima la ditta che ritira.
// Una pagina nuova va aggiunta anche in src/lib/accesso/percorsi.ts, altrimenti il proxy manda all'accesso.
import { GIORNI_PROVA } from "@/lib/abbonamento";
import { LISTINO, euro } from "@/lib/listino";

export type Approfondimento = {
  percorso: string;
  /** Nome breve per piede, percorso e copertina */
  nome: string;
  titoloSeo: string;
  descrizione: string;
  h1: string;
  intro: string;
  passi: { titolo: string; testo: string; voci: { titolo: string; testo: string }[] };
  limiti: { titolo: string; testo: string[]; link: { href: string; testo: string }[] };
  prezzo: { titolo: string; testo: string };
  domandeTitolo: string;
  domande: { d: string; r: string }[];
  fonti?: { nome: string; url: string }[];
  /** Data dell'ultima revisione, AAAA-MM-GG */
  aggiornato: string;
};

const conAmbiente = euro(LISTINO.magazzino.mese + LISTINO.ambiente.mese);

export const RENTRI: Approfondimento = {
  percorso: "/software-rentri-autodemolizioni",
  nome: "Software RENTRI",
  titoloSeo: "Software RENTRI per autodemolizioni: il registro",
  descrizione:
    "Software RENTRI per autodemolizioni: il registro di carico e scarico nasce dalla bonifica, con codici EER e pesi. Provalo gratis per 15 giorni, senza carta.",
  h1: "Il software RENTRI per autodemolizioni.",
  intro:
    "Piazzale è un software RENTRI per autodemolizioni: scrive il registro di carico e scarico mentre lavori. Infatti il veicolo che entra, la bonifica e il rifiuto che esce diventano righe già pronte. Poi a fine mese controlli il periodo e lo trasmetti dal portale RENTRI, con le tue credenziali.",
  passi: {
    titolo: "Cosa fa un software RENTRI per autodemolizioni",
    testo:
      "Un programma generico parte dal rifiuto, mentre in un'autodemolizione tutto parte dal veicolo. Per questo Piazzale collega ogni riga del registro alla macchina da cui viene.",
    voci: [
      {
        titolo: "Il veicolo entra",
        testo: "Il carico del veicolo riporta chi lo consegna, il peso e il certificato di rottamazione. Se manca un dato, però, la riga resta in bozza e il gestionale ti dice quale.",
      },
      {
        titolo: "Fai la bonifica",
        testo: "Segni dal telefono i materiali tolti e i loro pesi. Quindi oli, batterie, filtri e liquidi entrano nel registro con il loro codice EER.",
      },
      {
        titolo: "Il rifiuto esce",
        testo: "Registri il formulario portato dalla ditta che ritira. Appena lo firmi, inoltre, lo scarico entra nel registro e la giacenza si abbassa.",
      },
      {
        titolo: "Chiudi il mese",
        testo: "Il controllo segnala bozze, numeri doppi, classi di pericolo mancanti e formulari senza esito. Infine scarichi il riepilogo del periodo in un file CSV.",
      },
    ],
  },
  limiti: {
    titolo: "Registro, limiti e scadenze sotto controllo",
    testo: [
      "Gli impianti annotano i movimenti nel registro entro 2 giorni lavorativi (D.Lgs. 152/2006, art. 190). Inoltre trasmettono i dati al RENTRI entro la fine del mese successivo (DM 59/2023, art. 15). Per questo un software RENTRI per autodemolizioni deve contare i giorni: Piazzale mostra la scadenza di ogni mese e quella vicina la mette in evidenza.",
      "Scrivi poi una volta sola i chili della tua autorizzazione. Da quel momento vedi la giacenza di ogni codice EER e l'avviso quando arrivi all'80% del limite. Così programmi il ritiro prima di sforare.",
      "La trasmissione, invece, resta a te: il nostro software RENTRI per autodemolizioni oggi non invia i dati al posto tuo. Trasmetti il mese sul portale e poi copi nel gestionale il numero della ricevuta. Anche i codici e le classi di pericolo proposti vanno confermati con il tuo consulente ambientale.",
    ],
    link: [
      { href: "/news/codici-registro-rentri-veicoli-fuori-uso", testo: "I codici del registro RENTRI per i veicoli fuori uso" },
      { href: "/news/fir-digitale-rentri-16-settembre-2026", testo: "Il FIR digitale spiegato" },
      { href: "/news/mud-veicoli-fuori-uso-scheda-aut-2026", testo: "La Scheda AUT del MUD" },
    ],
  },
  prezzo: {
    titolo: "Quanto costa il software RENTRI per autodemolizioni",
    testo: `Il registro rifiuti sta nel modulo Ambiente, che costa ${euro(LISTINO.ambiente.mese)} al mese più IVA. Si aggiunge però al Magazzino, la base del gestionale: insieme fanno ${conAmbiente} al mese più IVA. Prima, comunque, provi tutto gratis per ${GIORNI_PROVA} giorni, senza carta.`,
  },
  domandeTitolo: "Domande sul software RENTRI",
  domande: [
    {
      d: "Il software trasmette da solo i dati al RENTRI?",
      r: "No. Piazzale prepara e controlla il registro del mese, poi la trasmissione la fai tu sul portale RENTRI con le tue credenziali. Infine salvi nel gestionale il numero della ricevuta.",
    },
    {
      d: "Posso correggere una riga già registrata?",
      r: "Sì, con una rettifica o un annullamento. Una registrazione numerata, infatti, non si modifica: Piazzale ne crea una nuova che richiama quella sbagliata.",
    },
    {
      d: "Il mio consulente ambientale può lavorarci?",
      r: "Sì. Gli dai un accesso con il ruolo di consulente, quindi controlla il periodo, completa le bozze e scarica il riepilogo.",
    },
    {
      d: "Il software RENTRI per autodemolizioni emette i formulari?",
      r: "No. Il formulario lo emette e lo vidima la ditta che ritira. Tu invece lo registri in Piazzale, lo firmi e segni quanto ha accettato il destinatario.",
    },
  ],
  fonti: [
    { nome: "Portale RENTRI del Ministero dell'Ambiente", url: "https://www.rentri.gov.it" },
    { nome: "DM 59/2023 su Normattiva", url: "https://www.normattiva.it/uri-res/N2Ls?urn:nir:ministero.ambiente.e.sicurezza.energetica:decreto:2023-04-04;59" },
  ],
  aggiornato: "2026-12-23",
};

export const MAGAZZINO: Approfondimento = {
  percorso: "/gestionale-magazzino-ricambi-usati",
  nome: "Magazzino ricambi usati",
  titoloSeo: "Gestionale magazzino ricambi usati con etichette",
  descrizione:
    "Gestionale magazzino ricambi usati per autodemolizioni: etichette con QR, posto a scaffale, inventario dal telefono, negozio online. Prova gratis 15 giorni.",
  h1: "Il gestionale per il magazzino dei ricambi usati.",
  intro:
    "Piazzale è il gestionale per il magazzino dei ricambi usati di un'autodemolizione. Ogni pezzo ha un codice, un'etichetta e un posto preciso a scaffale. Quindi quando il cliente chiama lo cerchi, vedi dov'è e sai da quale veicolo viene.",
  passi: {
    titolo: "Come lavora un gestionale per il magazzino di ricambi usati",
    testo: "Un ricambio usato è un pezzo unico, mentre un magazzino di ricambi nuovi conta le quantità. Per questo Piazzale segue ogni pezzo dallo smontaggio alla vendita.",
    voci: [
      {
        titolo: "Smonti ed etichetti",
        testo: "Il pezzo prende marca, modello e targa dal veicolo, quindi non li riscrivi. Poi stampi l'etichetta con QR e codice a barre, da 100×50 mm o su rotolo da 62 mm.",
      },
      {
        titolo: "Lo metti a scaffale",
        testo: "Prima scansioni il pezzo, poi il ripiano. Così il posto è registrato: magazzino, corsia, scaffale, ripiano e contenitore.",
      },
      {
        titolo: "Lo ritrovi",
        testo: "Cerchi il nome del pezzo o il suo codice, anche se sbagli una doppia. Inoltre puoi disegnare la piantina del magazzino, con gli scaffali e le file in cortile.",
      },
      {
        titolo: "Lo vendi una volta sola",
        testo: "Quando un pezzo si vende sul negozio online, risulta riservato anche al banco. Perciò nessuno lo promette a un altro cliente.",
      },
    ],
  },
  limiti: {
    titolo: "Parti dai ricambi usati che hai già in magazzino",
    testo: [
      "Non serve ricominciare da zero. Infatti con l'inventario giri tra gli scaffali con il telefono, registri i pezzi che trovi e stampi l'etichetta nuova. Il codice vecchio, intanto, resta cercabile.",
      "Poi puoi rifare la conta quando vuoi: se un ricambio registrato non è al suo posto, Piazzale lo segna tra i mancanti. In questo modo lo scopri tu, prima del cliente.",
      "Infine decidi una scorta minima e una massima per ogni tipo di pezzo. Così, davanti a un veicolo da smontare, chi lavora in piazzale vede quali ricambi mancano e quali invece riempiono già gli scaffali.",
    ],
    link: [
      { href: "/app", testo: "L'app per scansionare e fotografare i pezzi" },
      { href: "/news/garanzia-legale-ricambi-usati-12-mesi", testo: "La garanzia sui ricambi usati" },
      { href: "/news/gpsr-ricambi-usati-online", testo: "Le regole per vendere ricambi usati online" },
    ],
  },
  prezzo: {
    titolo: "Quanto costa il gestionale per il magazzino di ricambi usati",
    testo: `Il modulo Magazzino costa ${euro(LISTINO.magazzino.mese)} al mese più IVA, oppure ${euro(LISTINO.magazzino.anno)} più IVA all'anno. Comprende veicoli, smontaggio, etichette, scaffali, inventario e negozio online. Sui pezzi venduti online, inoltre, si aggiunge l'8%. Prima, però, lo provi gratis per ${GIORNI_PROVA} giorni, senza carta.`,
  },
  domandeTitolo: "Domande sul magazzino ricambi",
  domande: [
    {
      d: "Quale stampante serve per le etichette?",
      r: "Una stampante per etichette da 100×50 mm oppure una Brother QL con rotolo da 62 mm. Il formato, inoltre, si sceglie su ogni computer.",
    },
    {
      d: "Serve un lettore di codici a barre?",
      r: "No, basta la fotocamera del telefono. Se però hai già una pistola laser, puoi usare anche quella.",
    },
    {
      d: "Posso vendere i ricambi anche al banco?",
      r: `Sì, con il modulo Banco, che costa ${euro(LISTINO.vendite.mese)} al mese più IVA. Aggiunge infatti vendita in sede, preventivi, resi e listini per tipo di cliente.`,
    },
    {
      d: "Il gestionale per il magazzino di ricambi usati segue anche i rifiuti?",
      r: "Sì, con il modulo Ambiente. In questo caso il registro di carico e scarico nasce dalla bonifica dello stesso veicolo da cui smonti i pezzi.",
    },
  ],
  fonti: [
    { nome: "Codice del Consumo, art. 133 su Normattiva", url: "https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:2005-09-06;206~art133" },
  ],
  aggiornato: "2026-12-23",
};

export const APPROFONDIMENTI: Approfondimento[] = [RENTRI, MAGAZZINO];
