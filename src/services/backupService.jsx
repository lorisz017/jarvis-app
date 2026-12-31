import {statoValido} from './storageService';
import {getMemoria, statoMemoria, sostituisciMemoria} from './memoryService';
import {tutteLeListe, sostituisciListe} from './listeService';
import {notificheDaEsportare, ripristinaNotifiche} from './notificationsService';

// Esportare e importare tutto quello che si è costruito nell'app, in un
// file JSON solo: impostazioni, conversazione salvata, memoria, liste e
// notifiche programmate. Serve a cambiare telefono, o a passare a un'app con
// un altro nome di pacchetto, che per Android è un'altra app e parte vuota.
//
// **Le chiavi API non ci vanno, apposta.** Il file è testo in chiaro, e
// finisce in posti dove una chiave non deve stare: Download, Drive, una chat.
//
// In entrata non ci si fida di niente: il file può essere quello sbagliato,
// tagliato a metà o ritoccato a mano. Si controlla tutto **prima** di toccare
// qualunque dato, e quello che non ha la forma giusta si scarta.

export const FIRMA_FILE = 'jarvis-mobile-dati';
export const FORMATO = 1;

const MAX_MESSAGGI = 40;
const MAX_TESTO = 20000;

const soloTesto = (v, max = MAX_TESTO) => (typeof v === 'string' ? v.slice(0, max) : '');

// Di un messaggio contano chi parla e cosa ha detto. Il segno `live` in
// particolare non deve passare: farebbe attaccare la prima frase nuova in
// coda a una vecchia.
function messaggiPuliti(messaggi) {
    return (Array.isArray(messaggi) ? messaggi : [])
        .filter((m) => (m?.role === 'user' || m?.role === 'assistant')
            && typeof m.content === 'string' && m.content.trim())
        .slice(-MAX_MESSAGGI)
        .map((m) => ({role: m.role, content: soloTesto(m.content)}));
}

function listePulite(liste) {
    if (!liste || typeof liste !== 'object' || Array.isArray(liste)) return {};
    return Object.fromEntries(
        Object.entries(liste)
            .filter(([nome, voci]) => nome.trim() && nome !== '__proto__' && Array.isArray(voci))
            .map(([nome, voci]) => [
                nome.slice(0, 100),
                voci.filter((v) => typeof v === 'string' && v.trim()).map((v) => soloTesto(v, 500)),
            ])
            .filter(([, voci]) => voci.length)
    );
}

function memoriaPulita(memoria) {
    return {
        nota: soloTesto(memoria?.nota),
        ricordi: (Array.isArray(memoria?.ricordi) ? memoria.ricordi : [])
            .filter((r) => typeof r === 'string' && r.trim())
            .map((r) => soloTesto(r, 1000)),
    };
}

function notifichePulite(notifiche) {
    const intero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
    return (Array.isArray(notifiche) ? notifiche : []).filter((n) => {
        if (typeof n?.testo !== 'string' || !n.testo.trim()) return false;
        const q = n.quando || {};
        if (q.tipo === 'data') return Number.isFinite(q.alle);
        if (!intero(q.ora, 0, 23) || !intero(q.minuto, 0, 59)) return false;
        return q.tipo === 'ogni giorno' || (q.tipo === 'ogni settimana' && intero(q.giorno, 1, 7));
    }).map((n) => ({
        titolo: soloTesto(n.titolo, 200),
        testo: soloTesto(n.testo, 2000),
        quando: n.quando,
    }));
}

/**
 * Prepara il file. `stato` sono le impostazioni e la conversazione com'è
 * adesso sullo schermo, non riletta dal disco: una lettura fallita
 * restituirebbe i valori predefiniti, e si esporterebbe un'app vuota
 * credendola piena.
 */
export async function preparaBackup(stato, versione) {
    // Stessa prudenza per la memoria: se all'avvio non si è potuta leggere,
    // quella in uso è vuota, e un file vuoto sembrerebbe un salvataggio buono.
    const {erroreLettura} = statoMemoria();
    if (erroreLettura) throw new Error(`la memoria non si è potuta leggere (${erroreLettura})`);

    const {notifiche, senzaOra} = await notificheDaEsportare();
    const backup = {
        tipo: FIRMA_FILE,
        formato: FORMATO,
        versione,
        creato: new Date().toISOString(),
        stato: {...statoValido(stato), messages: messaggiPuliti(stato.messages)},
        memoria: memoriaPulita(getMemoria()),
        liste: listePulite(await tutteLeListe()),
        notifiche,
    };
    const testo = JSON.stringify(backup, null, 2);

    // Si rilegge subito con lo stesso controllo dell'importazione: se non lo
    // supera adesso, meglio saperlo prima di fidarsi di quel file.
    return {testo, riepilogo: leggiBackup(testo).riepilogo, senzaOra};
}

/** Controlla un file e dice cosa contiene. Non tocca nessun dato. */
export function leggiBackup(testo) {
    let dati;
    try {
        dati = JSON.parse(String(testo).replace(/^\uFEFF/, ''));
    } catch (error) {
        throw new Error('il file non è leggibile: è rovinato, incompleto, o non è un file di J.A.R.V.I.S.');
    }
    if (dati?.tipo !== FIRMA_FILE) throw new Error('questo non è un file esportato da J.A.R.V.I.S.');
    if (!Number.isInteger(dati.formato) || dati.formato > FORMATO) {
        throw new Error('il file viene da una versione più nuova: aggiorni prima l\'app');
    }
    if (!dati.stato || !dati.memoria || !dati.liste || !dati.notifiche) {
        throw new Error('al file manca una parte: è incompleto');
    }

    const backup = {
        stato: {...statoValido(dati.stato), messages: messaggiPuliti(dati.stato.messages)},
        memoria: memoriaPulita(dati.memoria),
        liste: listePulite(dati.liste),
        notifiche: notifichePulite(dati.notifiche),
    };
    return {
        backup,
        riepilogo: {
            creato: soloTesto(dati.creato, 40),
            nota: backup.memoria.nota.length,
            ricordi: backup.memoria.ricordi.length,
            liste: Object.keys(backup.liste).length,
            notifiche: backup.notifiche.length,
            messaggi: backup.stato.messages.length,
        },
    };
}

/**
 * Mette i dati al loro posto. Memoria, liste e impostazioni **sostituiscono**
 * quelle di adesso; le notifiche si aggiungono, senza doppioni e senza quelle
 * già passate. Se una scrittura fallisce si rimette quello che c'era prima.
 * Lo stato torna indietro a chi chiama: è la schermata a possederlo.
 */
export async function applicaBackup(backup) {
    const memoriaPrima = getMemoria();
    const listePrima = await tutteLeListe().catch(() => ({}));
    try {
        await sostituisciMemoria(backup.memoria);
        await sostituisciListe(backup.liste);
    } catch (error) {
        await sostituisciMemoria(memoriaPrima).catch(() => {});
        await sostituisciListe(listePrima).catch(() => {});
        throw error;
    }
    // Le notifiche per ultime: se Android le rifiuta, il resto è già salvo.
    let notifiche = {rimesse: 0, scadute: 0, errore: null};
    try {
        notifiche = {...notifiche, ...(await ripristinaNotifiche(backup.notifiche))};
    } catch (error) {
        notifiche.errore = String(error?.message || error);
    }
    return {stato: backup.stato, notifiche};
}
