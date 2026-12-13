// I dati delle etichette disegnate sulla presentazione: quella dell'apertura e quelle dei pezzi del video.

export type DatiEtichetta = { id: string; categoria: string; nome: string; da: string; pratica: string; stato: string; posto: string };

const DA = "V-000118 · Grande Punto · GH 482 KL";
const PRATICA = "CR-2026/0381";

export const ETICHETTA_FARO: DatiEtichetta = {
  id: "R-000417",
  categoria: "Ottica",
  nome: "Faro anteriore sinistro",
  da: DA,
  pratica: PRATICA,
  stato: "B · Buono · Anteriore sx",
  posto: "3/T03-104-B-1",
};

// Le etichette dei pezzi del video dell'apertura (assets-src/blender/video-etichetta.py), una per pezzo.
export const ETICHETTE_VIDEO = {
  "ammortizzatore-post": { id: "R-000418", categoria: "Sospensioni", nome: "Ammortizzatore posteriore destro", da: DA, pratica: PRATICA, stato: "B · Buono · Posteriore dx", posto: "3/T05-112-A-2" },
  porta: { id: "R-000419", categoria: "Carrozzeria", nome: "Porta anteriore sinistra", da: DA, pratica: PRATICA, stato: "B · Buono · Anteriore sx", posto: "4/T01-201-A-1" },
  cerchio: { id: "R-000420", categoria: "Ruote", nome: "Cerchio in lega 16\"", da: DA, pratica: PRATICA, stato: "A · Ottimo · Anteriore dx", posto: "2/T02-033-C-1" },
} satisfies Record<string, DatiEtichetta>;
