// Disegna le immagini dei social di Piazzale (profilo, copertina Facebook, primi post) nella cartella social/.
// Usa il Chrome installato e playwright-core del manuale:  cd scripts/manuale && npm install  (una volta)
// Uso:  node scripts/social/disegna.js
//       node scripts/social/disegna.js --mio   stesse immagini con il marchio MioPiazzale, in social/piano/ (gli originali restano)
// I caratteri (Barlow e Barlow Condensed) arrivano da Google Fonts: serve la rete.

const path = require("path");
const fs = require("fs");
const radice = path.resolve(__dirname, "../..");
const { chromium } = require(path.join(radice, "scripts/manuale/node_modules/playwright-core"));
const QRCode = require(path.join(radice, "node_modules/qrcode"));
const JSBARCODE = fs.readFileSync(path.join(radice, "node_modules/jsbarcode/dist/JsBarcode.all.min.js"), "utf8");
const MIO = process.argv.includes("--mio");
const ARGS = process.argv.slice(2).filter((a) => a !== "--mio");
const OUT = path.join(radice, MIO ? "social/piano" : "social");
const NOME = MIO ? "MioPiazzale" : "Piazzale";

const C = {
  ground: "#eef0ee",
  label: "#ffffff",
  ink: "#111418",
  ink2: "#454c55",
  ink3: "#6b727b",
  hair: "#c6cbd0",
  band: "#1240a8",
  deep: "#0b2d7a",
  tint: "#e3e9f7",
  giallo: "#F4B500",
  grigio: "#C3C8D0",
  ok: "#17763a",
  okBg: "#dcf1e3",
};

const BASE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@600;700;800&display=block');
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%}
body{font-family:'Barlow',sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased}
.c{font-family:'Barlow Condensed',sans-serif}
.logo{font-family:'Barlow Condensed',sans-serif;font-weight:800;text-transform:uppercase;letter-spacing:.02em;line-height:1;white-space:nowrap}
.logo .p{color:${C.grigio}} .logo .s{font-size:.76em} .logo .a{color:${C.giallo};font-size:.76em}
.logo.scuro .p{color:#8a929c}
.logo .m{color:#fff} .logo.scuro .m{color:${C.deep}}
.firma{font-family:'Barlow Condensed',sans-serif;font-weight:700;letter-spacing:.14em;text-transform:uppercase;display:flex;align-items:center;gap:.55em}
.firma i{display:inline-flex;gap:.16em;height:1.15em}
.firma i b{width:.2em;height:100%;background:currentColor;opacity:.55}
.firma i b:last-child{background:${C.giallo};opacity:1}
.targa{display:inline-flex;align-items:stretch;background:#fff;border:.06em solid ${C.ink};border-radius:.12em;overflow:hidden;font-family:'Barlow Condensed',sans-serif;font-weight:700;line-height:1}
.targa .eu{background:${C.band};width:.62em;display:flex;align-items:flex-end;justify-content:center;color:#fff;font-size:.34em;padding-bottom:.25em;font-weight:700}
.targa .n{padding:.12em .42em .1em;letter-spacing:.06em}
.etichetta{background:#fff;border:2px solid ${C.ink};border-radius:10px;display:grid;grid-template-columns:auto 1fr;gap:28px;padding:30px 34px;box-shadow:0 30px 60px -30px rgba(17,20,24,.45)}
`;

const logo = (px, cls = "") =>
  `<span class="logo ${cls}" style="font-size:${px}px">${MIO ? `<span class="m">M<span class="s">io</span></span>` : ""}<span class="p">P<span class="s">iazz</span></span><span class="a">ale</span></span>`;
const firma = (px, colore) =>
  `<span class="firma" style="font-size:${px}px;color:${colore}"><i><b></b><b></b><b></b></i><span><span style="text-transform:none;letter-spacing:.02em;font-weight:600">by</span> Lostar Technology</span></span>`;
const targa = (px, n) => `<span class="targa" style="font-size:${px}px"><span class="eu">I</span><span class="n">${n}</span></span>`;

async function etichetta(scala = 1) {
  const qr = await QRCode.toString("https://miopiazzale.it", { type: "svg", margin: 0, color: { dark: C.ink, light: "#0000" } });
  const s = (v) => Math.round(v * scala);
  return `
  <div class="etichetta" style="width:${s(760)}px;padding:${s(30)}px ${s(34)}px;gap:${s(28)}px">
    <div style="width:${s(220)}px;height:${s(220)}px">${qr.replace("<svg", `<svg width="${s(220)}" height="${s(220)}"`)}</div>
    <div style="display:flex;flex-direction:column;justify-content:space-between;min-width:0">
      <div>
        <div class="c" style="font-weight:800;font-size:${s(64)}px;line-height:.95;letter-spacing:.01em">R-000417</div>
        <div style="font-weight:600;font-size:${s(25)}px;line-height:1.2;margin-top:${s(10)}px">Faro anteriore sinistro<br>Fiat Grande Punto 2005–2012</div>
        <div class="c" style="font-weight:600;font-size:${s(21)}px;color:${C.ink3};margin-top:${s(8)}px;letter-spacing:.04em">V-000118 · GH 482 KL · USATO B</div>
      </div>
      <svg class="bc" data-v="R-000417" style="width:100%;height:${s(62)}px;margin-top:${s(14)}px"></svg>
    </div>
  </div>`;
}

const pagina = (w, h, sfondo, corpo) => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}
body{width:${w}px;height:${h}px;background:${sfondo};overflow:hidden;position:relative}</style></head>
<body>${corpo}<script>${JSBARCODE}</script><script>
document.querySelectorAll('svg.bc').forEach(s=>JsBarcode(s,s.dataset.v,{format:'CODE128',displayValue:false,margin:0,height:100,width:3,lineColor:'${C.ink}',background:'transparent'}));
document.querySelectorAll('svg.bc').forEach(s=>{s.setAttribute('preserveAspectRatio','none')});
</script></body></html>`;

// Post 1080×1350 (4:5, va bene su Instagram e Facebook)
const W = 1080, H = 1350;
const piede = (colore, logoCls = "") => `
  <div style="position:absolute;left:84px;right:84px;bottom:70px;display:flex;justify-content:space-between;align-items:center">
    ${logo(54, logoCls)}
    <span class="c" style="font-weight:700;font-size:34px;letter-spacing:.04em;color:${colore}">miopiazzale.it</span>
  </div>`;
const titolo = (testo, px, colore = C.ink) =>
  `<h1 class="c" style="font-weight:800;font-size:${px}px;line-height:.96;letter-spacing:-.005em;color:${colore};text-wrap:balance">${testo}</h1>`;
const sotto = (testo, colore = C.ink2, px = 36) =>
  `<p style="font-size:${px}px;line-height:1.35;color:${colore};margin-top:30px;max-width:31ch;text-wrap:pretty">${testo}</p>`;
const occhiello = (testo, colore, sfondo) =>
  `<span class="c" style="display:inline-block;font-weight:700;font-size:28px;letter-spacing:.14em;text-transform:uppercase;color:${colore};background:${sfondo};padding:10px 18px 8px;border-radius:6px;margin-bottom:34px">${testo}</span>`;

async function immagini() {
  const et = await etichetta(1);
  const etPiccola = await etichetta(0.66);
  return [
    {
      nome: "profilo",
      w: 1080, h: 1080, sfondo: C.deep,
      corpo: `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">${logo(MIO ? 196 : 272)}</div>`,
    },
    {
      nome: "copertina-facebook",
      w: 1640, h: 624, sfondo: C.ground,
      corpo: `
      <div style="position:absolute;inset:0;background:linear-gradient(90deg,${C.ground} 0 54%,${C.tint} 54% 100%)"></div>
      <div style="position:absolute;left:236px;top:120px;width:640px">
        ${titolo("Lavori in piazzale. Le carte si fanno da sole.", 88)}
        <p style="font-size:28px;line-height:1.35;color:${C.ink2};margin-top:22px">Il gestionale per autodemolizioni · miopiazzale.it</p>
      </div>
      <div style="position:absolute;left:905px;top:190px;transform:rotate(-2.5deg)">${etPiccola}</div>`,
    },
    {
      nome: "post-1-lancio",
      w: W, h: H, sfondo: C.band,
      corpo: `
      <div style="position:absolute;left:84px;top:96px">${logo(150)}</div>
      <div style="position:absolute;left:84px;right:84px;top:420px">
        ${titolo("Lavori in piazzale. Le carte si fanno da sole.", 128, "#fff")}
        ${sotto("Il gestionale per autodemolizioni. A norma mentre lavori.", "#dfe6f7", 40)}
      </div>
      <div style="position:absolute;left:84px;right:84px;bottom:70px;display:flex;justify-content:space-between;align-items:center">
        ${firma(28, "#dfe6f7")}
        <span class="c" style="font-weight:700;font-size:38px;letter-spacing:.04em;color:#fff">miopiazzale.it</span>
      </div>`,
    },
    {
      nome: "post-2-targa",
      w: W, h: H, sfondo: C.ground,
      corpo: `
      <div style="position:absolute;left:84px;right:84px;top:110px">
        ${occhiello("Accettazione", C.band, C.tint)}
        ${titolo("Fotografi la targa. Al resto pensa il gestionale.", 112)}
        ${sotto("Marca, modello e telaio si compilano da soli. E parte il conto dei giorni per la bonifica.")}
      </div>
      <div style="position:absolute;left:84px;right:84px;top:770px;background:#fff;border:2px solid ${C.hair};border-radius:18px;padding:40px 44px">
        <div style="display:flex;align-items:center;gap:30px">${targa(92, "GH 482 KL")}
          <span class="c" style="font-weight:700;font-size:30px;color:${C.ok};background:${C.okBg};padding:8px 16px 6px;border-radius:6px;letter-spacing:.06em">LETTA</span></div>
        <div style="margin-top:30px;display:grid;grid-template-columns:auto 1fr;gap:10px 30px;font-size:31px">
          <span style="color:${C.ink3}">Veicolo</span><span style="font-weight:600">Fiat Grande Punto 1.3 Multijet · 2011</span>
          <span style="color:${C.ink3}">Bonifica</span><span style="font-weight:600">entro 10 giorni lavorativi</span>
        </div>
      </div>
      ${piede(C.ink2, "scuro")}`,
    },
    {
      nome: "post-3-fir",
      w: W, h: H, sfondo: C.deep,
      corpo: `
      <div style="position:absolute;left:84px;right:84px;top:110px">
        ${occhiello("Normativa · RENTRI", C.deep, C.giallo)}
        <div class="c" style="font-weight:700;font-size:64px;line-height:1;color:${C.giallo};margin-bottom:14px">Dal</div>
        <div class="c" style="font-weight:800;font-size:300px;line-height:.82;color:#fff;letter-spacing:-.01em">16/09</div>
        <div class="c" style="font-weight:700;font-size:64px;line-height:1;color:${C.giallo};margin-top:18px">2026</div>
      </div>
      <div style="position:absolute;left:84px;right:84px;top:700px">
        ${titolo("il formulario rifiuti è solo digitale.", 104, "#fff")}
        ${sotto(`Con ${NOME} lo firmi quando passa il trasportatore. Il registro si scarica da solo.`, "#cfd9f2")}
      </div>
      <div style="position:absolute;left:84px;right:84px;bottom:70px;display:flex;justify-content:space-between;align-items:center">
        ${logo(54)}
        <span class="c" style="font-weight:700;font-size:34px;letter-spacing:.04em;color:#cfd9f2">miopiazzale.it/news</span>
      </div>`,
    },
    {
      nome: "post-4-etichetta",
      w: W, h: H, sfondo: C.ground,
      corpo: `
      <div style="position:absolute;left:84px;right:84px;top:110px">
        ${occhiello("Smontaggio", C.band, C.tint)}
        ${titolo("Foto, salva: l'etichetta è già in stampa.", 112)}
        ${sotto("Un codice solo per pezzo, con QR e codice a barre. Formato 100×50 mm.")}
      </div>
      <div style="position:absolute;left:160px;top:800px;transform:rotate(-2deg)">${et}</div>
      ${piede(C.ink2, "scuro")}`,
    },
    {
      nome: "post-5-vetrine",
      w: W, h: H, sfondo: C.ground,
      corpo: `
      <div style="position:absolute;left:84px;right:84px;top:110px">
        ${occhiello("Vendite", C.band, C.tint)}
        ${titolo("Lo stesso pezzo non si vende due volte.", 112)}
        ${sotto("Quando qualcuno lo prende, è riservato ovunque nello stesso istante.")}
      </div>
      <div style="position:absolute;left:84px;right:84px;top:780px;display:grid;grid-template-columns:repeat(3,1fr);gap:22px">
        ${["Banco", "Negozio", "eBay"].map((v, i) => `
          <div style="background:#fff;border:2px solid ${i === 0 ? C.band : C.hair};border-radius:16px;padding:30px 28px">
            <div class="c" style="font-weight:800;font-size:46px">${v}</div>
            <div class="c" style="font-weight:700;font-size:25px;letter-spacing:.08em;margin-top:14px;color:${i === 0 ? C.ok : C.ink3}">${i === 0 ? "VENDUTO" : "RISERVATO"}</div>
          </div>`).join("")}
      </div>
      <div class="c" style="position:absolute;left:84px;top:1010px;font-weight:700;font-size:30px;color:${C.ink3};letter-spacing:.04em">R-000417 · Faro anteriore sinistro Fiat Grande Punto</div>
      ${piede(C.ink2, "scuro")}`,
    },
    {
      nome: "post-6-prezzi",
      w: W, h: H, sfondo: C.ground,
      corpo: `
      <div style="position:absolute;left:84px;right:84px;top:110px">
        ${occhiello("Prezzi", C.band, C.tint)}
        ${titolo("Paghi il magazzino.<br>Il resto quando ti serve.", 108)}
      </div>
      <div style="position:absolute;left:84px;right:84px;top:560px;background:#fff;border:2px solid ${C.hair};border-radius:18px;overflow:hidden">
        ${[["Magazzino", "299,90", true], ["Pratiche", "19,90"], ["Ambiente", "49,90"], ["Banco", "49,90"]].map(([n, p, base]) => `
          <div style="display:flex;justify-content:space-between;align-items:baseline;padding:28px 40px;border-top:${base ? "none" : `2px solid ${C.hair}`};background:${base ? C.tint : "#fff"}">
            <span class="c" style="font-weight:800;font-size:${base ? 54 : 46}px">${n}${base ? `<span style="font-size:26px;letter-spacing:.1em;color:${C.band};margin-left:18px">BASE</span>` : ""}</span>
            <span class="c" style="font-weight:700;font-size:${base ? 54 : 44}px">${p} €<span style="font-size:26px;color:${C.ink3};font-weight:600"> /mese</span></span>
          </div>`).join("")}
      </div>
      <p style="position:absolute;left:84px;right:84px;top:1080px;font-size:29px;line-height:1.4;color:${C.ink2}">IVA esclusa. Online +8% sul prezzo che decidi tu, al banco niente.</p>
      ${piede(C.ink2, "scuro")}`,
    },
  ];
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  const solo = ARGS[0];
  for (const im of await immagini()) {
    if (solo && im.nome !== solo) continue;
    const page = await browser.newPage({ viewport: { width: im.w, height: im.h }, deviceScaleFactor: 1 });
    await page.setContent(pagina(im.w, im.h, im.sfondo, im.corpo), { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const file = path.join(OUT, `${im.nome}.png`);
    await page.screenshot({ path: file });
    await page.close();
    console.log("ok", path.relative(radice, file));
  }
  await browser.close();
})();
