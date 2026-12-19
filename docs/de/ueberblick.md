# Funktionsüberblick

Diese Seite beschreibt, **was Hubarr leistet**: für wen es gedacht ist, welche Konzepte es verwendet, was jedes Modul bietet und welche Regeln für die Nutzung gelten. Zur Installation siehe [Installation](./installation.md), zu den Interna siehe [Technische Architektur](./architektur.md).

## In einem Satz

Hubarr ist eine **selbst gehostete Webanwendung**, die die Werkzeuge eines Heim-Medien-Stacks hinter einer einzigen Oberfläche und einer einzigen Anmeldung vereint: Film- und Serienbibliotheken, Indexer, Untertitel, Download-Clients, Anfragen, Wiedergabestatistiken und die Entdeckung neuer Titel.

## Das Problem, das es löst

Ein typischer Medien-Stack betreibt ein Dutzend Dienste (Radarr, Sonarr, Prowlarr, Bazarr, qBittorrent, SABnzbd, Seerr, Tautulli…), jeden mit eigener Oberfläche, eigenem Passwort, eigenem Port und eigener Navigation. Einen Film „von der Anfrage bis zur Wiedergabe“ zu verfolgen bedeutet, von einem zum nächsten zu springen, und die meisten dieser Oberflächen sind auf dem Smartphone umständlich.

Hubarr ersetzt keinen dieser Dienste: Es **steuert** sie über ihre APIs. Es bringt:

- **einen einzigen Einstiegspunkt**, eine Sitzung, überall dieselbe Navigation;
- **eine dienstübergreifende Sicht**: Dashboard, Kalender, globale Suche und Dienstzustand fassen alle Quellen zusammen;
- **eine Mobile-First-Oberfläche**, als App installierbar (PWA);
- **sicherere Freigabe**: Der Browser spricht nur mit Hubarr, nie direkt mit den Diensten, deren Adressen und Schlüssel auf dem Server bleiben.

## Funktionen im Überblick

<!-- Même liste que la section « Features » de README.md : garder les deux à jour ensemble. -->

- **Bibliotheken**: mehrere Radarr- und Sonarr-Instanzen, Raster-, Listen- oder Tabellenansicht mit Filtern und Massenaktionen, Detailseiten mit Dateien, Verlauf und interaktiver Release-Suche, schnelles Hinzufügen von jedem Bildschirm aus; eine Seite **Musik** für Lidarr (Künstler, Alben, Titel, Releases); eine Seite **Bücher** für Chaptarr (Bücher und Hörbücher, Autoren, Releases); vollständige Verwaltung von Radarr, Sonarr und Prowlarr, Bazarr-Untertitel. → [Radarr/Sonarr-Verwaltung](./arr-verwaltung.md), [Lidarr](./lidarr.md), [Chaptarr](./chaptarr.md)
- **Entdecken und Suche**: TMDB-Trends, Sammlungen und Personen mit dem Status jedes Titels in deinen Bibliotheken, gemeinsame Merkliste, Kalender aller Instanzen mit iCal-Feed, globale Suche (`Ctrl+K`). → [Entdecken](./entdecken.md), [Kalender](./kalender.md)
- **Anfragen**: Seerr-Anfragen genehmigen oder ablehnen und seine Benutzer verwalten; mit der Zugriffsstufe **Anfragen** kann ein Konto Filme und Serien über „Entdecken“ anfragen. → [Seerr](./seerr.md)
- **Downloads**: eine Liste für alle Torrent- und Usenet-Clients, Detailansichten, Massenaktionen, Geschwindigkeitslimits, VPN-Status; blockierte Downloads werden erkannt, und Downloads, die Radarr oder Sonarr nicht importieren konnte, werden automatisch importiert. → [Blockierte Downloads](./blockierte-downloads.md), [Automatischer Import](./automatischer-import.md)
- **Aktivität und Statistiken**: eine Seite Aktivität, die Live-Streams und Verlauf von Plex, Emby, Jellyfin, Tautulli und Tracearr zusammenführt (eine von mehreren gesehene Wiedergabe zählt einmal), Filter nach Server, Wiedergabezusammenfassungen (Top-Zuschauer, Titel, Clients), Weiterschauen und Als Nächstes; Audio- und Untertitelwahl folgen jedem Plex-Benutzer von einer Episode zur nächsten; Warnungen, wenn Streams zu stark transkodiert werden oder zu viel Bandbreite nutzen. → [Aktivität](./aktivitaet.md), [Plex](./plex.md), [Automatische Sprachen](./automatische-sprachen.md), [Wiedergabe-Warnungen](./wiedergabe-warnungen.md)
- **Bibliothekspflege**: Bereinigungsvorschläge (Titel, die niemand schaut oder die alle gesehen haben, sortiert nach dem Speicherplatz, den sie freigeben würden) und verwaiste Dateien auf dem Datenträger. → [Bereinigung](./bereinigung.md), [Verwaiste Dateien](./verwaiste-dateien.md)
- **Monitoring und Benachrichtigungen**: Status, Latenz und Verfügbarkeit jedes Dienstes, TrueNAS-Widgets, Warnungen über ntfy, Discord, Pushover, einen signierten Webhook oder Browser-Push. → [Monitoring](./monitoring.md), [Benachrichtigungen](./benachrichtigungen.md)
- **Startseite**: Jedes Konto ordnet seine eigenen Widgets (Releases, Warteschlangen, Anfragen, Aktivität, Durchsatz, Verknüpfungen…) in einem Raster an, unter einer Liste **Zu erledigen** mit dem, was Aufmerksamkeit braucht. → [Dashboard](./dashboard.md)
- **Benutzer und Zugriff**: Administratoren und Benutzer, Lese-, Anfrage- oder Schreibzugriff pro Dienst und pro Instanz, Anmeldung mit Plex und Import von Plex-Benutzern, Aktivitätsprotokoll. → [Benutzer und Zugriff](./benutzer.md)
- **Mobile und PWA**: Mobile-First-Oberfläche, als App installierbar, schwebendes Dock, langes Drücken zum Auswählen, Ziehen zum Aktualisieren; dunkles und helles Theme, Englisch, Französisch, Spanisch, Deutsch, Italienisch und europäisches Portugiesisch. → [Mobile App](./mobile-app.md)

## Benutzer und Rollen

| Rolle             | Wer                                  | Was sie tun kann                                                                                                                                     |
| ----------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Administrator** | Vom Einrichtungsassistenten angelegt | Alles: Dienstkonfiguration, Einstellungen, Verwaltung von Radarr/Sonarr/Prowlarr/Bazarr/Seerr, Download-Clients, Hinzufügungen und Löschungen        |
| **Benutzer**      | Von einem Administrator angelegt     | Die Dienste, die der Administrator ihm öffnet, schreibgeschützt, Anfragen (Seerr) oder Lesen und Schreiben, pro Dienst und pro Radarr/Sonarr-Instanz |

Konten und ihr Zugriff werden unter **Einstellungen → Benutzer** verwaltet ([Benutzer und Zugriff](./benutzer.md)). Jedes Konto verwaltet sein **Profil** (Anzeigename, E-Mail, Passwort, Avatar) und seine **Anzeigeeinstellungen**: die Ansicht, mit der sich die Radarr- und Sonarr-Bibliotheken und die Buchseiten (Chaptarr, BookOrbit, Audiobookshelf, Audible) öffnen, die Ansicht und der Filter der Torrent-Liste, die Sortierung der Seite Downloads, die **Aktualisierungsrate** und die Einträge des mobilen **Docks**. Diese Einstellungen folgen dem Konto auf jedes Gerät.

Die **Aktualisierungsrate** legt fest, wie oft die Live-Daten jeder Seite neu gelesen werden:

| Rate       | Geschwindigkeiten und Warteschlangen | System (TrueNAS) | Aktuelle Wiedergaben | Monitoring und Zustand |
| ---------- | ------------------------------------ | ---------------- | -------------------- | ---------------------- |
| **Eco**    | alle 9 s                             | alle 30 s        | alle 30 s            | alle 90 s              |
| **Normal** | alle 3 s                             | alle 10 s        | alle 10 s            | alle 30 s              |
| **Fast**   | jede Sekunde                         | alle 2 s         | alle 5 s             | alle 15 s              |

Das sind die Werte der wichtigsten Seiten (Torrent-Liste, TrueNAS-Seite, Seite Aktivität, Seite Monitoring): Jede Aktualisierung einer Familie folgt derselben Regel (Eco: dreimal seltener; Fast: bis zur Untergrenze der Familie). Mehrere Tabs oder Konten im Modus **Fast** führen nie dazu, dass Hubarr einen Dienst öfter als einmal pro Sekunde für dieselben Daten aufruft. Ein Tab, der länger als 15 Sekunden verborgen ist, liest nichts mehr, bis er wieder angezeigt wird.

## Zentrale Konzepte

| Konzept             | Definition                                                                                                                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Dienst**          | Eine Drittanwendung, die Hubarr steuert (insgesamt 17, siehe unten). Ein Dienst ist _konfiguriert_ (URL und Zugangsdaten gespeichert), _aktiviert_ oder nicht, und _im Menü angezeigt_ oder nicht.                                                                 |
| **Instanz**         | Eine Installation eines Dienstes. Radarr, Sonarr und Lidarr akzeptieren **mehrere Instanzen** (zum Beispiel „Filme“ und „Filme 4K“); eine ist die _Standard_-Instanz. Jede Instanz hat einen **Slug**, der in Adressen verwendet wird (`/medias/movies-4k/films`). |
| **Bibliothek**      | Alle Filme (Radarr) oder Serien (Sonarr) einer Instanz mit ihrem Status: überwacht, heruntergeladen, fehlend, unter dem Qualitäts-Cutoff.                                                                                                                          |
| **Warteschlange**   | Laufende Downloads, wie Radarr oder Sonarr sie sehen, mit ihren Problemen (Import blockiert, Fehler).                                                                                                                                                              |
| **Release**         | Eine herunterladbare Version eines Films oder einer Episode, von den Indexern gefunden, die manuell geladen werden kann.                                                                                                                                           |
| **Indexer**         | Eine Quelle von Releases, von Prowlarr verwaltet und mit Radarr und Sonarr synchronisiert.                                                                                                                                                                         |
| **Download-Client** | qBittorrent, Transmission, Deluge (Torrent) oder SABnzbd, NZBGet (Usenet).                                                                                                                                                                                         |
| **Anfrage**         | Eine Film- oder Serienanfrage, die ein Medienserver-Benutzer in Seerr stellt und die genehmigt oder abgelehnt wird.                                                                                                                                                |
| **Merkliste**       | Eine Liste von TMDB-Titeln, die man im Blick behalten will, von der Installation gemeinsam genutzt, mit Notizen.                                                                                                                                                   |
| **Zustand**         | Ob jeder Dienst und jede Instanz erreichbar ist, laufend geprüft.                                                                                                                                                                                                  |

## Unterstützte Dienste

| Familie           | Dienste                                                               | Rolle in Hubarr                                                                                  |
| ----------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Bibliotheken      | **Radarr**, **Sonarr** (mehrere Instanzen)                            | Filme und Serien: durchsuchen, hinzufügen, überwachen, suchen, Dateien verwalten, administrieren |
| Indexer           | **Prowlarr**                                                          | Indexer, manuelle Suche, Anwendungen, System                                                     |
| Untertitel        | **Bazarr**                                                            | Fehlende Untertitel, manuelle und automatische Suche, Verlauf                                    |
| Torrent-Downloads | **qBittorrent**, **Transmission**, **Deluge**, plus **Gluetun** (VPN) | Liste, Details, Massenaktionen, Hinzufügen, Limits, VPN-Status                                   |
| Usenet-Downloads  | **SABnzbd**, **NZBGet**                                               | Warteschlange, Verlauf, Pausieren und Fortsetzen, Geschwindigkeitslimit, NZB hinzufügen          |
| Anfragen          | **Seerr** (Jellyseerr / Overseerr)                                    | Anfragen, Benutzer, Einstellungen                                                                |
| Aktivität         | **Tautulli** (Plex), **Tracearr**, **Emby**, **Jellyfin**, **Plex**   | Aktive Streams, Verlauf, Statistiken, Diagramme                                                  |
| Metadaten         | **TMDB**                                                              | Entdecken, Details, Trends, Empfehlungen, Merkliste                                              |
| Infrastruktur     | **TrueNAS**                                                           | CPU, Speicher, Netzwerk und ZFS-Pools, Monitoring                                                |

## Module

### Dashboard

Standard-Startseite. Ein Banner (Begrüßung, ein hervorgehobener Titel), Zähler, dann unabhängige Abschnitte: Releases der nächsten 7 Tage, Warteschlangen, offene Anfragen, Dienstzustand, Wiedergabeaktivität, Übertragungen, Merkliste, Trends, kürzlich hinzugefügt. Jeder Abschnitt lädt für sich: Ein ausfallender Dienst verhindert nicht die Anzeige der anderen. Jedes Konto ordnet seine eigene Startseite in Widgets an (Position, Größe, Sichtbarkeit). Details: [Dashboard](./dashboard.md).

### Filme und Serien

Für jede Radarr- oder Sonarr-Instanz: filterbare, sortierbare Bibliothek (Raster, Liste, Tabelle), Detailseite (Dateien, Verlauf, Besetzung, bei Serien Episoden nach Staffel), interaktive Release-Suche, Massenaktionen (Überwachung, Qualitätsprofil, Tags, Löschen), zusätzliche Seiten (Warteschlange, Verlauf, Fehlend, Cutoff nicht erreicht, Sperrliste, Sammlungen, Kalender). Ein Administrator kann einen Titel von jedem Bildschirm aus hinzufügen (schnelles Hinzufügen). Die vollständige Verwaltung von Radarr und Sonarr (Profile, benutzerdefinierte Formate, Indexer, Clients, Listen, Benachrichtigungen, Benennung, Aufgaben, Protokolle, Sicherungen…) ist integriert: siehe [Radarr/Sonarr-Verwaltung](./arr-verwaltung.md). Für Administratoren schlägt die Seite **Bereinigung** Titel zum Entfernen vor: seit Monaten nicht gesehen oder von allen gewählten Konten gesehen, laut Plex und Tracearr, sortiert nach dem Speicherplatz, den sie freigeben würden (siehe [Bereinigungsvorschläge](./bereinigung.md)). Die Seite **Verwaiste Dateien** listet die Dateien der Stammordner auf, die keine Anwendung nutzt (nicht erfasste Videos, in Plex oder Emby fehlende Videos, verirrte Extras, leere Ordner), mit Import und Aktualisierung des Medienservers (siehe [Verwaiste Dateien](./verwaiste-dateien.md)).

### Downloads

Die Seite **Downloads** (`/telechargements`) vereint alle Clients in einer Liste, aufgebaut wie eine Client-Seite: oben eine Statistikkarte mit Download- und Upload-Geschwindigkeit, freiem Speicherplatz (mit einer Anzeige der Datenträgerkapazität, wenn Radarr oder Sonarr den Datenträger des Download-Ordners sehen), Ratio, VPN und **Geschwindigkeitslimit**, dann Filter nach Client (mit Zählern; ausgeblendet, wenn nur ein Client eingerichtet ist), Status (einschließlich **Aktiv**: etwas wird gesendet oder empfangen) und Kategorie, alle mit Zählern, in einem linken Panel auf Bildschirmen ab 1600 px Breite oder sonst als Chips, und eine Sortierung (Aktive zuerst, zuletzt hinzugefügt, Name, Fortschritt, Größe, Geschwindigkeiten, bald fertig), dann eine Tabelle (auf dem Smartphone eine Karte pro Eintrag) mit Release-Name, Status, Client, Fortschritt, Größe, Geschwindigkeiten, Restzeit und Datum des Hinzufügens (Torrents und SABnzbd; NZBGet liefert es nicht), einem Pause-/Fortsetzen-Button pro Zeile und, bei einem von Radarr oder Sonarr geladenen Download (Torrent oder SABnzbd-Eintrag), einem Button, der die Release-Seite auf ihrem Indexer in einem neuen Tab öffnet (die _Info-URL_ von Radarr und Sonarr, auch mit Zugriff **Lesen**). Der Statusfilter und die Sortierung starten mit den Einstellungen deines **Profils** (Torrent-Statusfilter, Sortierung der Downloads). Ein Klick auf einen Torrent öffnet sein Datenblatt (Dateien, Tracker, Peers, Aktionen, Löschen); auf dem Smartphone öffnet er zuerst eine Vollbild-Detailansicht: Name, Fortschritt in großer Schrift mit dem Status, Geschwindigkeiten und Restzeit, der verknüpfte Film oder die Serie (Radarr- oder Sonarr-Kategorie), Größe, Seeds und Peers, Ratio, Kategorie, Datum des Hinzufügens und Ordner, mit einer Leiste unten zum Pausieren oder Fortsetzen, Erzwingen des Starts (qBittorrent), Öffnen des vollständigen Datenblatts und Löschen; **Hinzufügen** (ein schwebender Button über dem Dock auf dem Smartphone, mit Auswahl des Clients, wenn es mehrere gibt) und **Geschwindigkeitslimit** öffnen dieselben Fenster wie auf der Client-Seite, für den gefilterten Client oder einen aus einem Menü gewählten (**Hinzufügen** deckt auch SABnzbd und NZBGet ab: NZB-Links und `.nzb`-Dateien, mit einer Kategorie); ein Usenet-Eintrag öffnet sein Datenblatt (Status, Größen, Fortschritt, Geschwindigkeit, Restzeit, Fehlergrund) mit **Löschen**; beim Hinzufügen wird der Zielordner wie in der Weboberfläche des Clients vorgeschlagen (sein Standardordner oder der Ordner der gewählten Kategorie). **Alle pausieren** und **Alle fortsetzen** wirken auf den gefilterten Client oder auf alle Clients. Jeder Client behält seine Seite, mit einer Ansicht für die drei Torrent-Clients und einer für die zwei Usenet-Clients: Zähler nach Status, Geschwindigkeiten, serverseitig paginierte und gefilterte Liste, Mehrfachauswahl, Massenaktionen, Datenblatt (Dateien, Tracker, Peers), Hinzufügen per Link oder Datei, Geschwindigkeitslimits. Ein mit einem Film oder einer Serie verknüpfter Torrent verlinkt auf dessen Seite. Die VPN-Karte (Gluetun) zeigt die öffentliche IP und den weitergeleiteten Port. Auf jeder Seite zeigt der Eintrag **Downloads** des Seitenmenüs die gesamte Download-Geschwindigkeit aller Clients in Grün an, solange etwas heruntergeladen wird, über den Live-Stream übertragen (keine zusätzlichen Anfragen).

### Indexer und Untertitel

Prowlarr: Indexer-Liste mit Statistiken, Tests, Massenaktionen, manueller Suche und Laden, Anwendungen und Einstellungen. Bazarr: fehlende Untertitel, Suche pro Provider, Download, Verlauf.

### Anfragen

Seerr: Anfragenliste mit Genehmigen, Ablehnen, Wiederholen und Löschen; Benutzerverwaltung (Berechtigungen, Kontingente, Import); Diensteinstellungen.

### Aktivität

Eine Seite für Tautulli, Tracearr, Emby, Jellyfin und Plex: aktive Streams (Qualität, Transkodierung, Bandbreite), Verlauf und Statistiken, aus allen Quellen neu berechnet, eine von mehreren Quellen gesehene Wiedergabe wird einmal gezählt, Filter nach Server; dann die eigenen Tabs jeder Anwendung (dein Wiedergabefortschritt, Benutzer, Vergleich, detaillierte Statistiken von Tautulli). Siehe [Aktivität](./aktivitaet.md).

### Entdecken, Kalender und Suche

- **Entdecken** (TMDB): thematische Abschnitte, Filter, Details, Sammlungen, Personen und für jeden Titel sein Status in deinen Bibliotheken. Gemeinsame **Merkliste** mit Notizen.
- **Kalender**: Filmveröffentlichungen und Ausstrahlungstermine von Episoden aus allen Instanzen, Monats-, Wochen- und Listenansicht und ein iCal-Feed zum Import in einen Kalender.
- **Globale Suche** (`Ctrl+K`): zuerst deine Film-, Serien-, Musik- und Buchbibliotheken, tippfehlertolerant, mit Filtern nach Typ, Status und Jahr, dann TMDB, mit Suchverlauf.

### Einstellungen

Nur für Administratoren: Dienstverbindung und -test, Radarr/Sonarr-Instanzen, Anzeigeeinstellungen (Startseite, Formate, Zeitzone), Dashboard-Layout, Dienstsprachen, Export und Import der Konfiguration. Details: [Einstellungen](./einstellungen.md).

## Typische Abläufe

**Einen angefragten Film hinzufügen.** Eine Anfrage trifft in Seerr ein → sie erscheint im Dashboard unter _Offene Anfragen_ → der Administrator genehmigt sie → Seerr übergibt sie an Radarr → der Download erscheint in der _Warteschlange_ und in der Client-Ansicht → nach dem Import landet der Film unter _Kürzlich hinzugefügt_ und in der Bibliothek.

**Ein schlechtes Release ersetzen.** Filmseite → _Interaktive Suche_ → ein Release wählen (Qualität, Größe, Indexer, Score) → _Laden_ → in der Warteschlange verfolgen; das alte Release kann auf die Sperrliste gesetzt werden.

**Einen Ausfall diagnostizieren.** Das Zustandssymbol wird orange → das Menü nennt den nicht erreichbaren Dienst → seine Seite zeigt ein Banner mit der Ursache (Timeout, Zugangsdaten abgelehnt…) und einen Button _Erneut versuchen_; der Verbindungstest in den Einstellungen liefert die vollständige Diagnose.

## Geschäftsregeln

- **Einrichtung**: Solange es keinen ersten Administrator gibt, führt jede Seite zum Assistenten. Nach dem Anlegen des Kontos führt er den Administrator durch das Verbinden der Dienste und die ersten Einstellungen, danach schließen sich seine ersten Schritte für immer.
- **Anmeldung**: 5 Fehlversuche in 15 Minuten sperren die Anmeldung für dieses Konto und diese IP-Adresse, bis das Zeitfenster endet; nach 10 Versuchen auf ein Konto von beliebiger Stelle wartet jeder Versuch eine sich verdoppelnde Zeit, außer von den Adressen, von denen es sich kürzlich angemeldet hat. Eine Sitzung dauert 7 Tage nach dem letzten Besuch.
- **Passwort**: mindestens 8 Zeichen. Kein Zurücksetzen per E-Mail: Ein Kommandozeilenwerkzeug übernimmt das und schließt alle Sitzungen des Kontos.
- **Geheimnisse**: Ein gespeicherter API-Schlüssel oder ein Passwort wird nie an den Browser zurückgesendet; ein leer gelassenes Feld behält den vorhandenen Wert.
- **Dienstadressen**: Andere Schemata als `http`/`https` und Link-Local-Adressen (Cloud-Metadaten) werden abgelehnt; Adressen im lokalen Netzwerk werden akzeptiert.
- **Nicht verfügbare Dienste**: Ein nicht konfigurierter oder deaktivierter Dienst verschwindet aus dem Menü, und seine Seite verweist auf die Einstellungen; ein nicht erreichbarer Dienst zeigt ein Banner, ohne den Rest der App zu blockieren.
- **Mutationen**: Jede Aktion, die den Zustand ändert (Hinzufügen, Löschen, Genehmigen…), erfordert eine gültige Sitzung und ein Anti-CSRF-Token.
- **Daten**: Hubarr speichert nur seine eigene Konfiguration, die Konten und die Merkliste sowie eine Kopie der Wiedergabeverläufe von Plex, Tautulli und Tracearr (365 Tage), damit nur aktuelle Wiedergaben erneut abgefragt werden. Bibliotheken, Warteschlangen und andere Verläufe bleiben in den Diensten und werden bei jedem Besuch gelesen (mit kurzem Cache).

## Sprachen, Theme und Barrierefreiheit

Die Oberfläche ist auf **Englisch**, **Französisch**, **Spanisch**, **Deutsch**, **Italienisch** und **europäischem Portugiesisch** verfügbar. Hubarr hat ein einziges Theme, standardmäßig dunkel, mit einer hellen Variante: **Einstellungen → Anzeige** (Administratoren) bietet **Hell**, **Dunkel** oder **Auto** (folgt dem System), der Hell/Dunkel-Button unten im Seitenmenü (die Seite **Mehr** auf dem Smartphone) wechselt zwischen beiden, und die Wahl wird von jedem Browser gespeichert. Jeder Dienst wird durch ein kleines Farbquadrat neben seinem Namen markiert. Die Oberfläche verwendet Sora für Überschriften und DM Sans für Text und Zahlen, mit JetBrains Mono nur für Code (Protokolle, Pfade), alles von Hubarr selbst ausgeliefert. Die Oberfläche ist per Tastatur bedienbar und folgt den empfohlenen Kontrastverhältnissen.

## Herkunft

Hubarr ist von [Prismarr](https://github.com/Shoshuo/Prismarr) inspiriert, von dem es einige Elemente übernimmt und anpasst. Es steht unter der Lizenz AGPL-3.0-or-later; siehe die Datei `NOTICE.md` des Repositorys.

Wie sich Hubarr von Prismarr und von StreamForge, einem anderen Projekt derselben Art, unterscheidet: siehe den [Vergleich](./vergleich.md).
