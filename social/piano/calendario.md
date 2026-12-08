# Piano editoriale MioPiazzale · Facebook e Instagram

30 post dal 28 novembre 2026 all'11 marzo 2027, più la serie «Ricambio in 3D» (5 post, 3D-1…3D-5, fino al 20 marzo). I testi da incollare, gli hashtag e cosa mostra ogni immagine sono in [testi.md](testi.md). Le immagini sono in questa cartella (1080×1350, vanno bene su tutti e due) e si rifanno con `node scripts/social/piano.js`.

Niente è pubblicato: ogni post va confermato prima di uscire.

## A chi parliamo

Titolari e impiegati delle autodemolizioni italiane: chi accetta i veicoli, chi smonta, chi sta al banco, chi tiene il registro. E la consulente ambientale che li segue, perché è lei che si accorge per prima se il registro non torna.

Sono persone che lavorano con le mani e guardano il telefono in pausa. Non cercano un software, cercano di non prendere una sanzione e di non perdere tempo la sera in ufficio. Per questo ogni post parte da un problema del piazzale o da un obbligo vero, e solo dopo dice cosa fa MioPiazzale.

## Perché quest'ordine

**Fase 1, lancio (post 1–14, dal 28/11 al 14/01): tre post a settimana.**
Presentiamo MioPiazzale seguendo il percorso del veicolo: entra, si bonifica, si smonta, va a scaffale, si vende. Chi apre il profilo per la prima volta capisce in due settimane cosa fa il gestionale. In mezzo mettiamo le notizie che il settore sta vivendo proprio adesso: il FIR solo digitale, i nuovi codici delle batterie dal 9 dicembre, le giacenze del 31 dicembre per il MUD. Sono i post che si condividono tra colleghi e che danno credibilità a quelli sulle funzioni.

Pausa per le feste dal 23/12 al 6/01: in piazzale si lavora poco e sui social si guarda poco.

**Fase 2, gestione e mantenimento (post 15–30, dal 19/01): due post a settimana, martedì e giovedì.**
Il profilo resta vivo con rubriche fisse, riconoscibili dal colore:

| Rubrica | Colore | Quando | Esempio |
|---|---|---|---|
| **Promemoria RENTRI** | blu scuro, data grande | ultima settimana di ogni mese | entro il 31/01 il registro di dicembre |
| **Domanda dal piazzale** | blu | circa ogni due settimane | si scrive T* o *T? |
| **Normativa in breve** | blu scuro | circa ogni due settimane | regolamento UE, GPSR, MUD |
| **Consiglio pratico** | chiaro | quando serve | controlla il formulario quando arriva |
| **Funzione** | chiaro | una ogni due settimane | banco, limiti dell'autorizzazione |
| **Dietro le quinte** | blu | una al mese | da dove prendiamo le norme |
| **Ricambio in 3D** | chiaro, pezzo in 3D | un sabato ogni due settimane | il faro che gira a 360° |

Dopo il post 30 il piano si ripete con le stesse rubriche. Il promemoria del registro va fatto ogni mese, cambiando solo data e mese in `scripts/social/piano.js` (funzione `promemoria`).

## Calendario

| N. | Data | Fase | Tema | Formato | Obiettivo |
|---|---|---|---|---|---|
| 1 | sab 28/11/2026 | Lancio | Cos'è MioPiazzale | Immagine singola | Presentarsi: il gestionale per autodemolizioni |
| 2 | lun 30/11 | Lancio | Fotografi la targa | Immagine singola | Mostrare l'accettazione |
| 3 | mer 02/12 | Lancio | FIR solo digitale dal 16/09/2026 | Immagine singola | Normativa che tocca tutti, porta su /news |
| 4 | ven 04/12 | Lancio | L'etichetta del pezzo | Immagine singola | Mostrare lo smontaggio |
| 5 | lun 07/12 | Lancio | Lo stesso pezzo non si vende due volte | Immagine singola | Mostrare le vendite su più canali |
| 6 | mer 09/12 | Lancio | Prezzi a moduli | Immagine singola | Dire quanto costa, senza sorprese |
| 7 | ven 11/12 | Lancio | Batterie: codici nuovi dal 9/12 | Immagine singola | Notizia del momento, da condividere |
| 8 | lun 14/12 | Lancio | Bonifica entro 10 giorni lavorativi | Immagine singola | Funzione legata a un obbligo |
| 9 | mer 16/12 | Lancio | Cosa smontare | Reel suggerito (copertina pronta) | Mostrare il gestionale in mano a chi smonta |
| 10 | ven 18/12 | Lancio | Scansioni il pezzo, poi il ripiano | Immagine singola | Mostrare il magazzino |
| 11 | mar 22/12 | Lancio | Giacenze al 31/12 per il MUD | Immagine singola | Consiglio utile prima delle feste, auguri |
| — | 23/12 → 06/01 | | Pausa feste | | |
| 12 | gio 07/01/2027 | Lancio | La pratica in quattro passi | Immagine singola | Mostrare il modulo Pratiche |
| 13 | lun 11/01 | Lancio | Online solo quando è completo | Immagine singola | Mostrare annunci e +8% online |
| 14 | gio 14/01 | Lancio | Il registro si scrive mentre lavori | Immagine singola | Mostrare il modulo Ambiente, parlare alla consulente |
| 15 | mar 19/01 | Gestione | Le date del 2027 | Carosello (5) | Post da salvare, apre la fase 2 |
| 16 | gio 21/01 | Gestione | Domanda: T* o *T? | Immagine singola | Primo «Domanda dal piazzale» |
| 3D-1 | sab 23/01 | Gestione · 3D | Un faro, un codice solo | Reel 360° (MP4 pronto) o immagine | Far vedere il ricambio, legarlo a etichetta e annuncio |
| 17 | mar 26/01 | Gestione | Promemoria: registro di dicembre entro il 31/01 | Immagine singola | Primo promemoria mensile |
| 18 | gio 28/01 | Gestione | Il formulario si controlla quando arriva | Immagine singola | Consiglio pratico |
| 19 | mar 02/02 | Gestione | Il banco senza fogli volanti | Immagine singola | Funzione: modulo Banco |
| 20 | gio 04/02 | Gestione | Domanda: con il fermo si può demolire? | Immagine singola | Domanda dal piazzale |
| 3D-2 | sab 06/02 | Gestione · 3D | Dov'è l'alternatore? | Immagine singola | Ricambio in 3D legato al magazzino |
| 21 | mar 09/02 | Gestione | Regolamento UE 2026/1738 | Carosello (4) | Normativa in breve, la più importante per il settore |
| 22 | gio 11/02 | Gestione | Un faro dalla targa allo scontrino | Reel suggerito (copertina pronta) | Dietro le quinte, tutto il percorso in 30 secondi |
| 23 | mar 16/02 | Gestione | Quanto si può impilare | Immagine singola | Consiglio pratico |
| 24 | gio 18/02 | Gestione | Domanda: garanzia 12 o 24 mesi? | Immagine singola | Domanda dal piazzale |
| 25 | mar 23/02 | Gestione | Promemoria: registro di gennaio entro il 28/02 | Immagine singola | Promemoria mensile |
| 3D-3 | sab 20/02 | Gestione · 3D | Quattro cerchi, un annuncio | Immagine singola | Ricambio in 3D legato agli annunci online |
| 26 | gio 25/02 | Gestione | Cosa deve mostrare un annuncio (GPSR) | Immagine singola | Normativa in breve |
| 27 | mar 02/03 | Gestione | MUD: 16 01 04 prima e dopo il 1980 | Immagine singola | Normativa in breve, preparare il MUD per tempo |
| 28 | gio 04/03 | Gestione | Domanda: classi HP obbligatorie? | Immagine singola | Domanda dal piazzale |
| 3D-4 | sab 06/03 | Gestione · 3D | Il motorino sa da che macchina viene | Immagine singola | Ricambio in 3D legato alla provenienza |
| 29 | mar 09/03 | Gestione | Il limite dell'autorizzazione | Immagine singola | Funzione: modulo Ambiente |
| 30 | gio 11/03 | Gestione | Ogni norma ha la sua fonte | Immagine singola | Dietro le quinte, fiducia nelle schede /news |

| 3D-5 | sab 20/03 | Gestione · 3D | Venduto su eBay, fermato al banco | Immagine singola | Ricambio in 3D legato alle vendite su più canali |

Dopo il 30: promemoria del registro di febbraio (entro il 31/03) intorno al 23/03, poi le rubriche continuano.

## Ricambio in 3D

**Perché.** Quello che un'autodemolizione vende sono i ricambi. Un pezzo ben illuminato che gira su sé stesso si ferma nel feed più di un testo, e ogni post della serie lo lega a una funzione: etichetta e codice, scaffale, annuncio unico per pezzi uguali, provenienza dal veicolo, pezzo riservato su tutti i canali.

**Da dove vengono i pezzi.** Sono i modelli 3D procedurali del catalogo del sito: `assets-src/blender/<pezzo>.py`, disegnati da codice in Blender, niente modelli scaricati da internet e niente licenze da citare. Sono pezzi generici, non il ricambio di una marca precisa: nei post c'è scritto «Illustrazione 3D», e nei testi che nell'annuncio vanno le foto vere del pezzo (il gestionale ne chiede tre).

**Cosa c'è pronto** (in `social/piano/`):
- `3d-1-faro.png` … `3d-5-specchietto.png`: i cinque post 1080×1350.
- `3d-1-faro-reel.mp4`: il faro che fa due giri completi, 1080×1920, 8 secondi, per il reel. Lo sfondo del reel è `3d-1-faro-reel-sfondo.png`.
- `3d/`: i pezzi ritagliati con l'ombra sfumata; `3d/grezzi/faro.png` è il render del faro a 1600 px.

**Come se ne fanno altri.** Blender 5.3 è installato. Il sito ha 244 pezzi pronti in `assets-src/blender/`, quindi la serie può andare avanti a lungo:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/social/giro3d.py -- foto alternatore social/piano/3d/grezzi/alternatore.png 1600 256
```

```bash
python3 scripts/social/ritaglia.py foto social/piano/3d/grezzi/alternatore.png social/piano/3d/alternatore.png
```

Per un giro a 360°: `giro3d.py -- giro <pezzo> <cartella> 1080 120 48` (su questo Mac circa 25 secondi a fotogramma, quindi 50 minuti per 120 fotogrammi), poi `ritaglia.py reel …` per metterli sullo sfondo e `giro3d.py -- monta …` per l'MP4. I comandi completi sono in testa ai due script. Il post si disegna aggiungendo un `ricambio3d({...})` in `scripts/social/piano.js`.

## Come pubblicare

- **Un post, due social.** Con Instagram collegato alla Pagina in Meta Business Suite si programma una volta sola. Il testo è lo stesso; su Facebook gli hashtag si possono togliere.
- **Orario.** Consiglio tra le 12:30 e le 13:30, la pausa pranzo in piazzale. Il sabato del lancio va bene la mattina.
- **Caroselli** (15 e 21): su Instagram sono un carosello, su Facebook un post con più foto, nell'ordine dei file (`-1`, `-2`, …).
- **Reel 3D-1**: l'MP4 è pronto da caricare; come copertina va bene `3d-1-faro.png`.
- **Reel** (9 e 22): l'immagine pronta è la copertina. Il video va girato in piazzale con il telefono, in verticale; in [testi.md](testi.md) c'è la scaletta. Se il video non c'è, si pubblica la copertina come immagine singola e il testo va bene lo stesso.
- **Post 1–6.** In `social/testi.md` c'era l'idea di pubblicarli tutti insieme all'apertura, dal 6 all'1, per avere la griglia piena. Si può fare anche così: allora il calendario parte dal post 7 e tutte le date dal 7 in poi restano uguali.

## Da sapere prima di pubblicare

- **Nome.** Testi e immagini dicono sempre **MioPiazzale**. I post 1–6, il profilo (`profilo.png`) e la copertina Facebook (`copertina-facebook.png`) sono rifatti con il marchio MioPiazzale in questa cartella con `node scripts/social/disegna.js --mio`. Gli originali in `social/` con il marchio «Piazzale» sono rimasti come erano: si usano quelli di `social/piano/`.
- **Niente «prova gratis».** Il sito è indicato solo per conoscere MioPiazzale.
- **Fatti normativi.** Ogni data e obbligo viene dalle schede di `src/lib/news.ts` (verificate sulle fonti ufficiali il 18 e il 25/11/2026) o dalla pagina `/scopri`. In [testi.md](testi.md) ogni post dice da dove viene. La scadenza del MUD 2027 non è ancora uscita e non è nei post.
- **Prezzi.** Da `src/lib/listino.ts`: Magazzino 299,90 €, Pratiche 19,90 €, Ambiente 49,90 €, Banco 49,90 € al mese, IVA esclusa. +8% sulle vendite online, al banco niente. Se il listino cambia vanno rivisti i post 6, 12, 13, 14 e 19.
- **Esempi nelle immagini.** Targhe, pesi e veicoli nelle immagini sono di esempio, come nel kit dei primi 6 post (R-000417, GH 482 KL, Grande Punto).
