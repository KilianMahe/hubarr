# Importazione automatica

Radarr, Sonarr, Lidarr e Chaptarr a volte terminano un download senza importarlo: "Unknown Movie", "Unknown Series", "Unable to parse", "Found matching movie via grab history, but release was matched by ID"… Il download resta allora in coda finché qualcuno non apre l'importazione manuale. Hubarr può trovare questi download e importarli da solo, quando la corrispondenza è certa.

## Configurarla

Tutto si imposta in **Impostazioni › Automazione › Task**, nel task **Importazione automatica Radarr, Sonarr, Lidarr e Chaptarr** (amministratori):

- **Attivato** accende l'importazione automatica nel suo complesso, e **Frequenza** stabilisce ogni quanto viene eseguita (ogni ora per impostazione predefinita);
- **Istanze gestite** elenca ogni istanza attivata di Radarr, Sonarr e Lidarr, e Chaptarr quando è configurato: spunta quelle da gestire. Per impostazione predefinita nessuna è spuntata.

Quando il task è attivo, Hubarr agisce sulle istanze spuntate alla frequenza scelta, e anche poco dopo che un download resta bloccato all'importazione in una delle loro code (rilevato dal controllo dei [download bloccati](./download-bloccati.md), ogni 2 minuti; una volta per download, i tentativi successivi seguono il task).

## Come viene abbinato un file

Per ogni file di un download, Hubarr interroga diverse fonti e tiene la prima risposta:

1. l'abbinamento di Radarr o Sonarr stesso (anteprima dell'importazione manuale);
2. ciò per cui la release è stata acquisita (cronologia delle acquisizioni);
3. l'analizzatore dei nomi di release di Radarr o Sonarr, sul nome del file e poi sul nome della release;
4. il titolo esatto di un film o di una serie della libreria, titoli alternativi compresi (accenti, maiuscole e punteggiatura ignorati); un film deve corrispondere anche per **anno**.

Per Sonarr, gli episodi provengono dall'anteprima, altrimenti dall'analizzatore (stagione ed episodio, numerazione assoluta o data di messa in onda), confrontati con gli episodi della serie; un download a file singolo può ripiegare sugli episodi dell'acquisizione.

Un file viene **lasciato stare** quando:

- due fonti indicano film, serie o episodi diversi;
- l'anno della release differisce dall'anno del film;
- è un sample;
- un download di film contiene più file video;
- Radarr o Sonarr lo rifiuterebbero comunque una volta abbinato ("Not an upgrade for existing movie file(s)"…): Hubarr verifica ogni file con l'applicazione prima di importarlo.

## Musica (Lidarr)

Per [Lidarr](./lidarr.md), la regola è più rigida, senza analizzatore né abbinamento per titolo: un file viene importato solo quando

- Lidarr stesso lo identifica nell'anteprima dell'importazione manuale: artista, album, edizione dell'album e tracce, **senza alcun rifiuto** (Hubarr non scavalca mai un rifiuto di Lidarr come "Album match is not close enough");
- e quell'album è quello per cui la release è stata **acquisita** (cronologia delle acquisizioni).

Altrimenti il file viene lasciato stare: **Nessuna corrispondenza certa** (non identificato), **Album trovato, tracce non identificate**, **Rifiutato dall'applicazione**, **Gli indizi non concordano** (un album diverso da quello acquisito) oppure **Nessuna acquisizione con cui confrontare l'album**. Subito prima di importare, Hubarr rilegge l'anteprima di Lidarr: un file la cui identificazione è cambiata nel frattempo, o che Lidarr ora rifiuta, non viene importato. L'importazione usa l'identificazione di Lidarr così com'è (comando `ManualImport`).

## Libri (Chaptarr)

Per [Chaptarr](./chaptarr.md), la regola è la stessa di Lidarr: un file viene importato solo quando

- Chaptarr stesso lo identifica nell'anteprima dell'importazione manuale: autore, libro ed edizione, **senza alcun rifiuto** (Hubarr non scavalca mai un rifiuto di Chaptarr);
- e quel libro è quello per cui la release è stata **acquisita** (cronologia delle acquisizioni).

Altrimenti il file viene lasciato stare: **Nessuna corrispondenza certa** (non identificato), **Libro trovato, edizione non identificata**, **Rifiutato dall'applicazione**, **Gli indizi non concordano** (un libro diverso da quello acquisito) oppure **Nessuna acquisizione con cui confrontare l'album o il libro**. Subito prima di importare, Hubarr rilegge l'anteprima di Chaptarr: un file il cui libro è cambiato nel frattempo, o che Chaptarr ora rifiuta, non viene importato. L'importazione usa l'identificazione di Chaptarr così com'è (comando `ManualImport`).

## Comando di importazione

L'importazione vera e propria avviene come l'importazione manuale della coda (comando `ManualImport`, Radarr o Sonarr sceglie tra copia, hardlink o spostamento).

## Anteprima ed esecuzione immediata

Ogni riga di **Istanze gestite** mostra il servizio dell'istanza e la sua ultima esecuzione (download importati), e un pulsante **Anteprima**. L'anteprima si apre in una finestra, senza lasciare le impostazioni: ogni download bloccato all'importazione, con per ogni file il film o la serie e gli episodi scelti e da dove proviene l'abbinamento, oppure perché il file viene saltato. Non cambia nulla finché non clicchi su **Esegui ora**, che agisce su quell'istanza (anche se non è spuntata) e poi mostra ciò che è stato importato; **Aggiorna** rilegge la coda.

## Registro attività e notifiche

Ogni importazione viene registrata nel [registro attività](./impostazioni.md#registro-attivita) come azione di **Hubarr (automatico)**, con l'istanza, la release e le fonti usate; **Esegui ora** viene registrato a nome dell'amministratore. Con le [notifiche](./notifiche.md) configurate, ogni importazione invia una notifica **Azione automatica** che apre **Impostazioni › Automazione › Task**.
