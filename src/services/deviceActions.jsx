import { Platform } from 'react-native';
import * as Calendar from 'expo-calendar';
import * as IntentLauncher from 'expo-intent-launcher';
import {attesa} from './overlayService';

// ============================================================
// SVEGLIA E TIMER NATIVI
// Aprono l'app Orologio del telefono (qualsiasi essa sia) e vi
// impostano davvero una sveglia o un timer — non un promemoria
// interno all'app. Solo Android: su iOS non esiste un
// equivalente pubblico per le app di terze parti.
//
// Si usa IntentLauncher e NON Linking.sendIntent di React
// Native: quest'ultimo manda ogni numero come Double, mentre
// l'app Orologio legge ora, minuti e durata con getIntExtra.
// Non trovando degli interi usava i valori di default, e da lì
// venivano la sveglia sempre all'ora corrente (cioè fra 24 ore)
// e il timer che si apriva vuoto. IntentLauncher converte i
// numeri in Int, che è quello che l'app Orologio si aspetta.
// ============================================================

// startActivityAsync si risolve quando l'app lanciata si chiude. Con SKIP_UI
// l'app Orologio si chiude da sola, ma se su qualche dispositivo restasse
// aperta la promessa non si risolverebbe mai e la conferma non arriverebbe:
// si attende un attimo, quanto basta a intercettare l'errore se l'app manca.
async function launchIntent(action, extra) {
    let launchError = null;

    const launch = IntentLauncher.startActivityAsync(action, {extra}).catch((error) => {
        launchError = error;
    });

    await Promise.race([launch, new Promise((resolve) => setTimeout(resolve, 1500))]);

    if (launchError) throw launchError;
}

export const setNativeAlarm = async (hour, minute, label) => {
    if (Platform.OS !== 'android') {
        throw new Error('Le sveglie native sono disponibili solo su Android');
    }

    await launchIntent('android.intent.action.SET_ALARM', {
        'android.intent.extra.alarm.HOUR': hour,
        'android.intent.extra.alarm.MINUTES': minute,
        'android.intent.extra.alarm.MESSAGE': label,
        'android.intent.extra.alarm.SKIP_UI': true,
    });
};

export const setNativeTimer = async (seconds, label) => {
    if (Platform.OS !== 'android') {
        throw new Error('I timer nativi sono disponibili solo su Android');
    }

    await launchIntent('android.intent.action.SET_TIMER', {
        'android.intent.extra.alarm.LENGTH': seconds,
        'android.intent.extra.alarm.MESSAGE': label,
        'android.intent.extra.alarm.SKIP_UI': true,
    });
};

// ============================================================
// METEO — Open-Meteo, gratuito, senza chiave API.
// Non chiede il permesso di posizione: geolocalizza il nome
// della città che l'utente pronuncia.
// ============================================================

const WEATHER_CODES = {
    0: 'cielo sereno', 1: 'prevalentemente sereno', 2: 'parzialmente nuvoloso',
    3: 'nuvoloso', 45: 'nebbia', 48: 'nebbia con brina',
    51: 'pioggerella leggera', 53: 'pioggerella moderata', 55: 'pioggerella intensa',
    61: 'pioggia leggera', 63: 'pioggia moderata', 65: 'pioggia intensa',
    71: 'nevicata leggera', 73: 'nevicata moderata', 75: 'nevicata intensa',
    80: 'rovesci leggeri', 81: 'rovesci moderati', 82: 'rovesci violenti',
    95: 'temporale', 96: 'temporale con grandine',
};

export const getWeatherByCity = async (city) => {
    const geoResponse = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=it`
    );
    const geoData = await geoResponse.json();

    const place = geoData.results?.[0];
    if (!place) {
        throw new Error(`Città "${city}" non trovata`);
    }

    const weatherResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code&timezone=auto`
    );
    const weatherData = await weatherResponse.json();

    const temp = Math.round(weatherData.current?.temperature_2m);
    const code = weatherData.current?.weather_code;
    const description = WEATHER_CODES[code] || 'condizioni non determinate';

    return `Signore, a ${place.name} ci sono ${temp}°C, ${description}.`;
};

// ============================================================
// CALENDARIO — crea un evento vero sul calendario Android.
// Il "giorno" può essere: oggi, domani, oppure un giorno della
// settimana (lunedì...domenica) — prende la prossima occorrenza.
// ============================================================

const WEEKDAYS = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];

function resolveDayWord(dayWord) {
    const lower = dayWord.toLowerCase();
    const today = new Date();

    if (lower === 'oggi') return today;

    if (lower === 'domani') {
        const d = new Date(today);
        d.setDate(d.getDate() + 1);
        return d;
    }

    const targetIndex = WEEKDAYS.findIndex(w => w === lower);
    if (targetIndex === -1) {
        throw new Error(`Non ho capito il giorno "${dayWord}"`);
    }

    const d = new Date(today);
    const todayIndex = today.getDay();
    let diff = targetIndex - todayIndex;
    if (diff <= 0) diff += 7; // prossima occorrenza, mai oggi stesso
    d.setDate(d.getDate() + diff);
    return d;
}

async function getDefaultCalendarId() {
    const { status } = await Calendar.requestCalendarPermissionsAsync();
    if (status !== 'granted') {
        throw new Error('Permesso calendario negato');
    }

    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);

    // Su Android preferiamo un calendario che accetta scritture,
    // di solito quello collegato all'account Google principale.
    const writable = calendars.find(c => c.allowsModifications) || calendars[0];

    if (!writable) {
        throw new Error('Nessun calendario disponibile sul dispositivo');
    }

    return writable.id;
}

// Impegni di oggi, usati dal briefing di apertura. Se il permesso non è
// ancora stato concesso restituisce una lista vuota invece di bloccare
// tutto il briefing.
export const getTodayEvents = async () => {
    const {status} = await Calendar.requestCalendarPermissionsAsync();
    if (status !== 'granted') return [];

    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    if (!calendars.length) return [];

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay);
    endOfDay.setHours(23, 59, 59, 999);

    const events = await Calendar.getEventsAsync(
        calendars.map((c) => c.id),
        startOfDay,
        endOfDay
    );

    return events
        .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
        .map((event) => ({
            title: event.title,
            time: new Date(event.startDate).toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'}),
        }));
};

export const createCalendarEvent = async (dayWord, hour, minute, title) => {
    const calendarId = await getDefaultCalendarId();
    // Le parole di sempre vanno come sempre; in più, le date esatte e
    // "dopodomani", che col calendario completo il modello usa.
    const eventDate = /^\d{4}-\d{1,2}-\d{1,2}$|^dopodomani$/i.test(String(dayWord).trim())
        ? risolviGiorno(dayWord)
        : resolveDayWord(dayWord);
    eventDate.setHours(hour, minute, 0, 0);

    const endDate = new Date(eventDate);
    endDate.setHours(endDate.getHours() + 1);

    await Calendar.createEventAsync(calendarId, {
        title,
        startDate: eventDate,
        endDate,
        timeZone: undefined, // usa il fuso orario del dispositivo
    });

    return eventDate.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
        + ' alle ' + eventDate.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
};

// ============================================================
// CALENDARIO COMPLETO — guardare, spostare, eliminare.
//
// Gli eventi si cercano per titolo e giorno, mai per un codice: il modello
// non vede i codici, e un codice letto a voce non serve a nessuno. Quando la
// ricerca trova più di un evento, o quando l'azione è distruttiva, l'esito
// torna al modello come una domanda da fare all'utente: solo con la sua
// conferma (`confirmed`) l'azione si fa davvero.
// ============================================================

const GIORNI_EN = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/**
 * Da una parola o una data al giorno vero. Accetta "oggi", "domani",
 * "dopodomani", un giorno della settimana (in italiano o in inglese: il
 * prossimo, oppure oggi se `ancheOggi`) e le date "AAAA-MM-GG".
 */
export function risolviGiorno(parola, {ancheOggi = false} = {}) {
    const testo = String(parola || 'oggi').toLowerCase().trim();
    const oggi = new Date();
    oggi.setHours(0, 0, 0, 0);

    const data = testo.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (data) return new Date(Number(data[1]), Number(data[2]) - 1, Number(data[3]));

    const piu = (n) => {
        const d = new Date(oggi);
        d.setDate(d.getDate() + n);
        return d;
    };
    if (testo === 'oggi' || testo === 'today') return piu(0);
    if (testo === 'domani' || testo === 'tomorrow') return piu(1);
    if (testo === 'dopodomani') return piu(2);

    let indice = WEEKDAYS.indexOf(testo);
    if (indice === -1) indice = WEEKDAYS.indexOf(testo.replace(/i$/, 'ì'));
    if (indice === -1) indice = GIORNI_EN.indexOf(testo);
    if (indice === -1) throw new Error(`non ho capito il giorno "${parola}"`);

    let scarto = indice - oggi.getDay();
    if (scarto < 0 || (scarto === 0 && !ancheOggi)) scarto += 7;
    return piu(scarto);
}

const ora = (d) => new Date(d).toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'});
const giorno = (d) => new Date(d).toLocaleDateString('it-IT', {weekday: 'long', day: 'numeric', month: 'long'});

async function calendariLeggibili() {
    const {status} = await Calendar.requestCalendarPermissionsAsync();
    if (status !== 'granted') throw new Error('permesso del calendario negato');
    return Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
}

async function eventiFra(inizio, fine) {
    const calendari = await calendariLeggibili();
    if (!calendari.length) return [];
    const perId = Object.fromEntries(calendari.map((c) => [c.id, c]));
    const eventi = await Calendar.getEventsAsync(calendari.map((c) => c.id), inizio, fine);
    return eventi
        .map((e) => ({...e, calendario: perId[e.calendarId]}))
        .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
}

function descrivi(e) {
    const quando = e.allDay ? `${giorno(e.startDate)}, tutto il giorno` : `${giorno(e.startDate)} alle ${ora(e.startDate)}`;
    return `"${e.title || 'senza titolo'}" ${quando}`;
}

/** Gli eventi di un giorno, o di più giorni da quello in poi. */
export async function elencaEventi(parola = 'oggi', giorni = 1) {
    const inizio = risolviGiorno(parola, {ancheOggi: true});
    const fine = new Date(inizio);
    fine.setDate(fine.getDate() + Math.max(1, Math.min(31, Number(giorni) || 1)));
    const eventi = await eventiFra(inizio, fine);
    if (!eventi.length) {
        return giorni > 1
            ? `Nessun impegno da ${giorno(inizio)} per ${giorni} giorni.`
            : `Nessun impegno ${giorno(inizio)}.`;
    }
    return eventi.map(descrivi).join('; ') + '.';
}

// Gli eventi di quel giorno il cui titolo somiglia a quello cercato. Senza
// titolo, tutti quelli del giorno: serve a dire cosa c'è quando non trova.
async function cercaEventi(titolo, parola) {
    const inizio = risolviGiorno(parola, {ancheOggi: true});
    const fine = new Date(inizio);
    fine.setDate(fine.getDate() + 1);
    const delGiorno = await eventiFra(inizio, fine);
    const cercato = String(titolo || '').toLowerCase().trim();
    const trovati = cercato
        ? delGiorno.filter((e) => {
            const t = String(e.title || '').toLowerCase();
            return t.includes(cercato) || cercato.includes(t) ||
                cercato.split(/\s+/).filter((p) => p.length > 2).some((p) => t.includes(p));
        })
        : delGiorno;
    return {inizio, delGiorno, trovati};
}

// Il primo passo è sempre lo stesso: trovare l'evento giusto, uno solo, in
// un calendario che si può modificare. Restituisce l'evento, o la frase che
// spiega al modello cosa chiedere all'utente.
async function unEventoSolo(titolo, parola) {
    const {inizio, delGiorno, trovati} = await cercaEventi(titolo, parola);
    if (!trovati.length) {
        return {
            frase: delGiorno.length
                ? `Non ho trovato "${titolo}" ${giorno(inizio)}. Quel giorno ci sono: ${delGiorno.map(descrivi).join('; ')}. Chiedi all'utente quale intende.`
                : `Non ci sono impegni ${giorno(inizio)}: chiedi all'utente se intendeva un altro giorno.`,
        };
    }
    if (trovati.length > 1) {
        return {
            frase: `Ho trovato più eventi: ${trovati.map(descrivi).join('; ')}. Chiedi all'utente quale intende, poi richiama con il titolo esatto.`,
        };
    }
    const evento = trovati[0];
    if (evento.calendario && evento.calendario.allowsModifications === false) {
        return {
            frase: `${descrivi(evento)} sta nel calendario "${evento.calendario.title}", che è di sola lettura: non si può modificare né cancellare da qui. Dillo all'utente.`,
        };
    }
    return {evento};
}

const ripetuto = (e) => Boolean(e.recurrenceRule || e.originalId);

// L'ultima cancellazione, per Impostazioni → Info. Al primo collaudo un
// evento ripetuto risultava cancellato per l'app ma restava in Google
// Calendar e nel calendario Xiaomi: questa riga dice in che calendario e
// di che account stava, come è stato cancellato, e se dopo era davvero
// sparito dal calendario del telefono — cioè se si è fermato qui o dopo,
// nella sincronizzazione dell'account.
let ultimaCancellazione = null;
export const statoCalendario = () => ultimaCancellazione;

async function ancoraLi(evento) {
    const giornoEvento = new Date(evento.startDate);
    giornoEvento.setHours(0, 0, 0, 0);
    const fine = new Date(giornoEvento);
    fine.setDate(fine.getDate() + 1);
    const dopo = await eventiFra(giornoEvento, fine);
    return dopo.some((e) => e.id === evento.id && e.startDate === evento.startDate);
}

/**
 * Elimina un evento. Senza `confermato` non cancella niente: dice cosa ha
 * trovato, perché il modello chieda il sì. Gli eventi che si ripetono
 * vogliono anche sapere se solo questa volta o tutta la serie.
 */
export async function eliminaEvento(titolo, parola, {confermato = false, tuttaLaSerie} = {}) {
    const {evento, frase} = await unEventoSolo(titolo, parola);
    if (!evento) return frase;

    if (ripetuto(evento) && tuttaLaSerie === undefined) {
        return `${descrivi(evento)} si ripete. Chiedi all'utente se cancellare solo questa volta o tutta la serie, poi richiama con all_series.`;
    }
    if (!confermato) {
        return `Ho trovato ${descrivi(evento)}${ripetuto(evento) ? (tuttaLaSerie ? ', tutta la serie' : ', solo questa volta') : ''}. ` +
            'Chiedi all\'utente di confermare la cancellazione, e solo se dice sì richiama con confirmed: true.';
    }

    let modo;
    if (ripetuto(evento) && tuttaLaSerie) {
        // Tutta la serie: l'evento da cui nascono le ripetizioni.
        modo = 'tutta la serie';
        await Calendar.deleteEventAsync(evento.originalId || evento.id);
    } else if (evento.recurrenceRule) {
        // Una volta sola di una serie: Android la segna come annullata.
        modo = 'solo questa volta';
        await Calendar.deleteEventAsync(evento.id, {instanceStartDate: new Date(evento.startDate)});
    } else {
        modo = 'evento singolo';
        await Calendar.deleteEventAsync(evento.id);
    }

    let rimasto = null;
    try {
        rimasto = await ancoraLi(evento);
    } catch (error) {
        // La verifica è un di più: se non riesce, la cancellazione resta fatta.
    }
    const fonte = evento.calendario?.source || {};
    ultimaCancellazione = {
        titolo: evento.title || '',
        calendario: evento.calendario?.title || '',
        account: fonte.isLocalAccount ? 'solo sul telefono' : (fonte.type || 'sconosciuto'),
        sincronizzato: evento.calendario?.isSynced,
        modo,
        rimasto,
        // Dopo un minuto e mezzo si riguarda: se è ricomparso, il telefono
        // l'aveva tolto ma la sincronizzazione di Google l'ha rimesso.
        ricomparso: null,
        alle: Date.now(),
    };
    const questa = ultimaCancellazione;
    if (rimasto === false) {
        attesa(90000)
            .then(() => ancoraLi(evento))
            .then((di_nuovo) => {
                if (ultimaCancellazione === questa) questa.ricomparso = di_nuovo;
            })
            .catch(() => {});
    }

    if (rimasto) {
        return `Ho chiesto di cancellare ${descrivi(evento)}, ma risulta ancora nel calendario del telefono: dillo all'utente, senza dire che è fatto.`;
    }
    return `Cancellato ${descrivi(evento)}${ripetuto(evento) && tuttaLaSerie ? ', con tutta la serie' : ''}.` +
        (fonte.isLocalAccount ? '' : ' Negli altri dispositivi sparisce quando il calendario dell\'account si sincronizza.');
}

/**
 * Sposta o rinomina un evento. Anche qui la conferma: dice cosa cambierà,
 * e lo cambia solo col sì. Un evento che si ripete si cambia tutto insieme,
 * perché Android non permette di cambiarne una volta sola da qui.
 */
export async function modificaEvento(titolo, parola, nuovo = {}, {confermato = false} = {}) {
    const {evento, frase} = await unEventoSolo(titolo, parola);
    if (!evento) return frase;

    const inizioVecchio = new Date(evento.startDate);
    const durata = new Date(evento.endDate) - inizioVecchio;
    const inizio = nuovo.giorno ? risolviGiorno(nuovo.giorno, {ancheOggi: true}) : new Date(inizioVecchio);
    if (nuovo.giorno && nuovo.ora === undefined) {
        inizio.setHours(inizioVecchio.getHours(), inizioVecchio.getMinutes(), 0, 0);
    }
    if (nuovo.ora !== undefined) inizio.setHours(Number(nuovo.ora), Number(nuovo.minuto ?? 0), 0, 0);
    const titoloNuovo = String(nuovo.titolo || '').trim();
    const cambiaQuando = inizio.getTime() !== inizioVecchio.getTime();

    if (!cambiaQuando && !titoloNuovo) return 'Non mi è stato detto cosa cambiare: chiedilo all\'utente.';
    // Spostare una serie da qui sposterebbe anche il suo inizio, e con lui
    // tutte le volte passate: meglio dirlo che farlo male.
    if (cambiaQuando && ripetuto(evento)) {
        return `${descrivi(evento)} si ripete: da qui posso cambiarne il titolo, ma per spostarlo ` +
            'serve l\'app Calendario. Dillo all\'utente.';
    }

    const dopo = `"${titoloNuovo || evento.title}" ${giorno(inizio)} alle ${ora(inizio)}`;
    if (!confermato) {
        return `Ho trovato ${descrivi(evento)}. Diventerebbe ${dopo}` +
            (ripetuto(evento) ? ', e il nuovo titolo vale per tutta la serie' : '') +
            '. Chiedi all\'utente di confermare, e solo se dice sì richiama con confirmed: true.';
    }

    const dettagli = {};
    if (titoloNuovo) dettagli.title = titoloNuovo;
    if (cambiaQuando) {
        dettagli.startDate = inizio;
        dettagli.endDate = new Date(inizio.getTime() + (durata > 0 ? durata : 3600000));
    }
    await Calendar.updateEventAsync(evento.originalId || evento.id, dettagli);
    return `Fatto: ora è ${dopo}.`;
}
