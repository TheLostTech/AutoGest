// Icone dell'app installata dal sito (iPhone dalla schermata Home, Chrome su Android/computer).
// Stesso marchio dell'icona dell'APK (android/app/src/main/res/drawable/ic_launcher_foreground.xml):
// P grigia e blocco giallo su fondo blu, disegnati in un quadrato di 108.
// Si rifanno con: node scripts/icone-app.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const marchio = `
  <path fill="#C3C8D0" fill-rule="evenodd" d="M35,30 H56 A14,14 0 0 1 56,58 H46 V78 H35 Z M46,40 V48 H56 A4,4 0 0 0 56,40 Z"/>
  <path fill="#F4B500" d="M60,64 H73 V78 H60 Z"/>`;

// "piena": fondo blu fino ai bordi, il marchio occupa la parte centrale (come la vede Android).
// iPhone arrotonda da solo gli angoli: l'icona deve essere quadrata e senza trasparenze.
const piena = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="18 18 72 72"><rect x="0" y="0" width="108" height="108" fill="#1240a8"/>${marchio}</svg>`;
// "maskable": tutto il quadrato di 108, così il marchio resta nella zona sicura qualunque forma usi il telefono
const mascherabile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><rect width="108" height="108" fill="#1240a8"/>${marchio}</svg>`;

const uscite = [
  [piena, 180, "src/app/apple-icon.png"],
  [piena, 192, "public/icone/app-192.png"],
  [piena, 512, "public/icone/app-512.png"],
  [mascherabile, 512, "public/icone/app-maskable-512.png"],
  // Icona dell'app iPhone (ios/): una sola da 1024, Xcode ricava le altre
  [piena, 1024, "ios/Piazzale/Assets.xcassets/AppIcon.appiconset/icona-1024.png"],
];

mkdirSync("public/icone", { recursive: true });
for (const [svg, lato, file] of uscite) {
  // Disegnata a 4 volte la misura e poi ridotta, per bordi puliti
  await sharp(Buffer.from(svg), { density: lato * 4 })
    .resize(lato, lato)
    .flatten({ background: "#1240a8" })
    .png()
    .toFile(file);
  console.log(file, `${lato}×${lato}`);
}
