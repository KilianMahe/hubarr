# Calendario

Il calendario (`/calendrier`, la scheda **Calendario** della [**Home**](./primo-avvio.md#home)) riunisce le uscite dei film (cinema, digitale, fisica) di tutte le istanze di Radarr, gli episodi di tutte le istanze di Sonarr, le uscite degli album di tutte le istanze di [Lidarr](./lidarr.md) e le uscite di libri e audiolibri di [Chaptarr](./chaptarr.md), su 90 giorni nel passato e nel futuro. Un film o un episodio seguito da più istanze (1080p e 4K, ad esempio) compare una sola volta, con le istanze che lo seguono e lo stato della più avanzata (scaricato prima di in download, mancante, in arrivo).

## Mese ed elenco del giorno

- La **scheda del mese** non mostra titoli: ogni giorno ha un pallino per ogni tipo presente — **giallo** per i film, **blu** per gli episodi, **verde** per gli album, **rosa** per i libri — e un'etichetta **Nuova stagione** sopra il numero quando quel giorno inizia una stagione, anche su telefono. La griglia resta leggibile anche con centinaia di uscite al mese; i lettori di schermo annunciano i conteggi di ogni giorno. Il numero di oggi è evidenziato; il giorno selezionato è incorniciato. Una legenda sotto la griglia indica i colori.
- Su computer, la scheda del mese (al massimo 640 px) sta a sinistra e l'elenco del giorno occupa il resto della larghezza; su uno schermo più stretto, l'elenco passa sotto la griglia.
- Clicca su un giorno per mostrarne le uscite nell'**elenco del giorno**, a destra su uno schermo grande, sotto la griglia su mobile: una scheda per uscita con una barra del colore del tipo, il poster, il titolo, il tipo di uscita (cinema, digitale, fisica) oppure il codice e il titolo dell'episodio, l'ora e l'istanza (tutte le sue istanze, con i loro segni colorati, quando più istanze la seguono; su mobile, solo i segni; passa sopra un nome per vederne lo stato), e lo stato a destra. Una scheda di album mostra la copertina, il titolo e l'artista; una scheda di libro mostra la copertina, il titolo, l'autore e il formato (libro o audiolibro). Prima vengono i film, poi gli album, poi i libri, poi gli episodi per orario di messa in onda, tutti elencati. Più episodi della stessa serie nello stesso giorno condividono una scheda (intervallo di episodi, come `3x01 – 3x04`, e numero di episodi): cliccala per aprire una scheda per episodio. Il primo episodio di una stagione è contrassegnato come **Prima di stagione**.
- Le uscite che hai già visto (film ed episodi; una scheda di serie quando tutti i suoi episodi sono stati visti) sono attenuate, con un segno di spunta, quando il tuo account è collegato a [Tracearr](./tracearr.md#visto), [Plex](./plex.md#visto), Emby o Jellyfin.
- **Oggi**, **Precedente** e **Avanti** spostano da un mese all'altro. Un indirizzo come `/calendrier?date=2026-11-25` apre direttamente un giorno.
- Cliccando su un'uscita si apre la sua anteprima rapida; un album apre la sua [pagina dell'album](./lidarr.md#pagina-dell-album), un libro la sua [pagina del libro](./chaptarr.md).

## Filtri

- Chip **Tutto · Film · Episodi · Album · Libri**, in alto nella pagina (**Film** quando puoi leggere Radarr, **Episodi** quando puoi leggere Sonarr, **Album** quando è configurata un'istanza di Lidarr, **Libri** quando puoi leggere Chaptarr).
- **Filtri** apre un pannello con gli **stati**, le **istanze** (quando ne hai più di una, Chaptarr compreso; un'uscita seguita da più istanze mostra allora lo stato della più avanzata tra quelle scelte), **Nascondi non monitorati** (un interruttore, attivo per impostazione predefinita) e le **uscite dei film** (cinema, digitale, fisica). Il pulsante mostra il numero di filtri attivi (**Filtri · 1**); **Reimposta** torna ai valori predefiniti. Il browser ricorda i tuoi filtri.
- Su mobile, il pulsante rotondo dei filtri accanto al titolo, con un badge che conta i filtri attivi, apre un pannello inferiore con il tipo, i filtri e l'indirizzo iCal.

Quando un'istanza non risponde, un banner lo segnala senza nascondere le altre. Un servizio che non usi (nessuna istanza attivata) non mostra mai un banner.

## Stati

Ogni uscita mostra il suo **stato di download**, come badge con la sua etichetta su sfondo colorato:

| Colore    | Stato          | Significato                                                                                                                                                                                                                     |
| --------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verde     | Scaricato      | Il file è presente.                                                                                                                                                                                                             |
| Blu       | In download    | Il film, l'episodio, l'album o il libro è nella coda dell'istanza.                                                                                                                                                              |
| Arancione | Mancante       | Uscito (o andato in onda) e monitorato, senza file. Per un film, "uscito" segue la sua disponibilità minima in Radarr: annunciato, al cinema o uscito (uscita digitale o fisica, altrimenti 90 giorni dopo l'uscita al cinema). |
| Blu       | In arrivo      | Monitorato, non ancora uscito.                                                                                                                                                                                                  |
| Grigio    | Non monitorato | Non monitorato e senza file (nascosto per impostazione predefinita).                                                                                                                                                            |

## Abbonamento iCal

Il pulsante **iCal** fornisce l'indirizzo del feed: `https://your-hubarr/calendrier.ics`. Aggiungilo come calendario in abbonamento nella tua app. Il feed copre 30 giorni nel passato e 180 nel futuro, album e libri compresi; ogni evento mantiene lo stesso identificatore tra le istanze, così la tua app lo aggiorna invece di duplicarlo.

::: warning Sessione richiesta
Il feed richiede una sessione di Hubarr: funziona in un browser in cui hai effettuato l'accesso, non ancora nelle app che non inviano il cookie di sessione.
:::
