# Collegare Jellyfin

Hubarr legge le sessioni del tuo server [Jellyfin](https://jellyfin.org): stream in corso, Direct Play o transcodifica, banda suddivisa tra rete locale e Internet. Compaiono nel widget della dashboard **Attività Jellyfin** e nella pagina [Attività](./attivita.md), unite alle altre fonti. È richiesto Jellyfin 10.9 o successivo.

## Nella pagina Attività

Jellyfin alimenta il tab **In riproduzione** della pagina [Attività](./attivita.md): i suoi stream (locandina, titolo, utente e player, modalità di riproduzione, codec e qualità, avanzamento in minuti, **42 / 112 min**), uniti agli stessi stream visti da Tracearr, poi la sua riga **Aggiunti di recente**: gli ultimi 16 film ed episodi aggiunti a Jellyfin, con da quanto tempo; fai clic su uno per aprirne l'anteprima rapida quando Jellyfin conosce la sua voce TMDB (letta al massimo una volta al minuto). Jellyfin non conserva una cronologia di riproduzione senza un plugin: per statistiche e cronologia, usa [Tracearr](./tracearr.md) o [Tautulli](./tautulli.md).

- **Il mio Jellyfin** (`/activite/mon-jellyfin`): il tuo avanzamento della visione, una volta che un amministratore ha [collegato il tuo account Hubarr a un utente Jellyfin](./utenti.md#utenti-emby-e-jellyfin): **Continua a guardare** (con una barra di avanzamento) e **Prossimi** in righe, poi **Serie in pausa** in una griglia (una riga scorrevole sullo smartphone): serie che hai iniziato e non finito che non sono in nessuna delle due righe. Fai clic su una per aprirne l'anteprima rapida. Senza un account collegato, un messaggio lo segnala. Un account con il livello di accesso [**Personale**](./utenti.md#livelli-di-accesso) ha solo questo tab.
- **Utenti** (account con accesso in **Scrittura** a Jellyfin): una sezione **Jellyfin** con una scheda per ogni utente Jellyfin attivo, la sua ultima attività e l'account Hubarr collegato; una scheda apre la pagina dell'utente (`/activite/utilisateurs/jellyfin/…`), organizzata come la tua, con i suoi titoli in corso e le serie in pausa (letti solo all'apertura della pagina). L'elenco viene aggiornato al massimo ogni 5 minuti, la pagina di un utente ogni minuto.

I tuoi titoli in corso compaiono anche nel widget della dashboard **Continua a guardare**, in una riga Jellyfin. Le librerie di Jellyfin vengono controllate da [File orfani](./file-orfani.md), come Plex ed Emby.

## Visto

Una volta collegato il tuo account a un utente Jellyfin, i film e gli episodi che quell'utente ha visto vengono contrassegnati in tutto Hubarr (libreria, pagine di film e serie, stagioni ed episodi, calendario, righe della dashboard), come per [Plex](./plex.md#visto).

## Configurare il servizio

1. In Jellyfin, crea una **chiave API** (_Dashboard → API Keys_).
2. In Hubarr, apri **Impostazioni → Servizi → Jellyfin**, inserisci l'**URL** (per esempio `http://jellyfin:8096`, con il percorso di base se Jellyfin ne ha uno) e la chiave.
3. **Prova** verifica la connessione; salva.

Hubarr invia la chiave nell'intestazione `Authorization: MediaBrowser Token="…"`, che ogni Jellyfin accetta; la vecchia intestazione `X-Emby-Token` non viene usata. Le locandine passano da Hubarr: il tuo browser non contatta mai Jellyfin direttamente.
