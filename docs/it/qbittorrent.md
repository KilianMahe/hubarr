# Collegare qBittorrent

Hubarr pilota [qBittorrent](https://www.qbittorrent.org) (4.x e 5.x): elenco dei torrent in tempo reale, azioni singole e di gruppo, aggiunta di link e file `.torrent`, limiti di velocità e una scheda VPN con [Gluetun](./gluetun). Queste schermate sono riservate agli amministratori.

## Configurare il servizio

1. In qBittorrent, attiva la **Web UI** (_Tools → Options → Web UI_) e annota nome utente e password.
2. In Hubarr, apri **Impostazioni → Servizi → qBittorrent**, inserisci l'**URL** (per esempio `http://qbittorrent:8080`), il nome utente e la password.
3. **Prova** verifica la connessione; salva.

Dietro un proxy che esegue l'autenticazione al posto di qBittorrent (o con "Bypass authentication for clients on localhost/whitelisted subnets"), lascia vuoto il nome utente **o** la password: Hubarr allora non apre alcuna sessione.

## La pagina

- **Intestazione**: **Aggiungi**, poi **Metti tutto in pausa** e **Riprendi tutto** come pulsanti rotondi.
- **Scheda statistiche**: velocità di download e upload in grande con il pallino di connessione, un pulsante **Limite di velocità** (limiti di velocità alternativi; un pulsante rotondo su mobile), poi spazio libero, ratio, sessione corrente (volumi, durata) e, sugli schermi grandi, totali complessivi e picchi della sessione; la riga VPN viene per ultima.
- **Filtri**: stati con il numero di torrent, in un pannello a sinistra con categorie e tag sugli schermi larghi 1600 px e oltre, come chip sopra l'elenco (con i campi categoria e tag) su quelli più piccoli.
- **Elenco**: aggiornato ogni 3 secondi, ordinato, filtrato (stato, categoria, tag, ricerca) e paginato. Ogni torrent ha una barra di avanzamento: blu durante il download, verde quando completato o in seed, arancione quando in pausa, rossa in caso di errore. Tre viste, nel menu **Visualizzazione** come in Radarr e Sonarr: elenco (una scheda per torrent), tabella (predefinita su computer) e compatta; su mobile, dove la ricerca si apre da un pulsante rotondo accanto al titolo, la vista tabella mostra le schede. La pagina si apre sulla vista e sul filtro di stato scelti nel tuo **profilo** (per impostazione predefinita, tabella e tutti i torrent), allo stesso modo per qBittorrent, Transmission e Deluge; una vista o un filtro scelti nella pagina valgono solo per la visita corrente. Ordinamento e dimensione della pagina vengono ricordati sul dispositivo.
- **Badge della categoria**: una categoria Radarr (`movies`, `films`, `radarr`) o Sonarr (`tv`, `series`, `sonarr`…) è cliccabile e apre il film o la serie corrispondente in Hubarr, su tutte le istanze.
- **Pagina della release** (icona a freccia, anche con accesso in **Lettura**): su un torrent di una categoria Radarr o Sonarr, apre la pagina della release sul suo indexer in una nuova scheda (l'_Info URL_ di Radarr e Sonarr), trovata tramite l'hash del torrent sulle istanze che puoi leggere. Assente quando Radarr o Sonarr non la conoscono (torrent aggiunto a mano, cronologia cancellata, torrent terminato acquisito molto tempo fa).
- **Selezione**: caselle di controllo (Maiusc+clic per un intervallo), o **Modalità selezione** (con **Seleziona tutto**; su mobile, un pulsante rotondo o una pressione prolungata, che mostra le caselle), poi riprendi, metti in pausa, ricontrolla, cambia categoria o elimina (con o senza file).
- **Dettagli del torrent**: proprietà, file (priorità modificabile), tracker e peer; metti in pausa o riprendi, ricontrolla, riannuncia, elimina. Il pannello **Altre azioni** offre l'avvio forzato, il download sequenziale, prima i primi e gli ultimi pezzi, la rinomina, la categoria e i limiti di velocità per torrent.
- Con accesso in **Lettura** al client, i dettagli mostrano solo le schede **Generale** e **File**, senza azioni; la priorità dei file è mostrata ma non può essere modificata. I tracker (i loro indirizzi contengono la tua passkey) e i peer restano nascosti.
- **Aggiungi**: link magnet o URL `.torrent` (uno per riga), file `.torrent` con trascinamento, categoria, percorso di salvataggio (proposto come in qBittorrent: la sua cartella predefinita, o la cartella della categoria scelta), avvio immediato o in pausa. Gli indirizzi dei metadati cloud vengono rifiutati.
- **Limiti di velocità**: limiti globali in MB/s (vuoto = illimitato) e l'interruttore dei limiti di velocità alternativi.

## Risoluzione dei problemi

- **"Impossibile raggiungere qBittorrent"**: l'URL non è raggiungibile dal container di Hubarr, oppure la Web UI è disattivata.
- **Credenziali rifiutate**: qBittorrent blocca un indirizzo dopo diversi tentativi falliti; controlla le credenziali e attendi la scadenza del blocco.
- **Azione rifiutata**: il messaggio di qBittorrent viene mostrato così com'è.
