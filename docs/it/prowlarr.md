# Collegare Prowlarr

Hubarr gestisce [Prowlarr](https://prowlarr.com) (API v1): indexer, ricerca su tutti gli indexer, applicazioni sincronizzate, impostazioni e sistema. Queste schermate sono riservate agli amministratori.

## Configurare il servizio

1. In Prowlarr, copia la **chiave API** (_Impostazioni → Generale → Sicurezza_).
2. In Hubarr, apri **Impostazioni → Servizi → Prowlarr**, inserisci l'**URL** con cui Hubarr lo raggiunge (ad esempio `http://prowlarr:9696`) e la chiave API.
3. **Prova** verifica la connessione; salva.

::: tip Accesso di rete
Hubarr chiama Prowlarr dal proprio container: `localhost` è Hubarr stesso. Usa il nome del servizio Docker o l'indirizzo dell'host.
:::

## Indexer

Le pagine di Prowlarr sono quattro schede: **Indexer**, **Ricerca**, **Cronologia** e **Applicazioni**.

La pagina **Indexer** ha i conteggi sotto il titolo (indexer, attivati, applicazioni sincronizzate) e **Cerca**, **Prova tutti**, **Sincronizza app** e **Aggiungi** a destra (in un menu **⋯** su mobile). Ogni problema segnalato da Prowlarr è un banner colorato con **Vedi i log** (amministratori) e **Prova**. La tabella degli indexer mostra il nome con la sua privacy e la sua definizione, il protocollo, le capacità (badge **RSS**, **Ricerca**), la priorità, le query, le acquisizioni, gli errori (in rosso se maggiori di zero) e un pallino di stato; gli indexer disattivati sono sbiaditi. Un campo **Filtro** restringe l'elenco agli indexer attivati, disattivati, torrent o usenet. Su mobile, ogni indexer è una scheda con i badge di protocollo e privacy (pubblico in verde, semi-privato in arancione, privato in rosso), il suo stato, i suoi contatori, un interruttore e i pulsanti **Modifica**, **Prova** ed **Elimina**; **Aggiungi** è il pulsante rotondo sopra il dock.

- **Aggiungi**: scegli una definizione dal catalogo (ricerca che ignora gli accenti, filtri per protocollo, privacy, lingua e categoria), poi compila il nome, il profilo dell'applicazione, la priorità, il reindirizzamento, i tag (**Nuovo** ne crea uno al volo) e i campi propri dell'indexer. **Prova** prima di aggiungere. Su mobile il modulo occupa lo schermo, con **Prova**, **Annulla** e **Salva** fissi in basso.
- **Riga dell'indexer**: il menu **⋯** lo modifica, lo prova, lo attiva o disattiva, oppure lo elimina (un interruttore e dei pulsanti sulle schede mobile). Il nome apre i suoi **dettagli**: descrizione, capacità di ricerca, categorie e cronologia recente.
- **Prova tutti**: ogni indexer attivato viene provato; quelli che falliscono vengono nominati con il motivo.
- **Sincronizza app**: invia gli indexer a Radarr, Sonarr… e segue il comando fino al completamento.
- **Selezione**: spunta degli indexer per attivarli, disattivarli, cambiarne il profilo, la priorità o i tag, oppure eliminarli in una volta.

Le password e le chiavi degli indexer non vengono mai inviate al browser: un campo segreto mostra `********` e mantiene il suo valore a meno che tu non lo cambi. Se cambi l'indirizzo o il tipo dell'indexer, inserisci di nuovo il segreto: Hubarr non invierà quello memorizzato a una nuova destinazione.

## Ricerca

La scheda **Ricerca** interroga tutti gli indexer attivati (o uno solo) a partire da due caratteri. I risultati (titolo, indexer, dimensione, seed, età) si ordinano per colonna; il titolo rimanda alla pagina dell'indexer quando questo la fornisce. **Acquisisci** invia la release al client di download dell'indexer.

La ricerca richiede l'accesso in **Scrittura** a Prowlarr: con **Lettura**, la scheda e il pulsante **Cerca** sono nascosti, e l'indirizzo della ricerca riporta agli indexer.

## Applicazioni

La scheda **Applicazioni** mostra un riquadro per ogni applicazione a cui Prowlarr sincronizza i suoi indexer (Radarr, Sonarr…), poi i profili di sincronizzazione, in sola lettura (una tabella su computer, un profilo per riga su mobile). Gli amministratori li gestiscono con **Gestisci**, che apre le impostazioni di Prowlarr descritte sotto.

## Impostazioni e sistema

Queste pagine si aprono da **Impostazioni → Servizi → Prowlarr**, pulsante **Impostazioni** (schede dei gruppi, poi schede delle pagine); un pulsante **Torna alle impostazioni** riporta indietro. Le impostazioni comprendono:

| Pagina             | Contenuto                                                                              |
| ------------------ | -------------------------------------------------------------------------------------- |
| Applicazioni       | Applicazioni sincronizzate (livello di sincronizzazione) e profili di sincronizzazione |
| Client di download | Client che Prowlarr usa per le proprie acquisizioni                                    |
| Notifiche          | Notifiche (acquisizione, salute, aggiornamento)                                        |
| Tag                | Tag e loro utilizzo; un tag in uso non può essere eliminato                            |
| Generale           | Host, sicurezza, proxy, log (la chiave API non viene mostrata)                         |
| Interfaccia        | Formati di data e ora, tema, lingua dell'interfaccia di Prowlarr                       |

Il gruppo **Sistema** mostra stato e salute, task pianificati (eseguibili su richiesta), backup (creazione, eliminazione), aggiornamenti (in un container, aggiorna l'immagine) e log (livello, ricerca); su mobile, task, backup, tag e log elencano un elemento per riga. La scheda **Cronologia** elenca query, RSS e acquisizioni, per pagine o da una data (una riga per evento su mobile).

## Risoluzione dei problemi

- **"Prowlarr non risponde"**: l'URL non è raggiungibile dal container di Hubarr, oppure Prowlarr è fermo. **Riprova** verifica di nuovo.
- **Aggiunta rifiutata**: il messaggio di Prowlarr viene mostrato così com'è (indirizzo non valido, credenziali rifiutate…).
- **Ricerca troppo lunga**: Prowlarr interroga ogni indexer in tempo reale; dopo 90 secondi Hubarr rinuncia e lo segnala.
