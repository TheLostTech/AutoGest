# eBay vero (strada A) — design breve

15 dicembre 2026. Scelto da Alessandro: strada A.

## Perché
Un'autodemolizione che usa Piazzale deve poter toccare «Collega account eBay», entrare con il suo account venditore e vedere i ricambi pubblicati davvero su eBay.it, al suo prezzo più l'8% (già applicato oggi da `onlinePrice`).

## Obiettivi
- Un'unica applicazione eBay di Piazzale (chiavi di Lostar srls), salvata nelle variabili del server. Il demolitore non vede chiavi né ambienti.
- Indirizzi di produzione di eBay accanto a quelli della Sandbox; si sceglie con le variabili del server.
- L'indirizzo per gli avvisi di cancellazione account che eBay chiede per dare le chiavi di produzione.

## Non obiettivi
- Vendite lette dal server a gestionale chiuso, e protezione dalle doppie vendite tra eBay e negozio. **Decisione di Alessandro:** andrà sul server del negozio online dell'autodemolizione, che avrà un suo server. Qui resta tutto com'è oggi: le vendite entrano quando il gestionale è aperto.
- Fatturare l'8% e decidere chi paga la commissione eBay sul sovrapprezzo.
- Ovoko e gli altri marketplace.

## Da non fare (anti-obiettivi)
- Creare su un conto eBay vero politiche o magazzini con dati inventati: oggi la Sandbox crea «Reso 14 giorni» e un magazzino a Roma 00118.
- Tenere dati di acquirenti eBay che poi andrebbero cancellati.

## Strade valutate
- **A (scelta):** chiavi Piazzale, indirizzi veri e avviso di cancellazione. Le doppie vendite restano possibili a gestionale chiuso.
- **B:** A più il controllo dal server ogni 5 minuti. Scartata: andrà sul server del negozio.
- **C:** anche il magazzino si aggiorna sul server. Troppo lavoro per ora.

## Come
1. **Chiavi.** Variabili `EBAY_AMBIENTE` (`produzione` o `sandbox`), `EBAY_APP_ID`, `EBAY_CERT_ID`, `EBAY_RU_NAME` e `EBAY_TOKEN_VERIFICA`. In Vercel Production vanno le chiavi vere. Sull'anteprima `registrazione-pagamento` vanno le chiavi Sandbox. Senza variabili resta il modo Simulato, come in locale oggi.
2. **Collegamenti.** Dalla scheda eBay spariscono Ambiente, App ID, Cert ID e RuName. Restano «Collega account eBay», lo stato e la scelta di politiche e magazzino. Le chiavi già salvate dalle aziende si ignorano. Il campo `conto` dell'archivio (App ID dei token) chiede già da solo di ricollegare quando cambia l'applicazione.
3. **Indirizzi.** `sandbox.ts` diventa un ponte unico. Gli indirizzi (API, consenso, token, Media, Trading, pagina dell'annuncio `www.ebay.it/itm/`) dipendono dall'ambiente.
4. **Collegamento in produzione.**
   - **Politiche:** si aderisce alle politiche aziendali se serve e si leggono quelle che il venditore ha. Se ne manca una, nessuna viene creata: un messaggio dice quale creare su eBay, con il link.
   - **Magazzino:** se il conto non ne ha, la scheda chiede città, CAP e provincia della sede e lo crea con quei dati. *(Mia proposta: è l'unico dato che eBay vuole e che Piazzale non ha.)*
   - **«Esaurito»** si attiva come oggi e la scheda lo dice.
5. **Acquirenti.** Delle vendite eBay si tiene solo il numero d'ordine: l'acquirente diventa «Acquirente eBay». Così non teniamo dati di utenti eBay oltre al venditore collegato. *(Mia proposta.)*
6. **Avviso di cancellazione account** su `https://miopiazzale.it/api/ebay/cancellazione`.
   - **GET:** risponde alla prova di eBay (`challengeResponse` = SHA-256 esadecimale di challenge_code + token di verifica + indirizzo).
   - **POST:** controlla la firma `X-EBAY-SIGNATURE` con la chiave pubblica della Notification API.
   - **Cancellazione:** se l'utente eBay è un venditore collegato, toglie token e dati eBay di quella azienda. Per riconoscerlo, al collegamento si salva lo userId eBay del venditore. Poi risponde 204.
   - **Firma non valida:** risponde 412, senza toccare nulla.
7. **Prove.** Test puri su indirizzi per ambiente, prova di eBay, firma e anonimizzazione dell'acquirente. Poi una prova Sandbox sull'anteprima `registrazione-pagamento`.

## Lasciato a chi costruisce
Come leggere lo userId del venditore (Identity API o GetUser della Trading API), come scorrere le aziende per l'avviso (come la pulizia giornaliera) e la cache della chiave pubblica.

## Passi di Alessandro (dopo)
Nel programma per sviluppatori di eBay:
- chiavi di produzione;
- indirizzo e token degli avvisi di cancellazione;
- RuName di produzione con ritorno su `https://miopiazzale.it/api/ebay/ritorno` e privacy su `https://miopiazzale.it/privacy`;
- le chiavi in Vercel Production.
