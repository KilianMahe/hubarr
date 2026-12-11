# Download bloccati

Hubarr individua i download che smettono di avanzare e li inserisce nel blocco **Da fare** della [dashboard](./dashboard.md#da-fare), con ciò che ti serve per gestirli.

## Cosa conta come bloccato

Hubarr controlla i client di download e le code di Radarr, Sonarr, Lidarr e Chaptarr ogni 2 minuti, in background:

- **qBittorrent**: un torrent che qBittorrent stesso segnala come bloccato (`stalledDL`);
- **Transmission e Deluge**: un torrent in download, incompleto, senza fonti e senza velocità;
- **Radarr, Sonarr, Lidarr e Chaptarr**: un elemento della coda con un avviso durante il download (per Lidarr, la riga mostra l'artista e l'album; per Chaptarr, l'autore e il libro). Le importazioni bloccate dopo il download restano sulla loro riga in **Da fare** (**Apri la coda**).

Un torrent e l'elemento della coda che lo segue (stesso download) compaiono come una sola riga. Gli errori Usenet sono gestiti da Radarr, Sonarr, Lidarr e Chaptarr stessi (gestione dei download falliti).

Un download diventa **bloccato** dopo **30 minuti** senza avanzamento (regolabile). La prima volta in cui Hubarr lo ha visto viene salvata nel database: il ritardo sopravvive a un riavvio. Una riga scompare da sola non appena il download riprende. Finché un client o un'istanza non risponde, le sue righe restano come erano.

## In Da fare

Ogni riga mostra il download, il suo avanzamento, il client o l'istanza, da quanto tempo è bloccato e, se presente, l'avviso di Radarr, Sonarr, Lidarr o Chaptarr. Il suo menu offre, a seconda dei tuoi diritti:

| Azione                                  | Effetto                                                                                                                                                                                                     | Diritto necessario                                             |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| **Riprova**                             | Chiede al client di contattare di nuovo i tracker (reannounce). Il ritardo riparte da zero.                                                                                                                 | Scrittura sul client torrent                                   |
| **Rimuovi, metti in blocklist e cerca** | Per un download seguito da Radarr, Sonarr, Lidarr o Chaptarr: lo rimuove dal client, mette la release in blocklist e avvia una nuova ricerca. Viene prima chiesta una conferma (il focus è su **Annulla**). | Scrittura sull'istanza di Radarr, Sonarr o Lidarr, su Chaptarr |
| **Ignora**                              | Nasconde la riga finché il download non è più bloccato.                                                                                                                                                     | Uno dei due diritti precedenti                                 |

Un account vede solo le righe dei client o delle istanze che può leggere.

## Impostazioni

**Impostazioni → Automazione → Download bloccati** (amministratori):

| Impostazione                    | Predefinito | Uso                                                                                                                                                                                              |
| ------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Bloccato dopo**               | 30 min      | Tempo senza avanzamento prima che il download venga segnalato (da 1 a 1.440 minuti).                                                                                                             |
| **Sostituisci automaticamente** | disattivato | Per un download seguito da Radarr, Sonarr, Lidarr o Chaptarr: rimuove, mette in blocklist e cerca di nuovo da solo, dopo il ritardo aggiuntivo. Ogni sostituzione viene registrata e notificata. |
| **Ritardo aggiuntivo**          | 60 min      | Tempo lasciato dopo la segnalazione prima della sostituzione automatica (da 15 a 1.440 minuti).                                                                                                  |

**Verifica ora** esegue subito un controllo.

## Notifiche

Con le [notifiche](./notifiche.md) configurate, un download viene segnalato una volta quando diventa bloccato (**Download bloccato**), e ogni sostituzione automatica viene inviata come **Azione automatica**.
