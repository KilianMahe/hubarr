# Lidarr verbinden

Hubarr steuert eine oder mehrere [Lidarr](https://lidarr.audio)-Instanzen (v2 oder neuer, API v1) in einer Seite **Musik**: Künstlerbibliothek, Künstler- und Albumseiten, Künstlersuche und -hinzufügung, Album-Releases und Download-Warteschlange.

## Die Instanz hinzufügen

1. Kopiere in Lidarr den **API-Schlüssel** (_Einstellungen → Allgemein → Sicherheit_).
2. Öffne in Hubarr **Einstellungen → Dienste → Lidarr** und klicke auf **Instanz hinzufügen**.
3. Gib einen **Namen** ein („Musik“, „Lidarr“…), die **URL**, unter der Hubarr sie erreicht (zum Beispiel `http://lidarr:8686`, wenn beide Container ein Docker-Netzwerk teilen), und den API-Schlüssel.
4. **Testen** prüft die Verbindung; speichere.

Der URL-Bezeichner der Instanz (Slug) erscheint in den Adressen: `/medias/<slug>/musique`. Bei mehreren Instanzen erhält jede ihre eigene Zeile unter **Musik** im Seitenmenü, mit ihrem Farbquadrat. Wie bei Radarr und Sonarr wird der Zugriff pro Instanz unter **Einstellungen → Benutzer** vergeben: Lesezugriff zum Stöbern, Schreibzugriff zum Überwachen, Suchen, Hinzufügen oder Löschen. Auf dem Handy befindet sich **Musik** auf der Seite **Mehr**.

::: tip Netzwerkzugriff
Hubarr ruft Lidarr aus seinem eigenen Container auf: `localhost` bedeutet Hubarr selbst. Verwende den Docker-Dienstnamen oder die Adresse des Host-Rechners.
:::

## Bibliothek

Die Kopfzeile der Seite **Musik** zeigt den Namen der Instanz, die Anzahl der Künstler, die Größe der Bibliothek und ob die Instanz antwortet; bei mehreren Instanzen wechselt die Auswahl neben **Musik** die Instanz auf derselben Seite.

- **Filter** (alle, überwacht, nicht überwacht, fehlende Titel, vollständig) als Pill-Chips mit Anzahlen, am Computer neben dem Suchfeld.
- **Suche** nach Künstlername, Zusatz zur Unterscheidung oder Genre (Akzente werden ignoriert) und **Sortierung** nach Name, Hinzufügedatum, Größe, Anzahl der Alben oder Anzahl der Titel. Die Kriterien bleiben in der Adresse der Seite erhalten.
- **Quadratische Poster**: unter jedem Poster der Statuspunkt und die vorhandenen Titel von den erwarteten (vollständig, teilweise, fehlend, nicht überwacht) sowie die Anzahl der Alben; der Balken zeigt den Titelfortschritt. Das **Lesezeichen** überwacht den Künstler oder hebt die Überwachung auf, ohne ihn zu öffnen.
- **Künstler hinzufügen** (Schaltfläche am Computer, schwebende **+**-Schaltfläche auf dem Handy): suche auf dem Metadatenserver von Lidarr nach Namen (mindestens zwei Buchstaben). Ein Künstler, der bereits in der Bibliothek ist, öffnet seine Seite; ein anderer öffnet das Formular: Stammordner, Qualitätsprofil, Metadatenprofil, zu überwachende Alben (alle, zukünftige, fehlende, vorhandene, neueste, erstes oder keine) und **Nach fehlenden Alben suchen**. Die Seite des neuen Künstlers öffnet sich nach dem Hinzufügen.

## Künstlerseite

Ein Klick auf einen Künstler öffnet seine Seite unter `/medias/<slug>/musique/<id>`: quadratisches Poster, Hintergrundbild, Titelstatus, Typ, Status, Anzahl der Alben, Größe, Genres und Links (MusicBrainz, Discogs…), dann die Aktionen: **Überwachte Alben suchen**, **Überwachen**, **Aktualisieren und scannen** und **Künstler löschen** (mit oder ohne seine Dateien und optional zur Import-Ausschlussliste hinzugefügt). Auf dem Handy trägt eine unten fixierte Leiste diese Aktionen.

Darauf folgen die Biografie und die nach Typ gruppierten Alben (**Alben**, **EPs**, **Singles**…), das neueste zuerst: Cover, Jahr, vorhandene Titel und Status. Jedes Album ist eine Zeile in einer abgerundeten Karte; es lässt sich von seiner Zeile aus überwachen oder suchen, und ein Klick darauf öffnet seine Seite.

## Albumseite

Die Albumseite (`/medias/<slug>/musique/albums/<id>`) zeigt das Cover, den Künstler (Link zu dessen Seite, auch im Pfad oben), Erscheinungsdatum, Typ, Länge und Größe, dann **Dieses Album suchen** und **Überwachen**. Darauf folgen die Titel, bei einem Release mit mehreren Discs pro Disc: Nummer, Titel, Länge und die Qualität der vorhandenen Datei (**FLAC**, **MP3-320**…) oder **Fehlend**.

## Releases und Warteschlange

- **Releases** (`/medias/<slug>/musique/sorties`): überwachte Alben, die in den letzten 14 Tagen erschienen sind oder in den nächsten 90 erwartet werden, in zwei Blöcken (**Demnächst**, dann **Kürzlich**) mit ihrer Anzahl, ein Album pro Zeile (Cover, Titel und Status, dann Künstler, Typ und Datum). Ein Album öffnet seine Seite.
- **Warteschlange** (`/medias/<slug>/musique/file-attente`): Alben, die heruntergeladen oder importiert werden, mit Fortschritt, Restzeit, Client, Qualität und den Meldungen von Lidarr, alle 10 Sekunden neu gelesen, ein Album pro Zeile in einer abgerundeten Karte. Ein Album öffnet seine Seite; der Papierkorb entfernt den Download, optional auch aus dem Client, und fügt das Release der Sperrliste hinzu.

## Verwaltung

Administratoren verwalten einen Teil der Einstellungen der Instanz in Hubarr, mit denselben Bildschirmen wie bei der [Radarr- und Sonarr-Verwaltung](arr-verwaltung.md). Sie öffnen sich über **Einstellungen → Dienste → Lidarr**, mit dem Symbol **Einstellungen** (Zahnrad) der Instanz, oder über das Zahnrad oben auf der Seite **Musik**, deren Schaltfläche **Zurück zu** dann zur Seite zurückführt.

- **Profile → Qualität**: Qualitätsprofile (erlaubte Qualitäten, Cutoff, Upgrades, Punktzahlen der benutzerdefinierten Formate) und Qualitätsdefinitionen (Größenlimits pro Qualität).
- **Profile → Metadatenprofile**: die Albumtypen (Album, EP, Single…), sekundären Typen (Studio, Live, Compilation…) und Release-Status (Official, Bootleg…), die Lidarr für einen Künstler behält. Füge ein Profil hinzu (aus der Vorlage von Lidarr), hake die Typen an, bearbeite oder lösche es.
- **Allgemein → Stammordner**: die Ordner, in denen Lidarr Musik ablegt. Ein Lidarr-Stammordner hat einen **Namen** (standardmäßig der letzte Ordner des Pfads) sowie das **Qualitätsprofil** und das **Metadatenprofil**, die den dort aufgenommenen Künstlern zugewiesen werden; Hubarr schlägt das Standard-Qualitätsprofil und das erste Metadatenprofil vor.

Die übrigen Lidarr-Einstellungen (Indexer, Download-Clients, Benennung, Sicherungen…) bleiben in der eigenen Oberfläche von Lidarr.

## Anderswo in Hubarr

- **[Kalender](./kalender.md)**: Album-Releases jeder Lidarr-Instanz, mit dem Filter **Alben**; ein Album öffnet seine Seite.
- **[Blockierte Downloads](./blockierte-downloads.md)**: Ein Eintrag der Lidarr-Warteschlange mit einer Warnung während des Downloads erscheint unter **Zu erledigen** (Künstler · Album), mit **Entfernen, auf Sperrliste setzen und suchen**.
- **[Verwaiste Dateien](./verwaiste-dateien.md#musik-lidarr)**: Die Lidarr-Stammordner werden nach Audiodateien durchsucht, die kein Künstler verfolgt; die, die Lidarr erkennt, lassen sich importieren.
- **[Automatischer Import](./automatischer-import.md#musik-lidarr)**: Ein Download, den Lidarr nicht importiert hat, wird importiert, wenn Lidarr seine Titel erkennt, anhand des geladenen Albums.

## Fehlerbehebung

- **„Lidarr nicht erreichbar“**: Die URL ist vom Hubarr-Container aus nicht erreichbar, oder Lidarr ist gestoppt. Das Banner der Seite nennt die Ursache.
- **Kein Poster**: Hubarr zeigt die Bilder, die Lidarr in seinem Cache hält (_MediaCover_); ein gerade hinzugefügter Künstler erhält seine Bilder, sobald Lidarr ihn aktualisiert hat.
- **Große Bibliothek**: Die Liste wird zwischengespeichert und im Hintergrund aktualisiert; eine in Hubarr vorgenommene Änderung erscheint sofort, eine in Lidarr vorgenommene innerhalb einer Minute.
