# Collegare Radarr

Hubarr gestisce una o più istanze di [Radarr](https://radarr.video) (v4 o v5, API v3): libreria dei film, pagine dei film, ricerche, coda di download e pagine di monitoraggio. Queste schermate sono riservate agli amministratori.

## Aggiungere l'istanza

1. In Radarr, copia la **chiave API** (_Settings → General → Security_).
2. In Hubarr, apri **Impostazioni → Servizi → Radarr** e clicca su **Aggiungi istanza**.
3. Inserisci un **nome** ("Radarr", "Radarr 4K"…), l'**URL** con cui Hubarr lo raggiunge (ad esempio `http://radarr:7878` quando i due container condividono una rete Docker) e la chiave API.
4. **Prova** verifica la connessione; poi salva.
5. Facoltativo: scegli il **profilo qualità predefinito**, proposto ogni volta che aggiungi un film.

L'identificatore URL dell'istanza (slug) compare negli indirizzi: `/medias/<slug>/films`. Con più istanze, ognuna ha la propria riga sotto **Film** nel menu laterale, con il suo quadratino colorato. Il menu laterale mostra anche quanti film contiene ogni istanza, aggiornato ogni cinque minuti dalla cache della libreria (nessuna chiamata in più finché l'elenco è recente).

::: tip Accesso di rete
Hubarr interroga Radarr dal proprio container: `localhost` indica Hubarr stesso. Usa il nome del servizio Docker o l'indirizzo dell'host. Gli indirizzi della tua rete locale sono accettati.
:::

## Libreria

Su un computer, l'intestazione della pagina **Film** mostra il logo di Radarr, **Film** sopra il nome dell'istanza, poi il numero di film, la dimensione della libreria, la versione di Radarr, la cartella radice (**+N** quando ce ne sono diverse), il suo spazio libero e **Attivo** (o **Irraggiungibile**, in rosso); **Aggiungi**, un menu **⋮** (aggiorna tutto, sincronizzazione RSS) e le impostazioni dell'istanza si trovano a destra. Su mobile, il titolo **Film** riporta il numero di film, con pulsanti rotondi per cercare, cambiare la vista, aprire il menu **⋮** (che contiene anche **Modalità selezione**) e le impostazioni. Con più istanze, il selettore accanto a **Film** (un controllo segmentato su mobile) cambia istanza nella stessa pagina. La pagina mostra poi la **coda di download** (comprimibile, aggiornata ogni due secondi) e gli avvisi di Radarr (nessun indexer attivo, problemi di salute, importazioni bloccate). Ogni avviso può essere chiuso con la sua crocetta: resta nascosto su questo dispositivo finché il suo testo non cambia. Gli avvisi sono mostrati solo con accesso in **Scrittura** all'istanza.

- **Chip di stato** (tutti, monitorati, scaricati, mancanti, non monitorati), con i conteggi forniti da Radarr; il conteggio dei mancanti è arancione, il chip selezionato è in negativo. **Cutoff qualità** e **Collezioni** chiudono la riga e aprono quelle pagine dell'istanza. Seguono il campo di ricerca e **Filtri** su uno schermo largo, e stanno su una riga a sé sugli schermi più piccoli e su mobile, dove puoi scorrerli.
- **Ricerca e filtri**: qualità, genere, lingua e ordinamento si trovano in un pannello aperto da **Filtri** (il suo badge conta i filtri attivi; si apre da solo quando un filtro è attivo). Su mobile, il campo di ricerca si apre dal pulsante rotondo di ricerca accanto al titolo, e il pulsante flottante **Filtra · Ordina** sopra il dock apre i filtri (con il numero di filtri attivi). Ogni filtro attivo appare come un chip sotto la barra degli strumenti (**Qualità: Bluray-1080p**…), rimosso dalla sua crocetta; **Cancella tutto** li rimuove insieme. I criteri vengono conservati nell'indirizzo della pagina: un segnalibro riporta la stessa selezione.
- **Lingua mancante**: scegli una lingua (la lingua della tua interfaccia viene per prima) per elencare i film il cui file ne è privo; **Mancante in** sceglie **Né audio né sottotitoli** (il valore predefinito: film da sostituire o da sottotitolare), **Audio** o **Sottotitoli**. Hubarr legge le tracce che Radarr ha trovato in ogni file: lingue audio e sottotitoli incorporati, più i sottotitoli esterni (`.srt`) noti a Bazarr quando copre la tua unica istanza di Radarr. Altrimenti una nota sotto i filtri indica che i sottotitoli esterni non vengono presi in considerazione. I film senza file, i file che Radarr non ha ancora analizzato e, per un criterio audio, i file la cui lingua audio non è impostata vengono esclusi. Il filtro attivo appare come un chip (**Lingua mancante: francese (né audio né sottotitoli)**) e le azioni sul filtro si applicano a esso. Questo filtro è distinto da **Lingua**, che è la lingua della release annunciata da Radarr.
- **Viste**: griglia, muro di poster, elenco dettagliato, tabella o scaffali per stato, scelte dai pulsanti a icona prima di **Modalità selezione** su un computer, o dal pulsante **Visualizzazione** accanto al titolo su mobile. La pagina si apre sulla vista scelta nel tuo **profilo** (per impostazione predefinita, griglia su un computer ed elenco dettagliato su mobile); una vista scelta dal menu vale solo per la visita in corso.
- **Poster**: grandi poster arrotondati (sette per riga su uno schermo da 1920 px, due su mobile), con il badge di stato nell'angolo in alto a sinistra e il pulsante di monitoraggio nell'angolo in alto a destra, poi il titolo e l'anno; su mobile, l'anno è seguito dalla qualità, o da **Mancante** quando non c'è alcun file. La qualità appare anche nel tooltip.
- **Segnalibro** su un poster: monitora o smetti di monitorare il film senza aprirlo.
- **Aggiungi**: cerca un film per titolo. Ogni risultato offre **Visualizza** (la sua pagina TMDB, o la sua pagina Hubarr quando il film è già in Radarr) e **Aggiungi**, che apre il modulo: il film in alto, poi le sue impostazioni in due gruppi, **Libreria** (cartella radice, profilo qualità) e **Monitoraggio** (ricerca automatica). Il risultato dell'aggiunta resta visibile, con **Visualizza** per aprire la pagina del film. **Indietro** torna ai risultati conservando la ricerca; la crocetta chiude la finestra. Dopo l'aggiunta, Hubarr segue la ricerca di Radarr per un minuto. Prima che tu digiti, la finestra suggerisce i film di tendenza della settimana (quando TMDB è configurato): un clic cerca il titolo e apre il suo modulo. Anche il pulsante **Aggiungi** di una pagina TMDB aperta con **Visualizza** porta al modulo.
- **Modalità selezione**: modifica (monitoraggio, profilo, disponibilità, cartella radice), assegna tag, rinomina i file o elimina più film contemporaneamente. Su desktop, Maiusc+clic seleziona un intervallo.
- **Azioni sul filtro**: aggiorna i film filtrati, o cerca i film mancanti del filtro.
- **Aggiorna tutto** e **Sincronizzazione RSS**, seguiti fino al termine.

### Coda di download

La coda ha una propria scheda, **Coda** (`/medias/<slug>/films/file-attente`); resta anche in cima alla libreria, compressa. Nella scheda, il titolo di un film apre la sua pagina, e **Aggiorna l'elenco** chiede a Radarr di ricontrollare i suoi client di download, poi ricarica la coda.

Ogni download mostra il suo avanzamento, il suo stato (in download, importazione in attesa, importazione bloccata…) e i messaggi di Radarr. Ogni riga offre:

- **Pagina della release** (icona a freccia, anche con accesso in **Lettura**): apre la pagina della release sul suo indexer, in una nuova scheda, come la mostra Radarr in _Info URL_; anche su un download bloccato. Assente quando Radarr non la conosce (release manuale, indexer senza pagina, cronologia cancellata);
- **Aggiorna e analizza**: Radarr ricarica le informazioni del film e analizza i suoi file su disco;
- **Gestisci l'importazione** (icona a chiave inglese, in arancione su un'importazione bloccata, un avviso o un errore): la stessa finestra della dashboard, per correggere film, qualità e lingue di ogni file prima di un'importazione manuale, o per rimuovere il download (vedi [Importazioni bloccate](./dashboard#importazioni-bloccate));
- **forza il download** di un elemento in ritardo, e **rimuovilo** (rimuovendolo anche dal client di download, o aggiungendolo alla blocklist).

Non c'è alcuna azione sull'intera coda: ogni download si gestisce sulla propria riga. Quando un film lascia la coda, la libreria viene aggiornata.

## Pagina del film

Cliccando su un film si apre la sua **pagina**. Un banner scuro con un bagliore caldo (uguale nei temi chiaro e scuro, sopra lo sfondo del film quando c'è; una scheda arrotondata su un computer) contiene il pulsante indietro, il percorso di navigazione (**Film / ● istanza / titolo**, su un computer), il poster (cliccalo per vederlo a grandezza piena, chiudilo con la crocetta, un clic o Esc), la pillola di stato (scaricato, mancante, non ancora disponibile, con monitoraggio, qualità e dimensione), il titolo, una riga con durata, classificazione, generi e link (IMDb, TMDB, Plex), i dati chiave (data di uscita, valutazioni, qualità, dimensione): **Uscito** indica l'uscita al cinema o, in mancanza, la prima uscita digitale o fisica; un film non ancora uscito mostra **Previsto** con la prossima data annunciata e il suo tipo (cinema, digitale, fisico), poi le azioni su un computer: **Cerca**, **Ricerca interattiva**, **Monitora** e l'aggiornamento come icona. Seguono le schede, sotto il banner, conservate nell'indirizzo (`?onglet=historique`…) e scorrevoli su mobile:

- **Panoramica**: sinossi e sottotitoli, il file (o, se manca, il motivo e ciò che farà Radarr; la sua riga **Release** rimanda alla pagina della release sull'indexer, letta dalla cronologia del film), gli ultimi eventi della cronologia, il cast come chip con avatar (foto o iniziali, personaggio; **Vedi tutto** oltre 12) e i suggerimenti;
- **File**: dettagli tecnici, contenuti extra, nomenclatura e gestione dei file;
- **Cronologia**: tutti gli eventi come timeline (un pallino colorato per tipo di evento, quanto tempo fa, poi qualità, indexer e client di download in monospazio, e la release), e la blocklist del film;
- **Cast**: cast e troupe;
- **Impostazioni**: il modulo di modifica, i titoli alternativi e l'eliminazione; nascosta con il solo accesso in **Lettura**.

Su mobile, il poster e il titolo condividono il banner, e una barra flottante sostituisce il dock: **Cerca**, poi ricerca interattiva e monitoraggio (pieno quando il film è monitorato) come pulsanti arrotondati, e aggiornamento e modifica (la scheda **Impostazioni**) nel suo menu **⋮**. Nella scheda **Panoramica**, la sinossi occupa tutta la larghezza della pagina, poi **File** e **Cronologia** affiancati su un computer, poi il cast come schede delle persone. Il suo indirizzo, `/medias/<slug>/films/<id>`, può essere condiviso o salvato nei segnalibri; i vecchi indirizzi `?open=<id>` portano ancora lì. Le release si aprono in un pannello, dal basso su mobile.

- **Cerca**: Radarr interroga i suoi indexer; quando non viene acquisito nulla, Hubarr interroga direttamente gli indexer e scarica la migliore release accettata dal profilo.
- **Ricerca interattiva**: tutte le release trovate (fino a 90 secondi), dalle più pertinenti (prima le release accettate, poi l'ordinamento di Radarr stesso: qualità, punteggio dei formati personalizzati, protocollo, priorità dell'indexer, seeder), ordinabili per colonna (un terzo clic su un'intestazione torna alla pertinenza), con il dettaglio del punteggio dei formati personalizzati e i motivi di rifiuto; scarica quella che vuoi.
- **Aggiorna e analizza**, **monitora**, **rimuovi da Radarr**, **elimina il file** o **elimina tutto**.
- **Nomenclatura**: nome attuale e nome atteso da Radarr, rinominato con un clic.
- **Modifica**: monitoraggio, disponibilità minima, profilo, percorso (con un browser delle cartelle del server Radarr) e tag.
- **Gestisci file**: qualità, lingue e gruppo di release di ogni file.
- Cast e troupe (aggiungere ai segnalibri una persona crea un elenco di importazione di Radarr che aggiunge i suoi film), titoli alternativi, cronologia e blocklist del film.
- **Consigli** e **Simili** (quando TMDB è configurato): due righe di titoli TMDB, con quelli già presenti in una libreria contrassegnati. Un film che possiedi apre la sua pagina Hubarr; un altro apre la sua pagina TMDB, da cui puoi aggiungerlo.

## Pagine dell'istanza

Su un computer, le schede in cima a ogni pagina portano alle altre pagine. Su mobile, un controllo segmentato sotto il titolo dà accesso a **Film**, **Mancanti**, **Coda** e **Server**; quest'ultimo raccoglie la cronologia, le altre pagine e i comandi dell'istanza (aggiorna tutto, sincronizzazione RSS, cerca tutti i mancanti). Il pulsante flottante **+** aggiunge un film da qualsiasi pagina dell'istanza.

| Pagina     | Contenuto                                                                           |
| ---------- | ----------------------------------------------------------------------------------- |
| Cronologia | Eventi di Radarr, filtrabili (acquisiti, importati, falliti, eliminati, rinominati) |
| Blocklist  | Release bloccate, rimozione singola o di gruppo                                     |
| Mancanti   | Film monitorati senza file; ricerca uno per uno o di tutti i film mancanti          |
| Cutoff     | Film sotto il cutoff del loro profilo; "Migliora" avvia una nuova ricerca           |
| Collezioni | Collezioni TMDb, monitoraggio, film mancanti da aggiungere                          |
| Sistema    | Versione, salute, spazio su disco, client di download, indexer, log recenti         |

Cronologia e blocklist mostrano prima le voci più recenti; un clic su un'intestazione (data, film e, per la blocklist, fonte e indexer) ordina per quella colonna, un secondo clic inverte l'ordine, e il campo di ricerca filtra per titolo del film. I film mancanti possono essere filtrati per titolo, profilo qualità e stato (uscito, al cinema, annunciato), e ordinati per data di uscita, data di aggiunta, titolo o anno (per impostazione predefinita prima l'uscita più recente); **Cerca tutti i mancanti** copre sempre tutti i film mancanti dell'istanza. Il cutoff può essere filtrato per titolo e profilo qualità, le collezioni per titolo e stato (monitorate, non monitorate, con film mancanti). Questi criteri restano nell'indirizzo della pagina.

Ogni pagina ha il titolo e il conteggio a sinistra e il campo di ricerca e le azioni a destra. Cronologia e blocklist sono tabelle su un computer; su mobile elencano una voce per riga (film ed evento o qualità, poi data e indexer, poi la release), senza scorrimento laterale.

## Risoluzione dei problemi

- **"Impossibile raggiungere Radarr"**: l'URL non è raggiungibile dal container di Hubarr, o Radarr è fermo. Il banner della pagina indica la causa; **Riprova** ripete la verifica.
- **Chiave rifiutata**: il test di connessione lo segnala; copia di nuovo la chiave API.
- **La ricerca interattiva impiega troppo tempo**: alcuni indexer sono lenti; Hubarr rinuncia dopo 90 secondi e lo segnala.
- **Libreria grande**: l'elenco è in cache e aggiornato in background; una modifica fatta in Hubarr appare subito, una modifica fatta in Radarr entro un minuto.

## Amministrazione

Le impostazioni dell'istanza (qualità, indexer, client, nomenclatura, backup…) si aprono da **Impostazioni → Servizi → Radarr**, icona **Impostazioni** dell'istanza: vedi [Amministrazione di Radarr e Sonarr](./amministrazione-arr.md).
