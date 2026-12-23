// Vecchio indirizzo di /api/archivio: lo usano ancora le app rimaste aperte da prima dell'aggiornamento. Senza, il loro
// lavoro non arriverebbe più al server. Si può togliere quando nessuno lo chiama più.
export { GET, PUT } from "../archivio/route";
