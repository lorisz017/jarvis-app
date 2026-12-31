import * as FileSystem from 'expo-file-system/legacy';

const STATE_FILE = `${FileSystem.documentDirectory}jarvis-state.json`;

// Quanti messaggi conservare tra un avvio e l'altro: la conversazione resta
// utile senza far crescere il file all'infinito.
const MAX_PERSISTED_MESSAGES = 40;

export const BUONGIORNO_PREDEFINITO = {
    attivo: false,
    ora: 8,
    minuto: 0,
    meteo: true,
    impegni: true,
    notifiche: true,
    spesa: false,
};

export const DEFAULT_STATE = {
    messages: [],
    isVoiceEnabled: true,
    isBriefingEnabled: true,
    homeCity: 'Roma',
    voiceName: '',
    isOverlayEnabled: false,
    // La conversazione è la modalità normale. Quella a comandi resta, ma
    // va chiesta: si accende dalle impostazioni.
    isCommandModeEnabled: false,
    apriConversazioneAllAvvio: true,
    // Lo schermo condiviso si manda solo quando gli si parla. Quella
    // continua — vede tutto quello che succede — consuma molto di più e va
    // accesa a mano.
    vistaContinua: false,
    // La lingua dell'interfaccia. Vuota vuol dire "segui il telefono".
    lingua: '',
    // Il buongiorno: una notifica ogni mattina all'ora scelta, e toccandola
    // lui dice le cose scelte qui.
    buongiorno: BUONGIORNO_PREDEFINITO,
};

function buongiornoValido(b) {
    const x = b && typeof b === 'object' ? b : {};
    const bool = (v, d) => (typeof v === 'boolean' ? v : d);
    const num = (v, min, max, d) => (Number.isInteger(v) && v >= min && v <= max ? v : d);
    return {
        attivo: bool(x.attivo, false),
        ora: num(x.ora, 0, 23, 8),
        minuto: num(x.minuto, 0, 59, 0),
        meteo: bool(x.meteo, true),
        impegni: bool(x.impegni, true),
        notifiche: bool(x.notifiche, true),
        spesa: bool(x.spesa, false),
    };
}

/**
 * Lo stato con la forma giusta, da qualunque parte arrivi: il file salvato o
 * uno importato. Quello che manca o è storto prende il valore predefinito.
 */
export function statoValido(saved) {
    return {
        // Si salvano solo i messaggi di utente e assistente: il messaggio
        // di sistema viene sempre ripreso dalla versione attuale del
        // codice, altrimenti un vecchio prompt salvato mesi prima
        // continuerebbe a girare senza i comandi aggiunti dopo.
        messages: Array.isArray(saved.messages)
            ? saved.messages.filter((m) => m?.role === 'user' || m?.role === 'assistant')
            : [],
        isVoiceEnabled: typeof saved.isVoiceEnabled === 'boolean' ? saved.isVoiceEnabled : true,
        isBriefingEnabled: typeof saved.isBriefingEnabled === 'boolean' ? saved.isBriefingEnabled : true,
        voiceName: typeof saved.voiceName === 'string' ? saved.voiceName : '',
        isOverlayEnabled: typeof saved.isOverlayEnabled === 'boolean' ? saved.isOverlayEnabled : false,
        isCommandModeEnabled:
            typeof saved.isCommandModeEnabled === 'boolean' ? saved.isCommandModeEnabled : false,
        apriConversazioneAllAvvio:
            typeof saved.apriConversazioneAllAvvio === 'boolean'
                ? saved.apriConversazioneAllAvvio
                : true,
        homeCity: typeof saved.homeCity === 'string' && saved.homeCity ? saved.homeCity : DEFAULT_STATE.homeCity,
        vistaContinua: typeof saved.vistaContinua === 'boolean' ? saved.vistaContinua : false,
        lingua: saved.lingua === 'it' || saved.lingua === 'en' ? saved.lingua : '',
        buongiorno: buongiornoValido(saved.buongiorno),
    };
}

export async function loadState() {
    try {
        const info = await FileSystem.getInfoAsync(STATE_FILE);
        if (!info.exists) return DEFAULT_STATE;

        const raw = await FileSystem.readAsStringAsync(STATE_FILE);
        const saved = JSON.parse(raw);

        return statoValido(saved);
    } catch (error) {
        console.warn('Lettura stato salvato:', error);
        return DEFAULT_STATE;
    }
}

export async function saveState({
    messages,
    isVoiceEnabled,
    isBriefingEnabled,
    homeCity,
    voiceName,
    isOverlayEnabled,
    isCommandModeEnabled,
    apriConversazioneAllAvvio,
    vistaContinua,
    lingua,
    buongiorno,
}) {
    try {
        const persistable = (messages || [])
            .filter((m) => m?.role === 'user' || m?.role === 'assistant')
            .slice(-MAX_PERSISTED_MESSAGES);

        await FileSystem.writeAsStringAsync(
            STATE_FILE,
            JSON.stringify({
                messages: persistable,
                isVoiceEnabled,
                isBriefingEnabled,
                homeCity,
                voiceName,
                isOverlayEnabled,
                isCommandModeEnabled,
                apriConversazioneAllAvvio,
                vistaContinua,
                lingua,
                buongiorno,
            })
        );
    } catch (error) {
        console.warn('Salvataggio stato:', error);
    }
}
