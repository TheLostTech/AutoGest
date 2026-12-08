// Disegna i post del piano editoriale di MioPiazzale (dal 7 al 30) in social/piano/.
// Stesso stile di scripts/social/disegna.js (colori, Barlow e Barlow Condensed, 1080×1350), con il marchio MioPiazzale.
// Usa il Chrome installato e playwright-core del manuale:  cd scripts/manuale && npm install  (una volta)
// Uso:  node scripts/social/piano.js            tutti
//       node scripts/social/piano.js 17         solo i file che iniziano con «17-»
// I caratteri arrivano da Google Fonts: serve la rete.
// Ogni post sta in un riquadro che finisce sopra il piede: se il contenuto non ci sta, lo script lo scrive (TAGLIATO).

const path = require("path");
const fs = require("fs");
const radice = path.resolve(__dirname, "../..");
const { chromium } = require(path.join(radice, "scripts/manuale/node_modules/playwright-core"));
const QRCode = require(path.join(radice, "node_modules/qrcode"));
const JSBARCODE = fs.readFileSync(path.join(radice, "node_modules/jsbarcode/dist/JsBarcode.all.min.js"), "utf8");
const OUT = path.join(radice, "social/piano");

const C = {
  ground: "#eef0ee",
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
  warn: "#8a5a00",
  warnBg: "#fdf0c8",
  danger: "#b42318",
  dangerBg: "#fbe1de",
  chiaro: "#cfd9f2",
};

const BASE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@600;700;800&display=block');
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%}
body{font-family:'Barlow',sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased}
.c{font-family:'Barlow Condensed',sans-serif}
.logo{font-family:'Barlow Condensed',sans-serif;font-weight:800;text-transform:uppercase;letter-spacing:.02em;line-height:1;white-space:nowrap}
.logo .m{color:#fff} .logo .p{color:${C.grigio}} .logo .s{font-size:.76em} .logo .a{color:${C.giallo};font-size:.76em}
.logo.scuro .m{color:${C.deep}} .logo.scuro .p{color:#8a929c}
.firma{font-family:'Barlow Condensed',sans-serif;font-weight:700;letter-spacing:.14em;text-transform:uppercase;display:flex;align-items:center;gap:.55em}
.firma i{display:inline-flex;gap:.16em;height:1.15em}
.firma i b{width:.2em;height:100%;background:currentColor;opacity:.55}
.firma i b:last-child{background:${C.giallo};opacity:1}
.targa{display:inline-flex;align-items:stretch;background:#fff;border:.06em solid ${C.ink};border-radius:.12em;overflow:hidden;font-family:'Barlow Condensed',sans-serif;font-weight:700;line-height:1;white-space:nowrap}
.targa .eu{background:${C.band};width:.62em;display:flex;align-items:flex-end;justify-content:center;color:#fff;font-size:.34em;padding-bottom:.25em;font-weight:700}
.targa .n{padding:.12em .42em .1em;letter-spacing:.06em}
.etichetta{background:#fff;border:2px solid ${C.ink};border-radius:10px;display:grid;grid-template-columns:auto 1fr;box-shadow:0 30px 60px -30px rgba(17,20,24,.45)}
.riquadro{position:absolute;left:84px;right:84px;top:110px;bottom:170px;display:flex;flex-direction:column}
.card{background:#fff;border:2px solid ${C.hair};border-radius:18px}
.chip{font-family:'Barlow Condensed',sans-serif;font-weight:700;letter-spacing:.06em;text-transform:uppercase;border-radius:6px;padding:7px 14px 5px;white-space:nowrap;display:inline-block}
.riga{display:flex;align-items:center;gap:24px;padding:24px 36px;border-top:2px solid ${C.hair}}
.riga:first-child{border-top:none}
`;

// Marchio: «Mio» e «Piazz» con l'iniziale più grande, «ale» giallo come il marchio Lostar
const logo = (px, scuro = false) =>
  `<span class="logo ${scuro ? "scuro" : ""}" style="font-size:${px}px"><span class="m">M<span class="s">io</span></span><span class="p">P<span class="s">iazz</span></span><span class="a">ale</span></span>`;
const firma = (px, colore) =>
  `<span class="firma" style="font-size:${px}px;color:${colore}"><i><b></b><b></b><b></b></i><span><span style="text-transform:none;letter-spacing:.02em;font-weight:600">by</span> Lostar Technology</span></span>`;
const targa = (px, n) => `<span class="targa" style="font-size:${px}px"><span class="eu">I</span><span class="n">${n}</span></span>`;

const titolo = (testo, px, colore = C.ink) =>
  `<h1 class="c" style="font-weight:800;font-size:${px}px;line-height:.96;letter-spacing:-.005em;color:${colore};text-wrap:balance">${testo}</h1>`;
const sotto = (testo, colore = C.ink2, px = 36) =>
  `<p style="font-size:${px}px;line-height:1.35;color:${colore};margin-top:28px;max-width:32ch;text-wrap:pretty">${testo}</p>`;
const occhiello = (testo, colore, sfondo) =>
  `<div><span class="c" style="display:inline-block;font-weight:700;font-size:28px;letter-spacing:.14em;text-transform:uppercase;color:${colore};background:${sfondo};padding:10px 18px 8px;border-radius:6px;margin-bottom:34px">${testo}</span></div>`;
const nota = (testo, colore = C.ink3, px = 27) => `<p style="font-size:${px}px;line-height:1.4;color:${colore};margin-top:24px">${testo}</p>`;
const scorri = (colore) => `<span class="c" style="font-weight:700;font-size:34px;letter-spacing:.06em;color:${colore}">Scorri →</span>`;

// Tre fondi, come nel kit: chiaro (funzioni e consigli), blu scuro (normativa e date), blu (domande e dietro le quinte)
const TEMI = {
  chiaro: { sfondo: C.ground, testo: C.ink, sotto: C.ink2, occh: [C.band, C.tint], piede: C.ink2, logoScuro: true },
  norma: { sfondo: C.deep, testo: "#fff", sotto: C.chiaro, occh: [C.deep, C.giallo], piede: C.chiaro, logoScuro: false },
  blu: { sfondo: C.band, testo: "#fff", sotto: "#dfe6f7", occh: [C.deep, C.giallo], piede: "#dfe6f7", logoScuro: false },
};

const piede = (t, url = "miopiazzale.it", sinistra) => `
  <div style="position:absolute;left:84px;right:84px;bottom:70px;display:flex;justify-content:space-between;align-items:center">
    ${sinistra || logo(54, t.logoScuro)}
    <span class="c" style="font-weight:700;font-size:34px;letter-spacing:.04em;color:${t.piede}">${url}</span>
  </div>`;

// Post standard: occhiello, titolo, sottotitolo in alto; la parte visiva in fondo al riquadro
function post({ nome, tema = "chiaro", occh, tit, tpx = 108, sot, spx = 36, visual = "", url, conPiede = true, sinistra }) {
  const t = TEMI[tema];
  return {
    nome,
    sfondo: t.sfondo,
    corpo: `
    <div class="riquadro">
      <div>
        ${occh ? occhiello(occh, t.occh[0], t.occh[1]) : ""}
        ${tit ? titolo(tit, tpx, t.testo) : ""}
        ${sot ? sotto(sot, t.sotto, spx) : ""}
      </div>
      <div style="margin-top:auto;padding-top:40px">${visual}</div>
    </div>
    ${conPiede ? piede(t, url, sinistra) : ""}`,
  };
}

// Data grande come nel post del FIR: «Dal / 16/09 / 2026»
const dataGrande = (prima, data, dopo, px = 300) => `
  <div class="c" style="font-weight:700;font-size:64px;line-height:1;color:${C.giallo};margin-bottom:14px">${prima}</div>
  <div class="c" style="font-weight:800;font-size:${px}px;line-height:.82;color:#fff;letter-spacing:-.01em;white-space:nowrap">${data}</div>
  ${dopo ? `<div class="c" style="font-weight:700;font-size:64px;line-height:1;color:${C.giallo};margin-top:18px">${dopo}</div>` : ""}`;

function postData({ nome, occh, prima, data, dopo, dpx, tit, tpx = 100, sot, url }) {
  const t = TEMI.norma;
  return {
    nome,
    sfondo: t.sfondo,
    corpo: `
    <div class="riquadro">
      <div>${occhiello(occh, t.occh[0], t.occh[1])}${dataGrande(prima, data, dopo, dpx)}</div>
      <div style="margin-top:auto">${titolo(tit, tpx, "#fff")}${sot ? sotto(sot, t.sotto) : ""}</div>
    </div>
    ${piede(t, url)}`,
  };
}

// «Domanda dal piazzale»: la domanda in grande, la risposta corta su un cartellino bianco
function domanda({ nome, d, dpx = 100, risposta, rpx = 150, spiega, url = "miopiazzale.it/news" }) {
  return post({
    nome,
    tema: "blu",
    occh: "Domanda dal piazzale",
    tit: d,
    tpx: dpx,
    url,
    visual: `
      <div class="card" style="border:none;padding:44px 48px;box-shadow:0 30px 60px -30px rgba(0,0,0,.45)">
        <div class="c" style="font-weight:800;font-size:${rpx}px;line-height:.9;color:${C.band}">${risposta}</div>
        <p style="font-size:33px;line-height:1.35;color:${C.ink2};margin-top:22px;text-wrap:pretty">${spiega}</p>
      </div>`,
  });
}

// Promemoria del registro: si rifà ogni mese cambiando data e mese
const promemoria = (nome, data, mese) =>
  postData({
    nome,
    occh: "Promemoria · RENTRI",
    prima: "Entro il",
    data,
    tit: `il registro di ${mese} va al RENTRI.`,
    tpx: 104,
    sot: "Mese senza annotazioni? Non si trasmette niente.",
  });

// Diapositiva di carosello con numero di pagina
function diapositiva({ nome, tema = "norma", n, di, occh, grande, gpx = 300, tit, tpx = 104, testo, visual = "", url }) {
  const t = TEMI[tema];
  return {
    nome,
    sfondo: t.sfondo,
    corpo: `
    <div class="riquadro">
      <div style="display:flex;justify-content:space-between;align-items:flex-start">
        ${occhiello(occh, t.occh[0], t.occh[1])}
        <span class="c" style="font-weight:700;font-size:30px;letter-spacing:.08em;color:${t.sotto}">${n}/${di}</span>
      </div>
      ${grande ? `<div class="c" style="font-weight:800;font-size:${gpx}px;line-height:.85;color:${tema === "chiaro" ? C.band : "#fff"};letter-spacing:-.01em;white-space:nowrap;margin-bottom:36px">${grande}</div>` : ""}
      ${tit ? titolo(tit, tpx, t.testo) : ""}
      ${testo ? sotto(testo, t.sotto, 38) : ""}
      <div style="margin-top:auto;padding-top:30px">${visual}</div>
    </div>
    ${piede(t, url)}`,
  };
}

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

const W = 1080, H = 1350;
const migliaia = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const spunta = (colore = C.ok) =>
  `<svg width="34" height="34" viewBox="0 0 24 24" style="flex:none"><circle cx="12" cy="12" r="12" fill="${colore}"/><path d="M6.5 12.5l3.5 3.5 7.5-8" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const barra = (p, colore) =>
  `<div style="height:16px;border-radius:8px;background:${C.ground};overflow:hidden;margin-top:14px"><div style="width:${Math.round(p * 100)}%;height:100%;background:${colore};border-radius:8px"></div></div>`;

// Render 3D (PNG trasparente) messo dentro la pagina come data URI
const png = (rel) => `data:image/png;base64,${fs.readFileSync(path.join(radice, rel)).toString("base64")}`;

// Post della serie «Ricambio in 3D»: titolo, il pezzo grande al centro, un cartellino che lo lega al gestionale
function ricambio3d({ nome, img, tit, tpx = 100, info }) {
  const t = TEMI.chiaro;
  return {
    nome,
    sfondo: t.sfondo,
    corpo: `
    <div style="position:absolute;inset:0;background:radial-gradient(ellipse 62% 30% at 50% 52%, #fff 0, rgba(255,255,255,0) 100%)"></div>
    <div class="riquadro">
      <div>${occhiello("Ricambio in 3D", t.occh[0], t.occh[1])}${titolo(tit, tpx, t.testo)}</div>
      <div style="flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;margin-top:6px">
        <img src="${png(img)}" style="max-width:100%;max-height:100%;object-fit:contain">
        <span style="position:absolute;right:0;bottom:8px;font-size:20px;color:${C.ink3}">Illustrazione 3D</span>
      </div>
      <div>${info}</div>
    </div>
    ${piede(t)}`,
  };
}

async function immagini() {
  const etGrande = await etichetta(0.95);
  return [
    // 7 · Batterie: codici nuovi dal 9/12/2026
    post({
      nome: "07-batterie",
      tema: "norma",
      occh: "Normativa · Batterie",
      tit: "Dal 9 dicembre le batterie hanno codici nuovi.",
      tpx: 104,
      url: "miopiazzale.it/news",
      visual: `
      <div class="card" style="border:none;overflow:hidden">
        ${[
          ["16 06 07*", "Litio", "trazione delle elettriche e di molte ibride"],
          ["16 06 08*", "Nichel, es. NiMH", "molte ibride"],
          ["16 06 01*", "Piombo-acido", "la batteria da 12 volt"],
        ]
          .map(
            ([cod, chi, cosa]) => `
          <div class="riga" style="padding:26px 40px">
            <span class="c" style="font-weight:800;font-size:52px;width:270px;flex:none;color:${C.band}">${cod}</span>
            <span style="font-size:29px;line-height:1.25"><b>${chi}</b><br><span style="color:${C.ink3}">${cosa}</span></span>
          </div>`,
          )
          .join("")}
        <div class="riga" style="padding:26px 40px;background:${C.dangerBg}">
          <span class="c" style="font-weight:800;font-size:52px;width:270px;flex:none;color:${C.danger};text-decoration:line-through;text-decoration-thickness:4px">16 06 05</span>
          <span style="font-size:29px;line-height:1.25;color:${C.danger}"><b>Non esiste più</b></span>
        </div>
      </div>`,
    }),

    // 8 · Bonifica entro 10 giorni lavorativi: la coda «Da fare»
    post({
      nome: "08-bonifica-10-giorni",
      occh: "Bonifica",
      tit: "Dieci giorni lavorativi. Li conta lui.",
      sot: "La messa in sicurezza va fatta entro 10 giorni lavorativi dall'ingresso. Ogni veicolo ha la sua scadenza.",
      visual: `
      <div class="card" style="overflow:hidden">
        <div class="c" style="background:${C.band};color:#fff;font-weight:700;font-size:30px;letter-spacing:.1em;padding:16px 36px 14px">DA FARE · BONIFICA</div>
        ${[
          ["EK 903 RS", "Renault Clio · 2009", "Scaduta", C.danger, C.dangerBg],
          ["FP 118 ZT", "Opel Corsa · 2014", "Scade domani", C.warn, C.warnBg],
          ["GH 482 KL", "Fiat Grande Punto · 2011", "Mancano 6 giorni", C.ink2, C.ground],
        ]
          .map(
            ([tg, mod, stato, col, bg]) => `
          <div class="riga" style="justify-content:space-between">
            <div style="display:flex;align-items:center;gap:24px">${targa(46, tg)}<span style="font-size:27px;font-weight:600">${mod}</span></div>
            <span class="chip" style="font-size:25px;color:${col};background:${bg}">${stato}</span>
          </div>`,
          )
          .join("")}
      </div>`,
    }),

    // 9 · Cosa smontare (copertina del reel)
    post({
      nome: "09-cosa-smontare",
      occh: "Smontaggio",
      tit: "Smonti quello che ti manca. Te lo dice lui.",
      tpx: 104,
      visual: `
      <div class="card" style="overflow:hidden">
        <div style="display:flex;justify-content:space-between;align-items:baseline;background:${C.band};color:#fff;padding:18px 36px 16px">
          <span class="c" style="font-weight:800;font-size:40px">V-000118</span>
          <span style="font-size:27px;font-weight:600;opacity:.85">Grande Punto · GH 482 KL</span>
        </div>
        ${[
          ["Faro anteriore sx", "0 / 2", "Da recuperare", "#fff", C.band, false],
          ["Specchietto dx", "1 / 2", "Da recuperare", "#fff", C.band, false],
          ["Alternatore", "4 / 3", "Se c'è tempo", C.ink2, "#fff", true],
          ["Cerchio in lega", "11 / 4", "Pieno", C.ink3, "#fff", true],
        ]
          .map(
            ([pz, sc, st, col, bg, bordo]) => `
          <div class="riga" style="padding:20px 36px">
            <span style="font-size:30px;font-weight:600;flex:1">${pz}</span>
            <span class="c" style="font-weight:700;font-size:32px;color:${C.ink2};width:110px;text-align:right">${sc}</span>
            <span class="chip" style="font-size:24px;width:210px;text-align:center;color:${col};background:${bg};${bordo ? `border:2px ${st === "Pieno" ? "dashed" : "solid"} ${C.hair}` : ""}">${st}</span>
          </div>`,
          )
          .join("")}
        <div style="background:${C.ground};padding:14px 36px;font-size:24px;color:${C.ink3};border-top:2px solid ${C.hair}">A scaffale / scorta minima che hai deciso tu</div>
      </div>`,
    }),

    // 10 · Scaffale: ubicazione in cinque parti
    post({
      nome: "10-scaffale",
      occh: "Magazzino",
      tit: "Scansioni il pezzo, poi il ripiano. Finito.",
      sot: "Con la fotocamera del telefono o con la pistola laser.",
      visual: `
      <div class="card" style="padding:40px 44px">
        <div class="c" style="font-weight:800;font-size:132px;line-height:.9;white-space:nowrap">3/T03-104-B-1</div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-top:30px">
          ${[["Magazzino", "3"], ["Corsia", "T03"], ["Scaffale", "104"], ["Ripiano", "B"], ["Contenitore", "1"]]
            .map(
              ([n, v]) => `<div style="background:${C.tint};border-radius:10px;padding:16px 14px">
                <div class="c" style="font-weight:800;font-size:40px;color:${C.band};line-height:1">${v}</div>
                <div style="font-size:21px;font-weight:600;color:${C.ink2};margin-top:6px">${n}</div></div>`,
            )
            .join("")}
        </div>
        <div style="display:flex;align-items:center;gap:14px;margin-top:28px;font-size:29px;font-weight:600;color:${C.ok}">${spunta()} R-000417 caricato sul ripiano B</div>
      </div>`,
    }),

    // 11 · Giacenze al 31/12 per il MUD
    postData({
      nome: "11-giacenze-31-dicembre",
      occh: "Normativa · MUD",
      prima: "Al",
      data: "31/12",
      tit: "si fotografano le giacenze del MUD.",
      sot: "Veicoli da bonificare e rifiuti in piazzale: meglio averli chiari prima delle feste.",
      url: "miopiazzale.it/news",
    }),

    // 12 · Pratica di demolizione in quattro passi
    post({
      nome: "12-pratica",
      occh: "Pratiche",
      tit: "Dalla consegna alla radiazione, un passo alla volta.",
      tpx: 100,
      visual: `
      <div class="card" style="overflow:hidden">
        ${[
          ["Chi consegna e documenti", "l'elenco giusto per chi hai davanti"],
          ["Visura PRA", "con il fermo amministrativo in evidenza"],
          ["Presa in carico nel RVFU", "e certificato di rottamazione"],
          ["Radiazione", "e fascicolo del veicolo"],
        ]
          .map(
            ([t, s], i) => `
          <div class="riga" style="padding:22px 36px">
            <span class="c" style="flex:none;width:58px;height:58px;border-radius:50%;background:${C.band};color:#fff;font-weight:800;font-size:34px;display:grid;place-items:center">${i + 1}</span>
            <span style="font-size:30px;line-height:1.2"><b>${t}</b><br><span style="color:${C.ink3};font-size:26px">${s}</span></span>
          </div>`,
          )
          .join("")}
        <div style="background:${C.tint};padding:18px 36px;font-size:26px;font-weight:600;color:${C.band}">Documenti e targhe: 30 giorni dalla consegna, li conta lui.</div>
      </div>`,
    }),

    // 13 · Online solo quando è completo
    post({
      nome: "13-online-completo",
      occh: "Online",
      tit: "Va online solo quando è completo.",
      visual: `
      <div class="card" style="padding:38px 42px">
        <div style="font-size:31px;font-weight:700;line-height:1.25">Faro anteriore sinistro<br>Fiat Grande Punto 2005–2012</div>
        <div style="display:flex;align-items:baseline;gap:22px;margin-top:16px">
          <span class="c" style="font-weight:800;font-size:84px;line-height:1">129,60 €</span>
          <span style="font-size:25px;color:${C.ink3};line-height:1.3">online<br>il tuo prezzo 120,00 € + 8%</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px 24px;margin-top:28px">
          ${["Prezzo", "3 foto", "Provenienza verificata", "Compatibilità confermata"]
            .map((c) => `<div style="display:flex;align-items:center;gap:14px;font-size:28px;font-weight:600">${spunta()}${c}</div>`)
            .join("")}
        </div>
        <div style="display:flex;gap:14px;margin-top:30px">
          ${["eBay", "Negozio online"].map((v) => `<span class="chip" style="font-size:26px;color:${C.band};background:${C.tint}">● ${v}</span>`).join("")}
        </div>
      </div>`,
    }),

    // 14 · Registro rifiuti e RENTRI (modulo Ambiente)
    post({
      nome: "14-registro-ambiente",
      occh: "Ambiente",
      tit: "Il registro si scrive mentre lavori.",
      sot: "Non la sera in ufficio. La consulente vede il mese su una pagina sola.",
      visual: `
      <div class="card" style="overflow:hidden">
        ${[
          ["2", "giorni lavorativi", "per annotare carico e scarico"],
          ["M+1", "fine del mese dopo", "per trasmettere il registro al RENTRI"],
          ["FIR", "solo digitale", "dal 16 settembre 2026"],
        ]
          .map(
            ([cifra, unita, cosa]) => `
          <div class="riga" style="padding:24px 40px">
            <span class="c" style="font-weight:800;font-size:76px;line-height:1;width:190px;flex:none;color:${C.band}">${cifra}</span>
            <span style="font-size:30px;line-height:1.25"><b>${unita}</b><br><span style="color:${C.ink3}">${cosa}</span></span>
          </div>`,
          )
          .join("")}
      </div>`,
    }),

    // 15 · Carosello: le date del 2027
    diapositiva({
      nome: "15-scadenze-1",
      n: 1, di: 5,
      occh: "Calendario",
      tit: "Le date del 2027 per chi demolisce.",
      tpx: 140,
      testo: "Registro, contributo, geolocalizzazione e regolamento europeo.",
      visual: scorri(C.giallo),
    }),
    diapositiva({
      nome: "15-scadenze-2",
      n: 2, di: 5,
      occh: "Ogni mese",
      grande: "M+1",
      tit: "Registro al RENTRI entro la fine del mese dopo.",
      testo: "Se nel mese non hai annotazioni, non trasmetti niente.",
      visual: nota("RENTRI · DM 59/2023", C.chiaro),
    }),
    diapositiva({
      nome: "15-scadenze-3",
      n: 3, di: 5,
      occh: "Entro il",
      grande: "30/04",
      tit: "Contributo annuale RENTRI.",
      testo: "Si versa ogni anno, per ciascuna unità locale.",
      visual: nota("RENTRI · DM 59/2023", C.chiaro),
    }),
    diapositiva({
      nome: "15-scadenze-4",
      n: 4, di: 5,
      occh: "Dal",
      grande: "13/09/2027",
      gpx: 206,
      tit: "I dati di percorso dei mezzi nel RENTRI.",
      testo: "La geolocalizzazione, rimandata a questa data.",
      visual: nota("RENTRI · DM 59/2023", C.chiaro),
    }),
    diapositiva({
      nome: "15-scadenze-5",
      n: 5, di: 5,
      occh: "E più avanti",
      tit: "Il regolamento europeo sui veicoli fuori uso.",
      tpx: 88,
      visual: `
      <div class="card" style="border:none;overflow:hidden">
        ${[
          ["01/09/2028", "Il Reg. (UE) 2026/1738 si applica in tutta Europa"],
          ["01/09/2029", "Ricambi usati venduti, anche online, con l'etichetta dell'impianto"],
        ]
          .map(
            ([d, c]) => `<div class="riga" style="padding:28px 40px;align-items:flex-start;flex-direction:column;gap:6px">
              <span class="c" style="font-weight:800;font-size:64px;line-height:1;color:${C.band}">${d}</span>
              <span style="font-size:30px;line-height:1.3">${c}</span></div>`,
          )
          .join("")}
      </div>`,
      url: "miopiazzale.it/news",
    }),

    // 16 · Domanda: T* o *T
    domanda({
      nome: "16-domanda-causale-t",
      d: "Nel registro RENTRI si scrive T* o *T?",
      risposta: "T*",
      rpx: 190,
      spiega: "Con l'asterisco dopo la lettera: è il veicolo ricevuto da terzi. «*T» le API RENTRI lo rifiutano.",
    }),

    // 17 · Promemoria: registro di dicembre entro il 31/01
    promemoria("17-promemoria-gennaio", "31/01", "dicembre"),

    // 18 · Consiglio: il formulario si controlla quando arriva
    post({
      nome: "18-controlla-formulario",
      occh: "Consiglio pratico",
      tit: "Il formulario si controlla quando arriva. Non a fine mese.",
      tpx: 100,
      visual: `
      <div class="card" style="padding:36px 42px">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <span class="c" style="font-weight:800;font-size:40px">13 02 05*</span>
          <span style="font-size:27px;color:${C.ink3}">Olio motore esausto</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:24px">
          ${[["Formulario", "380 kg"], ["Registro", "380 kg"]]
            .map(
              ([n, v]) => `<div style="background:${C.ground};border-radius:12px;padding:20px 24px">
              <div style="font-size:25px;color:${C.ink3};font-weight:600">${n}</div>
              <div class="c" style="font-weight:800;font-size:60px;line-height:1;margin-top:6px">${v}</div></div>`,
            )
            .join("")}
        </div>
        <div style="display:flex;align-items:center;gap:14px;margin-top:24px;font-size:29px;font-weight:700;color:${C.ok}">${spunta()} Combaciano. Scarico registrato.</div>
      </div>`,
    }),

    // 19 · Banco: preventivi, documenti, resi, listini
    post({
      nome: "19-banco",
      occh: "Banco",
      tit: "Al banco, senza fogli volanti.",
      visual: `
      <div class="card" style="overflow:hidden">
        ${[
          ["Preventivo", "lo richiami quando il cliente torna e lo converti in vendita"],
          ["Scontrino o fattura", "con il codice del pezzo e la sua condizione"],
          ["Reso", "nota di credito, il pezzo torna da ricontrollare"],
          ["Listini", "per tipo di cliente, con tutti i documenti"],
        ]
          .map(
            ([t, s]) => `
          <div class="riga" style="padding:24px 40px;flex-direction:column;align-items:flex-start;gap:4px">
            <span class="c" style="font-weight:800;font-size:46px;line-height:1">${t}</span>
            <span style="font-size:28px;color:${C.ink2};line-height:1.3">${s}</span>
          </div>`,
          )
          .join("")}
      </div>
      ${nota("Modulo Banco 49,90 € al mese, IVA esclusa. Al banco sul prezzo del pezzo non aggiungiamo niente.")}`,
    }),

    // 20 · Domanda: il fermo amministrativo blocca la demolizione?
    domanda({
      nome: "20-domanda-fermo",
      d: "Con il fermo amministrativo si può demolire?",
      risposta: "Sì.",
      spiega: "Dal 2026 il fermo non blocca più la radiazione (L. 14/2026). Ma chi rottama un veicolo con il fermo non ha diritto agli incentivi.",
    }),

    // 21 · Carosello: Regolamento (UE) 2026/1738
    diapositiva({
      nome: "21-regolamento-ue-1",
      n: 1, di: 4,
      occh: "Normativa · UE",
      tit: "Il ricambio usato avrà un'etichetta.",
      tpx: 140,
      testo: "Regolamento (UE) 2026/1738 sui veicoli fuori uso.",
      visual: scorri(C.giallo),
    }),
    diapositiva({
      nome: "21-regolamento-ue-2",
      n: 2, di: 4,
      occh: "Le date",
      visual: `
      <div style="display:flex;flex-direction:column;gap:46px">
        ${[
          ["13/08/2026", "In vigore. Sostituisce la direttiva 2000/53/CE."],
          ["01/09/2028", "Si applica, direttamente in tutti gli Stati membri."],
        ]
          .map(
            ([d, c]) => `<div><div class="c" style="font-weight:800;font-size:150px;line-height:.85;color:#fff">${d}</div>
            <p style="font-size:38px;line-height:1.3;color:${C.chiaro};margin-top:16px">${c}</p></div>`,
          )
          .join("")}
      </div>`,
    }),
    diapositiva({
      nome: "21-regolamento-ue-3",
      n: 3, di: 4,
      occh: "Dal",
      grande: "01/09/2029",
      gpx: 206,
      tit: "Si smonta prima della frantumazione.",
      tpx: 88,
      visual: `
      <div style="display:flex;flex-direction:column;gap:18px">
        ${[
          "I pezzi dell'Allegato VIII si tolgono dopo la bonifica, quelli riutilizzabili senza romperli.",
          "I ricambi usati venduti, anche online, portano l'etichetta dell'impianto di trattamento.",
        ]
          .map((c) => `<div class="card" style="border:none;padding:24px 32px;font-size:31px;line-height:1.3">${c}</div>`)
          .join("")}
      </div>`,
    }),
    diapositiva({
      nome: "21-regolamento-ue-4",
      tema: "chiaro",
      n: 4, di: 4,
      occh: "In MioPiazzale",
      tit: "Codice, QR e provenienza ci sono già.",
      tpx: 100,
      testo: "I dati dell'etichetta del regolamento li aggiungiamo appena sono definiti nel dettaglio.",
      visual: `<div style="display:flex;justify-content:center;padding:24px 0 30px"><div style="transform:rotate(-2deg)">${etGrande}</div></div>`,
      url: "miopiazzale.it/news",
    }),

    // 22 · Dietro le quinte: un faro dalla targa allo scontrino (copertina del reel)
    post({
      nome: "22-dalla-targa-allo-scontrino",
      tema: "blu",
      occh: "Dietro le quinte",
      tit: "Un faro, dalla targa allo scontrino.",
      tpx: 124,
      visual: `
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px">
        ${["Targa", "Cosa smontare", "Etichetta", "Scaffale", "Online", "Venduto"]
          .map(
            (p, i) => `<div style="background:${i === 5 ? C.giallo : "#fff"};border-radius:14px;padding:22px 24px">
              <div class="c" style="font-weight:800;font-size:30px;color:${i === 5 ? C.deep : C.band}">${String(i + 1).padStart(2, "0")}</div>
              <div class="c" style="font-weight:800;font-size:40px;line-height:1;margin-top:8px;color:${C.ink}">${p}</div></div>`,
          )
          .join("")}
      </div>`,
    }),

    // 23 · Consiglio: quanto si può accatastare
    post({
      nome: "23-accatastamento",
      occh: "In piazzale",
      tit: "Quanto si può impilare?",
      sot: "Tre numeri da sapere a memoria, che in un controllo si vedono a colpo d'occhio.",
      visual: `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px">
        ${[
          ["0", "veicoli accatastati nell'area di conferimento"],
          ["3", "al massimo, i veicoli messi in sicurezza non ancora trattati"],
          ["5 m", "di altezza, le carcasse già trattate"],
        ]
          .map(
            ([n, c]) => `<div class="card" style="padding:30px 28px">
              <div class="c" style="font-weight:800;font-size:110px;line-height:.9;color:${C.band};white-space:nowrap">${n}</div>
              <div style="font-size:27px;line-height:1.3;margin-top:16px;font-weight:600">${c}</div></div>`,
          )
          .join("")}
      </div>
      ${nota("D.Lgs. 209/2003")}`,
    }),

    // 24 · Domanda: garanzia sui ricambi usati
    domanda({
      nome: "24-domanda-garanzia",
      d: "Sui ricambi usati la garanzia è di 12 o 24 mesi?",
      risposta: "24, o 12 per iscritto.",
      rpx: 104,
      spiega: "Verso i privati. La riduzione a 12 mesi va concordata prima dell'acquisto: un cartello in negozio non basta.",
    }),

    // 25 · Promemoria: registro di gennaio entro il 28/02
    promemoria("25-promemoria-febbraio", "28/02", "gennaio"),

    // 26 · GPSR: cosa deve avere un annuncio
    post({
      nome: "26-gpsr-annuncio",
      tema: "norma",
      occh: "Normativa · Vendite online",
      tit: "Cosa deve mostrare un annuncio di ricambi usati.",
      tpx: 96,
      url: "miopiazzale.it/news",
      visual: `
      <div class="card" style="border:none;padding:30px 40px">
        ${[
          "Fabbricante: nome, indirizzo postale, email",
          "Il responsabile nell'UE, se c'è",
          "Un'immagine del pezzo",
          "Tipo e identificativo del prodotto",
          "Le avvertenze di sicurezza",
        ]
          .map((c) => `<div style="display:flex;align-items:center;gap:18px;font-size:31px;font-weight:600;padding:12px 0">${spunta(C.band)}${c}</div>`)
          .join("")}
      </div>
      ${nota("Reg. (UE) 2023/988 (GPSR), art. 19 · dal 13/12/2024 anche per l'usato venduto da professionisti", C.chiaro, 25)}`,
    }),

    // 27 · MUD: il 16 01 04 diviso prima e dopo il 1980
    post({
      nome: "27-mud-1980",
      tema: "norma",
      occh: "Normativa · MUD",
      tit: "16 01 04: prima e dopo il 1980.",
      tpx: 112,
      sot: "La Scheda AUT divide il peso dei veicoli ricevuti per anno di immatricolazione.",
      url: "miopiazzale.it/news",
      visual: `
      <div class="card" style="border:none;overflow:hidden">
        <div class="c" style="background:${C.tint};color:${C.band};font-weight:700;font-size:28px;letter-spacing:.1em;padding:16px 40px 14px">REGISTRO RIFIUTI · VEICOLI RICEVUTI NELL'ANNO</div>
        ${[
          ["Immatricolati prima del 1980", "3.120 kg", C.ink],
          ["Immatricolati dal 1980", "184.560 kg", C.ink],
          ["Senza anno: da completare", "2 veicoli", C.warn],
        ]
          .map(
            ([n, v, col]) => `<div class="riga" style="justify-content:space-between;padding:22px 40px">
              <span style="font-size:29px;font-weight:600;color:${col}">${n}</span>
              <span class="c" style="font-weight:800;font-size:44px;color:${col}">${v}</span></div>`,
          )
          .join("")}
      </div>`,
    }),

    // 28 · Domanda: classi di pericolo HP
    domanda({
      nome: "28-domanda-classi-hp",
      d: "Le classi di pericolo HP sono obbligatorie?",
      risposta: "Nel FIR sì.",
      rpx: 130,
      spiega: "Per ogni codice EER con l'asterisco. Nel registro si possono indicare. Le decidi una volta con il consulente.",
    }),

    // 29 · Limiti dell'autorizzazione
    post({
      nome: "29-limiti-autorizzazione",
      occh: "Ambiente",
      tit: "Il limite lo vedi prima di sforarlo.",
      sot: "Quanto hai in piazzale per ogni codice EER, rispetto all'autorizzazione.",
      visual: `
      <div class="card" style="overflow:hidden">
        ${[
          ["16 06 01*", "Batterie al piombo", 2890, 3500],
          ["16 01 07*", "Filtri dell'olio", 180, 600],
          ["16 01 14*", "Liquido antigelo", 410, 1500],
        ]
          .map(([eer, cosa, kg, lim]) => {
            const p = kg / lim;
            const vicino = p > 0.8;
            return `<div style="padding:24px 40px;border-top:2px solid ${C.hair}">
              <div style="display:flex;justify-content:space-between;align-items:baseline">
                <span style="font-size:29px"><b class="c" style="font-size:38px">${eer}</b> &nbsp;${cosa}</span>
                <span class="c" style="font-weight:700;font-size:32px;color:${vicino ? C.warn : C.ink2}">${migliaia(kg)} / ${migliaia(lim)} kg</span>
              </div>${barra(p, vicino ? C.giallo : C.band)}</div>`;
          })
          .join("")}
        <div style="background:${C.warnBg};color:${C.warn};padding:18px 40px;font-size:28px;font-weight:700">Vicino al limite: programma il ritiro.</div>
      </div>`,
    }),

    // 30 · Dietro le quinte: come scriviamo le schede normative
    post({
      nome: "30-fonti-ufficiali",
      tema: "blu",
      occh: "Dietro le quinte",
      tit: "Ogni norma che citiamo ha la sua fonte.",
      tpx: 112,
      sot: "Le schede su miopiazzale.it/news: la risposta in due righe, cosa cambia in piazzale, le domande frequenti.",
      url: "miopiazzale.it/news",
      visual: `
      <div style="display:flex;flex-wrap:wrap;gap:14px">
        ${["Normattiva", "Gazzetta ufficiale UE", "rentri.gov.it", "Ministero dell'Ambiente"]
          .map((f) => `<span class="chip" style="font-size:34px;text-transform:none;letter-spacing:.02em;color:${C.deep};background:#fff;padding:14px 22px 12px">${f}</span>`)
          .join("")}
      </div>`,
    }),

    // Serie «Ricambio in 3D»: render procedurali del catalogo (assets-src/blender), illustrazioni e non foto del pezzo vero
    ricambio3d({
      nome: "3d-1-faro",
      img: "social/piano/3d/faro.png",
      tit: "Un faro, un codice solo. Dall'etichetta all'annuncio.",
      info: `
      <div class="card" style="padding:26px 34px;display:flex;justify-content:space-between;align-items:center;gap:20px">
        <div style="min-width:0">
          <div class="c" style="font-weight:800;font-size:46px;line-height:1">R-000417</div>
          <div style="font-size:25px;color:${C.ink2};margin-top:6px">Faro anteriore sinistro · Fiat Grande Punto 2005–2012</div>
        </div>
        <div style="text-align:right;flex:none">
          <div class="c" style="font-weight:800;font-size:54px;line-height:1">129,60 €</div>
          <div style="font-size:22px;color:${C.ink3};margin-top:4px">online</div>
        </div>
      </div>`,
    }),
    ricambio3d({
      nome: "3d-2-alternatore",
      img: "social/piano/3d/alternatore.png",
      tit: "Dov'è l'alternatore? Te lo dice lui.",
      info: `
      <div class="card" style="padding:24px 34px">
        <div class="c" style="font-weight:800;font-size:64px;line-height:1;white-space:nowrap">3/T02-087-A-2</div>
        <div style="font-size:24px;color:${C.ink3};margin-top:6px">magazzino · corsia · scaffale · ripiano · contenitore</div>
        <div style="display:flex;align-items:center;gap:12px;margin-top:14px;font-size:26px;font-weight:600;color:${C.ok}">${spunta()} Primo posto libero per gli alternatori</div>
      </div>`,
    }),
    ricambio3d({
      nome: "3d-3-cerchio",
      img: "social/piano/3d/cerchio.png",
      tit: "Quattro cerchi uguali, un annuncio solo.",
      info: `
      <div class="card" style="padding:24px 34px;display:flex;justify-content:space-between;align-items:center;gap:20px">
        <div>
          <div class="c" style="font-weight:800;font-size:52px;line-height:1">4 pezzi · 1 annuncio</div>
          <div style="font-size:25px;color:${C.ink2};margin-top:6px">Ognuno con la sua etichetta e il suo codice</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;flex:none">
          ${["eBay", "Negozio online"].map((v) => `<span class="chip" style="font-size:24px;color:${C.band};background:${C.tint}">● ${v}</span>`).join("")}
        </div>
      </div>`,
    }),
    ricambio3d({
      nome: "3d-4-motorino",
      img: "social/piano/3d/motorino.png",
      tit: "Il motorino d'avviamento sa da che macchina viene.",
      tpx: 92,
      info: `
      <div class="card" style="padding:24px 34px">
        <div style="font-size:25px;color:${C.ink3};font-weight:600">Eredita dal veicolo, nessuno li riscrive</div>
        <div style="display:grid;grid-template-columns:repeat(4,auto);justify-content:space-between;margin-top:10px">
          ${["Marca", "Modello", "Targa", "Pratica"].map((c) => `<div style="display:flex;align-items:center;gap:10px;font-size:29px;font-weight:700">${spunta(C.band)}${c}</div>`).join("")}
        </div>
      </div>`,
    }),
    ricambio3d({
      nome: "3d-5-specchietto",
      img: "social/piano/3d/specchietto.png",
      tit: "Venduto su eBay. Al banco non lo batti più.",
      info: `
      <div class="card" style="padding:20px 34px">
        ${[
          ["10:42:07", "Ordine eBay pagato", C.ink2],
          ["10:42:07", "Riservato su banco e negozio", C.ink2],
          ["10:42:09", "Banco: già venduto, non aggiunto", C.danger],
        ]
          .map(
            ([ora, cosa, col]) => `<div style="display:flex;justify-content:space-between;font-size:27px;padding:6px 0;color:${col};font-weight:${col === C.danger ? 700 : 500}">
              <span>${cosa}</span><span class="c" style="font-weight:700">${ora}</span></div>`,
          )
          .join("")}
      </div>`,
    }),

    // Sfondo del reel 1080×1920: il faro che gira viene montato sopra da giro3d.py (centro a y=900)
    {
      nome: "3d-1-faro-reel-sfondo",
      w: 1080,
      h: 1920,
      sfondo: C.ground,
      corpo: `
      <div style="position:absolute;inset:0;background:radial-gradient(ellipse 70% 32% at 50% 47%, #fff 0, rgba(255,255,255,0) 100%)"></div>
      <div style="position:absolute;left:84px;right:84px;top:210px">
        ${occhiello("Ricambio in 3D", C.band, C.tint)}
        ${titolo("Un faro, un codice solo.", 112)}
      </div>
      <div style="position:absolute;left:84px;right:84px;top:1330px">
        <div class="card" style="padding:26px 34px;display:flex;justify-content:space-between;align-items:center;gap:20px">
          <div>
            <div class="c" style="font-weight:800;font-size:46px;line-height:1">R-000417</div>
            <div style="font-size:25px;color:${C.ink2};margin-top:6px">Etichetta, scaffale, online: un codice solo</div>
          </div>
          <div style="text-align:right;flex:none">
            <div class="c" style="font-weight:800;font-size:54px;line-height:1">129,60 €</div>
            <div style="font-size:22px;color:${C.ink3};margin-top:4px">online</div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:44px">
          ${logo(54, true)}
          <span class="c" style="font-weight:700;font-size:34px;letter-spacing:.04em;color:${C.ink2}">miopiazzale.it</span>
        </div>
      </div>`,
    },
  ];
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  const solo = process.argv[2];
  let problemi = 0;
  for (const im of await immagini()) {
    if (solo && !im.nome.startsWith(`${solo}-`) && im.nome !== solo) continue;
    const w = im.w || W, h = im.h || H;
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.setContent(pagina(w, h, im.sfondo, im.corpo), { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    // Controllo: niente deve uscire dal riquadro né dai cartellini
    const fuori = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll(".riquadro, .card, .riga").forEach((el) => {
        if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
          out.push(`${el.className} ${el.scrollWidth}×${el.scrollHeight} in ${el.clientWidth}×${el.clientHeight}`);
      });
      return out;
    });
    const file = path.join(OUT, `${im.nome}.png`);
    await page.screenshot({ path: file });
    await page.close();
    if (fuori.length) problemi++;
    console.log(fuori.length ? "TAGLIATO" : "ok", path.relative(radice, file), fuori.join(" | "));
  }
  await browser.close();
  if (problemi) process.exitCode = 1;
})();
