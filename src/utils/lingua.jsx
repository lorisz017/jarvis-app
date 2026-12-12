import {useSyncExternalStore} from 'react';
import {NativeModules, Platform} from 'react-native';

// La lingua dell'interfaccia: italiano o inglese.
//
// Riguarda solo quello che si legge. Il modello capisce e parla molte lingue
// da sé — gli si parla in inglese e risponde in inglese — quindi qui non si
// traduce la conversazione, si traducono i tasti, le scritte e le
// impostazioni.
//
// Le traduzioni stanno **accanto al testo che traducono**, con
// `scegli('italiano', 'english')`, e non in un elenco di chiavi a parte: chi
// legge il codice vede subito cosa dice la scritta, e chi aggiunge una
// scritta nuova ha le due lingue sotto gli occhi nello stesso punto. Un
// elenco separato è il posto dove le traduzioni restano indietro.

const LINGUE = ['it', 'en'];

// Alla prima apertura si segue il telefono: chi ha il telefono in italiano
// trova l'italiano, chiunque altro l'inglese. Poi vale la scelta salvata.
export function linguaDelTelefono() {
    try {
        const locale = Intl.DateTimeFormat().resolvedOptions().locale || '';
        return locale.toLowerCase().startsWith('it') ? 'it' : 'en';
    } catch (errore) {
        return 'it';
    }
}

let attuale = linguaDelTelefono();
const ascoltatori = new Set();

export const getLingua = () => attuale;

// Le scritte native — notifiche, la linguetta della bolla — stanno nel codice
// Android e la lingua gliela si dice da qui. Anche quando non cambia: al primo
// avvio il codice nativo non la sa ancora.
function avvisaIlNativo(lingua) {
    if (Platform.OS !== 'android') return;
    try {
        NativeModules.JarvisOverlay?.setLanguage?.(lingua);
    } catch (errore) {
        // Senza il modulo nativo restano in italiano: non è un guasto.
    }
}

export function setLingua(lingua) {
    if (!LINGUE.includes(lingua)) return;
    avvisaIlNativo(lingua);
    if (lingua === attuale) return;
    attuale = lingua;
    ascoltatori.forEach((avvisa) => avvisa());
}

function iscrivi(avvisa) {
    ascoltatori.add(avvisa);
    return () => ascoltatori.delete(avvisa);
}

/**
 * La lingua attuale, e il ridisegno quando cambia. Ogni componente che usa
 * `scegli` deve chiamarlo, altrimenti resta nella lingua di prima finché
 * qualcos'altro non lo ridisegna.
 */
export function useLingua() {
    return useSyncExternalStore(iscrivi, getLingua, getLingua);
}

/** Il testo nella lingua attuale. */
export function scegli(italiano, inglese) {
    return attuale === 'en' ? inglese : italiano;
}

/** Il formato di date e ore che va con la lingua. */
export function localeData() {
    return attuale === 'en' ? 'en-GB' : 'it-IT';
}
