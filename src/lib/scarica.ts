// Scarica un testo come file dal browser (CSV per Excel, elenchi da caricare sui portali)
export function scaricaTesto(nomeFile: string, testo: string, tipo = "text/csv;charset=utf-8") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([testo], { type: tipo }));
  a.download = nomeFile;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
