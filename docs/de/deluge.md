# Deluge verbinden

Hubarr steuert [Deluge](https://deluge-torrent.org) über seine Web-UI-JSON-API, mit derselben Seite wie bei qBittorrent. Diese Bildschirme sind Administratoren vorbehalten.

## Dienst konfigurieren

1. Aktiviere das **Web UI** von Deluge und notiere sein Passwort.
2. Öffne in Hubarr **Einstellungen → Dienste → Deluge** und gib die **URL** (zum Beispiel `http://deluge:8112`) und das Passwort ein.
3. **Testen** prüft die Verbindung; speichere anschließend.

Das Web UI muss mit dem Deluge-Daemon verbunden sein: Ist es das nicht, verbindet Hubarr es mit dem ersten bekannten Daemon. Hinter einem Proxy, der die Authentifizierung übernimmt, lass das Passwort leer.

## Unterschiede zu qBittorrent

Die Seite ist in der Anleitung zu [qBittorrent](./qbittorrent) beschrieben. Bei Deluge gilt:

- Die **Kategorie** ist das Label des Torrents (_Label_-Plugin);
- **Alle pausieren** und **Alle fortsetzen** wirken auf die gesamte Sitzung;
- In den Details kannst du die **Daten eines Torrents verschieben** und seine Geschwindigkeitslimits festlegen;
- Es gibt keine mehrfachen Tags, keinen erzwungenen Start und keine VPN-Karte.

## Fehlerbehebung

- **„Deluge web UI is not connected to the daemon“**: Starte den Deluge-Daemon oder verbinde ihn über den Verbindungsmanager des Web UI.
- **Passwort abgelehnt**: Gemeint ist das Passwort des Web UI, nicht das des Daemons.
