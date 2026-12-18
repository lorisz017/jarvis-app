// Definizione degli strumenti che J.A.R.V.I.S. può usare, nel formato di
// tool calling supportato da Groq.
//
// Rispetto al vecchio meccanismo — il modello scriveva "set_alarm 07:30
// palestra" e noi lo riconoscevamo confrontando testo — qui il modello
// dichiara in modo strutturato quale azione vuole e con quali valori. Due
// vantaggi concreti: spariscono gli errori di riconoscimento (un comando
// nominato per sbaglio dentro una frase non viene più eseguito), e il
// modello può chiedere più azioni in una volta sola, che è ciò che rende
// possibili le richieste concatenate.

export const TOOLS = [
    {
        type: 'function',
        function: {
            name: 'remember',
            description:
                'Annota un fatto duraturo sull\'utente, perché resti disponibile nelle ' +
                'conversazioni future: il suo nome, cosa fa, che dispositivi possiede, ' +
                'come preferisce essere trattato. Da usare con parsimonia e solo per ' +
                'cose che saranno ancora vere fra un mese, mai per richieste appena ' +
                'fatte o informazioni che scadono.',
            parameters: {
                type: 'object',
                properties: {
                    fact: {
                        type: 'string',
                        description: 'Il fatto da ricordare, in una frase breve e in terza persona',
                    },
                },
                required: ['fact'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'search_web',
            description:
                'Cerca sul web e restituisce quello che si trova. Da usare per ' +
                'qualsiasi domanda su fatti recenti, notizie, risultati, prezzi o ' +
                'cose che non si sanno con certezza. Non apre nessuna applicazione: ' +
                'restituisce testo da leggere e riassumere.',
            parameters: {
                type: 'object',
                properties: {
                    query: {type: 'string', description: 'Cosa cercare'},
                },
                required: ['query'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'set_alarm',
            description:
                'Imposta una sveglia vera nell\'app Orologio del telefono, a un orario preciso. ' +
                'Una richiesta contiene una sola sveglia a meno che l\'utente non ne chieda ' +
                'esplicitamente due: "alle 10 e 17" è un unico orario, le 10:17, non le 10:00 e le 17:00.',
            parameters: {
                type: 'object',
                properties: {
                    hour: {type: 'integer', description: 'Ora, da 0 a 23'},
                    minute: {
                        type: 'integer',
                        description:
                            'Minuti, da 0 a 59. In "alle 10 e 17" i minuti sono 17; in ' +
                            '"alle 10 e un quarto" sono 15, "e mezza" 30, "meno un quarto" 45 ' +
                            'dell\'ora precedente.',
                    },
                    label: {type: 'string', description: 'Etichetta della sveglia, ad esempio "palestra"'},
                },
                required: ['hour', 'minute'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'set_timer',
            description: 'Avvia un timer, cioè un conto alla rovescia, nell\'app Orologio del telefono.',
            parameters: {
                type: 'object',
                properties: {
                    seconds: {type: 'integer', description: 'Durata totale in secondi'},
                    label: {type: 'string', description: 'Etichetta del timer, ad esempio "pasta"'},
                },
                required: ['seconds'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'set_reminder',
            description:
                'Manda una notifica sul telefono: adesso, fra un po\', a un giorno e un\'ora, ' +
                'oppure ripetuta (ogni giorno, ogni settimana, dal lunedì al venerdì). Per ' +
                '"mandami una notifica…", "ricordami…", "avvisami alle…", "ogni mattina alle 8…". ' +
                'Diversa dalla sveglia, che suona. Il testo lo scrivi tu, **nel tuo stile ' +
                'formale di sempre**, rivolto a lui come "Signore" e completo di quello che deve ' +
                'ricordare: "Signore, alle 17 ha la riunione con il commercialista." Per un orario ' +
                'preciso usa day, hour e minute; per "fra N minuti" usa seconds; per "adesso" ' +
                'seconds 0.',
            parameters: {
                type: 'object',
                properties: {
                    text: {type: 'string', description: 'Il testo della notifica, scritto da te in modo formale'},
                    title: {type: 'string', description: 'Un titolo breve, facoltativo'},
                    seconds: {type: 'integer', description: 'Fra quanti secondi mandarla (0 = adesso). Solo se non si usano day e hour'},
                    day: {type: 'string', description: 'Giorno: "oggi", "domani", "dopodomani", un giorno della settimana come "lunedì", oppure una data "AAAA-MM-GG"'},
                    hour: {type: 'integer', description: 'Ora, da 0 a 23'},
                    minute: {type: 'integer', description: 'Minuti, da 0 a 59'},
                    repeat: {
                        type: 'string',
                        enum: ['none', 'daily', 'weekly', 'weekdays'],
                        description: 'none (una volta), daily (ogni giorno), weekly (ogni settimana nel giorno indicato), weekdays (dal lunedì al venerdì)',
                    },
                },
                required: ['text'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'list_reminders',
            description: 'Elenca le notifiche e i promemoria ancora in attesa, con quando arriveranno e se si ripetono.',
            parameters: {type: 'object', properties: {}},
        },
    },
    {
        type: 'function',
        function: {
            name: 'cancel_reminders',
            description:
                'Annulla le notifiche e i promemoria in attesa: quelli che contengono una parola ' +
                '("annulla la notifica della palestra" → which: "palestra"), oppure tutti se which manca.',
            parameters: {
                type: 'object',
                properties: {which: {type: 'string', description: 'Una parola del testo da annullare; vuoto per annullarle tutte'}},
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'get_weather',
            description: 'Dice il meteo attuale di una città.',
            parameters: {
                type: 'object',
                properties: {city: {type: 'string', description: 'Nome della città'}},
                required: ['city'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'create_calendar_event',
            description: 'Aggiunge un evento al calendario del telefono.',
            parameters: {
                type: 'object',
                properties: {
                    day: {
                        type: 'string',
                        description: 'Giorno: "oggi", "domani", "dopodomani", un giorno della settimana come "lunedì", oppure una data "AAAA-MM-GG"',
                    },
                    hour: {type: 'integer', description: 'Ora di inizio, da 0 a 23'},
                    minute: {type: 'integer', description: 'Minuti di inizio, da 0 a 59'},
                    title: {type: 'string', description: 'Titolo dell\'evento'},
                },
                required: ['day', 'hour', 'minute', 'title'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'list_calendar_events',
            description:
                'Guarda il calendario del telefono: gli impegni di un giorno, o di più giorni da ' +
                'quello in poi ("cosa ho domani?", "ho impegni questa settimana?"). Usalo sempre ' +
                'invece di indovinare: senza, non sai cosa c\'è in calendario.',
            parameters: {
                type: 'object',
                properties: {
                    day: {type: 'string', description: 'Giorno: "oggi", "domani", "dopodomani", un giorno della settimana come "lunedì", oppure una data "AAAA-MM-GG"'},
                    days: {type: 'integer', description: 'Quanti giorni guardare da quello in poi, predefinito 1, massimo 31'},
                },
                required: ['day'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'update_calendar_event',
            description:
                'Sposta o rinomina un evento del calendario, cercandolo per titolo e giorno. ' +
                'La prima volta chiamalo senza confirmed: ti dice cosa ha trovato e cosa ' +
                'cambierebbe. Chiedi conferma all\'utente e richiama con confirmed: true solo ' +
                'se dice sì. Se trova più eventi, chiedi quale.',
            parameters: {
                type: 'object',
                properties: {
                    title: {type: 'string', description: 'Il titolo dell\'evento da cercare, anche solo una parola'},
                    day: {type: 'string', description: 'Il giorno in cui sta adesso: ' + 'Giorno: "oggi", "domani", "dopodomani", un giorno della settimana come "lunedì", oppure una data "AAAA-MM-GG"'},
                    new_title: {type: 'string', description: 'Il nuovo titolo, se va cambiato'},
                    new_day: {type: 'string', description: 'Il nuovo giorno, se va spostato'},
                    new_hour: {type: 'integer', description: 'La nuova ora, da 0 a 23'},
                    new_minute: {type: 'integer', description: 'I nuovi minuti, da 0 a 59'},
                    confirmed: {type: 'boolean', description: 'true solo dopo il sì dell\'utente'},
                },
                required: ['title', 'day'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'delete_calendar_event',
            description:
                'Cancella un evento del calendario, cercandolo per titolo e giorno. La prima ' +
                'volta chiamalo senza confirmed: ti dice cosa ha trovato. Chiedi conferma ' +
                'all\'utente e richiama con confirmed: true solo se dice sì. Se l\'evento si ' +
                'ripete, chiedi se solo questa volta o tutta la serie (all_series). Se trova più ' +
                'eventi, chiedi quale.',
            parameters: {
                type: 'object',
                properties: {
                    title: {type: 'string', description: 'Il titolo dell\'evento, anche solo una parola'},
                    day: {type: 'string', description: 'Giorno: "oggi", "domani", "dopodomani", un giorno della settimana come "lunedì", oppure una data "AAAA-MM-GG"'},
                    all_series: {type: 'boolean', description: 'Per un evento che si ripete: true tutta la serie, false solo questa volta'},
                    confirmed: {type: 'boolean', description: 'true solo dopo il sì dell\'utente'},
                },
                required: ['title', 'day'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'open_app',
            description: 'Apre un\'applicazione installata sul telefono, indicandone il nome comune (WhatsApp, Spotify, Instagram, impostazioni...).',
            parameters: {
                type: 'object',
                properties: {name: {type: 'string', description: 'Nome dell\'app'}},
                required: ['name'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'go_to_sleep',
            description:
                'Chiude l\'applicazione e torna alla schermata iniziale del telefono. ' +
                'Da usare ogni volta che l\'utente ti congeda o chiude la conversazione, ' +
                'in qualunque modo lo dica: "vai a dormire", "chiudi l\'app", "ci sentiamo ' +
                'dopo", "a domani", "a più tardi", "buonanotte", "ciao", "arrivederci", ' +
                '"puoi andare", "spegniti", "basta così", "ho finito", "ci vediamo". ' +
                'Non serve che la frase sia esplicita: se sta salutando te, sta ' +
                'chiudendo. Saluta con una frase breve e chiama questo strumento: il ' +
                'saluto viene pronunciato per intero, e solo dopo l\'app si chiude. ' +
                'La prova è una sola: sta salutando **te** o sta parlando di sé? ' +
                '"Sono stanco", "vado a letto io", "che sonno", "domani mi alzo ' +
                'presto" parlano di lui e non chiudono niente. Serve che si rivolga ' +
                'a te — "puoi andare anche tu", "vai pure", "buonanotte Jarvis". ' +
                'Nel dubbio non chiudere: chiudere per sbaglio interrompe tutto, non ' +
                'chiudere costa una frase. Il saluto si dice **una volta sola**: ' +
                'o prima di chiamare lo strumento o dopo, mai tutte e due. Non dire e ' +
                'non scrivere mai il nome di questo strumento: si usa, non si annuncia.',
            parameters: {type: 'object', properties: {}},
        },
    },
    {
        type: 'function',
        function: {
            name: 'open_camera',
            description: 'Apre la fotocamera per scattare una foto.',
            parameters: {type: 'object', properties: {}},
        },
    },
    {
        type: 'function',
        function: {
            name: 'open_telegram',
            description: 'Apre Telegram.',
            parameters: {type: 'object', properties: {}},
        },
    },
    {
        type: 'function',
        function: {
            name: 'phone_control',
            description:
                'Comandi del telefono: torcia ("accendi la torcia"), volume ("alza il volume", ' +
                '"volume della suoneria al 30%", "silenzia la musica"), non disturbare ("attiva ' +
                'non disturbare", "toglilo"), luminosità ("luminosità al massimo", "automatica").',
            parameters: {
                type: 'object',
                properties: {
                    control: {type: 'string', enum: ['torch', 'volume', 'do_not_disturb', 'brightness']},
                    on: {type: 'boolean', description: 'Torcia e non disturbare: true accende, false spegne'},
                    stream: {
                        type: 'string',
                        enum: ['media', 'ring', 'alarm', 'call'],
                        description: 'Quale volume: media (musica e video, predefinito), ring (suoneria), alarm (sveglia), call (chiamata)',
                    },
                    change: {
                        type: 'string',
                        enum: ['up', 'down', 'mute', 'set'],
                        description: 'Volume: up, down, mute, oppure set con level',
                    },
                    level: {type: 'integer', description: 'Livello in percentuale, da 0 a 100 (volume o luminosità)'},
                    total_silence: {type: 'boolean', description: 'Non disturbare: true blocca proprio tutto, anche sveglie e chiamate importanti'},
                    auto: {type: 'boolean', description: 'Luminosità: true per quella automatica'},
                },
                required: ['control'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'manage_list',
            description:
                'Le liste salvate sul telefono: la spesa, le cose da fare, i regali… ' +
                '"Aggiungi il latte alla lista della spesa", "cosa c\'è nella lista?", ' +
                '"togli il pane", "svuota la lista della spesa", "che liste ho?". Se non dice ' +
                'quale lista, è quella della spesa.',
            parameters: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['add', 'show', 'remove', 'clear'],
                        description: 'add (aggiungi), show (leggi; senza nome elenca le liste), remove (togli delle voci), clear (svuota tutta la lista)',
                    },
                    list: {type: 'string', description: 'Il nome della lista, es. "spesa", "cose da fare"'},
                    items: {type: 'string', description: 'Le voci, separate da virgole'},
                },
                required: ['action'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'close_bubble',
            description:
                'Toglie la bolla flottante: "chiudi la bolla", "togli la bolla", "spegni la ' +
                'bolla". Dentro l\'app spegne solo la bolla: conversazione e schermo condiviso ' +
                'restano. Da fuori è come il congedo: smetti di ascoltare e di guardare lo ' +
                'schermo, e la bolla se ne va.',
            parameters: {type: 'object', properties: {}},
        },
    },
    {
        type: 'function',
        function: {
            name: 'play_music',
            description:
                'Mette musica su Spotify: una canzone, un artista, un album o una playlist. ' +
                'Da usare per "metti…", "fammi sentire…", "voglio ascoltare…", "suona…", ' +
                '"metti qualcosa di…". Se l\'utente chiede solo di **cercare** senza ' +
                'ascoltare ("cercami su Spotify…"), search_only vale true e Spotify si apre ' +
                'sui risultati. Quando la musica parte, conferma con poche parole e non ' +
                'aggiungere altro: sopra la musica non si chiacchiera.',
            parameters: {
                type: 'object',
                properties: {
                    query: {
                        type: 'string',
                        description: 'Cosa cercare: il titolo, il nome dell\'artista, dell\'album o della playlist, o un genere',
                    },
                    kind: {
                        type: 'string',
                        enum: ['song', 'artist', 'album', 'playlist', 'any'],
                        description: 'Che cos\'è: una canzone, un artista, un album, una playlist; "any" se non è chiaro o è un genere',
                    },
                    artist: {
                        type: 'string',
                        description: 'L\'artista della canzone o dell\'album, se detto',
                    },
                    search_only: {
                        type: 'boolean',
                        description: 'true se vuole solo vedere i risultati, senza far partire niente',
                    },
                },
                required: ['query'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'control_music',
            description:
                'Comanda la musica che sta suonando, su Spotify o qualunque altra app: ' +
                'pausa ("ferma la musica", "metti in pausa"), riprendi, brano successivo, ' +
                'brano precedente.',
            parameters: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['pause', 'play', 'next', 'previous'],
                        description: 'pause, play (riprendi), next (successivo), previous (precedente)',
                    },
                },
                required: ['action'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'open_youtube',
            description: 'Apre YouTube, eventualmente su una ricerca.',
            parameters: {
                type: 'object',
                properties: {query: {type: 'string', description: 'Cosa cercare, se richiesto'}},
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'start_navigation',
            description: 'Avvia la navigazione stradale verso una destinazione.',
            parameters: {
                type: 'object',
                properties: {destination: {type: 'string', description: 'Indirizzo o luogo di destinazione'}},
                required: ['destination'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'call_contact',
            description: 'Chiama una persona presente in rubrica.',
            parameters: {
                type: 'object',
                properties: {name: {type: 'string', description: 'Nome del contatto'}},
                required: ['name'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'send_whatsapp',
            description: 'Prepara un messaggio WhatsApp per una persona in rubrica.',
            parameters: {
                type: 'object',
                properties: {
                    name: {type: 'string', description: 'Nome del contatto'},
                    message: {type: 'string', description: 'Testo del messaggio'},
                },
                required: ['name', 'message'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'set_home_city',
            description: 'Imposta la città usata per il meteo del riepilogo di apertura.',
            parameters: {
                type: 'object',
                properties: {city: {type: 'string', description: 'Nome della città'}},
                required: ['city'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'create_github_repo',
            description: 'Crea un repository su GitHub. Il nome va scritto in inglese, minuscolo.',
            parameters: {
                type: 'object',
                properties: {name: {type: 'string', description: 'Nome del repository, minuscolo'}},
                required: ['name'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'delete_github_repo',
            description: 'Elimina un repository da GitHub. All\'utente viene chiesta conferma.',
            parameters: {
                type: 'object',
                properties: {name: {type: 'string', description: 'Nome del repository'}},
                required: ['name'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'get_latest_commits',
            description: 'Mostra gli ultimi commit del repository del progetto.',
            parameters: {
                type: 'object',
                properties: {count: {type: 'integer', description: 'Quanti commit mostrare, predefinito 5'}},
            },
        },
    },
];

const two = (n) => String(n).padStart(2, '0');

const PERMESSO = 'Android chiede un permesso che si dà una volta sola: ho aperto la ' +
    'schermata giusta. Spiega all\'utente di attivare J.A.R.V.I.S. lì, tornare indietro e ' +
    'richiedere: da quel momento funziona sempre.';

async function eseguiComandoTelefono(ctx, args) {
    const c = args.control;
    if (c === 'torch') {
        const r = await ctx.phone('torcia', args.on === false ? 'spenta' : 'accesa');
        if (r === 'ok') return args.on === false ? 'Torcia spenta.' : 'Torcia accesa.';
        if (r === 'senza flash') return 'Questo telefono non ha un flash da usare come torcia.';
        return 'La torcia non si accende mentre la fotocamera è in uso: va chiusa prima la vista.';
    }
    if (c === 'volume') {
        const flusso = {ring: 'suoneria', alarm: 'sveglia', call: 'chiamata'}[args.stream] || 'musica';
        const azione = {up: 'su', down: 'giu', mute: 'muto'}[args.change] || 'imposta';
        const r = await ctx.phone('volume', flusso, azione, args.level ?? 50);
        if (r === 'permesso') return PERMESSO;
        if (String(r).startsWith('ok:')) return `Volume ${flusso === 'musica' ? 'multimediale' : `della ${flusso}`} al ${r.slice(3)}%.`;
        return `Non sono riuscito a cambiare il volume: ${r}.`;
    }
    if (c === 'do_not_disturb') {
        const modo = args.on === false ? 'spento' : args.total_silence ? 'silenzio' : 'acceso';
        const r = await ctx.phone('nondisturbare', modo);
        if (r === 'permesso') return PERMESSO;
        if (r === 'ok') {
            return modo === 'spento' ? 'Non disturbare disattivato.'
                : modo === 'silenzio' ? 'Non disturbare attivo, in silenzio totale.'
                    : 'Non disturbare attivo: passano solo le cose importanti.';
        }
        return `Non sono riuscito a cambiare "non disturbare": ${r}.`;
    }
    if (c === 'brightness') {
        const r = await ctx.phone('luminosita', '', '', args.auto ? -1 : (args.level ?? 50));
        if (r === 'permesso') return PERMESSO;
        if (r === 'ok') return args.auto ? 'Luminosità automatica.' : `Luminosità al ${args.level ?? 50}%.`;
        return `Non sono riuscito a cambiare la luminosità: ${r}.`;
    }
    return 'Comando del telefono sconosciuto.';
}

// Esegue una singola azione richiesta dal modello e restituisce la frase da
// dire all'utente. Gli errori vengono lasciati salire: chi chiama decide come
// raccontarli.
export async function executeTool(name, args, ctx) {
    switch (name) {
        case 'remember': {
            const esito = await ctx.rememberFact(args.fact);
            // L'esito finisce nel registro attività, dove lo legge lui: deve
            // dire **cosa** è stato annotato, non solo che qualcosa è successo.
            // Se il modello non chiama mai questo strumento non compare niente,
            // ed è già un'informazione; se invece la scrittura fallisce si vede
            // il motivo invece di un "me ne ricorderò" che non è vero.
            if (esito?.esito === 'fallito') {
                return `Non sono riuscito ad annotare "${esito.fatto}": ${esito.errore}`;
            }
            if (esito?.esito === 'noto') return `Già annotato: "${esito.fatto}"`;
            return `Annotato in memoria: "${esito?.fatto || args.fact}"`;
        }
        case 'search_web': {
            const trovato = await ctx.searchWeb(args.query);
            if (!trovato) return `Non ho trovato niente su "${args.query}".`;
            // Il testo torna al modello, che lo riassume: qui non si riscrive
            // niente, altrimenti si riassumerebbe due volte.
            return trovato;
        }
        case 'set_alarm': {
            await ctx.setNativeAlarm(args.hour, args.minute ?? 0, (args.label || 'JARVIS').trim());
            return `Sveglia impostata per le ${two(args.hour)}:${two(args.minute ?? 0)}.`;
        }
        case 'set_timer': {
            const secs = args.seconds;
            await ctx.setNativeTimer(secs, (args.label || 'JARVIS').trim());
            const human = secs >= 60 ? `${Math.round(secs / 60)} minuti` : `${secs} secondi`;
            return `Timer impostato per ${human}.`;
        }
        case 'set_reminder': {
            const conOrario = args.day != null || args.hour != null;
            return ctx.scheduleNotification({
                testo: args.text,
                titolo: args.title,
                secondi: args.seconds,
                giornoData: conOrario ? ctx.resolveDay(args.day || 'oggi') : null,
                ora: conOrario ? (args.hour ?? 9) : null,
                minuto: args.minute ?? 0,
                ripeti: args.repeat || 'none',
            });
        }
        case 'list_reminders':
            return ctx.listNotifications();
        case 'cancel_reminders':
            return ctx.cancelNotifications(args.which);
        case 'list_calendar_events':
            return ctx.listCalendarEvents(args.day, args.days ?? 1);
        case 'update_calendar_event':
            return ctx.updateCalendarEvent(args.title, args.day, {
                titolo: args.new_title,
                giorno: args.new_day,
                ora: args.new_hour,
                minuto: args.new_minute,
            }, {confermato: args.confirmed === true});
        case 'delete_calendar_event':
            return ctx.deleteCalendarEvent(args.title, args.day, {
                confermato: args.confirmed === true,
                tuttaLaSerie: typeof args.all_series === 'boolean' ? args.all_series : undefined,
            });
        case 'get_weather': {
            // getWeatherByCity restituisce già una frase rivolta all'utente:
            // qui il "Signore" iniziale è di troppo, viene premesso da chi
            // mette insieme gli esiti delle azioni.
            const meteo = await ctx.getWeatherByCity(args.city);
            return meteo.replace(/^Signore,\s*/i, '').replace(/^./, (c) => c.toUpperCase());
        }
        case 'create_calendar_event': {
            const when = await ctx.createCalendarEvent(args.day, args.hour, args.minute ?? 0, args.title.trim());
            return `Ho aggiunto "${args.title.trim()}" al calendario per ${when}.`;
        }
        case 'open_app':
            await ctx.openApp(args.name);
            return `Apro ${args.name}.`;
        case 'go_to_sleep':
            // L'esito torna al modello, che può ancora dire la sua ultima
            // frase: la chiusura vera arriva dopo, quando ha finito di parlare.
            await ctx.goToSleep();
            // Non è una frase da dire: prima qui c'era un saluto, e il modello,
            // che aveva già salutato, salutava una seconda volta leggendolo.
            return 'Congedo avviato: la conversazione si chiude appena finisci di parlare. ' +
                'Se hai già salutato non dire altro; se non l\'hai ancora fatto, una frase breve.';
        case 'open_camera':
            await ctx.openCamera();
            return 'Apro la fotocamera.';
        case 'open_telegram':
            await ctx.openTelegram();
            return 'Apro Telegram.';
        case 'phone_control':
            return eseguiComandoTelefono(ctx, args);
        case 'manage_list':
            if (args.action === 'add') return ctx.addToList(args.list, args.items);
            if (args.action === 'remove') return ctx.removeFromList(args.list, args.items, false);
            if (args.action === 'clear') return ctx.removeFromList(args.list, '', true);
            return ctx.readList(args.action === 'show' && !args.list ? '' : args.list);
        case 'close_bubble':
            if (!ctx.closeBubble) return 'La bolla si toglie dalla conversazione continua, non da qui.';
            return ctx.closeBubble();
        case 'play_music': {
            const strada = await ctx.playMusic(args.query, args.kind, args.artist, args.search_only);
            if (strada === 'riproduzione') return `Ho chiesto a Spotify di far partire "${args.query}".`;
            if (strada === 'ricerca') return `Ho aperto Spotify sui risultati per "${args.query}".`;
            if (strada === 'web') return `Spotify non è installato: ho aperto la ricerca di "${args.query}" sul web.`;
            return 'Non ho trovato né Spotify né un browser con cui aprirlo.';
        }
        case 'control_music': {
            await ctx.controlMusic(args.action);
            const detto = {pause: 'musica in pausa', play: 'musica ripresa', next: 'brano successivo', previous: 'brano precedente'};
            return `Fatto: ${detto[args.action] || args.action}.`;
        }
        case 'open_youtube':
            await ctx.openYoutube(args.query);
            return args.query ? `Apro YouTube per la ricerca: ${args.query}.` : 'Apro YouTube.';
        case 'start_navigation':
            await ctx.startNavigation(args.destination);
            return `Avvio la navigazione verso ${args.destination}.`;
        case 'call_contact': {
            const contact = await ctx.callContact(args.name);
            return `Chiamo ${contact}.`;
        }
        case 'send_whatsapp': {
            const contact = await ctx.sendWhatsAppToContact(args.name, args.message);
            return `Ho preparato il messaggio per ${contact}.`;
        }
        case 'set_home_city':
            ctx.setHomeCity(args.city);
            return `D'ora in poi userò ${args.city} per il riepilogo di apertura.`;
        case 'create_github_repo': {
            const url = await ctx.createGitHubRepo({name: args.name});
            return `Il repository ${args.name} è stato creato. ${url}`;
        }
        case 'delete_github_repo': {
            const confirmed = await ctx.confirmRepoDeletion(args.name);
            if (!confirmed) return 'Eliminazione annullata.';
            await ctx.deleteGitHubRepo('lorisz017', args.name);
            return `Il repository ${args.name} è stato eliminato.`;
        }
        case 'get_latest_commits': {
            const commits = await ctx.getLatestCommits(args.count || 5);
            if (!commits.length) return 'Non è stato trovato nessun commit.';
            const list = commits.map((c) => `— ${c.author}: ${c.message.split('\n')[0]}`).join('\n');
            return `Ecco gli ultimi commit:\n${list}`;
        }
        default:
            throw new Error(`azione sconosciuta: ${name}`);
    }
}
