# Collegare Transmission

Hubarr gestisce [Transmission](https://transmissionbt.com) tramite la sua API RPC, con la stessa pagina di qBittorrent. Queste schermate sono riservate agli amministratori.

## Configurare il servizio

1. In Transmission, attiva l'accesso remoto (RPC) e, se vuoi, un nome utente e una password.
2. In Hubarr, apri **Impostazioni → Servizi → Transmission**, inserisci l'**URL** (ad esempio `http://transmission:9091`) e, se presenti, il nome utente e la password. Un URL che termina con `/transmission`, `/transmission/rpc` o `/transmission/web` viene accettato così com'è.
3. **Prova** verifica la connessione; salva.

## Differenze rispetto a qBittorrent

La pagina è descritta nella guida di [qBittorrent](./qbittorrent). Per Transmission:

- la **categoria** è la prima etichetta del torrent; i filtri propongono le etichette trovate sui torrent;
- **Metti tutto in pausa** e **Riprendi tutto** agiscono sull'intera sessione;
- i dettagli permettono di **spostare i dati di un torrent** e di impostarne i limiti di velocità; la priorità dei file è mostrata ma non modificabile;
- non ci sono tag multipli, né avvio forzato, né scheda VPN.

## Risoluzione dei problemi

- **"Impossibile raggiungere Transmission"**: l'URL non è raggiungibile, oppure l'indirizzo del container di Hubarr non è nella whitelist RPC di Transmission (`rpc-whitelist`).
- **401**: nome utente o password errati.
