# SABnzbd verbinden

Hubarr steuert [SABnzbd](https://sabnzbd.org): Download-Warteschlange in Echtzeit, Aktionen, Geschwindigkeitslimit, NZBs hinzufügen und Verlauf. Diese Bildschirme sind Administratoren vorbehalten.

## Dienst konfigurieren

1. Kopiere in SABnzbd den **API-Schlüssel** (_Config → General → Security_).
2. Öffne in Hubarr **Einstellungen → Dienste → SABnzbd** und gib die **URL** (zum Beispiel `http://sabnzbd:8080`) und den API-Schlüssel ein.
3. **Testen** prüft die Verbindung; speichere anschließend.

## Die Seite

- **Kopfzeile**: **NZB hinzufügen**, dann **Alle pausieren** und **Alle fortsetzen** als runde Schaltflächen; ein Badge **Pausiert** unter dem Titel, solange die Warteschlange pausiert ist.
- **Statistikkarte**: Download-Geschwindigkeit in großer Schrift, aktive und wartende Downloads, verbleibende Zeit, freier Speicherplatz und das Feld **Geschwindigkeitslimit** in MB/s (leer = unbegrenzt).
- **Warteschlange**: alle 3 Sekunden aktualisiert, nach Status gefiltert (ein linkes Panel mit Zählern ab einer Bildschirmbreite von 1600 px, sonst Chips) und nach Name, sortiert; Listenansicht (eine Karte pro Download), Tabelle (nur am Computer) und kompakte Ansicht, im Menü **Anzeige**, mit derselben farbigen Fortschrittsschiene wie bei den Torrent-Clients. Einen Eintrag pausieren, fortsetzen und löschen (Teildateien werden entfernt), oder mehrere nach dem Auswählen (**Auswahlmodus**). Bei einer NZB, die gerade abgerufen wird, wird ihre Wartezeit angezeigt.
- **Details**: Status, Kategorie, Größen, Fortschritt, Geschwindigkeit, verbleibende Zeit, Kennung und Fehlerursache.
- **NZB hinzufügen**: URLs (eine pro Zeile) oder `.nzb`-Dateien, optionale Kategorie.
- **Letzter Verlauf**: die letzten 15 Downloads und **Alle anzeigen** für den vollständigen Verlauf, 50 pro Seite.

## Fehlerbehebung

- **„Host not allowed“**: Trage den Hostnamen von SABnzbd, so wie Hubarr ihn verwendet, unter _Config → Special → host_whitelist_ ein.
- **API-Schlüssel abgelehnt**: Kopiere den API-Schlüssel erneut (nicht den NZB-Schlüssel).
