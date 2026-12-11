# Avvisi di riproduzione

Hubarr osserva gli stream in corso sui tuoi server multimediali e invia una notifica quando caricano troppo il server o la connessione: troppe transcodifiche contemporaneamente, banda totale troppo alta o un file 4K in transcodifica.

Le impostazioni si trovano in **Impostazioni → Automazione → Avvisi di riproduzione** (`/admin/settings/automation/playback-alerts`, amministratori). Valgono per tutti gli account.

## Fonti

Ogni minuto, finché almeno una regola è attiva, Hubarr legge gli stream di ogni servizio configurato tra [Plex](./plex.md), [Emby](./emby.md), [Jellyfin](./jellyfin.md), [Tautulli](./tautulli.md) e [Tracearr](./tracearr.md). Un servizio che non risponde viene escluso da quella lettura.

Uno stream visto da più fonti viene **contato una sola volta**. Hubarr legge prima i server multimediali (Plex, Emby, Jellyfin), poi Tautulli e Tracearr, e scarta uno stream che corrisponde a uno già contato:

- stessa sessione Plex (Plex e Tautulli);
- oppure stesso titolo (ignorando maiuscole, accenti, punteggiatura e codice dell'episodio) guardato dallo stesso utente o sullo stesso player.

## Regole

| Regola                               | Avviso quando                                                                                            | Predefinito           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------- | --------------------- |
| **Troppe transcodifiche simultanee** | il numero di stream transcodificati supera il limite (da 1 a 50)                                         | disattivata, limite 3 |
| **Banda totale superata**            | il bitrate complessivo degli stream supera il limite (da 1 a 10.000 Mbps)                                | disattivata, 100 Mbps |
| **File 4K transcodificato**          | il video di un file 4K viene transcodificato (la sola conversione di audio o sottotitoli viene ignorata) | disattivata           |

La regola 4K richiede la risoluzione del file sorgente: Plex, Emby e Jellyfin la forniscono sempre; Tautulli e Tracearr la forniscono nelle versioni recenti.

## Notifiche

Gli avvisi vengono inviati come evento **Avviso di riproduzione** (attivo per impostazione predefinita) ai [canali di notifica](./notifiche.md) che lo hanno selezionato, e ai browser degli amministratori che vi si sono iscritti.

- Un limite viene notificato **quando viene superato**: nient'altro finché resta superato, e di nuovo quando è tornato sotto il limite ed è stato superato ancora, al massimo una volta all'ora.
- Un file 4K transcodificato viene notificato **una volta per stream**, con l'utente, il titolo e il player.

## Ultima lettura

La scheda **Ultima lettura** mostra gli stream, le transcodifiche, la banda totale e i file 4K transcodificati trovati all'ultima lettura, l'ora, le fonti lette e le regole superate. **Verifica ora** esegue subito una lettura, anche con tutte le regole disattivate: utile per impostare i limiti in base a ciò che il tuo server fa davvero.
