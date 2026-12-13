# Video dell'etichetta che si incolla sui pezzi (landing)

Data: 13/12/2026 · Approvato da Alessandro il 13/12/2026 · Ramo `video-etichetta` (da `main` 6e0941e)

## Perché

Sulla landing `/gestionale-autodemolizioni`, a schermo largo, la colonna destra dell'apertura (etichetta che esce
dalla stampante, ~250 px) è molto più corta della colonna sinistra (titolo, testo, bottoni, ~500 px): sotto
l'etichetta resta uno spazio vuoto. Lo vogliamo riempire in modo che il sito sia più vivo e divertente, mostrando
l'oggetto del prodotto: l'etichetta adesiva che finisce sui pezzi smontati.

## Obiettivi

- Riempire lo spazio sotto l'etichetta stampata con un video in loop (~8 s) fatto in Blender.
- Tre scene: ammortizzatore (etichetta avvolta per lungo sull'asta cromata), portiera (etichetta che segue la curva
  della lamiera), cerchione in lega (etichetta sul canale interno o su una razza).
- Il video si confonde con la pagina: sfondo identico a `--ground` (#eef0ee), nessun bordo visibile.

## Non obiettivi

- Non si tocca l'animazione HTML dell'etichetta che si stampa: resta com'è, sopra.
- Nessun pezzo nuovo da modellare: si usano gli script esistenti in `assets-src/blender/`.
- Niente lettore video con comandi, niente audio.

## Anti-obiettivi (fallimento anche se "funziona")

- Pagina più lenta: il video non deve peggiorare LCP (l'H1) né spostare il layout (CLS). Peso < 2 MB.
- Sfondo che non combacia: un rettangolo di grigio diverso attorno al video.
- Un'etichetta sbagliata per il pezzo (es. «Faro anteriore sinistro» sull'ammortizzatore).
- Semaforo Yoast che peggiora sulla pagina.

## Vincoli

- Blender 5.3 in `/Applications/Blender.app`; gli script dei pezzi espongono `build()` e usano `common.py`
  (Cycles, luci da studio, view transform Khronos PBR Neutral).
- Niente ffmpeg di sistema: la codifica la fa Blender (FFMPEG integrato).
- robots.txt lascia leggere solo `/`, `/scopri`, `/news`, `/app`, `/llms.txt`, `/_next/`, `/renders/`: i file
  vanno in `public/renders/`.
- Il sito online viene da `main` (`src/app/gestionale-autodemolizioni/`).
- Safari/iPhone: MP4 H.264 (la trasparenza nei video non è affidabile, quindi sfondo pieno).

## Approcci considerati

- **A. Impaginazione** (etichetta più grande/centrata o bottoni a destra): veloce, ma il sito non diventa più vivo
  e i bottoni lontani dal titolo rendono meno.
- **B. Animazione CSS con i PNG esistenti**: leggera e nitida, ma piatta; sull'asta tonda l'etichetta sembra
  appoggiata, non avvolta.
- **C. Video Blender (scelto da Alessandro)**: l'unico che mostra l'adesivo che segue davvero la forma del pezzo;
  i pezzi e il materiale etichetta esistono già.

## Decisioni prese

- Video sotto l'etichetta stampata, nella colonna destra dell'apertura.
- Un'etichetta diversa per ogni pezzo, nello stile dell'etichetta HTML del sito (`EtichettaStampata` in
  `parti.tsx`): codice e nome del pezzo giusti (es. R-000418 «Ammortizzatore anteriore destro»). Le texture si
  ricavano dall'etichetta vera del sito.
- Sul telefono il video sta sotto i bottoni (non sopra il titolo) e si carica solo quando entra nello schermo.
- `prefers-reduced-motion`: solo l'immagine ferma (poster).
- Video decorativo: `aria-hidden`, `muted`, `playsinline`, `loop`, larghezza/altezza fissate.
- Prima del video intero, un fotogramma di prova dell'etichetta sull'asta da mostrare ad Alessandro.
- Controllo Yoast (`yoast_check.py`) sulla pagina a fine lavoro.

## Lasciato a chi costruisce

- Tecnica dell'incollaggio (es. piano suddiviso + Shrinkwrap con influenza animata, piccola pressione finale).
- Inquadrature, durata esatta di ogni scena, passaggio da un pezzo all'altro (purché il loop sia senza stacco).
- Campioni Cycles / risoluzione per stare in ~1 ora di render e < 2 MB.
- Come ottenere lo sfondo esatto (#eef0ee) dopo la gestione colore (es. fotogrammi trasparenti composti su
  sfondo pieno nel sequencer con view transform Standard), verificato sul colore dei pixel.
