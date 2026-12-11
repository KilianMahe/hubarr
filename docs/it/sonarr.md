# Collegare Sonarr

Hubarr gestisce una o più istanze di [Sonarr](https://sonarr.tv) (v4, API v3): libreria delle serie, pagine delle serie con stagioni ed episodi, ricerche, coda di download e pagine di monitoraggio. Queste schermate sono riservate agli amministratori.

## Aggiungere l'istanza

1. In Sonarr, copia la **chiave API** (_Settings → General → Security_).
2. In Hubarr, apri **Impostazioni → Servizi → Sonarr** e clicca su **Aggiungi istanza**.
3. Inserisci un **nome** ("Sonarr", "Anime"…), l'**URL** con cui Hubarr lo raggiunge (ad esempio `http://sonarr:8989` quando i due container condividono una rete Docker) e la chiave API.
4. **Prova** verifica la connessione; poi salva.
5. Facoltativo: scegli il **profilo qualità predefinito**, proposto ogni volta che aggiungi una serie.

L'identificatore URL dell'istanza (slug) compare negli indirizzi: `/medias/<slug>/series`. Con più istanze, ognuna ha la propria riga sotto **Serie TV** nel menu laterale, con il suo quadratino colorato. Il menu laterale mostra anche quante serie contiene ogni istanza, aggiornato ogni cinque minuti dalla cache della libreria.

::: tip Accesso di rete
Hubarr chiama Sonarr dal proprio container: `localhost` indica Hubarr stesso. Usa il nome del servizio Docker o l'indirizzo della macchina host.
:::

## Libreria

Su un computer, l'intestazione della pagina **Serie TV** mostra il logo di Sonarr, **Serie TV** sopra il nome dell'istanza, poi il numero di serie, la dimensione della libreria, la versione di Sonarr, la cartella radice (**+N** quando ce ne sono diverse), il suo spazio libero e **Attivo** (o **Irraggiungibile**, in rosso); **Aggiungi**, un menu **⋮** e le impostazioni dell'istanza si trovano a destra. Su mobile, il titolo **Serie TV** riporta il numero di serie, con pulsanti rotondi per cercare, cambiare la vista, aprire il menu **⋮** (che contiene anche **Modalità selezione**) e le impostazioni; con più istanze, il selettore accanto a **Serie TV** (un controllo segmentato su mobile) cambia istanza nella stessa pagina. La pagina mostra poi la **coda di download**, gli **episodi in arrivo** dei prossimi 14 giorni (scheda comprimibile) e gli avvisi di Sonarr (problemi di salute, importazioni bloccate). Ogni avviso può essere chiuso con la sua crocetta: resta nascosto su questo dispositivo finché il suo testo non cambia. Gli avvisi sono mostrati solo con accesso in **Scrittura** all'istanza.

- **Chip di stato** (tutte, monitorate, in corso, terminate, anime, non monitorate, episodi mancanti), con i conteggi forniti da Sonarr, il chip selezionato in negativo; **Cutoff qualità** chiude la riga e apre quella pagina dell'istanza. Seguono il campo di ricerca e **Filtri** su uno schermo largo, e stanno su una riga a sé sugli schermi più piccoli e su mobile, dove puoi scorrerli. Su mobile, il campo di ricerca si apre dal pulsante rotondo di ricerca accanto al titolo, e il pulsante flottante **Filtra · Ordina** sopra il dock apre i filtri.
- **Ricerca e filtri**: genere, rete e ordinamento (compreso l'avanzamento) si trovano in un pannello aperto da **Filtri** (il suo badge conta i filtri attivi). Ogni filtro attivo appare come un chip rimovibile sotto la barra degli strumenti, con **Cancella tutto**. I criteri vengono conservati nell'indirizzo della pagina.
- **Lingua mancante**: scegli una lingua (la lingua della tua interfaccia viene per prima) e **Mancante in** (**Né audio né sottotitoli** per impostazione predefinita, **Audio** o **Sottotitoli**) per elencare le serie con almeno un file di episodio privo di quella lingua; ogni serie indica quanti episodi sono interessati (**4 episodi interessati**). Sonarr fornisce i file degli episodi solo serie per serie, quindi Hubarr li analizza in background, quattro serie alla volta, e conserva il risultato per un'ora: la prima volta, un messaggio indica che l'analisi è in corso e l'elenco si riempie da solo. Le tracce incorporate provengono da Sonarr; i sottotitoli esterni (`.srt`) provengono da Bazarr quando copre la tua unica istanza di Sonarr, altrimenti una nota indica che non vengono presi in considerazione. I file che Sonarr non ha ancora analizzato e, per un criterio audio, i file la cui lingua audio non è impostata vengono esclusi.
- **Viste**: griglia, muro di poster, elenco dettagliato, tabella o scaffali (in corso, anime, terminate, in arrivo, non monitorate). Il pallino di un poster mostra il suo stato: completa, aggiornata, episodi mancanti, in arrivo o non monitorata; la barra mostra l'avanzamento degli episodi. I poster sono grandi e arrotondati (sette per riga su uno schermo da 1920 px, due su mobile), la barra di avanzamento su un binario tenue. I pulsanti a icona prima di **Modalità selezione** (il pulsante **Visualizzazione** accanto al titolo su mobile) cambiano vista. La pagina si apre sulla vista scelta nel tuo **profilo** (per impostazione predefinita, griglia su un computer ed elenco dettagliato su mobile); una vista scelta dal menu vale solo per la visita in corso.
- **Segnalibro** su un poster: monitora o smetti di monitorare la serie senza aprirla.
- **Aggiungi**: cerca una serie per titolo. Ogni risultato offre **Visualizza** (la sua pagina TMDB, o la sua pagina Hubarr quando la serie è già in Sonarr) e **Aggiungi**, che apre il modulo, in due gruppi: **Libreria** (cartella radice, profilo qualità, tipo: standard, giornaliera, anime) e **Monitoraggio** (episodi da monitorare, cartelle per stagione, ricerca degli episodi mancanti, tag). Il risultato dell'aggiunta resta visibile, con **Visualizza** per aprire la pagina della serie. **Indietro** torna ai risultati conservando la ricerca; la crocetta chiude la finestra. Prima che tu digiti, la finestra suggerisce le serie di tendenza della settimana (quando TMDB è configurato): un clic cerca il titolo e apre il suo modulo. Anche il pulsante **Aggiungi** di una pagina TMDB aperta con **Visualizza** porta al modulo.
- **Modalità selezione**: modifica (monitoraggio, profilo, tipo, cartella radice, cartelle per stagione), assegna tag, rinomina i file o elimina più serie contemporaneamente. Su desktop, Maiusc+clic seleziona un intervallo.
- **Azioni sul filtro**: aggiorna le serie filtrate, o cerca gli episodi mancanti delle serie filtrate.
- **Aggiorna tutto** e **Sincronizzazione RSS**, seguiti fino al termine.

### Episodi in arrivo

La scheda **In arrivo** (`/medias/<slug>/series/prochains`) elenca gli episodi dei prossimi 14 giorni, un blocco per giorno (oggi, domani, poi la data): serie, episodio, orario di messa in onda e stato (disponibile, mancante se già andato in onda, in arrivo). Un episodio apre la pagina della sua serie.

### Coda di download

La coda ha una propria scheda, **Coda** (`/medias/<slug>/series/file-attente`); resta anche in cima alla libreria, compressa. Nella scheda, il nome di una serie apre la sua pagina, e **Aggiorna l'elenco** chiede a Sonarr di ricontrollare i suoi client di download, poi ricarica la coda.

Ogni download mostra la serie e l'episodio, il suo avanzamento, il suo stato e i messaggi di Sonarr. Ogni riga offre:

- **Pagina della release** (icona a freccia, anche con accesso in **Lettura**): apre la pagina della release sul suo indexer, in una nuova scheda, come la mostra Sonarr in _Info URL_; anche su un download bloccato. Assente quando Sonarr non la conosce (release manuale, indexer senza pagina, cronologia cancellata);
- **Aggiorna e analizza**: Sonarr ricarica le informazioni della serie e analizza i suoi file su disco;
- **Gestisci l'importazione** (icona a chiave inglese, in arancione su un'importazione bloccata, un avviso o un errore): la stessa finestra della dashboard, per correggere serie, stagione, episodi, qualità e lingue di ogni file prima di un'importazione manuale, o per rimuovere il download con le opzioni che preferisci (vedi [Importazioni bloccate](./dashboard#importazioni-bloccate));
- **forza il download** di un elemento in ritardo, e **rimuovilo** (viene rimosso anche dal client di download).

Non c'è alcuna azione sull'intera coda: ogni download si gestisce sulla propria riga.

### Importazioni bloccate da un titolo TBA

Sonarr non importa un episodio andato in onda di recente il cui titolo è ancora "TBA" (o vuoto): il download resta in coda finché il task _Refresh Series_ di Sonarr, ogni 12 ore, non recupera il titolo reale. Il task pianificato **Importazioni Sonarr bloccate da un titolo TBA** aggira questa attesa: a ogni esecuzione, Hubarr esamina la coda di ogni istanza di Sonarr attivata e avvia **Aggiorna e analizza** sulla serie di ogni download bloccato per questo motivo; Sonarr ritenta poi l'importazione da solo. Il task è **disattivato per impostazione predefinita**: un amministratore lo attiva e ne sceglie la frequenza (ogni ora per impostazione predefinita) in **Impostazioni › Task pianificati** (vedi [Impostazioni](./impostazioni.md#task-pianificati)). Agisce solo quando esiste un download di questo tipo, e registra nei log le serie aggiornate.

## Pagina della serie

Cliccando su una serie si apre la sua **pagina**, all'indirizzo `/medias/<slug>/series/<id>` (i vecchi indirizzi `?open=<id>` portano ancora lì). Un banner scuro con un bagliore caldo (uguale nei temi chiaro e scuro, sopra lo sfondo della serie quando c'è; una scheda arrotondata su un computer) contiene il pulsante indietro, il percorso di navigazione (**Serie TV / ● istanza / titolo**, su un computer), il poster (cliccalo per vederlo a grandezza piena, chiudilo con la crocetta, un clic o Esc), la pillola di stato (episodi presenti, monitoraggio), il titolo, una riga con rete, durata, classificazione, generi e il link a Plex, una riga con stato di messa in onda, anime e numero di stagioni, i dati chiave (valutazione, stagioni, dimensione), poi le azioni su un computer: **Cerca i mancanti**, **Monitora**, la rinomina e l'aggiornamento come icona. Seguono le schede, sotto il banner, conservate nell'indirizzo (`?onglet=historique`…) e scorrevoli su mobile: **Stagioni** (sinossi, una scheda di riepilogo con episodi scaricati, dimensione, numero di mancanti e una barra di avanzamento, poi una scheda per stagione — badge **S1**, numero di episodi, monitoraggio — con i suoi episodi su righe da 56 px il cui badge **E12** assume il colore dello stato dell'episodio, poi i suggerimenti), **File** (gestione dei file dell'intera serie), **Cronologia** (una timeline: pallino colorato per tipo di evento, episodio, quanto tempo fa, qualità e indexer in monospazio, release), **Cast** (letto da TMDB, mostrato solo quando TMDB è configurato) e **Impostazioni** (il modulo di modifica e l'eliminazione). Con il solo accesso in **Lettura**, la scheda **File** elenca i file come testo, senza selezione, salvataggio né eliminazione, e la scheda **Impostazioni** è nascosta. Su mobile, una barra flottante sostituisce il dock: **Cerca i mancanti**, il monitoraggio come pulsante arrotondato (pieno quando monitorata), e aggiornamento, rinomina, file e modifica nel suo menu **⋮**. La ricerca interattiva, la rinomina e i file o la cronologia di una stagione si aprono in un pannello, dal basso su mobile.

- **Cerca i mancanti**: episodi monitorati già andati in onda senza file; una stagione mancante per intero viene cercata come pack.
- **Stagioni ed episodi**: l'ultima stagione è aperta, e all'interno di ogni stagione l'ultimo episodio viene per primo. Ogni stagione mostra gli episodi presenti e l'avanzamento, con monitoraggio e ricerca a portata di mano; ricerca interattiva, gestione dei file, rinomina e cronologia sono nel suo menu **⋮**. Il numero di ogni episodio assume il colore del suo stato: scaricato (verde), in download o in attesa di importazione, con il suo avanzamento (nella coda di Sonarr, colore d'accento), mancante (arancione), in arrivo (blu), non monitorato (grigio). Per ogni episodio: monitoraggio (Maiusc+clic per un intervallo), qualità, punteggio, ricerca, ricerca interattiva ed eliminazione del file. Cliccando sul titolo di un episodio si aprono i suoi **dettagli**: data di messa in onda, stato, sinossi e, se scaricato, il percorso completo del file (con un pulsante di copia), qualità, video, audio, lingue, sottotitoli, dimensione, gruppo di release, formati personalizzati, data di aggiunta e **Release**, un link alla pagina della release sull'indexer (letto dalla cronologia dell'episodio).
- **Ricerca interattiva** per un episodio o una stagione: release dalle più pertinenti (prima quelle accettate, poi l'ordinamento di Sonarr stesso), ordinabili per colonna, con la stagione o gli episodi che coprono e la numerazione TVDB quando differisce.
- **Rinomina file**: nomi attuali e nuovi, da selezionare.
- **Gestisci file**: stagione ed episodio (riassegnare un file), qualità, lingue, gruppo, tipo di release e flag dell'indexer, modificabili riga per riga o per una selezione; su mobile, ogni file è una scheda con i suoi campi sotto i nomi delle colonne.
- **Modifica**: monitoraggio, nuove stagioni, cartelle per stagione, profilo, tipo, percorso (con un browser delle cartelle del server Sonarr) e tag.
- **Cronologia**, **aggiorna e analizza**, **elimina** (con o senza file).
- **Consigli** e **Simili** (quando TMDB è configurato): due righe di serie TMDB, con quelle già presenti in una libreria contrassegnate. Una serie che possiedi apre la sua pagina Hubarr; un'altra apre la sua pagina TMDB, da cui puoi aggiungerla.

## Pagine dell'istanza

Su un computer, le schede in cima a ogni pagina portano alle altre pagine. Su mobile, un controllo segmentato sotto il titolo dà accesso a **Serie TV**, **In arrivo**, **Coda** e **Server** (mancanti, cronologia, altre pagine e comandi dell'istanza), e il pulsante flottante **+** aggiunge una serie.

| Pagina     | Contenuto                                                                                           |
| ---------- | --------------------------------------------------------------------------------------------------- |
| Cronologia | Eventi di Sonarr (acquisiti, importati, eliminati, rinominati, falliti)                             |
| Blocklist  | Release bloccate, rimozione singola o di gruppo                                                     |
| Mancanti   | Episodi monitorati senza file, con il poster della serie; ricerca uno per uno o di tutti i mancanti |
| Cutoff     | Episodi sotto il cutoff di qualità del loro profilo, con il poster della serie e la qualità attuale |
| Sistema    | Versione, salute, spazio su disco, client di download, indexer, log recenti                         |

Cronologia e blocklist mostrano prima le voci più recenti; un clic su un'intestazione (data, serie e, per la blocklist, fonte) ordina per quella colonna, un secondo clic inverte l'ordine, e il campo di ricerca filtra per titolo della serie. Il cutoff può essere filtrato per titolo della serie e profilo qualità. Questi criteri restano nell'indirizzo della pagina.

Ogni pagina ha il titolo e il conteggio a sinistra e il campo di ricerca e le azioni a destra. Mancanti e cutoff elencano un episodio per riga in una scheda arrotondata (poster, serie, poi codice dell'episodio, titolo, data di messa in onda e qualità). Cronologia e blocklist sono tabelle su un computer e una voce per riga su mobile, senza scorrimento laterale.

## Risoluzione dei problemi

- **"Impossibile raggiungere Sonarr"**: l'URL non è raggiungibile dal container di Hubarr, o Sonarr è fermo. Il banner della pagina indica la causa; **Riprova** ripete la verifica.
- **Aggiunta rifiutata**: il messaggio di Sonarr viene mostrato così com'è (serie già aggiunta, cartella non trovata…).
- **Importazione impossibile**: **Gestisci l'importazione** elenca i motivi di Sonarr per ogni file (episodio non riconosciuto, file già presente…); correggi la serie, la stagione o gli episodi del file, o rinominalo, e importa di nuovo.
- **Libreria grande**: l'elenco è in cache e aggiornato in background; una modifica fatta in Hubarr appare subito, una modifica fatta in Sonarr entro un minuto.

## Amministrazione

Le impostazioni dell'istanza (qualità, indexer, client, nomenclatura, backup…) si aprono da **Impostazioni → Servizi → Sonarr**, icona **Impostazioni** dell'istanza: vedi [Amministrazione di Radarr e Sonarr](./amministrazione-arr.md).
