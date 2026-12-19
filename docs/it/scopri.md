# Scopri e watchlist

Scopri (`/decouverte`, la scheda **Scopri** della [**Home**](./primo-avvio.md#home)) esplora il catalogo di [TMDB](https://www.themoviedb.org/) e mostra, su ogni locandina, se il titolo è già in una delle tue librerie: un punto e un'etichetta in fondo alla locandina (in libreria, mancante, annunciato, al cinema, parziale, non monitorato, o **Non in libreria**). Sotto la locandina compaiono il titolo, poi l'anno e il voto TMDB.

## Configurare TMDB

1. Crea una chiave API gratuita su [themoviedb.org](https://www.themoviedb.org/settings/api).
2. In Hubarr, apri **Impostazioni → Servizi → TMDb**, incolla la chiave, **Prova**, poi salva.
3. La lingua di titoli e sinossi si imposta in **Impostazioni → Lingue**.

## Home e ricerca

Sotto il campo di ricerca, quattro chip suddividono la home di Scopri; vengono caricate solo le righe del chip mostrato. Il chip resta nell'indirizzo (`/decouverte?onglet=tendances`), quindi può essere salvato nei preferiti e sopravvive a un ricaricamento. Senza chip si apre **Per te**, oppure **Di tendenza** quando Per te non ha ancora nulla da mostrare.

- **Per te**:
  - **Consigliati per te**, per prima: i consigli TMDB degli ultimi 20 titoli che hai guardato, su ogni fonte collegata al tuo account: Tracearr (vedi [Tracearr](./tracearr.md#visto)), e Plex, Emby o Jellyfin quando puoi aprire la tua scheda **Il mio Plex / Il mio Emby / Il mio Jellyfin**. Una serie conta una volta, per quanti episodi tu abbia guardato. I titoli consigliati da più di uno vengono per primi, poi i più popolari; i titoli che hai già guardato vengono esclusi, quelli in una libreria restano, contrassegnati, perché possedere un titolo non significa averlo guardato. Passando sopra una locandina viene indicato perché è proposta (**Perché hai guardato …**). La riga mostra i primi 20; **Vedi tutto** apre la pagina [Consigliati per te](#consigliati-per-te). L'elenco viene calcolato quando lo apri e conservato 3 ore per il tuo account; lo stato in libreria di ogni titolo è sempre aggiornato. Lo stesso elenco è il widget **Consigliati per te** della [dashboard](./dashboard.md#widget-aggiuntivi).
  - **Dalla tua libreria**: consigli basati sulle tue ultime aggiunte.
  - **Per “cartella”**: una riga per cartella radice di ogni istanza Radarr e Sonarr, per esempio **Per “Kids”**, con l'istanza come sottotitolo (“Cartella Film”). Riunisce i consigli TMDB dei titoli aggiunti per ultimi a quella cartella (fino a 20), mette per primi quelli consigliati da più di uno ed esclude i titoli già in una libreria. Le righe vengono calcolate in background e aggiornate ogni 6 ore; un titolo che aggiungi scompare subito da esse.
  - **Visti di recente** (conservati nel browser).
- **Di tendenza**: il **#1 di tendenza questa settimana** in un blocco compatto (locandina, titolo, tipo, anno, voto, sinossi), con **Aggiungi a [istanza]**: la freccia accanto elenca le tue istanze Radarr (o Sonarr), con quella predefinita contrassegnata, e la finestra di aggiunta si apre sull'istanza scelta; **Aggiungi alla watchlist** si trova accanto. Poi le tendenze della settimana, i film e le serie TV popolari, le prossime uscite al cinema, le serie TV attualmente in onda.
- **Più votati**: i film e le serie TV con il voto più alto.
- **Per anno**: **Popolari nel [anno]**, i film o le serie TV più popolari di un anno, scelto nel selettore della riga (anno corrente per impostazione predefinita), con i titoli già in una libreria contrassegnati.

Ogni locandina mostra il suo stato in libreria; un titolo richiesto in Seerr e non ancora in una libreria riporta **Richiesto** (le richieste di Seerr vengono lette al massimo una volta al minuto, e subito dopo un'azione su Seerr da Hubarr). **Vedi tutto**, alla fine di una riga Di tendenza o Più votati, apre l'intero elenco TMDB come griglia (`/decouverte/section/popular-movies`…), con **Carica altro**.

Mentre cerchi, i risultati sostituiscono i chip.

Su computer, le locandine si allineano sulla stessa griglia ovunque in Scopri (otto per riga su uno schermo da 1920 px, sei a 1440 px); una riga che ha **Vedi tutto →** si ferma a una linea, il resto è nella sua pagina. Su mobile, le righe scorrono lateralmente fino ai bordi dello schermo. Le righe non hanno barra di scorrimento: le frecce ai loro bordi le spostano, su computer come su mobile, e ogni freccia scompare alla fine della riga; su uno schermo touch, una riga si può anche scorrere con il dito.

- **Cerca** (premi `/`) ordina i risultati per pertinenza: titolo esatto, titolo che inizia con la ricerca, popolarità; un anno digitato ("dune 1984") sceglie la versione giusta. Corregge gli errori di battitura ("interstelar" → _Interstellar_) e propone "Forse cercavi…" quando trova poco; **Cerca invece** torna alla ricerca esatta. Una persona nota compare per prima quando digiti il suo nome.
- Filtri: tipo (tutti, film, serie TV o **Anime**), genere, voto minimo e ordinamento, accanto al campo di ricerca; su mobile, il pulsante dei filtri li apre in un pannello dal basso, con un badge che conta quelli attivi. Senza testo, i filtri esplorano il catalogo ("Carica altro").
- **Nascondi ciò che ho** non è un filtro di ricerca: mantiene la vista corrente (chip della home o risultati) e rimuove solo i titoli già in una libreria.

## Pagina del titolo

Una locandina apre la pagina del titolo: sinossi, cast, troupe, stagioni, piattaforme di streaming, voto, recensioni, galleria e titoli simili. Il suo indirizzo (`/decouverte?detail=movie/603`) può essere condiviso. Il trailer si apre su YouTube. Come la pagina di un film, mostra lo stato in libreria come badge sul suo banner, il tipo, il voto, la classificazione e i generi su una riga, l'azione principale (**Aggiungi a Radarr**, **Richiedi** o **Vedi in Film**) come pulsante pieno e le altre come pulsanti delineati, le sue sezioni come schede arrotondate e i titoli simili come una riga di locandine.

## Consigliati per te

`/decouverte/recommandations` (**Vedi tutto** sulla riga di Scopri o sul widget della dashboard) mostra tutti i tuoi consigli personali, fino a 100, in una griglia, con il numero di titoli mantenuti. Filtri, su una riga sopra la griglia (su mobile, nel pannello **Filtri**, con il numero di filtri attivi sul suo pulsante):

- **Tipo**: tutti, film o serie TV;
- **Genere**: solo i generi dei titoli consigliati;
- **Anno**: un decennio (“Anni 2020”) o un singolo anno, tra quelli dei consigli;
- **In base a**: uno dei titoli che hai guardato, per mantenere solo ciò che consiglia;
- **Voto**: voto TMDB minimo;
- **Ordina**: **Più pertinenti** (prima i titoli consigliati dal maggior numero di titoli guardati, poi i più popolari: l'ordine della riga), **Più popolari**, **Più votati** o **Più recenti**;
- **Nascondi ciò che ho**: esclude i titoli già in una libreria.

**Reimposta** azzera i filtri. Senza una fonte collegata al tuo account, la pagina spiega come ottenere dei consigli.

## Aggiunta rapida

Gli amministratori aggiungono un titolo a Radarr o Sonarr da una locandina, da una pagina del titolo, da un'anteprima rapida o dalla ricerca globale: istanza di destinazione (quelle che lo hanno già sono segnalate), profilo qualità (quello dell'istanza è preselezionato), cartella radice, poi disponibilità minima e ricerca automatica (film), o tipo di serie, episodi monitorati, cartelle per stagione e ricerca dei mancanti (serie TV).

## Richiedere con Seerr

Quando [Seerr](./seerr.md) è configurato, un account con **Richiesta** (o **Scrittura**) su Seerr ottiene un pulsante **Richiedi** nella pagina di un titolo che non è in nessuna libreria. La finestra mostra con quale utente la richiesta viene inviata a Seerr (vedi [Utente Seerr per le richieste](./utenti.md#utente-seerr-per-le-richieste)) e la quota di quell'utente, poi:

- per un film, invia la richiesta;
- per una serie, elenca le stagioni (speciali esclusi): quelle già disponibili o richieste sono mostrate e non possono essere spuntate, le altre sono spuntate per impostazione predefinita.

Su computer, la locandina di un titolo del genere offre anche **Richiedi** al passaggio del mouse quando l'account non può aggiungerlo direttamente a Radarr o Sonarr.

Le **Opzioni** offrono poi il server Radarr o Sonarr di Seerr (server 4K esclusi; quello predefinito è preselezionato, e la scelta compare solo quando Seerr ne ha più di uno), poi il suo profilo qualità, la cartella radice e i tag, precompilati con i valori predefiniti di quel server: scegliere un altro server carica i suoi. Seerr mantiene queste scelte solo quando l'utente Seerr ha il permesso **Richieste avanzate** (o **Gestisci richieste**): altrimenti la finestra indica che Seerr applica i suoi valori predefiniti. Una richiesta inviata con la chiave API di Seerr (nessun utente collegato) può sempre scegliere. Un permesso modificato in Seerr si applica alla successiva apertura della finestra.

Seerr decide il resto: la richiesta viene approvata subito o attende l'approvazione, a seconda dei permessi dell'utente Seerr. Una quota raggiunta, un titolo già richiesto o un permesso Seerr mancante vengono spiegati nella finestra. La locandina riporta poi **Richiesto**.

## Esplora

TMDB non ha un tipo anime: Hubarr considera anime i titoli del genere Animazione la cui lingua originale è il giapponese, come quando imposta il tipo di una serie su anime prima di aggiungerla a Sonarr.

`/decouverte/explorer` (la scheda **Esplora** della Home) filtra TMDB, da una scheda di filtri (a sinistra su computer), per tipo (film, serie TV, o **Anime** con una scelta serie TV / film), generi, decennio o un **anno** preciso (sceglierne uno azzera l'altro) e ordinamento (popolari, più votati, più recenti, incassi), sotto forma di chip che mostrano una spunta quando selezionati; **Nascondi ciò che ho** rimuove subito dai risultati i titoli già in una libreria. Trova anche una **collezione** o un **attore** per elencarne tutti i titoli.

## Collezioni

`/decouverte/collections` (la scheda **Collezioni** della Home) elenca le collezioni TMDB (saghe) dei tuoi film: **Le tue collezioni**, quelle che contengono più film delle tue librerie Radarr, poi **Collezioni di tendenza**, quelle dei film di tendenza della settimana. Ogni locandina mostra quanti dei suoi film possiedi come badge (**2/3**, verde quando è completa) e sotto il titolo (**2 / 3 film**); un clic apre la collezione con lo stato in libreria di ogni film e l'aggiunta rapida. L'elenco viene aggiornato al massimo ogni ora.

## Stagione anime

`/decouverte/animes` (scheda **Stagione anime** della home, visibile quando il tuo account può leggere un'istanza Sonarr) importa in Sonarr un'intera stagione di anime da [AniList](https://anilist.co). Scegli la stagione (**Inverno**: da gennaio a marzo, **Primavera**: da aprile a giugno, **Estate**: da luglio a settembre, **Autunno**: da ottobre a dicembre, periodo indicato sotto le stagioni), l'anno e, se ce ne sono più di una, l'istanza Sonarr; per impostazione predefinita si apre la stagione in corso, e la scelta resta nell'indirizzo. Sono elencate solo le serie TV, in quattro gruppi:

- **Nuove serie**: abbinate a una serie TVDB e assenti dall'istanza, selezionate per impostazione predefinita. Gli id TVDB, IMDb e TMDB della tabella di corrispondenza [anime-lists](https://github.com/Fribb/anime-lists) sono solo indizi: uno viene tenuto quando la libreria dell'istanza contiene quella serie, o quando la serie TVDB indicata ha un titolo simile o una prima messa in onda a non più di 7 giorni da quella di AniList. Altrimenti una ricerca in Sonarr per titolo (prima in inglese, poi senza numero di stagione né sottotitolo) tiene un risultato con titolo identico o simile e prima messa in onda a non più di 7 giorni.
- **Da verificare**: nessuna corrispondenza sicura. La riga indica quante serie propone Sonarr (o che la ricerca in Sonarr non ha trovato nulla o non è riuscita: riprova più tardi) e resta deselezionata finché non ne scegli una. **Abbinamento manuale**, sotto la riga, apre la finestra della scelta: **Proposte da Sonarr** elenca i candidati di Sonarr con locandina, anno, id TVDB e se sono già in Sonarr; sotto, **Cerca un'altra serie** cerca in **Sonarr** o **TMDB** (se TMDB è configurato e il tuo account può leggerlo), per titolo (quello di AniList, cercato in Sonarr all'apertura quando Sonarr non ha proposto nulla) o per **identificativo TVDB** o **TMDB**, e mostra anche il titolo originale. **Scegli** fa di una serie la scelta della riga (una serie trovata con una ricerca si aggiunge alle proposte), la seleziona e lascia aperta la finestra; la serie scelta è segnata **Scelta** e **Rimuovi** annulla la scelta. Una serie TMDB viene importata tramite il suo id TVDB: quella che non ne ha uno viene mostrata ma non può essere scelta. **Salva**, in fondo alla finestra, memorizza la corrispondenza: nelle anteprime successive l'anime viene abbinato direttamente a quella serie (riga **Nuova** o **Già in Sonarr**, con il badge **Salvata** e **Dimentica**). **Corrispondenze salvate**, accanto ai filtri, le elenca per tutte le stagioni e tutte le istanze Sonarr e permette di dimenticarne una.
- **Già in Sonarr** e **Seguiti** (nuova stagione di una serie che forse segui già): mostrate; le prime non sono mai importate. Un seguito la cui serie d'origine non è in Sonarr può essere selezionato (deselezionato per impostazione predefinita) per aggiungere l'intera serie, con tutte le stagioni monitorate; se la serie d'origine è sconosciuta, sceglila tra i candidati di Sonarr, come per una riga da verificare. **Nascondi ciò che è già in Sonarr**, accanto all'anno, toglie dall'elenco il primo di questi gruppi e i seguiti di serie già seguite (scelta salvata nell'indirizzo). Ogni seguito indica se la sua serie d'origine è in Sonarr (**Serie seguita** o **Serie assente da Sonarr**), quando i suoi id sono noti. Ogni riga ha un pulsante per copiare il titolo dell'anime e un link alla sua pagina AniList. Una serie è riconosciuta come già presente dal suo id TVDB, IMDb o TMDB, anche quando la tabella di corrispondenza fornisce un id TVDB obsoleto.

La scheda **Opzioni di aggiunta** (a destra su computer) imposta il profilo di qualità, la cartella radice e **Cerca subito gli episodi**; le serie vengono aggiunte con il tipo anime. **Importa** (nella barra mobile su smartphone) aggiunge in una volta le righe selezionate; poi un resoconto elenca ogni serie importata con il suo esito (aggiunta, già presente o non riuscita con il motivo) e una notifica lo riassume. Con l'accesso in **Lettura** a Sonarr, la pagina mostra solo l'anteprima.

## Watchlist

La stella di una locandina (mostrata quando il puntatore è sopra la locandina su computer; su mobile, nella scheda del titolo) aggiunge il titolo alla **watchlist**, condivisa da tutti gli utenti. La pagina `/decouverte/watchlist` (la scheda **Watchlist** della Home) la filtra (film, serie TV, testo), la ordina, ti permette di aggiungere una nota e di rimuovere un titolo. Le sue locandine seguono Scopri: stato in libreria come badge, tipo, anno e voto sotto il titolo, poi la nota e i pulsanti **Nota** e **Rimuovi**.

## Ricerca globale

Per gli amministratori, la lente in cima al menu laterale, accanto alla campanella (`Ctrl+K`; su mobile, la lente della dashboard o della pagina **Altro**, a schermo intero) cerca in tutte le tue librerie e poi online tramite Radarr e Sonarr, con lo stato dei sottotitoli quando Bazarr è collegato. Un risultato apre la sua anteprima rapida; un titolo mancante si aggiunge in due clic. Le ricerche recenti sono conservate nel browser.

La ricerca nelle librerie copre film (Radarr), serie TV (Sonarr), artisti (Lidarr) e libri (Chaptarr, trovati anche per autore o serie). Ignora accenti e maiuscole e tollera errori di battitura ("interstelar", "daft punck"), parole in qualsiasi ordine e una parola ancora in corso di digitazione. Un titolo che corrisponde bene (stesso titolo, o che inizia con la tua ricerca) viene mostrato per primo in una scheda **Risultato migliore**. I chip sotto il campo restringono i risultati per **tipo** (Tutti, Film, Serie TV, Musica, Libri: solo i servizi che puoi leggere) e per **stato** (**Disponibile**: file presenti; **Mancante**). Un anno alla fine della ricerca ("dune 2021") filtra su quell'anno e mostra un chip **Anno** che lo rimuove; quando nessun titolo di quell'anno corrisponde, l'anno conta come parte del titolo ("blade runner 2049"). Quando nulla corrisponde, **Forse cercavi…** suggerisce il titolo più vicino delle tue librerie. Un artista o un libro apre la sua pagina.
