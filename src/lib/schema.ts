// Chiave dei dati salvati: cambia quando cambia la struttura dei dati. Il nome resta quello di sempre: cambiarlo farebbe rifiutare gli archivi già sul server.
// Sta qui (e non in store.ts) perché serve anche al server, che non può importare lo store del browser.
export const STORE_SCHEMA = "gestionale-demolizione-demo-v12";
