# Collegare Chaptarr

Hubarr pilota un server [Chaptarr](https://github.com/Chaptarr/chaptarr) (API nativa v1) in una pagina **Libri**: libri e audiolibri in un'unica libreria, pagine di autori e libri, ricerca e aggiunta di libri, uscite e coda di download.

## Aggiungere il servizio

1. In Chaptarr, copia la **chiave API** (_Settings → General → Security_).
2. In Hubarr, apri **Impostazioni → Servizi → Chaptarr** e inserisci l'**URL** con cui Hubarr lo raggiunge (per esempio `http://chaptarr:8789` quando entrambi i container condividono una rete Docker) e la chiave API.
3. **Prova** verifica la connessione; salva.

Chaptarr è un servizio singolo, non basato su istanze: la pagina si trova su `/livres`, sotto **Libri** nel menu laterale (nella pagina **Altro** su mobile). L'accesso si concede in **Impostazioni → Utenti** come per gli altri servizi: accesso in lettura per consultare, accesso in scrittura per monitorare, cercare, aggiungere o eliminare.

::: tip Accesso di rete
Hubarr chiama Chaptarr dal proprio container: `localhost` indica Hubarr stesso. Usa il nome del servizio Docker o l'indirizzo della macchina host.
:::

## Libreria

Chaptarr mantiene una voce per formato: lo stesso titolo può esistere come **libro** (ebook) e come **audiolibro**, ciascuno con i propri file e il proprio monitoraggio. La pagina **Libri** li mostra entrambi in un unico elenco, con un badge su ogni copertina.

- Controllo segmentato **Tipo di media** (**Tutti**, **Libri**, **Audiolibri**), con i conteggi.
- **Filtri** (tutti, monitorati, non monitorati, mancanti, presenti) come chip a pillola con i conteggi.
- **Ricerca** per titolo, autore o serie (accenti ignorati), e **ordinamento** per titolo, autore, data di aggiunta, data di uscita o dimensione. I criteri vengono mantenuti nell'indirizzo della pagina.
- **Copertine**: sotto ogni copertina, il punto di stato (presente, mancante, in download, in uscita, non monitorato) e l'autore. Il **segnalibro** monitora o smette di monitorare il libro senza aprirlo.
- **Viste**: **Griglia**, **Muro** (copertine più piccole, senza didascalia), **Esteso** (una riga per libro con autore, anno, dimensione, stato, tipo di media e segnalibro) o **Tabella** (titolo, autore, anno, tipo di media, dimensione, stato), da scegliere con i pulsanti a icona dopo l'ordinamento su computer, o con il pulsante **Visualizzazione** su mobile. La pagina si apre sulla vista scelta nel tuo **profilo** (**Profilo → Preferenze di visualizzazione**; per impostazione predefinita la griglia, anche su mobile); una vista scelta nella pagina vale solo per la visita in corso.
- **Aggiungi un libro** (pulsante su computer, pulsante fluttuante **+** su mobile): scegli **Libro** o **Audiolibro**, poi cerca nel server dei metadati di Chaptarr per titolo, autore o ISBN (almeno due lettere). Una copia del formato scelto già presente in libreria apre la sua pagina; un altro risultato apre il modulo: cartella radice, profilo qualità e profilo metadati di quel formato, **Monitora questo libro** e **Cerca subito il libro**.

Chaptarr può rispondere a un'aggiunta in diversi modi, che Hubarr mostra così come sono:

- **Aggiunto**: si apre la pagina del nuovo libro.
- **In attesa**: Chaptarr sta ancora preparando i metadati. Non è un errore: il libro compare in libreria quando è pronto.
- **Diverse edizioni possibili**: il titolo corrisponde a più copie che Chaptarr conosce già; Hubarr le elenca (formato, narratore, file) e apre quella che scegli.
- **Aggiunta rifiutata**: il server dei metadati rifiuta questo titolo (un omnibus, per esempio). Il motivo viene mostrato e l'aggiunta non viene ritentata.
- **Server dei metadati non disponibile**: il server dei metadati di Chaptarr al momento non risponde; riprova qualche minuto più tardi.

## Pagina del libro

Un clic su un libro apre la sua pagina, su `/livres/<id>`: copertina, stato, formato, autore (link alla sua pagina, anche nel percorso di navigazione), data di uscita, serie, numero di pagine o durata, narratore, dimensione e generi, poi **Cerca questo libro**, **Monitora** ed **Elimina il libro** (con o senza i suoi file, e facoltativamente aggiunto all'elenco di esclusione delle importazioni). Segue la sinossi, poi i file presenti con percorso, qualità e dimensione. Su mobile, una barra fissa in basso contiene le azioni. Nella pagina di un libro, **Segui su Audible** segue il libro o la sua serie su [Audible](./audible.md#seguire-da-chaptarr) quando quel servizio è attivo.

## Autori

La scheda **Autori** (`/livres/auteurs`) mostra ogni autore con il suo ritratto, i libri presenti rispetto ai libri noti e il numero di libri; una casella di ricerca filtra l'elenco. La pagina di un autore (`/livres/auteurs/<id>`) mostra la biografia, i generi e i link, il monitoraggio di **ogni formato** configurato per l'autore (libri, audiolibri), **Cerca i libri monitorati**, **Aggiorna e analizza** ed **Elimina l'autore** (tutti i suoi libri, in entrambi i formati), poi i suoi libri dal più recente, ciascuno con formato, stato, ricerca e monitoraggio. Nella pagina di un autore, **Segui su Audible** propone le sue serie trovate su [Audible](./audible.md#seguire-da-chaptarr).

Le schede **Autori** e **Serie** offrono le stesse viste della libreria: **Griglia**, **Muro**, **Esteso** (una riga per autore o serie, con il numero di libri, lo stato, il tipo di media e i libri presenti) o **Tabella**, e si aprono sulla vista scelta per Chaptarr nel tuo **profilo**; una vista scelta nella pagina vale solo per la visita in corso.

## Uscite e coda

- **Uscite** (`/livres/sorties`): libri monitorati usciti negli ultimi 14 giorni o attesi nei prossimi 90, in due blocchi (**In arrivo**, poi **Recenti**) con il loro conteggio, un libro per riga (copertina, titolo e stato, poi formato, autore e data). Un libro apre la sua pagina.
- **Coda** (`/livres/file-attente`): libri in download o in importazione, con avanzamento, tempo rimanente, client, qualità, formato e messaggi di Chaptarr, riletti ogni 10 secondi. Un download la cui importazione attende una conferma in Chaptarr lo segnala. Un libro apre la sua pagina; il cestino rimuove il download, facoltativamente anche dal client e aggiungendo la release alla blocklist.

## Amministrazione

Gli amministratori gestiscono parte delle impostazioni di Chaptarr da Hubarr, con le stesse schermate di [Lidarr](lidarr.md#amministrazione) e di [Radarr e Sonarr](amministrazione-arr.md). Si aprono da **Impostazioni → Servizi → Chaptarr**, oppure dall'ingranaggio in cima alla pagina **Libri**, il cui pulsante **Torna a** riporta allora alla pagina.

- **Profili → Qualità**: profili qualità, ciascuno per un formato (**Libri** o **Audiolibri**, mostrato nella colonna **Formato**), con le qualità consentite, il cutoff e gli upgrade, e le definizioni di qualità (limiti di dimensione per qualità). **Aggiungi** chiede il formato e parte dal modello che Chaptarr fornisce per esso; il formato di un profilo esistente non cambia.
- **Profili → Profili metadati**: ciò che Chaptarr conserva per un autore: il tipo di profilo (**Generale**, **Libri** o **Audiolibri**), popolarità minima e numero di pagine, lingue consentite (codici ISO separati da virgole, vuoto per tutte le lingue), termini ignorati, e le edizioni da saltare (senza data di uscita, ISBN o ASIN, edizioni omnibus, parti e cofanetti, serie secondarie). Aggiungi un profilo (dal modello di Chaptarr), modificalo o eliminalo; il tipo di un profilo esistente non cambia.
- **Generale → Cartelle radice**: le cartelle in cui Chaptarr archivia i libri. Una cartella radice di Chaptarr ha un **nome** (l'ultima cartella del percorso per impostazione predefinita), un **tipo** (**Libri**, **Audiolibri** o **Mista**) e, per ogni formato che riceve, il **profilo qualità** e il **profilo metadati** assegnati agli autori aggiunti lì. Le librerie Calibre sono mostrate con un badge **Calibre** e possono essere eliminate, ma vengono create in Chaptarr.

Le altre impostazioni di Chaptarr (indexer, client di download, nomenclatura, Calibre, backup…) restano nell'interfaccia di Chaptarr stesso.

## Altrove in Hubarr

- **[Calendario](./calendario.md)**: uscite di libri e audiolibri, monitorati o meno, con il filtro **Libri**; un libro apre la sua pagina.
- **[Download bloccati](./download-bloccati.md)**: un elemento della coda di Chaptarr con un avviso durante il download compare in **Da fare** (autore · libro), con **Rimuovi, metti in blocklist e cerca**.
- **[File orfani](./file-orfani.md#libri-chaptarr)**: le cartelle radice di Chaptarr (non le librerie Calibre) vengono percorse alla ricerca di ebook e file audio che nessun autore traccia; **Importa…** passa alla sua importazione manuale i libri che Chaptarr identifica da sé.
- **[Importazione automatica](./importazione-automatica.md#libri-chaptarr)**: i download bloccati all'importazione nella coda di Chaptarr vengono importati quando Chaptarr identifica da sé il libro scaricato.

## Risoluzione dei problemi

- **"Impossibile raggiungere Chaptarr"**: l'URL non è raggiungibile dal container di Hubarr, oppure Chaptarr è fermo. Il banner della pagina indica la causa.
- **Nessuna copertina**: Hubarr mostra le immagini che Chaptarr conserva nella sua cache (_MediaCover_); un libro appena aggiunto ottiene le sue immagini quando Chaptarr lo ha aggiornato.
- **Libreria grande**: l'elenco viene messo in cache per un minuto e aggiornato in background; una modifica fatta in Hubarr compare subito, una modifica fatta in Chaptarr entro un minuto.
