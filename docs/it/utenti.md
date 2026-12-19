# Utenti e accessi

Hubarr si può condividere: l'amministratore crea gli account e decide, servizio per servizio, cosa può fare ogni persona. Gli account si gestiscono in **Impostazioni → Utenti** (`/admin/settings/users`).

## Ruoli

| Ruolo              | Cosa può fare                                                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Amministratore** | Tutto, su ogni servizio, più le impostazioni di Hubarr (servizi, istanze, utenti, visualizzazione, backup, log)                                      |
| **Utente**         | Solo i servizi che l'amministratore gli apre, in sola lettura o in lettura e scrittura. Dashboard, calendario, ricerca e Scopri mostrano solo quelli |

La procedura guidata crea il primo amministratore. Hubarr ne mantiene sempre almeno uno: un amministratore non può eliminare il proprio account né togliersi il ruolo di amministratore.

## Creare un account

1. Apri **Impostazioni → Utenti** e seleziona **Aggiungi un utente**.
2. Inserisci l'indirizzo e-mail, un nome visualizzato facoltativo e una **password temporanea** (almeno 8 caratteri).
3. Scegli il ruolo. Per un **Utente**, imposta l'accesso a ogni servizio: **Nessuno**, **Lettura** o **Scrittura**, più **Richiesta** per Seerr e **Personale** per Plex, Emby, Jellyfin, BookOrbit e Audiobookshelf. I pulsanti **Tutti:** applicano Nessuno, Lettura o Scrittura a tutte le righe.
4. Seleziona **Crea account**, poi comunica alla persona l'e-mail e la password temporanea. Potrà cambiare la password nel suo profilo.

## Account Plex

Quando [Plex](./plex.md) è configurato, **Impostazioni → Utenti** mostra una scheda **Plex** sotto l'elenco degli account.

### Importare da Plex

**Importa da Plex** elenca il proprietario del server e gli utenti con cui il server Plex è condiviso (letti su plex.tv con il token del servizio Plex). Spunta gli utenti da importare (**Seleziona tutti** spunta ogni riga), poi scegli il ruolo e l'accesso degli account che verranno creati.

| Riga                  | Cosa fa l'importazione                                                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nuovo**             | Crea un account con l'indirizzo e-mail, il nome e l'avatar di Plex, il ruolo e l'accesso scelti e **nessuna password locale**                  |
| **Account esistente** | Un account Hubarr ha lo stesso indirizzo e-mail: viene collegato all'account Plex; il suo ruolo, il suo accesso e la sua password non cambiano |
| **Già importato**     | Aggiorna il nome visualizzato e l'avatar; l'accesso non cambia                                                                                 |

- Un utente gestito di Plex Home non ha indirizzo e-mail: il suo account riceve `plex-<id>@plex.invalid`, che puoi modificare in seguito.
- L'avatar di Plex non sostituisce mai un avatar scelto nel profilo.
- Un account importato mostra **Plex · nome utente** nell'elenco, e **Solo accesso con Plex** finché non ha una password locale. Per consentire anche l'accesso con password, imposta una **Password locale** con **Modifica**.
- Un account collegato a Plex non può cambiare la password nel suo profilo: la imposta un amministratore con **Modifica**.

### Accedere con Plex

Attiva **Accesso con Plex** per aggiungere un pulsante **Accedi con Plex** alla schermata di accesso. Apre una finestra di Plex in cui la persona autorizza Hubarr, poi Hubarr apre la sua sessione. Solo gli account **importati** possono accedere in questo modo, e solo finché il loro account Plex **ha ancora accesso al server Plex**: una condivisione rimossa chiude questa via d'accesso. **Ricordami** si applica come con una password.

Hubarr non conserva il token Plex della persona che accede: legge solo il suo account Plex e i server che può raggiungere, poi lo dimentica. Se il browser blocca la finestra di Plex, un link sotto il pulsante la apre.

## Account Emby e Jellyfin

Quando [Emby](./emby.md) o [Jellyfin](./jellyfin.md) è configurato, **Impostazioni → Utenti** mostra una scheda **Emby** (o **Jellyfin**), che funziona come quella di Plex.

### Importare da Emby o Jellyfin

**Importa da Emby** (**Importa da Jellyfin**) elenca gli utenti **attivi** del server, letti con la chiave API del servizio; un utente disattivato non viene elencato, un amministratore del server è contrassegnato con **Amministratore del server**. Spunta gli utenti da importare, poi scegli il ruolo e l'accesso degli account che verranno creati.

| Riga              | Cosa fa l'importazione                                                                                                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nuovo**         | Crea un account con il nome dell'utente del server, con il ruolo e l'accesso scelti, **nessuna password locale** e l'indirizzo `emby-<id>@emby.invalid` (`jellyfin-<id>@jellyfin.invalid`), che puoi modificare in seguito |
| **Già importato** | L'utente è già collegato a un account (importato, oppure scelto come suo [utente Emby o Jellyfin](#utenti-emby-e-jellyfin)): aggiorna il nome visualizzato; l'accesso non cambia                                           |

Il collegamento è lo stesso dell'**Utente Emby** (**Utente Jellyfin**) dell'account: un account importato è collegato anche per l'avanzamento della visione, e un account che hai collegato a mano può accedere con il server. Un utente del server può essere collegato a **un solo** account Hubarr.

Nell'elenco, un account collegato mostra un chip **Emby** (**Jellyfin**), e **Solo accesso con Emby** finché non ha una password locale.

### Accedere con Emby o Jellyfin

Attiva **Accesso con Emby** (**Accesso con Jellyfin**) per aggiungere il pulsante alla schermata di accesso. Mostra un modulo per il **nome utente e la password del media server**; Hubarr li invia solo al server, non li registra mai nei log, e chiude subito la sessione aperta dal server: non conserva alcun token. Con Jellyfin, **Usa Quick Connect** mostra un codice di sei cifre da inserire in un'app Jellyfin in cui hai già effettuato l'accesso (menu **Quick Connect**); Hubarr apre la sessione una volta approvato il codice, purché Quick Connect sia attivato sul server. Il codice scade dopo 10 minuti.

- Solo gli account **collegati** possono accedere in questo modo, e solo finché il loro utente è **attivo** sul server: un utente disattivato o eliminato non può più accedere.
- Un collegamento apre solo un account che non sia protetto meglio dell'account del media server: un account con una **password Hubarr**, e un amministratore che accede anche con Plex o con il single sign-on, ricevono **Questo account Hubarr è protetto** e accedono nel modo abituale. Un amministratore importato da Emby o Jellyfin, senza altre vie d'accesso, accede comunque in questo modo. Collegare il tuo account a un utente Emby o Jellyfin per l'avanzamento della visione non permette quindi mai a quell'utente di entrarvi.
- Una password errata, un utente senza account Hubarr e un utente disattivato ricevono tutti la stessa risposta, **Accesso rifiutato**: Hubarr non rivela se un nome utente e una password sono validi sul media server.
- I tentativi sono limitati come per l'accesso con password (5 tentativi per nome utente ogni 15 minuti dallo stesso indirizzo).
- **Ricordami** si applica come con una password; **Altri metodi di accesso** torna al modulo con l'e-mail.

## Single sign-on (OpenID Connect)

Hubarr può far accedere le persone con un provider OpenID Connect: [Authentik](https://goauthentik.io/), [Authelia](https://www.authelia.com/), [Keycloak](https://www.keycloak.org/), [Pocket ID](https://pocket-id.org/) o qualsiasi altro. La scheda **Single sign-on (OpenID Connect)** di **Impostazioni → Utenti** lo configura.

### Configurare il provider

1. Nel provider, crea un'applicazione (client) OpenID Connect per Hubarr:
   - **Redirect URI**: l'**URI di reindirizzamento** mostrato nella scheda di Hubarr (pulsante di copia), per esempio `https://hubarr.example.com/api/auth/oidc/callback`;
   - tipo di grant **authorization code**, scope `openid profile email`;
   - un client **confidenziale** con un secret (inviato con `client_secret_basic`, oppure `client_secret_post` se il provider accetta solo quello), oppure un client **pubblico** senza secret: Hubarr usa sempre PKCE (S256);
   - ID token firmati con una chiave asimmetrica (RS256, PS256, ES256, EdDSA…): HS256 non è accettato.
2. In Hubarr, inserisci l'**URL dell'issuer** (Hubarr vi legge `/.well-known/openid-configuration`), il **Client ID** e, per un client confidenziale, il **Client secret**; facoltativamente un **Nome del provider**, mostrato sul pulsante (**SSO** se vuoto).
3. Attiva **Accedi con il provider** e seleziona **Salva**. Hubarr verifica che il provider risponda prima di salvare.

| Provider  | URL dell'issuer                                              |
| --------- | ------------------------------------------------------------ |
| Authentik | `https://authentik.example.com/application/o/<application>/` |
| Authelia  | `https://auth.example.com`                                   |
| Keycloak  | `https://keycloak.example.com/realms/<realm>`                |
| Pocket ID | `https://id.example.com`                                     |

Il secret non viene mai più mostrato: lascia il campo vuoto per mantenerlo, oppure spunta **Cancella il secret salvato**. L'URI di reindirizzamento segue l'indirizzo usato dal browser, [prefisso di percorso](./reverse-proxy.md#sotto-un-percorso-hubarr) compreso; se Hubarr è raggiunto tramite un altro indirizzo, imposta l'**URL pubblico** in [Impostazioni → Notifiche](./notifiche.md), che allora ha la precedenza.

### Accedere con il provider

La schermata di accesso mostra **Accedi con** seguito dal nome del provider (per esempio **Accedi con Authentik**). Apre la pagina del provider nella stessa scheda; una volta che la persona vi ha effettuato l'accesso, torna su Hubarr e la sua sessione si apre. **Ricordami** si applica come con una password. Hubarr trova l'account:

1. tramite l'identificativo della persona presso il provider, una volta collegato l'account;
2. altrimenti tramite un indirizzo e-mail **verificato** (l'`email_verified` del provider): l'account Hubarr con quell'indirizzo viene collegato al provider, con ruolo e accesso invariati, **solo se non è un amministratore e non ha una password locale** (per esempio un account importato da un media server). Un indirizzo che il provider non indica come verificato non collega mai un account;
3. un account amministratore, o un account con una password, non viene mai collegato tramite il suo indirizzo: la schermata di accesso chiede alla persona di accedere prima con la sua password, poi di collegare il suo account dal profilo (vedi sotto);
4. altrimenti la persona vede che la sua richiesta è stata inviata, e l'account **attende l'approvazione**.

### Collegare il tuo account dal profilo

Quando il single sign-on è attivo, la scheda **Single sign-on** del profilo mostra **Collega il mio account Authentik** (con il nome del provider). Il pulsante apre la pagina del provider; una volta che la persona vi ha effettuato l'accesso, torna al suo profilo, che mostra **Account collegato a Authentik**. Da quel momento, **Accedi con Authentik** apre la sua sessione. Un account del provider può essere collegato a un solo account Hubarr; **Collega un altro account Authentik** sostituisce il collegamento.

### Approvare gli account

Una persona sconosciuta che accede crea una richiesta in **In attesa di approvazione**, in cima alla scheda, e gli amministratori ricevono una volta la [notifica](./notifiche.md#eventi) **Account in attesa di approvazione**. La riga mostra il nome e l'indirizzo e-mail inviati dal provider (**indirizzo non verificato** quando non è verificato) e l'ultimo tentativo.

- **Approva** apre il ruolo e l'accesso dell'account da creare, come per un'importazione. L'account non ha **nessuna password locale**, ha l'indirizzo e-mail del provider se nessun account lo usa già (altrimenti `oidc-<id>@oidc.invalid`, che puoi modificare) e il nome del provider.
- **Rifiuta** rimuove la richiesta; un nuovo tentativo di accesso ne crea una nuova.

Un account collegato mostra il nome del provider nell'elenco, e **Solo accesso con Authentik** (con il nome del provider) finché non ha una password locale. Disattivare l'accesso nasconde il pulsante e rifiuta ogni accesso tramite il provider; gli account collegati restano collegati.

## Livelli di accesso

| Livello       | Significato                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nessuno**   | Il servizio non compare: nessuna voce di menu, nessuna scheda nella dashboard, nessuna voce nel calendario, nessun risultato di ricerca. Le sue pagine riportano alla pagina iniziale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Personale** | Plex, Emby e Jellyfin: l'avanzamento della visione dell'account stesso, nel tab **Il mio Plex** (**Il mio Emby**, **Il mio Jellyfin**) della pagina del servizio e nel widget **Continua a guardare**; nulla delle altre pagine del server (stream, aggiunte di recente, librerie, statistiche, cronologia, utenti). BookOrbit: le statistiche di lettura dell'account stesso (tab **Il mio BookOrbit** della pagina Attività), con la chiave BookOrbit personale che salva nel suo profilo; nessuna delle pagine di BookOrbit. Audiobookshelf: le statistiche di ascolto dell'account stesso (tab **Il mio Audiobookshelf** della pagina Attività), con la chiave Audiobookshelf personale che salva nel suo profilo; nessuna delle pagine di Audiobookshelf |
| **Lettura**   | Consultare le pagine del servizio (libreria, coda, cronologia, indexer, richieste…). Le pagine nascondono i pulsanti di azione                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Richiesta** | Solo Seerr: **Lettura**, più la richiesta di film e serie da [Scopri](./scopri.md#richiedere-con-seerr). La pagina di Seerr resta in sola lettura ed elenca solo le proprie richieste                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Scrittura** | Anche agire: aggiungere, modificare, eliminare, avviare una ricerca, approvare una richiesta, mettere in pausa un download…                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

- L'accesso a Radarr e Sonarr si imposta **per istanza**: un utente può, per esempio, scrivere su "Film" e solo leggere "Film 4K".
- La watchlist fa parte di Scopri: modificarla richiede **Scrittura** su TMDB.
- Interrompere uno stream di Tracearr richiede **Scrittura** su Tracearr, così come i profili utente di Tracearr nella pagina [Attività](./attivita.md#accesso); l'avanzamento della visione degli utenti di un media server richiede **Scrittura** su quel server.
- **Personale** su Plex, Emby o Jellyfin prevale: l'account non ha allora alcun accesso a Tracearr o Tautulli, qualunque cosa indichi la loro riga, perché mostrano gli stream di tutti gli utenti di quei server.
- **Scrittura** su Prowlarr gestisce gli indexer (aggiungere, modificare, provare, attivare, eliminare), cerca negli indexer e invia una release a un client di download, e avvia la sincronizzazione delle app; con **Lettura**, il tab **Cerca** è nascosto; gli altri comandi di Prowlarr (backup, controllo degli aggiornamenti…) restano agli amministratori.
- Con **Lettura** su un client di download, i dettagli dei suoi torrent e download Usenet non hanno azioni e i dettagli dei torrent nascondono i tab **Tracker** e **Peer** (gli indirizzi dei tracker contengono la passkey), nella sua pagina e nella pagina **Download**.
- Con **Lettura** su un'istanza Radarr, la pagina **Film** nasconde gli avvisi di Radarr (stato, indexer, importazioni bloccate), e una collezione elenca i suoi film senza il profilo qualità e la cartella radice usati per aggiungere quelli mancanti.
- Con **Lettura** su un'istanza Sonarr, la pagina **Serie** nasconde gli avvisi di Sonarr (stato, importazioni bloccate), e il tab **File** di una serie elenca i suoi file senza le azioni. Con **Lettura** su Radarr o Sonarr, il tab **Impostazioni** di un film o di una serie è nascosto.
- Con **Lettura**, lo stato monitorato di un film, una serie, una stagione o un episodio resta visibile ma non può essere modificato.
- Alcune pagine restano **riservate agli amministratori** qualunque sia l'accesso: le pagine di impostazioni e di sistema di ogni servizio (amministrazione di Radarr/Sonarr, impostazioni e sistema di Prowlarr, utenti, impostazioni e job di Seerr) e tutte le impostazioni di Hubarr. In un tab **Server** di Radarr o Sonarr, la versione del servizio è mostrata solo agli amministratori.

Hubarr verifica ogni richiesta sul server: nascondere un pulsante è solo una comodità, un utente senza il diritto riceve un messaggio "Non consentito".

## Utente Seerr per le richieste

Una richiesta fatta da Scopri viene inviata a Seerr **come l'utente Seerr collegato all'account Hubarr**: si applicano i permessi Seerr, l'approvazione automatica e la quota di quell'utente. Quando Seerr è configurato, **Modifica** mostra **Utente Seerr per le richieste**:

- **Automatico** (predefinito): l'utente Seerr con lo stesso account Plex (account importati), altrimenti con lo stesso indirizzo e-mail. Il campo mostra chi ha trovato.
- Un utente Seerr scelto: sempre questo.

Senza collegamento, la richiesta viene inviata con la sola chiave API di Seerr, come amministratore di Seerr: Seerr la approva allora come una propria richiesta.

## Account Tracearr

Quando Tracearr è configurato, **Modifica** mostra **Account Tracearr**: l'account Tracearr le cui riproduzioni segnano film ed episodi come **Visto** per questo account Hubarr (vedi [Tracearr](./tracearr.md#visto)). Lo sceglie solo un amministratore, e un account Tracearr può essere collegato a un solo account Hubarr, così nessuno può vedere cosa guarda qualcun altro. **Nessuno** lo scollega e dimentica le riproduzioni importate.

## Utenti Emby e Jellyfin

Quando Emby è configurato, **Modifica** mostra **Utente Emby**: l'utente Emby il cui avanzamento della visione compare nel tab **Il mio Emby** della [pagina Emby](./emby.md#nella-pagina-attivita) per questo account (**Nessuno** per impostazione predefinita). Quando Jellyfin è configurato, **Utente Jellyfin** fa lo stesso per la [pagina Jellyfin](./jellyfin.md#nella-pagina-attivita); ogni server ha il proprio collegamento. Lo sceglie solo un amministratore, così nessuno può vedere cosa sta guardando qualcun altro. Lo stesso utente serve anche ad [accedere con Emby o Jellyfin](#accedere-con-emby-o-jellyfin) quando questo è attivato, quindi un utente del server può essere collegato a un solo account. Plex non richiede una scelta del genere: un account importato da Plex o che accede con Plex è già collegato al suo account Plex.

## Modificare o eliminare un account

- **Modifica** cambia l'e-mail, il nome, il ruolo, l'accesso, l'utente Seerr, l'utente Emby e l'utente Jellyfin. Il nuovo accesso si applica subito, senza dover accedere di nuovo.
- Una **nuova password temporanea** chiude le sessioni aperte dell'account.
- **Elimina** rimuove l'account e chiude le sue sessioni. La rimozione di un'istanza Radarr o Sonarr rimuove anche gli accessi concessi su di essa.
