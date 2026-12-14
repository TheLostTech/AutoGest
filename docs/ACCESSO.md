# Accesso, ruoli e aziende

## Variabili d'ambiente

| Variabile | A cosa serve |
|---|---|
| `BETTER_AUTH_SECRET` | Segreto che firma le sessioni e cifra i codici del secondo fattore. Lungo, casuale, mai nel codice. **Obbligatoria con Supabase** (online non c'è un disco dove scrivere quello di riserva). Se manca su disco, al primo avvio il server ne genera uno e lo scrive in `DATI_DIR/.segreto-accesso` (leggibile dal solo proprietario): vale anche con `next dev`, il valore di prova di Better Auth non si usa mai. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` | Dati su Supabase invece che su disco: servono tutte e tre (una parte sola è un errore all'avvio). Dettagli in `docs/SUPABASE.md`. |
| `CHIAVE_COLLEGAMENTI` | 64 caratteri esadecimali (`openssl rand -hex 32`) che cifrano i segreti dei collegamenti. Obbligatoria con Supabase; sostituisce il file `.chiave-collegamenti`. |
| `DATI_DIR` | Cartella dei dati. Di serie `.demo-data` nel progetto; sul server dell'azienda una cartella a scelta (es. `D:\AutoGest\dati`). Per il backup basta copiarla. |
| `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_NOME` | Primo super admin (vedi sotto). La password è di almeno 8 caratteri. |
| `NEGOZIO_AZIENDA` | Id dell'azienda che vende dal negozio pubblico. Se manca, è l'azienda demo. |
| `NEGOZIO_PROVA` | `1` solo per prove e presentazioni (mai in produzione, dove si ignora): il negozio è quello dell'ultima azienda registrata, con il pagamento simulato. Vince su `NEGOZIO_AZIENDA`. |
| `DEMO_UTENTI` | Con `NODE_ENV=production` gli utenti demo si creano solo se vale `1`. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_LIVE` | Chiave di Stripe (di prova `sk_test_…`), segreto degli avvisi e consenso alle chiavi vere. Senza chiave Stripe è spento. Dettagli in `docs/PAGAMENTI.md`. |
| `DEMO_PUBBLICA` | Solo per la vetrina online (Vercel): con `1` "Apri la demo" (`/demo`) entra senza credenziali nell'azienda demo come la responsabile, e chi non ha una sessione ci rientra da solo. Il login vero resta su `/accesso?manuale=1`. Va con `DEMO_UTENTI=1` e `DATI_DIR` in una cartella scrivibile (su Vercel `/tmp/...`, che si azzera da sola). Mai sul server di un'azienda. |
| `PIAZZALE_SENZA_BOTID` | Con `1` la registrazione in produzione fuori da Vercel salta BotID (resta il limite di 3 all'ora per indirizzo); senza, fuori da Vercel in produzione ogni registrazione è rifiutata. Solo per i server sul Mac (`scripts/piazzale-test.sh`, `scripts/presentazione.sh`). |
| `BETTER_AUTH_URL` | Indirizzo pubblico del gestionale (es. `https://app.miopiazzale.it`), per Better Auth e per i link nelle email. **Obbligatoria in produzione fuori da Vercel**: senza, l'email di conferma della registrazione non parte (la registrazione resta e risponde `inviata: false`), perché in produzione il link non si costruisce mai dall'host della richiesta, che lo può scegliere chi la manda. Su Vercel, se manca, vale l'indirizzo di produzione del progetto (o del ramo, nelle anteprime). In locale (`next dev`) si deduce dalla richiesta. |
| `CRON_SECRET` | Almeno 16 caratteri. Vercel lo manda come `Authorization: Bearer` al giro giornaliero degli avvisi di fine prova (`/api/pianificato/prova`, ogni giorno alle 09:00 Europe/Rome, da `vercel.json`); senza il segreto giusto la route risponde 401. |
| `RESEND_API_KEY`, `EMAIL_MITTENTE` | Invio delle email (Resend) e mittente: `Lostar Technology <noreply@lostartechnology.com>`. Senza chiave, fuori produzione le email finiscono nel log del server; in produzione, e con la chiave ma senza mittente, l'invio si ferma. |
| `INDIRIZZO_GESTIONALE` | Indirizzo pubblico del gestionale (es. quello del tunnel): è l'unico altro sito da cui Better Auth accetta le richieste. |

## Primo avvio

All'avvio il server (file `src/instrumentation.ts`, funzione `avviaPiattaforma`) fa da solo:

1. crea le tabelle di `piattaforma.sqlite` (utenti, aziende, sessioni, dispositivi, PIN);
2. se non esiste nessuna azienda, crea **Autodemolizione demo** con i suoi utenti di prova (nomi e ruoli in `src/lib/accesso/demo-utenti.ts`; password e PIN sono generati a caso e scritti solo in `DATI_DIR/credenziali-demo.json`, leggibile dal solo proprietario: non si ripetono né nell'interfaccia né nei log). In produzione gli utenti demo si creano solo con `DEMO_UTENTI=1`;
3. nella stessa prima preparazione **copia** nell'azienda demo i dati di prima (`state.json`, `foto/`, `visure/`, `collegamenti.json`, `ebay.json` della cartella dati). Gli originali restano dove sono, come copia di sicurezza. Se non ci sono dati di prima, l'archivio demo lo scrive il server stesso;
4. se `SUPERADMIN_EMAIL` è impostata e non c'è ancora un super admin, lo crea.

La preparazione dell'azienda demo avviene una sola volta (un marcatore nell'azienda e il file `.passaggio-fatto` nella sua cartella): agli avvii dopo nulla viene ricreato né ricopiato, quindi un utente o una foto tolti non tornano.
Se l'avvio non riesce, il server resta acceso, scrive il motivo nel suo registro e le API rispondono 503 ("il gestionale non è pronto") finché non si risolve e si riavvia.

## Super admin

Si crea impostando le variabili `SUPERADMIN_*` al primo avvio (la password non va mai nel codice). Dopo l'accesso con email e password deve attivare il codice dal telefono (pagina Sicurezza): senza codice non entra in nessuna azienda. L'ingresso in un'azienda è "di assistenza", dura 2 ore e lascia una riga nel registro attività dell'azienda.

## Registrazione e persone

Una nuova azienda si crea da sola: chiunque apre `/registrati` (nessun invito; il telefono è facoltativo) e diventa il responsabile della sua azienda. I consensi si salvano con versione, ora e indirizzo IP; la registrazione è protetta da BotID su Vercel. La prova di 15 giorni con tutti i moduli parte alla conferma dell'email.

Conferma dell'email (registrazione libera, spec prova-15-giorni): il titolare riceve un link a `/conferma?token=…` (valido 48 ore) e lì scrive la password scelta alla registrazione; `/api/conferma` controlla la firma del gettone e la password (con il blocco per account dell'accesso), poi fa verificare l'email a Better Auth: partono i 15 giorni di prova, si chiudono le altre sessioni e si entra già nell'azienda. Prima della conferma l'accesso con email e password risponde "Conferma prima la tua email" con il pulsante "Rimanda l'email". `/api/auth/verify-email` dal browser non si raggiunge (conferma senza password). Una registrazione mai confermata si sostituisce rifacendola con la stessa email; chi la rifà con un'altra password non si fa confermare l'account dal vero titolare, perché al link serve la password giusta. Le email di conferma sono al massimo 5 in 24 ore e una al minuto per ogni email, anche rifacendo la registrazione, e non contengono testo scritto da chi registra: così nessuno può usarle per mandare messaggi dal nostro dominio. Costo accettato: chi conosce un'email può esaurire le 5 del giorno e il vero proprietario deve aspettare il giorno dopo. Il conto sta sulla scheda della registrazione e passa a quella che la sostituisce: registrazioni simultanee con la stessa email ne lasciano passare una sola (l'email è unica nel database), e una sostituzione che fallisce a metà azzera il conto; ognuna costa BotID e il limite per indirizzo (un conto per email a parte è rimandato). Il responsabile crea poi gli accessi dei dipendenti da Impostazioni, Persone: nome, ruoli, email e password oppure solo PIN. Per l'abbonamento e i pagamenti vedi `docs/PAGAMENTI.md`.

## Dispositivi condivisi (nome e PIN)

Il responsabile entra con email e password, apre Impostazioni, Dispositivi e usa "Usa come dispositivo dell'azienda": il suo account esce e il browser mostra l'elenco dei nomi. Chi lavora tocca il proprio nome e scrive il PIN (4 cifre). Dopo 5 minuti senza tocchi (in qualunque scheda dello stesso browser, anche le etichette) il dispositivo tiene nel browser le modifiche non ancora inviate, chiude la sessione e torna all'elenco; le invia al prossimo accesso su quel dispositivo.

Su un browser registrato come dispositivo **ogni** sessione ha le stesse regole, anche quella con email e password (per esempio il responsabile che entra per sbloccare il tablet): blocco dopo 5 minuti senza tocchi e al massimo 10 ore. Quando il responsabile sblocca proprio quel tablet, il suo account esce subito e il tablet torna all'elenco dei nomi.

## Tentativi di accesso

Il server limita i tentativi anche con `next dev` (Better Auth di serie lo fa solo in produzione): al massimo 5 al minuto per l'accesso con email e per il codice dal telefono, 10 al minuto per il PIN (più tablet dello stesso piazzale escono dallo stesso indirizzo), 5 per la registrazione di un dispositivo; oltre, la risposta è 429 ("troppe richieste"). Il conto è per indirizzo IP preso dall'intestazione che il davanti riscrive a ogni richiesta (`src/lib/auth/intestazioni-ip.ts`): `x-real-ip` su Vercel (`VERCEL=1`), altrimenti `cf-connecting-ip` di Cloudflare Tunnel (`x-forwarded-for` invece lo può scrivere chiunque); vale anche per il limite delle registrazioni. Senza quell'intestazione (localhost, rete interna) tutte le richieste dello stesso percorso condividono un contatore, che è più severo. Fuori da Vercel, chi raggiunge il server direttamente (non dal tunnel) può scriverla da sé: su un server esposto oltre il tunnel si mette in ascolto solo su 127.0.0.1 oppure si toglie l'intestazione all'ingresso. La difesa vera resta il blocco per account qui sotto.

Cambiare indirizzo a ogni tentativo non serve: dopo **10 password sbagliate in 15 minuti per lo stesso account** l'accesso a quell'account è rifiutato per 15 minuti, anche con la password giusta (i tentativi si contano all'arrivo, quindi nemmeno tante richieste in parallelo superano il limite). Le email che non esistono hanno un solo contatore comune, 30 tentativi al minuto: riempirlo rifiuta solo altri tentativi su email inesistenti, mai gli account veri, e nel registro di ogni sua azienda resta "Accesso bloccato per 15 minuti". Il codice dal telefono ha lo stesso blocco per account (10 codici sbagliati di fila → 15 minuti, di Better Auth). Tutti questi conti sono in memoria: si azzerano al riavvio.

Dal browser si raggiungono solo gli endpoint di Better Auth che l'app usa (elenco in `src/lib/auth/percorsi-auth.ts`): tutti gli altri rispondono 404 (niente cambio di nome o email dal profilo, niente "lascia l'azienda", niente azioni del pannello admin).

## Più schede e cambio di azienda

Ogni scheda della gestione resta dell'azienda con cui è partita e lo dice al server a ogni chiamata (intestazione `x-azienda`). Se nel frattempo la sessione è passata a un'altra azienda (il super admin entra per assistenza in un'altra azienda da un'altra scheda), il server rifiuta con 409 e la scheda vecchia smette di leggere e scrivere: le modifiche non ancora inviate restano in sospeso per la sua azienda e la scheda si ricarica (o mostra "Azienda cambiata" con il pulsante Ricarica). All'ingresso in un'azienda il browser toglie le copie locali delle altre aziende (restano solo le loro modifiche in sospeso, scartate dopo 24 ore).

Uscire dall'account (menu, Piattaforma, registrazione di un dispositivo, sessione scaduta) durante un ingresso di assistenza chiude l'ingresso e lascia "Uscita assistenza" nel registro dell'azienda, come il pulsante della fascia.

## Dove stanno i dati

Con le variabili di Supabase impostate tutto sta su Supabase (tabelle e spazio privato `piazzale`): vedi `docs/SUPABASE.md`. Quanto segue vale per i dati su disco.

- Di tutta la piattaforma, in `DATI_DIR`: `piattaforma.sqlite` (utenti, aziende, ruoli, sessioni), `.chiave-collegamenti` (chiave che cifra i segreti dei collegamenti: non spostarla) e, senza `BETTER_AUTH_SECRET`, `.segreto-accesso` (se si perde, tutte le sessioni si chiudono e il super admin deve riattivare il codice dal telefono).
- Di ogni azienda, in `DATI_DIR/aziende/<id azienda>/`: `state.json` (archivio), `foto/`, `visure/` (PDF delle visure PRA), `collegamenti.json`, `ebay.json`, `richieste/` (richieste scritte). `state.json` e `collegamenti.json` si scrivono con file temporaneo e rinomina; se uno dei due esiste ma non si legge, il server lo segnala e non lo sovrascrive.

## Limite noto

**Ruoli:** Il server controlla l'accesso, la separazione tra aziende e, per ruolo, alcune azioni delicate (collegamenti, collegamento e politiche eBay, richiesta della visura PRA, ripristino dei dati, gestione dei dispositivi, Piattaforma); tutto il resto è limitato per ruolo solo nelle schermate fino al database dei dati (A1).
Il pagamento simulato del negozio vale solo nel negozio dell'azienda demo; in ogni altra azienda un ordine senza pagamento attivo viene rifiutato.
