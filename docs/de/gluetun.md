# Gluetun verbinden

[Gluetun](https://github.com/qdm12/gluetun) leitet qBittorrent durch ein VPN. Sobald die Verbindung steht, zeigt Hubarr auf der qBittorrent-Seite eine **VPN-Karte**: Tunnelstatus, öffentliche IP, Land und Stadt, Anbieter, vom VPN weitergeleiteter Port und der Listening-Port von qBittorrent.

## Dienst konfigurieren

1. Aktiviere den **Control-Server** von Gluetun (standardmäßig Port 8000). Ist er geschützt, erstelle einen API-Schlüssel.
2. Öffne in Hubarr **Einstellungen → Dienste → Gluetun** und gib die **URL** (zum Beispiel `http://gluetun:8000`) und, falls vorhanden, den API-Schlüssel ein.
3. Speichere: Gluetun hat keinen Verbindungstest; die VPN-Karte erscheint auf der qBittorrent-Seite.

## Port-Synchronisierung

Das Badge der Karte vergleicht den vom VPN weitergeleiteten Port mit dem Listening-Port von qBittorrent:

- **✓ Synchron**: qBittorrent lauscht auf dem weitergeleiteten Port;
- **✗ Nicht synchron**: qBittorrent hat den Port nicht übernommen (prüfe das Skript oder den Container, der ihn aktualisiert);
- **—**: Der weitergeleitete Port oder qBittorrent ist nicht verfügbar.

Die Informationen werden alle 30 Sekunden aktualisiert; ein Ausfall von Gluetun verhindert nie, dass die qBittorrent-Seite geladen wird.
