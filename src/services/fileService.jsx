import {NativeModules, Platform} from 'react-native';

// Il ponte con "Salva con nome" e "Apri file" di Android.
const modulo = Platform.OS === 'android' ? NativeModules.JarvisFile : null;

/** Vero se ha salvato, falso se ha annullato. */
export async function salvaFile(nome, testo) {
    if (!modulo) throw new Error('disponibile solo su Android');
    return modulo.salva(nome, testo);
}

/** Il testo del file scelto, o null se ha annullato. */
export async function apriFile() {
    if (!modulo) throw new Error('disponibile solo su Android');
    return modulo.apri();
}
