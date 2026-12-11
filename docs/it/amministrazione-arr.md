# Amministrazione di Radarr e Sonarr

Hubarr espone le impostazioni delle tue istanze [Radarr](https://radarr.video) e [Sonarr](https://sonarr.tv): profili qualità, indexer, client di download, nomenclatura, backup… Le stesse schermate servono entrambi i servizi, con le specificità di ciascuno. Sono riservate agli amministratori.

[Lidarr](lidarr.md#amministrazione) usa le stesse schermate per i suoi profili qualità, profili metadati e cartelle radice, e così fa [Chaptarr](chaptarr.md#amministrazione), con profili per formato (libri, audiolibri) e cartelle radice tipizzate.

## Aprire le impostazioni

Le pagine di configurazione e di sistema di un'istanza si aprono da **Impostazioni → Servizi**, con l'icona **Impostazioni** (ingranaggio) dell'istanza nella scheda Radarr o Sonarr, oppure, per gli amministratori, dall'ingranaggio in cima alle pagine dell'istanza (Film, Serie, coda, cronologia…), che apre le impostazioni dell'istanza mostrata. Ogni pagina mantiene il suo indirizzo (`/medias/<slug>/radarr/qualite`…) e mostra un pulsante **Torna alle impostazioni** (**Torna a** seguito dal nome dell'istanza quando è aperta da una pagina dell'istanza: riporta a quella pagina, anche dopo essere passati da una pagina delle impostazioni all'altra), poi due righe di schede: i gruppi qui sotto, poi le pagine del gruppo. Su mobile, i gruppi sono le schede sotto il titolo, e un tocco su un gruppo elenca le sue pagine. Le pagine di uso quotidiano (comandi, calendario di Sonarr, importazione libreria, suggerimenti, esclusioni) restano nella navigazione dell'istanza: menu **Altro** su computer, scheda **Server** su mobile. Le pagine sono raggruppate come in Radarr e Sonarr:

| Gruppo       | Pagine                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| Attività     | Comandi; Calendario (Sonarr)                                                                                    |
| Ricercati    | Importazione libreria                                                                                           |
| Scopri       | Suggerimenti (Radarr), Esclusioni                                                                               |
| Profili      | Qualità, Profili di ritardo, Profili di release, Formati personalizzati, Filtri personalizzati                  |
| Integrazioni | Indexer, Client di download, Liste di importazione, Notifiche                                                   |
| Generale     | Tag automatici, Tag, Rinomina (Radarr), Gestione media, Interfaccia, Cartelle radice, Percorsi remoti, Metadati |
| Sistema      | Generale (host), Task, Log, Statistiche, Analizza un titolo, Backup, Aggiornamenti                              |

Ogni pagina mantiene l'indirizzo originale: `/medias/<slug>/radarr/qualite`, `/medias/<slug>/sonarr/indexeurs`…

Ogni pagina mostra il suo titolo e il conteggio, con le sue azioni a destra (sotto il titolo su mobile). Gli elenchi (indexer, profili, tag, log, task…) sono tabelle in una scheda arrotondata su computer; su mobile mostrano un elemento per riga (nome e azioni, poi i dettagli), senza scorrimento laterale, e una casella **Seleziona tutto** sostituisce l'intestazione della tabella dove le righe possono essere spuntate. La scheda **Server** di un'istanza mostra i contatori della libreria come riquadri, poi le sue pagine e i suoi comandi come schede di righe.

## Indexer, client, liste, notifiche, metadati

Questi elementi sono descritti dall'istanza stessa: il modulo mostra i campi che Radarr o Sonarr dichiarano per ogni tipo.

1. **Aggiungi** apre il modulo; scegli il **tipo** (Newznab, Torznab, qBittorrent, Discord…). Il nome è precompilato con il tipo.
2. Compila i campi. Gli elenchi di categorie propongono le categorie Newznab standard; gli elenchi liberi si modificano come i tag.
3. Le opzioni di famiglia compaiono sopra i campi: RSS, ricerche e priorità di un indexer; stato di attivazione e priorità di un client; profilo e cartella radice di una lista; **trigger** di una notifica (quelli che il tipo supporta).
4. **Prova** chiede all'istanza di verificare la configurazione e mostra la sua risposta; **Salva** crea o aggiorna l'elemento.

I consumatori di **Metadati** non si creano: li attivi, li disattivi o li modifichi.

::: info Password e chiavi API
Hubarr non mostra mai una password o una chiave API salvata: il campo mostra `********`. Se non lo tocchi, mantiene il valore attuale al salvataggio; digita un nuovo valore per sostituirlo. Se cambi la destinazione della risorsa (URL, host, porta, implementazione), digita di nuovo la password o la chiave: Hubarr si rifiuta di inviare quella memorizzata a una nuova destinazione. La chiave API dell'istanza stessa (pagina **Generale**) non viene né mostrata né resa modificabile da Hubarr.
:::

## Profili

- **Qualità**: profili (nome, upgrade, lingua per Radarr, punteggi minimo e di cutoff dei formati personalizzati, punteggio di ogni formato, qualità consentite ordinate tramite trascinamento o frecce, cutoff tra le qualità consentite) e **definizioni** (titolo, dimensioni minima, preferita e massima in GiB per ora, con la dimensione di un film da 60, 90 e 120 minuti), salvati insieme.
- **Profili di ritardo**: protocolli, ritardi Usenet e torrent, bypass; i tag si scelgono per nome. Il profilo predefinito non può essere eliminato.
- **Profili di release**: termini che il titolo della release deve contenere (almeno uno) o non deve contenere, digitati come tag (`/regex/i` accettato), l'indexer interessato (qualsiasi per impostazione predefinita) e i tag (tutte le serie o i film senza tag); un profilo può essere disattivato.
- **Formati personalizzati** e **tag automatici**: condizioni scelte tra i tipi dell'istanza (titolo della release, dimensione, genere…), con negazione e obbligatorietà.
- **Filtri personalizzati**: filtri dell'interfaccia dell'istanza, condizioni in JSON.

## Configurazione

- **Gestione media**: nomenclatura (formati, sostituzione dei due punti, stile multi-episodio per Sonarr) con **Anteprima**, che calcola esempi dai formati in corso di modifica, prima del salvataggio; gestione dei file (cartelle vuote, hardlink, file extra, proper, data del file, cestino, permessi).
- **Interfaccia**: date, orari, tema, lingue dell'istanza.
- **Generale**: host, sicurezza, proxy, logging, aggiornamenti, backup; impostazioni di indexer, client e liste mostrate in sola lettura.
- **Cartelle radice**, **percorsi remoti** e **tag** (con il numero di elementi che usano ogni tag; un tag in uso non può essere eliminato).

## Sistema

| Pagina                | Contenuto                                                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| Comandi               | Comandi recenti, aggiornati ogni 5 s; annulla un comando in coda o in esecuzione                     |
| Task                  | Task pianificati, ultima e prossima esecuzione; esegui ora                                           |
| Log                   | File di log, righe recenti per pagina, filtro per livello, ricerca                                   |
| Statistiche           | Contatori della libreria, dischi, ripartizione per qualità, genere, decennio o rete                  |
| Analizza un titolo    | L'analisi dell'istanza di un nome di release e il film o la serie corrispondente                     |
| Backup                | Creazione seguita fino al termine, ripristino (l'istanza si riavvia), eliminazione                   |
| Aggiornamenti         | Versioni installata e disponibile; in un container, gli aggiornamenti passano dall'immagine Docker   |
| Importazione libreria | Analisi di una cartella, ricerca automatica di ogni sottocartella, importazione delle righe spuntate |
| Suggerimenti (Radarr) | Film suggeriti dalle liste di importazione, aggiunta con un clic                                     |
| Rinomina (Radarr)     | Proposte di rinomina per un film e rinomina                                                          |
| Calendario (Sonarr)   | Episodi dei prossimi 30 giorni                                                                       |

I file di log e i backup non possono essere scaricati da Hubarr.

## Risoluzione dei problemi

- **"Impossibile raggiungere Radarr/Sonarr"**: l'istanza è ferma o irraggiungibile dal container di Hubarr (vedi [Collegare Radarr](./radarr.md)).
- **Salvataggio rifiutato**: il messaggio dell'istanza viene mostrato così com'è (campo mancante, connessione non riuscita…).
- **Prova non riuscita**: la risposta dell'istanza indica il campo errato; correggilo e riprova prima di salvare.
