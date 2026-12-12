import React from 'react';
import {View, Text} from 'react-native';
import {styles, COLORS} from '../styles/mainStyles';
import {scegli, useLingua} from '../utils/lingua';
import TastoLiquido from './TastoLiquido';

// Lo schermo condiviso, al posto del radar nella stessa cornice dell'occhio.
//
// Qui non c'è niente da inquadrare: quello che guarda è il telefono stesso,
// e dentro l'app vedrebbe solo l'app. Il riquadro dice quindi soltanto che
// sta guardando e che si può uscire: il senso della cosa è proprio andare
// altrove — una partita, una pagina, un messaggio — e parlargli dalla bolla.
export default function Schermo({attiva, inAttesa, onFotocamera, onChiudi}) {
    useLingua();
    return (
        <View style={styles.radarTouchable}>
            <View style={styles.radarWrapper}>
                <View style={styles.occhioVuoto}>
                    <Text style={styles.schermoIcona}>📱</Text>
                    <Text style={styles.occhioAvviso}>
                        {scegli(
                            "Sto guardando il suo schermo, signore. Esca pure dall'app: le parlo dalla bolla e vedo quello che apre.",
                            "I'm watching your screen, sir. Feel free to leave the app: I'll talk to you from the bubble and see what you open."
                        )}
                    </Text>
                </View>

                {/* Gli angoli del radar restano: la cornice è la stessa */}
                <View style={[styles.radarCorner, styles.radarCornerTL]}/>
                <View style={[styles.radarCorner, styles.radarCornerTR]}/>
                <View style={[styles.radarCorner, styles.radarCornerBL]}/>
                <View style={[styles.radarCorner, styles.radarCornerBR]}/>
            </View>

            <View style={styles.statusRow}>
                <View style={[styles.statusDot, {backgroundColor: attiva ? COLORS.GREEN : COLORS.AMBER}]}/>
                <Text style={[styles.statusText, {color: attiva ? COLORS.GREEN : COLORS.AMBER}]}>
                    {inAttesa
                        ? scegli('MI STO COLLEGANDO...', 'CONNECTING...')
                        : attiva
                            ? scegli('GUARDO LO SCHERMO...', 'WATCHING THE SCREEN...')
                            : scegli('VISTA IN PAUSA', 'VIEW PAUSED')}
                </Text>
            </View>

            <View style={styles.occhioComandi}>
                <TastoLiquido style={styles.occhioTasto} onPress={onFotocamera}>
                    <Text style={styles.occhioTastoTesto}>{scegli('FOTOCAMERA', 'CAMERA')}</Text>
                </TastoLiquido>
                <TastoLiquido style={styles.occhioTasto} onPress={onChiudi}>
                    <Text style={styles.occhioTastoTesto}>{scegli('SMETTI', 'STOP')}</Text>
                </TastoLiquido>
            </View>
        </View>
    );
}
