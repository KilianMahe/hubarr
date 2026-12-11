# Collegare Plex

Hubarr comunica direttamente con il tuo [Plex Media Server](https://www.plex.tv): i suoi stream in corso e la cronologia di riproduzione alimentano la pagina [Attività](./attivita.md), uniti alle altre fonti, e le pagine di film e serie ottengono un link **Apri in Plex**. Plex da solo basta per ciò che è in riproduzione ora e per le statistiche ricavate dalla sua cronologia; Tautulli o Tracearr aggiungono ciò che manca alla cronologia (piattaforme, modalità di riproduzione, stream simultanei).

## Nella pagina Attività

Plex alimenta le schede unificate della pagina [Attività](./attivita.md) (riepilogo, in riproduzione, statistiche, cronologia), per ogni account che può leggere Plex. Il nome del suo server è quello usato dal filtro per server.

- **In riproduzione**: gli stream di Plex, uniti agli stessi stream visti da Tracearr o Tautulli, poi la sua riga **Aggiunti di recente** (gli ultimi 16 film, episodi e stagioni, esclusi musica e foto; fai clic su un elemento per aprirne l'anteprima rapida quando Plex conosce la sua voce TMDB; letta al massimo una volta al minuto) e le sue **Librerie** (numero di elementi e, per le librerie TV, di episodi; aggiornate ogni 5 minuti).

### Il mio Plex

**Il mio Plex** (`/activite/mon-plex`) mostra i tuoi progressi di visione, quando il tuo account Hubarr è [collegato a un account Plex](./utenti.md#account-plex) che ha accesso al server: **Continua a guardare** (film ed episodi che hai iniziato, con una barra di avanzamento) e **Prossimi** (gli episodi successivi delle serie che stai guardando) in righe, poi **Serie in pausa** in una griglia (una riga scorrevole su smartphone): serie che hai iniziato e non finito e che non sono in nessuna delle due righe (Plex mantiene una serie in **Prossimi** mentre la guardi, 16 settimane per impostazione predefinita). Fai clic su un elemento per aprirne l'anteprima rapida. Senza un account collegato, un messaggio lo segnala. Un account con il livello di accesso [**Personale**](./utenti.md#livelli-di-accesso) ha solo questa scheda.

### Utenti

Nella scheda **Utenti** (account con accesso in **Scrittura** a Plex), una sezione **Plex** mostra riproduzioni, tempo di visione e spettatori degli ultimi 30 giorni, poi una scheda per utente Plex (il proprietario e gli utenti con cui il server è condiviso) con le sue riproduzioni e il tempo di visione in 30 giorni, la sua ultima attività (la sua riproduzione più recente nella cronologia) e l'account collegato in Hubarr. L'elenco resta leggero: i progressi di un utente vengono letti solo quando si apre la sua pagina. Una scheda apre la pagina dell'utente (`/activite/utilisateurs/plex/…`), organizzata come la tua: gli stessi dati con i titoli in corso e le serie in pausa, poi i suoi **Continua a guardare**, **Prossimi** e **Serie in pausa**. L'elenco viene aggiornato al massimo ogni 5 minuti, la pagina di un utente ogni minuto.

### Cosa fornisce la cronologia

La cronologia di riproduzione di Plex (film ed episodi; la musica è esclusa) viene letta per gli ultimi 365 giorni, fino alle ultime 5.000 riproduzioni, e copiata nel database di Hubarr: in seguito vengono lette solo le nuove riproduzioni, e la cronologia viene riletta per intero una volta al giorno (vedi [Attività](./attivita.md)). La durata di ogni titolo viene letta una volta, quando la sua riproduzione viene copiata, quindi resta nota anche dopo che il titolo lascia Plex. Plex non registra né la durata di una riproduzione, né la piattaforma, né la modalità di riproduzione: il tempo di visione è stimato dalla durata di ogni titolo guardato, e l'inizio di una riproduzione dalla sua fine e da quella durata. Quando anche Tracearr o Tautulli hanno visto la riproduzione, prevalgono i loro dati. Giorni e ore seguono il fuso orario del server Hubarr (`TZ`).

### Come Hubarr legge i progressi di ogni utente

Plex fornisce solo i progressi dell'account il cui token viene usato. Hubarr usa il token del servizio per il proprietario e, per gli utenti con cui il server è condiviso, il token che plex.tv fornisce al proprietario del server per ciascuno di loro (come fa Tautulli). Questi token restano nella memoria di Hubarr, vengono riletti ogni 15 minuti e non raggiungono mai il browser. Per questo il servizio deve essere configurato con il token del **proprietario**. Gli utenti gestiti di Plex Home senza un account plex.tv non sono elencati.

## Apri in Plex

Nella pagina di un film o di una serie (Radarr, Sonarr), un link **Plex** accanto a IMDb e TMDB apre il titolo nella web app di Plex (`app.plex.tv`), quando è in una delle tue librerie Plex. Hubarr associa i titoli tramite il loro identificativo TMDB, TVDB o IMDb, a partire da un indice delle tue librerie di film e TV letto al massimo ogni 15 minuti: un titolo appena aggiunto a Plex può impiegare qualche minuto per ottenere il suo link. Il link compare solo agli account autorizzati a leggere Plex.

## Visto

I film e gli episodi che hai guardato su Plex vengono contrassegnati in tutto Hubarr, come con [Tracearr](./tracearr.md#visto), una volta che il tuo account Hubarr è [collegato a un account Plex](./utenti.md#account-plex) che ha accesso al server e il tuo account può aprire **Il mio Plex** (accesso **Lettura** o **Personale**):

- un badge **Visto** sui film, nella loro pagina e nella libreria Radarr (schede ed elenco);
- il numero di episodi visti sulle serie (per esempio **7/10 visti**), nella loro pagina e nella libreria Sonarr, per stagione, e un segno **Visto** su ogni episodio;
- nel [calendario](./calendario.md#mese-ed-elenco-del-giorno), le uscite che hai già guardato sono attenuate, con un segno di spunta;
- gli stessi badge sulle righe della dashboard **Di tendenza questa settimana** e **Aggiunti di recente alla tua libreria**.

Plex viene letto con il tuo token per il server (quello del proprietario o quello che plex.tv fornisce per una condivisione), quindi sono solo le tue riproduzioni. [Emby](./emby.md) e [Jellyfin](./jellyfin.md) funzionano allo stesso modo con l'utente che un amministratore ha collegato al tuo account. Con più fonti (Tracearr, Plex, Emby, Jellyfin), un titolo guardato su una qualsiasi di esse conta come visto. I film sono associati tramite l'id TMDB, le serie tramite l'id TVDB o TMDB: un titolo che il server multimediale conosce solo con un altro id non viene contrassegnato. L'elenco di ogni server viene conservato per 5 minuti per account; un server che non risponde viene escluso fino alla lettura successiva, senza nascondere le altre fonti. Hubarr legge soltanto questo stato: non segna mai un titolo come visto o non visto sul server.

## Lingue automatiche

La traccia audio e i sottotitoli che un utente sceglie su un episodio possono essere riportati sugli altri episodi della serie, per ogni utente Plex. Vedi [Lingue automatiche](./lingue-automatiche.md).

## Metadati delle aggiunte recenti

Un elemento aggiunto a Plex in anticipo, prima che i suoi metadati siano pubblicati, mantiene un titolo "TBA", una sinossi vuota o nessuna miniatura finché qualcuno non lo aggiorna a mano. Il task pianificato **Metadati delle aggiunte recenti a Plex** (**Impostazioni → Automazione → Task**, disattivato per impostazione predefinita, ogni giorno a mezzanotte una volta attivato) aggiorna i metadati di ogni film e di ogni episodio aggiunto a Plex dalla sua ultima esecuzione riuscita: solo l'episodio, non la sua stagione o la sua serie, un elemento dopo l'altro per non sovraccaricare Plex. La prima esecuzione copre le ultime 24 ore, e un'esecuzione non risale mai a più di 7 giorni prima. Quando Plex non risponde, l'esecuzione viene mostrata come fallita e la successiva riparte dallo stesso punto. Il task lavora in silenzio: scrive nel log del server e non invia notifiche; **Esegui ora** mostra il numero di elementi aggiornati.

## Episodi ancora TBA

Un episodio che è ancora "TBA" una volta trascorsi i 7 giorni coperti dal task precedente non viene più ripreso. Il task pianificato **Episodi Plex ancora TBA** (**Impostazioni → Automazione → Task**, disattivato per impostazione predefinita, ogni lunedì alle 03:00 una volta attivato) scorre tutti gli episodi delle librerie TV di Plex, qualunque sia la data di messa in onda, e aggiorna i metadati di ciascuno il cui titolo è ancora "TBA" o "TBD" (maiuscole e spazi ignorati): solo l'episodio, uno dopo l'altro per non sovraccaricare Plex. I titoli predefiniti di Plex ("Episode 5") non contano. Il task lavora in silenzio: scrive nel log del server e non invia notifiche; **Esegui ora** mostra il numero di episodi aggiornati.

## Configurare il servizio

### Con il tuo account Plex

1. In Hubarr, apri **Impostazioni → Servizi → Plex** e fai clic su **Accedi con Plex**. Si apre una finestra di Plex: accedi con l'account **proprietario** del server e autorizza Hubarr.
2. Hubarr elenca i server di cui questo account è proprietario (i server solo condivisi con esso sono esclusi: il loro token non dà accesso né alla cronologia, né agli stream, né agli utenti). Scegli il server, poi uno dei suoi indirizzi: prima quelli locali, poi quelli remoti; il relay di Plex è segnalato, perché limita la banda.
3. **Usa questo server** compila l'URL e il token ed esegue la prova; salva.

Hubarr conserva solo il token del server, mai quello del tuo account Plex. Compare in Plex sotto **Authorized Devices**: se rimuovi Hubarr da lì, o se Plex rifiuta il token, la pagina **Attività** ti chiede di accedere di nuovo con Plex dalle impostazioni. Accedere a Hubarr con Plex non sostituisce mai il token del servizio.

### A mano

1. Trova il tuo **token Plex** (`X-Plex-Token`): in Plex Web, apri il menu di un elemento qualsiasi, **Get Info → View XML**; l'indirizzo della pagina che si apre termina con `X-Plex-Token=…`. Usa il token del proprietario del server: gli aggiornamenti di versione vengono segnalati solo al proprietario.
2. In Hubarr, apri **Impostazioni → Servizi → Plex**, inserisci l'**URL** del server (per esempio `http://plex:32400`) e il token.
3. **Prova** verifica la connessione; salva.

Una volta configurato Plex, puoi anche [importare i suoi utenti e permettere loro di accedere con Plex](./utenti.md#account-plex).

Plex fa parte del [monitoraggio](./monitoraggio.md): stato, latenza, versione e aggiornamento proposto dal server.

Le locandine passano da Hubarr e il token resta sul server: il tuo browser non contatta mai direttamente il tuo server Plex.
