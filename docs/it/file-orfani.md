# File orfani

Con il tempo, le cartelle multimediali accumulano file che nessuna applicazione usa più: un video che Radarr o Sonarr non hanno mai importato, una vecchia versione rimasta indietro, un sottotitolo il cui video non c'è più, una cartella di stagione vuota. La pagina **File orfani** (`/fichiers-orphelins`, amministratori) li elenca, ordinati per dimensione.

La pagina è la scheda **File orfani** della pagina **Manutenzione**, alla fine della sezione **Libreria** del menu laterale (su mobile: **Altro › Libreria › Manutenzione**), per gli amministratori con Radarr o Sonarr. L'altra scheda è [Suggerimenti di pulizia](./pulizia.md).

## Come Hubarr li trova

Tutto passa dalle API; non c'è nulla da montare nel container di Hubarr.

- **Cartelle**: Hubarr percorre ogni cartella radice di ogni istanza Radarr e Sonarr con il loro navigatore di cartelle (una richiesta per cartella, poche alla volta), fino a `Series/Season/Subs`. Radarr e Sonarr saltano già le cartelle di sistema (`@eaDir`, `$RECYCLE.BIN`, `lost+found`…). I file nascosti (`.xxx`), `Thumbs.db` e `desktop.ini` vengono ignorati.
- **File tracciati**: il file del film di ogni film di Radarr e i file degli episodi di ogni serie di Sonarr.
- **Server multimediali**: i file delle librerie di film e TV di Plex, Emby e Jellyfin, quando sono configurati.

Hubarr vede solo ciò che vede il container di Radarr o Sonarr.

## Cosa viene elencato

| Tipo                                | Significato                                                                                                                                                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Non tracciato**                   | Un video che Radarr o Sonarr non tracciano. Una cartella della cartella radice che non corrisponde a nessun film o serie viene elencata una volta, con i suoi file. La pagina indica se il server multimediale conosce il video. |
| **Assente dal server multimediale** | Un video che Radarr o Sonarr tracciano, ma che un server multimediale che copre la sua cartella non ha: la libreria deve essere analizzata.                                                                                      |
| **Extra isolato**                   | Un sottotitolo senza un video con lo stesso nome, oppure un'immagine o un `.nfo` in una cartella di film o serie senza video.                                                                                                    |
| **File inatteso**                   | Qualsiasi altro file: testo, archivio, residuo di un download…                                                                                                                                                                   |
| **Cartella vuota**                  | Una sottocartella senza file (la cartella stessa di un film mancante non viene elencata).                                                                                                                                        |

Non vengono elencati: i sottotitoli di un video (stesso inizio del nome, o in una cartella `Subs`), le immagini e i `.nfo` di una cartella con un video, e gli extra di Plex (cartelle `Trailers`, `Featurettes`, `Behind The Scenes`…, o nomi che terminano con `-trailer`, `-featurette`…).

## Musica (Lidarr)

Vengono percorse anche le cartelle radice di ogni istanza [Lidarr](./lidarr.md), fino a `Artist/Album/CD1`, con gli stessi tipi:

- **Non tracciato**: un file audio (FLAC, MP3, AAC, ALAC, Opus, Ogg, WAV…) che non è una delle tracce che Lidarr traccia per l'artista, o una cartella che non corrisponde a nessun artista.
- **Extra isolato**: testi (`.lrc`) senza una traccia con lo stesso nome, oppure una copertina, un `.cue`, un `.log`, una playlist o un `.nfo` in una cartella di artista senza tracce.
- **File inatteso** e **Cartella vuota**, come per i video. I video in una cartella musicale sono file inattesi.

La musica non viene confrontata con i server multimediali, quindi una traccia non è mai **Assente dal server multimediale**. **Importa…** su una traccia non tracciata apre l'importazione manuale di Lidarr, limitata ai file della voce: si possono spuntare solo le tracce che Lidarr identifica da sé (artista, album e tracce, senza rifiuto), e l'associazione non può essere modificata. Lidarr le verifica di nuovo quando importi e le sposta nella sua libreria; una traccia che non identifica viene lasciata alla sua importazione manuale.

## Libri (Chaptarr)

Vengono percorse anche le cartelle radice di [Chaptarr](./chaptarr.md), fino a `Author/Book`, con gli stessi tipi. Un autore seguito in entrambi i formati ha una cartella sotto la radice dei libri e un'altra sotto la radice degli audiolibri: entrambe appartengono all'autore.

- **Non tracciato**: un ebook (EPUB, MOBI, AZW3, PDF, CBZ…) o un file audio (M4B, MP3…) che non è uno dei file che Chaptarr traccia per l'autore, o una cartella che non corrisponde a nessun autore.
- **Extra isolato**: una copertina, un `metadata.opf`, un `.cue` o una playlist in una cartella di autore senza libri.
- **File inatteso** e **Cartella vuota**, come per i video.

Le librerie Calibre non vengono percorse: Calibre vi conserva i propri file. I libri non vengono confrontati con i server multimediali. **Importa…** su un libro non tracciato apre l'importazione manuale di Chaptarr, limitata ai file della voce: si possono spuntare solo i libri che Chaptarr identifica da sé (autore, libro ed edizione, senza rifiuto), e l'associazione non può essere modificata. Chaptarr li verifica di nuovo quando importi e li sposta nella sua libreria; un libro che non identifica viene lasciato alla sua importazione manuale.

## Percorsi visti dal server multimediale

Plex, Emby o Jellyfin vedono spesso gli stessi file con un percorso diverso da Radarr e Sonarr (`/data/movies` e `/movies`, per esempio), perché i loro container montano le cartelle in modo diverso. In **Impostazioni › Automazione › File orfani**, una **mappatura dei percorsi** indica, per un server, il prefisso che vede e il prefisso che vedono Radarr/Sonarr.

Senza una mappatura impostata per un server, Hubarr **la rileva** dai file che entrambe le parti conoscono (stessa cartella e stesso nome di file); le mappature rilevate vengono mostrate nelle impostazioni, e un clic ne mantiene una. Quando nessuna libreria di un server si sovrappone alle cartelle radice di Radarr e Sonarr, un banner ti chiede di impostare la mappatura; la presenza dei video su quel server resta allora sconosciuta.

## Calcolo

Il calcolo viene eseguito in background come task pianificato **File orfani** (**Impostazioni › Automazione › Task**, disattivato per impostazione predefinita), oppure da **Ricalcola** nella pagina. Su una libreria grande richiede qualche minuto. Il risultato viene conservato fino al calcolo successivo. Un'istanza Radarr, Sonarr o Lidarr irraggiungibile, o Chaptarr, viene saltata e indicata in un banner; una cartella che non può essere letta viene saltata, mai contata come vuota; un server multimediale irraggiungibile lascia la sua colonna sconosciuta.

## La pagina

- Intestazione: quando è stato calcolato il risultato e quante cartelle sono state analizzate, **Ricalcola** e un pulsante verso le impostazioni.
- Indicatori: spazio occupato, media non tracciati, video assenti dal server multimediale, ed extra, altri file e cartelle vuote (gli ultimi tre filtrano l'elenco). Il filtro **Tutte / Film / Serie / Musica / Libri** sceglie Radarr, Sonarr, Lidarr o Chaptarr (**Musica** e **Libri** quando l'ultimo calcolo ha trovato voci di Lidarr o Chaptarr). **Nascondi i non tracciati** e **Nascondi le cartelle vuote**, attivi per impostazione predefinita, tolgono quelle voci dall'elenco e dai totali (la scelta viene ricordata dal browser; l'indicatore dei video non tracciati mantiene il suo conteggio e li mostra di nuovo). L'elenco mostra 50 voci per pagina.
- Una riga per voce: il suo percorso dalla cartella radice, l'istanza, il film o la serie la cui cartella la contiene, il numero di file di una cartella, la data di modifica, la presenza sul server multimediale, il tipo e la dimensione.

## Azioni

Dal menu di una riga:

- **Copia il percorso**: copia il percorso completo, come lo vedono Radarr o Sonarr.
- **Importa…** (video non tracciati, e tracce o libri, vedi [Musica](#musica-lidarr) e [Libri](#libri-chaptarr)): apre l'importazione manuale di Radarr o Sonarr, limitata ai file della voce; scegli il film, o la serie e gli episodi, poi importa. Radarr o Sonarr spostano il file nella loro libreria.
- **Aggiorna il server multimediale** (video assenti da esso): chiede a Plex, Emby o Jellyfin di analizzare la cartella della voce.
- **Ignora**: la voce, e il contenuto di una cartella, non viene più elencata. I percorsi ignorati si trovano nelle impostazioni, dove possono essere rimossi.

**Hubarr non elimina questi file**: nessuna API di Radarr, Sonarr, Lidarr, Chaptarr, Plex, Emby o Jellyfin elimina un file arbitrario. Copia il percorso per eliminarlo a mano.

Ogni azione viene registrata nel [registro attività](./impostazioni.md#registro-attivita) (**File orfano ignorato**, **Server multimediale aggiornato (file orfano)**, **File orfano importato**), con il percorso e l'istanza.
