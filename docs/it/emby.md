# Collegare Emby

Hubarr legge le sessioni del tuo server [Emby](https://emby.media): stream in corso, Direct Play o transcodifica, banda suddivisa tra rete locale e Internet. Compaiono nel widget attività della dashboard e nella pagina [Attività](./attivita.md), uniti alle altre fonti.

## Nella pagina Attività

Emby alimenta la scheda **In riproduzione** della pagina [Attività](./attivita.md): i suoi stream (poster, titolo, utente e player, modalità di riproduzione, codec e qualità, avanzamento in minuti, **42 / 112 min**), uniti agli stessi stream visti da Tracearr, poi la sua riga **Aggiunti di recente**: gli ultimi 16 film ed episodi aggiunti a Emby, con quanto tempo fa; fai clic su uno per aprirne l'anteprima rapida quando Emby conosce la sua voce TMDB (letta al massimo una volta al minuto). Emby non conserva alcuna cronologia di riproduzione senza un plugin: per statistiche e cronologia, usa [Tracearr](./tracearr.md) o [Tautulli](./tautulli.md).

- **Il mio Emby** (`/activite/mon-emby`): i tuoi progressi di visione, una volta che un amministratore ha [collegato il tuo account Hubarr a un utente Emby](./utenti.md#utenti-emby-e-jellyfin): **Continua a guardare** (con una barra di avanzamento) e **Prossimi** in righe, poi **Serie in pausa** in una griglia (una riga scorrevole su smartphone): serie che hai iniziato e non finito e che non sono in nessuna delle due righe. Fai clic su una per aprirne l'anteprima rapida. Senza account collegato, un messaggio lo segnala. Un account con il livello di accesso [**Personale**](./utenti.md#livelli-di-accesso) ha solo questa scheda.
- **Utenti** (account con accesso in **Scrittura** a Emby): una sezione **Emby** con una scheda per ogni utente Emby attivo, la sua ultima attività e l'account Hubarr collegato; una scheda apre la pagina dell'utente (`/activite/utilisateurs/emby/…`), organizzata come la tua, con i suoi titoli in corso e le serie in pausa (letti solo all'apertura della pagina). L'elenco viene aggiornato al massimo ogni 5 minuti, la pagina di un utente ogni minuto.

## Visto

Una volta che il tuo account è collegato a un utente Emby, i film e gli episodi che quell'utente ha visto sono contrassegnati in tutto Hubarr (libreria, pagine di film e serie, stagioni ed episodi, calendario, righe della dashboard), come per [Plex](./plex.md#visto).

## Configurare il servizio

1. In Emby, crea una **chiave API** (_Dashboard → Advanced → API Keys_).
2. In Hubarr, apri **Impostazioni → Servizi → Emby**, inserisci l'**URL** (per esempio `http://emby:8096`) e la chiave. Il prefisso `/emby` viene aggiunto se manca.
3. **Prova** verifica la connessione; salva.

I poster passano da Hubarr: il tuo browser non contatta mai Emby direttamente.
