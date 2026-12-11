# Collegare SABnzbd

Hubarr pilota [SABnzbd](https://sabnzbd.org): coda di download in tempo reale, azioni, limite di velocità, aggiunta di NZB e cronologia. Queste schermate sono riservate agli amministratori.

## Configurare il servizio

1. In SABnzbd, copia la **chiave API** (_Config → General → Security_).
2. In Hubarr, apri **Impostazioni → Servizi → SABnzbd**, inserisci l'**URL** (per esempio `http://sabnzbd:8080`) e la chiave API.
3. **Prova** verifica la connessione; salva.

## La pagina

- **Intestazione**: **Aggiungi NZB**, poi **Metti tutto in pausa** e **Riprendi tutto** come pulsanti rotondi; un badge **In pausa** sotto il titolo mentre la coda è in pausa.
- **Scheda statistiche**: velocità di download in grande, download attivi e in coda, tempo rimanente, spazio libero e il campo **Limite di velocità** in MB/s (vuoto = illimitato).
- **Coda**: aggiornata ogni 3 secondi, filtrata per stato (un pannello a sinistra con i conteggi sugli schermi larghi 1600 px e oltre, chip altrimenti) e per nome, ordinata; viste elenco (una scheda per download), tabella (solo computer) e compatta, nel menu **Visualizzazione**, con la stessa barra di avanzamento colorata dei client torrent. Metti in pausa, riprendi ed elimina un elemento (i file parziali vengono rimossi), o più elementi dopo averli selezionati (**Modalità selezione**). Un NZB in fase di recupero mostra il suo tempo di attesa.
- **Dettagli**: stato, categoria, dimensioni, avanzamento, velocità, tempo rimanente, identificativo e motivo dell'errore.
- **Aggiungi NZB**: URL (uno per riga) o file `.nzb`, categoria facoltativa.
- **Cronologia recente**: gli ultimi 15 download, e **Vedi tutto** per la cronologia completa, 50 per pagina.

## Risoluzione dei problemi

- **"Host not allowed"**: aggiungi il nome host di SABnzbd, così come lo usa Hubarr, a _Config → Special → host_whitelist_.
- **Chiave API rifiutata**: copia di nuovo la chiave API (non la chiave NZB).
