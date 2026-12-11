# Collegare Tracearr

[Tracearr](https://github.com/connorgallopo/Tracearr) segue l'attività dei tuoi server Plex, Jellyfin o Emby. Hubarr unisce i suoi stream in corso e la sua cronologia nella pagina [Attività](./attivita.md), insieme a quelli delle altre fonti, e aggiunge i suoi utenti, i loro profili e il loro confronto. La pagina è aperta a ogni utente di Hubarr che può leggere Tracearr; gli utenti e i loro profili richiedono l'accesso in **Scrittura** a Tracearr, e un account con il livello **Personale** su un media server non ha accesso a Tracearr (vedi [Attività](./attivita.md#accesso)).

## Configurare il servizio

1. In Tracearr, crea una **chiave API pubblica** (inizia con `trr_pub_`).
2. In Hubarr, apri **Impostazioni → Servizi → Tracearr**, inserisci l'**URL** (ad esempio `http://tracearr:3000`) e la chiave.
3. **Prova** verifica la connessione; salva.

## Nella pagina Attività

Tracearr alimenta le schede unite della pagina [Attività](./attivita.md) (riepilogo, in riproduzione, statistiche, cronologia) ed è la fonte più ricca: quando vede una riproduzione, i suoi dettagli hanno la precedenza (player, qualità, modalità di riproduzione, bitrate). Porta inoltre:

- **Interruzione di uno stream**: su uno stream che Tracearr vede, gli account autorizzati a scrivere su Tracearr trovano **Interrompi la riproduzione** nei dettagli dello stream; dopo la conferma, Tracearr termina lo stream e può mostrare allo spettatore un messaggio facoltativo (fino a 200 caratteri).
- **Avvisi**: la scheda Riepilogo mostra il numero di avvisi di Tracearr degli ultimi 7 giorni.
- Scheda **Utenti**: una scheda per utente di Tracearr (iniziali, server, riproduzioni, ultima attività, punteggio di fiducia come barra colorata), dal più recentemente attivo, con una ricerca per nome oltre i sei utenti. Toccando una scheda si apre il suo **profilo** (`/activite/utilisateurs/tracearr/…`): riproduzioni, ore viste, film ed episodi, ultima attività, piattaforme, titoli più visti e le sue ultime 50 riproduzioni. L'API pubblica di Tracearr non ha una cronologia per utente, quindi questi dati coprono le ultime 500 riproduzioni del server (il profilo lo segnala quando la cronologia è più lunga). L'indirizzo del profilo è un token di Hubarr, rinnovato a ogni riavvio: l'id Tracearr dell'utente non viene mai inviato al browser.

### Confronto

La scheda **Confronto** classifica gli utenti su **7 giorni**, **30 giorni**, **1 anno** o **Sempre**, per **Riproduzioni** o per **Tempo di visione**: totali del periodo (riproduzioni, tempo di visione, utenti attivi), poi una riga per utente con una barra proporzionale al più attivo, suddivisa per piattaforma (le cinque più usate, il resto sotto **Altri**), la sua quota del totale, il tempo di visione (o le riproduzioni), film ed episodi, e i dati per piattaforma. Un nome apre il profilo dell'utente. L'API pubblica di Tracearr non ha totali per utente, quindi Hubarr li calcola dalla sua copia della cronologia di Tracearr (gli ultimi 365 giorni, conservati nel suo database e aggiornati con le nuove riproduzioni al massimo una volta al minuto, vedi [Attività](./attivita.md)); la pagina lo segnala quando la copia si ferma prima dell'inizio del periodo. **Sempre** va più indietro della copia: Hubarr legge la cronologia da Tracearr, fino alle ultime 5.000 riproduzioni, e conserva il risultato per 10 minuti.

Hubarr usa l'API v2 di Tracearr quando è disponibile e altrimenti ripiega sulla v1.

## Visto

Hubarr può contrassegnare i film e gli episodi che hai visto, come registrati da Tracearr. Plex, Emby e Jellyfin possono fornire gli stessi contrassegni quando il tuo account è collegato a loro (vedi [Plex](./plex.md#visto)); con più fonti, un titolo visto su una qualsiasi di esse conta come visto.

1. Un amministratore collega il tuo account Hubarr al tuo account Tracearr: **Impostazioni → Utenti**, **Modifica**, **Account Tracearr** (vedi [Utenti](./utenti.md#account-tracearr)). Il tuo **Profilo** (menu sotto il tuo avatar) mostra l'account collegato nella sua scheda **Tracearr**, che compare solo quando Tracearr è configurato.
2. Hubarr importa le tue riproduzioni in background (la scheda mostra "Importazione delle riproduzioni…", poi la data dell'ultima sincronizzazione e il numero di riproduzioni), poi le aggiorna ogni 15 minuti.
3. A quel punto:
   - un badge **Visto** contrassegna i film che hai visto, nella loro pagina e nella libreria di Radarr (schede ed elenco);
   - le serie mostrano il numero di episodi visti, ad esempio **3/10 visti**, nella loro pagina e nella libreria di Sonarr; ogni stagione mostra il suo conteggio e ogni episodio visto è contrassegnato come **Visto**;
   - nel [calendario](./calendario.md#mese-ed-elenco-del-giorno), le uscite che hai già visto sono attenuate, con un segno di spunta;
   - nella dashboard, **Di tendenza questa settimana** e **Aggiunti di recente alla tua libreria** riportano gli stessi badge (per una serie di tendenza, il numero di episodi visti);
   - Scopri mostra una riga **Consigliati per te**, basata sulle tue ultime riproduzioni (vedi [Scopri](./scopri.md#home-e-ricerca)).

Contano solo le riproduzioni che Tracearr considera complete. Gli speciali sono esclusi dal conteggio di una serie. Un account Tracearr può essere collegato a un solo account Hubarr, così nessuno vede ciò che guarda qualcun altro; scegliere **Nessuno** lo scollega e dimentica le riproduzioni importate.

Gli amministratori trovano un pulsante **Risincronizza** nella scheda, che reimporta l'intera cronologia degli account collegati (utile dopo una modifica della libreria in Tracearr).

Questa funzione richiede l'**API v2** di Tracearr: solo la sua cronologia riporta gli id TMDB dei film e filtra le riproduzioni per utente. Con un Tracearr più vecchio, la scheda lo segnala. I film vengono abbinati tramite id TMDB, le serie tramite id TVDB (quello di Sonarr) o id TMDB. Le riproduzioni sono archiviate nel database di Hubarr (tabella `tracearr_watch`); l'id Tracearr del tuo account non viene mai inviato al browser.

## Fonte dell'attività

Se sono configurati sia Tautulli sia Tracearr, **Impostazioni → Visualizzazione → Fonte dell'attività in tempo reale** sceglie quello che alimenta il widget dell'attività; un servizio non disponibile cede il posto all'altro.
