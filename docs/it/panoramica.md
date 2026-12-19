# Panoramica funzionale

Questa pagina descrive **cosa fa Hubarr**: a chi si rivolge, i concetti che gestisce, cosa offre ogni modulo e le regole che ne governano l'uso. Per l'installazione, vedi [Installazione](./installazione.md); per il funzionamento interno, vedi [Architettura tecnica](./architettura.md).

## In una frase

Hubarr è un'**applicazione web self-hosted** che riunisce, dietro un'unica interfaccia e un unico accesso, gli strumenti di uno stack multimediale domestico: librerie di film e serie TV, indexer, sottotitoli, client di download, richieste, statistiche di riproduzione e scoperta di nuovi titoli.

## Il problema che risolve

Uno stack multimediale tipico fa girare una dozzina di servizi (Radarr, Sonarr, Prowlarr, Bazarr, qBittorrent, SABnzbd, Seerr, Tautulli…), ciascuno con la propria interfaccia, password, porta e navigazione. Seguire un film "dalla richiesta alla riproduzione" significa saltare dall'uno all'altro, e la maggior parte di queste interfacce è scomoda su smartphone.

Hubarr non sostituisce nessuno di questi servizi: li **pilota** tramite le loro API. Offre:

- **un unico punto di accesso**, una sola sessione, la stessa navigazione ovunque;
- **una vista trasversale ai servizi**: dashboard, calendario, ricerca globale e stato dei servizi aggregano tutte le fonti;
- **un'interfaccia mobile-first**, installabile come app (PWA);
- **un'esposizione più sicura**: il browser parla solo con Hubarr, mai direttamente con i servizi, i cui indirizzi e chiavi restano sul server.

## Funzionalità in breve

<!-- Même liste que la section « Features » de README.md : garder les deux à jour ensemble. -->

- **Librerie**: più istanze di Radarr e Sonarr, griglia, elenco o tabella con filtri e azioni di gruppo, pagine di dettaglio con file, cronologia e ricerca interattiva delle release, aggiunta rapida da qualsiasi schermata; una pagina **Musica** per Lidarr (artisti, album, tracce, release); una pagina **Libri** per Chaptarr (libri e audiolibri, autori, release); amministrazione completa di Radarr, Sonarr e Prowlarr, sottotitoli Bazarr. → [Amministrazione Radarr/Sonarr](./amministrazione-arr.md), [Lidarr](./lidarr.md), [Chaptarr](./chaptarr.md)
- **Scoperta e ricerca**: tendenze TMDB, collezioni e persone con lo stato di ogni titolo nelle tue librerie, watchlist condivisa, calendario di tutte le istanze con un feed iCal, ricerca globale (`Ctrl+K`). → [Scopri](./scopri.md), [Calendario](./calendario.md)
- **Richieste**: approva o rifiuta le richieste di Seerr e gestiscine gli utenti; un livello di accesso **Richiesta** permette a un account di richiedere film e serie da Scopri. → [Seerr](./seerr.md)
- **Download**: un unico elenco per tutti i client torrent e Usenet, schede di dettaglio, azioni di gruppo, limiti di velocità, stato della VPN; rilevamento dei download bloccati, e importazione automatica dei download che Radarr o Sonarr non sono riusciti a importare. → [Download bloccati](./download-bloccati.md), [Importazione automatica](./importazione-automatica.md)
- **Attività e statistiche**: un'unica pagina Attività che unisce stream in diretta e cronologia di Plex, Emby, Jellyfin, Tautulli e Tracearr (una riproduzione vista da più di essi conta una volta), filtro per server, riepiloghi di visione (spettatori, titoli e client principali), continua a guardare e prossimi; le scelte di audio e sottotitoli seguono ogni utente Plex da un episodio all'altro; avvisi quando gli stream transcodificano troppo o usano troppa banda. → [Attività](./attivita.md), [Plex](./plex.md), [Lingue automatiche](./lingue-automatiche.md), [Avvisi di riproduzione](./avvisi-di-riproduzione.md)
- **Manutenzione della libreria**: suggerimenti di pulizia (titoli che nessuno guarda, o che tutti hanno visto, ordinati per lo spazio che libererebbero) e file orfani su disco. → [Pulizia](./pulizia.md), [File orfani](./file-orfani.md)
- **Monitoraggio e notifiche**: stato, latenza e uptime di ogni servizio, widget TrueNAS, avvisi tramite ntfy, Discord, Pushover, un webhook firmato o le notifiche push del browser. → [Monitoraggio](./monitoraggio.md), [Notifiche](./notifiche.md)
- **Home page**: ogni account dispone i propri widget (uscite, code, richieste, attività, throughput, scorciatoie…) su una griglia, sotto un elenco **Da fare** di ciò che richiede attenzione. → [Dashboard](./dashboard.md)
- **Utenti e accessi**: amministratori e utenti, accesso in lettura, richiesta o scrittura per servizio e per istanza, accesso con Plex e importazione degli utenti Plex, registro attività. → [Utenti e accessi](./utenti.md)
- **Mobile e PWA**: interfaccia mobile-first installabile come app, dock flottante, pressione prolungata per selezionare, trascina per aggiornare; temi scuro e chiaro, inglese, francese, spagnolo, tedesco, italiano e portoghese europeo. → [App mobile](./app-mobile.md)

## Utenti e ruoli

| Ruolo              | Chi                            | Cosa può fare                                                                                                                                         |
| ------------------ | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Amministratore** | Creato dalla procedura guidata | Tutto: configurazione dei servizi, impostazioni, amministrazione di Radarr/Sonarr/Prowlarr/Bazarr/Seerr, client di download, aggiunte ed eliminazioni |
| **Utente**         | Creato da un amministratore    | I servizi che l'amministratore gli apre, in sola lettura, richiesta (Seerr) o lettura e scrittura, per servizio e per istanza Radarr/Sonarr           |

Gli account e i loro accessi si gestiscono in **Impostazioni → Utenti** ([Utenti e accessi](./utenti.md)). Ogni account gestisce il proprio **profilo** (nome visualizzato, e-mail, password, avatar) e le proprie **preferenze di visualizzazione**: la vista con cui si aprono le librerie di Radarr e Sonarr e le pagine dei libri (Chaptarr, BookOrbit, Audiobookshelf, Audible), la vista e il filtro dell'elenco dei torrent, l'ordinamento della pagina Download, la **frequenza di aggiornamento** e le voci del **dock** mobile. Queste preferenze seguono l'account su ogni dispositivo.

La **frequenza di aggiornamento** stabilisce ogni quanto vengono riletti i dati in tempo reale di ogni pagina:

| Frequenza   | Velocità e code | Sistema (TrueNAS) | In riproduzione | Monitoraggio e stato |
| ----------- | --------------- | ----------------- | --------------- | -------------------- |
| **Eco**     | ogni 9 s        | ogni 30 s         | ogni 30 s       | ogni 90 s            |
| **Normale** | ogni 3 s        | ogni 10 s         | ogni 10 s       | ogni 30 s            |
| **Veloce**  | ogni secondo    | ogni 2 s          | ogni 5 s        | ogni 15 s            |

Questi sono i valori delle pagine principali (l'elenco dei torrent, la pagina TrueNAS, la pagina Attività, la pagina Monitoraggio): ogni aggiornamento di una famiglia segue la stessa regola (Eco: tre volte meno spesso; Veloce: fino al minimo della famiglia). Più schede o account in **Veloce** non fanno mai chiamare a Hubarr un servizio più di una volta al secondo per gli stessi dati. Una scheda nascosta per più di 15 secondi smette di leggere qualsiasi cosa finché non viene mostrata di nuovo.

## Concetti chiave

| Concetto               | Definizione                                                                                                                                                                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Servizio**           | Un'applicazione di terze parti pilotata da Hubarr (17 in totale, vedi sotto). Un servizio è _configurato_ (URL e credenziali salvati), _attivato_ o meno, e _mostrato nel menu_ o meno.                                                 |
| **Istanza**            | Un'installazione di un servizio. Radarr, Sonarr e Lidarr accettano **più istanze** (per esempio "Movies" e "Movies 4K"); una è l'istanza _predefinita_. Ogni istanza ha uno **slug** usato negli indirizzi (`/medias/movies-4k/films`). |
| **Libreria**           | Tutti i film (Radarr) o le serie (Sonarr) di un'istanza, con il loro stato: monitorato, scaricato, mancante, sotto il cutoff di qualità.                                                                                                |
| **Coda**               | I download in corso visti da Radarr o Sonarr, con i loro problemi (importazione bloccata, errore).                                                                                                                                      |
| **Release**            | Una versione scaricabile di un film o di un episodio, trovata dagli indexer, che può essere acquisita manualmente.                                                                                                                      |
| **Indexer**            | Una fonte di release, gestita da Prowlarr e sincronizzata con Radarr e Sonarr.                                                                                                                                                          |
| **Client di download** | qBittorrent, Transmission, Deluge (torrent) o SABnzbd, NZBGet (Usenet).                                                                                                                                                                 |
| **Richiesta**          | Una richiesta di film o serie fatta in Seerr da un utente del media server, da approvare o rifiutare.                                                                                                                                   |
| **Watchlist**          | Un elenco di titoli TMDB da tenere a mente, condiviso dall'installazione, con note.                                                                                                                                                     |
| **Stato**              | Se ogni servizio e istanza è raggiungibile, verificato di continuo.                                                                                                                                                                     |

## Servizi supportati

| Famiglia         | Servizi                                                              | Ruolo in Hubarr                                                               |
| ---------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Librerie         | **Radarr**, **Sonarr** (multi-istanza)                               | Film e serie: sfoglia, aggiungi, monitora, cerca, gestisci i file, amministra |
| Indexer          | **Prowlarr**                                                         | Indexer, ricerca manuale, applicazioni, sistema                               |
| Sottotitoli      | **Bazarr**                                                           | Sottotitoli mancanti, ricerca manuale e automatica, cronologia                |
| Download torrent | **qBittorrent**, **Transmission**, **Deluge**, più **Gluetun** (VPN) | Elenco, dettagli, azioni di gruppo, aggiunta, limiti, stato della VPN         |
| Download Usenet  | **SABnzbd**, **NZBGet**                                              | Coda, cronologia, pausa e ripresa, limite di velocità, aggiunta di NZB        |
| Richieste        | **Seerr** (Jellyseerr / Overseerr)                                   | Richieste, utenti, impostazioni                                               |
| Attività         | **Tautulli** (Plex), **Tracearr**, **Emby**, **Jellyfin**, **Plex**  | Stream attivi, cronologia, statistiche, grafici                               |
| Metadati         | **TMDB**                                                             | Scoperta, dettagli, tendenze, raccomandazioni, watchlist                      |
| Infrastruttura   | **TrueNAS**                                                          | CPU, memoria, rete e pool ZFS, monitoraggio                                   |

## Moduli

### Dashboard

Home page predefinita. Un banner (saluto, un titolo in evidenza), contatori, poi sezioni indipendenti: uscite dei prossimi 7 giorni, code, richieste in attesa, stato dei servizi, attività di riproduzione, trasferimenti, watchlist, tendenze, aggiunti di recente. Ogni sezione si carica per conto suo: un servizio in errore non impedisce alle altre di comparire. Ogni account dispone la propria home page in widget (posizione, dimensione, visibilità). Dettagli: [Dashboard](./dashboard.md).

### Film e serie

Per ogni istanza di Radarr o Sonarr: libreria filtrabile e ordinabile (griglia, elenco, tabella), pagina dettagliata (file, cronologia, cast, episodi per stagione per le serie), ricerca interattiva delle release, azioni di gruppo (monitoraggio, profilo qualità, tag, eliminazione), pagine aggiuntive (coda, cronologia, mancanti, cutoff non raggiunto, blocklist, collezioni, calendario). Un amministratore può aggiungere un titolo da qualsiasi schermata (aggiunta rapida). L'amministrazione completa di Radarr e Sonarr (profili, formati personalizzati, indexer, client, liste, notifiche, denominazione, task, log, backup…) è integrata: vedi [Amministrazione Radarr/Sonarr](./amministrazione-arr.md). Per gli amministratori, la pagina **Pulizia** suggerisce titoli da rimuovere: non visti da mesi, o visti da tutti gli account scelti, secondo Plex e Tracearr, ordinati per lo spazio che libererebbero (vedi [Suggerimenti di pulizia](./pulizia.md)). La pagina **File orfani** elenca i file delle cartelle radice che nessuna applicazione usa (video non tracciati, video assenti da Plex o Emby, extra sparsi, cartelle vuote), con importazione e aggiornamento del media server (vedi [File orfani](./file-orfani.md)).

### Download

La pagina **Download** (`/telechargements`) raccoglie tutti i client in un unico elenco, organizzato come la pagina di un client: una scheda statistiche in alto con velocità di download e upload, spazio libero (con un indicatore della capacità del disco quando Radarr o Sonarr vedono il disco della cartella di download), ratio, VPN e **Limite di velocità**, poi filtri per client (con i conteggi; nascosti quando è configurato un solo client), stato (incluso **Attivo**: qualcosa in invio o in ricezione) e categoria, tutti con i conteggi, in un pannello a sinistra sugli schermi larghi 1600 px e oltre o come chip altrimenti, e un ordinamento (prima gli attivi, aggiunti di recente, nome, avanzamento, dimensione, velocità, completamento più vicino), poi una tabella (una scheda per elemento su mobile) con nome della release, stato, client, avanzamento, dimensione, velocità, tempo rimanente e data di aggiunta (torrent e SABnzbd; NZBGet non la fornisce), un pulsante di pausa o ripresa per riga e, per un download acquisito da Radarr o Sonarr (torrent, o elemento SABnzbd), un pulsante che apre la pagina della release sul suo indexer in una nuova scheda (l'_Info URL_ di Radarr e Sonarr, anche con accesso in **Lettura**). Il filtro di stato e l'ordinamento partono dalle scelte del tuo **profilo** (filtro di stato dei torrent, ordinamento dei download). Un clic su un torrent apre la sua scheda (file, tracker, peer, azioni, eliminazione); su mobile, apre prima un dettaglio a schermo intero: nome, avanzamento in grande con lo stato, velocità e tempo rimanente, il film o la serie collegati (categoria Radarr o Sonarr), dimensione, seed e peer, ratio, categoria, data di aggiunta e cartella, con una barra in basso per mettere in pausa o riprendere, forzare l'avvio (qBittorrent), aprire la scheda completa ed eliminare; **Aggiungi** (un pulsante flottante sopra il dock su mobile, con la scelta del client quando ce ne sono più di uno) e **Limite di velocità** aprono le stesse finestre della pagina del client, per il client filtrato o per uno scelto da un menu (**Aggiungi** copre anche SABnzbd e NZBGet: link NZB e file `.nzb`, con una categoria); un elemento Usenet apre la sua scheda (stato, dimensioni, avanzamento, velocità, tempo rimanente, motivo dell'errore) con **Elimina**; durante l'aggiunta, la cartella di destinazione è proposta come nell'interfaccia web del client (la sua cartella predefinita, o la cartella della categoria scelta). **Metti tutto in pausa** e **Riprendi tutto** agiscono sul client filtrato, o su tutti i client. Ogni client conserva la sua pagina, con una vista per i tre client torrent e una per i due client Usenet: contatori per stato, velocità, elenco paginato e filtrato lato server, selezione multipla, azioni di gruppo, scheda di dettaglio (file, tracker, peer), aggiunta tramite link o file, limiti di velocità. Un torrent collegato a un film o a una serie rimanda alla sua pagina. La scheda VPN (Gluetun) mostra l'IP pubblico e la porta inoltrata. In ogni pagina, la voce **Download** del menu laterale mostra in verde la velocità di download totale di tutti i client mentre qualcosa si sta scaricando, inviata dal flusso in tempo reale (nessuna richiesta aggiuntiva).

### Indexer e sottotitoli

Prowlarr: elenco degli indexer con statistiche, test, azioni di gruppo, ricerca manuale e acquisizione, applicazioni e impostazioni. Bazarr: sottotitoli mancanti, ricerca per provider, download, cronologia.

### Richieste

Seerr: elenco delle richieste con approvazione, rifiuto, nuovo tentativo ed eliminazione; gestione degli utenti (permessi, quote, importazione); impostazioni del servizio.

### Attività

Un'unica pagina per Tautulli, Tracearr, Emby, Jellyfin e Plex: stream attivi (qualità, transcodifica, banda), cronologia e statistiche ricalcolate da tutte le fonti, una riproduzione vista da più fonti contata una volta, filtro per server; poi le schede proprie di ogni applicazione (i tuoi progressi di visione, utenti, confronto, statistiche dettagliate di Tautulli). Vedi [Attività](./attivita.md).

### Scopri, calendario e ricerca

- **Scopri** (TMDB): sezioni tematiche, filtri, dettagli, collezioni, persone e, per ogni titolo, il suo stato nelle tue librerie. **Watchlist** condivisa con note.
- **Calendario**: uscite dei film e date di messa in onda degli episodi di tutte le istanze, viste mese, settimana ed elenco, e un feed iCal da importare in un calendario.
- **Ricerca globale** (`Ctrl+K`): prima le tue librerie di film, serie TV, musica e libri, tollerante agli errori di battitura, con filtri per tipo, stato e anno, poi TMDB, con la cronologia delle ricerche.

### Impostazioni

Solo amministratori: connessione e test dei servizi, istanze di Radarr/Sonarr, preferenze di visualizzazione (home page, formati, fuso orario), disposizione della dashboard, lingue dei servizi, esportazione e importazione della configurazione. Dettagli: [Impostazioni](./impostazioni.md).

## Percorsi tipici

**Aggiungere un film richiesto.** Arriva una richiesta in Seerr → compare tra le _Richieste in attesa_ della dashboard → l'amministratore la approva → Seerr la passa a Radarr → il download compare nella _coda_ e nella vista del client → una volta importato, il film entra in _Aggiunti di recente_ e nella libreria.

**Sostituire una release difettosa.** Pagina del film → _Ricerca interattiva_ → scegli una release (qualità, dimensione, indexer, punteggio) → _Acquisisci_ → seguila nella coda; la vecchia release può essere messa nella blocklist.

**Diagnosticare un disservizio.** L'icona dello stato diventa arancione → il menu indica il servizio irraggiungibile → la sua pagina mostra un banner con la causa (timeout, credenziali rifiutate…) e un pulsante _Riprova_; il test di connessione nelle impostazioni fornisce la diagnosi completa.

## Regole di funzionamento

- **Configurazione iniziale**: finché non esiste il primo amministratore, ogni pagina porta alla procedura guidata. Una volta creato l'account, guida l'amministratore nella connessione dei servizi e nelle prime preferenze, poi i suoi primi passi si chiudono definitivamente.
- **Accesso**: 5 tentativi falliti in 15 minuti bloccano l'accesso per quell'account e quell'indirizzo IP fino alla fine della finestra; dopo 10 tentativi su un account da qualsiasi provenienza, ogni tentativo attende un ritardo che raddoppia, tranne dagli indirizzi da cui l'account ha effettuato l'accesso di recente. Una sessione dura 7 giorni dopo l'ultima visita.
- **Password**: almeno 8 caratteri. Nessun ripristino via e-mail: se ne occupa uno strumento a riga di comando, che chiude tutte le sessioni dell'account.
- **Segreti**: una chiave API o una password salvata non viene mai rinviata al browser; un campo lasciato vuoto mantiene il valore esistente.
- **Indirizzi dei servizi**: schemi diversi da `http`/`https` e indirizzi link-local (metadati cloud) vengono rifiutati; gli indirizzi della rete locale sono accettati.
- **Servizi non disponibili**: un servizio non configurato o disattivato scompare dal menu e la sua pagina rimanda alle impostazioni; un servizio irraggiungibile mostra un banner senza bloccare il resto dell'app.
- **Modifiche**: qualsiasi azione che cambia lo stato (aggiunta, eliminazione, approvazione…) richiede una sessione valida e un token anti-CSRF.
- **Dati**: Hubarr conserva solo la propria configurazione, gli account e la watchlist, più una copia delle cronologie di riproduzione di Plex, Tautulli e Tracearr (365 giorni), così da richiedere di nuovo solo le riproduzioni recenti. Librerie, code e altre cronologie restano nei servizi e vengono lette (con una breve cache) a ogni visita.

## Lingue, tema e accessibilità

L'interfaccia è disponibile in **inglese**, **francese**, **spagnolo**, **tedesco**, **italiano** e **portoghese europeo**. Hubarr ha un unico tema, scuro per impostazione predefinita, con una variante chiara: **Impostazioni → Visualizzazione** (amministratori) offre **Chiaro**, **Scuro** o **Automatico** (segue il sistema), il pulsante chiaro/scuro in fondo al menu laterale (la pagina **Altro** su mobile) passa dall'uno all'altro, e la scelta viene ricordata da ogni browser. Ogni servizio è contrassegnato da un piccolo quadrato colorato accanto al suo nome. L'interfaccia usa Sora per i titoli e DM Sans per testi e cifre, con JetBrains Mono solo per il codice (log, percorsi), tutti serviti da Hubarr stesso. L'interfaccia è utilizzabile con la tastiera e rispetta i rapporti di contrasto raccomandati.

## Origine

Hubarr si ispira a [Prismarr](https://github.com/Shoshuo/Prismarr), di cui riprende e adatta alcuni elementi. È distribuito con licenza AGPL-3.0-or-later; vedi il file `NOTICE.md` del repository.

In cosa Hubarr si differenzia da Prismarr e da StreamForge, un altro progetto dello stesso tipo: vedi il [confronto](./confronto.md).
