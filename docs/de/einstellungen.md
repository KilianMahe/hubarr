# Einstellungen

Die Seite **Einstellungen** (`/admin/settings`, über das Kontomenü oder das Ende des Seitenmenüs) ist nur für Administratoren. Ihre Bereiche sind in sechs Gruppen sortiert, und jeder Bereich hat eine eigene Adresse, praktisch als Lesezeichen:

| Gruppe                 | Bereiche                                                                                                                                                                                                                                                                       | Adresse                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Dienste**            | [Externe Dienste](#externe-dienste)                                                                                                                                                                                                                                            | `/admin/settings/services`                                                                                                         |
| **Benutzer**           | [Benutzer](#benutzer)                                                                                                                                                                                                                                                          | `/admin/settings/users`                                                                                                            |
| **Oberfläche**         | [Anzeige](#anzeige), [Sprachen](#sprachen)                                                                                                                                                                                                                                     | `/admin/settings/interface/display`, `…/interface/languages`                                                                       |
| **Automatisierung**    | [Aufgaben](#geplante-aufgaben), [Blockierte Downloads](#blockierte-downloads), [Wiedergabe-Warnungen](#wiedergabe-warnungen), [Bereinigung](#bereinigung), [Verwaiste Dateien](#verwaiste-dateien), [Automatische Sprachen](#automatische-sprachen), [Monitoring](#monitoring) | `/admin/settings/automation/tasks`, `…/stalled`, `…/playback-alerts`, `…/cleanup`, `…/orphans`, `…/plex-languages`, `…/monitoring` |
| **Benachrichtigungen** | [Benachrichtigungen](#benachrichtigungen)                                                                                                                                                                                                                                      | `/admin/settings/notifications`                                                                                                    |
| **System**             | [Sicherung](#sicherung), [Aktivitätsprotokoll](#aktivitatsprotokoll), [Protokolle](#protokolle)                                                                                                                                                                                | `/admin/settings/system/backup`, `…/audit`, `…/logs`                                                                               |

Am Computer sind die sechs Gruppen Tabs unter dem Seitentitel, und eine Gruppe mit mehreren Bereichen zeigt sie als Chips unter den Tabs; `/admin/settings` öffnet **Externe Dienste**. Der Inhalt ist höchstens 1000 px breit, Einstellungen erscheinen als Zeilen (Titel und Hilfe links, Bedienelement rechts). Auf dem Smartphone listet `/admin/settings` die Bereiche in Karten nach Familien gruppiert; jeder öffnet sich als Seite, deren Titel ihn benennt und deren Untertitel seine Gruppe nennt, mit einem Zurück-Button zur Liste. Frühere Adressen (`/admin/settings#section-users`…) führen weiterhin zu ihrem Bereich.

**Einstellungen durchsuchen** findet eine Einstellung anhand ihres Namens oder ihres Hilfetexts, in der Sprache der Oberfläche, ohne Beachtung von Groß-/Kleinschreibung und Akzenten: Das Feld sitzt am Computer rechts vom Titel und auf dem Smartphone über der Liste der Bereiche. Die Ergebnisse sind nach Bereich gruppiert, die besten Treffer zuerst, und enthalten Bereiche und Dienste nach Namen; Einstellungen eines nicht konfigurierten Dienstes werden ausgelassen. Verwende die Pfeiltasten und **Enter** oder klicke auf ein Ergebnis: Sein Bereich öffnet sich, die Seite scrollt zur Einstellung, hebt sie kurz hervor und setzt den Cursor darauf. **Escape** schließt die Liste und leert dann das Feld.

## Externe Dienste

Die Dienste sind nach Kategorien gruppiert: Medien (TMDb, Radarr, Sonarr, Lidarr, Chaptarr, Audible, BookOrbit, Audiobookshelf), Indexer und Anfragen (Prowlarr, Seerr), Downloads (qBittorrent, Deluge, Transmission, SABnzbd, NZBGet, Gluetun), Monitoring (Tautulli, Tracearr, Emby, Jellyfin, Plex, Bazarr) und Infrastruktur (TrueNAS, Glances, gpu-dashboard). Verbundene Dienste stehen zuerst, aufgeklappt.

Der Bereich **Externe Dienste** zeigt neben seinem Titel, wie viele Dienste verbunden sind, mit einem Suchfeld rechts. Die Dienste sind nach Familie gruppiert, eine Karte pro Familie, jeder Dienst eine aufklappbare Zeile (Chevron); jeder zeigt seinen Status als Punkt (**Online**, **Nicht erreichbar**, **Nicht konfiguriert**…). Bei Radarr und Sonarr ist jede Instanz eine Zeile: ihre Farbmarkierung, Name und Badge **Standard**, URL, Status (oder das Ergebnis des letzten Tests), **Im Menü**, der Aktivierungsschalter, **Testen**, **Bearbeiten** und ein Menü (als Standard festlegen, löschen); auf dem Smartphone ist **Im Menü** ein Schalter neben **Bearbeiten**, und das Aktivieren der Instanz wandert in ihr Menü. **+ Radarr-Instanz hinzufügen** steht darunter.

Für jeden Dienst:

- **URL** und **Zugangsdaten** (API-Schlüssel oder Benutzername und Passwort). Ein gespeicherter Schlüssel oder ein Passwort wird nie wieder angezeigt: Lass das Feld leer, um ihn zu behalten, oder gib einen neuen Wert ein, um ihn zu ersetzen.
- **Testen** prüft die Verbindung mit den eingegebenen Werten, auch vor dem Speichern. Bei einem Fehler erfährst du den Grund: Dienst nicht erreichbar, Zugangsdaten abgelehnt, Zugriff verweigert (403), falsche URL (404), Dienstfehler oder Host von SABnzbd abgelehnt (`host_whitelist`).
- **Leeren** (Benutzername und Passwort von qBittorrent, Deluge, Transmission, NZBGet) leert die Zugangsdaten ausdrücklich, nützlich, wenn ein Proxy sich im Namen des Dienstes authentifiziert.
- **Aktiviert** schaltet einen Dienst ab, ohne seine Konfiguration zu verlieren: Hubarr fragt ihn nicht mehr ab und behandelt ihn als nicht konfiguriert.
- **Menü** zeigt oder verbirgt ihn im Seitenmenü (bei Radarr und Sonarr wird es pro Instanz festgelegt: siehe unten).
- **Entfernen** löscht seine gesamte Konfiguration, Geheimnisse eingeschlossen.

URLs wie `file://`, `gopher://`… und Link-Local-Adressen (`169.254.x.x`, Cloud-Metadaten) werden abgelehnt. Adressen in deinem lokalen Netzwerk (`192.168.x.x`, `10.x.x.x`) werden akzeptiert.

### Dienstverwaltung

Die Karten von Prowlarr und Seerr haben neben **Speichern** einen Button **Einstellungen**; bei Radarr und Sonarr ist es das Zahnrad-Symbol neben dem Test-Button jeder aktivierten Instanz. Er öffnet eine eigene Seite für die Einstellungen des Dienstes in Hubarr, mit zwei Tab-Reihen: den **Gruppen** (Konfiguration, System…), dann den **Seiten** der Gruppe (Profile, Indexer, Clients, Benachrichtigungen, Allgemein, Status, Aufgaben, Protokolle, Sicherungen, Updates…). Jede Seite behält ihre Adresse und bietet einen Button **Zurück zu den Einstellungen**. Auf dem Smartphone sind die Gruppen die Tabs unter dem Titel (ein Tippen auf eine Gruppe listet ihre Seiten), und der Titel nennt den Dienst und die Seite („Sonarr · Aufgaben“).

### Mehrere Radarr- oder Sonarr-Instanzen

Radarr und Sonarr akzeptieren mehrere Instanzen (zum Beispiel „Radarr“ und „Radarr 4K“):

- die erste Instanz wird zur **Standardinstanz**; du kannst eine andere wählen;
- die **URL-Kennung** (Slug), vom Namen abgeleitet, erscheint in Adressen (`/medias/radarr-4k/films`): Ändern bricht Lesezeichen;
- eine **deaktivierte** Instanz verschwindet aus dem Menü; das Deaktivieren oder Löschen der letzten aktivierten Instanz blendet den Dienst aus;
- **Im Menü** zeigt oder verbirgt eine Instanz im Seitenmenü (es ersetzt den dienstweiten Schalter **Menü**); der Dienst verlässt das Menü, wenn keine seiner Instanzen darin ist;
- jede Zeile zeigt den Status der Instanz mit ihrer Antwortzeit (**Online · 38 ms**), wie bei den anderen Diensten;
- das **Standard-Qualitätsprofil** wird beim schnellen Hinzufügen vorausgewählt.
- die **Farbmarkierung** wird aus einer Palette von zehn in beiden Themes lesbaren Farbtönen gewählt (oder **Standard**: die Dienstfarbe für die erste Instanz, danach ein wechselnder Farbton); sie markiert die Instanz im Seitenmenü, in Instanzauswahlen, im Kalender und in den Hinzufügen-Buttons und wird in Sicherungen gespeichert.

## Dienstzustand

Für Administratoren zählt der Eintrag **Dienste** des Seitenmenüs (die Seite **Mehr** auf dem Smartphone) die konfigurierten Dienste, die antworten, und öffnet die Seite [**Monitoring**](./monitoring.md). Ein nicht erreichbarer Dienst oder eine nicht erreichbare Instanz erhält außerdem einen roten Punkt im Seitenmenü. Der Zustand wird jede Minute geprüft; ein als nicht erreichbar erkannter Dienst wird 10 Sekunden lang nicht erneut abgefragt. Die Details fehlgeschlagener Aufrufe (Status, Netzwerkfehlercode, Dauer) stehen auf der Seite [**Protokolle**](./fehlerbehebung.md#logs-page).

Wenn ein Dienst nicht antwortet, zeigt seine Seite ein Banner mit dem Grund; **Erneut versuchen** prüft sofort noch einmal. Die Seite eines nicht konfigurierten Dienstes führt zu diesen Einstellungen, die Seite eines deaktivierten Dienstes zur Startseite.

## Benutzer

Konten, die sich bei Hubarr anmelden können, ihre Rolle und ihr Zugriff auf jeden Dienst: siehe [Benutzer und Zugriff](./benutzer.md).

## Anzeige

Am Computer sind die Einstellungen in Karten gruppiert (**Allgemein**, **Datum und Uhrzeit**, **Live-Daten**), mit kurzen Auswahlmöglichkeiten als segmentierte Bedienelemente, langen Listen als Dropdowns und Ein/Aus-Einstellungen als Schalter; Datums- und Uhrzeitformate zeigen eine Vorschau (**Vorschau: 21/04/2026**). Auf dem Smartphone sind es Felder in einer Karte **Einstellungen**. Jede Änderung auf dieser Seite wird gespeichert und sofort angewendet, ohne Speichern-Button (**Gespeichert** erscheint neben dem Titel); schlägt das Speichern fehl, kehrt der vorherige Wert zurück.

- **Theme**: **Hell**, **Dunkel** oder **Auto**, spezifisch für diesen Browser. **Auto** folgt der Hell/Dunkel-Einstellung deines Systems und wechselt, wenn sie sich ändert. Der Hell/Dunkel-Button des Seitenmenüs erzwingt das Gegenteil des angezeigten Themes.
- **Startseite**: Dashboard, Suche (TMDb), Filme, Serien, qBittorrent oder zuletzt besuchte Seite. Ist die gewählte Seite nicht verfügbar, öffnet Hubarr den ersten konfigurierten Dienst.
- **Toasts**: Wenn deaktiviert, zeigen nur noch Fehler einen Toast; Bestätigungen deiner Aktionen gehen dann in die [Benachrichtigungszentrale](./dashboard.md#benachrichtigungszentrale).
- **Zeitzone**, **Datums- und Uhrzeitformate**; standardmäßig die Systemzeitzone (`TZ`).
- **Aktualisierungsrate** von qBittorrent, Transmission und Deluge (nur für die konfigurierten Clients angezeigt), **Quelle der Live-Aktivität** und **Einträge pro Seite**.
- **Untertitel-Badges in Bibliotheken**: das Bazarr-Badge („Fehlend n“, „Untertitel“) auf den Postern von Radarr und Sonarr; Detailseiten zeigen die Sprachen immer ([Bazarr](./bazarr.md#untertitel-auf-detailseiten)).
- **Seitenmenü**: am Computer ein angehakter Chip pro Dienst und für den Kalender, nach Familie gruppiert, mit der Anzahl sichtbarer Einträge, **Alle ausblenden** und **Alle anzeigen**, und eine **Menüvorschau**, die die Einträge durchstreicht, deren Haken du entfernst; auf dem Smartphone eine Zeile pro Dienst, benannt nach seinem Menüeintrag (**Filme** · Radarr), ein nicht aktivierter Dienst ausgegraut; Entdecken (mit Explorer und Merkliste) und der Kalender sind Tabs der **Startseite**, zusammen mit ihrem Eintrag ausgeblendet. Darunter legt **Im Dock** die Einträge deines eigenen mobilen Docks fest (eine Einstellung deines Kontos, auch in deinem Profil: siehe [Erster Start](./erster-start.md#auf-dem-smartphone)).
- **Standardlayout der Startseite**: Reihenfolge (einen Abschnitt am Griff ziehen oder mit den Buttons Nach oben/Nach unten verschieben) und sichtbare Abschnitte, für Konten, die ihre eigene Startseite nicht angeordnet haben ([Layout](./dashboard.md#layout-widgets)).

::: tip Aktualisierungsrate und Echtzeit
Die Aktualisierungsrate eines Torrent-Clients steuert die globale Überwachung auf den Medienseiten: Anzahl der aktiven Downloads im Seitenmenü und eine Benachrichtigung in der [Benachrichtigungszentrale](./dashboard.md#benachrichtigungszentrale), wenn ein Download abgeschlossen ist (oder fehlschlägt), einmal über alle Tabs hinweg. `0` schaltet sie ab. Die Bildschirme aktualisieren sich über einen Echtzeit-Stream: Hubarr fragt jeden Dienst pro Intervall einmal ab, egal wie viele Tabs offen sind, und greift von selbst auf periodisches Polling zurück, wenn der Stream unterbrochen wird (Proxy, Netzwerk).
:::

**Zurücksetzen** stellt alle Einstellungen und das Dashboard-Layout auf ihre Standardwerte zurück.

## Sprachen

Die Oberflächensprache von Hubarr und die Metadatensprache von TMDb, dann die Oberflächensprache jedes verbundenen Dienstes: Radarr (Oberfläche und Filminfos, pro Instanz), Sonarr (Oberfläche, pro Instanz), Prowlarr und Seerr. Die eigenen Sprachen von Hubarr werden mit ihrem Eigennamen aufgeführt; die Sprachen der Dienste werden in der Sprache der Oberfläche benannt, unabhängig vom Dienst. Ein nicht erreichbarer Dienst wird markiert; die anderen werden trotzdem gespeichert.

## Geplante Aufgaben

Aufgaben, die Hubarr selbstständig auf dem Server ausführt, auch wenn niemand die App geöffnet hat. Sie sind **standardmäßig deaktiviert**. Für jede Aufgabe schaltet ein Administrator sie ein oder aus und wählt ihren **Zeitplan**: **In regelmäßigen Abständen** (alle 15 oder 30 Minuten, jede Stunde oder alle 2, 3, 6, 12 oder 24 Stunden), **Täglich zu einer festen Uhrzeit** (Stunde und Minute) oder **Wöchentlich** (Wochentag, Stunde und Minute); Änderungen werden sofort gespeichert. Die Karte zeigt den letzten Lauf und sein Ergebnis (mit etwaigen nicht erreichbaren Instanzen) sowie den nächsten geplanten Lauf. **Jetzt ausführen** startet sofort einen Lauf, auch wenn die Aufgabe deaktiviert ist.

Eine Aufgabe in regelmäßigen Abständen läuft ein Intervall nach ihrem vorherigen Lauf oder nach dem Speichern ihrer Einstellungen erneut; wenn Hubarr neu startet, kommt ihr erster Lauf ein volles Intervall nach dem Start. Eine tägliche Aufgabe läuft jeden Tag zur gewählten Uhrzeit, in der lokalen Zeit des Servers (das `TZ` des Containers), Sommerzeitwechsel eingeschlossen (eine beim Vorstellen der Uhren übersprungene Zeit läuft eine Stunde später); wenn Hubarr neu startet, wartet es auf das nächste Auftreten dieser Uhrzeit, ohne einen verpassten Lauf nachzuholen. Eine wöchentliche Aufgabe folgt denselben Regeln, einmal pro Woche am gewählten Tag. Jede Aufgabe läuft standardmäßig in regelmäßigen Abständen, außer **Metadaten kürzlich hinzugefügter Plex-Titel**, täglich um Mitternacht, und **Plex-Episoden noch TBA**, jeden Montag um 03:00.

| Aufgabe                                    | Was sie tut                                                                                                                                                                                                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Durch TBA-Titel blockierte Sonarr-Importe  | Startet **Aktualisieren & Scannen** für die Serie jedes Downloads, den Sonarr nicht importieren will, weil der Episodentitel noch „TBA“ lautet (siehe [Sonarr](./sonarr.md#durch-einen-tba-titel-blockierte-importe))                                                          |
| Automatischer Import von Radarr und Sonarr | Importiert abgeschlossene Downloads, die Radarr oder Sonarr nicht importieren konnten, wenn die Zuordnung sicher ist, auf den in der Aufgabe angehakten Instanzen (siehe [Automatischer Import](./automatischer-import.md))                                                    |
| Bereinigungsvorschläge                     | Listet auf der Seite Bereinigung die Titel auf, die lange nicht gesehen wurden oder von allen gewählten Konten gesehen wurden; löscht nichts (siehe [Bereinigungsvorschläge](./bereinigung.md))                                                                                |
| Verwaiste Dateien                          | Listet auf der Seite Verwaiste Dateien die Dateien der Stammordner von Radarr und Sonarr auf, die keine Anwendung nutzt; löscht nichts (siehe [Verwaiste Dateien](./verwaiste-dateien.md))                                                                                     |
| Metadaten neuer Plex-Einträge              | Aktualisiert die Metadaten jedes Films und jeder Episode, die seit dem letzten erfolgreichen Lauf zu Plex hinzugefügt wurden, um Titel zu korrigieren, die mit dem Titel „TBA“ oder ohne Zusammenfassung hinzugefügt wurden (siehe [Plex](./plex.md#metadaten-neuer-eintrage)) |
| Plex-Episoden mit Titel TBA                | Aktualisiert die Metadaten jeder Episode der Plex-Serienbibliotheken, deren Titel noch „TBA“ oder „TBD“ lautet, unabhängig vom Ausstrahlungsdatum (siehe [Plex](./plex.md#episoden-die-noch-tba-sind))                                                                         |

## Benachrichtigungen

Das Senden von Hubarr-Ereignissen an Kanäle (ntfy, Discord, Pushover, signierter Webhook): jeder Kanal mit seinen Einstellungen, Ereignissen und deren Priorität, eine Testnachricht pro Kanal, die für Links verwendete öffentliche Adresse und der Verlauf. Siehe [Benachrichtigungen](./benachrichtigungen.md).

## Blockierte Downloads

Verzögerung, bevor ein Download, der nicht mehr voranschreitet, unter **Zu erledigen** gemeldet wird, und optionaler automatischer Ersatz (entfernen, auf die Sperrliste setzen und erneut suchen). Siehe [Blockierte Downloads](./blockierte-downloads.md).

## Wiedergabe-Warnungen

Regeln für die laufenden Streams (zu viele gleichzeitige Transkodierungen, Gesamtbandbreite überschritten, 4K-Datei transkodiert), ihre Limits und die letzte Messung, mit **Jetzt prüfen**. Siehe [Wiedergabe-Warnungen](./wiedergabe-warnungen.md).

## Bereinigung

Regeln der Bereinigungsvorschläge (seit N Monaten nicht gesehen, von allen gewählten Konten gesehen), geschützte Tags, verschonte Seerr-Anfragen und ausgeschlossene Titel, verwendet von der Seite Bereinigung. Siehe [Bereinigungsvorschläge](./bereinigung.md).

## Verwaiste Dateien

Pfadzuordnungen zwischen den Medienservern (Plex, Emby, Jellyfin) und Radarr/Sonarr, erkannt, wenn keine festgelegt ist, und ignorierte Pfade, verwendet von der Seite Verwaiste Dateien. Siehe [Verwaiste Dateien](./verwaiste-dateien.md).

## Automatische Sprachen

Überträgt die Audiospur und die Untertitel, die ein Plex-Benutzer bei einer Episode wählt, auf die anderen Episoden der Serie: Bereich, Untertitel, neue Episoden, Benachrichtigung, einbezogene Benutzer und die letzten Änderungen. Siehe [Automatische Sprachen](./automatische-sprachen.md).

## Monitoring

Prüfintervall, Verzögerung vor der Benachrichtigung **Dienst nicht erreichbar** und Update-Prüfungen auf GitHub, verwendet von der Seite [Monitoring](./monitoring.md); ihr Einstellungs-Button führt hierher. Siehe [Monitoring-Einstellungen](./monitoring.md#einstellungen).

## Sicherung

- **Exportieren** lädt eine JSON-Datei mit den Einstellungen, dem Layout, der Sichtbarkeit im Seitenmenü, den URLs und Benutzernamen der Dienste und den Radarr/Sonarr-Instanzen herunter. **Kein API-Schlüssel und kein Passwort** ist enthalten.
- **Importieren** liest eine solche Datei wieder ein (höchstens 64 KB). Der Import fügt hinzu oder aktualisiert, löscht nie; eine vorhandene Instanz oder ein vorhandener Dienst behält seine Geheimnisse, es sei denn, die Datei ändert sein Schema, seinen Host oder Port: API-Schlüssel und Passwort werden dann geleert, damit eine manipulierte Datei sie nicht an einen anderen Server senden kann. Gib die Schlüssel und Passwörter anschließend erneut ein.

## Aktivitätsprotokoll

Wer was in Hubarr getan hat, für Administratoren. Jede über Hubarr vorgenommene Änderung wird aufgezeichnet, sobald sie ausgeführt oder abgelehnt wurde: Anmeldungen (einschließlich fehlgeschlagener Versuche, mit der eingegebenen E-Mail-Adresse), Abmeldungen, hinzugefügte, bearbeitete oder gelöschte Filme und Serien, gelöschte Dateien, manuelle Suchen, geladene Releases, manuelle Importe, Entfernungen aus der Warteschlange, Aktionen an Torrents und Usenet-Downloads, Seerr-Anfragen, Genehmigungen und Ablehnungen, Aktionen bei blockierten Downloads sowie Änderungen an Einstellungen, Instanzen und Konten. Die eigenen automatischen Aktionen von Hubarr (ein automatisch ersetzter blockierter Download) erscheinen unter **Hubarr (automatisch)**. Jede andere Änderung erscheint als **Andere Aktion**, mit der Anfrage, von der sie stammt. Das Ansehen von Seiten, das Testen einer Verbindung und das Anordnen der Startseite werden nicht aufgezeichnet.

Jeder Eintrag zeigt das Datum, das Konto und seine Rolle, die Aktion, ihr Ziel (Film- oder Serientitel, Konto, Instanz), den Dienst und die Instanz, das Ergebnis (**Erfolgreich** oder **Fehlgeschlagen**, mit dem Fehlercode), die IP-Adresse und einige Details. Es werden nur Felder behalten, die als unbedenklich bekannt sind (zum Beispiel, welche Felder eines Kontos geändert wurden, nie ihre Werte): Passwörter, API-Schlüssel und Request-Bodys werden nie aufgezeichnet.

- **Filter**: Konto (oder Hubarr oder anonyme Versuche), Aktion, Dienst, Ergebnis, Zeitraum (24 Stunden, 7 oder 30 Tage) und eine Suche in Ziel, Konto, Instanz und IP-Adresse. **Herunterladen (.csv)** exportiert die gefilterten Einträge (bis zu 50.000).
- **Aufbewahren für**: 7, 30, 90 (Standard), 180 oder 365 Tage. Ältere Einträge werden jeden Tag gelöscht, und sofort, wenn die Dauer verkürzt wird.

Jedes Konto sieht seine eigenen letzten Aktionen in seinem **Profil** (**Meine letzten Aktionen**).

## Protokolle

Die letzten von Hubarr gehaltenen Protokolleinträge, um einen Dienst zu diagnostizieren, der nicht antwortet: siehe [Seite Protokolle](./fehlerbehebung.md#logs-page). Die frühere Adresse `/admin/logs` führt zu diesem Bereich.
