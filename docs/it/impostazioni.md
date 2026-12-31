# Impostazioni

La pagina **Impostazioni** (`/admin/settings`, dal menu dell'account o dal fondo del menu laterale) è riservata agli amministratori. Le sue sezioni sono ordinate in sei gruppi, e ogni sezione ha un proprio indirizzo, comodo da salvare come segnalibro:

| Gruppo          | Sezioni                                                                                                                                                                                                                                           | Indirizzo                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Servizi**     | [Servizi esterni](#servizi-esterni)                                                                                                                                                                                                               | `/admin/settings/services`                                                                                                         |
| **Utenti**      | [Utenti](#utenti)                                                                                                                                                                                                                                 | `/admin/settings/users`                                                                                                            |
| **Interfaccia** | [Visualizzazione](#visualizzazione), [Lingue](#lingue)                                                                                                                                                                                            | `/admin/settings/interface/display`, `…/interface/languages`                                                                       |
| **Automazione** | [Task](#task-pianificati), [Download bloccati](#download-bloccati), [Avvisi di riproduzione](#avvisi-di-riproduzione), [Pulizia](#pulizia), [File orfani](#file-orfani), [Lingue automatiche](#lingue-automatiche), [Monitoraggio](#monitoraggio) | `/admin/settings/automation/tasks`, `…/stalled`, `…/playback-alerts`, `…/cleanup`, `…/orphans`, `…/plex-languages`, `…/monitoring` |
| **Notifiche**   | [Notifiche](#notifiche)                                                                                                                                                                                                                           | `/admin/settings/notifications`                                                                                                    |
| **Sistema**     | [Backup](#backup), [Registro attività](#registro-attivita), [Log](#log)                                                                                                                                                                           | `/admin/settings/system/backup`, `…/audit`, `…/logs`                                                                               |

Su computer, i sei gruppi sono tab sotto il titolo della pagina, e un gruppo con più sezioni le mostra come chip sotto i tab; `/admin/settings` apre **Servizi esterni**. Il contenuto è largo al massimo 1000 px, le impostazioni appaiono come righe (titolo e aiuto a sinistra, controllo a destra). Su mobile, `/admin/settings` elenca le sezioni in schede raggruppate per famiglia; ognuna si apre come una pagina il cui titolo la nomina e il cui sottotitolo indica il suo gruppo, con un pulsante per tornare all'elenco. I vecchi indirizzi (`/admin/settings#section-users`…) portano ancora alla loro sezione.

**Cerca nelle impostazioni** trova un'impostazione dal suo nome o dal suo testo di aiuto, nella lingua dell'interfaccia, ignorando maiuscole e accenti: il campo si trova a destra del titolo su computer e sopra l'elenco delle sezioni su mobile. I risultati sono raggruppati per sezione, prima le corrispondenze migliori, e includono sezioni e servizi per nome; le impostazioni di un servizio non configurato vengono escluse. Usa i tasti freccia e **Invio**, oppure fai clic su un risultato: la sua sezione si apre, la pagina scorre fino all'impostazione, la evidenzia per un attimo e vi posiziona il cursore. **Esc** chiude l'elenco, poi svuota il campo.

## Servizi esterni

I servizi sono raggruppati per categoria: media (TMDb, Radarr, Sonarr, Lidarr, Chaptarr, Audible, BookOrbit, Audiobookshelf), indexer e richieste (Prowlarr, Seerr), download (qBittorrent, Deluge, Transmission, SABnzbd, NZBGet, Gluetun), monitoraggio (Tautulli, Tracearr, Emby, Jellyfin, Plex, Bazarr) e infrastruttura (TrueNAS, Glances, gpu-dashboard). I servizi collegati vengono per primi, espansi.

La sezione **Servizi esterni** mostra accanto al titolo quanti servizi sono collegati, con un campo di ricerca a destra. I servizi sono raggruppati per famiglia, una scheda per famiglia, ogni servizio una riga che puoi espandere (chevron); ognuno mostra il suo stato con un pallino (**Online**, **Irraggiungibile**, **Non configurato**…). Per Radarr e Sonarr, ogni istanza è una riga: il suo colore distintivo, il nome e il badge **Predefinita**, l'URL, lo stato (o il risultato dell'ultima prova), **Nel menu**, l'interruttore di attivazione, **Prova**, **Modifica** e un menu (imposta come predefinita, elimina); su mobile, **Nel menu** è un interruttore accanto a **Modifica**, e l'attivazione dell'istanza passa nel suo menu. **+ Aggiungi un'istanza Radarr** si trova sotto.

Per ogni servizio:

- **URL** e **credenziali** (chiave API, oppure nome utente e password). Una chiave o una password salvata non viene mai più mostrata: lascia il campo vuoto per mantenerla, digita un nuovo valore per sostituirla.
- **Prova** verifica la connessione con i valori che hai digitato, anche prima di salvare. In caso di errore ti dice il motivo: servizio irraggiungibile, credenziali rifiutate, accesso negato (403), URL errato (404), errore del servizio oppure host rifiutato da SABnzbd (`host_whitelist`).
- **Cancella** (nome utente e password di qBittorrent, Deluge, Transmission, NZBGet) svuota esplicitamente la credenziale, utile quando un proxy si autentica al posto del servizio.
- **Attivato** spegne un servizio senza perderne la configurazione: Hubarr smette di interrogarlo e lo tratta come non configurato.
- **Menu** lo mostra o lo nasconde nel menu laterale (per Radarr e Sonarr si imposta per istanza: vedi sotto).
- **Rimuovi** cancella tutta la sua configurazione, segreti compresi.

Gli URL `file://`, `gopher://`… e gli indirizzi link-local (`169.254.x.x`, metadati cloud) vengono rifiutati. Gli indirizzi della tua rete locale (`192.168.x.x`, `10.x.x.x`) sono accettati.

### Amministrazione dei servizi

Le schede di Prowlarr e Seerr hanno un pulsante **Impostazioni** accanto a **Salva**; per Radarr e Sonarr è l'icona a forma di ingranaggio accanto al pulsante di prova di ogni istanza attivata. Apre una pagina dedicata alle impostazioni del servizio in Hubarr, con due file di tab: i **gruppi** (configurazione, sistema…), poi le **pagine** del gruppo (profili, indexer, client, notifiche, generali, stato, task, log, backup, aggiornamenti…). Ogni pagina mantiene il proprio indirizzo e offre un pulsante **Torna alle impostazioni**. Su mobile, i gruppi sono i tab sotto il titolo (un tocco su un gruppo ne elenca le pagine) e il titolo nomina il servizio e la pagina ("Sonarr · Task").

### Più istanze di Radarr o Sonarr

Radarr e Sonarr accettano più istanze (per esempio "Radarr" e "Radarr 4K"):

- la prima istanza diventa l'**istanza predefinita**; puoi sceglierne un'altra;
- l'**identificativo URL** (slug), derivato dal nome, compare negli indirizzi (`/medias/radarr-4k/films`): cambiarlo rompe i segnalibri;
- un'istanza **disattivata** esce dal menu; disattivare o eliminare l'ultima istanza attivata nasconde il servizio;
- **Nel menu** mostra o nasconde una singola istanza nel menu laterale (sostituisce l'interruttore **Menu** dell'intero servizio); il servizio esce dal menu quando nessuna delle sue istanze vi compare;
- ogni riga mostra lo stato dell'istanza con il suo tempo di risposta (**Online · 38 ms**), come gli altri servizi;
- il **profilo qualità predefinito** è preselezionato per le aggiunte rapide.
- il **colore distintivo** si sceglie da una tavolozza di dieci tonalità leggibili in entrambi i temi (oppure **Predefinito**: il colore del servizio per la prima istanza, poi una tonalità a rotazione); contrassegna l'istanza nel menu laterale, nei selettori di istanza, nel calendario e nei pulsanti di aggiunta, ed è conservato nei backup.

## Stato dei servizi

Per gli amministratori, la voce **Servizi** del menu laterale (la pagina **Altro** su mobile) conta i servizi configurati che rispondono e apre la pagina [**Monitoraggio**](./monitoraggio.md). Un servizio o un'istanza irraggiungibile riceve anche un pallino rosso nel menu laterale. Lo stato viene verificato ogni minuto; un servizio trovato irraggiungibile non viene più interrogato per 10 secondi. I dettagli delle chiamate non riuscite (stato, codice di errore di rete, durata) sono nella pagina [**Log**](./risoluzione-dei-problemi.md#logs-page).

Quando un servizio non risponde, la sua pagina mostra un banner con il motivo; **Riprova** verifica di nuovo subito. La pagina di un servizio non configurato porta a queste impostazioni, quella di un servizio disattivato alla pagina iniziale.

## Utenti

Gli account che possono accedere a Hubarr, il loro ruolo e il loro accesso a ogni servizio: vedi [Utenti e accessi](./utenti.md).

## Visualizzazione

Su computer, le preferenze sono raggruppate in schede (**Generale**, **Data e ora**, **Dati in tempo reale**), con le scelte brevi come controlli segmentati, gli elenchi lunghi come menu a tendina e le impostazioni on/off come interruttori; i formati di data e ora mostrano un'anteprima (**Anteprima: 21/04/2026**). Su mobile, sono campi in una scheda **Preferenze**. Ogni modifica in questa pagina viene salvata e applicata subito, senza pulsante di salvataggio (**Salvato** compare accanto al titolo); se il salvataggio non riesce, torna il valore precedente.

- **Tema**: **Chiaro**, **Scuro** o **Automatico**, specifico di questo browser. **Automatico** segue l'impostazione chiara o scura del tuo sistema, e cambia quando questa cambia. Il pulsante chiaro/scuro del menu laterale forza il contrario del tema mostrato.
- **Pagina iniziale**: dashboard, ricerca (TMDb), film, serie, qBittorrent o ultima pagina visitata. Se la pagina scelta non è disponibile, Hubarr apre il primo servizio configurato.
- **Toast**: se disattivati, solo gli errori mostrano ancora un toast; le conferme delle tue azioni finiscono allora nel [centro notifiche](./dashboard.md#centro-notifiche).
- **Fuso orario**, **formati di data e ora**; per impostazione predefinita, il fuso orario del sistema (`TZ`).
- **Frequenza di aggiornamento** di qBittorrent, Transmission e Deluge (mostrata solo per i client configurati), **fonte dell'attività in tempo reale** ed **elementi per pagina**.
- **Badge dei sottotitoli nelle librerie**: il badge di Bazarr ("Mancanti n", "Sottotitoli") sulle locandine di Radarr e Sonarr; le pagine di dettaglio mostrano sempre le lingue ([Bazarr](./bazarr.md#sottotitoli-nelle-pagine-di-dettaglio)).
- **Barra laterale**: su computer, un chip spuntato per ogni servizio e per il calendario, raggruppati per famiglia, con il numero di voci visibili, **Nascondi tutto** e **Mostra tutto**, e un'**Anteprima del menu** che barra le voci che togli; su mobile, una riga per servizio con il nome della sua voce di menu (**Film** · Radarr), un servizio non attivato in grigio; Scopri (con Esplora e Watchlist) e il calendario sono tab della **Home**, nascosti insieme alla loro voce. Sotto, **Nel dock** imposta le voci del tuo dock mobile (una preferenza del tuo account, presente anche nel tuo profilo: vedi [Primo avvio](./primo-avvio.md#su-mobile)).
- **Layout predefinito della home**: ordine (trascina una sezione dalla sua maniglia, oppure usa i pulsanti Sposta su/Sposta giù) e sezioni visibili, per gli account che non hanno organizzato la propria home ([layout](./dashboard.md#layout-widget)).

::: tip Frequenza di aggiornamento e tempo reale
La frequenza di aggiornamento di un client torrent guida la sorveglianza globale sulle pagine dei media: numero di download attivi nel menu laterale e una notifica nel [centro notifiche](./dashboard.md#centro-notifiche) quando un download termina (o fallisce), una sola volta per tutte le schede. `0` la disattiva. Le schermate si aggiornano tramite un flusso in tempo reale: Hubarr interroga ogni servizio una volta per intervallo, indipendentemente da quante schede sono aperte, e ripiega da solo su un'interrogazione periodica quando il flusso si interrompe (proxy, rete).
:::

**Reimposta** riporta ogni preferenza e il layout della dashboard ai valori predefiniti.

## Lingue

La lingua dell'interfaccia di Hubarr e la lingua dei metadati TMDb, poi la lingua dell'interfaccia di ogni servizio collegato: Radarr (interfaccia e informazioni sui film, per istanza), Sonarr (interfaccia, per istanza), Prowlarr e Seerr. Le lingue di Hubarr sono elencate con il loro nome nativo; le lingue dei servizi sono nominate nella lingua dell'interfaccia, qualunque sia il servizio. Un servizio irraggiungibile viene segnalato; gli altri vengono salvati comunque.

## Task pianificati

Task che Hubarr esegue da solo sul server, anche quando nessuno ha l'app aperta. Sono **disattivati per impostazione predefinita**. Per ogni task, un amministratore lo attiva o disattiva e ne sceglie la **pianificazione**: **A intervalli regolari** (ogni 15 o 30 minuti, ogni ora, oppure ogni 2, 3, 6, 12 o 24 ore), **Ogni giorno a un orario fisso** (ora e minuti) oppure **Ogni settimana** (giorno della settimana, ora e minuti); le modifiche vengono salvate subito. La scheda mostra l'ultima esecuzione e il suo esito (con eventuali istanze irraggiungibili) e la prossima esecuzione prevista. **Esegui ora** avvia subito un'esecuzione, anche mentre il task è disattivato.

Un task a intervalli regolari viene rieseguito un intervallo dopo l'esecuzione precedente, o dopo il salvataggio delle sue impostazioni; quando Hubarr si riavvia, la sua prima esecuzione avviene un intervallo intero dopo l'avvio. Un task giornaliero viene eseguito ogni giorno all'orario scelto, nell'ora locale del server (il `TZ` del container), cambi dell'ora legale compresi (un orario saltato quando gli orologi vanno avanti viene eseguito un'ora dopo); quando Hubarr si riavvia, attende la prossima occorrenza di quell'orario, senza recuperare un'esecuzione mancata. Un task settimanale segue le stesse regole, una volta alla settimana nel giorno scelto. Ogni task viene eseguito a intervalli regolari per impostazione predefinita, tranne **Metadati delle aggiunte recenti a Plex**, ogni giorno a mezzanotte, ed **Episodi Plex ancora TBA**, ogni lunedì alle 03:00.

| Task                                             | Cosa fa                                                                                                                                                                                                                         |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Importazioni di Sonarr bloccate da un titolo TBA | Avvia **Refresh & Scan** sulla serie di ogni download che Sonarr rifiuta di importare perché il titolo dell'episodio è ancora "TBA" (vedi [Sonarr](./sonarr.md#importazioni-bloccate-da-un-titolo-tba))                         |
| Importazione automatica di Radarr e Sonarr       | Importa i download completati che Radarr o Sonarr non sono riusciti a importare, quando la corrispondenza è certa, sulle istanze spuntate nel task (vedi [Importazione automatica](./importazione-automatica.md))               |
| Suggerimenti di pulizia                          | Elenca i titoli non visti da molto tempo, o visti da tutti gli account scelti, nella pagina Pulizia; non elimina nulla (vedi [Suggerimenti di pulizia](./pulizia.md))                                                           |
| File orfani                                      | Elenca i file delle cartelle radice di Radarr e Sonarr che nessuna applicazione usa, nella pagina File orfani; non elimina nulla (vedi [File orfani](./file-orfani.md))                                                         |
| Metadati delle aggiunte recenti a Plex           | Aggiorna i metadati di ogni film ed episodio aggiunto a Plex dall'ultima esecuzione riuscita, per correggere gli elementi aggiunti con un titolo "TBA" o senza sinossi (vedi [Plex](./plex.md#metadati-delle-aggiunte-recenti)) |
| Episodi Plex ancora TBA                          | Aggiorna i metadati di ogni episodio delle librerie TV di Plex il cui titolo è ancora "TBA" o "TBD", qualunque sia la sua data di messa in onda (vedi [Plex](./plex.md#episodi-ancora-tba))                                     |

## Notifiche

Invio degli eventi di Hubarr a dei canali (ntfy, Discord, Pushover, webhook firmato): ogni canale con le sue impostazioni, gli eventi e la loro priorità, un messaggio di prova per canale, l'indirizzo pubblico usato per i link e la cronologia. Vedi [Notifiche](./notifiche.md).

## Download bloccati

Il tempo dopo il quale un download che non avanza più viene segnalato in **Da fare**, e la sostituzione automatica facoltativa (rimozione, blocklist e nuova ricerca). Vedi [Download bloccati](./download-bloccati.md).

## Avvisi di riproduzione

Regole sugli stream in corso (troppe transcodifiche simultanee, banda totale superata, file 4K transcodificato), i loro limiti e l'ultima rilevazione, con **Verifica ora**. Vedi [Avvisi di riproduzione](./avvisi-di-riproduzione.md).

## Pulizia

Regole dei suggerimenti di pulizia (non visto da N mesi, visto da tutti gli account scelti), tag protetti, richieste Seerr risparmiate e titoli esclusi, usati dalla pagina Pulizia. Vedi [Suggerimenti di pulizia](./pulizia.md).

## File orfani

Mappature dei percorsi tra i media server (Plex, Emby, Jellyfin) e Radarr/Sonarr, rilevate quando non ne è impostata nessuna, e percorsi ignorati, usati dalla pagina File orfani. Vedi [File orfani](./file-orfani.md).

## Lingue automatiche

Riporta la traccia audio e i sottotitoli che un utente Plex sceglie su un episodio sugli altri episodi della serie: portata, sottotitoli, nuovi episodi, notifica, utenti inclusi e ultime modifiche. Vedi [Lingue automatiche](./lingue-automatiche.md).

## Monitoraggio

Intervallo di verifica, tempo prima della notifica **Servizio irraggiungibile** e controllo degli aggiornamenti su GitHub, usati dalla pagina [Monitoraggio](./monitoraggio.md); il suo pulsante di regolazione porta qui. Vedi [Impostazioni del monitoraggio](./monitoraggio.md#impostazioni).

## Backup

- **Esporta** scarica un file JSON con le preferenze, il layout, la visibilità nel menu laterale, gli URL e i nomi utente dei servizi e le istanze di Radarr/Sonarr. **Nessuna chiave API e nessuna password** vi è inclusa.
- **Importa** rilegge un file di questo tipo (al massimo 64 KB). L'importazione aggiunge o aggiorna, non elimina mai; un'istanza o un servizio esistente mantiene i propri segreti, a meno che il file non ne cambi lo schema, l'host o la porta: la sua chiave API e la sua password vengono allora cancellate, così che un file manomesso non possa inviarle a un altro server. Dopo, digita di nuovo chiavi e password.

## Registro attività

Chi ha fatto cosa in Hubarr, per gli amministratori. Ogni modifica fatta tramite Hubarr viene registrata una volta eseguita o rifiutata: accessi (compresi i tentativi falliti, con l'indirizzo e-mail digitato), uscite, film e serie aggiunti, modificati o eliminati, file eliminati, ricerche manuali, release prese, importazioni manuali, rimozioni dalla coda, azioni su torrent e download Usenet, richieste Seerr, approvazioni e rifiuti, azioni sui download bloccati, e modifiche a impostazioni, istanze e account. Le azioni automatiche di Hubarr stesso (un download bloccato sostituito automaticamente) compaiono sotto **Hubarr (automatico)**. Qualsiasi altra modifica appare come **Altra azione**, con la richiesta da cui proviene. La consultazione delle pagine, la prova di una connessione e l'organizzazione della home non vengono registrate.

Ogni voce mostra la data, l'account e il suo ruolo, l'azione, il suo obiettivo (titolo del film o della serie, account, istanza), il servizio e l'istanza, il risultato (**Riuscita** o **Non riuscita**, con il codice di errore), l'indirizzo IP e qualche dettaglio. Vengono conservati solo i campi noti per essere innocui (per esempio, quali campi di un account sono stati modificati, mai i loro valori): password, chiavi API e corpi delle richieste non vengono mai registrati.

- **Filtri**: account (oppure Hubarr, o i tentativi anonimi), azione, servizio, risultato, periodo (24 ore, 7 o 30 giorni) e una ricerca nell'obiettivo, nell'account, nell'istanza e nell'indirizzo IP. **Scarica (.csv)** esporta le voci filtrate (fino a 50.000).
- **Conserva per**: 7, 30, 90 (predefinito), 180 o 365 giorni. Le voci più vecchie vengono eliminate ogni giorno, e subito quando la durata viene ridotta.

Ogni account vede le proprie azioni recenti nel suo **profilo** (**Le mie azioni recenti**).

## Log

Le ultime voci di log conservate da Hubarr, per diagnosticare un servizio che non risponde: vedi [Pagina Log](./risoluzione-dei-problemi.md#logs-page). Il vecchio indirizzo `/admin/logs` porta a questa sezione.
