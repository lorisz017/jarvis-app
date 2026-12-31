import React, {useState, useEffect, useRef} from 'react';
import {Animated, Easing, View, Text, ScrollView, TouchableOpacity, TextInput, Linking} from 'react-native';
import {BlurView} from 'expo-blur';
import {styles} from '../styles/mainStyles';
import FoglioLiquido from './FoglioLiquido';
import TastoLiquido from './TastoLiquido';
import {featureSections} from '../utils/features';
import {scegli, useLingua, localeData} from '../utils/lingua';
import {getVoiceInfo, getUltimoErroreEdge} from '../services/ttsService';
import {statoMemoria} from '../services/memoryService';
import {statoChiavi, setChiave} from '../services/chiaviService';
import {statisticheLive, diagnosticaAudio} from '../services/liveService';
import {statoTimerSvegli} from '../services/overlayService';
import {statoCalendario} from '../services/deviceActions';

const APP_VERSION = '3.6.5';
const GITHUB_PROFILE = 'https://github.com/lorisz017';
const GITHUB_REPO = 'https://github.com/lorisz017/jarvis-app';
const INSPIRATION_REPO = 'https://github.com/FatihMakes/Mark-LIII';

const TABS = [
    {key: 'settings', label: () => scegli('IMPOSTAZIONI', 'SETTINGS')},
    {key: 'features', label: () => scegli('FUNZIONI', 'FEATURES')},
    {key: 'about', label: () => 'INFO'},
];

// Una chiave. Non mostra mai quella che c'è — né la propria né quella
// arrivata con l'installazione — perché una chiave visibile è una chiave che
// finisce in uno screenshot. Dice solo da dove viene e quanto è lunga.
function RigaChiave({dati, onSalva}) {
    useLingua();
    const [valore, setValore] = useState('');
    const [salvata, setSalvata] = useState(false);

    const salva = async () => {
        await onSalva(dati.id, valore);
        setValore('');
        setSalvata(true);
        setTimeout(() => setSalvata(false), 2500);
    };

    const stato = dati.origine === 'tua'
        ? scegli(`impostata da lei · ${dati.lunghezza} caratteri`, `set by you · ${dati.lunghezza} characters`)
        : dati.origine === 'installazione'
            ? scegli(
                `inclusa in questa installazione · ${dati.lunghezza} caratteri`,
                `included in this install · ${dati.lunghezza} characters`
            )
            : dati.necessaria
                ? scegli('MANCANTE — serve questa', 'MISSING — this one is needed')
                : scegli('non impostata', 'not set');

    return (
        <View style={styles.chiaveRiga}>
            <View style={styles.chiaveIntestazione}>
                <Text style={styles.chiaveNome}>{dati.nome}</Text>
                <Text style={[
                    styles.chiaveStato,
                    dati.origine === 'mancante' && dati.necessaria && styles.chiaveStatoMancante,
                ]}>
                    {salvata ? scegli('salvata', 'saved') : stato}
                </Text>
            </View>

            <Text style={styles.settingsHint}>{scegli(dati.aCosaServe, dati.aCosaServeEn)}</Text>

            <View style={styles.chiaveCampoRiga}>
                <TextInput
                    style={styles.chiaveCampo}
                    value={valore}
                    onChangeText={setValore}
                    placeholder={dati.origine === 'mancante'
                        ? scegli('Incolli la chiave', 'Paste the key')
                        : scegli('Incolli per sostituirla', 'Paste to replace it')}
                    placeholderTextColor="rgba(200, 244, 255, 0.35)"
                    autoCapitalize="none"
                    autoCorrect={false}
                />
                <TastoLiquido
                    style={[styles.chiaveSalva, !valore.trim() && styles.benvenutoTastoSpento]}
                    onPress={salva}
                    disabled={!valore.trim()}
                    raggio={14}
                >
                    <Text style={styles.chiaveSalvaTesto}>{scegli('SALVA', 'SAVE')}</Text>
                </TastoLiquido>
            </View>

            <TastoLiquido style={styles.chiaveDove} onPress={() => Linking.openURL(dati.dove)} raggio={12}>
                <Text style={styles.chiaveDoveTesto}>{scegli('Dove si prende →', 'Where to get it →')}</Text>
            </TastoLiquido>
        </View>
    );
}

// Il riepilogo d'apertura e la schermata: dicono se, chiudendo l'app dalle
// recenti, la schermata rinasce davvero o se il processo resta vivo.
function riepilogoInInfo(voce) {
    const ora = (quando) => (quando ? new Date(quando).toLocaleTimeString(localeData(), {hour: '2-digit', minute: '2-digit'}) : '—');
    const stato = !voce.riepilogo
        ? scegli('non ancora partito', 'not sent yet')
        : voce.riepilogo === 'mandato'
            ? scegli(`mandato alle ${ora(voce.riepilogoAlle)}`, `sent at ${ora(voce.riepilogoAlle)}`)
            : voce.riepilogo === 'spento'
                ? scegli('spento nelle impostazioni', 'off in the settings')
                : `${voce.riepilogo} (${ora(voce.riepilogoAlle)})`;
    return scegli(
        `Riepilogo d'apertura: ${stato}. Schermata aperta ${voce.schermateNate || 0} volte, l'ultima alle ${ora(voce.schermataNataAlle)}.`,
        `Opening briefing: ${stato}. Screen opened ${voce.schermateNate || 0} times, the last at ${ora(voce.schermataNataAlle)}.`
    );
}

// L'ultima azione chiesta dal modello, e se i timer restano vivi con l'app
// dietro. Se dalla bolla una ricerca non torna, qui si legge se è ancora in
// attesa e da quanto — e se i timer erano spenti, la causa è quella.
function azioneInInfo(voce) {
    const timer = voce.timer === 'attivi'
        ? scegli('attivi', 'on')
        : voce.timer === 'spenti'
            ? scegli('spenti', 'off')
            : voce.timer || '—';
    const timerFrase = scegli(`Timer con l'app dietro: ${timer}.`, `Timers with the app in the background: ${timer}.`);
    if (!voce.ultimaAzione) {
        return `${scegli('Nessuna azione ancora chiesta.', 'No action requested yet.')} ${timerFrase}`;
    }
    const dove = voce.ultimaAzioneFuori ? scegli('con l\'app dietro', 'with the app in the background') : scegli('con l\'app aperta', 'with the app open');
    const secondi = (ms) => (ms / 1000).toFixed(1);
    const come = voce.ultimaAzioneDurata
        ? scegli(`finita in ${secondi(voce.ultimaAzioneDurata)} s`, `done in ${secondi(voce.ultimaAzioneDurata)} s`)
        : scegli(
            `ancora in attesa da ${secondi(Date.now() - voce.ultimaAzioneInizio)} s`,
            `still waiting for ${secondi(Date.now() - voce.ultimaAzioneInizio)} s`
        );
    return `${scegli('Ultima azione', 'Last action')}: ${voce.ultimaAzione}, ${dove}, ${come}. ${timerFrase}`;
}

// Le riprese dopo una caduta della connessione. Zero, se la rete regge, è
// il numero normale: dice solo che non è mai servita.
function ripreseInInfo(voce) {
    if (voce.ripresaRifiutata) {
        return scegli('Ripresa dopo una caduta: il server non la accetta, quindi è spenta.',
            'Resuming after a drop: the server does not accept it, so it is off.');
    }
    const ora = voce.ultimaRipresaAlle
        ? new Date(voce.ultimaRipresaAlle).toLocaleTimeString(localeData(), {hour: '2-digit', minute: '2-digit'})
        : '';
    return scegli(
        `Connessione ripresa dopo una caduta: ${voce.riprese || 0} volte${ora ? `, l'ultima alle ${ora}` : ''}; non riuscita: ${voce.ripreseFallite || 0}.`,
        `Connection resumed after a drop: ${voce.riprese || 0} times${ora ? `, the last at ${ora}` : ''}; failed: ${voce.ripreseFallite || 0}.`
    );
}

// L'ultima cancellazione dal calendario: dove stava l'evento, come è stato
// cancellato, e se dopo era sparito dal calendario del telefono.
function calendarioInInfo() {
    const c = statoCalendario();
    if (!c) return scegli('Nessun evento cancellato da quando l\'app è aperta.', 'No event deleted since the app opened.');
    const ora = new Date(c.alle).toLocaleTimeString(localeData(), {hour: '2-digit', minute: '2-digit'});
    const esito = c.rimasto === null
        ? scegli('verifica non riuscita', 'check failed')
        : c.rimasto
            ? scegli('ancora presente nel telefono', 'still on the phone')
            : c.ricomparso === true
                ? scegli('sparito dal telefono ma ricomparso dopo un minuto e mezzo', 'gone from the phone but back after a minute and a half')
                : c.ricomparso === false
                    ? scegli('sparito dal telefono, e ancora sparito dopo un minuto e mezzo', 'gone from the phone, and still gone after a minute and a half')
                    : scegli('sparito dal telefono (ricontrollo dopo un minuto e mezzo)', 'gone from the phone (rechecking after a minute and a half)');
    return scegli(
        `Ultima cancellazione alle ${ora}: "${c.titolo}" dal calendario "${c.calendario}" (account ${c.account}${c.sincronizzato === false ? ', non sincronizzato' : ''}), ${c.modo}, ${esito}.`,
        `Last deletion at ${ora}: "${c.titolo}" from calendar "${c.calendario}" (account ${c.account}${c.sincronizzato === false ? ', not synced' : ''}), ${c.modo}, ${esito}.`
    );
}

function ToggleRow({label, value, onToggle}) {
    useLingua();
    // Nell'istante in cui l'interruttore cambia, la pastiglia si gonfia appena
    // e si vela di vetro. Un battito solo: subito dopo è di nuovo la pastiglia
    // di prima, perché è a riposo che deve restare leggibile.
    const cambio = useRef(new Animated.Value(0)).current;
    const primoGiro = useRef(true);

    useEffect(() => {
        if (primoGiro.current) {
            primoGiro.current = false;
            return;
        }

        Animated.sequence([
            Animated.timing(cambio, {
                toValue: 1,
                duration: 120,
                easing: Easing.out(Easing.quad),
                useNativeDriver: true,
            }),
            Animated.spring(cambio, {
                toValue: 0,
                useNativeDriver: true,
                damping: 14,
                stiffness: 200,
                mass: 0.7,
            }),
        ]).start();
    }, [value, cambio]);

    return (
        <TastoLiquido style={styles.settingsRow} onPress={onToggle} raggio={14}>
            <Text style={styles.settingsRowLabel}>{label}</Text>
            <Animated.View
                style={[
                    styles.settingsToggle,
                    value && styles.settingsToggleOn,
                    {
                        transform: [{
                            scale: cambio.interpolate({inputRange: [0, 1], outputRange: [1, 1.09]}),
                        }],
                    },
                ]}
            >
                <Text style={[styles.settingsToggleText, value && styles.settingsToggleTextOn]}>
                    {value ? scegli('ATTIVA', 'ON') : scegli('SPENTA', 'OFF')}
                </Text>
                <Animated.View
                    pointerEvents="none"
                    style={{
                        position: 'absolute',
                        top: 0, left: 0, right: 0, bottom: 0,
                        borderRadius: 999,
                        overflow: 'hidden',
                        opacity: cambio.interpolate({inputRange: [0, 1], outputRange: [0, 0.6]}),
                    }}
                >
                    <BlurView intensity={40} tint="light" style={{flex: 1}}/>
                </Animated.View>
            </Animated.View>
        </TastoLiquido>
    );
}

export default function SettingsModal({
                                          isVisible,
                                          onClose,
                                          homeCity,
                                          setHomeCity,
                                          isVoiceEnabled,
                                          onToggleVoice,
                                          isBriefingEnabled,
                                          setIsBriefingEnabled,
                                          onSelectVoice,
                                          isOverlayEnabled,
                                          onToggleOverlay,
                                          isCommandModeEnabled,
                                          onToggleCommandMode,
                                          apriConversazioneAllAvvio,
                                          onToggleApriAllAvvio,
                                          vistaContinua,
                                          onToggleVistaContinua,
                                          buongiorno,
                                          onCambiaBuongiorno,
                                          lingua,
                                          onCambiaLingua,
                                          memoria,
                                          onSalvaNota,
                                          onDimentica,
                                          onRileggiMemoria,
                                          onEsporta,
                                          onImporta,
                                      }) {
    useLingua();
    const [activeTab, setActiveTab] = useState('settings');
    // La voce viene scelta alla prima frase pronunciata: si rilegge ogni volta
    // che il pannello si apre, così mostra sempre lo stato aggiornato.
    const [voiceInfo, setVoiceInfo] = useState(getVoiceInfo);
    const [erroreVoce, setErroreVoce] = useState(null);
    // La nota si modifica qui e si salva quando si smette di scriverla: farlo
    // a ogni lettera vorrebbe dire scrivere su disco a ogni tasto.
    const [nota, setNotaLocale] = useState(memoria?.nota || '');
    // Com'è andata al file, non cosa c'è dentro: senza questo, una scrittura
    // fallita si scopre solo riaprendo l'app e trovando il vuoto.
    const [diagnosi, setDiagnosi] = useState(null);
    const [chiavi, setChiavi] = useState(statoChiavi);
    // Perché la voce esce a pezzi su un telefono che non si ha in mano.
    const [voce, setVoce] = useState(null);
    // Salvare solo quando si esce dalla casella non bastava: chiudendo il
    // pannello con un tocco, la casella non perde il fuoco e quello che era
    // stato scritto non veniva mai salvato. Ora si salva da solo poco dopo
    // l'ultimo tasto, e comunque prima che il pannello si chiuda.
    const attesaSalvataggio = useRef(null);
    const notaRef = useRef(nota);
    notaRef.current = nota;

    const salvaNota = (testo) => {
        clearTimeout(attesaSalvataggio.current);
        attesaSalvataggio.current = null;
        onSalvaNota?.(testo);
    };

    const scriviNota = (testo) => {
        setNotaLocale(testo);
        clearTimeout(attesaSalvataggio.current);
        // Mezzo secondo dopo l'ultimo tasto: scrivere a ogni lettera
        // vorrebbe dire toccare il disco a ogni battuta.
        attesaSalvataggio.current = setTimeout(() => salvaNota(testo), 500);
    };

    useEffect(() => {
        if (!isVisible) return;
        setVoiceInfo(getVoiceInfo());
        setErroreVoce(getUltimoErroreEdge());
        onRileggiMemoria?.();
        setDiagnosi(statoMemoria());
        setChiavi(statoChiavi());

        let vivo = true;
        Promise.all([diagnosticaAudio(), statoTimerSvegli()]).then(([motore, timer]) => {
            if (vivo) setVoce({...statisticheLive(), motore, timer});
        });
        return () => {
            vivo = false;
        };
    }, [isVisible, memoria]);

    // Il pannello si chiude: quello che è rimasto nella casella va salvato
    // adesso, non alla prossima apertura.
    useEffect(() => {
        if (isVisible) return;
        if (attesaSalvataggio.current) salvaNota(notaRef.current);
    }, [isVisible]);

    useEffect(() => () => clearTimeout(attesaSalvataggio.current), []);

    // Se la memoria cambia da fuori — perché se l'è annotata lui mentre si
    // parlava — la casella deve rifletterlo invece di restare indietro.
    useEffect(() => {
        setNotaLocale(memoria?.nota || '');
    }, [memoria?.nota]);

    return (
        <FoglioLiquido visibile={isVisible} onChiudi={onClose} stile={styles.settingsSheet}>
                    <View style={styles.settingsTabRow}>
                        {TABS.map((tab) => (
                            <TastoLiquido
                                key={tab.key}
                                raggio={12}
                                style={[styles.settingsTab, activeTab === tab.key && styles.settingsTabActive]}
                                onPress={() => setActiveTab(tab.key)}
                            >
                                <Text
                                    style={[
                                        styles.settingsTabText,
                                        activeTab === tab.key && styles.settingsTabTextActive,
                                    ]}
                                >
                                    {tab.label()}
                                </Text>
                            </TastoLiquido>
                        ))}
                    </View>

                    <ScrollView style={styles.settingsScroll}>
                        {activeTab === 'settings' && (
                            <View>
                                {/* Per prima, perché chi non legge l'italiano deve poterla
                                    trovare senza leggere niente: le due lingue sono scritte
                                    ciascuna nella propria. */}
                                <Text style={styles.settingsSectionTitle}>{scegli('LINGUA', 'LANGUAGE')}</Text>
                                <View style={styles.settingsTabRow}>
                                    {[
                                        {id: 'it', nome: 'ITALIANO'},
                                        {id: 'en', nome: 'ENGLISH'},
                                    ].map((voceLingua) => (
                                        <TastoLiquido
                                            key={voceLingua.id}
                                            raggio={12}
                                            style={[styles.settingsTab, lingua === voceLingua.id && styles.settingsTabActive]}
                                            onPress={() => onCambiaLingua?.(voceLingua.id)}
                                        >
                                            <Text
                                                style={[
                                                    styles.settingsTabText,
                                                    lingua === voceLingua.id && styles.settingsTabTextActive,
                                                ]}
                                            >
                                                {voceLingua.nome}
                                            </Text>
                                        </TastoLiquido>
                                    ))}
                                </View>
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        "Cambia le scritte dell'app. J.A.R.V.I.S. capisce e parla molte lingue da sé: gli si parla nella propria, e risponde in quella.",
                                        'Changes the text in the app. J.A.R.V.I.S. understands and speaks many languages on its own: talk to it in yours, and it answers in it.'
                                    )}
                                </Text>

                                <Text style={styles.settingsSectionTitle}>{scegli('BOLLA FLOTTANTE', 'FLOATING BUBBLE')}</Text>
                                <ToggleRow
                                    label={scegli('Resta sopra le altre app', 'Stays over other apps')}
                                    value={isOverlayEnabled}
                                    onToggle={onToggleOverlay}
                                />
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        "Uscendo dall'app resta un cerchio sullo schermo. Un tocco apre lì la conversazione continua: si parla e basta, senza rientrare. Una pressione lunga riapre l'app. Si trascina dove serve, e trascinandola sulla linguetta in basso si toglie. Android chiede un permesso a parte la prima volta.",
                                        'When you leave the app, a circle stays on the screen. A tap opens the continuous conversation right there: just talk, without going back in. A long press reopens the app. Drag it wherever you like, and drop it on the tab at the bottom to remove it. Android asks for a separate permission the first time.'
                                    )}
                                </Text>

                                <Text style={styles.settingsSectionTitle}>{scegli('CONVERSAZIONE', 'CONVERSATION')}</Text>
                                <ToggleRow
                                    label={scegli("Aprila all'avvio", 'Open it at startup')}
                                    value={apriConversazioneAllAvvio}
                                    onToggle={onToggleApriAllAvvio}
                                />
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        "Con questa accesa si apre l'app e si parla, senza toccare niente. Spenta, la conversazione si apre toccando il cerchio.",
                                        'With this on, you open the app and talk, without touching anything. With it off, the conversation opens when you tap the circle.'
                                    )}
                                </Text>

                                <Text style={styles.settingsSectionTitle}>{scegli('SCHERMO CONDIVISO', 'SHARED SCREEN')}</Text>
                                <ToggleRow
                                    label={scegli('Vista continua', 'Continuous view')}
                                    value={vistaContinua}
                                    onToggle={onToggleVistaContinua}
                                />
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        "Spenta, lo schermo gli arriva solo quando gli parla: guarda nel momento della domanda e risponde su quello. Accesa, vede tutto quello che succede mentre usa il telefono, e può dire cosa ha fatto prima — ma manda un'immagine ogni volta che lo schermo cambia, e consuma molto di più della chiave.",
                                        'With it off, the screen reaches it only when you speak: it looks at the moment of the question and answers on that. With it on, it sees everything that happens while you use the phone, and can tell what you did before — but it sends a picture every time the screen changes, and uses much more of the key.'
                                    )}
                                </Text>

                                <Text style={styles.settingsSectionTitle}>{scegli('RIEPILOGO DI APERTURA', 'OPENING BRIEFING')}</Text>
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        "Città usata per il meteo del riepilogo che ascolta all'avvio.",
                                        'City used for the weather in the briefing you hear at startup.'
                                    )}
                                </Text>
                                <TextInput
                                    style={styles.settingsInput}
                                    value={homeCity}
                                    onChangeText={setHomeCity}
                                    placeholder={scegli('La sua città', 'Your city')}
                                    placeholderTextColor="rgba(200, 244, 255, 0.35)"
                                />
                                <ToggleRow
                                    label={scegli("Riepilogo all'avvio", 'Briefing at startup')}
                                    value={isBriefingEnabled}
                                    onToggle={() => setIsBriefingEnabled(!isBriefingEnabled)}
                                />

                                {buongiorno ? (
                                <>
                                <Text style={styles.settingsSectionTitle}>{scegli('BUONGIORNO', 'GOOD MORNING')}</Text>
                                <ToggleRow
                                    label={scegli('Buongiorno ogni mattina', 'Good morning every day')}
                                    value={buongiorno.attivo}
                                    onToggle={() => onCambiaBuongiorno?.({attivo: !buongiorno.attivo})}
                                />
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        "A quest'ora arriva una notifica: toccandola J.A.R.V.I.S. le dice le cose scelte qui sotto, con la sua voce.",
                                        'At this time a notification arrives: tap it and J.A.R.V.I.S. tells you the things chosen below, in its own voice.'
                                    )}
                                </Text>
                                <View style={styles.settingsTabRow}>
                                    {[
                                        {etichetta: '− 1h', cambio: {ora: (buongiorno.ora + 23) % 24}},
                                        {etichetta: '+ 1h', cambio: {ora: (buongiorno.ora + 1) % 24}},
                                        {etichetta: '− 5′', cambio: {minuto: (buongiorno.minuto + 55) % 60}},
                                        {etichetta: '+ 5′', cambio: {minuto: (buongiorno.minuto + 5) % 60}},
                                    ].map((tasto) => (
                                        <TastoLiquido
                                            key={tasto.etichetta}
                                            raggio={12}
                                            style={styles.settingsTab}
                                            onPress={() => onCambiaBuongiorno?.(tasto.cambio)}
                                        >
                                            <Text style={styles.settingsTabText}>{tasto.etichetta}</Text>
                                        </TastoLiquido>
                                    ))}
                                </View>
                                <Text style={[styles.settingsHint, {textAlign: 'center', fontSize: 22, letterSpacing: 3}]}>
                                    {`${String(buongiorno.ora).padStart(2, '0')}:${String(buongiorno.minuto - (buongiorno.minuto % 5)).padStart(2, '0')}`}
                                </Text>
                                <ToggleRow
                                    label={scegli('Il meteo', 'The weather')}
                                    value={buongiorno.meteo}
                                    onToggle={() => onCambiaBuongiorno?.({meteo: !buongiorno.meteo})}
                                />
                                <ToggleRow
                                    label={scegli('Gli impegni del giorno', "The day's appointments")}
                                    value={buongiorno.impegni}
                                    onToggle={() => onCambiaBuongiorno?.({impegni: !buongiorno.impegni})}
                                />
                                <ToggleRow
                                    label={scegli('Le notifiche di oggi', "Today's notifications")}
                                    value={buongiorno.notifiche}
                                    onToggle={() => onCambiaBuongiorno?.({notifiche: !buongiorno.notifiche})}
                                />
                                <ToggleRow
                                    label={scegli('La lista della spesa', 'The shopping list')}
                                    value={buongiorno.spesa}
                                    onToggle={() => onCambiaBuongiorno?.({spesa: !buongiorno.spesa})}
                                />
                                </>
                                ) : null}

                                <Text style={styles.settingsSectionTitle}>{scegli('VOCE', 'VOICE')}</Text>
                                <ToggleRow
                                    label={scegli('Risposta vocale', 'Spoken reply')}
                                    value={isVoiceEnabled}
                                    onToggle={onToggleVoice}
                                />
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        'Con la voce spenta J.A.R.V.I.S. risponde solo a schermo, anche in conversazione: continua ad ascoltare e a capire, ma non parla.',
                                        "With the voice off J.A.R.V.I.S. answers on screen only, even in the conversation: it keeps listening and understanding, but doesn't speak."
                                    )}
                                </Text>

                                {isCommandModeEnabled ? (
                                <>
                                <Text style={styles.settingsSectionTitle}>{scegli('VOCE NATURALE', 'NATURAL VOICE')}</Text>
                                {erroreVoce ? (
                                    <Text style={styles.settingsHint}>
                                        {scegli(
                                            'Ultimo tentativo con la voce principale non riuscito: ',
                                            'Last attempt with the main voice failed: '
                                        )}
                                        {erroreVoce}
                                        {scegli('. Sta parlando la voce di riserva.', '. The backup voice is speaking.')}
                                    </Text>
                                ) : null}
                                {voiceInfo.available.length ? (
                                    <>
                                        <Text style={styles.settingsHint}>
                                            {scegli(
                                                'Tocchi una voce per usarla: cambia dalla frase successiva. Se questa voce non fosse raggiungibile, J.A.R.V.I.S. scende da solo su quella di riserva senza restare muto.',
                                                "Tap a voice to use it: it changes from the next sentence. If this voice can't be reached, J.A.R.V.I.S. falls back to the backup one by itself instead of going silent."
                                            )}
                                        </Text>
                                        {voiceInfo.available.map((nome) => {
                                            const inUso = nome === voiceInfo.selected;
                                            return (
                                                <TouchableOpacity
                                                    key={nome}
                                                    style={[styles.voiceItem, inUso && styles.selectedVoiceItem]}
                                                    onPress={() => {
                                                        onSelectVoice(nome);
                                                        setVoiceInfo(getVoiceInfo());
                                                    }}
                                                >
                                                    <Text style={styles.voiceText}>
                                                        {inUso ? '● ' : '   '}
                                                        {nome.replace(/^it-IT-|Neural$|MultilingualNeural$/g, '')}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </>
                                ) : (
                                    <Text style={styles.settingsHint}>
                                        {scegli(
                                            'Nessuna voce disponibile: si usa quella di sistema.',
                                            'No voice available: the system one is used.'
                                        )}
                                    </Text>
                                )}
                                </>
                                ) : null}
                                <Text style={styles.settingsSectionTitle}>{scegli('MODALITÀ COMANDI', 'COMMAND MODE')}</Text>
                                <ToggleRow
                                    label={scegli('Mostra la modalità a comandi', 'Show command mode')}
                                    value={isCommandModeEnabled}
                                    onToggle={onToggleCommandMode}
                                />
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        "È il modo precedente: si registra una frase, viene trascritta e il modello risponde a comandi. Funziona, ma è più lento e capisce meno — la conversazione sente la voce, non un testo ripulito. Accendendola compare una leva in cima alla schermata per passare dall'una all'altra.",
                                        'The older way: a sentence is recorded, transcribed, and the model answers with commands. It works, but it is slower and understands less — the conversation hears the voice, not a cleaned-up text. Turning it on adds a switch at the top of the screen to move between the two. It speaks Italian only.'
                                    )}
                                </Text>

                                <Text style={styles.settingsSectionTitle}>{scegli('I SUOI DATI', 'YOUR DATA')}</Text>
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        "Un file con tutto: memoria, liste, conversazione, impostazioni e notifiche in attesa. Serve a cambiare telefono o app senza ripartire da zero. Le chiavi API non ci sono. Chi apre il file legge tutto il resto: non lo condivida, e importi solo file suoi.",
                                        'One file with everything: memory, lists, conversation, settings and pending notifications. It lets you change phone or app without starting over. The API keys are not in it. Whoever opens the file can read the rest: do not share it, and only import your own files.'
                                    )}
                                </Text>
                                <View style={styles.settingsTabRow}>
                                    <TastoLiquido raggio={12} style={styles.settingsTab} onPress={() => onEsporta?.(APP_VERSION)}>
                                        <Text style={styles.settingsTabText}>{scegli('ESPORTA', 'EXPORT')}</Text>
                                    </TastoLiquido>
                                    <TastoLiquido raggio={12} style={styles.settingsTab} onPress={() => onImporta?.()}>
                                        <Text style={styles.settingsTabText}>{scegli('IMPORTA', 'IMPORT')}</Text>
                                    </TastoLiquido>
                                </View>

                                <Text style={styles.settingsSectionTitle}>{scegli('MEMORIA', 'MEMORY')}</Text>
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        'Quello che scrive qui J.A.R.V.I.S. lo sa sempre: chi è, di cosa si occupa, che dispositivi possiede. Serve a rispondere senza doverglielo ripetere ogni volta.',
                                        'What you write here J.A.R.V.I.S. always knows: who you are, what you do, which devices you own. It lets it answer without you repeating it every time.'
                                    )}
                                </Text>
                                <TextInput
                                    style={styles.memoriaInput}
                                    value={nota}
                                    onChangeText={scriviNota}
                                    onBlur={() => salvaNota(nota)}
                                    placeholder={scegli('Mi chiamo... lavoro come... ho un...', 'My name is... I work as... I have a...')}
                                    placeholderTextColor="rgba(200, 244, 255, 0.35)"
                                    multiline
                                    textAlignVertical="top"
                                />

                                {memoria?.ricordi?.length ? (
                                    <>
                                        <Text style={styles.settingsHint}>
                                            {scegli(
                                                'Cose che si è annotato da solo parlando con lei. Tocchi una voce per farla dimenticare.',
                                                'Things it noted down by itself while talking with you. Tap one to make it forget.'
                                            )}
                                        </Text>
                                        {memoria.ricordi.map((ricordo, indice) => (
                                            <TouchableOpacity
                                                key={`${indice}-${ricordo}`}
                                                style={styles.ricordoRiga}
                                                onPress={() => onDimentica?.(indice)}
                                            >
                                                <Text style={styles.ricordoTesto}>{ricordo}</Text>
                                                <Text style={styles.ricordoScarta}>✕</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </>
                                ) : (
                                    <Text style={styles.settingsHint}>
                                        {scegli(
                                            'Non si è ancora annotato niente da solo: lo fa quando le sente dire qualcosa che resterà vero anche fra un mese.',
                                            "It hasn't noted anything by itself yet: it does when it hears you say something that will still be true in a month."
                                        )}
                                    </Text>
                                )}

                                {diagnosi ? (
                                    <Text style={styles.settingsHint}>
                                        {diagnosi.erroreScrittura
                                            ? scegli(
                                                `⚠ L'ultimo salvataggio non è riuscito: ${diagnosi.erroreScrittura}`,
                                                `⚠ The last save failed: ${diagnosi.erroreScrittura}`
                                            )
                                            : diagnosi.erroreLettura
                                                ? scegli(
                                                    `⚠ La memoria non si è potuta rileggere: ${diagnosi.erroreLettura}`,
                                                    `⚠ The memory could not be read back: ${diagnosi.erroreLettura}`
                                                )
                                                : diagnosi.nelPrompt
                                                    ? scegli(
                                                        `Nel prompt: ${diagnosi.nota} caratteri di nota e ${diagnosi.ricordi} ricordi, ${diagnosi.nelPrompt} caratteri in tutto. Salvataggi riusciti: ${diagnosi.scritture}.`,
                                                        `In the prompt: ${diagnosi.nota} characters of note and ${diagnosi.ricordi} memories, ${diagnosi.nelPrompt} characters in all. Successful saves: ${diagnosi.scritture}.`
                                                    )
                                                    : scegli(
                                                        'Nel prompt non va niente: la memoria è vuota. Se ha appena scritto qualcosa qui sopra, tocchi fuori dalla casella per salvarla.',
                                                        'Nothing goes into the prompt: the memory is empty. If you just wrote something above, tap outside the box to save it.'
                                                    )}
                                        {diagnosi.fileEsisteva === false && !diagnosi.scritture
                                            ? scegli(' Il file non esiste ancora.', " The file doesn't exist yet.")
                                            : ''}
                                    </Text>
                                ) : null}

                                <Text style={styles.settingsSectionTitle}>{scegli('CONFIGURAZIONE', 'CONFIGURATION')}</Text>
                                <Text style={styles.settingsHint}>
                                    {scegli(
                                        "Le chiavi dei servizi. Restano su questo telefono e non passano da nessuna altra parte. Quella che scrive qui ha la precedenza su quella eventualmente inclusa nell'installazione; svuotando il campo e salvando si torna a quest'ultima.",
                                        'The service keys. They stay on this phone and go nowhere else. The one you write here takes precedence over any key included in the install; emptying the field and saving goes back to the included one.'
                                    )}
                                </Text>

                                {chiavi.map((dati) => (
                                    <RigaChiave
                                        key={dati.id}
                                        dati={dati}
                                        onSalva={async (id, valore) => {
                                            await setChiave(id, valore);
                                            setChiavi(statoChiavi());
                                        }}
                                    />
                                ))}

                            </View>
                        )}

                        {activeTab === 'features' && (
                            <View>
                                {featureSections().map((section) => (
                                    <View key={section.title}>
                                        <Text style={styles.settingsSectionTitle}>{section.title}</Text>
                                        {section.items.map((item) => (
                                            <View key={item.name} style={styles.featureItem}>
                                                <Text style={styles.featureName}>{item.name}</Text>
                                                <Text style={styles.featureExample}>{item.example}</Text>
                                            </View>
                                        ))}
                                    </View>
                                ))}
                            </View>
                        )}

                        {activeTab === 'about' && (
                            <View>
                                <Text style={styles.aboutTitle}>J.A.R.V.I.S.</Text>
                                <Text style={styles.aboutSubtitle}>Just A Rather Very Intelligent System</Text>
                                <Text style={styles.aboutVersion}>{scegli('Versione', 'Version')} {APP_VERSION}</Text>

                                <Text style={styles.settingsSectionTitle}>{scegli('VOCE DELLA CONVERSAZIONE', 'CONVERSATION VOICE')}</Text>
                                <Text style={styles.aboutText}>
                                    {voce
                                        ? [
                                            scegli(`Conversazioni aperte: ${voce.sessioni}.`, `Conversations opened: ${voce.sessioni}.`),
                                            scegli(
                                                `Microfono ${voce.motore?.microfonoAcceso ? 'acceso' : 'fermo'}, altoparlante ${
                                                    voce.motore?.altoparlanteAcceso ? 'acceso' : 'fermo'
                                                }.`,
                                                `Microphone ${voce.motore?.microfonoAcceso ? 'on' : 'off'}, speaker ${
                                                    voce.motore?.altoparlanteAcceso ? 'on' : 'off'
                                                }.`
                                            ),
                                            scegli(
                                                `Pezzi da quando l'app è aperta: ${voce.pezziMicrofono} dal microfono, ${voce.pezziVoce} di voce.`,
                                                `Chunks since the app opened: ${voce.pezziMicrofono} from the microphone, ${voce.pezziVoce} of voice.`
                                            ),
                                            scegli(
                                                `Interruzioni: ${voce.interruzioniLocali} decise dall'app, ${voce.interruzioniServer} dal server.`,
                                                `Interruptions: ${voce.interruzioniLocali} by the app, ${voce.interruzioniServer} by the server.`
                                            ),
                                            voce.ultimaAttesa
                                                ? scegli(
                                                    `Ultima risposta a una frase scritta: ${(voce.ultimaAttesa / 1000).toFixed(1)} secondi di attesa.`,
                                                    `Last reply to a typed sentence: ${(voce.ultimaAttesa / 1000).toFixed(1)} seconds of waiting.`
                                                )
                                                : scegli('Nessuna frase scritta ancora misurata.', 'No typed sentence measured yet.'),
                                            scegli(
                                                `Fotogrammi mandati: ${voce.fotogrammi || 0}, arrivati senza conversazione pronta: ${voce.fotogrammiScartati || 0}.`,
                                                `Frames sent: ${voce.fotogrammi || 0}, arrived with no conversation ready: ${voce.fotogrammiScartati || 0}.`
                                            ),
                                            riepilogoInInfo(voce),
                                            azioneInInfo(voce),
                                            ripreseInInfo(voce),
                                            calendarioInInfo(),
                                            voce.ultimaChiusura
                                                ? scegli(
                                                    `Chiusure non volute: ${voce.chiusureNonVolute}. L'ultima: ${voce.ultimaChiusura}`,
                                                    `Unwanted closures: ${voce.chiusureNonVolute}. The last one: ${voce.ultimaChiusura}`
                                                )
                                                : scegli('Nessuna chiusura non voluta.', 'No unwanted closures.'),
                                        ].join(' ')
                                        : scegli(
                                            'Nessun dato: la conversazione non è ancora stata aperta.',
                                            'No data: the conversation has not been opened yet.'
                                        )}
                                </Text>

                                <Text style={styles.settingsSectionTitle}>{scegli('QUESTA VERSIONE', 'THIS VERSION')}</Text>
                                <Text style={styles.aboutText}>
                                    {scegli(
                                        "Di lorisz017: l'interfaccia, le azioni sul telefono, la voce e in pratica tutto quello che l'app fa oggi.",
                                        'By lorisz017: the interface, the actions on the phone, the voice and practically everything the app does today.'
                                    )}
                                </Text>
                                <TouchableOpacity onPress={() => Linking.openURL(GITHUB_PROFILE)}>
                                    <Text style={styles.aboutLink}>github.com/lorisz017</Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => Linking.openURL(GITHUB_REPO)}>
                                    <Text style={styles.aboutLink}>github.com/lorisz017/jarvis-app</Text>
                                </TouchableOpacity>

                                <Text style={styles.settingsSectionTitle}>{scegli('UN GRAZIE PARTICOLARE', 'SPECIAL THANKS')}</Text>
                                <Text style={styles.aboutText}>
                                    {scegli(
                                        "A FatihMakes, autore dell'assistente desktop Mark-LIII. È da lì che è nata l'idea di questo progetto, ed è per via della sua interfaccia che quest'app ha l'aspetto che ha.",
                                        'To FatihMakes, author of the Mark-LIII desktop assistant. That is where the idea for this project came from, and its interface is why this app looks the way it does.'
                                    )}
                                </Text>
                                <TouchableOpacity onPress={() => Linking.openURL(INSPIRATION_REPO)}>
                                    <Text style={styles.aboutLink}>github.com/FatihMakes/Mark-LIII</Text>
                                </TouchableOpacity>

                                <Text style={styles.settingsSectionTitle}>{scegli('TECNOLOGIE', 'TECHNOLOGIES')}</Text>
                                <Text style={styles.aboutText}>
                                    {scegli(
                                        'Conversazione, voce e ragionamento tramite Gemini. Ricerca sul web tramite DuckDuckGo, meteo tramite Open-Meteo. Applicazione realizzata con React Native ed Expo.',
                                        'Conversation, voice and reasoning through Gemini. Web search through DuckDuckGo, weather through Open-Meteo. Built with React Native and Expo.'
                                    )}
                                </Text>

                                <Text style={styles.settingsSectionTitle}>{scegli('LICENZA', 'LICENSE')}</Text>
                                <Text style={styles.aboutText}>
                                    MIT. Copyright (c) 2025 Azizbek Anvarjonov, copyright (c) 2026 lorisz017.
                                </Text>
                            </View>
                        )}
                    </ScrollView>

                <TastoLiquido style={styles.closeModalButton} onPress={onClose}>
                    <Text style={styles.closeModalButtonText}>{scegli('Chiudi', 'Close')}</Text>
                </TastoLiquido>
        </FoglioLiquido>
    );
}
