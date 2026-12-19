# Attività

La pagina **Attività** (`/activite`) riunisce tutto ciò che riportano i tuoi media server: [Tracearr](./tracearr.md), [Tautulli](./tautulli.md), [Plex](./plex.md), [Emby](./emby.md) e [Jellyfin](./jellyfin.md). Ha una sola voce nel menu, nel dock e nella pagina **Altro**, mostrata non appena uno di questi servizi è configurato e visibile nel menu. Il suo badge conta gli stream in corso. Mostra anche le tue statistiche di lettura su [BookOrbit](./bookorbit.md#statistiche-di-lettura) e le tue statistiche di ascolto su [Audiobookshelf](./audiobookshelf.md#statistiche-di-ascolto), nelle schede **Il mio BookOrbit** e **Il mio Audiobookshelf**.

## Una pagina, dati uniti

La pagina ha delle schede, in alto su computer e in una riga sotto il titolo su telefono. Le prime quattro schede uniscono tutte le fonti che il tuo account può leggere:

- **Riepilogo** (`/activite`): sei riquadri (riproduzioni, tempo di visione e spettatori di oggi, riproduzioni e spettatori degli ultimi 30 giorni, poi gli avvisi di Tracearr su 7 giorni, oppure gli stream in corso senza Tracearr), gli stream in corso con **Vedi tutto**, il riepilogo delle visioni su una **settimana**, un **mese** o un **anno** (tempo di visione, riproduzioni, spettatori, quota transcodificata, spettatori più attivi, film, serie e client) e le ultime riproduzioni con **Vedi tutto**.
- **In riproduzione** (`/activite/en-cours`): una scheda per stream, aggiornata ogni 10 secondi, poi le ultime aggiunte di ogni media server (e le librerie di Plex).
- **Statistiche** (`/activite/statistiques`): su una settimana, un mese o un anno, per tutti gli spettatori o per uno di loro. Sei riquadri (riproduzioni, tempo di visione, spettatori, quota transcodificata, picco di stream simultanei, giorno più attivo), poi le riproduzioni per giorno (per settimana su un anno), per ora, per giorno della settimana, per piattaforma, il picco giornaliero di stream simultanei, le riproduzioni per spettatore, la ripartizione tra Direct Play, Direct Stream e transcodifica, e gli spettatori, film, serie e client più attivi.
- **Cronologia** (`/activite/historique`): ogni riproduzione, dalla più recente, 25 alla volta con **Carica altro**. Una riproduzione apre i suoi dettagli: spettatore (un link al suo profilo Tracearr quando Tracearr lo conosce), fonti, server, player e dispositivo, inizio e fine, tempo visto sulla durata, avanzamento, **Visto**, qualità, modalità di riproduzione e bitrate quando una fonte li fornisce; **Apri il titolo** apre la sua anteprima rapida.

Le altre schede appartengono a una sola applicazione e compaiono solo quando questa è presente:

- **Il mio Plex**, **Il mio Emby**, **Il mio Jellyfin**: il tuo avanzamento di visione su ciascun server (vedi [Plex](./plex.md#il-mio-plex)).
- **Il mio BookOrbit** (`/activite/mon-bookorbit`): le tue statistiche di lettura su BookOrbit, attuali e degli ultimi 12 mesi o dell'anno che scegli, i tuoi libri in corso, il seguito delle tue serie e la tua cronologia di lettura, lette con la chiave API personale del tuo profilo (vedi [BookOrbit](./bookorbit.md#statistiche-di-lettura)). Se è l'unica scheda, la pagina mostra solo quella.
- **Il mio Audiobookshelf** (`/activite/mon-audiobookshelf`): le tue statistiche di ascolto su Audiobookshelf, attuali e degli ultimi 12 mesi o dell'anno che scegli, i tuoi libri in corso e i libri che hai finito, lette con la chiave API personale del tuo profilo (vedi [Audiobookshelf](./audiobookshelf.md#statistiche-di-ascolto)). Se è l'unica scheda, la pagina mostra solo quella.
- **Utenti**: gli utenti di Tracearr, con il loro profilo, poi l'avanzamento di visione di ogni utente di Plex, Emby e Jellyfin, per gli account con accesso in **Scrittura** a quella fonte.
- **Confronto**: il confronto tra utenti di Tracearr (vedi [Tracearr](./tracearr.md#confronto)).
- **Tautulli**: le statistiche dettagliate, i grafici, la cronologia, le librerie e gli utenti di Tautulli (vedi [Tautulli](./tautulli.md#la-scheda-tautulli)).

## Filtrare per server

Quando le fonti conoscono più di un server, un selettore **Tutti · Plex · Emby…** in alto a destra (sotto il titolo su telefono) limita le quattro schede unite a un solo server; la scelta ti segue da una scheda all'altra. I server vengono riconosciuti dal nome: il server che Tracearr chiama "Soggiorno" e il server Plex il cui nome è "Soggiorno" sono lo stesso.

## Come vengono unite le riproduzioni

La stessa riproduzione viene spesso segnalata più volte: Tracearr, Tautulli e Plex vedono tutti un film guardato su Plex. Hubarr la mostra una sola volta, con ogni fonte che l'ha vista come un pallino (e **3 fonti** sulla riga). Due riproduzioni sono la stessa quando:

- riguardano lo stesso titolo (film, oppure serie ed episodio);
- provengono dallo stesso server, quando entrambe le fonti lo indicano;
- i loro orari si sovrappongono, con una tolleranza di 10 minuti (Plex data solo la fine di una riproduzione: il suo inizio viene stimato dalla durata del titolo);
- lo spettatore ha lo stesso nome (maiuscole ignorate); quando i nomi differiscono, le riproduzioni vengono unite solo se non c'è un altro candidato.

Due riproduzioni della stessa fonte non vengono mai unite. La riproduzione unita prende ogni campo dalla fonte più ricca: Tracearr, poi Tautulli, poi Plex, poi Emby e Jellyfin.

Gli stream in corso vengono uniti allo stesso modo. Solo Tracearr può **interrompere uno stream**: il pulsante compare, per gli account autorizzati a scrivere su Tracearr, su uno stream che Tracearr vede.

## Profondità e aggiornamento

Statistiche, riepilogo e cronologia sono calcolati da Hubarr a partire dalla cronologia di ogni fonte negli ultimi **365 giorni**, fino alle ultime **5.000 riproduzioni per fonte** (la pagina lo segnala quando una fonte ne ha di più). La cronologia di ogni fonte viene copiata nel database di Hubarr: la prima visita legge l'intero periodo, poi vengono richieste solo le riproduzioni successive alla più recente (al massimo una volta al minuto), e ogni fonte viene riletta per intero una volta al giorno in background per eliminare le riproduzioni cancellate al suo interno. La cronologia unita viene conservata per un minuto. Una fonte che non risponde mantiene la sua ultima copia; una che non ha mai risposto viene esclusa fino alla lettura successiva, la pagina la nomina e le sue riproduzioni mancano nel frattempo. Giorni e ore seguono il fuso orario del server Hubarr (`TZ`).

Emby e Jellyfin non conservano la cronologia delle riproduzioni senza un plugin: alimentano gli stream in corso, non le statistiche.

## Accesso

Ogni scheda usa solo le fonti che l'account può leggere. Un account con il livello di accesso [**Personale**](./utenti.md#livelli-di-accesso) su Plex, Emby o Jellyfin ha solo la sua scheda **Il mio Plex**, **Il mio Emby** o **Il mio Jellyfin**, qualunque sia il suo accesso a Tracearr e Tautulli, che osservano quei server; le altre schede lo riportano alla prima che può aprire. **Utenti** e i profili utente richiedono l'accesso in **Scrittura**: a Tracearr per i profili di Tracearr, a Plex, Emby o Jellyfin per l'avanzamento degli utenti di quel server; i link a un profilo (statistiche, riepilogo, confronto, dettagli della riproduzione) compaiono solo con questo accesso. **Confronto** richiede solo la lettura di Tracearr. **Il mio BookOrbit** richiede almeno il livello di accesso **Personale** su BookOrbit e una chiave BookOrbit personale salvata nel profilo. Allo stesso modo, **Il mio Audiobookshelf** richiede almeno il livello di accesso **Personale** su Audiobookshelf e una chiave Audiobookshelf personale.

## Indirizzi precedenti

Le vecchie pagine di ogni servizio portano alla scheda corrispondente: `/tracearr…`, `/tautulli…`, `/plex…`, `/emby…`, `/jellyfin…` (compresi `…/moi` e `…/suivi`), così i segnalibri continuano a funzionare.
