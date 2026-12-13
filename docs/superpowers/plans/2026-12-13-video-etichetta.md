# Video dell'etichetta sui pezzi — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sotto l'etichetta stampata dell'apertura di `/gestionale-autodemolizioni`, un video Blender in loop
(~8 s) in cui un'etichetta Piazzale si incolla su ammortizzatore, portiera e cerchione.

**Architecture:** Le texture delle etichette si fotografano dal componente React vero (`EtichettaStampata`) con
Chrome headless. Uno script Blender carica i tre pezzi dai loro `build()`, anima l'etichetta come maglia che passa
da piatta ad aderente alla superficie (shape key campionate), e rende fotogrammi RGBA. Python+PIL li compone sul
grigio della pagina; Blender li codifica in MP4 H.264. La pagina mostra il video in una cella della griglia
dell'apertura.

**Tech Stack:** Blender 5.3 (Cycles, VSE/FFMPEG integrato), Python 3 + Pillow 12, Next.js (App Router, versione del
repo: leggere `node_modules/next/dist/docs/` prima di toccare codice Next), Tailwind, Chrome headless.

**Spec:** `docs/superpowers/specs/2026-12-13-video-etichetta-design.md`

## Global Constraints

- Ramo `video-etichetta` (worktree `.claude/worktrees/video-etichetta`, disco esterno). Niente push/merge senza ok.
- Sfondo del video = `--ground` `#eef0ee` = (238, 240, 238).
- Peso MP4 < 2 MB. 960×720, 24 fps, 192 fotogrammi (8 s), 3 scene da 64 fotogrammi.
- File pubblici solo in `public/renders/`: `video-etichetta.mp4`, `video-etichetta.webp` (poster, fotogramma 0),
  `video-etichetta-ferma.webp` (immagine ferma: fotogramma 52, etichetta incollata sull'ammortizzatore).
- Etichetta in scala reale 100×50 mm sul pezzo.
- Video decorativo: `aria-hidden`, `muted`, `loop`, `playsInline`, dimensioni fisse (niente CLS).
- `prefers-reduced-motion: reduce` → solo `video-etichetta-ferma.webp`, nessun video scaricato.
- L'animazione HTML dell'etichetta che si stampa non cambia.
- Gli script dei pezzi esistenti non cambiano comportamento (i render del catalogo restano identici).
- Blender: `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python <script>`.

## Review Focus

1. **iPhone in Risparmio energetico**: l'autoplay è bloccato e Safari mostra un tasto play sopra il video. Atteso:
   se `play()` viene rifiutato si vede l'immagine ferma, niente tasto. → test in Task 5, passo 4.
2. **Colore del fondo del video diverso dalla pagina** (decodifica H.264, gamma colori del browser). Atteso: nessun
   rettangolo visibile. → bordi sfumati sempre (maschera CSS) + campionamento canvas in Task 5, passo 5.
3. **Animazioni ridotte**: atteso nessun download del video, solo immagine ferma. → Task 5, passo 4.
4. **Connessione lenta / video non ancora caricato**: atteso poster al suo posto, nessuno spostamento della pagina.
   → Task 5, passo 5 (CLS).
5. **Video fuori schermo o scheda nascosta**: atteso pausa (batteria del telefono). → Task 5, passo 4.

---

### Task 1: Etichette dei tre pezzi dal componente del sito

**Files:**
- Modify: `src/app/gestionale-autodemolizioni/parti.tsx` (`EtichettaStampata` prende i dati come prop)
- Create: `src/app/etichetta-video/page.tsx` (pagina solo per lo sviluppo, `notFound()` in produzione)
- Create: `scripts/etichette-video.sh`
- Create: `assets-src/blender/etichette/{ammortizzatore-post,porta,cerchio}.png`

**Interfaces:**
- Produces: `type DatiEtichetta = { id: string; categoria: string; nome: string; da: string; pratica: string; stato: string; posto: string }`,
  `EtichettaStampata({ dati = ETICHETTA_FARO }: { dati?: DatiEtichetta })`, `ETICHETTE_VIDEO: Record<"ammortizzatore-post" | "porta" | "cerchio", DatiEtichetta>` in `parti.tsx`.
- Produces: PNG RGBA ritagliati sull'etichetta, larghezza 920 px (460 CSS px a 2×), in `assets-src/blender/etichette/`.

- [ ] **Step 1:** In `parti.tsx` sposta i valori attuali in `ETICHETTA_FARO` (R-000417, Ottica, Faro anteriore sinistro, V-000118 · Grande Punto · GH 482 KL, CR-2026/0381, B · Buono · Anteriore sx, 3/T03-104-B-1) e aggiungi `ETICHETTE_VIDEO`:
  - `ammortizzatore-post`: R-000418 · Sospensioni · Ammortizzatore posteriore destro · stessa provenienza e pratica · B · Buono · Posteriore dx · 3/T05-112-A-2
  - `porta`: R-000419 · Carrozzeria · Porta anteriore sinistra · stessa provenienza e pratica · B · Buono · Anteriore sx · 4/T01-201-A-1
  - `cerchio`: R-000420 · Ruote · Cerchio in lega 16" · stessa provenienza e pratica · A · Ottimo · Anteriore dx · 2/T02-033-C-1

  QR e codice a barre usano `dati.id`.
- [ ] **Step 2:** `src/app/etichetta-video/page.tsx`: con `?pezzo=<chiave>` mostra solo `<EtichettaStampata dati={ETICHETTE_VIDEO[pezzo]} />`, larga 460 px, su fondo trasparente, senza animazione di stampa (la classe `scopri-uscita` non va usata). In produzione `notFound()`. Il percorso è già escluso da robots.txt (`disallow: ["/"]`).
- [ ] **Step 3:** `scripts/etichette-video.sh` avvia Chrome headless (`--headless --hide-scrollbars --force-device-scale-factor=2 --default-background-color=00000000 --window-size=500,300 --screenshot=...`) su `http://localhost:$PORTA/etichetta-video?pezzo=...` per i tre pezzi, poi ritaglia i pixel trasparenti con Pillow (`Image.getbbox()` sul canale alpha).
- [ ] **Step 4:** Avvia `next dev` su una porta libera con `DATI_DIR` separato (vedi memoria «Prove su dati separati»), esegui lo script.
  Atteso: 3 PNG larghi 920 px ±4, rapporto larghezza/altezza tra 1.9 e 2.1, testo leggibile aprendoli.
- [ ] **Step 5:** Apri `/gestionale-autodemolizioni`: l'etichetta dell'apertura è identica a prima (R-000417, Faro anteriore sinistro). `npx tsc --noEmit` e `npm run lint` puliti.
- [ ] **Step 6: Commit** — `Etichette dei pezzi per il video, fotografate dal componente del sito`

### Task 2: Calcolo dell'incollaggio, puro Python e con test

**Files:**
- Create: `assets-src/blender/incolla.py` (niente `bpy`: importabile da Python normale)
- Test: `assets-src/blender/test_incolla.py`

**Interfaces:**
- Produces: `avanzamento(u: float, t: float, fronte: float = 0.25) -> float` — quanto è incollato (0..1) il punto
  della maglia a coordinata lungo l'etichetta `u` (0 = bordo che tocca per primo, 1 = bordo opposto) al tempo
  normalizzato `t` (0..1) della fase di incollaggio. Fronte morbido largo `fronte`, con `smoothstep`.
- Produces: `mescola(piatta: tuple, incollata: tuple, a: float) -> tuple` — interpolazione lineare di punti 3D.

- [ ] **Step 1: Test che falliscono** (`python3 -m unittest assets-src/blender/test_incolla.py`):
  - `avanzamento(u, 0) == 0` per u in {0, 0.5, 1}; `avanzamento(u, 1) == 1` per gli stessi u
  - monotona in t: per u = 0.3, valori a t = 0, 0.1 … 1 non decrescenti
  - a t = 0.5: `avanzamento(0, 0.5) > avanzamento(1, 0.5)` (si incolla da un bordo all'altro)
  - `mescola((0,0,0), (2,4,6), 0.5) == (1,2,3)`
- [ ] **Step 2:** Eseguili. Atteso: FAIL (modulo mancante).
- [ ] **Step 3:** Implementa: `avanzamento = smoothstep(0, 1, (t * (1 + fronte) - u * 1) / fronte)` limitato a 0..1 (deve dare esattamente 0 a t=0 e 1 a t=1 per ogni u).
- [ ] **Step 4:** Esegui. Atteso: PASS.
- [ ] **Step 5: Commit** — `Video etichetta: calcolo dell'incollaggio con test`

### Task 3: Scena Blender e fotogramma di prova

**Files:**
- Modify: `assets-src/blender/common.py` — estrai da `shoot()` senza cambiarne il comportamento:
  `studio_lights(objs, key=1.0) -> list[Object]` e `frame_camera(objs, az, el, lens, fill, res, center=(0.5, 0.5)) -> Object`; `shoot()` li chiama.
- Modify: `assets-src/blender/ammortizzatore-post.py` — `build(label=True)`; con `label=False` niente etichetta bianca.
- Create: `assets-src/blender/video-etichetta.py`
- Modify: `.gitignore` — `assets-src/blender/video-out/`

**Interfaces:**
- Consumes: `avanzamento`, `mescola` (Task 2); PNG delle etichette (Task 1); `build()` di `ammortizzatore-post.py`, `porta.py`, `cerchio.py`.
- Produces: fotogrammi RGBA `assets-src/blender/video-out/f_####.png` (1..192), 960×720.
- Variabili d'ambiente: `QUICK=1` (480×360, 16 campioni), `FRAMES="40"` o `"1-192"` (default tutti).

- [ ] **Step 1:** Prima del refactor rendi `QUICK=1 Blender -b --factory-startup --python assets-src/blender/ammortizzatore-post.py` e copia il PNG nello scratchpad. Fai il refactor di `common.py` e di `build(label=True)`, rendi di nuovo. Atteso: differenza massima per pixel ≤ 2 (Pillow `ImageChops.difference(...).getextrema()`). Poi `git checkout public/renders/ammortizzatore-post.png public/renders/ammortizzatore-post.png.json`.
- [ ] **Step 2:** In `video-etichetta.py`: ogni pezzo nella sua collezione con luci (`studio_lights`) e camera (`frame_camera`, fill 0.70 per lasciare spazio all'arrivo dell'etichetta). La camera giusta si attiva con i marker della timeline (frame 1, 65, 129). `hide_render` della collezione è animato per mostrarla solo nella sua scena. Ombra a terra con shadow catcher come in `shoot()`, `film_transparent = True`.
- [ ] **Step 3:** Dove si incolla, in scala 100×50 mm (unità dei pezzi dalla bounding box; ammortizzatore 1 unità = 10 cm):
  - ammortizzatore: per lungo sul corpo (raggio 0.25, z 1.25 → 2.25 prima della posa a terra), lato verso la camera
  - porta: sulla lamiera esterna, sotto la linea di carattere, verso il bordo posteriore
  - cerchio: sul canale interno visibile tra due razze, o sulla faccia di una razza se il canale non si vede dalla camera

  Etichetta = griglia 48×24 con UV 0..1 e materiale `C.mat_label` sul PNG (alpha → trasparenza). Posizione incollata di ogni vertice: punto più vicino sul pezzo (`mathutils.bvhtree.BVHTree.FromObject`, `find_nearest`) partendo dalla posa piatta tangente, più `normale × 0.0015` unità ammortizzatore (scalata per gli altri pezzi).
- [ ] **Step 4:** Animazione per scena (64 fotogrammi, f locale): 0–12 il pezzo entra da destra in orizzontale rispetto alla camera (ease-out); 12–20 l'etichetta piatta scende verso il pezzo; 20–40 si incolla (`avanzamento(u, (f-20)/20)`, shape key campionate ogni 2 fotogrammi con valori a tenda); 40–44 piccola pressione (scala 1.0 → 0.985 → 1.0 lungo la normale); 44–52 ferma; 52–64 il pezzo esce a sinistra con l'etichetta. Il fotogramma 1 e il 192 hanno la scena vuota: il loop non ha stacchi.
- [ ] **Step 5:** Rendi `QUICK=1 FRAMES=44`. Atteso: etichetta leggibile e aderente al corpo dell'ammortizzatore, senza compenetrazioni né spazi. Fai vedere l'immagine ad Alessandro e aspetta il suo ok prima di andare avanti (rifai i passi 3–4 se serve).
- [ ] **Step 6:** Rendi anche `QUICK=1 FRAMES=108` (porta) e `FRAMES=172` (cerchio), stesso controllo, mostrali.
- [ ] **Step 7: Commit** — `Video etichetta: scena Blender con i tre pezzi`

### Task 4: Render completo, composizione e codifica

**Files:**
- Create: `scripts/video-etichetta-componi.py` (Python 3 + Pillow)
- Create: `assets-src/blender/video-codifica.py` (Blender)
- Create: `public/renders/video-etichetta.mp4`, `video-etichetta.webp`, `video-etichetta-ferma.webp`, `video-etichetta.mp4.json`

**Interfaces:**
- Consumes: `assets-src/blender/video-out/f_####.png` (Task 3).
- Produces: i tre file pubblici delle Global Constraints.

- [ ] **Step 1:** Render completo in sottofondo (`run_in_background`), 960×720, 64 campioni + denoise. Atteso: 192 PNG; tempo registrato nel log.
- [ ] **Step 2:** `video-etichetta-componi.py`: ogni fotogramma RGBA composto su (238, 240, 238) in spazio sRGB con alpha dritta (`Image.alpha_composite` su un fondo pieno), scritto come RGB in `video-out/rgb/`; poster = fotogramma 1 → `video-etichetta.webp`, ferma = fotogramma 52 → `video-etichetta-ferma.webp` (WebP qualità 82, 960×720).
  Verifica: pixel (2, 2) di ogni RGB == (238, 240, 238).
- [ ] **Step 3:** `video-codifica.py`: sequencer con la sequenza RGB, view transform `Standard`, look `None`, FFMPEG → MPEG-4/H.264, `constant_rate_factor` da `MEDIUM` in giù finché il file è < 2 MB, GOP 24, niente audio, 24 fps. Scrive il `.json` accanto come per i render.
  Atteso: `ls -l public/renders/video-etichetta.mp4` < 2 000 000 byte.
- [ ] **Step 4: Commit** — `Video etichetta: render, poster e MP4`

### Task 5: Il video sulla pagina

**Files:**
- Modify: `src/app/gestionale-autodemolizioni/page.tsx` (griglia dell'apertura)
- Modify: `src/app/gestionale-autodemolizioni/parti.tsx` (`VideoEtichetta`)
- Modify: `src/app/gestionale-autodemolizioni/scopri.css`

**Interfaces:**
- Consumes: file pubblici del Task 4.
- Produces: `VideoEtichetta(): JSX.Element` in `parti.tsx`.

- [ ] **Step 1:** Griglia dell'apertura con aree: telefono `"etichetta" "testo" "video"`; da `md` `"testo etichetta" "testo video"` (colonne invariate). Il testo resta l'H1 e l'LCP.
- [ ] **Step 2:** `VideoEtichetta`: contenitore `aspect-ratio: 4 / 3`, larghezza come l'etichetta (max 460 px), bordi sfumati con `mask-image` (sfuma il 6% su ogni lato). Con `prefers-reduced-motion: reduce` solo `<img src="/renders/video-etichetta-ferma.webp" alt="" width=960 height=720>`. Altrimenti `<video muted loop playsInline preload="none" poster="/renders/video-etichetta.webp" aria-hidden>` con `<source type="video/mp4">`. Con IntersectionObserver: entra nello schermo → `preload` auto e `play()` dopo 2300 ms dal caricamento della pagina (fine della stampa); esce → `pause()`. Se `play()` viene rifiutato → mostra l'immagine ferma.
- [ ] **Step 3:** `npx tsc --noEmit`, `npm run lint`. Atteso: puliti.
- [ ] **Step 4:** Nel browser integrato su `next dev` (porta libera, `DATI_DIR` separato), 1440×900:
  - il video parte dopo la stampa ed è sotto l'etichetta; nessun errore in console
  - scrollato fuori schermo: `video.paused === true`
  - emulando reduced motion (`matchMedia` stub o media emulation): c'è solo l'`<img>`, nessuna richiesta di rete a `.mp4`
  - con `HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("NotAllowedError"))` prima del caricamento: si vede l'immagine ferma
- [ ] **Step 5:** Fondo: disegna il video su un canvas (`drawImage`, `getImageData`) in 3 punti di fondo e confronta con il colore della pagina. Atteso: differenza ≤ 3 per canale (la maschera nasconde il resto). CLS: `PerformanceObserver` `layout-shift` somma < 0.02. Vista telefono (375×812): ordine etichetta → testo → video.
- [ ] **Step 6:** Screenshot desktop e telefono da mostrare ad Alessandro. Chiedi di provarlo sul suo iPhone (Safari, anche in Risparmio energetico).
- [ ] **Step 7: Commit** — `Landing: video dell'etichetta che si incolla sui pezzi sotto l'etichetta stampata`

### Task 6: Controllo SEO e chiusura

- [ ] **Step 1:** `python3 ~/AI-Memory/skills/seo-yoast/scripts/yoast_check.py` sulla pagina locale (vedi `~/AI-Memory/skills/seo-yoast/SKILL.md` per gli argomenti). Atteso: semaforo SEO e leggibilità verdi come prima, nessun ❌ in tecnica e GEO.
- [ ] **Step 2:** Aggiorna la memoria del progetto (ramo, commit, stato: non in main) e chiedi ad Alessandro se unire in `main` / pubblicare.
