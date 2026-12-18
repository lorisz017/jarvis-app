import {NativeModules, NativeEventEmitter, Platform} from 'react-native';

// La bolla flottante è codice nativo Android: su altre piattaforme il modulo
// non esiste, e tutto quello che segue diventa una serie di no-op invece di
// far crollare l'app.
const modulo = Platform.OS === 'android' ? NativeModules.JarvisOverlay : null;
const emettitore = modulo ? new NativeEventEmitter(modulo) : null;

// Gli stati che la bolla sa mostrare. Devono corrispondere alle costanti in
// OverlayBubbleView.kt.
export const OVERLAY_STATE = {
    IDLE: 'idle',
    LISTENING: 'listening',
    THINKING: 'thinking',
    SPEAKING: 'speaking',
};

export const isOverlaySupported = () => Boolean(modulo);

export async function hasOverlayPermission() {
    if (!modulo) return false;
    try {
        return await modulo.hasPermission();
    } catch (error) {
        console.warn('Permesso sovrapposizione:', error);
        return false;
    }
}

// Apre la schermata di sistema: questo permesso non si concede da una
// finestrella come gli altri, va attivato a mano nelle impostazioni Android.
export function requestOverlayPermission() {
    try {
        modulo?.requestPermission();
    } catch (error) {
        console.warn('Richiesta permesso sovrapposizione:', error);
    }
}

export async function showOverlay() {
    if (!modulo) return false;
    try {
        return await modulo.show();
    } catch (error) {
        console.warn('Avvio bolla:', error);
        return false;
    }
}

export function hideOverlay() {
    try {
        modulo?.hide();
    } catch (error) {
        console.warn('Chiusura bolla:', error);
    }
}

// Mostra o nasconde il cerchio senza spegnere il servizio. Sono due cose
// separate apposta: il servizio deve partire mentre l'app è ancora in primo
// piano, perché è l'unico momento in cui Android concede il microfono, mentre
// il cerchio deve comparire solo quando si esce.
export function setOverlayVisible(visibile) {
    try {
        modulo?.setVisible(visibile);
    } catch (error) {
        console.warn('Visibilità bolla:', error);
    }
}

// Riporta davanti l'app dopo un'azione che ha aperto un'altra schermata.
export function bringAppToFront() {
    try {
        modulo?.bringAppToFront();
    } catch (error) {
        console.warn('Rientro in primo piano:', error);
    }
}

// Lo schermo acceso finché la conversazione ascolta, dentro e fuori
// dall'app. Spento, il telefono torna a spegnersi da sé come sempre.
export function setSchermoSempreAcceso(acceso) {
    try {
        modulo?.setKeepScreenOn?.(Boolean(acceso));
    } catch (error) {
        console.warn('Schermo acceso:', error);
    }
}

// Chiude tutto, come togliere l'app dalle recenti: bolla, schermo condiviso,
// conversazione e processo. Le notifiche programmate restano: le tiene
// Android.
export function chiudiTuttoLApp() {
    try {
        modulo?.chiudiTutto?.();
    } catch (error) {
        console.warn('Chiusura totale:', error);
    }
}

// Un'attesa che funziona anche con l'app dietro: la risolve Android, non un
// timer di JavaScript, che React Native ferma appena si esce dall'app.
export function attesa(ms) {
    const conTimer = () => new Promise((r) => setTimeout(r, ms));
    if (!modulo?.aspetta) return conTimer();
    return modulo.aspetta(ms).catch(conTimer);
}

// Spotify: fa partire una canzone, un artista, un album o una playlist, o
// apre soltanto la ricerca. Restituisce la strada che ha funzionato:
// "riproduzione", "ricerca", "web" (Spotify non installato).
export async function riproduciMusica(cosa, tipo = 'any', artista = '', soloCerca = false) {
    if (!modulo?.riproduciMusica) throw new Error('disponibile solo su Android');
    return modulo.riproduciMusica(String(cosa), String(tipo || 'any'), String(artista || ''), Boolean(soloCerca));
}

// I comandi del telefono: torcia, volume, non disturbare, luminosità. Il
// nativo risponde con una parola ("ok", "ok:NN", "permesso", o l'errore).
export async function comandoTelefono(comando, a = '', b = '', numero = 0) {
    if (!modulo?.telefono) throw new Error('disponibile solo su Android');
    return modulo.telefono(String(comando), String(a), String(b), Number(numero) || 0);
}

// Pausa, riprendi, avanti, indietro, su qualunque app stia suonando.
export async function tastoMusica(azione) {
    if (!modulo?.tastoMusica) throw new Error('disponibile solo su Android');
    const ok = await modulo.tastoMusica(String(azione));
    if (!ok) throw new Error(`comando "${azione}" sconosciuto`);
}

// I timer di JavaScript vivi anche con l'app dietro, finché la conversazione
// è aperta. Senza, React Native li ferma all'uscita dall'app, e con loro ogni
// `fetch`: dalla bolla una ricerca restava appesa fino al rientro.
export function setTimerSvegli(acceso) {
    try {
        modulo?.setTimerSvegli?.(Boolean(acceso));
    } catch (error) {
        console.warn('Timer svegli:', error);
    }
}

/** "attivi", "spenti" o l'errore, per la riga di diagnosi. */
export async function statoTimerSvegli() {
    try {
        return (await modulo?.statoTimerSvegli?.()) || 'non disponibile';
    } catch (error) {
        return `errore: ${error.message}`;
    }
}

// Se il cerchio è voluto: segue l'interruttore della bolla. Quando si vede
// lo decide il codice nativo, che sa se l'app è davanti.
export function setBollaVoluta(voluta) {
    try {
        modulo?.setBollaVoluta?.(Boolean(voluta));
    } catch (error) {
        console.warn('Bolla voluta:', error);
    }
}

export function setOverlayState(stato) {
    try {
        modulo?.setState(stato);
    } catch (error) {
        console.warn('Stato bolla:', error);
    }
}

function ascolta(evento, callback) {
    if (!emettitore) return () => {};
    const iscrizione = emettitore.addListener(evento, callback);
    return () => iscrizione.remove();
}

/** Tocco breve sulla bolla: si comincia o si smette di ascoltare. */
export const onOverlayTap = (callback) => ascolta('jarvisOverlayTap', callback);

/** Pressione lunga: l'app è tornata in primo piano. */
export const onOverlayOpenApp = (callback) => ascolta('jarvisOverlayOpenApp', callback);

/** Trascinata sulla linguetta "Rimuovi": la bolla è stata tolta. */
export const onOverlayRemoved = (callback) => ascolta('jarvisOverlayRemoved', callback);

// === L'assistente digitale ===
// La pressione lunga sul tasto di accensione, con J.A.R.V.I.S. scelto come
// assistente nelle app predefinite. Arriva in due modi: come avviso, se l'app
// è già viva con la bolla; o come richiesta da raccogliere, se l'app è stata
// aperta apposta perché non lo era.

/** L'assistente è stato chiamato e l'app è viva. */
export const onAssistente = (callback) => ascolta('jarvisAssist', callback);

/** Dice al codice nativo che la chiamata è arrivata: niente app da aprire. */
export function assistenteAccolto() {
    try {
        modulo?.assistAccolto?.();
    } catch (error) {
        console.warn('Assistente:', error);
    }
}

/** Vero una volta sola se l'app è stata aperta dall'assistente. */
export async function prendiRichiestaAssistente() {
    if (!modulo?.prendiRichiestaAssistente) return false;
    try {
        return Boolean(await modulo.prendiRichiestaAssistente());
    } catch (error) {
        return false;
    }
}

/** Quante volte l'app è stata aperta davvero, non solo tornata davanti. */
export async function aperture() {
    if (!modulo?.aperture) return 0;
    try {
        return Number(await modulo.aperture()) || 0;
    } catch (error) {
        return 0;
    }
}

/** Se il servizio della bolla gira: col microfono già concesso, si può stare dietro. */
export async function servizioBollaAcceso() {
    if (!modulo?.isVisible) return false;
    try {
        return Boolean(await modulo.isVisible());
    } catch (error) {
        return false;
    }
}

/** Rimette l'app dietro, con bolla e conversazione accese. */
export function mandaAppDietro() {
    try {
        modulo?.mandaDietro?.();
    } catch (error) {
        console.warn('App dietro:', error);
    }
}
