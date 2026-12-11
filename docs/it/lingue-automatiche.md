# Lingue automatiche (Plex)

Plex ricorda la traccia audio e i sottotitoli che ogni utente sceglie, ma episodio per episodio: passare una serie all'inglese con sottotitoli in francese su un episodio lascia i successivi sulle tracce predefinite. Con le **lingue automatiche**, Hubarr applica la stessa scelta agli altri episodi della serie, solo per quell'utente. L'idea viene da [Plex-Auto-Languages](https://github.com/JourneyDocker/Plex-Auto-Languages) (MIT); Hubarr ha una propria implementazione.

Le impostazioni si trovano in **Impostazioni → Automazione → Lingue automatiche** (`/admin/settings/automation/plex-languages`, amministratori). La funzione richiede il servizio [Plex](./plex.md) ed è **disattivata per impostazione predefinita**.

## Come funziona

- **Riproduzione**: quando qualcuno riproduce un episodio, Hubarr legge le tracce scelte con il token Plex di quella persona e imposta le tracce corrispondenti sugli altri episodi della serie. Anche il cambio di tracce durante la riproduzione viene rilevato. Una scelta già applicata non viene applicata di nuovo.
- **Nuovi episodi** (facoltativo, attivo per impostazione predefinita): quando Plex aggiunge un episodio, ogni utente riceve le tracce dell'ultimo episodio della serie che ha visto, se il nuovo episodio rientra nell'intervallo indicato sotto. Gli utenti che non hanno visto la serie non vengono toccati.
- **Utenti**: il proprietario del server e ogni utente con cui il server Plex è condiviso, ciascuno con il proprio token (letto su plex.tv, mai inviato al browser). Le scelte di ogni utente cambiano solo le sue tracce.

Hubarr ascolta gli eventi di Plex tramite una connessione WebSocket. Quando la connessione non è disponibile, controlla invece la riproduzione in corso ogni 30 secondi; i nuovi episodi vengono allora configurati alla riproduzione successiva. Lo stato è mostrato sotto il titolo della sezione: **In ascolto su Plex**, **Connessione a Plex non disponibile** oppure **Fermato**.

## Abbinamento delle tracce

Per ogni episodio, Hubarr sceglie la traccia più vicina a quella scelta:

- **Audio**: stessa lingua; una traccia di audiodescrizione o di commento solo se è ciò che è stato scelto; poi lo stesso codec, la stessa configurazione dei canali e lo stesso titolo ottengono un punteggio più alto. Quando tutti i candidati hanno lo stesso titolo, una traccia stereo scelta preferisce una traccia surround.
- **Sottotitoli**: stessa lingua, sottotitoli forzati se ne sono stati scelti di forzati, SDH (non udenti) se sono stati scelti SDH; poi lo stesso titolo e codec. Con i sottotitoli disattivati, vengono mantenuti solo i sottotitoli forzati nella lingua dell'audio, altrimenti i sottotitoli vengono disattivati.

Un episodio senza traccia corrispondente mantiene le proprie tracce.

## Impostazioni

| Impostazione              | Significato                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Episodi aggiornati        | **Episodi successivi della serie** (predefinito), **Intera stagione** o **Intera serie**                                        |
| Segui anche i sottotitoli | Disattivato: viene riportata solo la traccia audio                                                                              |
| Configura i nuovi episodi | Applica le tracce dell'ultimo episodio visto agli episodi appena aggiunti                                                       |
| Notifica ogni modifica    | Invia una [notifica](./notifiche.md) **Azione automatica** per ogni serie aggiornata (disattivato per impostazione predefinita) |
| Utenti                    | Un interruttore per utente Plex: se disattivato, le sue tracce non vengono mai modificate                                       |

Un account Hubarr collegato a Plex (vedi [Account Plex](./utenti.md#account-plex)) può anche disattivare la funzione per sé in **Profilo → Lingue automatiche**; l'interruttore appare allora disattivato nell'elenco degli utenti.

**Ultime modifiche** elenca le ultime 20 modifiche: serie, utente, tracce scelte, episodio di riferimento, attivazione (riproduzione o nuovo episodio) e numero di episodi modificati.
