# qBittorrent verbinden

Hubarr steuert [qBittorrent](https://www.qbittorrent.org) (4.x und 5.x): Torrent-Liste in Echtzeit, Einzel- und Sammelaktionen, Links und `.torrent`-Dateien hinzufügen, Geschwindigkeitslimits und eine VPN-Karte mit [Gluetun](./gluetun). Diese Bildschirme sind Administratoren vorbehalten.

## Dienst konfigurieren

1. Aktiviere in qBittorrent das **Web UI** (_Tools → Options → Web UI_) und notiere Benutzername und Passwort.
2. Öffne in Hubarr **Einstellungen → Dienste → qBittorrent** und gib die **URL** (zum Beispiel `http://qbittorrent:8080`), den Benutzernamen und das Passwort ein.
3. **Testen** prüft die Verbindung; speichere anschließend.

Hinter einem Proxy, der die Authentifizierung anstelle von qBittorrent übernimmt (oder mit „Bypass authentication for clients on localhost/whitelisted subnets“), lass den Benutzernamen **oder** das Passwort leer: Hubarr öffnet dann keine Sitzung.

## Die Seite

- **Kopfzeile**: **Hinzufügen**, dann **Alle pausieren** und **Alle fortsetzen** als runde Schaltflächen.
- **Statistikkarte**: Download- und Upload-Geschwindigkeit in großer Schrift mit dem Verbindungspunkt, eine Schaltfläche **Geschwindigkeitslimit** (alternative Geschwindigkeitslimits; auf dem Handy eine runde Schaltfläche), dann freier Speicherplatz, Ratio, aktuelle Sitzung (Volumen, Dauer) und, auf großen Bildschirmen, Gesamtwerte und Spitzenwerte der Sitzung; die VPN-Zeile kommt zuletzt.
- **Filter**: Status mit der Anzahl ihrer Torrents, in einem linken Panel mit Kategorien und Tags ab einer Bildschirmbreite von 1600 px, als Chips über der Liste (mit Feldern für Kategorie und Tag) auf kleineren Bildschirmen.
- **Liste**: alle 3 Sekunden aktualisiert, sortiert, gefiltert (Status, Kategorie, Tag, Suche) und seitenweise. Jeder Torrent hat eine Fortschrittsschiene: blau beim Download, grün, wenn abgeschlossen oder beim Seeden, orange, wenn pausiert, rot bei einem Fehler. Drei Ansichten im Menü **Anzeige**, wie bei Radarr und Sonarr: Liste (eine Karte pro Torrent), Tabelle (Standard am Computer) und kompakt; auf dem Handy, wo die Suche über eine runde Schaltfläche neben dem Titel geöffnet wird, zeigt die Tabellenansicht die Karten. Die Seite öffnet sich mit der Ansicht und dem Statusfilter, die du in deinem **Profil** gewählt hast (standardmäßig Tabelle und alle Torrents), für qBittorrent, Transmission und Deluge gleichermaßen; eine auf der Seite gewählte Ansicht oder ein dort gewählter Filter gilt nur für den aktuellen Besuch. Sortierung und Seitengröße werden auf dem Gerät gespeichert.
- **Kategorie-Badge**: Eine Radarr-Kategorie (`movies`, `films`, `radarr`) oder Sonarr-Kategorie (`tv`, `series`, `sonarr` …) ist anklickbar und öffnet den passenden Film oder die passende Serie in Hubarr, über alle Instanzen hinweg.
- **Release-Seite** (Pfeilsymbol, auch mit **Lese**zugriff): Bei einem Torrent einer Radarr- oder Sonarr-Kategorie öffnet sie in einem neuen Tab die Release-Seite beim Indexer (die _Info URL_ von Radarr und Sonarr), gefunden über den Torrent-Hash in den Instanzen, die du lesen darfst. Nicht vorhanden, wenn Radarr oder Sonarr ihn nicht kennen (von Hand hinzugefügter Torrent, gelöschter Verlauf, abgeschlossener Torrent, der vor langer Zeit geholt wurde).
- **Auswahl**: Kontrollkästchen (Shift+Klick für einen Bereich) oder **Auswahlmodus** (mit **Alle auswählen**; auf dem Handy eine runde Schaltfläche oder ein langer Druck, der die Kontrollkästchen anzeigt), dann fortsetzen, pausieren, erneut prüfen, Kategorie ändern oder löschen (mit oder ohne Dateien).
- **Torrent-Details**: Eigenschaften, Dateien (Priorität editierbar), Tracker und Peers; pausieren oder fortsetzen, erneut prüfen, erneut ankündigen, löschen. Das Panel **Weitere Aktionen** bietet erzwungenen Start, sequenziellen Download, erste und letzte Teile zuerst, Umbenennen, Kategorie und Geschwindigkeitslimits pro Torrent.
- Mit **Lese**zugriff auf den Client zeigen die Details nur die Tabs **Allgemein** und **Dateien**, ohne Aktionen; die Dateipriorität wird angezeigt, kann aber nicht geändert werden. Tracker (ihre Adressen enthalten deinen Passkey) und Peers bleiben verborgen.
- **Hinzufügen**: Magnet-Links oder `.torrent`-URLs (eine pro Zeile), `.torrent`-Dateien per Drag-and-drop, Kategorie, Speicherpfad (vorgeschlagen wie in qBittorrent: sein Standardordner oder der Ordner der gewählten Kategorie), sofort starten oder pausiert. Adressen für Cloud-Metadaten werden abgelehnt.
- **Geschwindigkeitslimits**: globale Limits in MB/s (leer = unbegrenzt) und der Schalter für die alternativen Geschwindigkeitslimits.

## Fehlerbehebung

- **„Unable to reach qBittorrent“**: Die URL ist vom Hubarr-Container aus nicht erreichbar, oder das Web UI ist deaktiviert.
- **Zugangsdaten abgelehnt**: qBittorrent sperrt eine Adresse nach mehreren Fehlversuchen; prüfe die Zugangsdaten und warte, bis die Sperre abläuft.
- **Aktion abgelehnt**: Die Meldung von qBittorrent wird unverändert angezeigt.
