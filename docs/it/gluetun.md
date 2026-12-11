# Collegare Gluetun

[Gluetun](https://github.com/qdm12/gluetun) instrada qBittorrent attraverso una VPN. Una volta collegato, Hubarr mostra una **scheda VPN** nella pagina di qBittorrent: stato del tunnel, IP pubblico, paese e città, provider, porta inoltrata dalla VPN e porta di ascolto di qBittorrent.

## Configurare il servizio

1. Attiva il **control server** di Gluetun (porta 8000 per impostazione predefinita). Se è protetto, crea una chiave API.
2. In Hubarr, apri **Impostazioni → Servizi → Gluetun**, inserisci l'**URL** (ad esempio `http://gluetun:8000`) e, se presente, la chiave API.
3. Salva: Gluetun non ha una prova di connessione; la scheda VPN compare nella pagina di qBittorrent.

## Sincronizzazione della porta

Il badge della scheda confronta la porta inoltrata dalla VPN con la porta di ascolto di qBittorrent:

- **✓ Sincronizzato**: qBittorrent è in ascolto sulla porta inoltrata;
- **✗ Non sincronizzato**: qBittorrent non ha recepito la porta (controlla lo script o il container che la aggiorna);
- **—**: la porta inoltrata o qBittorrent non sono disponibili.

Le informazioni vengono aggiornate ogni 30 secondi; un'interruzione di Gluetun non impedisce mai il caricamento della pagina di qBittorrent.
