import * as FileSystem from 'expo-file-system/legacy';

// Le liste: la spesa, le cose da fare, i film da vedere. Una lista per nome,
// ognuna con le sue voci, tutte in un file sul telefono come la memoria.
//
// I nomi si confrontano senza maiuscole e senza "lista della": "spesa",
// "Lista della spesa" e "la spesa" sono la stessa lista. Le voci uguali non
// si ripetono, perché "aggiungi il latte" detto due volte vuol dire che se
// n'era dimenticato, non che vuole due latti.

const FILE = `${FileSystem.documentDirectory}jarvis-liste.json`;

let liste = null;

function chiave(nome) {
    return String(nome || 'spesa')
        .toLowerCase()
        .trim()
        .replace(/^(la |le |il |i |lo |gli |l')/, '')
        .replace(/^lista (della |delle |dei |degli |del |di |per )?/, '')
        .replace(/^(la |le |il |i |lo |gli |l')/, '')
        .trim() || 'spesa';
}

const uguali = (a, b) => a.toLowerCase().trim() === b.toLowerCase().trim();

async function carica() {
    if (liste) return liste;
    try {
        const info = await FileSystem.getInfoAsync(FILE);
        liste = info.exists ? JSON.parse(await FileSystem.readAsStringAsync(FILE)) : {};
    } catch (error) {
        liste = {};
    }
    if (typeof liste !== 'object' || Array.isArray(liste)) liste = {};
    return liste;
}

async function salva() {
    await FileSystem.writeAsStringAsync(FILE, JSON.stringify(liste));
}

/**
 * Tutte le liste, per l'esportazione. A differenza di `carica`, un file che
 * non si legge qui è un errore: esportare "nessuna lista" al suo posto
 * vorrebbe dire perderle credendole salvate.
 */
export async function tutteLeListe() {
    const info = await FileSystem.getInfoAsync(FILE);
    if (!info.exists) return {};
    return JSON.parse(await FileSystem.readAsStringAsync(FILE));
}

/** Rimpiazza tutte le liste, per un'importazione. */
export async function sostituisciListe(nuove) {
    await FileSystem.writeAsStringAsync(FILE, JSON.stringify(nuove));
    liste = {...nuove};
}

/** Aggiunge una o più voci (separate da virgole o "e"). */
export async function aggiungiAllaLista(nome, voci) {
    await carica();
    const k = chiave(nome);
    const lista = liste[k] || [];
    const nuove = String(voci || '')
        .split(/,|\se\s/)
        .map((v) => v.trim())
        .filter(Boolean);
    if (!nuove.length) return 'Non mi è stato detto cosa aggiungere: chiedilo all\'utente.';
    const aggiunte = [];
    for (const v of nuove) {
        if (!lista.some((x) => uguali(x, v))) {
            lista.push(v);
            aggiunte.push(v);
        }
    }
    liste[k] = lista;
    await salva();
    if (!aggiunte.length) return `Era già tutto nella lista "${k}".`;
    return `Aggiunto alla lista "${k}": ${aggiunte.join(', ')}. Ora ci sono ${lista.length} voci.`;
}

/** Quello che c'è in una lista; senza nome, quali liste esistono. */
export async function leggiLista(nome) {
    await carica();
    if (!nome) {
        const nomi = Object.keys(liste).filter((k) => liste[k].length);
        return nomi.length
            ? `Liste salvate: ${nomi.map((k) => `"${k}" (${liste[k].length})`).join(', ')}.`
            : 'Non ci sono liste salvate.';
    }
    const k = chiave(nome);
    const lista = liste[k] || [];
    return lista.length ? `Nella lista "${k}": ${lista.join(', ')}.` : `La lista "${k}" è vuota.`;
}

/** Toglie delle voci; con `tutta`, svuota la lista. */
export async function togliDallaLista(nome, voci, tutta = false) {
    await carica();
    const k = chiave(nome);
    const lista = liste[k] || [];
    if (tutta) {
        const quante = lista.length;
        delete liste[k];
        await salva();
        return quante ? `Lista "${k}" svuotata (${quante} voci).` : `La lista "${k}" era già vuota.`;
    }
    const daTogliere = String(voci || '').split(/,|\se\s/).map((v) => v.trim()).filter(Boolean);
    const tolte = [];
    liste[k] = lista.filter((x) => {
        const via = daTogliere.some((v) => uguali(x, v) || x.toLowerCase().includes(v.toLowerCase()));
        if (via) tolte.push(x);
        return !via;
    });
    await salva();
    return tolte.length
        ? `Tolto dalla lista "${k}": ${tolte.join(', ')}. Restano ${liste[k].length} voci.`
        : `Nella lista "${k}" non c'era: ${daTogliere.join(', ')}.`;
}
