# Radarr verbinden

Hubarr steuert eine oder mehrere [Radarr](https://radarr.video)-Instanzen (v4 oder v5, API v3): Filmbibliothek, Filmseiten, Suchen, Download-Warteschlange und Übersichtsseiten. Diese Bildschirme sind nur für Administratoren.

## Instanz hinzufügen

1. Kopiere in Radarr den **API-Schlüssel** (_Settings → General → Security_).
2. Öffne in Hubarr **Einstellungen → Dienste → Radarr** und klicke auf **Instanz hinzufügen**.
3. Trage einen **Namen** ein („Radarr“, „Radarr 4K“ …), die **URL**, unter der Hubarr Radarr erreicht (zum Beispiel `http://radarr:7878`, wenn beide Container ein Docker-Netzwerk teilen), und den API-Schlüssel.
4. **Testen** prüft die Verbindung; anschließend speichern.
5. Optional: Wähle das **Standard-Qualitätsprofil**, das beim Hinzufügen eines Films angeboten wird.

Die Kennung der Instanz (Slug) erscheint in den Adressen: `/medias/<slug>/films`. Bei mehreren Instanzen hat jede ihre eigene Zeile unter **Filme** im Seitenmenü, mit ihrem Farbquadrat. Das Seitenmenü zeigt außerdem, wie viele Filme jede Instanz enthält, alle fünf Minuten aus dem Bibliotheks-Cache aktualisiert (kein zusätzlicher Aufruf, solange die Liste aktuell ist).

::: tip Netzwerkzugriff
Hubarr fragt Radarr aus seinem eigenen Container ab: `localhost` bedeutet also Hubarr selbst. Verwende den Docker-Dienstnamen oder die Adresse des Hosts. Adressen in deinem lokalen Netzwerk werden akzeptiert.
:::

## Bibliothek

Auf einem Computer zeigt der Kopf der Seite **Filme** das Radarr-Logo, **Filme** über dem Instanznamen, dann die Anzahl der Filme, die Größe der Bibliothek, die Radarr-Version, den Stammordner (**+N**, wenn es mehrere gibt), seinen freien Speicherplatz und **Online** (oder **Nicht erreichbar**, in Rot); rechts befinden sich **Hinzufügen**, ein **⋮**-Menü (alle aktualisieren, RSS-Sync) und die Instanzeinstellungen. Auf dem Smartphone trägt der Titel **Filme** die Anzahl der Filme, mit runden Buttons zum Suchen, zum Wechseln der Ansicht, zum Öffnen des **⋮**-Menüs (das auch den **Auswahlmodus** enthält) und der Einstellungen. Bei mehreren Instanzen wechselt die Auswahl neben **Filme** (auf dem Smartphone ein segmentiertes Steuerelement) die Instanz auf derselben Seite. Darunter zeigt die Seite die **Download-Warteschlange** (einklappbar, alle zwei Sekunden aktualisiert) und Radarr-Warnungen (kein aktiver Indexer, Integritätsprobleme, blockierte Importe). Jede Warnung lässt sich mit ihrem Kreuz schließen: Sie bleibt auf diesem Gerät ausgeblendet, solange sich ihr Text nicht ändert. Die Warnungen werden nur mit Zugriff **Schreiben** auf die Instanz angezeigt.

- **Status-Chips** (alle, überwacht, heruntergeladen, fehlend, nicht überwacht) mit den von Radarr gelieferten Zahlen; die Zahl der fehlenden Filme ist orange, der ausgewählte Chip invertiert. **Qualitäts-Cutoff** und **Sammlungen** schließen die Reihe ab und öffnen diese Seiten der Instanz. Auf einem breiten Bildschirm folgen sie dem Suchfeld und den **Filtern**, auf kleineren Bildschirmen und auf dem Smartphone stehen sie in einer eigenen, scrollbaren Reihe.
- **Suche und Filter**: Qualität, Genre, Sprache und Sortierung befinden sich in einem Panel, das über **Filter** geöffnet wird (das Badge zählt die aktiven Filter; es öffnet sich von selbst, wenn ein Filter aktiv ist). Auf dem Smartphone öffnet sich das Suchfeld über den runden Such-Button neben dem Titel, und der schwebende Button **Filtern · Sortieren** über der Dock-Leiste öffnet die Filter (mit der Anzahl aktiver Filter). Jeder aktive Filter erscheint als Chip unter der Werkzeugleiste (**Qualität: Bluray-1080p** …) und wird über sein Kreuz entfernt; **Alle löschen** entfernt sie gemeinsam. Die Kriterien bleiben in der Seitenadresse erhalten: Ein Lesezeichen stellt dieselbe Auswahl wieder her.
- **Fehlende Sprache**: Wähle eine Sprache (deine Oberflächensprache steht zuerst), um die Filme aufzulisten, deren Datei sie nicht hat; **Fehlt in** wählt **Weder Audio noch Untertitel** (der Standard: Filme, die ersetzt oder untertitelt werden sollten), **Audio** oder **Untertitel**. Hubarr liest die Spuren, die Radarr in jeder Datei gefunden hat: Audiosprachen und eingebettete Untertitel, dazu die externen Untertitel (`.srt`), die Bazarr kennt, wenn es deine einzige Radarr-Instanz abdeckt. Andernfalls weist ein Hinweis unter den Filtern darauf hin, dass externe Untertitel nicht berücksichtigt werden. Filme ohne Datei, Dateien, die Radarr noch nicht analysiert hat, und, bei einem Audio-Kriterium, Dateien ohne festgelegte Audiosprache bleiben außen vor. Der aktive Filter erscheint als Chip (**Fehlende Sprache: Französisch (weder Audio noch Untertitel)**), und die Filteraktionen gelten für ihn. Dieser Filter ist getrennt von **Sprache**, der von Radarr angekündigten Sprache des Releases.
- **Ansichten**: Raster, Posterwand, detaillierte Liste, Tabelle oder Regale nach Status, gewählt über die Icon-Buttons vor dem **Auswahlmodus** auf einem Computer oder den Button **Anzeige** neben dem Titel auf dem Smartphone. Die Seite öffnet sich in der Ansicht, die du in deinem **Profil** gewählt hast (standardmäßig Raster auf einem Computer und detaillierte Liste auf dem Smartphone); eine über das Menü gewählte Ansicht gilt nur für den aktuellen Besuch.
- **Poster**: große, abgerundete Poster (sieben pro Reihe bei 1920 px Bildschirmbreite, zwei auf dem Smartphone), mit dem Status-Badge in der oberen linken Ecke und dem Überwachungs-Button in der oberen rechten Ecke, darunter Titel und Jahr; auf dem Smartphone folgt auf das Jahr die Qualität oder **Fehlend**, wenn es keine Datei gibt. Die Qualität erscheint auch im Tooltip.
- **Lesezeichen** auf einem Poster: den Film überwachen oder nicht mehr überwachen, ohne ihn zu öffnen.
- **Hinzufügen**: Suche einen Film nach Titel. Jedes Ergebnis bietet **Ansehen** (seine TMDB-Seite oder seine Hubarr-Seite, wenn der Film bereits in Radarr ist) und **Hinzufügen**, das das Formular öffnet: oben der Film, darunter seine Einstellungen in zwei Gruppen, **Bibliothek** (Stammordner, Qualitätsprofil) und **Überwachung** (automatische Suche). Das Ergebnis des Hinzufügens bleibt sichtbar, mit **Ansehen**, um die Seite des Films zu öffnen. **Zurück** führt mit beibehaltener Suche zu den Ergebnissen; das Kreuz schließt das Fenster. Nach dem Hinzufügen verfolgt Hubarr die Suche von Radarr eine Minute lang. Bevor du etwas eingibst, schlägt das Fenster die Trend-Filme dieser Woche vor (wenn TMDB konfiguriert ist): Ein Klick sucht den Titel und öffnet sein Formular. Auch der Button **Hinzufügen** einer mit **Ansehen** geöffneten TMDB-Seite führt zum Formular.
- **Auswahlmodus**: mehrere Filme gleichzeitig bearbeiten (Überwachung, Profil, Verfügbarkeit, Stammordner), mit Tags versehen, Dateien umbenennen oder löschen. Auf dem Desktop wählt Shift+Klick einen Bereich aus.
- **Filteraktionen**: die gefilterten Filme aktualisieren oder die fehlenden Filme des Filters suchen.
- **Alle aktualisieren** und **RSS-Sync**, mit Fortschrittsanzeige bis zum Abschluss.

### Download-Warteschlange

Die Warteschlange hat einen eigenen Tab, **Warteschlange** (`/medias/<slug>/films/file-attente`); sie bleibt außerdem eingeklappt am Anfang der Bibliothek. Im Tab öffnet ein Filmtitel seine Seite, und **Liste aktualisieren** bittet Radarr, seine Download-Clients erneut zu prüfen, und lädt dann die Warteschlange neu.

Jeder Download zeigt seinen Fortschritt, seinen Status (wird heruntergeladen, Import ausstehend, Import blockiert …) und die Meldungen von Radarr. Jede Zeile bietet:

- **Release-Seite** (Pfeil-Icon, auch mit Zugriff **Lesen**): öffnet die Seite des Releases bei seinem Indexer in einem neuen Tab, so wie Radarr sie unter _Info URL_ anzeigt; auch bei einem blockierten Download. Fehlt, wenn Radarr sie nicht kennt (manuelles Release, Indexer ohne Seite, gelöschter Verlauf);
- **Aktualisieren & scannen**: Radarr lädt die Informationen des Films neu und scannt seine Dateien auf der Festplatte;
- **Import verwalten** (Schraubenschlüssel-Icon, orange bei blockiertem Import, Warnung oder Fehler): dasselbe Fenster wie im Dashboard, um Film, Qualität und Sprachen jeder Datei vor einem manuellen Import zu korrigieren oder den Download zu entfernen (siehe [Blockierte Importe](./dashboard#blockierte-importe));
- den Download eines verzögerten Eintrags **erzwingen** und ihn **entfernen** (auch aus dem Download-Client entfernen oder zur Sperrliste hinzufügen).

Es gibt keine Aktion für die gesamte Warteschlange: Jeder Download wird in seiner eigenen Zeile bearbeitet. Wenn ein Film die Warteschlange verlässt, wird die Bibliothek aktualisiert.

## Filmseite

Ein Klick auf einen Film öffnet seine **Seite**. Ein dunkles Banner mit warmem Schimmer (in hellem und dunklem Theme gleich, über dem Film-Backdrop, falls vorhanden; auf einem Computer eine abgerundete Karte) enthält den Zurück-Button, die Brotkrumen-Navigation (**Filme / ● Instanz / Titel**, auf einem Computer), das Poster (klicke darauf, um es in voller Größe zu sehen, schließe es mit dem Kreuz, einem Klick oder Escape), die Status-Pille (heruntergeladen, fehlend, noch nicht verfügbar, mit Überwachung, Qualität und Größe), den Titel, eine Zeile mit Laufzeit, Altersfreigabe, Genres und Links (IMDb, TMDB, Plex), die Kennzahlen (Erscheinungsdatum, Bewertungen, Qualität, Größe): **Erschienen** nennt den Kinostart oder, falls es keinen gibt, die erste digitale oder physische Veröffentlichung; ein Film, der noch nicht erschienen ist, zeigt **Erwartet** mit dem nächsten angekündigten Datum und seinem Typ (Kino, digital, physisch), dann auf einem Computer die Aktionen: **Suchen**, **Interaktive Suche**, **Überwachen** und Aktualisieren als Icon. Darunter folgen die Tabs, in der Adresse gespeichert (`?onglet=historique` …) und auf dem Smartphone scrollbar:

- **Übersicht**: Handlung und Untertitel, die Datei (oder, ohne Datei, warum und was Radarr tun wird; ihre Zeile **Release** verlinkt auf die Release-Seite beim Indexer, aus dem Verlauf des Films gelesen), die letzten Verlaufsereignisse, die Besetzung als Avatar-Chips (Foto oder Initialen, Rolle; **Alle anzeigen** ab 12) und die Vorschläge;
- **Dateien**: technische Details, Extras, Benennung und Dateiverwaltung;
- **Verlauf**: jedes Ereignis als Zeitleiste (nach Ereignistyp gefärbter Punkt, wie lange es her ist, dann Qualität, Indexer und Download-Client in Monospace und das Release) sowie die Sperrliste des Films;
- **Besetzung**: Besetzung und Crew;
- **Einstellungen**: das Bearbeitungsformular, alternative Titel und das Löschen; nur mit Zugriff **Lesen** ausgeblendet.

Auf dem Smartphone teilen sich Poster und Titel das Banner, und eine schwebende Leiste ersetzt das Dock: **Suchen**, dann interaktive Suche und Überwachung (gefüllt, wenn der Film überwacht wird) als runde Buttons sowie Aktualisieren und Bearbeiten (der Tab **Einstellungen**) in ihrem **⋮**-Menü. Im Tab **Übersicht** nimmt die Handlung die ganze Seitenbreite ein, dann **Datei** und **Verlauf** nebeneinander auf einem Computer, dann die Besetzung als Personenkarten. Ihre Adresse, `/medias/<slug>/films/<id>`, lässt sich teilen oder als Lesezeichen speichern; ältere Adressen mit `?open=<id>` führen weiterhin dorthin. Releases öffnen sich in einem Panel, auf dem Smartphone von unten.

- **Suchen**: Radarr fragt seine Indexer ab; wird nichts geladen, fragt Hubarr die Indexer direkt ab und lädt das beste vom Profil akzeptierte Release herunter.
- **Interaktive Suche**: jedes gefundene Release (bis zu 90 Sekunden), nach Relevanz sortiert (zuerst akzeptierte Releases, dann das Ranking von Radarr selbst: Qualität, Score der benutzerdefinierten Formate, Protokoll, Indexer-Priorität, Seeder), nach Spalten sortierbar (ein dritter Klick auf eine Spaltenüberschrift kehrt zur Relevanz zurück), mit der Aufschlüsselung des Scores der benutzerdefinierten Formate und den Ablehnungsgründen; lade das gewünschte herunter.
- **Aktualisieren und scannen**, **überwachen**, **aus Radarr entfernen**, **die Datei löschen** oder **alles löschen**.
- **Benennung**: aktueller Name und der von Radarr erwartete Name, mit einem Klick umbenannt.
- **Bearbeiten**: Überwachung, Mindestverfügbarkeit, Profil, Pfad (mit einem Browser der Ordner des Radarr-Servers) und Tags.
- **Dateien verwalten**: Qualität, Sprachen und Release-Gruppe jeder Datei.
- Besetzung und Crew (ein Lesezeichen auf eine Person erstellt eine Radarr-Importliste, die ihre Filme hinzufügt), alternative Titel, Verlauf und Sperrliste des Films.
- **Empfehlungen** und **Ähnliche** (wenn TMDB konfiguriert ist): zwei Reihen mit TMDB-Titeln, wobei die bereits in einer Bibliothek vorhandenen markiert sind. Ein Film, den du besitzt, öffnet seine Hubarr-Seite; ein anderer öffnet seine TMDB-Seite, von der aus du ihn hinzufügen kannst.

## Instanzseiten

Auf einem Computer führen die Tabs am oberen Rand jeder Seite zu den anderen Seiten. Auf dem Smartphone gibt ein segmentiertes Steuerelement unter dem Titel Zugang zu **Filme**, **Fehlend**, **Warteschlange** und **Server**; Letzteres vereint den Verlauf, die weiteren Seiten und die Instanzbefehle (alle aktualisieren, RSS-Sync, alle fehlenden suchen). Der schwebende **+**-Button fügt von jeder Seite der Instanz aus einen Film hinzu.

| Seite      | Inhalt                                                                                  |
| ---------- | --------------------------------------------------------------------------------------- |
| Verlauf    | Radarr-Ereignisse, filterbar (geladen, importiert, fehlgeschlagen, gelöscht, umbenannt) |
| Sperrliste | Blockierte Releases, einzeln oder gesammelt entfernen                                   |
| Fehlend    | Überwachte Filme ohne Datei; einzeln oder alle fehlenden Filme suchen                   |
| Cutoff     | Filme unterhalb des Cutoffs ihres Profils; „Upgrade“ startet eine neue Suche            |
| Sammlungen | TMDb-Sammlungen, Überwachung, fehlende Filme zum Hinzufügen                             |
| System     | Version, Zustand, Speicherplatz, Download-Clients, Indexer, aktuelle Protokolle         |

Verlauf und Sperrliste zeigen die neuesten Einträge zuerst; ein Klick auf eine Spaltenüberschrift (Datum, Film und bei der Sperrliste Quelle und Indexer) sortiert nach dieser Spalte, ein zweiter Klick kehrt die Reihenfolge um, und das Suchfeld filtert nach Filmtitel. Fehlende Filme lassen sich nach Titel, Qualitätsprofil und Status (erschienen, im Kino, angekündigt) filtern und nach Erscheinungsdatum, Datum des Hinzufügens, Titel oder Jahr sortieren (standardmäßig das neueste Release zuerst); **Alle fehlenden suchen** deckt immer alle fehlenden Filme der Instanz ab. Cutoff lässt sich nach Titel und Qualitätsprofil filtern, Sammlungen nach Titel und Status (überwacht, nicht überwacht, mit fehlenden Filmen). Diese Kriterien bleiben in der Seitenadresse erhalten.

Jede Seite hat ihren Titel und die Anzahl links sowie ihr Suchfeld und ihre Aktionen rechts. Verlauf und Sperrliste sind auf einem Computer Tabellen; auf dem Smartphone listen sie einen Eintrag pro Zeile auf (Film und Ereignis oder Qualität, dann Datum und Indexer, dann das Release), ohne seitliches Scrollen.

## Fehlerbehebung

- **„Radarr nicht erreichbar“**: Die URL ist vom Hubarr-Container aus nicht erreichbar, oder Radarr ist gestoppt. Das Banner der Seite nennt die Ursache; **Erneut versuchen** prüft noch einmal.
- **Schlüssel abgelehnt**: Der Verbindungstest meldet es; kopiere den API-Schlüssel erneut.
- **Interaktive Suche dauert zu lange**: Manche Indexer sind langsam; Hubarr gibt nach 90 Sekunden auf und meldet es.
- **Große Bibliothek**: Die Liste wird gecacht und im Hintergrund aktualisiert; eine in Hubarr vorgenommene Änderung erscheint sofort, eine in Radarr vorgenommene innerhalb einer Minute.

## Verwaltung

Die Instanzeinstellungen (Qualität, Indexer, Clients, Benennung, Sicherungen …) öffnen sich über **Einstellungen → Dienste → Radarr**, Instanz-Icon **Einstellungen**: siehe [Radarr- und Sonarr-Verwaltung](./arr-verwaltung.md).
