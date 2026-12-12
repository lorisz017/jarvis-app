import React from 'react';
import {View, Text} from 'react-native';
import {styles, COLORS} from '../styles/mainStyles';
import TastoLiquido from './TastoLiquido';

// Lo schermo condiviso, al posto del radar nella stessa cornice dell'occhio.
//
// Qui non c'è niente da inquadrare: quello che guarda è il telefono stesso,
// e dentro l'app vedrebbe solo l'app. Il riquadro dice quindi soltanto che
// sta guardando e che si può uscire: il senso della cosa è proprio andare
// altrove — una partita, una pagina, un messaggio — e parlargli dalla bolla.
export default function Schermo({attiva, inAttesa, onFotocamera, onChiudi}) {
    return (
        <View style={styles.radarTouchable}>
            <View style={styles.radarWrapper}>
                <View style={styles.occhioVuoto}>
                    <Text style={styles.schermoIcona}>📱</Text>
                    <Text style={styles.occhioAvviso}>
                        Sto guardando il suo schermo, signore. Esca pure
                        dall&apos;app: le parlo dalla bolla e vedo quello che apre.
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
                    {inAttesa ? 'MI STO COLLEGANDO...' : attiva ? 'GUARDO LO SCHERMO...' : 'VISTA IN PAUSA'}
                </Text>
            </View>

            <View style={styles.occhioComandi}>
                <TastoLiquido style={styles.occhioTasto} onPress={onFotocamera}>
                    <Text style={styles.occhioTastoTesto}>FOTOCAMERA</Text>
                </TastoLiquido>
                <TastoLiquido style={styles.occhioTasto} onPress={onChiudi}>
                    <Text style={styles.occhioTastoTesto}>SMETTI</Text>
                </TastoLiquido>
            </View>
        </View>
    );
}
