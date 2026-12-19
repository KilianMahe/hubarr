# Entdecken und Merkliste

Entdecken (`/decouverte`, der Tab **Entdecken** der [**Startseite**](./erster-start.md#startseite)) durchstöbert den Katalog von [TMDB](https://www.themoviedb.org/) und zeigt auf jedem Poster, ob der Titel bereits in einer deiner Bibliotheken ist: ein Punkt und eine Beschriftung am unteren Rand des Posters (in der Bibliothek, fehlend, angekündigt, im Kino, teilweise, nicht überwacht oder **Nicht in Bibliothek**). Unter dem Poster folgen der Titel, dann das Jahr und die TMDB-Bewertung.

## TMDB konfigurieren

1. Erstelle auf [themoviedb.org](https://www.themoviedb.org/settings/api) einen kostenlosen API-Schlüssel.
2. Öffne in Hubarr **Einstellungen → Dienste → TMDb**, füge den Schlüssel ein, klicke auf **Testen** und speichere.
3. Die Sprache von Titeln und Handlungen wird unter **Einstellungen → Sprachen** festgelegt.

## Startseite und Suche

Unter dem Suchfeld teilen vier Chips die Startseite von Entdecken auf; nur die Reihen des angezeigten Chips werden geladen. Der Chip bleibt in der Adresse erhalten (`/decouverte?onglet=tendances`), kann also als Lesezeichen gespeichert werden und übersteht ein Neuladen. Ohne Chip öffnet sich **Für dich**, oder **Angesagt**, wenn Für dich noch nichts zu zeigen hat.

- **Für dich**:
  - **Für dich empfohlen**, zuerst: TMDB-Empfehlungen zu den letzten 20 Titeln, die du gesehen hast, aus jeder mit deinem Konto verknüpften Quelle: Tracearr (siehe [Tracearr](./tracearr.md#gesehen)) sowie Plex, Emby oder Jellyfin, wenn du deinen Tab **Mein Plex / Mein Emby / Mein Jellyfin** öffnen kannst. Eine Serie zählt einmal, egal wie viele Episoden du gesehen hast. Titel, die von mehreren davon empfohlen werden, kommen zuerst, dann die beliebtesten; bereits gesehene Titel bleiben außen vor, solche in einer Bibliothek bleiben, markiert, da ein Titel zu besitzen nicht heißt, ihn gesehen zu haben. Beim Darüberfahren zeigt ein Poster, warum er angeboten wird (**Weil du … gesehen hast**). Die Reihe zeigt die ersten 20; **Alle anzeigen** öffnet die Seite [Für dich empfohlen](#fur-dich-empfohlen). Die Liste wird beim Öffnen berechnet und 3 Stunden für dein Konto aufbewahrt; der Bibliotheksstatus jedes Titels ist immer aktuell. Dieselbe Liste ist das Widget **Für dich empfohlen** des [Dashboards](./dashboard.md#zusatzliche-widgets).
  - **Aus deiner Bibliothek**: Empfehlungen auf Grundlage deiner neuesten Neuzugänge.
  - **Für „Ordner“**: eine Reihe pro Stammordner jeder Radarr- und Sonarr-Instanz, zum Beispiel **Für „Kinder“**, mit der Instanz als Untertitel („Filmordner“). Sie sammelt die TMDB-Empfehlungen der zuletzt in diesen Ordner hinzugefügten Titel (bis zu 20), stellt diejenigen an den Anfang, die von mehreren empfohlen werden, und lässt Titel aus, die bereits in einer Bibliothek sind. Die Reihen werden im Hintergrund berechnet und alle 6 Stunden aktualisiert; ein von dir hinzugefügter Titel verschwindet sofort daraus.
  - **Zuletzt angesehen** (im Browser gespeichert).
- **Angesagt**: der **Nr. 1 diese Woche** in einem kompakten Block (Poster, Titel, Typ, Jahr, Bewertung, Handlung), mit **Zu [Instanz] hinzufügen**: Der Pfeil daneben listet deine Radarr- (oder Sonarr-)Instanzen auf, die Standardinstanz markiert, und das Hinzufügen-Fenster öffnet sich für die gewählte Instanz; **Zur Merkliste hinzufügen** steht daneben. Dann die Trends dieser Woche, beliebte Filme und Serien, kommende Kinostarts, aktuell laufende Serien.
- **Bestbewertet**: bestbewertete Filme und Serien.
- **Nach Jahr**: **Beliebt in [Jahr]**, die beliebtesten Filme oder Serien eines Jahres, gewählt im Selektor der Reihe (standardmäßig das aktuelle Jahr), wobei Titel, die bereits in einer Bibliothek sind, markiert werden.

Jedes Poster zeigt seinen Bibliotheksstatus; ein in Seerr angefragter Titel, der noch nicht in einer Bibliothek ist, trägt **Angefragt** (Seerr-Anfragen werden höchstens einmal pro Minute gelesen, und sofort nach einer Aktion in Seerr von Hubarr aus). **Alle anzeigen** am Ende einer Reihe Angesagt oder Bestbewertet öffnet die gesamte TMDB-Liste als Raster (`/decouverte/section/popular-movies` …), mit **Mehr laden**.

Während du suchst, ersetzen die Ergebnisse die Chips.

Auf einem Computer richten sich die Poster überall in Entdecken am selben Raster aus (acht pro Reihe bei 1920 px Bildschirmbreite, sechs bei 1440 px); eine Reihe mit **Alle anzeigen →** bleibt bei einer Zeile, der Rest steht auf ihrer Seite. Auf dem Smartphone scrollen die Reihen seitlich bis zu den Bildschirmrändern. Reihen haben keine Scrollleiste: Pfeile an ihren Rändern bewegen sie, auf einem Computer wie auf dem Smartphone, und jeder Pfeil verschwindet am Ende der Reihe; auf einem Touchscreen lässt sich eine Reihe auch wischen.

- **Suche** (drücke `/`) ordnet die Ergebnisse nach Relevanz: genauer Titel, Titel, der mit der Anfrage beginnt, Beliebtheit; ein eingegebenes Jahr („dune 1984“) wählt die richtige Version. Sie korrigiert Tippfehler („interstelar“ → _Interstellar_) und bietet „Meintest du …“, wenn wenig gefunden wird; **Stattdessen suchen** kehrt zur genauen Anfrage zurück. Eine bekannte Person steht zuerst, wenn du ihren Namen eingibst.
- Filter: Typ (alle, Filme, Serien oder **Anime**), Genre, Mindestbewertung und Sortierung, neben dem Suchfeld; auf dem Smartphone öffnet der Filter-Button sie in einem Bottom Sheet, mit einem Badge, das die aktiven zählt. Ohne Text durchstöbern die Filter den Katalog („Mehr laden“).
- **Bereits vorhandene ausblenden** ist kein Suchfilter: Es behält die aktuelle Ansicht (Chip der Startseite oder Ergebnisse) und entfernt nur die Titel, die bereits in einer Bibliothek sind.

## Titelseite

Ein Poster öffnet die Titelseite: Handlung, Besetzung, Crew, Staffeln, Streaming-Anbieter, Bewertung, Rezensionen, Galerie und ähnliche Titel. Ihre Adresse (`/decouverte?detail=movie/603`) lässt sich teilen. Der Trailer öffnet sich auf YouTube. Wie eine Filmseite zeigt sie den Bibliotheksstatus als Badge auf ihrem Banner, Typ, Bewertung, Altersfreigabe und Genres in einer Zeile, die Hauptaktion (**Zu Radarr hinzufügen**, **Anfragen** oder **In Filme ansehen**) als gefüllten Button und die anderen als Umrisse, ihre Abschnitte als abgerundete Karten und ähnliche Titel als Reihe von Postern.

## Für dich empfohlen

`/decouverte/recommandations` (**Alle anzeigen** in der Reihe von Entdecken oder im Dashboard-Widget) zeigt alle deine persönlichen Empfehlungen, bis zu 100, in einem Raster, mit der Anzahl der behaltenen Titel. Filter, in einer Zeile über dem Raster (auf dem Smartphone im Sheet **Filter**, mit der Anzahl aktiver Filter auf seinem Button):

- **Typ**: alle, Filme oder Serien;
- **Genre**: nur die Genres der empfohlenen Titel;
- **Jahr**: ein Jahrzehnt („2020er“) oder ein einzelnes Jahr, unter denen der Empfehlungen;
- **Basierend auf**: einer der Titel, die du gesehen hast, um nur zu behalten, was er empfiehlt;
- **Bewertung**: minimale TMDB-Bewertung;
- **Sortierung**: **Relevanteste** (zuerst die von den meisten gesehenen Titeln empfohlenen Titel, dann die beliebtesten: die Reihenfolge der Reihe), **Beliebteste**, **Bestbewertet** oder **Neueste**;
- **Bereits vorhandene ausblenden**: lässt Titel aus, die bereits in einer Bibliothek sind.

**Zurücksetzen** löscht die Filter. Ohne mit deinem Konto verknüpfte Quelle erklärt die Seite, wie du Empfehlungen erhältst.

## Schnelles Hinzufügen

Administratoren fügen einen Titel von einem Poster, einer Titelseite, einer Kurzansicht oder der globalen Suche aus zu Radarr oder Sonarr hinzu: Zielinstanz (die, die ihn bereits haben, sind markiert), Qualitätsprofil (das der Instanz ist vorausgewählt), Stammordner, dann Mindestverfügbarkeit und automatische Suche (Film) oder Serientyp, überwachte Episoden, Staffelordner und Suche nach Fehlenden (Serie).

## Mit Seerr anfragen

Wenn [Seerr](./seerr.md) konfiguriert ist, erhält ein Konto mit **Anfragen** (oder **Schreiben**) für Seerr auf der Seite eines Titels, der in keiner Bibliothek ist, einen Button **Anfragen**. Das Fenster zeigt, als wer die Anfrage in Seerr gesendet wird (siehe [Seerr-Benutzer für Anfragen](./benutzer.md#seerr-benutzer-fur-anfragen)), und das Kontingent dieses Benutzers, dann:

- sendet bei einem Film die Anfrage;
- listet bei einer Serie die Staffeln auf (Specials ausgenommen): Bereits verfügbare oder angefragte werden angezeigt und lassen sich nicht ankreuzen, die anderen sind standardmäßig angekreuzt.

Auf einem Computer bietet das Poster eines solchen Titels beim Darüberfahren ebenfalls **Anfragen**, wenn das Konto ihn nicht selbst zu Radarr oder Sonarr hinzufügen kann.

**Optionen** bieten dann den Radarr- oder Sonarr-Server von Seerr (4K-Server ausgenommen; der Standardserver ist vorausgewählt, und die Auswahl erscheint nur, wenn Seerr mehrere hat), dann sein Qualitätsprofil, seinen Stammordner und seine Tags, vorausgefüllt mit den Standardwerten dieses Servers: Die Wahl eines anderen Servers lädt dessen eigene. Seerr behält diese Auswahl nur, wenn der Seerr-Benutzer die Berechtigung **Erweiterte Anfragen** (oder **Anfragen verwalten**) hat: Andernfalls weist das Fenster darauf hin, dass Seerr seine Standardwerte anwendet. Eine mit dem Seerr-API-Schlüssel gesendete Anfrage (kein verknüpfter Benutzer) kann immer wählen. Eine in Seerr geänderte Berechtigung gilt beim nächsten Öffnen des Fensters.

Seerr entscheidet über den Rest: Die Anfrage wird sofort genehmigt oder wartet auf Genehmigung, je nach den Berechtigungen des Seerr-Benutzers. Ein erreichtes Kontingent, ein bereits angefragter Titel oder eine fehlende Seerr-Berechtigung wird im Fenster erklärt. Das Poster trägt dann **Angefragt**.

## Explorer

TMDB kennt keinen Anime-Typ: Hubarr behandelt als Anime die Titel des Genres Animation, deren Originalsprache Japanisch ist, so wie beim Festlegen des Typs einer Serie auf Anime vor dem Hinzufügen zu Sonarr.

`/decouverte/explorer` (der Tab **Explorer** der Startseite) filtert TMDB, über eine Filterkarte (auf einem Computer links), nach Typ (Filme, Serien oder **Anime** mit einer Auswahl Serien / Filme), Genres, Jahrzehnt oder einem genauen **Jahr** (die Wahl des einen hebt das andere auf) und Sortierung (beliebt, bestbewertet, neueste, Einspielergebnis), als Chips, die bei Auswahl ein Häkchen zeigen; **Bereits vorhandene ausblenden** entfernt sofort die Titel, die bereits in einer Bibliothek sind, aus den Ergebnissen. Es findet außerdem eine **Sammlung** oder einen **Schauspieler**, um alle ihre Titel aufzulisten.

## Sammlungen

`/decouverte/collections` (der Tab **Sammlungen** der Startseite) listet die TMDB-Sammlungen (Sagas) deiner Filme auf: **Deine Sammlungen**, die mit den meisten Filmen deiner Radarr-Bibliotheken, dann **Angesagte Sammlungen**, die der Trend-Filme dieser Woche. Jedes Poster zeigt als Badge (**2/3**, grün, wenn komplett) und unter seinem Titel (**2 / 3 Filme**), wie viele seiner Filme du hast; ein Klick öffnet die Sammlung mit dem Bibliotheksstatus jedes Films und schnellem Hinzufügen. Die Liste wird höchstens stündlich aktualisiert.

## Anime-Saison

`/decouverte/animes` (Tab **Anime-Saison** der Startseite, sichtbar, wenn dein Konto eine Sonarr-Instanz lesen darf) importiert eine ganze Anime-Saison von [AniList](https://anilist.co) in Sonarr. Wähle die Saison (**Winter**: Januar bis März, **Frühling**: April bis Juni, **Sommer**: Juli bis September, **Herbst**: Oktober bis Dezember, der Zeitraum steht unter den Saisons), das Jahr und, bei mehreren Instanzen, die Sonarr-Instanz; standardmäßig öffnet sich die aktuelle Saison, und die Auswahl bleibt in der Adresse. Es werden nur TV-Serien aufgeführt, in vier Gruppen:

- **Neue Serien**: einer TVDB-Serie zugeordnet und nicht in der Instanz, standardmäßig ausgewählt. Die TVDB-, IMDb- und TMDB-IDs der Zuordnungstabelle [anime-lists](https://github.com/Fribb/anime-lists) sind nur Hinweise: Einer wird übernommen, wenn die Bibliothek der Instanz diese Serie enthält oder die genannte TVDB-Serie einen ähnlichen Titel oder eine Erstausstrahlung höchstens 7 Tage von der bei AniList entfernt hat. Sonst übernimmt eine Sonarr-Suche nach Titel (zuerst Englisch, dann ohne Staffelnummer oder Untertitel) ein Ergebnis mit identischem oder ähnlichem Titel und einer Erstausstrahlung höchstens 7 Tage entfernt.
- **Zu prüfen**: keine sichere Zuordnung. Die Zeile zeigt, wie viele Serien Sonarr vorschlägt (oder dass die Sonarr-Suche nichts gefunden hat oder fehlgeschlagen ist: versuche es später erneut), und bleibt abgewählt, bis du eine wählst. **Manuelle Zuordnung** unter der Zeile öffnet das Auswahlfenster: **Von Sonarr vorgeschlagen** listet die Sonarr-Kandidaten mit Poster, Jahr, TVDB-ID und ob sie bereits in Sonarr sind; darunter sucht **Andere Serie suchen** in **Sonarr** oder **TMDB** (wenn TMDB konfiguriert ist und dein Konto es lesen darf), nach Titel (dem AniList-Titel, der beim Öffnen sofort in Sonarr gesucht wird, wenn Sonarr nichts vorgeschlagen hat) oder nach **TVDB-** oder **TMDB-Kennung**, und zeigt auch den Originaltitel. **Auswählen** macht eine Serie zur Auswahl der Zeile (eine per Suche gefundene Serie kommt zu den Vorschlägen), wählt die Zeile aus und lässt das Fenster offen; die gewählte Serie ist als **Gewählt** markiert, **Entfernen** hebt die Auswahl auf. Eine TMDB-Serie wird über ihre TVDB-ID importiert: Eine ohne TVDB-ID wird angezeigt, kann aber nicht gewählt werden. **Speichern** unten im Fenster merkt sich die Zuordnung: Bei späteren Vorschauen wird der Anime direkt dieser Serie zugeordnet (Zeile **Neu** oder **Bereits in Sonarr** mit dem Abzeichen **Gespeichert** und **Vergessen**). **Gespeicherte Zuordnungen** neben den Filtern listet sie für alle Saisons und alle Sonarr-Instanzen auf und vergisst jede davon.
- **Bereits in Sonarr** und **Fortsetzungen** (neue Staffel einer Serie, der du vielleicht schon folgst): angezeigt; erstere werden nie importiert. Eine Fortsetzung, deren Ursprungsserie nicht in Sonarr ist, kann ausgewählt werden (standardmäßig abgewählt), um diese ganze Serie hinzuzufügen, alle Staffeln überwacht; ist die Ursprungsserie unbekannt, wähle sie wie bei einer zu prüfenden Zeile unter den Sonarr-Kandidaten. **Ausblenden, was schon in Sonarr ist** neben dem Jahr entfernt die erste dieser Gruppen und die Fortsetzungen bereits verfolgter Serien aus der Liste (in der Adresse gespeichert). Jede Fortsetzung zeigt, ob ihre Ursprungsserie in Sonarr ist (**Serie verfolgt** oder **Serie nicht in Sonarr**), sofern ihre IDs bekannt sind. Jede Zeile hat eine Schaltfläche zum Kopieren des Anime-Titels und einen Link zu seiner AniList-Seite. Eine Serie gilt über ihre TVDB-, IMDb- oder TMDB-ID als bereits vorhanden, auch wenn die Zuordnungstabelle eine veraltete TVDB-ID angibt.

Die Karte **Optionen zum Hinzufügen** (am Computer rechts) legt Qualitätsprofil, Stammordner und **Sofort nach Folgen suchen** fest; Serien werden mit dem Typ Anime hinzugefügt. **Importieren** (auf dem Handy in der schwebenden Leiste) fügt die ausgewählten Zeilen auf einmal hinzu; danach listet ein Bericht jede importierte Serie mit ihrem Ergebnis auf (hinzugefügt, bereits vorhanden oder fehlgeschlagen mit Grund), und eine Benachrichtigung fasst ihn zusammen. Mit **Lese**zugriff auf Sonarr zeigt die Seite nur die Vorschau.

## Merkliste

Der Stern eines Posters (auf einem Computer beim Darüberfahren mit dem Zeiger angezeigt; auf dem Smartphone im Sheet des Titels) fügt den Titel der **Merkliste** hinzu, die von allen Benutzern geteilt wird. Die Seite `/decouverte/watchlist` (der Tab **Merkliste** der Startseite) filtert sie (Filme, Serien, Text), sortiert sie, lässt dich eine Notiz hinzufügen und einen Titel entfernen. Ihre Poster folgen Entdecken: Bibliotheksstatus als Badge, Typ, Jahr und Bewertung unter dem Titel, dann die Notiz und die Buttons **Notiz** und **Entfernen**.

## Globale Suche

Für Administratoren durchsucht die Lupe oben im Seitenmenü, neben der Glocke (`Ctrl+K`; auf dem Smartphone die Lupe des Dashboards oder der Seite **Mehr**, im Vollbild), alle deine Bibliotheken und dann online über Radarr und Sonarr, mit dem Untertitelstatus, wenn Bazarr verknüpft ist. Ein Ergebnis öffnet seine Kurzansicht; ein fehlender Titel wird mit zwei Klicks hinzugefügt. Letzte Suchen werden im Browser gespeichert.

Die Bibliothekssuche deckt Filme (Radarr), Serien (Sonarr), Künstler (Lidarr) und Bücher (Chaptarr, auch nach Autor oder Reihe gefunden) ab. Sie ignoriert Akzente und Groß-/Kleinschreibung und toleriert Tippfehler („interstelar“, „daft punck“), Wörter in beliebiger Reihenfolge und ein Wort, das noch getippt wird. Ein Titel, der gut passt (gleicher Titel oder beginnt mit deiner Anfrage), wird zuerst in einer Karte **Bestes Ergebnis** angezeigt. Chips unter dem Feld grenzen die Ergebnisse nach **Typ** (Alle, Filme, Serien, Musik, Bücher: nur die Dienste, die du lesen kannst) und nach **Status** (**Verfügbar**: Dateien vorhanden; **Fehlend**) ein. Ein Jahr am Ende der Anfrage („dune 2021“) filtert nach diesem Jahr und zeigt einen Chip **Jahr**, der es entfernt; wenn kein Titel dieses Jahres passt, zählt das Jahr als Teil des Titels („blade runner 2049“). Wenn nichts passt, schlägt **Meintest du …** den ähnlichsten Titel deiner Bibliotheken vor. Ein Künstler oder ein Buch öffnet seine Seite.
