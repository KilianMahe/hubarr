# Collegare Deluge

Hubarr gestisce [Deluge](https://deluge-torrent.org) tramite l'API JSON della sua Web UI, con la stessa pagina di qBittorrent. Queste schermate sono riservate agli amministratori.

## Configurare il servizio

1. Attiva la **Web UI** di Deluge e annota la sua password.
2. In Hubarr, apri **Impostazioni → Servizi → Deluge**, inserisci l'**URL** (ad esempio `http://deluge:8112`) e la password.
3. **Prova** verifica la connessione; salva.

La Web UI deve essere connessa al daemon di Deluge: se non lo è, Hubarr la connette al primo daemon conosciuto. Dietro un proxy con autenticazione, lascia vuota la password.

## Differenze rispetto a qBittorrent

La pagina è descritta nella guida di [qBittorrent](./qbittorrent). Per Deluge:

- la **categoria** è l'etichetta del torrent (plugin _Label_);
- **Metti tutto in pausa** e **Riprendi tutto** agiscono sull'intera sessione;
- i dettagli permettono di **spostare i dati di un torrent** e di impostarne i limiti di velocità;
- non ci sono tag multipli, né avvio forzato, né scheda VPN.

## Risoluzione dei problemi

- **"Deluge web UI is not connected to the daemon"**: avvia il daemon di Deluge, oppure connettilo dal gestore delle connessioni della Web UI.
- **Password rifiutata**: è la password della Web UI, non quella del daemon.
