# Notifiche

Hubarr può inviare i suoi eventi a uno o più **canali**:

- [ntfy](https://ntfy.sh): l'app ntfy (Android, iOS, web, desktop) li mostra sul tuo telefono o computer, tramite il servizio pubblico `ntfy.sh` o il tuo server;
- **Discord**: un messaggio in un canale del tuo server, tramite un webhook;
- [Pushover](https://pushover.net): l'app Pushover (Android, iOS, desktop);
- **Webhook**: una richiesta JSON firmata inviata a un tuo indirizzo (domotica, script…).

L'impostazione è globale e riservata agli amministratori: **Impostazioni → Notifiche**. Ogni canale ha i propri eventi e priorità ed è indipendente dagli altri: un'interruzione di Discord non ritarda né impedisce le notifiche ntfy. Ogni account può anche ricevere [notifiche nel browser](#notifiche-nel-browser-web-push), dal proprio profilo.

## Canali

**Aggiungi un canale** propone i quattro tipi. Ogni canale ha un **Nome** (mostrato nell'elenco e nella cronologia) e un interruttore **Attivo**, che sospende l'invio senza perderne la configurazione. L'elenco mostra per ogni canale il tipo, il numero di eventi selezionati e lo stato: **Attivo**, **Disattivato** o **Incompleto** quando manca un campo obbligatorio.

Come per i servizi, i segreti non tornano mai al browser: una volta salvato, il campo resta vuoto con **Salvato, lascia vuoto per mantenerlo**. Non fanno parte dell'esportazione della configurazione.

### ntfy

| Campo                    | Uso                                                                                                                                                                                                                               |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Indirizzo del server** | `https://ntfy.sh` per impostazione predefinita, o l'indirizzo del tuo server ntfy.                                                                                                                                                |
| **Topic**                | Il topic a cui è iscritta la tua app ntfy: lettere, cifre, `-` e `_`, al massimo 64 caratteri. Su `ntfy.sh` chiunque conosca il topic può leggerlo: scegli un nome difficile da indovinare, o proteggilo con un token di accesso. |
| **Autenticazione**       | **Nessuna**, **Token di accesso** (un token ntfy, `tk_…`) o **Nome utente e password**. **Cancella la credenziale salvata** rimuove un token o una password salvati.                                                              |

### Discord

In Discord, apri le impostazioni del canale, poi **Integrations → Webhooks → New Webhook**, e **Copy Webhook URL**. Incollalo in **Indirizzo del webhook**: contiene il token del webhook, quindi Hubarr non lo mostra più una volta salvato.

Ogni notifica è un embed con il titolo, il messaggio, un link alla pagina di Hubarr interessata e un colore che segue la gravità dell'evento (rosso per un servizio irraggiungibile o un avviso TrueNAS, arancione per un download bloccato o un avviso di riproduzione, verde per un servizio di nuovo disponibile o un download completato, blu negli altri casi). Discord non ha priorità. Le menzioni come `@everyone` in un nome non vengono mai attivate.

### Pushover

Crea un'applicazione su [pushover.net](https://pushover.net/apps/build) e inserisci il suo **Token dell'applicazione** (API Token) e la tua **Chiave utente o gruppo** (entrambi 30 lettere e cifre). **Dispositivi** è facoltativo: nomi di dispositivi separati da virgole, o vuoto per tutti. Le priorità seguono la scala di ntfy: **Minima** è silenziosa (Pushover -2), **Bassa** è discreta (-1), **Predefinita** è normale (0), **Alta** e **Urgente** sono alte (1). Hubarr non usa mai la priorità di emergenza di Pushover, che richiede una conferma di lettura.

### Webhook

Per ogni notifica Hubarr invia una richiesta `POST` con un corpo JSON all'**Indirizzo di ricezione**. Hubarr genera il **segreto di firma** quando il canale viene salvato e lo mostra **una sola volta**: copialo in quel momento e conservalo presso il ricevitore. **Rigenera il segreto** ne crea uno nuovo; quello vecchio smette subito di funzionare.

```json
{
  "version": 1,
  "id": "9b2f6c1e-5d1a-4c55-a0e4-0c8f3a7d2b61",
  "event": "service_down",
  "severity": "error",
  "priority": 4,
  "title": "Radarr unreachable",
  "message": "Radarr has not answered for 5 minutes.",
  "url": "https://example.com/hubarr/",
  "image": null,
  "timestamp": "2026-12-01T12:00:00.000Z"
}
```

| Campo       | Contenuto                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`   | Versione del corpo, `1`. Cambia solo se un campo viene rimosso o cambia significato.                                                                                                                                                                                                                                                                                                         |
| `id`        | Identificatore univoco dell'invio, per ignorare un duplicato.                                                                                                                                                                                                                                                                                                                                |
| `event`     | `service_down`, `service_up`, `update_available`, `hubarr_update`, `download_stalled`, `auto_action`, `truenas_alert`, `host_alert`, `gpu_alert`, `seerr_request`, `bookorbit_request`, `bookorbit_request_available`, `download_completed`, `media_imported`, `playback_alert`, `storage_full`, `weekly_digest`, `oidc_pending`, `audible_release` o `test` (pulsante **Invia una prova**). |
| `severity`  | `error`, `warning`, `success` o `info`.                                                                                                                                                                                                                                                                                                                                                      |
| `priority`  | Da `1` (minima) a `5` (urgente), come scelto per l'evento.                                                                                                                                                                                                                                                                                                                                   |
| `url`       | La pagina di Hubarr interessata, o `null` senza indirizzo pubblico.                                                                                                                                                                                                                                                                                                                          |
| `image`     | Immagine pubblica del film, della serie, dell’album o del libro importato (locandina TMDB, copertina) per **Media importato**, o la copertina del libro per **Uscita Audible**, altrimenti `null`.                                                                                                                                                                                           |
| `timestamp` | Ora dell'evento (ISO 8601).                                                                                                                                                                                                                                                                                                                                                                  |
| `link`      | Solo per **Uscita Audible**: `{ "label": "Apri su Audible", "url": "https://www.audible.it/pd/…" }`.                                                                                                                                                                                                                                                                                         |

Intestazioni:

- `X-Hubarr-Event`: l'evento, come nel corpo;
- `X-Hubarr-Timestamp`: ora dell'invio, in secondi Unix;
- `X-Hubarr-Signature`: `sha256=` seguito dall'HMAC-SHA256 esadecimale, con il segreto come chiave, di `<timestamp>.<raw body>`.

#### Verificare una firma

Il ricevitore ricalcola la firma sul **corpo grezzo** (così come ricevuto, prima di qualsiasi parsing JSON), la confronta in tempo costante e rifiuta un timestamp vecchio, che una richiesta riprodotta porterebbe con sé. In Node.js:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

const TOLERANCE_SECONDS = 5 * 60;

export function verifyHubarr(secret, rawBody, headers) {
  const timestamp = headers['x-hubarr-timestamp'];
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return false;
  const expected = `sha256=${createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex')}`;
  const received = String(headers['x-hubarr-signature'] ?? '');
  return (
    received.length === expected.length &&
    timingSafeEqual(Buffer.from(received), Buffer.from(expected))
  );
}
```

In Python:

```python
import hashlib, hmac, time

def verify_hubarr(secret: str, raw_body: bytes, headers) -> bool:
    timestamp = headers.get("X-Hubarr-Timestamp", "")
    if not timestamp.isdigit() or abs(time.time() - int(timestamp)) > 300:
        return False
    digest = hmac.new(secret.encode(), timestamp.encode() + b"." + raw_body, hashlib.sha256)
    expected = "sha256=" + digest.hexdigest()
    return hmac.compare_digest(expected, headers.get("X-Hubarr-Signature", ""))
```

## Invio e nuovi tentativi

Hubarr invia un evento a tutti i canali attivi che lo hanno selezionato, contemporaneamente. Un errore temporaneo (rete, timeout, limite di frequenza, errore del server `5xx`) viene ritentato due volte, dopo 2 secondi e poi dopo 10 secondi; un rifiuto (token errato, webhook eliminato…) no. **Invia una prova** non viene mai ritentato, così che il suo risultato appaia subito.

**Invia una prova** (nell'elenco o nella finestra del canale) invia un messaggio di prova con le impostazioni salvate (le modifiche in corso vengono salvate prima), anche quando il canale o i suoi eventi sono disattivati; il risultato appare subito e nella cronologia.

## Link della notifica

**Indirizzo pubblico di Hubarr** è facoltativo e comune a tutti i canali: l'indirizzo con cui apri Hubarr dall'esterno, prefisso di percorso incluso (ad esempio `https://example.com/hubarr`). Cliccando su una notifica (o sul titolo di un embed Discord, o sul link di un messaggio Pushover) si apre allora la pagina interessata; un webhook lo riceve in `url`.

Il link porta all'elemento stesso ogni volta che Hubarr sa quale sia:

| Evento                                                                             | Pagina aperta                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Media importato                                                                    | La pagina del film, della serie, dell'album o del libro                                                                                                                                                                                                            |
| Azione automatica (importazione automatica)                                        | La pagina del film, della serie, dell'album o del libro importato; **Impostazioni → Automazione → Task** quando un download ne conteneva più di uno                                                                                                                |
| Download completato                                                                | La pagina del film o della serie quando il download proviene da Radarr o Sonarr (categoria del torrent o dell'elemento SABnzbd, trovato nella cronologia dei grab dell'istanza); altrimenti **Download**                                                           |
| Download bloccato, Azione automatica (download bloccato)                           | La pagina del film, della serie, dell'album o del libro seguito dall'elemento della coda; altrimenti **Download**                                                                                                                                                  |
| Avviso di riproduzione                                                             | **Attività → In riproduzione**                                                                                                                                                                                                                                     |
| Nuova richiesta Seerr                                                              | Le richieste Seerr (in attesa per prime, con i pulsanti di approvazione)                                                                                                                                                                                           |
| Nuova richiesta di libro, Libro richiesto disponibile (BookOrbit)                  | **Richieste → BookOrbit**                                                                                                                                                                                                                                          |
| Servizio irraggiungibile, Servizio di nuovo disponibile, Aggiornamento disponibile | **Monitoraggio**, che mostra lo stato, la cronologia e l'aggiornamento di ogni servizio                                                                                                                                                                            |
| Spazio di archiviazione quasi pieno                                                | **Monitoraggio**                                                                                                                                                                                                                                                   |
| Altri eventi                                                                       | La loro pagina: **TrueNAS**, **Host**, **Audible**, **Riepilogo settimanale**, **Informazioni** (nuova versione di Hubarr), **Impostazioni → Utenti** (account in attesa di approvazione), **Impostazioni → Automazione → Lingue automatiche** (azione automatica) |

Aperto senza sessione (telefono non connesso, sessione scaduta), il link passa dalla schermata di accesso e poi apre la pagina richiesta, qualunque sia il metodo di accesso (password, Plex, Emby, Jellyfin o accesso unico).

## Eventi

Nella scheda **Eventi** di ogni canale, ogni tipo di evento è selezionato o meno, con la sua priorità (da **Minima** a **Urgente**; Discord non ne ha). Lo stesso evento (stesso servizio, stesso download…) non viene inviato di continuo a un canale: viene inviato di nuovo solo dopo il suo intervallo di ripetizione, anche se nel frattempo Hubarr si riavvia. Un canale aggiunto in seguito riceve comunque gli eventi già inviati altrove.

| Evento                                  | Predefinito              | Intervallo di ripetizione  |
| --------------------------------------- | ------------------------ | -------------------------- |
| Servizio irraggiungibile                | attivo, alta             | 6 ore                      |
| Servizio di nuovo disponibile           | attivo, predefinita      | 5 minuti                   |
| Aggiornamento disponibile               | attivo, bassa            | una volta per versione     |
| Nuova versione di Hubarr                | attivo, predefinita      | una volta per versione     |
| Download bloccato                       | attivo, predefinita      | 12 ore                     |
| Azione automatica                       | attivo, predefinita      | 5 minuti                   |
| Avviso TrueNAS                          | attivo, alta             | 6 ore                      |
| Avviso host                             | attivo, alta             | 6 ore                      |
| Avviso scheda grafica                   | attivo, alta             | 6 ore                      |
| Nuova richiesta Seerr                   | disattivato, predefinita | una volta per richiesta    |
| Nuova richiesta di libro (BookOrbit)    | disattivato, predefinita | una volta per richiesta    |
| Libro richiesto disponibile (BookOrbit) | disattivato, bassa       | una volta per richiesta    |
| Download completato                     | disattivato, bassa       | una volta per download     |
| Media importato                         | disattivato, bassa       | una volta per importazione |
| Avviso di riproduzione                  | attivo, predefinita      | 1 ora                      |
| Spazio di archiviazione quasi pieno     | attivo, alta             | 1 settimana per volume     |
| Riepilogo settimanale                   | disattivato, bassa       | una volta a settimana      |
| Account in attesa di approvazione       | attivo, predefinita      | una volta per account      |

Gli eventi sono prodotti dalle funzioni che li sorvegliano, man mano che diventano disponibili: il [monitoraggio dei servizi](./monitoraggio.md) invia **Servizio irraggiungibile** (dopo il ritardo di avviso impostato in **Impostazioni → Automazione → Monitoraggio**, 5 minuti per impostazione predefinita), **Servizio di nuovo disponibile** e **Aggiornamento disponibile**, e **Nuova versione di Hubarr** quando viene pubblicata una nuova versione di Hubarr ([Avviso di nuova versione](./primo-avvio.md#avviso-di-nuova-versione)); i [download bloccati](./download-bloccati.md) inviano **Download bloccato** e, per le sostituzioni automatiche, **Azione automatica**; l'importazione automatica dei download di Radarr e Sonarr invia **Azione automatica**; i client di download (qBittorrent, Transmission, Deluge, SABnzbd, NZBGet) inviano **Download completato** quando un download raggiunge il 100 %, con un controllo ogni 2 minuti; [Seerr](./seerr.md) invia **Nuova richiesta Seerr** per ogni nuova richiesta, con un controllo ogni 2 minuti; [BookOrbit](./bookorbit.md#richieste-di-libri) invia **Nuova richiesta di libro (BookOrbit)** per ogni nuova richiesta in attesa e **Libro richiesto disponibile (BookOrbit)** quando una richiesta arriva nella libreria, con un controllo ogni 2 minuti; [TrueNAS](./truenas.md) invia **Avviso TrueNAS** (pool non integro, avviso critico, CPU o memoria oltre la soglia); la pagina [Host](./host.md) invia **Avviso host** (CPU, memoria o temperatura oltre la soglia, volume quasi pieno); la pagina [Scheda grafica](./gpu-dashboard.md) invia **Avviso scheda grafica** (temperatura oltre la soglia); gli [avvisi di riproduzione](./avvisi-di-riproduzione.md) inviano **Avviso di riproduzione** (troppe transcodifiche, banda superata, file 4K transcodificato); la [previsione dello spazio](./monitoraggio.md#previsione-dello-spazio) invia **Spazio di archiviazione quasi pieno** quando un disco o un pool sarà pieno prima della soglia di avviso dello spazio (30 giorni per impostazione predefinita); il [riepilogo settimanale](./riepilogo-settimanale.md) invia **Riepilogo settimanale** una volta a settimana, nel giorno e all'ora impostati nella scheda **Riepilogo settimanale** di **Impostazioni → Notifiche** (lunedì, 9:00 per impostazione predefinita); il [single sign-on](./utenti.md#approvare-gli-account) invia **Account in attesa di approvazione** quando una persona sconosciuta accede tramite il provider OpenID Connect. La pagina [Audible](./audible.md) invia **Uscita Audible** per le serie e i libri seguiti da ogni account (solo gli elementi seguiti dagli amministratori arrivano ai canali).

Per questi eventi Hubarr ricorda ciò che ha già visto: il primo controllo di un client, di Seerr o di BookOrbit registra solo la situazione attuale, nulla del passato viene inviato, e dopo un riavvio le richieste e i download completati mentre Hubarr era fermo vengono inviati una volta, senza una raffica di eventi vecchi. Un torrent aggiunto su dati già presenti (cross-seed, ad esempio) non è un download completato. Finché un client, Seerr o BookOrbit è irraggiungibile non viene inviato nulla e non viene dimenticato nulla.

## Importazioni

**Media importato** segnala che Radarr, Sonarr, Lidarr o Chaptarr ha importato un film, un episodio, un album o un libro, controllato ogni 2 minuti. Si imposta su due livelli, che si sommano (un’importazione viene inviata una sola volta per canale e per dispositivo):

- **Per istanza**: una volta selezionato l’evento su un canale (**Impostazioni → Notifiche**, scheda **Eventi**) o su un dispositivo (**Profilo → Notifiche**), sotto compare l’elenco **Istanze delle importazioni**: viene inviata ogni importazione delle istanze selezionate. Un nuovo canale o dispositivo parte con tutte le istanze selezionate.
- **Per elemento**: il pulsante a campana **Avvisami delle uscite** nella pagina di un film, una serie, un artista, un album o un libro segue solo quell’elemento, per il tuo account: il film appena disponibile, ogni nuovo episodio della serie, ogni nuovo album dell’artista, l’album o il libro appena importato. Sul telefono, il pulsante è nel menu **Altro** della barra delle azioni. L’invio avviene su tutti i tuoi dispositivi iscritti, anche se l’evento o l’istanza non vi sono selezionati: attiva prima le notifiche di un dispositivo (**Profilo → Notifiche**). **Non avvisarmi più**, sullo stesso pulsante o nella scheda **Elementi seguiti** del profilo, lo interrompe. Gli elementi seguiti da un amministratore vengono inviati anche ai canali che hanno selezionato **Media importato**.

Gli episodi di uno stesso download (una stagione completa) danno una sola notifica («Nuovi episodi: Severance», «3 episodi, stagione 2»), e così le tracce di un album: una notifica per album. Anche i miglioramenti di qualità vengono notificati, indicati come tali. Il messaggio riporta la qualità e l’istanza, e un clic apre la pagina dell’elemento. ntfy, Discord e i webhook mostrano anche la locandina o la copertina: un’immagine pubblica (TMDB…), mai l’indirizzo dei tuoi servizi.

Come per i download, il primo controllo di un’istanza registra solo lo stato; dopo un riavvio, le importazioni avvenute mentre Hubarr era fermo vengono inviate una volta (quelle delle ultime 24 ore). Un account riceve solo le importazioni delle istanze che può leggere. Un elemento seguito la cui istanza è stata eliminata, o che è stato rimosso dalla sua istanza, viene dimenticato automaticamente (controllo una volta al giorno).

## Notifiche nel browser (web push)

Oltre ai canali, **ogni account** può ricevere notifiche direttamente nel browser, su un computer o un telefono, anche quando Hubarr è chiuso: **Profilo → Notifiche → Attiva su questo dispositivo**. Il browser chiede l'autorizzazione, poi il dispositivo appare con il proprio elenco di eventi da selezionare. **Invia una prova** verifica che funzioni; **Disattiva** annulla l'iscrizione. Gli altri dispositivi iscritti dell'account sono elencati sotto, ciascuno con un pulsante per annullarne l'iscrizione (un telefono perso, un vecchio browser). Anche l'uscita (**Esci**) annulla l'iscrizione del dispositivo, così che la persona successiva che usa un computer condiviso non riceva le tue notifiche; riattivale dopo aver effettuato di nuovo l'accesso.

Un account riceve solo gli eventi consentiti dai suoi accessi, verificati di nuovo a ogni invio (un accesso rimosso interrompe subito le notifiche corrispondenti):

| Evento                                                        | Chi può riceverlo                                                      |
| ------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Servizio irraggiungibile, di nuovo disponibile, aggiornamento | amministratori                                                         |
| Azione automatica, avviso di riproduzione                     | amministratori                                                         |
| Spazio di archiviazione quasi pieno, riepilogo settimanale    | amministratori                                                         |
| Avviso host                                                   | amministratori                                                         |
| Avviso scheda grafica                                         | amministratori                                                         |
| Download bloccato, download completato                        | accesso ad almeno un client di download                                |
| Media importato                                               | accesso in **lettura** all’istanza (Radarr, Sonarr, Lidarr o Chaptarr) |
| Avviso TrueNAS                                                | accesso a TrueNAS                                                      |
| Nuova richiesta Seerr                                         | accesso in **Scrittura** a Seerr (chi approva le richieste)            |
| Nuova richiesta di libro (BookOrbit)                          | accesso in **Scrittura** a BookOrbit (chi approva le richieste)        |
| Libro richiesto disponibile (BookOrbit)                       | accesso a BookOrbit                                                    |
| Uscita Audible                                                | accesso ad Audible (elementi seguiti dall'account stesso)              |

Requisiti:

- Hubarr deve essere aperto in **HTTPS** (o su `localhost`): i browser rifiutano le notifiche su un indirizzo `http` semplice. Dietro un [reverse proxy](./reverse-proxy.md), usa il suo indirizzo HTTPS.
- Su **iPhone e iPad** (iOS 16.4 o successivo), prima [aggiungi Hubarr alla schermata Home](./app-mobile.md), poi attiva le notifiche dall'app installata.
- Hubarr deve raggiungere il servizio push del browser (Google per Chrome, Edge e Android, Mozilla per Firefox, Apple per Safari) in HTTPS. Il messaggio è cifrato end-to-end per il browser: il servizio push non può leggerlo. Sono accettati solo servizi push su Internet pubblico: un'iscrizione che punta a un indirizzo della rete locale viene rifiutata.

Lo stesso evento non viene ripetuto entro il suo intervallo, come per i canali. Cliccando su una notifica si apre la pagina di Hubarr interessata (non serve un indirizzo pubblico). La cronologia di **Impostazioni → Notifiche** mostra una riga **Web push** per invio, riuscita quando almeno un dispositivo l'ha ricevuta; un dispositivo la cui iscrizione è scaduta o è stata revocata dal browser viene rimosso automaticamente. Hubarr conserva fino a 10 dispositivi per account: iscriverne un undicesimo sostituisce il più vecchio.

## Cronologia

**Ultimi invii** elenca le notifiche degli ultimi 30 giorni, dalla più recente: data, evento, canale, titolo e, in caso di errore, il motivo (canale irraggiungibile, token rifiutato, limite di frequenza, errore HTTP…). La cronologia di un canale eliminato resta finché non scade. Le voci più vecchie vengono eliminate automaticamente.
