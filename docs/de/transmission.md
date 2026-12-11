# Transmission verbinden

Hubarr steuert [Transmission](https://transmissionbt.com) über seine RPC-API, mit derselben Seite wie bei qBittorrent. Diese Bildschirme sind Administratoren vorbehalten.

## Dienst konfigurieren

1. Aktiviere in Transmission den Fernzugriff (RPC) und, wenn du möchtest, einen Benutzernamen und ein Passwort.
2. Öffne in Hubarr **Einstellungen → Dienste → Transmission** und gib die **URL** (zum Beispiel `http://transmission:9091`) und, falls vorhanden, den Benutzernamen und das Passwort ein. Eine URL, die auf `/transmission`, `/transmission/rpc` oder `/transmission/web` endet, wird unverändert akzeptiert.
3. **Testen** prüft die Verbindung; speichere anschließend.

## Unterschiede zu qBittorrent

Die Seite ist in der Anleitung zu [qBittorrent](./qbittorrent) beschrieben. Bei Transmission gilt:

- Die **Kategorie** ist das erste Label des Torrents; die Filter bieten die auf Torrents gefundenen Labels an;
- **Alle pausieren** und **Alle fortsetzen** wirken auf die gesamte Sitzung;
- In den Details kannst du die **Daten eines Torrents verschieben** und seine Geschwindigkeitslimits festlegen; die Dateipriorität wird angezeigt, ist aber nicht editierbar;
- Es gibt keine mehrfachen Tags, keinen erzwungenen Start und keine VPN-Karte.

## Fehlerbehebung

- **„Unable to reach Transmission“**: Die URL ist nicht erreichbar, oder die Adresse des Hubarr-Containers steht nicht in der RPC-Whitelist von Transmission (`rpc-whitelist`).
- **401**: Benutzername oder Passwort falsch.
