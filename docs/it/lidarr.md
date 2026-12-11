# Collegare Lidarr

Hubarr gestisce una o più istanze di [Lidarr](https://lidarr.audio) (v2 o successive, API v1) in una pagina **Musica**: libreria degli artisti, pagine di artisti e album, ricerca e aggiunta di artisti, uscite degli album e coda di download.

## Aggiungere l'istanza

1. In Lidarr, copia la **chiave API** (_Impostazioni → Generale → Sicurezza_).
2. In Hubarr, apri **Impostazioni → Servizi → Lidarr** e clicca su **Aggiungi istanza**.
3. Inserisci un **nome** ("Musica", "Lidarr"…), l'**URL** con cui Hubarr la raggiunge (ad esempio `http://lidarr:8686` quando i due container condividono una rete Docker) e la chiave API.
4. **Prova** verifica la connessione; salva.

L'identificatore URL dell'istanza (slug) compare negli indirizzi: `/medias/<slug>/musique`. Con più istanze, ognuna ha la propria riga sotto **Musica** nel menu laterale, con il suo quadratino colorato. Come per Radarr e Sonarr, l'accesso si concede per istanza in **Impostazioni → Utenti**: accesso in lettura per consultare, in scrittura per monitorare, cercare, aggiungere o eliminare. Su mobile, **Musica** si trova nella pagina **Altro**.

::: tip Accesso di rete
Hubarr chiama Lidarr dal proprio container: `localhost` indica Hubarr stesso. Usa il nome del servizio Docker o l'indirizzo della macchina host.
:::

## Libreria

L'intestazione della pagina **Musica** mostra il nome dell'istanza, il numero di artisti, la dimensione della libreria e se l'istanza risponde; con più istanze, il selettore accanto a **Musica** cambia istanza nella stessa pagina.

- **Filtri** (tutti, monitorati, non monitorati, tracce mancanti, completi) come chip a pillola con i conteggi, accanto al campo di ricerca su computer.
- **Ricerca** per nome dell'artista, disambiguazione o genere (accenti ignorati) e **ordinamento** per nome, data di aggiunta, dimensione, numero di album o numero di tracce. I criteri restano nell'indirizzo della pagina.
- **Poster quadrati**: sotto ogni poster, il pallino di stato e le tracce presenti sul totale atteso (completo, parziale, mancante, non monitorato), e il numero di album; la barra mostra l'avanzamento delle tracce. Il **segnalibro** attiva o disattiva il monitoraggio dell'artista senza aprirlo.
- **Aggiungi un artista** (pulsante su computer, pulsante flottante **+** su mobile): cerca per nome nel server di metadati di Lidarr (almeno due lettere). Un artista già presente nella libreria apre la sua pagina; un altro apre il modulo: cartella radice, profilo qualità, profilo metadati, album da monitorare (tutti, futuri, mancanti, esistenti, l'ultimo, il primo o nessuno) e **Cerca gli album mancanti**. La pagina del nuovo artista si apre una volta aggiunto.

## Pagina dell'artista

Cliccando su un artista si apre la sua pagina, in `/medias/<slug>/musique/<id>`: poster quadrato, immagine di sfondo, stato delle tracce, tipo, stato, numero di album, dimensione, generi e link (MusicBrainz, Discogs…), poi le azioni: **Cerca gli album monitorati**, **Monitora**, **Aggiorna e analizza** ed **Elimina l'artista** (con o senza i suoi file, e facoltativamente aggiunto all'elenco di esclusione dell'importazione). Su mobile, una barra fissa in basso riporta queste azioni.

Segue la biografia, poi gli album raggruppati per tipo (**Album**, **EP**, **Singoli**…), dal più recente: copertina, anno, tracce presenti e stato. Ogni album è una riga in una scheda arrotondata; può essere monitorato o cercato dalla sua riga, e un clic apre la sua pagina.

## Pagina dell'album

La pagina dell'album (`/medias/<slug>/musique/albums/<id>`) mostra la copertina, l'artista (link alla sua pagina, presente anche nel percorso di navigazione), la data di uscita, il tipo, la durata e la dimensione, poi **Cerca questo album** e **Monitora**. Seguono le tracce, per disco in caso di uscita su più dischi: numero, titolo, durata e qualità del file presente (**FLAC**, **MP3-320**…) oppure **Mancante**.

## Uscite e coda

- **Uscite** (`/medias/<slug>/musique/sorties`): album monitorati usciti negli ultimi 14 giorni o previsti nei prossimi 90, in due blocchi (**In arrivo**, poi **Recenti**) con il loro conteggio, un album per riga (copertina, titolo e stato, poi artista, tipo e data). Un album apre la sua pagina.
- **Coda** (`/medias/<slug>/musique/file-attente`): album in download o in importazione, con avanzamento, tempo rimanente, client, qualità e messaggi di Lidarr, riletti ogni 10 secondi, un album per riga in una scheda arrotondata. Un album apre la sua pagina; il cestino rimuove il download, facoltativamente anche dal client e aggiungendo la release alla blocklist.

## Amministrazione

Gli amministratori gestiscono una parte delle impostazioni dell'istanza da Hubarr, con le stesse schermate dell'[amministrazione di Radarr e Sonarr](amministrazione-arr.md). Si aprono da **Impostazioni → Servizi → Lidarr**, con l'icona **Impostazioni** (ingranaggio) dell'istanza, oppure dall'ingranaggio in alto nella pagina **Musica**, il cui pulsante **Torna a** riporta poi alla pagina.

- **Profili → Qualità**: profili qualità (qualità consentite, cutoff, upgrade, punteggi dei formati personalizzati) e definizioni di qualità (limiti di dimensione per qualità).
- **Profili → Profili metadati**: i tipi di album (Album, EP, Single…), i tipi secondari (Studio, Live, Compilation…) e gli stati di uscita (Official, Bootleg…) che Lidarr conserva per un artista. Aggiungi un profilo (dal modello fornito da Lidarr), spunta i tipi, modificalo o eliminalo.
- **Generale → Cartelle radice**: le cartelle in cui Lidarr archivia la musica. Una cartella radice di Lidarr ha un **nome** (per impostazione predefinita l'ultima cartella del percorso) e il **profilo qualità** e il **profilo metadati** assegnati agli artisti che riceve; Hubarr propone il profilo qualità predefinito e il primo profilo metadati.

Le altre impostazioni di Lidarr (indexer, client di download, denominazione, backup…) restano nell'interfaccia di Lidarr.

## Altrove in Hubarr

- **[Calendario](./calendario.md)**: le uscite degli album di tutte le istanze di Lidarr, con il filtro **Album**; un album apre la sua pagina.
- **[Download bloccati](./download-bloccati.md)**: un elemento della coda di Lidarr con un avviso durante il download compare in **Da fare** (artista · album), con **Rimuovi, metti in blocklist e cerca**.
- **[File orfani](./file-orfani.md#musica-lidarr)**: le cartelle radice di Lidarr vengono esaminate alla ricerca di file audio non seguiti da alcun artista; quelli che Lidarr identifica possono essere importati.
- **[Importazione automatica](./importazione-automatica.md#musica-lidarr)**: un download che Lidarr non ha importato viene importato quando Lidarr ne identifica le tracce, a partire dall'album acquisito.

## Risoluzione dei problemi

- **"Impossibile raggiungere Lidarr"**: l'URL non è raggiungibile dal container di Hubarr, oppure Lidarr è fermo. Il banner della pagina indica la causa.
- **Nessun poster**: Hubarr mostra le immagini che Lidarr conserva nella sua cache (_MediaCover_); un artista appena aggiunto riceve le sue immagini dopo che Lidarr lo ha aggiornato.
- **Libreria grande**: l'elenco è in cache e viene aggiornato in background; una modifica fatta in Hubarr compare subito, una modifica fatta in Lidarr entro un minuto.
