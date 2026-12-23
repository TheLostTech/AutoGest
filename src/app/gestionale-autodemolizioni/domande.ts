// Le domande frequenti in fondo alla presentazione: pagina /gestionale-autodemolizioni, dati strutturati FAQPage e llms.txt.
// Domande come le farebbe un demolitore su Google o a un assistente vocale; la prima frase di ogni risposta risponde
// da sola (la leggono motori e assistenti AI). Prezzi e moduli dal listino.
// Regola: qui si scrive solo quello che il gestionale fa davvero. Gli invii a RENTRI e RVFU restano a nome del demolitore.
import { BRAND } from "@/lib/config";
import { GIORNI_PROVA } from "@/lib/abbonamento";
import { COMMISSIONE_ONLINE, LISTINO, euro } from "@/lib/listino";

const alMese = (m: keyof typeof LISTINO) => `${LISTINO[m].nome} ${euro(LISTINO[m].mese)}`;

export type Domanda = { d: string; r: string; link?: { href: string; testo: string } };

export const DOMANDE: Domanda[] = [
  {
    d: "Che cos'è un gestionale per autodemolizioni?",
    r: `È il software che segue un veicolo fuori uso dall'ingresso alla radiazione, e poi i ricambi usati fino alla vendita. ${BRAND.azienda} tiene insieme accettazione, bonifica, registro rifiuti, pratiche, magazzino e banco, così ogni dato si scrive una volta sola.`,
  },
  {
    d: "Il gestionale per autodemolizioni aiuta con il registro rifiuti e il RENTRI?",
    r: "Sì. Dalla bonifica nasce il carico nel registro, con codice EER e peso, e inoltre il gestionale ti ricorda le righe da completare. A fine mese controlla che non manchi niente e ti dà il riepilogo del periodo. La trasmissione al RENTRI, però, resta a nome tuo, con le tue credenziali.",
    link: { href: "/software-rentri-autodemolizioni", testo: "Il software RENTRI per autodemolizioni" },
  },
  {
    d: "Gestisce le pratiche di demolizione e la radiazione?",
    r: "Sì. Ti dà l'elenco dei documenti giusto per chi consegna il veicolo, tiene il fascicolo e conta i 30 giorni. Inoltre, per più veicoli insieme, prepara l'elenco della radiazione cumulativa. Sul portale, invece, presenti tu, con il tuo accesso.",
    link: { href: "/news/rvfu-registro-telematico-veicoli-fuori-uso-radiazione", testo: "RVFU e radiazione, spiegati" },
  },
  {
    d: "Come trovo un ricambio usato in magazzino?",
    r: "Ogni ricambio ha un'etichetta con il suo codice, che leggi con la fotocamera del telefono o con la pistola laser. Quindi cerchi il pezzo e vedi corsia, scaffale e ripiano, e anche il veicolo da cui viene.",
    link: { href: "/gestionale-magazzino-ricambi-usati", testo: "Il gestionale per il magazzino dei ricambi usati" },
  },
  {
    d: "Posso caricare i ricambi che ho già a scaffale?",
    r: "Sì. Con l'inventario giri tra gli scaffali con il telefono, registri i pezzi che trovi e poi stampi l'etichetta nuova. Il codice vecchio, intanto, resta cercabile.",
  },
  {
    d: "Il gestionale per autodemolizioni funziona sul telefono e sul computer?",
    r: "Sì, funziona nel browser: telefono in piazzale, computer al banco, con gli stessi dati. Inoltre su Android c'è anche l'app, mentre su iPhone si usa da Safari.",
    link: { href: "/app", testo: "L'app per Android" },
  },
  {
    d: "Quanto costa il gestionale per autodemolizioni?",
    r: `Il modulo base, ${LISTINO.magazzino.nome}, costa ${euro(LISTINO.magazzino.mese)} al mese più IVA. Gli altri si aggiungono solo se servono: ${alMese("accettazione")}, ${alMese("ambiente")} e ${alMese("vendite")} al mese. Con il pagamento annuale, inoltre, si risparmia. Sui pezzi venduti online c'è in più l'${Math.round(COMMISSIONE_ONLINE * 100)}%, al banco invece niente.`,
    link: { href: "#costo", testo: "Componi il tuo abbonamento" },
  },
  {
    d: "Quanti dipendenti possono usarlo?",
    r: "Tutti quelli che lavorano con te. Infatti ognuno ha il suo accesso e vede solo quello che riguarda il suo lavoro: chi smonta, chi sta al banco, chi segue le pratiche.",
  },
  {
    d: "Come attivo il gestionale per autodemolizioni?",
    r: `Ti registri dal sito e confermi l'email. Poi hai ${GIORNI_PROVA} giorni con tutti i moduli accesi, senza carta; alla fine scegli i moduli e paghi solo quelli.`,
    link: { href: "/registrati", testo: "Registrati gratis" },
  },
];
