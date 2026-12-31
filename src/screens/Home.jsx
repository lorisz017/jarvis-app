import React, {useState, useRef, useEffect} from 'react';
import {
    Alert,
    AppState,
    BackHandler,
    Text,
    Animated,
    View,
    TextInput,
    Image,
    Keyboard,
    Dimensions,
    ScrollView,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAudioRecorder, useAudioRecorderState, RecordingPresets, setAudioModeAsync} from 'expo-audio';
import {Linking} from 'react-native';

import Header from '../components/Header';
import SystemStatus from '../components/SystemStatus';
import MicrophoneButton from '../components/MicrophoneButton';
import ActivityLog from '../components/ActivityLog';
import TastoLiquido from '../components/TastoLiquido';
import Occhio from '../components/Occhio';
import Schermo from '../components/Schermo';
import Avviso from '../components/Avviso';
import Benvenuto from '../components/Benvenuto';
import ResponseBox from '../components/ResponseBox';
import SettingsModal from '../components/SettingsModal';
import ModeSwitch from '../components/ModeSwitch';

import {useVoiceSetup} from '../hooks/useVoiceSetup';
import {speakJarvisResponse, stopJarvisVoice, setPreferredVoice} from '../services/ttsService';
import {processAudioWithOpenAI, processTextMessage, buildToolContext} from '../services/jarvisService';
import {setNativeAlarm, setNativeTimer, getWeatherByCity, createCalendarEvent} from '../services/deviceActions';
import {openApp, startNavigation} from '../services/appLauncher';
import {callContact, sendWhatsAppToContact} from '../services/contactsService';
import {loadState, saveState, DEFAULT_STATE} from '../services/storageService';
import * as Notifications from 'expo-notifications';
import {programmaBuongiorno} from '../services/notificationsService';
import {preparaBackup, leggiBackup, applicaBackup} from '../services/backupService';
import {salvaFile, apriFile} from '../services/fileService';
import {
    LiveSession,
    isLiveSupported,
    flushLiveAudio,
    azioniInCorso,
    annotaDiagnosi,
    statisticheLive,
    chiudiSessioneOrfana,
    livelloVoce,
} from '../services/liveService';
import {caricaChiavi, mancaIlNecessario} from '../services/chiaviService';
import {
    isSchermoSupportato,
    avviaSchermo,
    fermaSchermo,
    onFotogrammaSchermo,
    onSchermoFermato,
} from '../services/schermoService';
import {useMisure} from '../utils/misure';
import {scegli, useLingua, setLingua, linguaDelTelefono} from '../utils/lingua';
import {
    caricaMemoria,
    dimenticaRicordo,
    getMemoria,
    setNota,
} from '../services/memoryService';
import {
    OVERLAY_STATE,
    hasOverlayPermission,
    hideOverlay,
    isOverlaySupported,
    onOverlayRemoved,
    onAssistente,
    assistenteAccolto,
    prendiRichiestaAssistente,
    mandaAppDietro,
    aperture,
    servizioBollaAcceso,
    onOverlayTap,
    requestOverlayPermission,
    setOverlayState,
    setSchermoSempreAcceso,
    setTimerSvegli,
    attesa,
    setBollaVoluta,
    setOverlayVisible,
    showOverlay,
} from '../services/overlayService';
import {buildBriefing} from '../services/briefingService';

import {buildSystemMessage} from '../utils/constants';
import {styles} from '../styles/mainStyles';
import * as ImagePicker from 'expo-image-picker';
import {BlurView} from 'expo-blur';

export default function Home() {
    const lingua = useLingua();
    const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
    const recorderState = useAudioRecorderState(audioRecorder);
    const [displayedText, setDisplayedText] = useState('');
    // L'occhio: la fotocamera al posto del radar, dentro la conversazione.
    const [vistaAperta, setVistaAperta] = useState(false);
    // Cosa guarda la vista: la fotocamera o lo schermo del telefono. Il
    // riferimento serve a chi ascolta gli eventi nativi, che altrimenti
    // vedrebbe il valore di quando si è iscritto.
    const [sorgenteVista, setSorgenteVista] = useState('fotocamera');
    const sorgenteVistaRef = useRef('fotocamera');
    // Vero mentre è aperta la finestra di Android che chiede lo schermo: in
    // quell'istante l'app risulta "uscita", e non deve chiudere la
    // conversazione per una finestra che ha aperto lei.
    const richiestaSchermoRef = useRef(false);
    // Vero da quando la condivisione è partita a quando finisce: serve a
    // dire al modello che ha smesso di vedere, una volta sola.
    const schermoAttivoRef = useRef(false);
    // L'ultimo fotogramma dello schermo e se è già partito. Con la vista su
    // richiesta i fotogrammi si tengono qui e ne parte uno solo quando lui
    // comincia a parlare — e solo se lo schermo è cambiato da quello già
    // mandato, perché quello il modello ce l'ha già.
    const ultimoSchermoRef = useRef({dato: null, mandato: true});
    // L'immagine agganciata al campo di testo, in attesa di partire.
    const [allegato, setAllegato] = useState(null);
    // L'avviso che si chiude toccando fuori, al posto della finestra di
    // sistema col suo tasto OK.
    const [avviso, setAvviso] = useState(null);
    // Finché non si sa quali chiavi ci sono non si può decidere se mostrare
    // il benvenuto: mostrarlo per un istante a chi le ha già sarebbe il modo
    // peggiore di aprire l'app.
    const [chiaviPronte, setChiaviPronte] = useState(false);
    const [serveLaChiave, setServeLaChiave] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [availableVoices, setAvailableVoices] = useState([]);
    const [selectedVoiceId, setSelectedVoiceId] = useState(undefined);
    const [englishVoiceId, setEnglishVoiceId] = useState();
    const [russianVoiceId, setRussianVoiceId] = useState();
    const [chatHistory, setChatHistory] = useState([buildSystemMessage()]);

    // Testo digitato dall'utente nel campo di input
    const [typedText, setTypedText] = useState('');
    // Toggle voce: quando false, JARVIS risponde solo a schermo (niente TTS)
    const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
    // Città usata dal briefing di apertura per il meteo
    const [homeCity, setHomeCity] = useState(DEFAULT_STATE.homeCity);
    const [buongiorno, setBuongiorno] = useState(DEFAULT_STATE.buongiorno);
    // Toccata la notifica del buongiorno: appena la conversazione è in
    // ascolto, lui dice il riepilogo con le parti scelte.
    const buongiornoPendenteRef = useRef(false);
    const buongiornoApertoRef = useRef(false);
    const [giroBuongiorno, setGiroBuongiorno] = useState(0);
    const [isBriefingEnabled, setIsBriefingEnabled] = useState(true);
    // Voce Deepgram scelta nelle impostazioni; vuota = scelta automatica
    const [voiceName, setVoiceName] = useState('');
    const [isSettingsVisible, setIsSettingsVisible] = useState(false);
    const [isStateLoaded, setIsStateLoaded] = useState(false);
    const [isOverlayEnabled, setIsOverlayEnabled] = useState(false);
    // Le azioni della conversazione si costruiscono quando si apre: per
    // sapere se la bolla è accesa *adesso* serve un riferimento, non lo stato
    // di quel momento.
    const bollaAccesaRef = useRef(false);
    // L'ascolto di "Rimuovi" nasce una volta sola: chiama sempre la versione
    // più recente di addormenta, non quella del primo disegno.
    const addormentaRef = useRef(() => {});
    useEffect(() => {
        bollaAccesaRef.current = isOverlayEnabled;
    }, [isOverlayEnabled]);
    // 'spenta' | 'connessione' | 'attiva'
    const [statoLive, setStatoLive] = useState('spenta');
    // 'comandi' | 'conversazione'. La conversazione è la modalità normale:
    // l'altra c'è ancora, ma va chiesta dalle impostazioni.
    const misure = useMisure();
    const [modalita, setModalita] = useState('conversazione');
    // Letta da dentro le azioni, che si portano dietro la funzione con cui
    // parlano: presa dallo stato, resterebbe quella del momento in cui la
    // conversazione è stata aperta.
    const modalitaRef = useRef('conversazione');
    modalitaRef.current = modalita;
    const [isCommandModeEnabled, setIsCommandModeEnabled] = useState(false);
    const [apriConversazioneAllAvvio, setApriConversazioneAllAvvio] = useState(true);
    const [vistaContinua, setVistaContinua] = useState(false);
    const vistaContinuaRef = useRef(false);
    vistaContinuaRef.current = vistaContinua;
    const [memoria, setMemoria] = useState({nota: '', ricordi: []});

    const scrollRef = useRef();
    // La pagina intera. Serve per portarla in fondo quando si apre la
    // tastiera, e per tenerla ferma mentre si scorre dentro un riquadro.
    const paginaRef = useRef();
    // Quanto spazio si prende la tastiera, e se la pagina deve restare ferma
    // perché il dito sta scorrendo dentro uno dei due riquadri.
    const [tastiera, setTastiera] = useState(0);
    const tastieraRef = useRef(0);
    const [paginaFerma, setPaginaFerma] = useState(false);
    const rilascioRef = useRef(null);

    // Quando la tastiera non si annuncia, il suo spazio si stima: meglio un
    // po' troppo che un campo di testo invisibile.
    const stimaTastiera = () => Math.round(Dimensions.get('window').height * 0.42);

    const aggiornaTastiera = (altezza) => {
        tastieraRef.current = altezza;
        setTastiera(altezza);
    };

    // Il dito è entrato in un riquadro scorrevole: la pagina sotto si ferma,
    // altrimenti si muovono tutte e due insieme. Basta che regga l'istante in
    // cui Android decide chi prende il gesto — da lì in poi ci pensa il
    // riquadro interno, che si tiene il gesto fino a quando si stacca il dito.
    const bloccaPagina = (ferma) => {
        clearTimeout(rilascioRef.current);
        setPaginaFerma(ferma);
        // Sicura: se l'evento che libera la pagina non arrivasse, una pagina
        // che non scorre più sarebbe molto peggio del problema di partenza.
        if (ferma) rilascioRef.current = setTimeout(() => setPaginaFerma(false), 6000);
    };

    // Il tema dell'app è a schermo intero (`Theme.EdgeToEdge`), e da lì in poi
    // `adjustResize` **non accorcia più la finestra**: la tastiera si apre
    // sopra l'applicazione, che resta ferma, e il campo di testo finisce
    // nascosto sotto. Lo spazio va quindi fatto a mano — si misura la tastiera
    // e lo si aggiunge in fondo alla pagina.
    useEffect(() => {
        const su = Keyboard.addListener('keyboardDidShow', (evento) => {
            const alta = evento?.endCoordinates?.height || 0;
            aggiornaTastiera(alta > 0 ? alta : stimaTastiera());
        });
        const giu = Keyboard.addListener('keyboardDidHide', () => aggiornaTastiera(0));
        return () => {
            su.remove();
            giu.remove();
        };
    }, []);

    // Fatto lo spazio bisogna anche andarci: la pagina è più alta di prima, ma
    // si sta ancora guardando il punto di prima.
    useEffect(() => {
        if (tastiera <= 0) return undefined;
        const fra = setTimeout(() => paginaRef.current?.scrollToEnd({animated: true}), 80);
        return () => clearTimeout(fra);
    }, [tastiera]);

    useEffect(() => () => clearTimeout(rilascioRef.current), []);

    // Quale voce sta parlando adesso e quanto ha detto finora: serve a
    // ricomporre la risposta dai frammenti che arrivano a flusso.
    const turnoLiveRef = useRef({chi: null, testo: ''});
    // Se la conversazione si è chiusa perché si è usciti dall'app, rientrando
    // va riaperta: chiuderla è una conseguenza dell'uscita, non una scelta.
    const chiusaPerUscitaRef = useRef(false);
    const animatedScale = useRef(new Animated.Value(1)).current;
    const briefingDoneRef = useRef(false);
    // Cosa deve fare un tocco sulla bolla in questo momento. È un riferimento
    // e non una funzione presa direttamente: l'ascoltatore nativo si registra
    // una volta sola, e senza questo si porterebbe dietro per sempre lo stato
    // del primo render.
    const bubbleActionRef = useRef(null);
    // Se in questo momento si sta registrando. Lo stato di React lo sa con un
    // istante di ritardo, e da fuori dall'app quel ritardo si vede: il secondo
    // tocco spegneva il microfono senza che la frase venisse mai elaborata.
    const staRegistrandoRef = useRef(false);
    // L'ultimo file audio già elaborato. Fuori dall'app arrivava sempre la
    // stessa prima frase: il registratore non riusciva a partire di nuovo e
    // continuava a restituire la registrazione precedente, che veniva
    // trascritta daccapo come se fosse nuova.
    const ultimoAudioRef = useRef(null);
    const sessioneLiveRef = useRef(null);
    // `statoLive` è uno stato di React: fra il momento in cui si chiede di
    // aprire la conversazione e quello in cui lo stato cambia passano tutte le
    // attese di `toggleLive` — il permesso della bolla, l'altoparlante, la
    // connessione. In quel tratto lo schermo dice ancora "spenta", e un
    // secondo tocco ne apre un'altra. Questa è una serratura che si chiude
    // **subito**, senza aspettare un ridisegno.
    const avvioInCorsoRef = useRef(false);
    // Sale a ogni chiusura. Un avvio che era già per strada quando la
    // conversazione è stata chiusa porta con sé il numero vecchio, e da lì si
    // riconosce che è superato: senza questo, una sessione nata **dopo** la
    // chiusura resta in ascolto mentre l'interfaccia dice "tocchi per parlare".
    const giroLiveRef = useRef(0);
    const ricontrolloUscitaRef = useRef(null);
    // Vero se il servizio in primo piano è stato avviato apposta per la
    // conversazione, e va quindi spento quando finisce.
    const servizioPerLiveRef = useRef(false);

    useVoiceSetup({
        setAvailableVoices,
        setEnglishVoiceId,
        setRussianVoiceId,
        setSelectedVoiceId,
    });

    // Ripristina conversazione e preferenze dell'ultima sessione. Il messaggio
    // di sistema viene sempre riletto dal codice attuale, così i comandi
    // aggiunti nel frattempo restano validi anche su una chat vecchia.
    useEffect(() => {
        (async () => {
            // Le chiavi per prime: tutto il resto — la conversazione che si
            // apre da sola, la voce, la ricerca — parte solo se c'è con cosa.
            await caricaChiavi();
            setServeLaChiave(mancaIlNecessario());
            setChiaviPronte(true);

            // La memoria va letta prima della conversazione: il messaggio di
            // sistema la incorpora, e leggerla dopo vorrebbe dire partire
            // senza sapere niente di lui.
            setMemoria(await caricaMemoria());

            await mettiStato(await loadState());
            setIsStateLoaded(true);
        })();
    }, []);

    // Le impostazioni e la conversazione al loro posto: all'avvio dal file
    // salvato, e dopo un'importazione da quello scelto da lui.
    const mettiStato = async (saved) => {
        // Il messaggio di sistema si costruisce **qui**, dopo la memoria:
        // quello preparato all'importazione del modulo è nato prima che il
        // file fosse letto, e portava dentro una memoria vuota.
        setChatHistory([buildSystemMessage(), ...saved.messages]);
        setIsVoiceEnabled(saved.isVoiceEnabled);
        setIsBriefingEnabled(saved.isBriefingEnabled);
        setVoiceName(saved.voiceName);
        setPreferredVoice(saved.voiceName);
        setHomeCity(saved.homeCity);
        // La bolla si riattiva solo se il permesso c'è ancora: può essere
        // stato revocato dalle impostazioni di Android nel frattempo.
        setIsOverlayEnabled(saved.isOverlayEnabled && (await hasOverlayPermission()));
        setIsCommandModeEnabled(saved.isCommandModeEnabled);
        setApriConversazioneAllAvvio(saved.apriConversazioneAllAvvio);
        setVistaContinua(saved.vistaContinua);
        setBuongiorno(saved.buongiorno);
        // Senza una scelta salvata si segue il telefono.
        setLingua(saved.lingua || linguaDelTelefono());
        if (!saved.isCommandModeEnabled) setModalita('conversazione');
    };

    // === Esportare e importare ===
    const contaDati = (r) => scegli(
        `• nota: ${r.nota} caratteri\n• ricordi: ${r.ricordi}\n• liste: ${r.liste}\n• notifiche in attesa: ${r.notifiche}\n• messaggi della conversazione: ${r.messaggi}\n• impostazioni`,
        `• note: ${r.nota} characters\n• memories: ${r.ricordi}\n• lists: ${r.liste}\n• pending notifications: ${r.notifiche}\n• conversation messages: ${r.messaggi}\n• settings`
    );

    const esportaDati = async (versione) => {
        try {
            const {testo, riepilogo, senzaOra} = await preparaBackup({
                messages: chatHistory,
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
            }, versione);
            const oggi = new Date();
            const due = (n) => String(n).padStart(2, '0');
            const nome = `jarvis-dati-${oggi.getFullYear()}-${due(oggi.getMonth() + 1)}-${due(oggi.getDate())}.json`;
            if (!(await salvaFile(nome, testo))) return;
            Alert.alert(
                scegli('Dati esportati', 'Data exported'),
                scegli('Nel file ci sono:\n', 'The file contains:\n') + contaDati(riepilogo)
                    + (senzaOra ? scegli(
                        `\n\n⚠ ${senzaOra} promemoria "fra un po'" non si possono esportare: Android non dice più a che ora scadono.`,
                        `\n\n⚠ ${senzaOra} "in a while" reminders cannot be exported: Android no longer tells when they expire.`
                    ) : '')
                    + scegli('\n\nLe chiavi API non ci sono, di proposito.', '\n\nThe API keys are left out on purpose.')
            );
        } catch (error) {
            Alert.alert(scegli('Esportazione non riuscita', 'Export failed'), String(error?.message || error));
        }
    };

    const importaDati = async () => {
        try {
            const testo = await apriFile();
            if (testo == null) return;
            const {backup, riepilogo} = leggiBackup(testo);
            const creato = new Date(riepilogo.creato);
            const quando = Number.isNaN(creato.getTime()) ? '' : ` (${creato.toLocaleString()})`;

            Alert.alert(
                scegli('Importare questi dati?', 'Import this data?'),
                scegli(`Nel file${quando}:\n`, `In the file${quando}:\n`) + contaDati(riepilogo) + scegli(
                    '\n\nMemoria, liste, conversazione e impostazioni di adesso vengono SOSTITUITE. Le notifiche si aggiungono.',
                    '\n\nThe current memory, lists, conversation and settings are REPLACED. Notifications are added.'
                ),
                [
                    {text: scegli('Annulla', 'Cancel'), style: 'cancel'},
                    {
                        text: scegli('Importa', 'Import'),
                        onPress: async () => {
                            try {
                                const {stato, notifiche} = await applicaBackup(backup);
                                // La conversazione aperta conosce la memoria di
                                // prima: si chiude, e la prossima legge la nuova.
                                fermaLive();
                                setMemoria({...getMemoria()});
                                await mettiStato(stato);
                                Alert.alert(
                                    scegli('Dati importati', 'Data imported'),
                                    scegli(`Notifiche rimesse: ${notifiche.rimesse}`, `Notifications restored: ${notifiche.rimesse}`)
                                        + (notifiche.scadute ? scegli(`, già passate: ${notifiche.scadute}`, `, already past: ${notifiche.scadute}`) : '')
                                        + (notifiche.errore ? scegli(`\n⚠ Le altre no: ${notifiche.errore}`, `\n⚠ The others failed: ${notifiche.errore}`) : '')
                                        + (stato.isOverlayEnabled && !(await hasOverlayPermission()) ? scegli(
                                            '\n\nLa bolla va riaccesa a mano: in questa app manca ancora il permesso.',
                                            '\n\nTurn the bubble on by hand: this app does not have the permission yet.'
                                        ) : '')
                                );
                            } catch (error) {
                                Alert.alert(
                                    scegli('Importazione non riuscita', 'Import failed'),
                                    scegli('I dati di prima sono rimasti. ', 'The previous data is still there. ') + String(error?.message || error)
                                );
                            }
                        },
                    },
                ]
            );
        } catch (error) {
            Alert.alert(scegli('File non importato', 'File not imported'), String(error?.message || error));
        }
    };

    // Salva solo dopo il caricamento iniziale: salvare prima sovrascriverebbe
    // il file con lo stato vuoto di partenza.
    useEffect(() => {
        if (!isStateLoaded) return;
        saveState({
            messages: chatHistory,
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
        });
    }, [
        isStateLoaded,
        chatHistory,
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
    ]);

    // La notifica del buongiorno segue le impostazioni: si riprogramma a
    // ogni cambio di orario o d'interruttore, e anche al cambio di lingua,
    // perché il testo della notifica la segue.
    useEffect(() => {
        if (!isStateLoaded) return;
        programmaBuongiorno(buongiorno).catch((error) => console.warn('Buongiorno:', error));
    }, [isStateLoaded, buongiorno, lingua]);

    const startPulsing = () => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(animatedScale, {
                    toValue: 1.1,
                    duration: 500,
                    useNativeDriver: true,
                }),
                Animated.timing(animatedScale, {
                    toValue: 1.0,
                    duration: 500,
                    useNativeDriver: true,
                }),
            ])
        ).start();
    };

    const stopPulsing = () => {
        animatedScale.stopAnimation();
        animatedScale.setValue(1);
    };

    // Il cuore del radar pulsa con la sua voce mentre parla in
    // conversazione: il livello lo misura il nativo nel momento in cui il
    // suono esce dall'altoparlante. Si chiede una dozzina di volte al
    // secondo, solo con l'app davanti e la conversazione aperta.
    useEffect(() => {
        if (statoLive !== 'attiva') return;
        let fermo = false;
        let ultimo = 1;
        const giro = setInterval(async () => {
            if (fermo || AppState.currentState !== 'active') return;
            const livello = await livelloVoce();
            const scala = 1 + 0.22 * livello;
            if (Math.abs(scala - ultimo) < 0.01) return;
            ultimo = scala;
            Animated.timing(animatedScale, {
                toValue: scala,
                duration: scala > 1.01 ? 70 : 220,
                useNativeDriver: true,
            }).start();
        }, 80);
        return () => {
            fermo = true;
            clearInterval(giro);
            animatedScale.setValue(1);
        };
    }, [statoLive]);

    // Usato sia dal pulsante in alto a destra sia dalla riga nelle
    // impostazioni: spegnendo la voce, quella in corso si ferma subito.
    const toggleVoice = () => {
        setIsVoiceEnabled((prev) => {
            const next = !prev;
            sessioneLiveRef.current?.setMuta(!next);
            if (!next) {
                stopJarvisVoice();
                flushLiveAudio();
            }
            return next;
        });
    };

    // Cambia la voce naturale dalle impostazioni: vale già dalla frase
    // successiva, senza ricompilare, e viene ricordata al prossimo avvio.
    const chooseVoice = (name) => {
        setVoiceName(name);
        setPreferredVoice(name);
    };

    const speak = async (text) => {
        // **In conversazione la voce sintetizzata non parla mai.** Qui a
        // parlare è il modello, con la propria voce: la catena della sintesi
        // appartiene alla modalità a comandi e basta. Le azioni però
        // confermano quello che hanno fatto passando di qui — "Apro YouTube,
        // signore" — e senza questo controllo si sentivano **due voci
        // insieme**, la sua e quella di sistema, sovrapposte.
        //
        // Il testo resta: è la stessa cosa che fa la voce spenta.
        if (!isVoiceEnabled || modalitaRef.current === 'conversazione') {
            setDisplayedText(text);
            scrollRef?.current?.scrollToEnd({animated: true});
            return;
        }

        await speakJarvisResponse({text, scrollRef, setDisplayedText});
    };

    // Briefing di apertura: saluto in base all'ora, meteo della città
    // impostata e impegni di oggi. Una sola volta per avvio dell'app, e solo
    // dopo il ripristino delle preferenze, così usa la città giusta e
    // rispetta il toggle della voce.
    useEffect(() => {
        annotaDiagnosi({
            schermateNate: statisticheLive().schermateNate + 1,
            schermataNataAlle: Date.now(),
        });

        // Una conversazione di una schermata precedente è orfana: qui non la
        // conosce nessuno, e il suo microfono resterebbe acceso con la
        // scritta "tocchi per parlare". Era il microfono che si accendeva da
        // solo aprendo l'app.
        chiudiSessioneOrfana();

        // E questa schermata, andandosene, chiude la sua: nessun'altra
        // saprebbe di doverlo fare.
        return () => {
            sessioneLiveRef.current?.stop();
            sessioneLiveRef.current = null;
            fermaSchermo();
        };
    }, []);

    // === Un'apertura vera dell'app ===
    // Chiudendo dalle recenti con la bolla accesa il processo resta vivo, e
    // questa schermata con lui: rientrando, per JavaScript non è successo
    // niente, e il riepilogo — una volta per avvio — non ripartiva. Il codice
    // nativo conta quando l'app viene davvero aperta da capo; se il conto è
    // salito, si rifà quello che si fa all'apertura: conversazione e
    // riepilogo, se sono accesi.
    const [giroApertura, setGiroApertura] = useState(0);
    const apertureVisteRef = useRef(null);
    useEffect(() => {
        if (!isStateLoaded) return;
        const controlla = async () => {
            const conto = await aperture();
            if (apertureVisteRef.current === null) {
                apertureVisteRef.current = conto;
                return;
            }
            if (conto <= apertureVisteRef.current) return;
            apertureVisteRef.current = conto;
            briefingDoneRef.current = false;
            avvioLiveFattoRef.current = false;
            annotaDiagnosi({schermateNate: conto, schermataNataAlle: Date.now()});
            setGiroApertura((g) => g + 1);
        };
        controlla();
        const iscrizione = AppState.addEventListener('change', (stato) => {
            if (stato === 'active') controlla();
        });
        return () => iscrizione.remove();
    }, [isStateLoaded]);

    useEffect(() => {
        if (!isStateLoaded || briefingDoneRef.current) return;

        if (!isBriefingEnabled) {
            briefingDoneRef.current = true;
            annotaDiagnosi({riepilogo: 'spento', riepilogoAlle: Date.now()});
            return;
        }

        // In conversazione il riepilogo **lo dice lui**, dentro la sessione.
        // Farlo leggere alla voce di riserva vorrebbe dire aprire l'app con
        // una voce che non è la sua, sostituita un istante dopo da quella
        // vera; e i due audio si contenderebbero il microfono appena aperto.
        // Quindi si aspetta che la conversazione sia in piedi, e gli si passa
        // il riepilogo perché lo riferisca a parole sue.
        if (modalita === 'conversazione') {
            if (statoLive !== 'attiva' || !sessioneLiveRef.current) return;

            briefingDoneRef.current = true;
            (async () => {
                try {
                    const briefing = await buildBriefing(homeCity);
                    const partito = sessioneLiveRef.current?.sendText(
                        '[RIEPILOGO DI APERTURA — non sta parlando l\'utente] ' +
                        'Saluti il signore e gli riferisca questo in una o due frasi, ' +
                        'con parole sue, senza leggere etichette: ' + briefing
                    );
                    annotaDiagnosi({
                        riepilogo: partito ? 'mandato' : 'conversazione non pronta',
                        riepilogoAlle: Date.now(),
                    });
                } catch (error) {
                    // Prima restava solo nel registro interno, che lui non
                    // vede: un riepilogo che non parte sembrava non esistere.
                    console.warn('Riepilogo di apertura:', error);
                    annotaDiagnosi({
                        riepilogo: 'errore: ' + String(error?.message || error),
                        riepilogoAlle: Date.now(),
                    });
                }
            })();
            return;
        }

        briefingDoneRef.current = true;
        (async () => {
            try {
                const briefing = await buildBriefing(homeCity);
                setChatHistory((prev) => [...prev, {role: 'assistant', content: briefing}]);
                await speak(briefing);
            } catch (error) {
                console.warn('Briefing di apertura:', error);
            }
        })();
    }, [isStateLoaded, modalita, statoLive, giroApertura]);

    // === Il buongiorno ===
    // La notifica toccata: con l'app viva arriva come evento, con l'app
    // chiusa la si trova all'avvio come "ultima risposta" — e la si cancella
    // subito, se no ogni apertura successiva ripeterebbe il buongiorno.
    useEffect(() => {
        if (!isStateLoaded) return;
        const avvia = () => {
            buongiornoPendenteRef.current = true;
            buongiornoApertoRef.current = false;
            // Il riepilogo d'apertura di sempre lascia il posto a questo.
            briefingDoneRef.current = true;
            setGiroBuongiorno((g) => g + 1);
        };
        const eBuongiorno = (r) => Boolean(r?.notification?.request?.content?.data?.buongiorno);
        const iscrizione = Notifications.addNotificationResponseReceivedListener((r) => {
            if (!eBuongiorno(r)) return;
            Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
            avvia();
        });
        Notifications.getLastNotificationResponseAsync()
            .then((r) => {
                if (!eBuongiorno(r)) return;
                Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
                avvia();
            })
            .catch(() => {});
        return () => iscrizione.remove();
    }, [isStateLoaded]);

    // Appena c'è una conversazione in ascolto, lui dice il buongiorno con le
    // parti scelte nelle impostazioni. Se è chiusa la si apre, una volta
    // sola: se non si apre, si lascia perdere invece di riprovare in tondo.
    useEffect(() => {
        if (!isStateLoaded || !buongiornoPendenteRef.current || serveLaChiave) return;

        const riepilogo = () => buildBriefing(homeCity, buongiorno);

        if (modalita === 'conversazione') {
            if (statoLive === 'spenta') {
                if (buongiornoApertoRef.current) {
                    buongiornoPendenteRef.current = false;
                    return;
                }
                buongiornoApertoRef.current = true;
                apriSeChiusa();
                return;
            }
            if (statoLive !== 'attiva' || !sessioneLiveRef.current) return;
            buongiornoPendenteRef.current = false;
            riepilogo()
                .then((testo) => sessioneLiveRef.current?.sendText(
                    '[BUONGIORNO — ha toccato la notifica del mattino, non sta parlando lui] ' +
                    'Gli dia il buongiorno e gli riferisca questo con parole sue, in poche frasi, ' +
                    'senza leggere etichette: ' + testo
                ))
                .catch((error) => console.warn('Buongiorno:', error));
            return;
        }

        buongiornoPendenteRef.current = false;
        riepilogo()
            .then(async (testo) => {
                setChatHistory((prev) => [...prev, {role: 'assistant', content: testo}]);
                await speak(testo);
            })
            .catch((error) => console.warn('Buongiorno:', error));
    }, [isStateLoaded, giroBuongiorno, statoLive, modalita, serveLaChiave]);

    const openCamera = async () => {
        try {
            const {status} = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert(
                    scegli('Permesso negato', 'Permission denied'),
                    scegli('Per usare la fotocamera è necessario concedere il permesso.', 'To use the camera you need to grant the permission.')
                );
                await speak('Signore, non posso aprire la fotocamera senza il suo permesso.');
                return;
            }

            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [4, 3],
                quality: 1,
            });

            if (!result.canceled) {
                console.log('Foto scattata:', result.assets[0].uri);
                await speak('Signore, foto scattata con successo.');
            } else {
                await speak('Signore, ha annullato lo scatto.');
            }
        } catch (error) {
            console.error('Errore durante l\'apertura della fotocamera:', error);
            Alert.alert(
                scegli('Errore fotocamera', 'Camera error'),
                scegli('Impossibile aprire la fotocamera: ', 'Could not open the camera: ') + error.message
            );
            await speak('Signore, si è verificato un errore nel tentativo di aprire la fotocamera.');
        }
    };

    const openTelegram = async () => {
        const tgUrl = 'tg://';
        const fallbackUrl = 'https://t.me';

        try {
            await Linking.openURL(tgUrl);
            await speak('Apro Telegram, signore.');
        } catch (error) {
            await Linking.openURL(fallbackUrl);
            await speak('Signore, Telegram non è installato. Passo al browser.');
        }
    };

    const openYoutube = async (query) => {
        try {
            if (query) {
                const youtubeAppUrl = `vnd.youtube://results?search_query=${encodeURIComponent(query)}`;

                await Linking.openURL(youtubeAppUrl);
                await speak(`Apro YouTube per la ricerca: ${query}, signore.`);
            } else {
                const youtubeAppUrl = `vnd.youtube://`;

                await Linking.openURL(youtubeAppUrl);
                await speak(`Apro YouTube, signore.`);
            }
        } catch (error) {
            const fallbackUrl = query
                ? `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
                : `https://youtube.com`;

            await Linking.openURL(fallbackUrl);
            await speak(`Signore, l'app di YouTube non è stata trovata. Apro nel browser.`);
        }
    };

    const record = async () => {
        // Interrompe subito qualsiasi voce ancora in corso: senza questo,
        // premendo di nuovo il microfono mentre JARVIS sta ancora parlando,
        // le voci si accavallano invece di fermarsi. Vale per entrambe le
        // modalità: anche la conversazione continua va zittita.
        stopJarvisVoice();
        flushLiveAudio();
        setDisplayedText('');
        setIsLoading(false);
        stopPulsing();
        // La sessione audio va rimessa in modalità registrazione prima di ogni
        // ripresa: dopo che J.A.R.V.I.S. ha parlato è impegnata dalla
        // riproduzione, e il microfono non riparte.
        try {
            await setAudioModeAsync({
                playsInSilentMode: true,
                allowsRecording: true,
                shouldPlayInBackground: true,
            });
        } catch (error) {
            console.warn('Sessione audio non riconfigurata:', error);
        }

        await audioRecorder.prepareToRecordAsync();
        await audioRecorder.record();
        staRegistrandoRef.current = true;
        startPulsing();
    };

    const stopRecording = async () => {
        staRegistrandoRef.current = false;
        await audioRecorder.stop();
        stopPulsing();

        // Stesso file dell'ultima volta: il registratore non è ripartito, e
        // trascriverlo di nuovo farebbe rispondere alla frase precedente.
        // Meglio dirlo che far finta di aver capito.
        if (audioRecorder.uri && audioRecorder.uri === ultimoAudioRef.current) {
            await speak('Signore, non sono riuscito a registrare. Riprovi fra un istante.');
            return;
        }

        if (audioRecorder.uri) {
            ultimoAudioRef.current = audioRecorder.uri;
            await processAudioWithOpenAI({
                audioUri: audioRecorder.uri,
                chatHistory,
                setChatHistory,
                setDisplayedText,
                setJarvisResponseText: setDisplayedText,
                speak,
                openCamera,
                openTelegram,
                openYoutube,
                openApp,
                startNavigation,
                callContact,
                sendWhatsAppToContact,
                setHomeCity,
                setNativeAlarm,
                setNativeTimer,
                getWeatherByCity,
                createCalendarEvent,
                setIsLoading,
            });
        }
    };

    // === Bolla flottante ===
    // Il tocco sulla bolla fa la stessa cosa del microfono nell'app: se sta
    // registrando ferma e manda, altrimenti comincia ad ascoltare.
    // Un tocco sulla bolla apre la conversazione continua, non più il giro a
    // registrazione.
    //
    // Quel giro — registra un file, trascrivi, ragiona, sintetizza, riproduci
    // — ha cinque passaggi, e fuori dall'app ognuno può fallire in silenzio.
    // Dopo quattro correzioni era ancora rotto, e il problema non erano le
    // correzioni: era la strada. La conversazione continua non fa niente di
    // tutto questo, e fuori dall'app funziona per lo stesso motivo per cui
    // funziona dentro.
    useEffect(() => {
        bubbleActionRef.current = () => toggleLive();
        assistenteRef.current = rispondiAllAssistente;
    });

    // === L'assistente digitale ===
    // Pressione lunga sul tasto di accensione. A differenza del tocco sulla
    // bolla non è un interruttore: chiamare l'assistente vuol dire "ascoltami",
    // quindi apre la conversazione se è chiusa e non la chiude mai.
    const assistenteRef = useRef(null);
    // Aperta dall'assistente da spenta: quando la conversazione è in ascolto,
    // l'app si rimette dietro da sola e resta la bolla.
    const dietroQuandoProntaRef = useRef(false);
    // Vero mentre l'app, chiamata dall'assistente, si rimette dietro con la
    // conversazione che si sta ancora aprendo: in quel tratto uscire
    // dall'app non deve chiuderla.
    const assistenteInCorsoRef = useRef(false);

    const apriSeChiusa = () => {
        if (sessioneLiveRef.current || avvioInCorsoRef.current || statoLive !== 'spenta') return;
        // Passare alla conversazione la apre già da sé.
        if (modalita !== 'conversazione') {
            cambiaModalita('conversazione');
            return;
        }
        toggleLive();
    };

    // daSpenta: l'app è stata aperta apposta, ed è davanti. Va accesa la
    // bolla — è lei che tiene viva la conversazione quando l'app torna dietro
    // — e lo si può fare solo adesso, con l'app in primo piano.
    const rispondiAllAssistente = async (daSpenta) => {
        if (serveLaChiave) return;

        // Chiamato dall'assistente si risponde dalla bolla, anche se era
        // spenta: il servizio l'ha già acceso il codice nativo, e qui si
        // allinea l'interruttore perché il cerchio compaia fuori dall'app.
        if (!daSpenta && !isOverlayEnabled && isOverlaySupported() && (await hasOverlayPermission())) {
            setIsOverlayEnabled(true);
        }

        if (daSpenta) {
            // Chi tiene premuto il tasto vuole chiedere qualcosa: il riepilogo
            // d'apertura, col meteo e gli impegni, qui sarebbe di troppo.
            briefingDoneRef.current = true;
            if (!isOverlayEnabled) {
                if (!isOverlaySupported() || !(await hasOverlayPermission())) {
                    // Senza bolla non si può tornare dietro restando in ascolto:
                    // si resta nell'app, e si dice perché.
                    setAvviso({
                        titolo: scegli('ASSISTENTE', 'ASSISTANT'),
                        testo: scegli(
                            "Per ascoltarla senza aprire l'app mi serve la bolla, signore: "
                                + 'la accenda con la pastiglia BOLLA e conceda il permesso.',
                            'To listen to you without opening the app I need the bubble, sir: '
                                + 'turn it on with the BUBBLE pill and grant the permission.'
                        ),
                    });
                    apriSeChiusa();
                    return;
                }
                setIsOverlayEnabled(true);
            }
            dietroQuandoProntaRef.current = true;
        }

        apriSeChiusa();

        if (!daSpenta) return;

        // L'app è stata aperta solo perché nascesse: il servizio della bolla
        // l'ha già acceso la finestra dell'assistente, col microfono, quindi
        // la conversazione può aprirsi anche da dietro. Si torna dietro
        // **subito**, senza aspettare che sia in ascolto: l'app resta
        // davanti solo il tempo di nascere. Provata a farla nascere già
        // dietro, non partiva niente — la schermata si disegna solo quando
        // è davanti almeno un istante.
        if (statoLive === 'attiva' || (await servizioBollaAcceso())) {
            dietroQuandoProntaRef.current = false;
            assistenteInCorsoRef.current = true;
            mandaAppDietro();
        }
    };

    useEffect(() => {
        // In ascolto, o chiusa: il tratto delicato è finito.
        if (statoLive !== 'connessione') assistenteInCorsoRef.current = false;
        if (!dietroQuandoProntaRef.current || statoLive !== 'attiva') return;
        dietroQuandoProntaRef.current = false;
        mandaAppDietro();
    }, [statoLive]);

    // Chiamato con l'app viva: si risponde subito al codice nativo, che
    // altrimenti dopo un attimo aprirebbe l'app per sicurezza.
    useEffect(() => {
        return onAssistente(() => {
            assistenteAccolto();
            assistenteRef.current?.(false);
        });
    }, []);

    // Aperta dall'assistente: si raccoglie la richiesta appena le preferenze
    // sono caricate, e ogni volta che l'app torna davanti.
    useEffect(() => {
        if (!isStateLoaded) return;
        const controlla = async () => {
            if (await prendiRichiestaAssistente()) assistenteRef.current?.(true);
        };
        controlla();
        const iscrizione = AppState.addEventListener('change', (stato) => {
            if (stato === 'active') controlla();
        });
        return () => iscrizione.remove();
    }, [isStateLoaded]);

    useEffect(() => {
        return onOverlayTap(async () => {
            const azione = bubbleActionRef.current;
            if (!azione) return;

            try {
                await azione();
            } catch (error) {
                // Fuori dall'app non c'è uno schermo da guardare: se il tocco
                // non funziona bisogna sentirlo, altrimenti sembra solo che la
                // bolla sia morta. È quello che è successo al primo collaudo.
                console.warn('Tocco sulla bolla:', error);
                await speak('Signore, non riesco ad ascoltarla da qui.');
            }
        });
    }, []);

    // Conversazione aperta appena l'app è pronta, se la preferenza lo chiede.
    // Si aspetta il ripristino delle impostazioni, altrimenti si partirebbe
    // prima di sapere se è quello che vuole.
    const avvioLiveFattoRef = useRef(false);
    useEffect(() => {
        if (!isStateLoaded || avvioLiveFattoRef.current) return;
        // Senza chiave non c'è niente da aprire, e provarci farebbe comparire
        // un avviso dietro la schermata del benvenuto. Appena la chiave
        // arriva questo effetto si rifà, e la conversazione parte da sola:
        // il primo avvio finisce con lui che saluta, non con un'app ferma.
        if (serveLaChiave) return;
        if (!apriConversazioneAllAvvio || modalita !== 'conversazione') return;

        avvioLiveFattoRef.current = true;
        // toggleLive è un interruttore: a conversazione già aperta — la bolla
        // l'ha tenuta viva mentre l'app era chiusa — la chiuderebbe.
        if (sessioneLiveRef.current || avvioInCorsoRef.current) return;
        toggleLive();
    }, [isStateLoaded, apriConversazioneAllAvvio, modalita, serveLaChiave, giroApertura]);

    // Trascinata sulla linguetta "Rimuovi": l'interruttore si spegne da solo,
    // altrimenti le impostazioni direbbero che la bolla è accesa mentre non
    // c'è più, e riaccenderla richiederebbe due passaggi invece di uno.
    useEffect(() => {
        return onOverlayRemoved(() => {
            // Trascinarla su Rimuovi è come dirgli "vai a dormire": stessa
            // fine, senza il saluto.
            addormentaRef.current();
        });
    }, []);

    // Il servizio parte qui, con l'app ancora aperta: Android concede il
    // microfono a un servizio in primo piano solo se a chiederlo è un'app che
    // in quel momento è in primo piano. Farlo partire nel momento in cui si
    // esce, come faceva la versione precedente, era proprio la richiesta che
    // Android rifiutava — ed era il motivo dei blocchi.
    useEffect(() => {
        if (!isStateLoaded) return;

        setBollaVoluta(isOverlayEnabled);
        if (!isOverlayEnabled) {
            hideOverlay();
            return;
        }

        showOverlay();
        // Il cerchio si vede solo fuori dall'app. Si guarda com'è adesso, non
        // solo ai cambi: accesa dall'assistente, l'app è già dietro, e un
        // cambio da aspettare non arriverebbe mai.
        setOverlayVisible(AppState.currentState !== 'active');

        // Il cerchio compare solo quando si esce: dentro c'è già il radar, due
        // cerchi sovrapposti non servono a nessuno.
        const iscrizione = AppState.addEventListener('change', (stato) => {
            setOverlayVisible(stato !== 'active');
        });

        return () => iscrizione.remove();
    }, [isStateLoaded, isOverlayEnabled]);

    // Da fuori non si vede lo schermo dell'app: il colore della bolla è
    // l'unico modo per capire cosa sta succedendo. Verde quando la
    // conversazione è aperta e ti sta ascoltando, ambra mentre si collega o
    // mentre l'app sta elaborando, ciano quando è ferma.
    useEffect(() => {
        if (!isOverlayEnabled) return;

        if (statoLive === 'attiva') setOverlayState(OVERLAY_STATE.LISTENING);
        else if (statoLive === 'connessione' || isLoading) setOverlayState(OVERLAY_STATE.THINKING);
        else if (recorderState.isRecording) setOverlayState(OVERLAY_STATE.LISTENING);
        else setOverlayState(OVERLAY_STATE.IDLE);
    }, [isOverlayEnabled, statoLive, recorderState.isRecording, isLoading]);

    // Lo schermo resta acceso finché la conversazione ascolta, come quando
    // si guarda un video: parlandogli non si deve toccare il telefono per
    // tenerlo sveglio. In pausa riparte il normale spegnimento. Si riallinea
    // anche al rientro nell'app: se la conversazione si è chiusa mentre si
    // era fuori, la finestra dell'app non era raggiungibile e il suo flag
    // sarebbe rimasto acceso.
    const inAscoltoRef = useRef(false);
    useEffect(() => {
        inAscoltoRef.current = statoLive === 'attiva';
        setSchermoSempreAcceso(inAscoltoRef.current);
    }, [statoLive]);

    // Finché la conversazione è aperta, i timer di JavaScript non si fermano
    // uscendo dall'app: è da loro che passa ogni risposta di `fetch`, quindi
    // la ricerca e il meteo chiesti dalla bolla. Senza, l'azione restava
    // appesa fino al rientro e il modello, che aspetta l'esito, taceva.
    useEffect(() => {
        setTimerSvegli(statoLive !== 'spenta');
    }, [statoLive]);

    useEffect(() => () => setTimerSvegli(false), []);

    useEffect(() => {
        const iscrizione = AppState.addEventListener('change', (stato) => {
            if (stato === 'active') setSchermoSempreAcceso(inAscoltoRef.current);
        });
        return () => {
            iscrizione.remove();
            setSchermoSempreAcceso(false);
        };
    }, []);

    const toggleOverlay = async () => {
        if (isOverlayEnabled) {
            setIsOverlayEnabled(false);
            hideOverlay();
            return;
        }

        if (!isOverlaySupported()) {
            Alert.alert(
                scegli('Non disponibile', 'Not available'),
                scegli('La bolla flottante esiste solo nella versione Android.', 'The floating bubble exists only on Android.')
            );
            return;
        }

        // Questo permesso Android non lo concede da una finestra di dialogo:
        // apre una sua schermata, e va attivato lì a mano. Capita su tutti i
        // telefoni, non è una stranezza dell'app.
        if (!(await hasOverlayPermission())) {
            Alert.alert(
                scegli('Serve un permesso', 'A permission is needed'),
                scegli(
                    'Android chiede di autorizzare a mano la sovrapposizione alle altre app. '
                        + 'Le apro la schermata: attivi il permesso, torni qui e riaccenda la bolla.',
                    'Android asks you to allow drawing over other apps by hand. '
                        + "I'll open the screen: turn the permission on, come back here and turn the bubble on again."
                ),
                [
                    {text: scegli('Annulla', 'Cancel'), style: 'cancel'},
                    {text: scegli('Apri impostazioni', 'Open settings'), onPress: requestOverlayPermission},
                ]
            );
            return;
        }

        setIsOverlayEnabled(true);
    };

    // === Conversazione continua ===
    // Non passa dal giro normale (registra, trascrivi, ragiona, sintetizza):
    // è un modello solo che ascolta e risponde con la propria voce, mentre
    // parli. Per questo va gestita a parte.
    // "Vai a dormire", "chiudi l'app", "ci sentiamo dopo". Congedarsi non è
    // chiudere e basta: la frase di saluto è già in viaggio quando l'azione
    // parte, e troncarla a metà sarebbe il modo peggiore di salutarsi. Quindi
    // si aspetta che abbia finito di parlare — non un tempo fisso, che sarebbe
    // un tiro a indovinare, ma la fine vera, con un limite oltre il quale non
    // si aspetta comunque.
    // Le attese passano da `attesa`, non da `setTimeout`: dalla bolla l'app
    // è dietro, React Native ferma i timer, e il congedo restava sospeso —
    // salutava e restava lì, e si chiudeva solo rientrando nell'app.
    const congedo = async () => {
        const sessione = sessioneLiveRef.current;
        // Il tetto è generoso perché un congedo può essere uno scambio, non
        // una frase: serve solo a non restare appesi se qualcosa si inceppa.
        const scadenza = Date.now() + 30000;

        // Prima si aspetta che **cominci**: il saluto nasce dopo l'esito
        // dell'azione, e controllare subito se ha finito di parlare
        // troverebbe che non ha ancora iniziato, chiudendo l'app in silenzio.
        const inizio = Date.now() + 3500;
        while (sessione && !sessione.staParlando && Date.now() < inizio) {
            await attesa(120);
        }

        // Poi si aspetta il **silenzio**, non la prima pausa. Un congedo non è
        // una frase sola: lui dice "buonanotte", tu rispondi "anche a te", e
        // lui riprende. Chiudendo appena tace la prima volta si taglia proprio
        // quella seconda frase, che è la parte gentile dello scambio. Quindi
        // ogni volta che ricomincia a parlare il conto riparte, e si esce solo
        // dopo un tratto di quiete vera.
        const QUIETE = 2000;
        let ultimaVoce = Date.now();

        while (sessione && Date.now() < scadenza) {
            if (sessione.staParlando) {
                ultimaVoce = Date.now();
            } else if (Date.now() - ultimaVoce > QUIETE) {
                break;
            }
            await attesa(150);
        }

        // Un soffio dopo l'ultima sillaba: uscire nell'istante esatto in cui
        // tace taglia la coda della parola.
        await attesa(400);
        // Anche a voce spenta o in modalità a comandi, un momento perché
        // l'ultima frase si veda a schermo prima che sparisca tutto.
        if (!sessione) await attesa(1200);

        // Andare a dormire vuol dire smettere di ascoltare: la conversazione
        // si chiude anche se la bolla è accesa, e la bolla resta lì come il
        // modo per risvegliarlo.
        // "Vai a dormire" (detto da lui): dentro l'app smette di ascoltare e
        // porta alla schermata iniziale; da fuori, cioè dalla bolla, chiude la
        // bolla come trascinarla su Rimuovi.
        if (AppState.currentState === 'active') {
            fermaSchermo();
            fermaLive();
            stopJarvisVoice();
            mandaAppDietro();
            return;
        }
        togliLaBolla();
    };

    // La bolla trascinata su Rimuovi, e "chiudi la bolla" o "vai a dormire"
    // detti da fuori: smette di ascoltare e di guardare lo schermo, e la
    // bolla se ne va con la sua notifica "in ascolto". Le notifiche
    // programmate restano dove sono.
    const togliLaBolla = () => {
        fermaSchermo();
        fermaLive();
        stopJarvisVoice();
        setIsOverlayEnabled(false);
        // Subito, senza aspettare l'effetto dell'interruttore: è il servizio
        // che porta la notifica "in ascolto".
        hideOverlay();
    };
    addormentaRef.current = togliLaBolla;

    // "Chiudi la bolla". Fuori dall'app vuol dire smettere di ascoltare e
    // togliere il cerchio, come trascinarlo su Rimuovi — dopo il saluto,
    // come il congedo. Dentro l'app la conversazione è qui e non ha bisogno
    // della bolla: si spegne solo l'interruttore. L'esito dice al modello
    // dov'era, così risponde giusto.
    // "Chiudi la bolla" (detto da lui): dentro l'app spegne solo
    // l'interruttore — conversazione e schermo condiviso restano come sono;
    // da fuori è come "vai a dormire", cioè come trascinarla su Rimuovi.
    const chiudiBolla = () => {
        if (AppState.currentState === 'active') {
            setIsOverlayEnabled(false);
            // Senza bolla, uscire dall'app chiude la conversazione e con lei
            // la condivisione: lo si dice adesso, non dopo (detto da lui).
            if (schermoAttivoRef.current) {
                return 'Bolla spenta, senza chiedere conferma. Lo schermo è ancora condiviso: dillo ' +
                    'all\'utente con una frase sola, per esempio "Va bene, chiudo la bolla. Tenga ' +
                    'presente che se uscirà dall\'app la condivisione dello schermo si disattiverà da sola."';
            }
            return 'Bolla spenta. Sei dentro l\'app: la conversazione resta aperta.';
        }
        congedo();
        return 'Eri nella bolla: saluta con una frase breve, poi smetti di ascoltare e la bolla se ne va.';
    };

    // L'azione risponde **subito**: la conversazione aspetta l'esito di ogni
    // strumento prima di far parlare il modello, quindi restare qui ad
    // aspettare vorrebbe dire impedirgli proprio il saluto che stiamo
    // aspettando. Il congedo va per conto suo.
    const vaiADormire = () => {
        congedo();
        return true;
    };

    // Guardare è una cosa che si fa **dentro** la conversazione: se non ce
    // n'è una aperta, aprirla è il primo passo, altrimenti i fotogrammi non
    // avrebbero dove andare.
    const apriChiudiVista = async () => {
        // Se sta guardando lo schermo, il 📷 passa alla fotocamera invece di
        // chiudere tutto: sono due tasti, uno per sorgente.
        if (vistaAperta && sorgenteVistaRef.current === 'schermo') {
            cambiaSorgente('fotocamera');
            return;
        }
        if (vistaAperta) {
            setVistaAperta(false);
            return;
        }

        setVistaAperta(true);
        if (!sessioneLiveRef.current && statoLive === 'spenta') await toggleLive();
    };

    const cambiaSorgente = (sorgente) => {
        sorgenteVistaRef.current = sorgente;
        setSorgenteVista(sorgente);
    };

    // Il tondo 📱: accende lo schermo, o lo spegne se lo sta già guardando.
    const apriChiudiSchermo = () => {
        if (vistaAperta && sorgenteVista === 'schermo') {
            setVistaAperta(false);
            return;
        }
        guardaSchermo();
    };

    // Con la vista su richiesta, il momento della domanda: parte l'ultimo
    // fotogramma, se è nuovo.
    const mandaSchermoSuRichiesta = () => {
        if (sorgenteVistaRef.current !== 'schermo' || vistaContinuaRef.current) return;
        const ultimo = ultimoSchermoRef.current;
        if (!ultimo.dato || ultimo.mandato) return;
        if (sessioneLiveRef.current?.sendFrame(ultimo.dato)) ultimo.mandato = true;
    };

    // Lo schermo. La bolla è la condizione: è lei che tiene
    // viva la conversazione mentre si usano le altre app, e guardare lo
    // schermo serve proprio a quello — dentro l'app vedrebbe solo l'app.
    // Se è spenta si accende qui; se manca il permesso, toggleOverlay spiega
    // come darlo e ci si ferma.
    const guardaSchermo = async () => {
        if (!isOverlayEnabled) {
            await toggleOverlay();
            if (!(await hasOverlayPermission())) return;
        }

        richiestaSchermoRef.current = true;
        try {
            if (!(await avviaSchermo())) return;
            schermoAttivoRef.current = true;
            ultimoSchermoRef.current = {dato: null, mandato: true};
            cambiaSorgente('schermo');
            setVistaAperta(true);
            // Guardare è una cosa che si fa dentro la conversazione: se non
            // ce n'è una aperta si apre adesso, come fa l'occhio.
            if (!sessioneLiveRef.current && statoLive === 'spenta') await toggleLive();
        } catch (errore) {
            // Il motivo esatto, non un "non funziona": è quello che dice
            // quale correzione fare.
            setAvviso({
                titolo: scegli('SCHERMO NON CONDIVISO', 'SCREEN NOT SHARED'),
                testo: String(errore?.message || errore),
            });
        } finally {
            richiestaSchermoRef.current = false;
        }
    };

    // I fotogrammi dello schermo arrivano dal servizio nativo anche mentre
    // l'app è dietro: vanno nella conversazione come quelli della fotocamera.
    useEffect(() => {
        const viaFotogrammi = onFotogrammaSchermo((base64) => {
            if (vistaContinuaRef.current) {
                sessioneLiveRef.current?.sendFrame(base64);
                return;
            }
            ultimoSchermoRef.current = {dato: base64, mandato: false};
        });
        // Finita da fuori — dalla notifica, dalla barra di stato, bloccando
        // il telefono: la vista si chiude, così quello che si vede e quello
        // che succede restano la stessa cosa. Se è finita perché noi siamo
        // tornati alla fotocamera, la sorgente è già cambiata e non si tocca
        // niente.
        const viaFine = onSchermoFermato((motivo) => {
            if (sorgenteVistaRef.current !== 'schermo') return;
            cambiaSorgente('fotocamera');
            setVistaAperta(false);
            if (motivo) setAvviso({titolo: scegli('SCHERMO', 'SCREEN'), testo: String(motivo)});
        });
        return () => {
            viaFotogrammi();
            viaFine();
        };
    }, []);

    // Lo schermo si guarda solo finché la vista è aperta su di lui: chiusa la
    // vista — a mano, o perché la conversazione è finita — si smette, e la
    // volta dopo si riparte dalla fotocamera.
    useEffect(() => {
        if (vistaAperta && sorgenteVista === 'schermo') return;
        fermaSchermo();
        if (!vistaAperta && sorgenteVistaRef.current !== 'fotocamera') cambiaSorgente('fotocamera');

        // Ha smesso di vedere, e il modello deve saperlo: altrimenti, alla
        // domanda "cosa vedi?", descrive l'ultima immagine che ha in memoria
        // come se la stesse guardando, e da fuori sembra che SMETTI non
        // abbia funzionato. La conferma detta a voce è anche il segno che
        // il tocco è arrivato.
        if (schermoAttivoRef.current) {
            schermoAttivoRef.current = false;
            ultimoSchermoRef.current = {dato: null, mandato: true};
            sessioneLiveRef.current?.sendNota(
                '[Nota dell\'app, non detta dall\'utente: la condivisione dello schermo è appena ' +
                'finita. Da adesso non vedi più il suo schermo, e quello che ricordi è di prima. ' +
                'Non rispondere a questa nota: tienila presente per le prossime domande.]'
            );
        }
    }, [vistaAperta, sorgenteVista]);

    const contestoAzioni = () => buildToolContext({
        goToSleep: vaiADormire,
        closeBubble: chiudiBolla,
        openCamera,
        openTelegram,
        openYoutube,
        openApp,
        startNavigation,
        callContact,
        sendWhatsAppToContact,
        setHomeCity,
        setNativeAlarm,
        setNativeTimer,
        getWeatherByCity,
        createCalendarEvent,
    });

    const fermaLive = () => {
        giroLiveRef.current += 1;
        sessioneLiveRef.current?.stop();
        sessioneLiveRef.current = null;
        setStatoLive('spenta');

        // Lo schermo condiviso **non** si spegne qui: chi tocca la bolla
        // magari vuole solo zittirlo, non smettere di farsi guardare. Si
        // spegne dall'app, con SMETTI o col 🚫. Riaprendo la conversazione,
        // i fotogrammi tornano ad andare nella nuova.

        // Il servizio si spegne solo se era stato acceso per la
        // conversazione: se la bolla è attiva, deve restare.
        if (servizioPerLiveRef.current) {
            servizioPerLiveRef.current = false;
            if (!isOverlayEnabled) hideOverlay();
        }
    };

    // Uscire dall'app deve chiudere la conversazione, non lasciarla aperta a
    // microfono acceso dietro le altre applicazioni. L'eccezione è la bolla:
    // se è accesa, restare fuori è proprio il suo mestiere, e lì la
    // conversazione deve continuare.
    useEffect(() => {
        if (!isStateLoaded) return;

        const iscrizione = AppState.addEventListener('change', (stato) => {
            if (stato === 'active') {
                // Si riprende da dove si era, ma solo se era stata chiusa
                // uscendo e solo se la conversazione si apre da sola: altrimenti
                // si riaccenderebbe da sé una cosa che lui aveva spento.
                if (chiusaPerUscitaRef.current) {
                    chiusaPerUscitaRef.current = false;
                    if (
                        apriConversazioneAllAvvio
                        && modalita === 'conversazione'
                        && !sessioneLiveRef.current
                    ) toggleLive();
                }
                return;
            }

            if (isOverlayEnabled || richiestaSchermoRef.current || assistenteInCorsoRef.current) return;
            if (!sessioneLiveRef.current && !avvioInCorsoRef.current) return;

            // L'app può uscire **per una propria azione**: impostare una
            // sveglia apre l'orologio, e una catena di sveglie la fa uscire e
            // rientrare una volta per sveglia. Lì l'uscita non è una scelta di
            // chi usa l'app, e chiudere e riaprire la conversazione a ogni
            // giro vuol dire smontarla e rimontarla dieci volte di fila. Si
            // ricontrolla poco dopo, perché se invece l'app è rimasta fuori
            // davvero il microfono non può restare acceso.
            if (azioniInCorso()) {
                clearTimeout(ricontrolloUscitaRef.current);
                ricontrolloUscitaRef.current = setTimeout(() => {
                    if (AppState.currentState === 'active') return;
                    if (isOverlayEnabled || !sessioneLiveRef.current) return;
                    chiusaPerUscitaRef.current = true;
                    setVistaAperta(false);
                    fermaLive();
                }, 8000);
                return;
            }

            chiusaPerUscitaRef.current = true;
            setVistaAperta(false);
            fermaLive();
        });

        return () => {
            iscrizione.remove();
            clearTimeout(ricontrolloUscitaRef.current);
        };
    }, [isStateLoaded, isOverlayEnabled, apriConversazioneAllAvvio, modalita]);

    const toggleLive = async () => {
        // Un'apertura è già per strada: il secondo tocco non ne apre un'altra.
        if (avvioInCorsoRef.current) return;

        if (statoLive !== 'spenta' || sessioneLiveRef.current) {
            fermaLive();
            return;
        }

        if (!isLiveSupported()) {
            Alert.alert(
                scegli('Non disponibile', 'Not available'),
                scegli(
                    'La conversazione continua richiede Android e la chiave Gemini.',
                    'The continuous conversation needs Android and the Gemini key.'
                )
            );
            return;
        }

        // **Da qui in poi si aspetta**, e finché si aspetta lo stato a schermo
        // dice ancora "spenta". La serratura va chiusa adesso, prima della
        // prima attesa: chiuderla più avanti — com'era — lascia aperta proprio
        // la finestra che doveva chiudere.
        avvioInCorsoRef.current = true;
        const mioGiro = giroLiveRef.current;

        try {
            // Le due modalità non possono usare il microfono insieme.
            stopJarvisVoice();
            if (staRegistrandoRef.current) await stopRecording();

            // Il servizio in primo piano va acceso prima di cominciare, se non lo
            // è già. È quello che tiene vivo il processo quando si esce dall'app e
            // che mantiene il permesso del microfono: senza, la conversazione
            // funziona finché l'app è aperta e poi resta appesa. Il cerchio non si
            // mostra — quello dipende dall'interruttore delle impostazioni.
            if (!isOverlayEnabled && isOverlaySupported() && (await hasOverlayPermission())) {
                if (await showOverlay()) {
                    setOverlayVisible(false);
                    servizioPerLiveRef.current = true;
                }
            }

            // Chiusa mentre si aspettava: non se ne apre una.
            if (mioGiro !== giroLiveRef.current) return;

            const sessione = new LiveSession({
                contesto: contestoAzioni(),
                vuoleVoceUtente: () => sorgenteVistaRef.current === 'schermo' && !vistaContinuaRef.current,
                onVoceUtente: () => mandaSchermoSuRichiesta(),
                onStato: (stato, dettagli) => {
                    // Se nel frattempo è stata chiusa o ne è nata un'altra, questa
                    // è una sessione superata: quello che dice non deve toccare
                    // quella viva. Il confronto è sul giro e non solo sul
                    // riferimento, perché fra una chiusura e l'apertura successiva
                    // il riferimento è vuoto e da solo non distinguerebbe niente.
                    if (mioGiro !== giroLiveRef.current) return;
                    if (sessioneLiveRef.current && sessioneLiveRef.current !== sessione) return;
                    setStatoLive(stato === 'chiusa' ? 'spenta' : stato);
                    if (stato === 'chiusa') {
                        sessioneLiveRef.current = null;
                        // Senza una conversazione i fotogrammi non hanno dove
                        // andare: tenere la fotocamera accesa sarebbe solo una
                        // spia rossa che non serve a niente.
                        setVistaAperta(false);
                        // La leva torna indietro solo se la sessione è **caduta**,
                        // e solo se la modalità a comandi esiste: spostarla dopo
                        // uno stop chiesto da lui lasciava il radar in mano ai
                        // comandi, e il tocco successivo — quello per riprendere a
                        // parlare — apriva una registrazione invece della
                        // conversazione. Da fuori sembrava che non rispondesse più.
                        if (!dettagli?.volontaria && isCommandModeEnabled) setModalita('comandi');
                    }
                },
                onTesto: ({chi, testo}) => {
                    if (mioGiro !== giroLiveRef.current) return;
                    if (sessioneLiveRef.current && sessioneLiveRef.current !== sessione) return;
                    if (!testo?.trim()) return;
                    // Le trascrizioni arrivano a pezzi mentre si parla: si
                    // accodano all'ultima riga se è della stessa voce, invece di
                    // riempire il registro di frammenti.
                    setChatHistory((prev) => {
                        const ruolo = chi === 'utente' ? 'user' : 'assistant';
                        const ultimo = prev[prev.length - 1];
                        if (chi !== 'azione' && ultimo?.role === ruolo && ultimo.live) {
                            const aggiornato = {...ultimo, content: `${ultimo.content}${testo}`};
                            return [...prev.slice(0, -1), aggiornato];
                        }
                        return [...prev, {role: ruolo, content: testo, live: true}];
                    });
                    // Il riquadro sopra il registro mostra l'ultima risposta
                    // **intera**. Le trascrizioni arrivano parola per parola: se
                    // ognuna sostituisse la precedente resterebbe a schermo solo
                    // l'ultima, che è esattamente come si comportava.
                    if (chi !== 'utente') {
                        if (turnoLiveRef.current.chi !== chi) {
                            turnoLiveRef.current = {chi, testo: ''};
                        }
                        turnoLiveRef.current.testo += testo;
                        setDisplayedText(turnoLiveRef.current.testo);
                    } else {
                        // Ha ripreso la parola: la risposta che segue è nuova.
                        turnoLiveRef.current = {chi: null, testo: ''};
                    }
                    // Se l'azione era un'annotazione, la sezione Memoria deve
                    // mostrarla adesso: è l'unico modo per vedere subito se la
                    // scrittura è arrivata a destinazione.
                    if (chi === 'azione') setMemoria({...getMemoria()});
                },
                onErrore: (errore) => {
                    if (mioGiro !== giroLiveRef.current) return;
                    if (sessioneLiveRef.current && sessioneLiveRef.current !== sessione) return;
                    console.warn('Conversazione continua:', errore);
                    // Anche nel registro, non solo in una finestra: la finestra si
                    // chiude con un tocco e il motivo sparisce, e senza quel
                    // motivo non si capisce perché la conversazione sia morta.
                    setChatHistory((prev) => [
                        ...prev,
                        {role: 'assistant', content: `${scegli('Conversazione continua', 'Continuous conversation')}: ${errore.message}`},
                    ]);
                    Alert.alert(scegli('Conversazione continua', 'Continuous conversation'), errore.message);
                    fermaLive();
                },
            });

            sessione.setMuta(!isVoiceEnabled);
            sessioneLiveRef.current = sessione;
            await sessione.start();

            // Chiusa mentre si collegava: va fermata adesso, se no resta in
            // ascolto con l'interfaccia che dice di no.
            if (mioGiro !== giroLiveRef.current) {
                sessione.stop();
                if (sessioneLiveRef.current === sessione) sessioneLiveRef.current = null;
            }
        } finally {
            avvioInCorsoRef.current = false;
        }
    };

    // Se si chiude l'app la sessione va chiusa: resterebbe il microfono
    // acceso e la connessione aperta.
    useEffect(() => () => sessioneLiveRef.current?.stop(), []);

    // La leva non è una preferenza da ricordare: cambiarla accende o spegne
    // davvero la conversazione, così quello che si vede e quello che succede
    // restano la stessa cosa.
    const cambiaModalita = async (nuova) => {
        if (nuova === modalita) return;

        if (nuova === 'conversazione') {
            setModalita('conversazione');
            if (statoLive === 'spenta') await toggleLive();
            return;
        }

        setModalita('comandi');
        if (statoLive !== 'spenta') fermaLive();
    };

    // Un'immagine scelta dalla galleria. Non parte subito: si aggancia al
    // campo di testo, così si può scrivere la domanda insieme — "questo cos'è"
    // ha bisogno di tutte e due le cose nello stesso turno.
    const scegliAllegato = async () => {
        try {
            const permesso = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!permesso.granted) {
                setAvviso({
                    titolo: scegli('PERMESSO NEGATO', 'PERMISSION DENIED'),
                    testo: scegli(
                        'Senza accesso alle immagini non posso allegarne una, signore.',
                        "Without access to your pictures I can't attach one, sir."
                    ),
                });
                return;
            }

            const scelta = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                // La qualità serve a stare leggeri: un'immagine da tre megabyte
                // impiega più tempo a partire di quanto lui ne impieghi a
                // rispondere, e a lui non serve tutta quella definizione.
                quality: 0.45,
                base64: true,
            });

            if (scelta.canceled || !scelta.assets?.length) return;

            const immagine = scelta.assets[0];
            if (!immagine.base64) {
                setAvviso({
                    titolo: scegli('IMMAGINE NON LEGGIBILE', 'PICTURE NOT READABLE'),
                    testo: scegli("Non sono riuscito a leggere quell'immagine, signore.", "I couldn't read that picture, sir."),
                });
                return;
            }

            setAllegato({
                uri: immagine.uri,
                base64: immagine.base64,
                mimeType: immagine.mimeType || 'image/jpeg',
            });
        } catch (errore) {
            setAvviso({titolo: scegli('ALLEGATO', 'ATTACHMENT'), testo: String(errore?.message || errore)});
        }
    };

    const sendTypedMessage = async () => {
        const message = typedText.trim();
        if (!message && !allegato) return;

        // Stessa logica di interruzione voce usata dal microfono: scrivere
        // un nuovo messaggio mentre JARVIS sta ancora parlando lo interrompe.
        stopJarvisVoice();
        flushLiveAudio();
        setTypedText('');

        // Un'immagine entra come turno vero della conversazione, quindi
        // resta nel filo del discorso: le domande dopo la trovano ancora lì.
        if (allegato) {
            const inviata = sessioneLiveRef.current?.sendImage(
                allegato.base64, allegato.mimeType, message
            );

            if (inviata) {
                setAllegato(null);
                setChatHistory((prev) => [...prev, {
                    role: 'user',
                    content: message ? `[immagine] ${message}` : '[immagine allegata]',
                    live: true,
                }]);
                return;
            }

            // Senza conversazione aperta non c'è dove metterla: il giro a
            // comandi manda testo e basta, e fingere il contrario vorrebbe
            // dire farsi rispondere su un'immagine mai arrivata.
            setAvviso({
                titolo: scegli('SERVE LA CONVERSAZIONE', 'THE CONVERSATION IS NEEDED'),
                testo: scegli(
                    'Le immagini entrano nella conversazione continua, signore: '
                        + 'tocchi il radar per aprirla e me la rimandi.',
                    'Pictures go into the continuous conversation, sir: '
                        + 'tap the radar to open it and send it to me again.'
                ),
            });
            setTypedText(message);
            return;
        }

        // In conversazione la frase scritta entra nella sessione aperta
        // invece di aprire un giro a parte: stessa memoria, stessa voce.
        if (sessioneLiveRef.current?.sendText(message)) {
            setChatHistory((prev) => [...prev, {role: 'user', content: message, live: true}]);
            return;
        }

        await processTextMessage({
            text: message,
            chatHistory,
            setChatHistory,
            setDisplayedText,
            setJarvisResponseText: setDisplayedText,
            speak,
            openCamera,
            openTelegram,
            openYoutube,
            openApp,
            startNavigation,
            callContact,
            sendWhatsAppToContact,
            setHomeCity,
            setNativeAlarm,
            setNativeTimer,
            getWeatherByCity,
            createCalendarEvent,
            setIsLoading,
        });
    };

    // Da qui in poi non ci sono più hook, quindi si può uscire prima: finché
    // non si sa cosa c'è non si disegna niente, e se manca la chiave si
    // disegna solo la richiesta.
    if (!chiaviPronte) return <View style={styles.container}/>;

    if (serveLaChiave) {
        return (
            <SafeAreaView style={styles.container}>
                <Benvenuto onFatto={() => setServeLaChiave(false)}/>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            {/* Impostazioni e toggle voce, fissi in alto a destra */}
            {modalita === 'conversazione' ? (
                <TastoLiquido style={styles.eyeButton} onPress={apriChiudiVista}>
                    <Text style={styles.tondoIcona}>
                        {vistaAperta && sorgenteVista === 'fotocamera' ? '🚫' : '📷'}
                    </Text>
                </TastoLiquido>
            ) : null}

            {/* Lo schermo ha il suo tondo, accanto alla fotocamera: prima
                si passava dall'occhio, ed erano due passi per una cosa sola. */}
            {modalita === 'conversazione' && isSchermoSupportato() ? (
                <TastoLiquido style={styles.schermoButton} onPress={apriChiudiSchermo}>
                    <Text style={styles.tondoIcona}>
                        {vistaAperta && sorgenteVista === 'schermo' ? '🚫' : '📱'}
                    </Text>
                </TastoLiquido>
            ) : null}

            <TastoLiquido style={styles.settingsButton} onPress={() => setIsSettingsVisible(true)}>
                <Text style={styles.tondoIcona}>⋮</Text>
            </TastoLiquido>

            <TastoLiquido style={styles.voiceToggleButton} onPress={toggleVoice}>
                <Text style={styles.tondoIcona}>{isVoiceEnabled ? '🔊' : '🔇'}</Text>
            </TastoLiquido>

            <ScrollView
                ref={paginaRef}
                contentContainerStyle={[
                    styles.scrollContent,
                    tastiera > 0 ? {paddingBottom: tastiera + 24} : null,
                ]}
                keyboardShouldPersistTaps="handled"
                scrollEnabled={!paginaFerma}
            >
                <Header/>

                {isCommandModeEnabled ? (
                    <ModeSwitch
                        valore={modalita}
                        onChange={cambiaModalita}
                        attiva={statoLive === 'attiva'}
                        inAttesa={statoLive === 'connessione'}
                    />
                ) : null}

                <SystemStatus/>

                {vistaAperta && sorgenteVista === 'schermo' ? (
                    <Schermo
                        attiva={statoLive === 'attiva'}
                        inAttesa={statoLive === 'connessione'}
                        onFotocamera={() => cambiaSorgente('fotocamera')}
                        onChiudi={() => setVistaAperta(false)}
                    />
                ) : vistaAperta ? (
                    <Occhio
                        attiva={statoLive === 'attiva'}
                        inAttesa={statoLive === 'connessione'}
                        onFotogramma={(base64) => sessioneLiveRef.current?.sendFrame(base64)}
                        onChiudi={() => setVistaAperta(false)}
                    />
                ) : (
                <MicrophoneButton
                    onPress={
                        modalita === 'conversazione'
                            // Mentre si collega il tocco si ignora: premendo
                            // più volte si apriva e chiudeva la sessione a
                            // metà collegamento, e il risultato era confusione.
                            ? (statoLive === 'connessione' ? () => {} : toggleLive)
                            : recorderState.isRecording ? stopRecording : record
                    }
                    isRecording={
                        modalita === 'conversazione'
                            ? statoLive === 'attiva'
                            : recorderState.isRecording
                    }
                    isLoading={
                        modalita === 'conversazione'
                            ? statoLive === 'connessione'
                            : isLoading
                    }
                    animatedScale={animatedScale}
                />
                )}

                <ActivityLog chatHistory={chatHistory} onGesto={bloccaPagina}/>

                <ResponseBox
                    isLoading={isLoading}
                    displayedText={displayedText}
                    scrollRef={scrollRef}
                    onGesto={bloccaPagina}
                />

                <View style={[styles.controlsContainer, {maxWidth: misure.colonna}]}>
                    {modalita === 'conversazione' ? (
                        <Text style={styles.conversazioneNota}>
                            {statoLive === 'attiva'
                                ? scegli(
                                    'La conversazione è aperta, signore. Parli pure, o scriva se preferisce.',
                                    'The conversation is open, sir. Go ahead and talk, or type if you prefer.'
                                )
                                : statoLive === 'connessione'
                                    ? scegli('Mi sto collegando, signore...', 'Connecting, sir...')
                                    : scegli(
                                        'Conversazione chiusa. Tocchi il cerchio per riaprirla.',
                                        'Conversation closed. Tap the circle to reopen it.'
                                    )}
                        </Text>
                    ) : null}

                    {allegato ? (
                        <View style={[styles.allegatoRiga, {maxWidth: misure.colonna}]}>
                            <Image source={{uri: allegato.uri}} style={styles.allegatoMiniatura}/>
                            <Text style={styles.allegatoTesto} numberOfLines={2}>
                                {scegli(
                                    'Immagine pronta. Scriva la domanda e la mandi insieme.',
                                    'Picture ready. Type your question and send them together.'
                                )}
                            </Text>
                            <TastoLiquido
                                style={styles.allegatoVia}
                                onPress={() => setAllegato(null)}
                            >
                                <Text style={styles.allegatoViaTesto}>✕</Text>
                            </TastoLiquido>
                        </View>
                    ) : null}

                    <View style={[styles.textInputRow, {maxWidth: misure.colonna}]}>
                        <TastoLiquido style={styles.attachButton} onPress={scegliAllegato}>
                            <Text style={styles.sendButtonText}>📎</Text>
                        </TastoLiquido>
                        <TextInput
                            style={styles.textInput}
                            value={typedText}
                            onChangeText={setTypedText}
                            placeholder={scegli('Scriva un comando, signore...', 'Type a command, sir...')}
                            placeholderTextColor="rgba(200, 244, 255, 0.35)"
                            onSubmitEditing={sendTypedMessage}
                            returnKeyType="send"
                            // Riserva: se la tastiera non si è annunciata — e
                            // sotto edge-to-edge può succedere — lo spazio si
                            // prende lo stesso, a stima. Meglio un po' troppo
                            // che un campo di testo invisibile.
                            onFocus={() => {
                                setTimeout(() => {
                                    if (!tastieraRef.current) aggiornaTastiera(stimaTastiera());
                                    paginaRef.current?.scrollToEnd({animated: true});
                                }, 320);
                            }}
                            onBlur={() => aggiornaTastiera(0)}
                        />
                        <TastoLiquido style={styles.sendButton} onPress={sendTypedMessage}>
                            <Text style={styles.sendButtonText}>➤</Text>
                        </TastoLiquido>
                    </View>

                    <View style={[styles.actionRow, {maxWidth: misure.colonna}]}>
                        {/* Il vetro sta dietro le tre voci senza avvolgerle:
                            è un fratello assoluto, non un contenitore, così
                            le pastiglie restano figlie dirette della riga e
                            il loro flex: 1 continua a valere. */}
                        <BlurView
                            intensity={28}
                            tint="dark"
                            experimentalBlurMethod="dimezisBlurView"
                            pointerEvents="none"
                            style={styles.dockVetro}
                        />
                        <View pointerEvents="none" style={styles.dockRiflesso}/>
                        {/* Al posto di VOCE, che sceglieva la voce del telefono:
                            in conversazione non parla mai, quindi la pastiglia
                            apriva un elenco che non cambiava niente. La bolla
                            invece si accende proprio prima di uscire dall'app,
                            ed era tre tocchi dentro le impostazioni. */}
                        <TastoLiquido
                            style={[styles.pillButton, isOverlayEnabled && styles.pillButtonAttiva]}
                            onPress={toggleOverlay}
                        >
                            <Text style={styles.pillButtonIcon}>🫧</Text>
                            <Text style={styles.pillButtonText}>{scegli('BOLLA', 'BUBBLE')}</Text>
                        </TastoLiquido>

                        <TastoLiquido
                            style={[styles.pillButton, styles.pillButtonDanger]}
                            onPress={() => {
                                setChatHistory([buildSystemMessage()]);
                                setDisplayedText(scegli('In attesa dei suoi comandi, signore.', 'Awaiting your orders, sir.'));
                                setAllegato(null);
                                setAvviso({
                                    titolo: scegli('CHAT CANCELLATA', 'CHAT CLEARED'),
                                    testo: scegli(
                                        'La cronologia della conversazione è stata azzerata, signore.',
                                        'The conversation history has been cleared, sir.'
                                    ),
                                });
                            }}
                        >
                            <Text style={styles.pillButtonIcon}>🗑</Text>
                            <Text style={[styles.pillButtonText, styles.pillButtonTextDanger]}>{scegli('PULISCI', 'CLEAR')}</Text>
                        </TastoLiquido>

                        <TastoLiquido
                            style={[styles.pillButton, styles.pillButtonDanger]}
                            onPress={() => {
                                // Due modalità, due sorgenti audio diverse: la voce
                                // sintetizzata e quella della conversazione continua.
                                // FERMA deve zittirle tutte e due, altrimenti in
                                // conversazione non fa niente.
                                stopJarvisVoice();
                                flushLiveAudio();
                                setDisplayedText('');
                            }}
                        >
                            <Text style={styles.pillButtonIcon}>⛔</Text>
                            <Text style={[styles.pillButtonText, styles.pillButtonTextDanger]}>{scegli('FERMA', 'STOP')}</Text>
                        </TastoLiquido>
                    </View>
                </View>
            </ScrollView>

            <Avviso
                visibile={Boolean(avviso)}
                titolo={avviso?.titolo}
                testo={avviso?.testo}
                onChiudi={() => setAvviso(null)}
            />

            <SettingsModal
                isVisible={isSettingsVisible}
                onClose={() => setIsSettingsVisible(false)}
                homeCity={homeCity}
                setHomeCity={setHomeCity}
                isVoiceEnabled={isVoiceEnabled}
                onToggleVoice={toggleVoice}
                isBriefingEnabled={isBriefingEnabled}
                setIsBriefingEnabled={setIsBriefingEnabled}
                onSelectVoice={chooseVoice}
                isOverlayEnabled={isOverlayEnabled}
                onToggleOverlay={toggleOverlay}
                isCommandModeEnabled={isCommandModeEnabled}
                onToggleCommandMode={() => {
                    setIsCommandModeEnabled((prima) => {
                        // Spegnendola mentre la si sta usando si tornerebbe a
                        // una schermata senza leva e bloccata sui comandi: si
                        // riporta in conversazione insieme all'interruttore.
                        if (prima && modalita === 'comandi') cambiaModalita('conversazione');
                        return !prima;
                    });
                }}
                apriConversazioneAllAvvio={apriConversazioneAllAvvio}
                onToggleApriAllAvvio={() => setApriConversazioneAllAvvio((p) => !p)}
                vistaContinua={vistaContinua}
                onToggleVistaContinua={() => setVistaContinua((p) => !p)}
                buongiorno={buongiorno}
                onCambiaBuongiorno={(cambi) => setBuongiorno((p) => ({...p, ...cambi}))}
                lingua={lingua}
                onCambiaLingua={setLingua}
                memoria={memoria}
                onSalvaNota={async (nota) => {
                    const errore = await setNota(nota);
                    setMemoria({...getMemoria()});
                    if (errore) {
                        Alert.alert(scegli('Memoria non salvata', 'Memory not saved'), errore);
                        return;
                    }
                    // Una conversazione già aperta ha ricevuto il prompt di
                    // sistema quando è partita: quello che si scrive adesso lo
                    // saprà solo la prossima. Meglio dirlo che lasciarlo
                    // scoprire chiedendoglielo e sentendosi rispondere di no.
                    if (sessioneLiveRef.current) {
                        setChatHistory((prev) => [...prev, {
                            role: 'assistant',
                            content: scegli(
                                'Memoria aggiornata. La conversazione in corso non la conosce '
                                    + 'ancora: chiuda e riapra il radar perché la legga.',
                                "Memory updated. The current conversation doesn't know it yet: "
                                    + 'close and reopen the radar so it reads it.'
                            ),
                            live: true,
                        }]);
                    }
                }}
                onDimentica={async (indice) => {
                    await dimenticaRicordo(indice);
                    setMemoria({...getMemoria()});
                }}
                onRileggiMemoria={() => setMemoria({...getMemoria()})}
                onEsporta={esportaDati}
                onImporta={importaDati}
            />
        </SafeAreaView>
    );
}
