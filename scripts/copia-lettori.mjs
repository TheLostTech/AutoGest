// Dopo npm install: copia in public/ i lettori in WebAssembly, così il gestionale li serve da sé
// (funzionano senza CDN esterni e nessuna foto esce dal telefono).
// - ZXing: codici a barre e QR (Scansione, Acquisisci documenti)
// - Tesseract: testo e fascia MRZ dei documenti d'identità (Acquisisci documenti). Solo i motori «lstm»
//   (uno per tipo di processore, il browser ne scarica uno) e l'italiano «best_int», il più piccolo.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const radice = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const pub = path.join(radice, "public");
const pkg = (nome) => path.join(radice, "node_modules", nome);
const copia = (da, a) => {
  fs.mkdirSync(path.dirname(a), { recursive: true });
  fs.copyFileSync(da, a);
};

copia(path.join(pkg("zxing-wasm"), "dist/reader/zxing_reader.wasm"), path.join(pub, "zxing/zxing_reader.wasm"));

const tess = path.join(pub, "tesseract");
copia(path.join(pkg("tesseract.js"), "dist/worker.min.js"), path.join(tess, "worker.min.js"));
for (const f of ["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"]) {
  copia(path.join(pkg("tesseract.js-core"), f), path.join(tess, f));
}
copia(path.join(pkg("@tesseract.js-data/ita"), "4.0.0_best_int/ita.traineddata.gz"), path.join(tess, "ita.traineddata.gz"));

// pdf.js (versione «legacy», va anche sugli iPhone non aggiornati): disegna le pagine dei PDF della pratica nel visore
// del gestionale, così si aprono con un tasto per chiudere anche nell'app dalla schermata Home e in quella Android
copia(path.join(pkg("pdfjs-dist"), "legacy/build/pdf.worker.min.mjs"), path.join(pub, "pdfjs/pdf.worker.min.mjs"));
