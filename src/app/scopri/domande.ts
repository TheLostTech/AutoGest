// Le domande frequenti in fondo alla presentazione: pagina /scopri, dati strutturati FAQPage e llms.txt.
// Domande come le farebbe un demolitore su Google, risposte che si reggono da sole. Prezzi e moduli dal listino.
// Regola: qui si scrive solo quello che il gestionale fa davvero. Gli invii a RENTRI e RVFU non sono collegati.
import { BRAND } from "@/lib/config";
import { COMMISSIONE_ONLINE, LISTINO, euro } from "@/lib/listino";

const alMese = (m: keyof typeof LISTINO) => `${LISTINO[m].nome} ${euro(LISTINO[m].mese)}`;

export type Domanda = { d: string; r: string; link?: { href: string; testo: string } };

export const DOMANDE: Domanda[] = [
  {
    d: "Che cos'è un gestionale per autodemolizioni?",
    r: `È il software che segue un veicolo fuori uso dall'ingresso alla radiazione, e i ricambi usati fino alla vendita. ${BRAND.azienda} tiene insieme accettazione, bonifica, registro rifiuti, pratiche, magazzino e banco: ogni dato si scrive una volta sola.`,
  },
  {
    d: "Mi aiuta con il registro rifiuti e il RENTRI?",
    r: "Sì. Dalla bonifica nasce il carico nel registro, con codice EER e peso, e il gestionale ti ricorda le righe da completare. A fine mese controlla che non manchi niente e ti dà il riepilogo del periodo. La trasmissione al RENTRI resta a nome tuo, con le tue credenziali.",
    link: { href: "/news/codici-registro-rentri-veicoli-fuori-uso", testo: "I codici RENTRI di un'autodemolizione" },
  },
  {
    d: "Gestisce le pratiche di demolizione e la radiazione?",
    r: "Sì. Ti dà l'elenco dei documenti giusto per chi consegna il veicolo, tiene il fascicolo e conta i 30 giorni. Per più veicoli insieme prepara l'elenco della radiazione cumulativa. Sul portale presenti tu, con il tuo accesso.",
    link: { href: "/news/rvfu-registro-telematico-veicoli-fuori-uso-radiazione", testo: "RVFU e radiazione, spiegati" },
  },
  {
    d: "Come trovo un ricambio usato in magazzino?",
    r: "Ogni ricambio ha un'etichetta con il suo codice, da leggere con la fotocamera del telefono o con la pistola laser. Cerchi il pezzo e vedi corsia, scaffale e ripiano, e il veicolo da cui viene.",
  },
  {
    d: "Posso caricare i ricambi che ho già a scaffale?",
    r: "Sì. Con l'inventario giri tra gli scaffali con il telefono, registri i pezzi che trovi e stampi l'etichetta nuova. Il codice vecchio resta cercabile.",
  },
  {
    d: "Funziona sul telefono e sul computer?",
    r: "Sì, gira nel browser: telefono in piazzale, computer al banco, con gli stessi dati. Su Android c'è anche l'app, su iPhone si usa da Safari.",
    link: { href: "/app", testo: "L'app per Android" },
  },
  {
    d: "Quanto costa il gestionale per autodemolizioni?",
    r: `Il modulo base, ${LISTINO.magazzino.nome}, costa ${euro(LISTINO.magazzino.mese)} al mese più IVA. Gli altri si aggiungono se servono: ${alMese("accettazione")}, ${alMese("ambiente")} e ${alMese("vendite")} al mese. Con il pagamento annuale si risparmia. Sui pezzi venduti online c'è in più l'${Math.round(COMMISSIONE_ONLINE * 100)}%, al banco niente.`,
    link: { href: "#costo", testo: "Componi il tuo abbonamento" },
  },
  {
    d: "Quanti dipendenti possono usarlo?",
    r: "Tutti quelli che lavorano con te. Ognuno ha il suo accesso e vede solo quello che riguarda il suo lavoro: chi smonta, chi sta al banco, chi segue le pratiche.",
  },
];
