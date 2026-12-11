# Sonarr verbinden

Hubarr steuert eine oder mehrere [Sonarr](https://sonarr.tv)-Instanzen (v4, API v3): Serienbibliothek, Serienseiten mit Staffeln und Episoden, Suchen, Download-Warteschlange und Übersichtsseiten. Diese Bildschirme sind Administratoren vorbehalten.

## Instanz hinzufügen

1. Kopiere in Sonarr den **API-Schlüssel** (_Settings → General → Security_).
2. Öffne in Hubarr **Einstellungen → Dienste → Sonarr** und klicke auf **Instanz hinzufügen**.
3. Gib einen **Namen** ein („Sonarr“, „Anime“ …), die **URL**, unter der Hubarr Sonarr erreicht (zum Beispiel `http://sonarr:8989`, wenn beide Container ein Docker-Netzwerk teilen), und den API-Schlüssel.
4. **Testen** prüft die Verbindung; anschließend speichern.
5. Optional: Wähle das **Standard-Qualitätsprofil**, das beim Hinzufügen einer Serie angeboten wird.

Die Kennung der Instanz (Slug) erscheint in den Adressen: `/medias/<slug>/series`. Bei mehreren Instanzen erhält jede ihre eigene Zeile unter **Serien** im Seitenmenü, mit ihrem Farbquadrat. Das Seitenmenü zeigt außerdem, wie viele Serien jede Instanz enthält, alle fünf Minuten aus dem Bibliotheks-Cache aktualisiert.

::: tip Netzwerkzugriff
Hubarr ruft Sonarr aus seinem eigenen Container auf: `localhost` bedeutet also Hubarr selbst. Verwende den Docker-Dienstnamen oder die Adresse des Host-Rechners.
:::

## Bibliothek

Auf einem Computer zeigt der Kopf der Seite **Serien** das Sonarr-Logo, **Serien** über dem Instanznamen, dann die Anzahl der Serien, die Größe der Bibliothek, die Sonarr-Version, den Stammordner (**+N**, wenn es mehrere gibt), seinen freien Speicherplatz und **Online** (oder **Nicht erreichbar**, in Rot); rechts befinden sich **Hinzufügen**, ein **⋮**-Menü und die Instanzeinstellungen. Auf dem Smartphone trägt der Titel **Serien** die Anzahl der Serien, mit runden Buttons zum Suchen, zum Wechseln der Ansicht, zum Öffnen des **⋮**-Menüs (das auch den **Auswahlmodus** enthält) und der Einstellungen; bei mehreren Instanzen wechselt die Auswahl neben **Serien** (auf dem Smartphone ein segmentiertes Steuerelement) die Instanz auf derselben Seite. Darunter zeigt die Seite die **Download-Warteschlange**, die **kommenden Episoden** der nächsten 14 Tage (einklappbare Karte) und Sonarr-Warnungen (Integritätsprobleme, blockierte Importe). Jede Warnung lässt sich mit ihrem Kreuz schließen: Sie bleibt auf diesem Gerät ausgeblendet, solange sich ihr Text nicht ändert. Die Warnungen werden nur mit Zugriff **Schreiben** auf die Instanz angezeigt.

- **Status-Chips** (alle, überwacht, fortlaufend, beendet, Anime, nicht überwacht, fehlende Episoden) mit den von Sonarr gelieferten Zahlen, der ausgewählte Chip invertiert; **Qualitäts-Cutoff** schließt die Reihe ab und öffnet diese Seite der Instanz. Auf einem breiten Bildschirm folgen sie dem Suchfeld und den **Filtern**, auf kleineren Bildschirmen und auf dem Smartphone stehen sie in einer eigenen, scrollbaren Reihe. Auf dem Smartphone öffnet sich das Suchfeld über den runden Such-Button neben dem Titel, und der schwebende Button **Filtern · Sortieren** über der Dock-Leiste öffnet die Filter.
- **Suche und Filter**: Genre, Sender und Sortierung (einschließlich Fortschritt) befinden sich in einem Panel, das über **Filter** geöffnet wird (das Badge zählt die aktiven Filter). Jeder aktive Filter erscheint als entfernbarer Chip unter der Werkzeugleiste, mit **Alle löschen**. Die Kriterien bleiben in der Seitenadresse erhalten.
- **Fehlende Sprache**: Wähle eine Sprache (deine Oberflächensprache steht zuerst) und **Fehlt in** (standardmäßig **Weder Audio noch Untertitel**, **Audio** oder **Untertitel**), um die Serien aufzulisten, bei denen mindestens eine Episodendatei sie nicht hat; jede Serie zeigt, wie viele Episoden betroffen sind (**4 Episoden betroffen**). Sonarr liefert Episodendateien nur Serie für Serie, daher analysiert Hubarr sie im Hintergrund, vier Serien gleichzeitig, und behält das Ergebnis eine Stunde: Beim ersten Mal weist eine Meldung darauf hin, dass die Analyse läuft, und die Liste füllt sich von selbst. Eingebettete Spuren stammen von Sonarr; externe Untertitel (`.srt`) stammen von Bazarr, wenn es deine einzige Sonarr-Instanz abdeckt, andernfalls weist ein Hinweis darauf hin, dass sie nicht berücksichtigt werden. Dateien, die Sonarr noch nicht analysiert hat, und, bei einem Audio-Kriterium, Dateien ohne festgelegte Audiosprache bleiben außen vor.
- **Ansichten**: Raster, Posterwand, detaillierte Liste, Tabelle oder Regale (fortlaufend, Anime, beendet, kommend, nicht überwacht). Der Punkt eines Posters zeigt seinen Zustand: komplett, aktuell, fehlende Episoden, kommend oder nicht überwacht; der Balken zeigt den Episodenfortschritt. Die Poster sind groß und abgerundet (sieben pro Reihe bei 1920 px Bildschirmbreite, zwei auf dem Smartphone), der Fortschrittsbalken liegt auf einer weichen Schiene. Die Icon-Buttons vor dem **Auswahlmodus** (auf dem Smartphone der Button **Anzeige** neben dem Titel) wechseln die Ansichten. Die Seite öffnet sich in der Ansicht, die du in deinem **Profil** gewählt hast (standardmäßig Raster auf einem Computer und detaillierte Liste auf dem Smartphone); eine über das Menü gewählte Ansicht gilt nur für den aktuellen Besuch.
- **Lesezeichen** auf einem Poster: die Serie überwachen oder nicht mehr überwachen, ohne sie zu öffnen.
- **Hinzufügen**: Suche eine Serie nach Titel. Jedes Ergebnis bietet **Ansehen** (seine TMDB-Seite oder seine Hubarr-Seite, wenn die Serie bereits in Sonarr ist) und **Hinzufügen**, das das Formular in zwei Gruppen öffnet: **Bibliothek** (Stammordner, Qualitätsprofil, Typ: Standard, täglich, Anime) und **Überwachung** (zu überwachende Episoden, Staffelordner, fehlende Episoden suchen, Tags). Das Ergebnis des Hinzufügens bleibt sichtbar, mit **Ansehen**, um die Serienseite zu öffnen. **Zurück** führt mit beibehaltener Suche zu den Ergebnissen; das Kreuz schließt das Fenster. Bevor du etwas eingibst, schlägt das Fenster die Trend-Serien dieser Woche vor (wenn TMDB konfiguriert ist): Ein Klick sucht den Titel und öffnet sein Formular. Auch der Button **Hinzufügen** einer mit **Ansehen** geöffneten TMDB-Seite führt zum Formular.
- **Auswahlmodus**: mehrere Serien gleichzeitig bearbeiten (Überwachung, Profil, Typ, Stammordner, Staffelordner), mit Tags versehen, Dateien umbenennen oder löschen. Auf dem Desktop wählt Shift+Klick einen Bereich aus.
- **Filteraktionen**: die gefilterten Serien aktualisieren oder die fehlenden Episoden der gefilterten Serien suchen.
- **Alle aktualisieren** und **RSS-Sync**, mit Fortschrittsanzeige bis zum Abschluss.

### Kommende Episoden

Der Tab **Demnächst** (`/medias/<slug>/series/prochains`) listet die Episoden der nächsten 14 Tage auf, ein Block pro Tag (heute, morgen, dann das Datum): Serie, Episode, Ausstrahlungszeit und Status (verfügbar, fehlend, wenn bereits ausgestrahlt, kommend). Eine Episode öffnet ihre Serienseite.

### Download-Warteschlange

Die Warteschlange hat einen eigenen Tab, **Warteschlange** (`/medias/<slug>/series/file-attente`); sie bleibt außerdem eingeklappt am Anfang der Bibliothek. Im Tab öffnet ein Serienname ihre Seite, und **Liste aktualisieren** bittet Sonarr, seine Download-Clients erneut zu prüfen, und lädt dann die Warteschlange neu.

Jeder Download zeigt Serie und Episode, seinen Fortschritt, seinen Status und die Meldungen von Sonarr. Jede Zeile bietet:

- **Release-Seite** (Pfeil-Icon, auch mit Zugriff **Lesen**): öffnet die Seite des Releases bei seinem Indexer in einem neuen Tab, so wie Sonarr sie unter _Info URL_ anzeigt; auch bei einem blockierten Download. Fehlt, wenn Sonarr sie nicht kennt (manuelles Release, Indexer ohne Seite, gelöschter Verlauf);
- **Aktualisieren & scannen**: Sonarr lädt die Serieninformationen neu und scannt ihre Dateien auf der Festplatte;
- **Import verwalten** (Schraubenschlüssel-Icon, orange bei blockiertem Import, Warnung oder Fehler): dasselbe Fenster wie im Dashboard, um Serie, Staffel, Episoden, Qualität und Sprachen jeder Datei vor einem manuellen Import zu korrigieren oder den Download mit den Optionen deiner Wahl zu entfernen (siehe [Blockierte Importe](./dashboard#blockierte-importe));
- den Download eines verzögerten Eintrags **erzwingen** und ihn **entfernen** (er wird auch aus dem Download-Client entfernt).

Es gibt keine Aktion für die gesamte Warteschlange: Jeder Download wird in seiner eigenen Zeile bearbeitet.

### Durch einen TBA-Titel blockierte Importe

Sonarr importiert keine kürzlich ausgestrahlte Episode, deren Titel noch „TBA“ (oder leer) ist: Der Download bleibt in der Warteschlange, bis Sonarrs eigene Aufgabe _Refresh Series_ alle 12 Stunden den echten Titel abruft. Die geplante Aufgabe **Durch TBA-Titel blockierte Sonarr-Importe** umgeht dieses Warten: Bei jedem Lauf durchsucht Hubarr die Warteschlange jeder aktivierten Sonarr-Instanz und startet **Aktualisieren & scannen** für die Serie jedes aus diesem Grund blockierten Downloads; Sonarr versucht den Import dann von selbst erneut. Die Aufgabe ist **standardmäßig deaktiviert**: Ein Administrator aktiviert sie und wählt ihre Häufigkeit (standardmäßig stündlich) unter **Einstellungen › Geplante Aufgaben** (siehe [Einstellungen](./einstellungen.md#geplante-aufgaben)). Sie greift nur ein, wenn ein solcher Download existiert, und trägt die aktualisierten Serien in die Protokolle ein.

## Serienseite

Ein Klick auf eine Serie öffnet ihre **Seite** unter `/medias/<slug>/series/<id>` (ältere Adressen mit `?open=<id>` führen weiterhin dorthin). Ein dunkles Banner mit warmem Schimmer (in hellem und dunklem Theme gleich, über dem Serien-Backdrop, falls vorhanden; auf einem Computer eine abgerundete Karte) enthält den Zurück-Button, die Brotkrumen-Navigation (**Serien / ● Instanz / Titel**, auf einem Computer), das Poster (klicke darauf, um es in voller Größe zu sehen, schließe es mit dem Kreuz, einem Klick oder Escape), die Status-Pille (vorhandene Episoden, Überwachung), den Titel, eine Zeile mit Sender, Laufzeit, Altersfreigabe, Genres und dem Plex-Link, eine Zeile mit Ausstrahlungsstatus, Anime und Staffelanzahl, die Kennzahlen (Bewertung, Staffeln, Größe) und auf einem Computer die Aktionen: **Fehlende suchen**, **Überwachen**, Umbenennen und Aktualisieren als Icon. Darunter folgen die Tabs, in der Adresse gespeichert (`?onglet=historique` …) und auf dem Smartphone scrollbar: **Staffeln** (Übersicht, eine Zusammenfassungskarte mit heruntergeladenen Episoden, Größe, Anzahl fehlender Episoden und einem Fortschrittsbalken, dann eine Karte pro Staffel — Badge **S1**, Episodenanzahl, Überwachung — mit ihren Episoden in 56-px-Zeilen, deren Badge **E12** die Farbe des Episodenstatus trägt, danach Vorschläge), **Dateien** (Dateiverwaltung für die ganze Serie), **Verlauf** (eine Zeitleiste: nach Ereignistyp gefärbter Punkt, Episode, wie lange es her ist, Qualität und Indexer in Monospace, Release), **Besetzung** (von TMDB gelesen, nur angezeigt, wenn TMDB konfiguriert ist) und **Einstellungen** (das Bearbeitungsformular und das Löschen). Nur mit Zugriff **Lesen** listet der Tab **Dateien** die Dateien als Text auf, ohne Auswahl, Speichern oder Löschen, und der Tab **Einstellungen** ist ausgeblendet. Auf dem Smartphone ersetzt eine schwebende Leiste das Dock: **Fehlende suchen**, die Überwachung als runder Button (gefüllt, wenn überwacht) sowie Aktualisieren, Umbenennen, Dateien und Bearbeiten in ihrem **⋮**-Menü. Interaktive Suche, Umbenennen sowie die Dateien oder der Verlauf einer Staffel öffnen sich in einem Panel, auf dem Smartphone von unten.

- **Fehlende suchen**: überwachte, bereits ausgestrahlte Episoden ohne Datei; eine komplett fehlende Staffel wird als Pack gesucht.
- **Staffeln und Episoden**: Die neueste Staffel ist geöffnet, und innerhalb jeder Staffel steht die neueste Episode zuerst. Jede Staffel zeigt ihre vorhandenen Episoden und den Fortschritt, mit Überwachung und Suche griffbereit; interaktive Suche, Dateiverwaltung, Umbenennen und Verlauf befinden sich in ihrem **⋮**-Menü. Die Nummer jeder Episode übernimmt die Farbe ihres Status: heruntergeladen (grün), wird heruntergeladen oder wartet auf den Import, mit Fortschritt (in der Sonarr-Warteschlange, Akzentfarbe), fehlend (orange), kommend (blau), nicht überwacht (grau). Für jede Episode: Überwachung (Shift+Klick für einen Bereich), Qualität, Score, Suche, interaktive Suche und Löschen der Datei. Ein Klick auf den Titel einer Episode öffnet ihre **Details**: Ausstrahlungsdatum, Status, Handlung und, wenn heruntergeladen, den vollständigen Pfad der Datei (mit Kopier-Button), Qualität, Video, Audio, Sprachen, Untertitel, Größe, Release-Gruppe, benutzerdefinierte Formate, Datum des Hinzufügens und **Release**, ein Link zur Release-Seite beim Indexer (aus dem Verlauf der Episode gelesen).
- **Interaktive Suche** für eine Episode oder eine Staffel: Releases nach Relevanz sortiert (zuerst akzeptierte, dann das Ranking von Sonarr selbst), nach Spalten sortierbar, mit der Staffel oder den Episoden, die sie abdecken, und der TVDB-Nummerierung, wenn sie abweicht.
- **Dateien umbenennen**: aktuelle und neue Namen zum Ankreuzen.
- **Dateien verwalten**: Staffel und Episode (eine Datei neu zuordnen), Qualität, Sprachen, Gruppe, Release-Typ und Indexer-Flags, zeilenweise oder für eine Auswahl bearbeitbar; auf dem Smartphone ist jede Datei eine Karte mit ihren Feldern unter den Spaltennamen.
- **Bearbeiten**: Überwachung, neue Staffeln, Staffelordner, Profil, Typ, Pfad (mit einem Browser der Ordner des Sonarr-Servers) und Tags.
- **Verlauf**, **Aktualisieren und scannen**, **Löschen** (mit oder ohne Dateien).
- **Empfehlungen** und **Ähnliche** (wenn TMDB konfiguriert ist): zwei Reihen mit TMDB-Serien, wobei die bereits in einer Bibliothek vorhandenen markiert sind. Eine Serie, die du besitzt, öffnet ihre Hubarr-Seite; eine andere öffnet ihre TMDB-Seite, von der aus du sie hinzufügen kannst.

## Instanzseiten

Auf einem Computer führen die Tabs am oberen Rand jeder Seite zu den anderen Seiten. Auf dem Smartphone gibt ein segmentiertes Steuerelement unter dem Titel Zugang zu **Serien**, **Demnächst**, **Warteschlange** und **Server** (Fehlende, Verlauf, weitere Seiten und Instanzbefehle), und der schwebende **+**-Button fügt eine Serie hinzu.

| Seite      | Inhalt                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| Verlauf    | Sonarr-Ereignisse (geladen, importiert, gelöscht, umbenannt, fehlgeschlagen)                            |
| Sperrliste | Blockierte Releases, einzeln oder gesammelt entfernen                                                   |
| Fehlend    | Überwachte Episoden ohne Datei, mit dem Serienposter; einzeln suchen oder alle fehlenden                |
| Cutoff     | Episoden unterhalb des Qualitäts-Cutoffs ihres Profils, mit dem Serienposter und der aktuellen Qualität |
| System     | Version, Zustand, Speicherplatz, Download-Clients, Indexer, aktuelle Protokolle                         |

Verlauf und Sperrliste zeigen die neuesten Einträge zuerst; ein Klick auf eine Spaltenüberschrift (Datum, Serie und bei der Sperrliste die Quelle) sortiert nach dieser Spalte, ein zweiter Klick kehrt die Reihenfolge um, und das Suchfeld filtert nach Serientitel. Cutoff lässt sich nach Serientitel und Qualitätsprofil filtern. Diese Kriterien bleiben in der Seitenadresse erhalten.

Jede Seite hat ihren Titel und die Anzahl links sowie ihr Suchfeld und ihre Aktionen rechts. Fehlend und Cutoff listen eine Episode pro Zeile in einer abgerundeten Karte auf (Poster, Serie, dann Episodencode, Titel, Ausstrahlungsdatum und Qualität). Verlauf und Sperrliste sind auf einem Computer Tabellen und auf dem Smartphone ein Eintrag pro Zeile, ohne seitliches Scrollen.

## Fehlerbehebung

- **„Sonarr nicht erreichbar“**: Die URL ist vom Hubarr-Container aus nicht erreichbar, oder Sonarr ist gestoppt. Das Banner der Seite nennt die Ursache; **Erneut versuchen** startet die Prüfung noch einmal.
- **Hinzufügen abgelehnt**: Die Meldung von Sonarr wird unverändert angezeigt (Serie bereits hinzugefügt, Ordner nicht gefunden …).
- **Import nicht möglich**: **Import verwalten** listet die Gründe von Sonarr für jede Datei auf (Episode nicht erkannt, Datei bereits vorhanden …); korrigiere Serie, Staffel oder Episoden der Datei oder benenne sie um und importiere erneut.
- **Große Bibliothek**: Die Liste wird gecacht und im Hintergrund aktualisiert; eine in Hubarr vorgenommene Änderung erscheint sofort, eine in Sonarr vorgenommene innerhalb einer Minute.

## Verwaltung

Die Instanzeinstellungen (Qualität, Indexer, Clients, Benennung, Sicherungen …) öffnen sich über **Einstellungen → Dienste → Sonarr**, Instanz-Icon **Einstellungen**: siehe [Radarr- und Sonarr-Verwaltung](./arr-verwaltung.md).
