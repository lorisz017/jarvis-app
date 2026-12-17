import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';

export async function initNotifications() {
    if (!Device.isDevice) return;

    const {status: existingStatus} = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
        const {status} = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== 'granted') {
        console.log('❌ Notifiche non consentite');
        return;
    }

    console.log('✅ Permessi per le notifiche ottenuti');

    const token = (await Notifications.getExpoPushTokenAsync()).data;
    console.log('✅ Expo Push Token:', token);
}

export async function scheduleReminder(message, seconds) {
    await Notifications.scheduleNotificationAsync({
        content: {
            title: "Promemoria J.A.R.V.I.S.",
            body: `Signore, ${message}`,
            sound: 'default',
            priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger: {
            type: 'timeInterval',
            seconds,
            repeats: false,
        },
    });
}

export async function cancelAllReminders() {
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    await Notifications.cancelAllScheduledNotificationsAsync();
    return pending.length;
}

// Promemoria ancora in attesa. L'orario si indica solo quando il trigger
// contiene una data vera: per i promemoria "tra N minuti" il sistema
// restituisce l'intervallo con cui erano stati creati, non quanto manca
// davvero, quindi dedurne un orario darebbe un'ora sbagliata.
export async function listReminders() {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();

    return scheduled.map((item) => {
        const timestamp = item.trigger?.date ?? item.trigger?.value;
        const fireDate = typeof timestamp === 'number' || typeof timestamp === 'string'
            ? new Date(timestamp)
            : null;
        const isValidDate = fireDate && !Number.isNaN(fireDate.getTime());

        return {
            text: item.content?.body || 'promemoria',
            time: isValidDate
                ? fireDate.toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})
                : null,
        };
    });
}

// ============================================================
// NOTIFICHE PROGRAMMATE — quando, quante volte, con che parole.
//
// Il testo lo scrive il modello, con la sua voce di sempre ("Signore, alle
// 17 ha la riunione"): qui non si aggiunge niente davanti, se no diventa
// "Signore, Signore". Il quando può essere fra N secondi (anche 0, cioè
// adesso), oppure un giorno e un'ora; e può ripetersi ogni giorno, ogni
// settimana, o dal lunedì al venerdì.
//
// L'orario è preciso al minuto perché il manifest dichiara USE_EXACT_ALARM:
// senza, Android può ritardare una notifica di parecchi minuti per
// risparmiare batteria, e "alle 16:50" diventerebbe "verso le 17".
// ============================================================

const GIORNI_NOTIFICA = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const RIPETIZIONI = {
    none: '',
    daily: 'ogni giorno',
    weekly: 'ogni settimana',
    weekdays: 'dal lunedì al venerdì',
};

function quandoLeggibile(data) {
    return data.toLocaleDateString('it-IT', {weekday: 'long', day: 'numeric', month: 'long'}) +
        ' alle ' + data.toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'});
}

/**
 * Programma una notifica. `giornoData` è un Date già risolto (il giorno), o
 * null quando si usa `secondi`. Restituisce la frase che dice cosa è stato
 * programmato.
 */
export async function programmaNotifica({testo, titolo, secondi, giornoData, ora, minuto = 0, ripeti = 'none'}) {
    const corpo = String(testo || '').trim();
    if (!corpo) throw new Error('manca il testo della notifica');
    const contenuto = {
        title: String(titolo || '').trim() || 'J.A.R.V.I.S.',
        body: corpo,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        data: {jarvis: true, ripeti},
    };
    const tipo = RIPETIZIONI[ripeti] !== undefined ? ripeti : 'none';

    // Adesso, o fra un po': nessuna ripetizione ha senso qui.
    if (giornoData == null && ora == null) {
        const s = Math.max(0, Math.round(Number(secondi) || 0));
        await Notifications.scheduleNotificationAsync({
            content: contenuto,
            trigger: s < 1 ? null : {type: 'timeInterval', seconds: s, repeats: false},
        });
        if (s < 1) return 'Notifica mandata adesso.';
        return `Notifica programmata per ${quandoLeggibile(new Date(Date.now() + s * 1000))}.`;
    }

    const h = Number(ora ?? 9);
    const m = Number(minuto ?? 0);
    const quando = new Date(giornoData || new Date());
    quando.setHours(h, m, 0, 0);

    if (tipo === 'daily') {
        await Notifications.scheduleNotificationAsync({
            content: contenuto,
            trigger: {type: 'daily', hour: h, minute: m},
        });
        return `Notifica programmata ogni giorno alle ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}.`;
    }
    if (tipo === 'weekly' || tipo === 'weekdays') {
        // Android numera i giorni da 1 (domenica) a 7 (sabato).
        const giorni = tipo === 'weekly' ? [quando.getDay()] : [1, 2, 3, 4, 5];
        for (const g of giorni) {
            await Notifications.scheduleNotificationAsync({
                content: contenuto,
                trigger: {type: 'weekly', weekday: g + 1, hour: h, minute: m},
            });
        }
        const orario = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        return tipo === 'weekly'
            ? `Notifica programmata ogni ${GIORNI_NOTIFICA[quando.getDay()]} alle ${orario}.`
            : `Notifica programmata dal lunedì al venerdì alle ${orario}.`;
    }

    if (quando.getTime() <= Date.now()) {
        return `${quandoLeggibile(quando)} è già passato: chiedi all'utente se intendeva un altro giorno.`;
    }
    await Notifications.scheduleNotificationAsync({
        content: contenuto,
        trigger: {type: 'date', date: quando},
    });
    return `Notifica programmata per ${quandoLeggibile(quando)}.`;
}

/** Le notifiche in attesa, ognuna con il suo quando e la sua ripetizione. */
export async function elencaNotifiche() {
    const programmate = await Notifications.getAllScheduledNotificationsAsync();
    if (!programmate.length) return 'Non ci sono notifiche né promemoria in attesa.';
    const righe = programmate.map((n) => {
        const t = n.trigger || {};
        const testo = n.content?.body || 'promemoria';
        const hm = (h, m) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        if (t.type === 'daily') return `"${testo}" ogni giorno alle ${hm(t.hour, t.minute)}`;
        if (t.type === 'weekly') return `"${testo}" ogni ${GIORNI_NOTIFICA[(t.weekday || 1) - 1]} alle ${hm(t.hour, t.minute)}`;
        const valore = t.date ?? t.value;
        const data = valore != null ? new Date(valore) : null;
        return data && !Number.isNaN(data.getTime()) ? `"${testo}" ${quandoLeggibile(data)}` : `"${testo}"`;
    });
    return righe.join('; ') + '.';
}

/** Annulla quelle il cui testo contiene `filtro`; senza filtro, tutte. */
export async function annullaNotifiche(filtro) {
    const cercato = String(filtro || '').toLowerCase().trim();
    if (!cercato) {
        const tutte = await cancelAllReminders();
        return tutte ? `Annullate tutte le notifiche in attesa (${tutte}).` : 'Non c\'era niente da annullare.';
    }
    const programmate = await Notifications.getAllScheduledNotificationsAsync();
    const scelte = programmate.filter((n) =>
        `${n.content?.title || ''} ${n.content?.body || ''}`.toLowerCase().includes(cercato));
    for (const n of scelte) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    return scelte.length
        ? `Annullate ${scelte.length === 1 ? 'una notifica' : `${scelte.length} notifiche`}: ${scelte.map((n) => `"${n.content?.body}"`).join('; ')}.`
        : `Nessuna notifica in attesa contiene "${filtro}".`;
}

export function parseSecondsFromPhrase(text) {
    const secondMatch = text.match(/tra (\d+)\s?second[oi]/i);
    const minMatch = text.match(/tra (\d+)\s?minut[oi]/i);
    const hourMatch = text.match(/tra (\d+)\s?or[ae]/i);

    if (secondMatch) return parseInt(secondMatch[1], 10);
    if (minMatch) return parseInt(minMatch[1], 10) * 60;
    if (hourMatch) return parseInt(hourMatch[1], 10) * 3600;

    return null;
}

export function parseReminderDetails(text) {
    const timeRegex = /tra (\d+)\s?(second[oi]|minut[oi]|or[ae])/i;
    const timeMatch = text.match(timeRegex);

    if (!timeMatch) return null;

    const number = parseInt(timeMatch[1], 10);
    const unit = timeMatch[2].toLowerCase();
    let seconds;

    if (unit.startsWith('second')) {
        seconds = number;
    } else if (unit.startsWith('minut')) {
        seconds = number * 60;
    } else if (unit.startsWith('or')) {
        seconds = number * 3600;
    } else {
        return null;
    }

    // Estrae il testo del promemoria
    const reminderText = text
        .replace(/ricorda(mi)?/i, '')
        .replace(timeRegex, '')
        .replace(/tra.*/i, '')
        .trim()
        .replace(/^di\s+/i, '')
        .trim() || 'un impegno';

    return {reminderText, seconds};
}
