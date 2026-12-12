import {NativeModules, NativeEventEmitter, Platform} from 'react-native';

// La condivisione dello schermo è codice nativo Android, come la bolla: su
// altre piattaforme il modulo non esiste e tutto diventa un no-op.
const modulo = Platform.OS === 'android' ? NativeModules.JarvisScreen : null;
const emettitore = modulo ? new NativeEventEmitter(modulo) : null;

export const isSchermoSupportato = () => Boolean(modulo);

// Apre la finestra di Android che chiede di condividere lo schermo. Restituisce
// true se ha detto sì e la condivisione è partita, false se ha annullato.
// Un errore vero — l'app non era davanti, Android ha rifiutato il servizio —
// arriva come eccezione, col motivo scritto: è quello che si mostra.
export async function avviaSchermo() {
    if (!modulo) return false;
    return Boolean(await modulo.start());
}

export function fermaSchermo() {
    try {
        modulo?.stop();
    } catch (error) {
        console.warn('Fine condivisione schermo:', error);
    }
}

function ascolta(evento, callback) {
    if (!emettitore) return () => {};
    const iscrizione = emettitore.addListener(evento, callback);
    return () => iscrizione.remove();
}

/** Un fotogramma dello schermo, in JPEG codificato base64. */
export const onFotogrammaSchermo = (callback) => ascolta('jarvisScreenFrame', callback);

/**
 * La condivisione è finita: dalla notifica, dalla barra di stato, bloccando
 * il telefono o perché qualcosa è andato storto. Nell'ultimo caso arriva il
 * motivo, altrimenti niente.
 */
export const onSchermoFermato = (callback) => ascolta('jarvisScreenStopped', callback);
