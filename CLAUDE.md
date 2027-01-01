# Come si lavora su questo progetto

Appunti di lavoro fra lorisz017 e Claude. Non è documentazione del codice —
per quella ci sono `README.md` e `STATO_FUNZIONI.md`. Qui stanno le cose che
altrimenti vivrebbero solo nella conversazione, e che si perdono quando la
conversazione viene compattata.

## ⭐ DA LEGGERE PER PRIMO — a che punto siamo (31 dicembre)

Scritto perché lui l'ha chiesto prima di una compattazione. È la parte più
fresca: dove il resto del file dice altro, vale questa.

**Il lavoro in corso è l'indipendenza dal fork: "facciamo una pulizia
totale".** Va in quest'ordine, e un passo non parte se quello prima non è a
posto:

1. **Build privata #44** da `020e6ef`, nell'app vecchia (stesso pacchetto e
   stessa firma, si installa sopra). Serve a **esportare i dati**. L'ha
   chiesta lui, e ha chiesto **l'APK direttamente in chat**: si scarica
   dagli artifact del repository privato e si manda come file. Contiene le
   sue chiavi: ricordargli di non inoltrarlo.
   **La #44 ha compilato ma non ha consegnato l'APK**: spazio degli
   artifact del repository privato pieno (tetto 500 MB). **Il 1° gennaio,
   col suo ok, cancellati i 7 vecchi** (restano #41, #42, #43) **e rilanciata
   come #45** dallo stesso commit. GitHub aggiorna il conto dello spazio in
   6-12 ore: se la #45 fallisce solo su "Pubblica l'APK" è quello, e si
   rilancia più tardi, senza toccare il codice. Nel frattempo
   gli è stato dato il link all'APK **pubblico** dello stesso commit (run
   53050771754): stessa firma, si installa sopra, ma senza chiavi, quindi
   alla prima apertura chiede quella Gemini. In chat non si è potuto
   mandare: la rete della sessione blocca
   `productionresultssaN.blob.core.windows.net`, da cui GitHub consegna gli
   artifact (la N cambia).
2. **Lui esporta**: Impostazioni → I SUOI DATI → ESPORTA, e controlla che i
   numeri dell'avviso siano quelli giusti.
3. **Lui crea il repository** vuoto e pubblico (proposto `jarvis-mobile`),
   senza README né licenza, e ne dice il nome. Poi si aggiunge alla sessione
   con `add_repo`, accesso `push`. Da qui non si può creare.
4. **Nomi**: pacchetto `com.lorisz017.jarvis`, sotto l'icona `J.A.R.V.I.S.`
   (oggi `jarvis-app`, scritto da az11k). Proposti, e lui ha risposto "va
   bene, fai tutto ciò": accettati.
5. **La pulizia**, tutta nel repository nuovo e senza storia vecchia:
   - via il codice morto e i file suoi (elenco più sotto, in "L'indipendenza"),
     compresi `.idea/`, `.husky/`, `CHANGELOG.md`, `hello.mp3`, splash;
   - riscritto quello che serve, logo d'avvio nuovo;
   - pacchetto e firma nuovi, `versionCode` di nuovo da 1;
   - via il suo nome da app, README, LICENSE; restano le licenze di React
     Native ed Expo per i loro file, e il grazie a Mark;
   - confronto riga per riga col suo ultimo commit, `7d93f43`: deve dare
     zero, a parte i file del modello Expo.
6. **La sicurezza, nello stesso giro**: `allowBackup` spento, chiavi cifrate
   (Keystore), testo di web e schermo trattato come non fidato, conferma
   delle cancellazioni verificata dal codice e non dal modello, assistente
   muto a schermo bloccato.
7. **La firma**: la genera un workflow del repository privato, lui la copia
   nei Secrets dal telefono (vanno guidati i passaggi). Mai in chat, mai nel
   codice.
8. **Build nuova → la installa accanto alla vecchia → IMPORTA → controlla →
   solo allora disinstalla la vecchia.** Poi, quando lo dice lui, release
   nuova e addio al repository vecchio, che cancella lui dal browser.

**Ha chiesto test veri alla fine, "anche tu, se riesci"**: quello che si può
si prova con Node (l'esportazione ha 27 controlli), il resto lo prova lui.

**Dopo la pulizia, in lista:** leggere e rispondere ai messaggi (build a
parte, e solo a sicurezza fatta: sono testo scritto da altri); le due colonne
sul tablet in orizzontale (non ha ancora risposto se le vuole). **Scartati da
lui**: i suoni dell'interfaccia ("per ora no").

**`funzionante` = `55321b4`** (build #43). Nella #44, mai provati sul
telefono: esporta/importa, liste, comandi del telefono, buongiorno, radar e
bolla a tempo con la voce, riquadro nelle impostazioni rapide, le regole
nuove di "vai a dormire" e "chiudi la bolla", la riga di Info sull'ultima
cancellazione. **Aperto**: gli eventi cancellati che restano in Google
Calendar.

## Che cos'è

J.A.R.V.I.S. Mobile: un assistente vocale Android in italiano, che oltre a
rispondere **agisce sul telefono** — sveglie, timer, chiamate, messaggi,
navigazione, calendario.

Due debiti d'origine, entrambi nei crediti e da tenere così:

- **[az11k-dev/jarvis-app](https://github.com/az11k-dev/jarvis-app)** — lo
  scheletro iniziale. Nei crediti va nominato **solo per quello**: tutto il
  resto (interfaccia, azioni, voce) è di lorisz017.

  **Deciso da lui il 23 settembre:** nella scheda **Info** dell'app non c'è
  più il riquadro "Scheletro iniziale" con il suo nome e il link. Al suo
  posto, in fondo, una riga **LICENZA** con i due copyright e basta: non è
  un riconoscimento, è la sola condizione che la MIT pone a chi distribuisce
  il suo codice, anche dentro un APK. Il copyright resta anche in `LICENSE`.
  Il README lo nomina ancora nei crediti: non l'ha chiesto, prima chiedere.

  **Più avanti, solo quando lo dice lui: l'indipendenza.** Il repository è
  ancora un *fork* di `az11k-dev/jarvis-app` per GitHub. L'idea è riscrivere
  quello che resta del suo codice e poi aprire un repository nuovo, non fork.
  **Copiare e incollare in un repository nuovo da solo non basta**: la
  licenza segue il codice, non il repository — finché ci sono righe sue, il
  suo copyright ci va. Serve prima che le righe spariscano davvero.
  Il 23 settembre `git blame` gli dava ~1.250 righe su ~11.600 fuori dalle
  cartelle native: `jarvisService.jsx` (237), `Home.jsx` (169),
  `mainStyles.jsx` (127), `notificationsService.jsx`, i comandi GitHub in
  `src/core/github/`, `AccessDenied.jsx`, `auth.jsx`, `useVoiceSetup.jsx`,
  `assets/hello.mp3`, più file di contorno (`package.json`, `eas.json`,
  `.gitignore`, `.idea/`). `android/` e `ios/` risultano suoi ma sono quasi
  tutti generati da Expo, non scritti da lui: si rigenerano. L'ordine: prima
  riscrivere e ricontrollare col `blame` che sia zero, poi provare la build,
  poi il repository nuovo — e da lì le build private puntano al nuovo.

  **Prima di tutto, chiesto da lui: esportare e importare i dati**
  (Impostazioni → I SUOI DATI, `backupService.jsx`, `JarvisFileModule.kt`),
  nell'app **vecchia** con la firma vecchia: l'app nuova per Android è
  un'altra e parte vuota. Il formato (`jarvis-mobile-dati`, `formato: 1`) va
  tenuto **identico** nel repository nuovo, o il file non si importa. Le
  chiavi non ci sono di proposito. L'ordine: build, esporta, controlla il
  file, installa la nuova, importa, e **solo dopo** disinstalla la vecchia.

  **IL VIA È ARRIVATO il 31 dicembre** ("è il momento giusto per farlo…
  facciamo una pulizia totale"): via il suo codice, **nome del pacchetto
  nuovo** e **firma nuova**. Si aspetta da lui il repository vuoto (da qui
  non se ne possono creare, né scrivere secret) e l'ok sul pacchetto.
  - Contato sulla **storia intera** (il clone nasce troncato e `blame`
    dice zero: prima `git fetch --unshallow`): **1.085 righe** sue fuori da
    `android/` e `ios/`, più file rimasti identici, fra cui `hello.mp3`,
    `splash-icon.png` e i cinque `splashscreen_logo.png`.
  - Pacchetto e firma sono gli stessi del suo repository. La firma
    (`debug.keystore`) è quella del modello di React Native: **pubblica**,
    chiunque può firmare un finto aggiornamento.
  - La firma nuova si genera in un workflow del repository privato e la
    mette lui nei Secrets, in tutti e due i repository. Mai nel codice, mai
    in conversazione. Persa quella, l'app non si aggiorna più.
  - Nello stesso giro, trovati guardando la sicurezza il 23 dicembre:
    `allowBackup` da spegnere (chiavi e memoria finiscono nel backup di
    Google), chiavi da cifrare, testo del web e dello schermo da trattare
    come non fidato, e la conferma delle cancellazioni verificata dal
    codice: oggi il modello può passare `confirmed: true` da solo.
  - Il repository vecchio non si cancella finché il nuovo non è provato, e
    lo fa lui: con lui spariscono le release.

  **Come, l'ha deciso lui:** il lavoro si fa **in un repository nuovo e
  vergine**, senza toccare `main`, e **solo quando lo dice** ("non ora").
  Quello che era emerso guardando, prima che fermasse tutto:
  - Gran parte delle sue righe è **codice morto**: in `jarvisService.jsx`
    il vecchio riconoscimento dei comandi dal testo (`open_camera`,
    `set_alarm`… scritti nella risposta), sostituito da tempo dalle azioni
    di `tools.jsx`; la scorciatoia "ricordami tra N minuti" prima del
    modello; `auth.jsx` (non importato da nessuno), `AccessDenied.jsx`
    (mai mostrato), `assets/hello.mp3` (mai usato), `.idea/`, il vecchio
    `CHANGELOG.md`. Il resto — i tre file GitHub, `notificationsService`,
    `useVoiceSetup`, il `Speech.speak` di riserva in `ttsService`, le
    aperture di Telegram/YouTube/fotocamera e la registrazione in
    `Home.jsx`, pezzi di `mainStyles` — è poco e si riscrive.
  - `.gitignore`, `eslint.config.js`, `eas.json`, `index.js` e le cartelle
    `android/` e `ios/` vengono dal modello di Expo, non da lui.
  - **La cosa grossa è il nome del pacchetto: `com.az11k.jarvisapp`**, in
    `build.gradle` (`applicationId` e `namespace`), in `app.config.js` e
    nel percorso del codice Kotlin. Cambiarlo vuol dire che per Android è
    **un'altra app**: chi ha la 3.2.5 non la aggiorna, deve disinstallare,
    e perde chiave, memoria e preferenze. È una decisione sua, da chiedere
    prima — e se si fa, va fatta una volta sola, insieme al repository nuovo.
- **[FatihMakes/Mark-LIII](https://github.com/FatihMakes/Mark-LIII)** — un
  assistente desktop in Python. Non è codice di partenza, è l'idea. Va nei
  crediti come ringraziamento, e la nota sulla sua licenza CC BY-NC (che non
  si combina con MIT) sta in fondo, sotto Licenza, non accanto al
  ringraziamento.

  **Al 17 dicembre** il suo profilo ha 8 repository, tutti assistenti in
  Python; il più avanzato è **`Mark-LVIII`** (aggiornato il 5 dicembre,
  2.650 stelle), e l'indirizzo `Mark-LIII` dei crediti porta alla stessa
  pagina: è lo stesso repository, rinominato man mano che cresceva. Usa lo
  stesso modello Live nostro (`gemini-3.1-flash-live-preview`). Licenza
  sempre CC BY-NC: **le idee si leggono, il codice non si copia**.

È anche la migliore documentazione che abbiamo: quando qualcosa non funziona
qui e lì funziona, **conviene leggere come lo fa lui**. È già successo due
volte, e tutte e due le volte ha risolto.

## Com'è fatto

React Native 0.81 con Expo SDK 54, ma in **bare workflow**: le cartelle
`android/` e `ios/` sono committate nel repository. Ha una conseguenza che
costa una giornata a scoprirla da soli:

- **EAS salta il prebuild**, quindi le impostazioni native in
  `app.config.js` — permessi, temi — vengono **ignorate**. Un permesso nuovo
  va scritto a mano in `android/app/src/main/AndroidManifest.xml`.
- La versione che finisce nell'APK è `versionName` in
  `android/app/build.gradle`, non `version` in `app.config.js`. Vanno tenuti
  allineati lo stesso — insieme a `package.json` e a `APP_VERSION` in
  `SettingsModal.jsx`, che è quella mostrata nella scheda Info.
- **L'icona è generata da codice**, da `strumenti/icona.py`. Non c'è nessuna
  libreria di immagini in questo ambiente, quindi i PNG sono scritti a mano
  con `zlib`. Il disegno è il radar dell'app: ogni elemento è una funzione
  che dice quanta luce accende un punto, i bordi si calcolano invece che
  campionarli — così restano netti anche a 48 pixel — e la luce si somma,
  che è quello che fa sembrare l'icona accesa invece che disegnata.
  `python3 strumenti/icona.py` rifà tutte le densità, `anteprima 512 file.png`
  ne fa una sola grande da guardare. L'area sicura di un'icona adattiva è il
  cerchio centrale, un terzo del raggio del lato: fuori di lì ogni telefono
  taglia in modo diverso, e sotto una certa misura i dettagli fini (tacche,
  reticolo) vanno tolti o diventano sporcizia.

### Il percorso di una richiesta (modalità a comandi)

1. **Si parla** → la registrazione va a Whisper su Groq e torna trascritta.
2. **Ragiona** → il testo va a Gemini, con l'elenco delle azioni disponibili.
   Groq resta sotto come riserva.
3. **Agisce** → se il modello chiede delle azioni, l'app le esegue in ordine
   e le conferma tutte insieme.
4. **Risponde** → la voce di Edge legge la risposta, con Deepgram sotto e la
   voce di sistema in fondo.

La **conversazione continua** non fa niente di tutto questo: una connessione
aperta con Gemini Live, audio che entra ed esce a flusso, un modello solo che
ascolta e risponde con la propria voce.

Dalla stessa connessione passa anche **quello che vede la fotocamera**:
`realtimeInput.video` sta accanto ad `audio`, con `image/jpeg` e un
fotogramma al secondo — è il ritmo che consiglia Google, di più è banda
buttata. Le foto della fotocamera sono enormi rispetto a quello che serve,
quindi si chiede al telefono quali misure sa fare e si prende la più piccola
sopra i 640 pixel: sotto, il modello non distingue più le scritte. Uno scatto
per volta, se no un telefono lento accoda fotogrammi che non guarderà
nessuno.

Dallo stesso canale passa anche **lo schermo del telefono** (da dicembre,
chiesto da lui dopo una partita a scacchi: la condivisione schermo di Gemini
non gli bastava, la fotocamera di J.A.R.V.I.S. puntata sulla scacchiera sì).
Si accende dall'occhio, tasto SCHERMO. È la `MediaProjection` di Android, la
stessa delle app di registrazione: la finestra di sistema chiede il permesso,
lo schermo viene copiato su un display invisibile e se ne legge un'immagine
al secondo — solo quando cambia qualcosa, perché il display ne produce una
nuova solo allora. Lato corto 720 pixel, JPEG al 60%. Tre regole che vengono
da Android 14 e non si aggirano:

- **Il servizio va in primo piano col tipo `mediaProjection` *prima* di
  chiedere la proiezione**, e solo dopo il sì nella finestra. Al contrario
  lancia un'eccezione.
- **La richiamata si registra prima di creare il display**, altrimenti
  `createVirtualDisplay` lancia un'eccezione.
- **Il permesso vale una volta sola**: ogni condivisione rifà la domanda.

È un **servizio a parte** (`JarvisScreenService`), non un tipo in più sul
servizio della bolla: quello è confermato, e cambiare tipo a un servizio già
partito da dietro le altre app è proprio il genere di cosa che Android
rifiuta. La condivisione **accende la bolla** se è spenta, perché è lei che
tiene viva la conversazione fuori dall'app — e guardare lo schermo dall'app
stessa non servirebbe a niente.

Con le immagini, una sessione Live senza compressione ha un tetto di pochi
minuti: per questo la configurazione chiede `contextWindowCompression` con
la finestra scorrevole. Messo insieme allo schermo, **non verificato contro
la documentazione** (il sito di Google non è raggiungibile da qui): se la
conversazione non si aprisse più, è la prima cosa da togliere.

**La conversazione è la modalità normale.** Quella a comandi esiste ancora ma
va chiesta: si accende da Impostazioni → Modalità comandi, e solo allora
compare in cima alla schermata la leva per passare dall'una all'altra.

La scelta è sua, presa dopo averle confrontate sullo stesso compito: quattro
azioni insieme (due sveglie, un timer, una chiamata) la conversazione le ha
fatte in un istante, la modalità a comandi ci ha messo qualche secondo e ne ha
completate due. E si sente anche da come parla: in conversazione il modello
riceve la voce, con tono e pause, mentre a comandi riceve un testo trascritto
e ripulito di tutto.

La leva non è una preferenza da ricordare — spostarla apre o chiude davvero la
sessione, e una sessione che si chiude da sola la riporta indietro, così
quello che si vede e quello che succede restano la stessa cosa. Ogni modalità
mostra la sua parte: il campo di testo appartiene ai comandi, e in
conversazione il radar apre e chiude la sessione.

Interrompere J.A.R.V.I.S. mentre parla non aspetta che se ne accorga il
server: l'app misura quanto entra dal microfono e si zittisce da sola. La
soglia sta a 0,04 perché la voce vera misura molto meno di quanto sembri a
orecchio, ed è protetta da due pezzi consecutivi sopra soglia più la
cancellazione dell'eco della sorgente da telefonata. **Se dovesse
interrompersi da solo, la soglia va alzata; se non si ferma quando gli si
parla sopra, abbassata.**

"Sta parlando" vuol dire però **l'altoparlante**, non il server: Gemini manda
un turno molto più in fretta di quanto lo si ascolti, e quando smette di
mandare ce ne sono ancora secondi da sentire. Si stima dai byte consegnati
all'altoparlante, e anche il congedo si regola su quello — prima poteva
chiudere l'app a metà frase.

### La sera in cui la voce si accavallava, e cosa NON era

Su un OPPO e su un telefono più vecchio la voce usciva incomprensibile: la
richiesta sentita due volte, parole vecchie sopra le nuove. Sullo Xiaomi non
succedeva. Sono state percorse due strade sbagliate prima di quella giusta, e
**non vanno ripercorse**:

- *Che quei telefoni non cancellassero l'eco*, e l'app si sentisse parlare.
  Smentita dalla riga di diagnosi: l'eco lì è cancellabile e le interruzioni
  decise dall'app erano zero.
- *Che fosse il modo audio* — uscita dichiarata come musica invece che come
  voce. Provata per una build: il telefono è finito in modo conversazione con
  l'uscita forzata sulla cassa, la riga diceva "eco cancellato"… e il difetto
  era identico. Tolto tutto: cambiava il volume di riferimento (quello delle
  telefonate invece dei video) senza risolvere niente.

Nel mezzo è stato anche **trattenuto il microfono** mentre lui parlava, per
non fargli sentire la propria voce: era la correzione giusta per il problema
sbagliato e ha fatto un danno peggiore — 741 pezzi su 1783 mai arrivati al
modello, cioè frasi col buco in mezzo, che per chi ascolta a flusso sono due
frasi. Anche quello è stato tolto. **Il microfono va sul filo sempre.**

Era tutt'altro: **erano due conversazioni aperte insieme** — e da lì discende
anche l'altro sintomo, quello che sembrava scollegato: *"all'inizio non si
sente l'audio, poi esco e rientro e si sente"*. Il microfono e l'altoparlante
nativi sono **uno solo per tutta l'app**. Quando una sessione superata viene
fermata, rilascia l'altoparlante **di sotto a quella viva**: da lì in poi i
pezzi di voce arrivano e vengono buttati, il testo compare, il modello
risponde, e non si sente niente. Uscire e rientrare funzionava perché ne
faceva nascere uno nuovo. Perciò: **una sessione rilascia microfono e
altoparlante solo se sono ancora suoi.** Vedi anche la trappola sulla
serratura fatta con uno stato di React, più sotto.

La morale, che vale oltre questo caso: i numeri in **Impostazioni → Info**
hanno chiuso due teorie in dieci secondi l'una, e ogni volta la risposta
stava nella parte della riga che non si stava guardando. **Prima di toccare
una soglia si guarda lì, e si legge tutta la riga.**

Quella riga adesso dice quattro cose, e ognuna si è guadagnata il posto:

- **Conversazioni aperte** — deve dire 1. Se dice di più, ne sono nate altre e
  il difetto è tornato.
- **Microfono e altoparlante** — accesi o fermi. Un altoparlante *fermo* a
  conversazione aperta è la differenza fra "non risponde" e "risponde e non si
  sente".
- **Pezzi dal microfono e di voce** — distinguono "non è successo" da "quel
  codice non è mai girato".
- **Interruzioni decise dall'app e dal server.**

### Dove sta cosa

| File | Cosa fa |
|---|---|
| `src/services/jarvisService.jsx` | Il cuore: trascrizione, ragionamento, ciclo delle azioni, ricerca |
| `src/services/geminiChatService.jsx` | Traduce fra il formato di Groq e quello di Gemini, nei due sensi |
| `src/services/liveService.jsx` | La conversazione continua e l'interruzione |
| `src/components/ModeSwitch.jsx` | La leva fra le due modalità |
| `src/components/FoglioLiquido.jsx` | L'apertura dei pannelli: vetro sul fondo, foglio che sale |
| `src/components/TastoLiquido.jsx` | Il tasto che si abbassa e si vela sotto il dito |
| `src/components/Occhio.jsx` | La fotocamera al posto del radar, un fotogramma al secondo |
| `src/components/Schermo.jsx` | Il riquadro mentre guarda lo schermo del telefono |
| `src/services/schermoService.jsx` | Il ponte con la condivisione dello schermo nativa |
| `src/components/Avviso.jsx` | L'avviso che si toglie toccando fuori |
| `src/components/ResponseBox.jsx` | L'ultima risposta: scorre, si seleziona, si copia col doppio tocco |
| `src/components/ActivityLog.jsx` | Il registro: segue la conversazione, si ferma se si risale |
| `src/services/tools.jsx` | Le 27 azioni: schema per il modello ed esecuzione |
| `src/services/ttsService.jsx` | La catena della voce e il pareggiamento del volume |
| `src/services/edgeTtsService.jsx` | La voce di Edge |
| `src/services/webSearchService.jsx` | Ricerca via DuckDuckGo, con lettura delle pagine |
| `src/services/deviceActions.jsx` | Sveglie, timer, meteo, calendario |
| `src/services/overlayService.jsx` | Il ponte con la bolla nativa, e la chiamata dell'assistente digitale |
| `src/services/memoryService.jsx` | La memoria personale: la nota e i ricordi |
| `src/services/backupService.jsx` | Esportare e importare tutto in un file JSON, chiavi escluse |
| `src/services/listeService.jsx` | Le liste, in un file sul telefono |
| `src/services/chiaviService.jsx` | Le chiavi API: quelle scritte a mano e quelle compilate dentro |
| `src/components/Benvenuto.jsx` | Il primo avvio di chi non ha le chiavi nell'APK |
| `src/utils/constants.jsx` | Il prompt di sistema, costruito con la memoria dentro |
| `src/utils/misure.jsx` | Le misure che dipendono dallo schermo: telefono, telefono girato, tablet |
| `src/utils/lingua.jsx` | La lingua dell'interfaccia, italiano o inglese: `scegli('it', 'en')` e `useLingua()` |
| `src/utils/sha256.jsx`, `base64.jsx` | Funzioni pure, verificate contro Node |
| `android/.../overlay/` | Il codice nativo: bolla, servizio, audio a flusso, schermo (`JarvisScreenService`) |

Il codice nativo è registrato **a mano** in `MainApplication.kt`
(`packages.add(JarvisOverlayPackage())`): non essendo una libreria di
terze parti, non viene agganciato in automatico.

## I fornitori, e i loro limiti

| Servizio | A cosa serve | Limite da ricordare |
|---|---|---|
| **Groq** | Trascrizione (Whisper), ragionamento di riserva | **8000 token al minuto.** Una sola richiesta di quest'app ne consuma ~3000 |
| **Gemini** | Ragionamento, conversazione continua, vista | Tetto alto. La **ricerca Google** però non è nel piano gratuito |
| **Edge** | Voce principale | Nessuna chiave, nessuna quota. **Non è una API ufficiale** |
| **Deepgram** | Voce di riserva | $200 di credito che non scade. Ottimizzata per la latenza, non per la qualità |
| **DuckDuckGo** | Ricerca sul web | Nessuna chiave. Pagine HTML da leggere, non una API |
| **Open-Meteo** | Meteo | Nessuna chiave |

Scartati, e perché — per non ripercorrerli:

- **Tavily** — funzionerebbe, ma era una registrazione in più per un problema
  che DuckDuckGo risolve senza chiedere niente.
- **Kokoro** (open source, illimitato) — ha un difetto aperto: le voci
  italiane pronunciano con accento inglese.
- **ElevenLabs** — la voce migliore in assoluto, ma 10.000 crediti al mese
  sono dieci minuti di parlato.
- **Sintesi vocale di Gemini** — provata e tolta: suona peggio di Deepgram e
  ci mette molto di più, perché genera l'audio con una richiesta completa al
  modello invece che con un servizio fatto per parlare.
- **Speechify** (50.000 caratteri al mese, senza carta, prima nelle
  classifiche indipendenti) e **Cartesia Sonic-3** (20.000 al mese) — **non
  scartati**: sono il piano B se la voce di Edge si chiude.

## Le trappole di Android, imparate una alla volta

Ognuna di queste è costata almeno una build, alcune parecchie:

- `Linking.sendIntent` manda ogni numero come **decimale**, quindi gli intent
  che leggono interi (`SET_ALARM`, `SET_TIMER`) si ritrovano i valori di
  default **senza dare errore**. Si usa `expo-intent-launcher`.
- Un servizio in primo piano ottiene il tipo **microfono** solo se l'app è in
  primo piano **nel momento in cui il servizio parte**. Farlo partire mentre
  si esce — il momento ovvio per una bolla — è l'unico che Android rifiuta, e
  l'eccezione esce da `onCreate` portandosi giù l'applicazione.
- Per riprodurre audio da fuori serve **anche** il tipo riproduzione
  multimediale. Senza, Android fa partire l'audio e non lo manda da nessuna
  parte.
- Prima di riprodurre si esce dalla modalità registrazione: finché la
  sessione è impegnata dal microfono, si può suonare nel vuoto.
- Un'app in secondo piano **non può aprire la schermata di un'altra app**.
  Impostare una sveglia apre l'orologio, e da lì ogni azione successiva della
  catena viene scartata in silenzio. Il permesso di sovrapposizione è
  l'eccezione prevista: si torna davanti, e si **aspetta di esserci davvero**.
- La conversazione continua sopravvive all'uscita dall'app **solo se c'è un
  servizio in primo piano**: è quello che tiene vivo il processo e mantiene il
  permesso del microfono. Al primo collaudo funzionava per caso, perché la
  bolla era accesa; ora la conversazione accende da sé il servizio che le
  serve, invece di dipendere da un interruttore che non la riguarda.
- Ogni richiesta di rete vuole un limite di tempo. Dentro l'app una richiesta
  bloccata sembra lenta; da una bolla non c'è schermo, ed è indistinguibile
  da un'app morta.
- Le richieste che comportano azioni vogliono una **temperatura bassa**. Col
  valore predefinito il modello ripianifica ogni volta la stessa frase in modo
  diverso, e quale azione sopravviva a una catena diventa un sorteggio.
- In Kotlin gli **apici singoli sono un carattere**, non una stringa.
- **Svuotare una `AudioTrack` da un thread mentre un altro ci sta scrivendo è
  una corsa**, e il pezzo già consegnato esce lo stesso, *dopo*: si sentono
  parole vecchie sopra le nuove. Si scrive a fette (40 ms) ricontrollando fra
  l'una e l'altra, e svuotamento e arresto si fanno **sullo stesso thread che
  scrive**. Per l'arresto non è nemmeno una questione di suono: rilasciare la
  traccia mentre qualcuno ci scrive dentro è un modo di far cadere l'app.
- **Una serratura fatta con uno stato di React non chiude niente.** Aprire la
  conversazione passa per una funzione che aspetta — il permesso della bolla,
  l'altoparlante, la connessione — e in tutto quel tratto lo stato a schermo
  dice ancora "spenta". Su un telefono lento quell'attesa dura abbastanza
  perché un secondo tocco, o un altro pezzo dell'app che la apre da sé, ne
  faccia partire **un'altra**: due microfoni sullo stesso filo e **due voci
  nello stesso altoparlante**, mescolate pezzo per pezzo. Chi guarda vede la
  richiesta sentita due volte e un discorso incomprensibile, e pensa all'audio.
  La serratura va chiusa **subito**, con un riferimento, e chi possiede la
  risorsa — il servizio della conversazione — deve rifiutarsi di averne due.
  E le richiamate di una sessione superata vanno ignorate: la sua chiusura,
  arrivando dopo, spegne quella viva.

  **"Subito" vuol dire prima della prima attesa, non prima dell'ultima.** Al
  primo tentativo la serratura era chiusa appena prima di aprire la
  connessione, cioè *dopo* l'attesa del permesso della bolla: lasciava aperta
  esattamente la finestra che doveva chiudere, e il difetto si è ripresentato
  identico. Va presa come prima istruzione dopo i controlli, con tutto il
  resto dentro un `try`/`finally` che la riapre.

  E serve anche il verso opposto: **una chiusura arrivata mentre l'apertura
  era per strada deve invalidarla.** Un contatore che sale a ogni chiusura
  basta — chi si è avviato con il numero vecchio si ferma da sé. Senza,
  nasce una sessione *dopo* la chiusura e resta in ascolto mentre
  l'interfaccia dice "tocchi per parlare".
- **Con l'app dietro, React Native ferma tutti i timer di JavaScript**
  (`JavaTimerManager.onHostPause`) — e con loro ogni `fetch`, che consegna
  la risposta passando da un `setTimeout(…, 0)`. La conversazione non se ne
  accorge perché vive di eventi nativi, quindi dalla bolla le domande
  semplici vanno e una ricerca resta appesa fino al rientro. L'eccezione
  prevista è un compito headless in corso: per questo ce n'è uno aperto
  finché la conversazione è aperta. **Qualunque cosa nuova che debba
  funzionare dalla bolla e usi un timer o la rete passa da qui.**
- **Uscire dall'app per una propria azione non è uscire dall'app.** Impostare
  una sveglia apre l'orologio, quindi una catena di diciassette sveglie fa
  uscire e rientrare l'app diciassette volte. Se ogni uscita chiude la
  conversazione e ogni rientro ne apre una, si smonta e rimonta tutto
  diciassette volte di fila, ed è lì che ogni corsa viene a galla. Mentre le
  azioni girano, l'uscita si ignora — l'app torna davanti da sola — con un
  ricontrollo dopo qualche secondo, perché se invece è rimasta fuori davvero
  il microfono non può restare acceso.
- **Un conteggio a zero non è una diagnosi**, è un'ambiguità: può voler dire
  "il fenomeno non è successo" oppure "quel pezzo di codice non è mai girato".
  Ogni numero mostrato vuole accanto il numero che distingue i due casi — i
  pezzi visti dal microfono e quelli di voce.
- **Microfono e altoparlante nativi sono uno solo per tutta l'app.** Chi li
  spegne deve prima chiedersi se sono ancora suoi: una sessione superata che
  rilascia l'altoparlante lo toglie di sotto a quella viva, e da lì i pezzi di
  voce arrivano e vengono buttati in silenzio — testo a schermo, modello che
  risponde, e niente da sentire. Vale per qualunque risorsa nativa condivisa.

  E accanto al permesso ci vuole la **rete**: l'altoparlante si ricostruisce
  al primo pezzo che lo trova mancante. Un guasto che dura per il resto della
  conversazione diventa così un istante di silenzio, e questo vale anche per
  la causa che non si è ancora trovata — che è il punto di una rete.

### Come si muove l'interfaccia

**Aggiornato a dicembre, per sua richiesta:** il vetro ora resta anche a
riposo in tre posti — la **barra in fondo** (una capsula sola, con
sfocatura vera), il **pannello delle impostazioni** (più vetro che
pannello), la **bolla e la linguetta "Rimuovi"**. Tutto il resto segue
ancora la regola di prima, qui sotto. Due cose scoperte facendolo:

- **`expo-blur` su Android non sfoca niente** se non gli si chiede
  `experimentalBlurMethod="dimezisBlurView"`: disegna solo un velo. Il
  "vetro" dei pannelli finora era un colore. La sfocatura vera funziona
  dentro la stessa finestra (la barra); dentro una `Modal`, che è un'altra
  finestra, non è detto — per questo le impostazioni restano col velo e
  il vetro lo fanno trasparenza e bordo chiaro in alto.
- **Sopra le altre app il vetro si disegna**, non si calcola: un'app non
  può leggere quello che disegnano le altre. Bolla e linguetta sono vetro
  fatto di luce — riflesso in alto, bordo che si accende verso la luce,
  centro che lascia intravedere. La ricerca su GitHub ("liquid glass")
  porta a librerie vere — `Kyant0/AndroidLiquidGlass` (solo Compose),
  `QWEA0/Liquid-Glass-Android` (View, AGSL da Android 13) — ma rifrangono
  quello che sta **nella stessa finestra**: per le finestre sopra le altre
  app non servono, e dentro l'app vorrebbero un modulo nativo apposta.

Una regola sola, e tiene insieme tutto il resto: **il vetro vive solo durante
il movimento.** A riposo ogni cosa è identica a com'era — stessi colori,
stesse misure, nessun velo residuo — perché è da ferma che si legge, e un
pannello perennemente traslucido è un pannello che si fatica a leggere.

- `FoglioLiquido` apre i pannelli: il fondo si vela di vetro smerigliato
  mentre il foglio sale di poco e si apre da 92 a 100 con una molla. Resta
  montato finché l'animazione di chiusura non è finita, altrimenti sparirebbe
  di scatto a metà.
- `TastoLiquido` sostituisce `TouchableOpacity` sui tasti che si premono di
  continuo, ed è **un nodo solo**: l'animazione si aggiunge allo stesso
  premibile che porta lo stile, senza contenitori attorno.

  **Un contenitore in mezzo rompe la schermata**, ed è costato una build.
  Uno stile non descrive solo l'aspetto: dice anche **dove sta la cosa** —
  `position: absolute`, `flex: 1`, i margini — e quelle proprietà valgono
  rispetto al genitore. Infilando un contenitore fra il genitore e il tasto,
  i due tondi in alto (che sono assoluti) si sono messi a posizionarsi
  rispetto a un riquadro di dimensione zero: si vedevano al loro posto e non
  ricevevano più il tocco, perché su Android quello che esce dai confini del
  genitore non viene toccato. Le tre pastiglie in fondo, che si dividono la
  riga con `flex: 1`, si sono accartocciate in un angolo. Vale per qualunque
  componente che avvolga qualcosa di già disposto: **lo stile di disposizione
  non si sposta di nodo.**
- La leva delle modalità si stira nel verso in cui va (`scaleX` in su,
  `scaleY` in giù) e un velo la attraversa: è la stessa idea della goccia che
  si allunga e si ricompone.
- Tutto passa dal driver nativo, quindi si animano **trasformazioni e
  opacità**, mai l'intensità della sfocatura: quella si accende scoprendo un
  `BlurView` già montato.
- Su Android la sfocatura dentro una finestra modale non sempre prende quello
  che c'è sotto. Sotto al vetro resta perciò un velo scuro vero: se il vetro
  non si vede, il pannello si legge lo stesso.
- **Un riquadro scorrevole dentro un altro non scorre**, su Android, senza
  `nestedScrollEnabled`: il gesto se lo prende quello esterno e il contenuto
  lungo resta tagliato senza modo di risalire. Messo quello però si scorre in
  due: il riquadro interno si muove e **la pagina sotto lo segue**. La pagina
  va fermata da sé — `scrollEnabled` a falso appena il dito tocca il riquadro
  — e basta che regga l'istante in cui Android decide chi prende il gesto:
  da lì in poi il riquadro interno se lo tiene da solo fino al distacco. Il
  rilascio non può dipendere dal tocco finale: quando il riquadro interno
  prende il gesto, l'app riceve un annullamento e poi **non riceve più niente**,
  quindi serve anche una sicura a tempo, se no la pagina resta bloccata.
- **Le misure dello schermo stanno in `src/utils/misure.jsx`**, e la regola
  che le tiene insieme è una sola: **sul telefono in verticale i numeri
  restano quelli di sempre** — colonna 380, radar 240, registro 190, risposta
  200. Quella disposizione è confermata e non si tocca. Cambiano solo dove
  prima non c'era niente di pensato: il tablet (lato corto ≥ 600, che è la
  misura con cui Android stessa distingue i due) e il telefono in orizzontale,
  dove i riquadri prendono una quota dell'altezza invece di mangiarsela tutta.
  Chi aggiunge una misura fissa nuova la aggiunge lì, non negli stili.
- **Il radar si ingrandisce con una trasformazione, non rifacendo gli anelli.**
  Sono dieci stili con lo stesso numero dentro, più gli angoli e il braccio:
  rifarli tutti a runtime è il tipo di cosa che rompe una schermata. Una
  trasformazione non cambia lo spazio occupato, quindi glielo si restituisce
  con un margine verticale — negativo quando rimpicciolisce.
- **La rotazione non ricrea la schermata**, perché il manifest elenca già
  `orientation|screenSize|screenLayout` fra i cambi che l'attività gestisce da
  sé. È il motivo per cui la conversazione sopravvive a un giro del tablet:
  senza quella riga Android rifarebbe l'attività da capo e la sessione
  morirebbe a metà frase.
- **Copiare al tocco singolo impedisce di selezionare**: ogni tentativo di
  prendere una parola fa partire la copia di tutto. Copia il doppio tocco.
- La tastiera: il manifest ha `adjustResize`, **e non serve a niente**. Il tema
  è `Theme.EdgeToEdge` e da lì in poi la finestra non si accorcia più: la
  tastiera si apre *sopra* l'applicazione, che resta immobile, e il campo di
  testo sparisce sotto. Lo spazio va fatto a mano — si ascolta
  `keyboardDidShow`, si aggiunge in fondo alla pagina un margine alto quanto la
  tastiera e ci si sposta. E ci vuole una riserva: se l'evento non arriva, lo
  spazio si prende a stima (~42% dell'altezza dello schermo), perché un campo
  di testo invisibile è peggio di un po' di spazio di troppo.

## Cosa si può verificare prima di una build

Qui non c'è né SDK Android né telefono, ma non è vero che non si può
controllare niente:

- **Ricostruire il pacchetto JavaScript**
  (`npx esbuild index.js --bundle --packages=external --loader:.js=jsx`)
  prende import rotti, funzioni che non esistono, stringhe non chiuse.
- **`python3 strumenti/controlla.py`**, sempre, prima di dire che è pronto.
  Fa i tre controlli che il pacchetto **non** fa: che ogni componente usato
  in JSX sia importato o definito nel file, che ogni `styles.X` citato esista
  in `mainStyles.jsx`, e che ogni costante in maiuscolo usata negli stili sia
  davvero dichiarata lì — un colore scritto col nome sbagliato non è un errore
  di compilazione, è una variabile che al momento di leggerla non c'è, e l'app
  muore all'apertura.

  Il primo è costato una build. `esbuild` compila benissimo un `<Pippo/>` che
  non esiste da nessuna parte — per lui è solo una variabile libera — e il
  vuoto si scopre all'apertura della schermata, cioè sul telefono, con l'app
  che si chiude. È successo perché una sostituzione automatica non aveva
  trovato la riga di import che cercava (`{ styles }` con gli spazi invece di
  `{styles}`) e nessuno se n'era accorto: da qui la seconda regola, sotto.
- **Provare le funzioni pure con Node**: SHA-256 e base64 sono stati
  confrontati con l'implementazione di riferimento prima di finire in una
  build.
- **Eseguire davvero** i pezzi di shell dei workflow prima di spingerli: una
  doppia barra rovesciata a fine riga ha già fatto fallire una build.
- **Ogni sostituzione automatica va verificata che abbia davvero sostituito.**
  Modificare i file con uno script è l'unico modo pratico di lavorare qui, ma
  una `replace` che non trova niente non dà errore: restituisce il testo
  identico e tira dritto. Ogni sostituzione vuole la sua verifica — un
  `assert` sul testo cercato prima, o un controllo del risultato dopo — se no
  quello che si è saltato lo scopre lui.
- Quello che **non** si può verificare: il Kotlin (niente SDK) e qualunque
  cosa passi da un WebSocket (bloccati in uscita da questo ambiente, anche
  verso un server di prova).

## Chi fa cosa

lorisz017 lavora **solo dal browser del telefono**: niente ambiente di
sviluppo, niente terminale, nessuna possibilità di modificare file a mano.
Quindi ogni modifica la scrive Claude direttamente su GitHub. Chiedergli di
"aprire un file e cambiare una riga" non è un'opzione.

Il collaudo invece lo può fare solo lui, e ora su **tre telefoni**:

| Telefono | Che parte fa |
|---|---|
| **Xiaomi 17, Android 17** | Il suo. È dove si sviluppa e dove quasi tutto funziona al primo colpo — ed è proprio per questo che non basta |
| **OPPO, Android più vecchio** | Non è suo e non ce l'ha sempre. È lì che sono saltati fuori il doppio input e l'audio muto all'avvio |
| **Un secondo telefono più vecchio** | Quello dove prova l'APK senza chiavi, cioè il primo avvio di chi scarica dalla release |
| **Xiaomi Pad 8** (Snapdragon 8s Gen 4) | Il tablet, schermo 3:2. È dove si provano le misure grandi e la rotazione |
| **Il telefono di un amico** | Con l'APK pubblico e una chiave sua: il caso di chi scarica e basta |

Tutti di fascia altissima — il suo Xiaomi ha un 8 Elite Gen 5 — quindi **il
processore non è mai il sospetto**. Quando qualcosa va lento su uno e non
sull'altro, la prima domanda è **su che rete** era.

**I difetti che contano sono usciti tutti sui telefoni che non sono il suo**,
e quasi sempre perché lì le cose sono più lente e una finestra temporale che
sul suo è troppo stretta per contare, lì conta. Quando qualcosa "funziona",
la domanda successiva è: su quale telefono. E quando non si ha in mano quello
che sbaglia, la sola strada è farsi riportare dei numeri — vedi la riga di
diagnosi in Impostazioni → Info.

## Le chiavi API

**Non passano mai dalla conversazione.** Vanno nei Secrets del repository
privato, oppure le scrive lui nell'app. Se serve una chiave nuova, si dice il
nome del secret e dove registrarsi, mai il valore.

**Due strade, e l'ordine conta.** `chiaviService.jsx` legge prima quella
scritta a mano nell'app, poi quella compilata dentro l'APK. Chi si compila
l'app da sé non si accorge di niente: le sue chiavi sono già dentro, l'app
parte e non chiede nulla. Chi installa un APK senza chiavi vede al primo
avvio **una schermata sola con un campo solo** — Gemini — e le altre tre le
aggiunge da Impostazioni → Chiavi quando gli servono.

Da qui discendono tre regole:

- Nessun servizio legge più `process.env` per conto suo: lo fa solo
  `chiaviService`, e lo fa **al momento dell'uso**. Una costante letta
  all'importazione del modulo si fisserebbe prima che l'utente possa scrivere
  la sua chiave.
- Una chiave **non si mostra mai**, nemmeno la propria: le impostazioni
  dicono da dove viene e quanti caratteri ha, non qual è. Una chiave visibile
  è una chiave che finisce in uno screenshot.
- Una chiave mancante non è un guasto da annunciare. Solo Gemini è
  necessaria; Groq, Deepgram e GitHub servono a pezzi che sono spenti o
  facoltativi, e chi non li usa non deve vedere avvisi su di loro.

**Niente servizi che richiedono una fatturazione attiva**, nemmeno se il
piano gratuito basterebbe e la carta non verrebbe mai addebitata. È una
condizione ferma, non una preferenza.

## Le build

Due repository, e servono a due cose diverse:

| Dove | A cosa serve |
|---|---|
| `lorisz017/jarvis-app` (pubblico) | Il codice. Minuti illimitati, ma **nessuna chiave**: le build qui servono solo a verificare che compili |
| `lorisz017/jarvis-app-build` (privato) | Le chiavi e l'APK vero. Scarica `main` dal pubblico, quindi non c'è niente da sincronizzare |

Il workflow del repository privato ha una copia nel pubblico, in
`strumenti/build-apk-privato.yml`: non gira lì — sta fuori da
`.github/workflows/` apposta — e serve per **darlo a qualcun altro**. Chi lo
vuole si crea un repository privato suo, incolla quel file in
`.github/workflows/build-apk.yml` e mette la propria
`EXPO_PUBLIC_GEMINI_API_KEY` nei secret: il codice non lo copia, lo scarica
dal pubblico a ogni build, quindi per aggiornarsi gli basta rilanciare il
workflow. Con la sola chiave Gemini l'app funziona tutta — resta fuori solo
la modalità a comandi, che è spenta di default.

**La release pubblica** è la terza strada, e per chi non è lui è la prima:
`.github/workflows/rilascio.yml` compila l'APK **senza passargli nessun
secret** e lo allega a una release con il numero di versione. Si lancia a
mano, si scrive la versione, e il workflow si ferma se quella versione non è
la stessa che sta in `build.gradle` — una release che dice 3.1 contenendo la
3.0 è peggio che non pubblicarla. Chi scarica non compila niente: installa e
incolla la sua chiave Gemini al primo avvio.

Il giro è questo:

1. Le modifiche si scrivono su **`main`**.
2. La build si lancia sul **repository privato**, e **solo dopo che l'ha
   chiesto lui**. Mai di propria iniziativa, nemmeno quando è ovvio che
   servirà: consuma i suoi minuti ed è lui a decidere quando gli serve un
   APK da installare. Quello che si fa senza chiedere è arrivare pronti —
   codice scritto, controllato e spinto su `main` — e poi dirlo.
   È l'unica build che produce un APK utilizzabile.
3. **Prima di toccare il codice, se una build sta girando la si annulla.**
   Altrimenti diventa carta straccia e i minuti sono buttati.
4. Se una build fallisce, il debug si fa sul **repository pubblico**, che è
   gratuito, per non bruciare la quota mentre si cerca l'errore.
5. Ogni volta che si lancia qualcosa, **si manda il link**.

Verifica preventiva sul repository pubblico **solo** quando si è toccato
codice Kotlin nuovo o il manifest: lì Claude è cieco, non ha l'SDK Android e
non può compilare. Per le modifiche solo JavaScript basta il controllo locale,
che ricostruisce l'intero pacchetto e prende import rotti e funzioni
inesistenti.

## I rami

| Ramo | Significato |
|---|---|
| `main` | Dove si lavora |
| `funzionante` | **L'ultima versione che lorisz017 ha provato sul telefono e che funziona.** Si sposta solo quando lo conferma lui |
| `claude/jarvis-mobile-project-overview-dz4vy7` | Segue `main`, esiste per un controllo automatico |

`funzionante` è l'unico ramo che contiene un'informazione che git da solo non
ha: quale versione è stata davvero provata. Serve a tornare indietro con
certezza invece che a memoria.

**Va spostato appena lui conferma che una build funziona**, senza aspettare
che lo chieda: è il momento in cui l'informazione esiste, e rimandare vuol
dire perderla. Ci va il commit **da cui è stata costruita quella build** —
non l'ultimo di `main`, che nel frattempo si è già mosso. Lo si dice quando
si fa, così sa dove si è fermato il punto sicuro.

Attenzione: tornare indietro col codice **non riporta indietro il telefono**.
Conversazione salvata, preferenze e permessi concessi restano come sono.

## Come si risponde

- **In italiano.** Il README ha due metà, inglese e italiano; quella italiana
  è scritta in forma impersonale, non dando del lei.
- **Ogni messaggio finisce con la lista da testare.** Sempre, anche quando il
  messaggio è breve o non si è toccato codice. Il formato è quello qui sotto
  e l'ha scelto lui: va rispettato, non reinventato ogni volta.
- **Gli orari si scrivono nel suo fuso**, che è due ore avanti rispetto a UTC.
  GitHub mostra tutto in UTC: va tradotto prima di scriverlo.
- **Aggiornarlo mentre si lavora**, detto da lui il 17 dicembre ("aggiorna
  mentre lavoro, ricordatelo, non fare tutto da te"): un messaggio breve a
  ogni passo che conta — cosa ho capito, cosa sto per scrivere, cosa è
  finito, cosa sta girando — invece di sparire e tornare a lavoro fatto.
  Vale anche per le decisioni: se una richiesta si può fare in due modi,
  glielo si dice prima di sceglierne uno.
- **Niente attese a tempo fisso** per aspettare una build: sono tiri a
  indovinare, e se la build finisce prima si resta fermi per niente. Si
  controlla lo stato quando lui scrive.

Le build lanciate da Claude compaiono su GitHub a nome di lorisz017, perché
Claude agisce con la sua autorizzazione e non ha un'identità propria lì
dentro. Non vuol dire che le abbia lanciate lui.

## Il formato della lista da testare

Va in fondo a **ogni** messaggio, così com'è:

```markdown
---

## 📋 DA TESTARE ALLA PROSSIMA BUILD

### [Nome del gruppo]

1. **[Cosa provare]** — [come provarlo, e cosa deve succedere perché sia a posto]
2. **[Cosa provare]** — [...]

### [Un altro gruppo]

3. **[...]** — [...]

### ⏳ In attesa di configurazione

- **`NOME_DEL_SECRET`** → [a cosa serve, e cosa resta fermo senza]
```

Le regole che lo rendono utile invece che decorativo:

- **La numerazione è continua** attraverso i gruppi: 1, 2, 3, 4… non riparte
  da capo a ogni titolo. Serve per poter dire "il punto 4 non funziona".
- **I gruppi si nominano in base al giro in corso** — "La bolla", "Le
  catene", "La voce" — non con etichette fisse.
- **Le cose nuove o rischiose stanno in cima**, le conferme di routine in
  fondo.
- **Ogni punto dice anche come si capisce che è andato bene**, non solo cosa
  toccare. "Deve rispondere con la sua voce restando fuori dall'app" è utile;
  "prova la bolla" non lo è.
- Quando una cosa si sa già rotta, ci va **un gruppo che dice di non
  provarla** e perché: fargli ricollaudare un problema noto è tempo suo
  buttato.
- Se il titolo dice "IN QUESTA BUILD" invece di "ALLA PROSSIMA", è perché la
  build è già pronta da installare.

## I documenti da tenere aggiornati

- **`README.md`** — le due metà vanno tenute allineate fra loro. La sezione
  per chi sviluppa raccoglie le trappole di Android che sono costate tempo:
  vale la pena aggiungerne ogni volta che se ne scopre una.
- **`STATO_FUNZIONI.md`** — cosa funziona, cosa no, e **perché**. La sezione
  "Cosa resta aperto" è quella che conta: ci va la diagnosi, non solo il
  sintomo.

## Cosa è ancora aperto

Lo stato dettagliato sta in `STATO_FUNZIONI.md`; qui la sostanza.

### A che punto siamo (aggiornato al 23 settembre)

Da leggere per primo dopo una compattazione, perché è la parte che la
conversazione perde.

- **`funzionante` = `93b5a4b`**: la build confermata sul tablet ("funziona
  tutto"), con la pastiglia **BOLLA**, le misure dallo schermo, la rotazione
  e la diagnosi della chiave in Info. Prima era `fc18543` (la 3.2.0).
- **Su `main` dopo `funzionante`**: solo documenti, più il commit che alza la
  versione a **3.2.5 con `versionCode 6`** nei quattro posti. È la versione
  della release `v3.2.5`, lanciata dal workflow *Pubblica una release*.
  La prossima release vuole di nuovo tutti e quattro i posti alzati, e
  `versionCode` a 7.
- **Da provare ancora**: girare il tablet **mentre parla** (la conversazione
  deve continuare, *Conversazioni aperte* non deve salire), e l'APK della
  release installato sopra la 3.2.0 deve aggiornarla senza chiedere di
  disinstallare.
- **Su `main`, non ancora in una build**: il credito ad Azizbek tolto dalla
  scheda Info, al suo posto la sola riga LICENZA (vedi in cima). Solo
  JavaScript. La versione è ancora 3.2.5: per una release va alzata.
- **`funzionante` = `8d0b9f2`**, la 3.3.5 della build privata #35:
  confermati il tondo 📱, la vista su richiesta (2 fotogrammi all'inizio
  della domanda) e quella continua (uno ogni secondo e mezzo circa), SMETTI,
  la pressione lunga sulla bolla, l'inglese. Prima era `82f0c08` (la 3.3.0,
  build #34). **Il riepilogo d'apertura non parte**, in nessuna delle due
  lingue: vedi sotto.
- **Dopo la #35, su `main`, solo JavaScript**: la nota a SMETTI ora è
  **muta** (turno lasciato aperto, `turnComplete: false`: entra nel contesto
  senza far rispondere — se dopo SMETTI non rispondesse più alle domande, è
  quella la causa); toccare la bolla **non** spegne più lo schermo condiviso,
  chiesto da lui (uno la tocca per zittirlo, non per smettere di farsi
  guardare); e una riga in Info sul riepilogo. **Il riepilogo**: o il
  processo resta vivo chiudendo dalle recenti — la condivisione accende la
  bolla, e il suo servizio lo tiene su — e allora la schermata non rinasce e
  il riepilogo, una volta per avvio, non riparte; oppure `buildBriefing`
  fallisce, e prima l'errore finiva solo nel registro interno. La riga dice
  quale: "Schermata aperta N volte" che non sale dopo la chiusura dalle
  recenti = processo vivo; che sale col riepilogo fermo = errore, scritto lì.
  **Prima si legge quella, poi si corregge.**
- **Build #38 (3.5.0)**, provata: confermati bolla e linguetta di vetro
  ("mi piace molto"), "cosa vedi" senza condivisione (ora dice di non
  vedere niente), titolo, radar, icone, barra in fondo, batteria. **Non
  confermata**, quindi niente `funzionante` né release: le impostazioni
  trasparenti si leggevano male e l'`elevation` disegnava un rettangolo
  netto attorno al pannello (tornato pannello, senza `elevation`); da
  spenta l'assistente ascoltava ma **la bolla non si vedeva** (ora è il
  nativo a decidere quando si vede — voluta e app non davanti — perché
  JavaScript, nato con l'app già dietro, non lo sapeva); un **microfono
  acceso da solo** aprendo l'app, con la scritta "tocchi per parlare", e
  che restava dopo aver tolto la bolla: una conversazione **orfana** di una
  schermata precedente, rifatta da Android col processo vivo — ora chi
  nasce chiude l'orfana, e chi se ne va chiude la sua; e **chiudere dalle
  recenti deve fermare tutto** (detto da lui): `onTaskRemoved` dei servizi,
  solo per il compito dell'app vera, ferma servizi e processo. Il congedo
  ora manda l'app dietro invece di chiuderla, se no anche lui fermerebbe
  tutto. **Il riepilogo**: nelle sue impostazioni "Aprila all'avvio" è
  spenta, e in conversazione il riepilogo lo dice il modello, quindi
  aspetta che la conversazione si apra — da chiarire con lui.
- **`funzionante` = `f97ba0b`**, la 3.5.0 della build privata #39:
  confermato tutto il giro — niente microfono fantasma, chiusura dalle
  recenti che ferma tutto, bolla tolta che spegne il microfono, congedo che
  lascia la bolla, impostazioni leggibili, riepilogo — **tranne
  l'assistente ad app chiusa del tutto**: la bolla compariva ciano, non
  ascoltava, e toccarla non faceva niente; una seconda pressione
  funzionava, dopo un attimo nero in alto. La lettura: `MainActivity`
  rimessa dietro già in `onCreate` **non disegna la schermata** — React
  Native la fa nascere solo quando l'attività è davanti almeno un istante —
  quindi nessuno apriva la conversazione; alla seconda pressione l'app
  veniva davanti per un attimo e allora partiva. Ora `MainActivity` nasce
  davanti e la rimette dietro JavaScript **appena è nata**, senza aspettare
  che la conversazione sia in ascolto (il servizio col microfono l'ha già
  acceso la finestra dell'assistente). Si vede un lampo: è il prezzo, e va
  detto. **La release aspetta** che anche questo sia confermato.
- **`funzionante` = `8d38499`**, la 3.5.0 della build privata #40 (13
  dicembre): confermato anche l'assistente ad app chiusa del tutto, alla
  prima pressione e dopo un riavvio. Un po' più lento del lampo di prima, e
  a lui va bene così. **Release `v3.5.0` pubblicata** da `funzionante`.
  La prossima release vuole `versionCode 10` e la versione alzata nei
  quattro posti.
- **Dopo la release, su `main` (13 dicembre)**: dalla bolla, dopo una
  domanda che cerca sul web, **non rispondeva più** finché non si rientrava
  nell'app — poi rispondeva subito. Causa letta nel sorgente di React Native
  0.81.5: con l'attività in pausa **tutti i timer di JavaScript si
  fermano**, e `fetch` consegna le risposte con un `setTimeout(…, 0)`;
  Gemini aspetta l'esito dell'azione e tace. Correzione: un compito
  headless aperto finché la conversazione è aperta (`setTimerSvegli`,
  registrato in `index.js`). Kotlin nuovo: verificato solo dalla build sul
  pubblico. In Info la riga "Ultima azione … Timer con l'app dietro: …"
  dice se torna. Vedi anche la trappola sotto.
  **DETTO DA LUI:** se sul telefono si conferma risolto, si **cancella la
  release `v3.5.0`** (release e tag) e se ne pubblica un'altra al suo
  posto, lanciata da `funzionante` spostato sul commit della build che
  conferma. Stessa versione 3.5.0 / `versionCode 9` salvo che chieda di
  alzarla: Android installa sopra lo stesso `versionCode` senza problemi.
- **15 dicembre, su `main`, non ancora in una build**: (1) **il congedo
  dalla bolla** salutava e restava lì, e si chiudeva solo rientrando
  nell'app — le sue attese erano `setTimeout`, fermi con l'app dietro; ora
  passano da `attesa()`, una promessa risolta dal nativo (`aspetta` in
  `JarvisOverlayModule.kt`), che non dipende dai timer. (2) **Due saluti
  dentro l'app**: l'esito di `go_to_sleep` era una frase di commiato, finiva
  nel registro come risposta e il modello lo ripeteva; ora l'esito è
  un'istruzione per il modello e non si scrive nel registro (la modalità a
  comandi continua a dire "Vado a riposare"). (3) **Spotify**, chiesto da
  lui: `play_music` usa `MEDIA_PLAY_FROM_SEARCH` verso `com.spotify.music`
  — la richiesta degli assistenti di sistema, niente chiavi né Premium —
  con ripiego su `spotify:search:` e poi sul web; `control_music` manda i
  tasti multimediali (pausa, riprendi, avanti, indietro). In `Musica.kt`.
  **Da verificare sul telefono** che Spotify faccia partire il brano e non
  si limiti ad aprirsi, e se la musica fa interrompere la conversazione da
  sola (il microfono la sente). Se succede, il passo dopo è chiedere il
  focus audio "abbassa gli altri" mentre J.A.R.V.I.S. parla.
- **`funzionante` = `15cb5cb`**, la **3.6.5 / `versionCode 10`** (15
  dicembre): è `097723b` — la build privata #42, confermata in tutti e 12 i
  punti ("sono tutti ad hoc") — più il solo commit che alza la versione nei
  quattro posti. Confermati: ricerche e congedo dalla bolla, timer attivi
  con l'app dietro, un saluto solo, Spotify (canzone, artista, solo
  ricerca, pausa/riprendi/avanti/indietro, dalla bolla) e la musica che non
  disturba la conversazione. **Release `v3.6.5`** lanciata da
  `funzionante`, online e verificata (niente chiavi, dice 3.6.5). La
  `v3.5.0` andava tolta, come chiesto da lui, ma **da qui cancellare una
  release non è permesso** (HTTP 403 "not permitted for this session
  type"): gli è stato detto come farlo dal browser. La prossima release
  vuole `versionCode 11`.
- **17 dicembre, scritto, in una build da provare** — tre cose chieste da lui:
  (1) **la ripresa della conversazione se la connessione cade**, con la
  raccomandazione esplicita "non deve cambiare niente… solo se cade". Il
  setup chiede `sessionResumption: {}` (Mark-LVIII, stesso modello: "è
  esattamente il comportamento di prima"); il codice buono si tiene da
  `sessionResumptionUpdate` solo se `resumable`; si riprende **solo** una
  conversazione già attiva, non chiusa da lui, massimo 3 tentativi a 1/2/4
  secondi, senza cambiare stato né spegnere microfono e altoparlante; se il
  server rifiutasse il campo, si riapre subito senza e non lo si chiede più.
  Un avvio che fallisce fa esattamente come prima. Provato con Node su una
  connessione finta (18 controlli). Info: "Connessione ripresa dopo una
  caduta: N volte". (2) **Il calendario completo** — guardare, spostare,
  rinominare, cancellare, con conferma; le serie si cancellano una volta o
  tutta la serie, ma non si spostano da qui. (3) **Le notifiche libere**:
  `set_reminder` ora accetta adesso / fra N secondi / giorno e ora, e
  ripetizione ogni giorno, ogni settimana, dal lunedì al venerdì; il testo
  lo scrive il modello nel suo stile ("Signore, …"); `cancel_reminders`
  annulla per parola. `USE_EXACT_ALARM` nel manifest perché arrivino al
  minuto. Il prompt ora contiene **giorno e ora di adesso**. Calendario e
  notifiche provati con Node (22 controlli). (4) **"Chiudi la bolla"**,
  chiesto mentre la verifica girava: `close_bubble`. Fuori dall'app saluta,
  smette di ascoltare e toglie la bolla come il trascinamento su Rimuovi;
  dentro l'app spegne solo l'interruttore e la conversazione continua.
  "Vai a dormire" resta com'era: smette di ascoltare e lascia la bolla.
- **`funzionante` = `55321b4`**, la build privata #43 (17 dicembre, ancora
  3.6.5 / `versionCode 10`). Confermati: "chiudi la bolla" da fuori e da
  dentro (da dentro spegne la bolla, e a lui va bene così), "vai a dormire",
  notifica adesso e a un minuto preciso, elenco e annullamento, guardare il
  calendario, la conferma e la domanda "solo questa volta o tutta la serie",
  il rifiuto di spostare una serie, la ripresa della conversazione e il
  giro normale invariato, il resto della 3.6.5. **Da provare**: la notifica
  ripetuta, spostare e cancellare un evento **non** ripetuto.
  **Aperto**: un evento ripetuto cancellato risultava sparito per l'app
  (non lo elencava più) ma restava in Google Calendar e nel calendario
  Xiaomi. Non si è corretto niente: dopo la #43, su `main`, una riga in Info
  dice in che calendario e account stava, come è stato cancellato (solo
  questa volta / tutta la serie) e se dopo era sparito dal telefono — per
  capire se si ferma nell'app o nella sincronizzazione dell'account.
  Lui ha poi detto: era **tutta la serie**, e l'evento sta nel suo
  **account Google**. Per l'app era sparito, quindi la cancellazione nel
  telefono c'è stata: il sospetto è la sincronizzazione (Google che la
  rifiuta e la rimette, per esempio se non è lui l'organizzatore, o che non
  è ancora passata). La riga ora riguarda l'evento dopo un minuto e mezzo:
  "ricomparso" = la sincronizzazione l'ha rimesso; "ancora sparito" con
  Google che lo mostra = la cancellazione non è mai arrivata a Google.
- **Dopo la #43, le regole definitive, dette da lui** (dopo due miei
  malintesi, fermati prima di una build):
  - **"Vai a dormire"**: dentro l'app smette di ascoltare e va alla
    schermata iniziale; **da fuori** (dalla bolla) chiude la bolla, come
    Rimuovi.
  - **"Chiudi la bolla"**: dentro l'app spegne **solo l'interruttore**,
    senza chiedere conferma — conversazione e schermo condiviso restano; se
    lo schermo è condiviso **lo avvisa**: uscendo dall'app la condivisione
    si disattiverà da sola (ed è vero: senza bolla l'uscita chiude la
    conversazione e la vista). Da fuori è come "vai a dormire", cioè come
    Rimuovi.
  - **Rimuovi** (e i due comandi detti da fuori): smette di ascoltare e di
    guardare lo schermo, la bolla se ne va con la **sola** sua notifica
    "in ascolto". **Le notifiche programmate restano.** Il processo non si
    uccide (`chiudiTutto` esiste nel nativo ma non si usa).
  - La notifica della bolla restava appesa e vuota: ora i due servizi la
    tolgono a mano in `onDestroy`, e il cambio di testo ("In attesa" /
    "In ascolto") non la ripubblica più a servizio chiuso.
  - Avevo prima capito il contrario (bolla = chiudi tutto): **lui ha
    corretto**. Il malinteso è stato fermato prima di una build.
- **(Era da fare, ora fatto)** Il **calendario completo**. Oggi sa solo aggiungere
  (`create_calendar_event`) e legge gli impegni di oggi solo per il
  riepilogo. Servono tre azioni, tutte JavaScript con `expo-calendar`
  (`getEventsAsync`, `updateEventAsync`, `deleteEventAsync`; i permessi
  `READ_CALENDAR`/`WRITE_CALENDAR` ci sono già): **guardare** un giorno o un
  intervallo ("cosa ho domani?"), **spostare/modificare** cercando l'evento
  per nome e giorno, **eliminare** dicendo prima quale evento ha trovato e
  aspettando il sì (se ce n'è più d'uno, chiede quale). Casi da gestire:
  calendari di sola lettura (festività, condivisi) → dirlo; eventi
  ricorrenti → chiedere se solo quello o tutta la serie; gli eventi di
  Google si cancellano anche su Google.
- **(Fatto il 13 dicembre)** Il piano che aveva dettato: quando conferma la build
  di questo giro (bolla di vetro, assistente da spenta, riepilogo alla
  riapertura, barra in fondo), si sposta `funzionante` sul commit **da cui è
  stata costruita quella build** e **si pubblica subito la release**:
  *Pubblica una release* con versione **3.5.0** — l'ha chiesta lui ("la
  versione vola a 3.5"), è già in `build.gradle` con `versionCode 9`, e la
  3.3.5 non è mai uscita come release; la prossima vorrà `versionCode 10` —
  lanciato con
  `ref` = `funzionante`, non `main`, così la release contiene esattamente
  la build che ha provato anche se `main` nel frattempo si è mosso. Poi si
  scarica l'APK pubblicato e si controlla che non abbia chiavi e che dica
  3.5.0, come per le release prima.
- **Dopo la #37 (dicembre)**: confermati l'assistente digitale con l'app
  viva (punti 1-5), lo schermo acceso dentro l'app, SMETTI muto, la bolla
  che non ferma la condivisione. La riga del riepilogo ha detto "schermata
  aperta 1 volta" dopo la chiusura dalle recenti: **processo vivo**, quindi
  ora il nativo conta le aperture vere di `MainActivity` e a ogni apertura
  nuova ripartono conversazione e riepilogo (con la guardia: se la
  conversazione è già aperta non la si "riapre", che vorrebbe dire
  chiuderla). L'assistente da spenta **non mostra più l'app**: accende il
  servizio della bolla mentre la sua finestra trasparente è davanti, poi
  `MainActivity` nasce e si rimette subito dietro (`moveTaskToBack` in
  `onCreate`). Bolla e linguetta ridisegnate in vetro (anteprima in
  `anteprima-bolla.png`). Il modello inventava una schermata di YouTube
  senza nessuna condivisione accesa: ora il prompt dice che senza immagini
  non vede niente.
- **L'assistente digitale** (chiesto da lui: "come gli altri assistenti,
  tenendo premuto il tasto di accensione", e deve accendersi **la bolla**,
  non l'app). Scritto, non ancora in una build. Un'attività trasparente,
  `AssistenteActivity`, risponde a `ACTION_ASSIST`: basta questo perché
  l'app compaia fra gli "Assistenti digitali" nelle app predefinite, e la
  pressione lunga apre lei. Due strade: **app viva con la bolla** → avvisa
  JavaScript, che apre la conversazione come un tocco sulla bolla e
  risponde entro 1,5 s, e l'app non si vede mai; **app spenta o senza
  bolla** → apre l'app con la richiesta, che accende bolla e conversazione
  (Android concede il microfono solo a un'app davanti) e appena è in
  ascolto si rimette dietro da sola — si vede per un istante. Non è un
  interruttore: apre se è chiusa, non chiude mai. Da spenta salta il
  riepilogo d'apertura. **Da verificare sul suo Xiaomi**: che compaia nella
  lista, e che HyperOS lasci al tasto di accensione un assistente che non è
  quello di Google — su alcune versioni quella scorciatoia è legata a Google.
  Se non compare nella lista, il passo dopo è un `VoiceInteractionService`.
- **Lo schermo sempre acceso mentre la conversazione è in ascolto**, come
  con un video; in pausa riparte il normale spegnimento. Scritto, non ancora
  in una build. Dentro l'app `FLAG_KEEP_SCREEN_ON` sulla finestra
  dell'attività; **fuori, la bolla**: Android tiene acceso lo schermo finché
  una finestra *visibile* lo chiede, e la bolla è una finestra visibile sopra
  le altre app — `keepScreenOn` sulla sua vista, senza wake lock. Si
  riallinea al rientro nell'app, perché se la conversazione si chiude mentre
  si è fuori il flag dell'attività non è raggiungibile. Senza bolla, fuori
  dall'app la conversazione si chiude comunque.
- **Dopo, su `main`, solo JavaScript**: il tondo 📱 accanto al 📷; la vista
  **su richiesta** come predefinita (i fotogrammi si tengono e ne parte uno
  quando lui comincia a parlare — dal livello del microfono, dalla
  trascrizione, o prima di una domanda scritta) e la **vista continua**
  dietro un interruttore, perché consuma molto di più; la nota al modello
  quando smette di vedere; la cattura che si ferma se si chiude la
  conversazione. Poi, insieme all'inglese, la versione è salita a
  **3.3.5 / `versionCode 8`**, chiesta da lui per la build privata: la
  release da pubblicare dopo le sue conferme è la **`v3.3.5`** (la 3.3.0 non
  è mai uscita come release). La prossima vorrà `versionCode 9`.
- **L'inglese**, chiesto da lui: **solo l'interfaccia** — il modello parla
  già le lingue da sé, l'ha provato lui. Impostazioni → LINGUA, prima voce;
  alla prima apertura segue il telefono. Le traduzioni stanno **accanto al
  testo**, `scegli('italiano', 'english')`, non in un elenco di chiavi a
  parte, che è il posto dove restano indietro: **ogni scritta nuova va
  scritta così, nelle due lingue**, e ogni componente che usa `scegli` deve
  chiamare `useLingua()`, se no non si ridisegna al cambio. Le scritte
  native (notifiche, la linguetta della bolla) seguono la scelta dell'app,
  non il telefono: JavaScript la passa al Kotlin (`Lingua.kt`). Con
  l'interfaccia in inglese il prompt aggiunge una riga perché il modello
  **cominci** in inglese — saluto e riepilogo — e segua poi la lingua in
  cui gli si parla. Resta in italiano, di proposito, la sola modalità a
  comandi, che è nascosta e parla con voci italiane.
- **Dicembre: la condivisione dello schermo** (vedi sopra, sotto "Il
  percorso di una richiesta"). Kotlin nuovo e manifest: verificata solo dalla
  build sul pubblico, mai provata sul telefono.
- **Il passo dopo sul tablet**, quando lo chiede: le **due colonne in
  orizzontale** — radar e comandi da una parte, registro e risposta
  dall'altra. Il primo passo è confermato, quindi si può fare; è l'unica
  modifica che sposta nodi della disposizione, quindi va fatta da sola e con
  gli occhi aperti sulla trappola del contenitore.

**Funziona e va lasciato stare:** la conversazione continua, la sua voce, le
azioni concatenate, la ricerca, l'interruzione immediata, la bolla, la **vista**
dalla fotocamera e le **immagini allegate**.

Sulle catene: la prova più dura è **diciassette sveglie a mezz'ora fra le 9 e
le 17 in una richiesta sola**, poi rifatta ogni quarto d'ora e ogni dieci
minuti — su un telefono che non è il suo. Le ha messe tutte, ogni volta.
Quella parte non è più in discussione. Una volta sola, al primo tentativo, ne
aveva fatte alcune doppie e altre slittate di un minuto: **non è mai più
successo in decine di prove, e lui ha detto esplicitamente di non intervenire.**
Sta scritto qui perché non venga "corretto" da solo un giorno.

Sulla vista: il ritmo di un fotogramma al secondo e la misura sopra i 640
pixel erano due numeri scelti a tavolino e sono risultati giusti al primo
collaudo — legge le scritte, capisce il contesto e lo racconta con naturalezza.
Non si toccano senza un motivo.

Sul congedo, la regola che ha smesso di sbagliare è una domanda sola: **sta
salutando te, o sta parlando di sé?** Allargare gli esempi allarga il sospetto
e l'app comincia a chiudersi quando uno dice che è stanco. Nel dubbio non
chiudere: chiudere per sbaglio interrompe tutto, non chiudere costa una frase.

**Confermato sul telefono** (versione 3.0.0): la memoria personale in tutte e
due le metà, il campo di testo dentro la conversazione, la voce spegnibile, il
riconoscimento del creatore, l'icona nuova, la riservatezza delle istruzioni —
che ha retto anche alle richieste di traverso — i tasti e le pastiglie dopo la
correzione del contenitore, i pannelli in vetro, il riepilogo d'apertura detto
dalla conversazione con la sua voce, il congedo sullo scambio di saluti e sui
commiati non espliciti, e **le immagini allegate** in tutte le loro parti:
miniatura, invio con la domanda, domande successive sulla stessa immagine.
Confermato anche il giro successivo: il congedo non si chiude più su "sono
stanco, vado a letto io", il riquadro della risposta scorre e si seleziona, e
il registro non taglia più le risposte.

**Confermato nella 3.2.0**, sui telefoni che non sono il suo: una conversazione
sola anche dopo le catene lunghe, l'audio che si sente al primo tentativo,
l'interruzione parlandogli sopra, lo scorrimento dei riquadri con la pagina
ferma, e la tastiera che lascia vedere il campo di testo. Il numero
*Conversazioni aperte* in Info conta le aperture **dall'avvio dell'app**, non
quelle vive adesso: 4 dopo una serata di prove è normale, quello che
preoccuperebbe è vederlo salire di molti colpi dopo **una** catena.

Confermato anche il resto della 3.2.0: in conversazione parla una voce sola,
e le impostazioni riordinate — prima quello che l'app fa, in fondo le chiavi
sotto *Configurazione* — stanno in piedi.

**Ancora aperto davvero:**

- **"Chiave non valida" con una chiave valida, e risposte lente**, su due
  dispositivi con l'APK pubblico (il suo tablet e il telefono di un amico) e
  mai sul telefono di sviluppo. Non è il processore: sono tutti telefoni e
  tablet di fascia altissima. L'unica differenza certa è che sull'APK pubblico
  la chiave arriva solo da quella scritta a mano. Le cause possibili danno le
  stesse parole — chiave vuota arrivata a Google, chiave appena creata che si
  sta ancora propagando, limite del piano gratuito — e **non si è tentata
  nessuna correzione**: l'app riporta in Info i numeri che le separano (secondi
  di vita, lunghezza e forma della chiave, chiusure non volute, attesa della
  risposta). **Prima si leggono quelli.**

  **Quasi certamente è la rete.** Tutte e due le volte si era sul Wi-Fi di un
  posto di lavoro, condiviso da molti dipendenti; **a casa, sullo stesso
  tablet con la stessa build vecchia, non succede niente**. Il test di
  velocità era buono, ma misura quanto si scarica, non se regge una
  connessione tenuta aperta per minuti — che è esattamente la conversazione
  dal vivo. Una rete aziendale può chiudere le connessioni lunghe, toccarne
  l'indirizzo (e **la chiave viaggia proprio lì**, nell'indirizzo: arrivata
  storta, Google risponde "chiave non valida"), o far sembrare a Google un
  utente solo tutti i dipendenti. Da confermare sentendo l'amico da casa sua.
  **Non si corregge niente nell'app per questo**, a meno che non si riveli
  comune: allora il rimedio è riaprire la conversazione da sola quando cade.

  **E dopo, in quest'ordine, perché l'ha chiesto lui:** se è la rete non c'è
  niente da correggere — si conferma la build nuova, si sposta `funzionante`
  sul commit della build che lui conferma, e si pubblica una **release
  nuova**: versione alzata nei quattro posti, poi *Pubblica una release*. È
  scritto qui perché la conversazione si sta riempiendo e non deve perdersi.
- **Un test di velocità non misura quello che serve a questa app.** Dice
  quanto scarica una pagina, non se una connessione tenuta aperta per minuti
  regge. Su una rete di lavoro o pubblica il primo può essere ottimo e la
  seconda morire: è la prima cosa da chiedere quando un difetto compare solo
  "fuori casa".

- **La voce di Edge non è più un problema aperto, e non va rimessa in lista.**
  Non parla e si sente la riserva, ma la sintesi vocale riguarda solo la
  modalità a comandi, che ora è un ripiego dietro un interruttore: in
  conversazione la voce è il modello stesso. Resta scritto qui perché è già
  stato affrontato, non perché serva ricollaudarlo. Se un giorno la modalità
  a comandi tornasse in primo piano, il piano B è Speechify o Cartesia.
- **`EXPO_PUBLIC_GITHUB_TOKEN_KEY`** non è mai stata configurata: i tre
  comandi GitHub sono fermi lì.
- **`groq/compound-mini` è deprecato** — sta in `jarvisService.jsx` come
  modello della ricerca, che è solo della modalità a comandi. Groq lo ritira,
  quindi va sostituito; non è urgente perché quel pezzo è spento di default,
  ma il giorno che smette di rispondere la ricerca a comandi muore in
  silenzio. Era stato rimandato per non invalidare una build in corso.

Cose decise, da non rimettere in discussione:

- **La voce della conversazione non va cambiata**, nemmeno per proporre di
  meglio. È quella che voleva dall'inizio.
- **La modalità a comandi non si cancella.** Ha detto che si potrebbe
  togliere del tutto, ma la conclusione è stata un'altra: sparisce
  dall'interfaccia, resta nel codice e si riaccende da un interruttore. Il
  motivo è che è l'unica strada che non passa da Gemini: il giorno che il
  modello Live non risponde — è in anteprima — quella è la differenza fra
  un'app più lenta e un'app morta. Lo ha ripetuto anche dopo ("piano piano
  andrà a morire"), come previsione e non come richiesta: la **voce di
  sistema** invece è sparita dall'interfaccia su sua richiesta — la pastiglia
  VOCE è diventata BOLLA — ma resta nel codice come ultima riserva della
  modalità a comandi, che senza non parlerebbe.
- Per lo stesso motivo **Groq e Deepgram restano**. Non servono a niente
  finché tutto funziona: sono lì proprio per quando qualcosa non funzionerà.

## Una cosa imparata a caro prezzo

Quando qualcosa non funziona fuori dall'app, o dentro una sessione che non si
può ispezionare, **la prima mossa non è tentare una correzione: è farsi dire
il motivo.** Tre problemi di questo progetto sono rimasti aperti per giorni e
si sono chiusi in un colpo appena l'app ha cominciato a riportare l'errore
esatto invece di fallire in silenzio — il limite di token di Groq, il campo
deprecato della sessione vocale, il permesso del servizio in primo piano.

Una correzione tentata alla cieca costa una build da venti minuti e una sera.
Una riga di diagnostica costa lo stesso e dice quale correzione fare.
