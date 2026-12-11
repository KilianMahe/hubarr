# Verwaiste Dateien

Mit der Zeit sammeln sich in den Medienordnern Dateien an, die keine Anwendung mehr verwendet: ein Video, das Radarr oder Sonarr nie importiert hat, eine alte zurückgelassene Version, ein Untertitel, dessen Video fehlt, ein leerer Staffelordner. Die Seite **Verwaiste Dateien** (`/fichiers-orphelins`, Administratoren) listet sie nach Größe sortiert auf.

Die Seite ist der Tab **Verwaiste Dateien** der Seite **Wartung** am Ende des Abschnitts **Bibliothek** des Seitenmenüs (auf dem Handy: **Mehr › Bibliothek › Wartung**), für Administratoren mit Radarr oder Sonarr. Der andere Tab sind die [Bereinigungsvorschläge](./bereinigung.md).

## So findet Hubarr sie

Alles läuft über die APIs; im Hubarr-Container muss nichts eingebunden werden.

- **Ordner**: Hubarr durchläuft jeden Stammordner jeder Radarr- und Sonarr-Instanz mit deren Ordner-Browser (eine Anfrage pro Ordner, einige gleichzeitig), bis hinunter zu `Series/Season/Subs`. Radarr und Sonarr überspringen Systemordner bereits (`@eaDir`, `$RECYCLE.BIN`, `lost+found`…). Versteckte Dateien (`.xxx`), `Thumbs.db` und `desktop.ini` werden ignoriert.
- **Verfolgte Dateien**: die Filmdatei jedes Radarr-Films und die Episodendateien jeder Sonarr-Serie.
- **Medienserver**: die Dateien der Film- und Serienbibliotheken von Plex, Emby und Jellyfin, sofern eingerichtet.

Hubarr sieht nur, was der Radarr- oder Sonarr-Container sieht.

## Was aufgelistet wird

| Art                       | Bedeutung                                                                                                                                                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nicht erfasst**         | Ein Video, das Radarr oder Sonarr nicht verfolgt. Ein Ordner des Stammordners, der zu keinem Film und keiner Serie passt, wird einmal mit seinen Dateien aufgelistet. Die Seite zeigt, ob der Medienserver das Video kennt. |
| **Fehlt im Medienserver** | Ein Video, das Radarr oder Sonarr verfolgt, das aber auf einem Medienserver, der seinen Ordner abdeckt, nicht vorhanden ist: Die Bibliothek braucht einen Scan.                                                             |
| **Verirrtes Extra**       | Ein Untertitel ohne gleichnamiges Video oder ein Bild bzw. eine `.nfo` in einem Film- oder Serienordner ohne Video.                                                                                                         |
| **Unerwartete Datei**     | Jede andere Datei: Text, Archiv, Überbleibsel eines Downloads…                                                                                                                                                              |
| **Leerer Ordner**         | Ein Unterordner ohne Datei (der Ordner eines fehlenden Films selbst wird nicht aufgelistet).                                                                                                                                |

Nicht aufgelistet werden: Untertitel eines Videos (gleicher Namensanfang oder in einem Ordner `Subs`), Bilder und `.nfo` eines Ordners mit Video sowie Plex-Extras (Ordner `Trailers`, `Featurettes`, `Behind The Scenes`… oder Namen, die auf `-trailer`, `-featurette`… enden).

## Musik (Lidarr)

Die Stammordner jeder [Lidarr](./lidarr.md)-Instanz werden ebenfalls durchlaufen, bis hinunter zu `Artist/Album/CD1`, mit denselben Arten:

- **Nicht erfasst**: eine Audiodatei (FLAC, MP3, AAC, ALAC, Opus, Ogg, WAV…), die keiner der Titel ist, die Lidarr für den Künstler verfolgt, oder ein Ordner, der zu keinem Künstler passt.
- **Verirrtes Extra**: Songtexte (`.lrc`) ohne gleichnamigen Titel oder ein Cover, eine `.cue`, ein `.log`, eine Playlist oder eine `.nfo` in einem Künstlerordner ohne Titel.
- **Unerwartete Datei** und **Leerer Ordner**, wie bei Videos. Videos in einem Musikordner sind unerwartete Dateien.

Musik wird nicht mit den Medienservern verglichen, daher ist ein Titel nie **Fehlt im Medienserver**. **Importieren…** bei einem nicht verfolgten Titel öffnet den manuellen Import von Lidarr, beschränkt auf die Dateien des Eintrags: Nur die Titel, die Lidarr selbst erkennt (Künstler, Album und Titel, ohne Ablehnung), lassen sich anhaken, und die Zuordnung kann nicht geändert werden. Lidarr prüft sie beim Import erneut und verschiebt sie in seine Bibliothek; ein Titel, den es nicht erkennt, bleibt für den eigenen manuellen Import liegen.

## Bücher (Chaptarr)

Die Stammordner von [Chaptarr](./chaptarr.md) werden ebenfalls durchlaufen, bis hinunter zu `Author/Book`, mit denselben Arten. Ein Autor, dem du in beiden Formaten folgst, hat einen Ordner im Bücher-Stamm und einen weiteren im Hörbücher-Stamm: Beide gehören zum Autor.

- **Nicht erfasst**: ein E-Book (EPUB, MOBI, AZW3, PDF, CBZ…) oder eine Audiodatei (M4B, MP3…), die keine der Dateien ist, die Chaptarr für den Autor verfolgt, oder ein Ordner, der zu keinem Autor passt.
- **Verirrtes Extra**: ein Cover, `metadata.opf`, eine `.cue` oder eine Playlist in einem Autorenordner ohne Buch.
- **Unerwartete Datei** und **Leerer Ordner**, wie bei Videos.

Calibre-Bibliotheken werden nicht durchlaufen: Calibre legt dort seine eigenen Dateien ab. Bücher werden nicht mit den Medienservern verglichen. **Importieren…** bei einem nicht verfolgten Buch öffnet den manuellen Import von Chaptarr, beschränkt auf die Dateien des Eintrags: Nur die Bücher, die Chaptarr selbst erkennt (Autor, Buch und Edition, ohne Ablehnung), lassen sich anhaken, und die Zuordnung kann nicht geändert werden. Chaptarr prüft sie beim Import erneut und verschiebt sie in seine Bibliothek; ein Buch, das es nicht erkennt, bleibt für den eigenen manuellen Import liegen.

## Vom Medienserver gesehene Pfade

Plex, Emby oder Jellyfin sehen dieselben Dateien oft unter einem anderen Pfad als Radarr und Sonarr (zum Beispiel `/data/movies` und `/movies`), weil ihre Container die Ordner anders einbinden. Unter **Einstellungen › Automatisierung › Verwaiste Dateien** gibt eine **Pfadzuordnung** für einen Server das Präfix an, das er sieht, und das Präfix, das Radarr/Sonarr sehen.

Ist für einen Server keine Zuordnung gesetzt, **erkennt Hubarr sie** anhand der Dateien, die beide Seiten kennen (gleicher Ordner und gleicher Dateiname); erkannte Zuordnungen werden in den Einstellungen angezeigt, und ein Klick übernimmt eine. Überschneidet sich keine Bibliothek eines Servers mit den Stammordnern von Radarr und Sonarr, fordert dich ein Banner auf, die Zuordnung festzulegen; ob die Videos auf diesem Server vorhanden sind, bleibt dann unbekannt.

## Berechnung

Die Berechnung läuft im Hintergrund als geplante Aufgabe **Verwaiste Dateien** (**Einstellungen › Automatisierung › Aufgaben**, standardmäßig deaktiviert) oder über **Neu berechnen** auf der Seite. Bei einer großen Bibliothek dauert sie einige Minuten. Das Ergebnis bleibt bis zur nächsten Berechnung erhalten. Eine nicht erreichbare Radarr-, Sonarr- oder Lidarr-Instanz oder Chaptarr wird übersprungen und in einem Banner genannt; ein Ordner, der nicht gelesen werden kann, wird übersprungen und nie als leer gezählt; ein nicht erreichbarer Medienserver lässt seine Spalte unbekannt.

## Die Seite

- Kopfzeile: wann das Ergebnis berechnet wurde und wie viele Ordner gescannt wurden, **Neu berechnen** und eine Schaltfläche zu den Einstellungen.
- Kennzahlen: belegter Speicherplatz, nicht verfolgte Medien, auf dem Medienserver fehlende Videos sowie Extras, andere Dateien und leere Ordner (die letzten drei filtern die Liste). Der Filter **Alle / Filme / Serien / Musik / Bücher** wählt Radarr, Sonarr, Lidarr oder Chaptarr (**Musik** und **Bücher**, wenn die letzte Berechnung Einträge von Lidarr oder Chaptarr gefunden hat). **Nicht erfasste ausblenden** und **Leere Ordner ausblenden**, standardmäßig aktiviert, nehmen diese Einträge aus der Liste und den Summen (die Auswahl merkt sich der Browser; die Kennzahl der nicht verfolgten Videos behält ihren Wert und blendet sie wieder ein). Die Liste zeigt 50 Einträge pro Seite.
- Eine Zeile pro Eintrag: sein Pfad ab dem Stammordner, die Instanz, der Film oder die Serie, in deren Ordner er liegt, die Anzahl der Dateien eines Ordners, das Änderungsdatum, sein Vorhandensein auf dem Medienserver, seine Art und seine Größe.

## Aktionen

Im Menü einer Zeile:

- **Pfad kopieren**: kopiert den vollständigen Pfad, so wie Radarr oder Sonarr ihn sehen.
- **Importieren…** (nicht verfolgte Videos sowie Titel oder Bücher, siehe [Musik](#musik-lidarr) und [Bücher](#bucher-chaptarr)): öffnet den manuellen Import von Radarr oder Sonarr, beschränkt auf die Dateien des Eintrags; wähle den Film oder die Serie und die Episoden und importiere dann. Radarr oder Sonarr verschieben die Datei in ihre Bibliothek.
- **Medienserver aktualisieren** (auf dem Medienserver fehlende Videos): weist Plex, Emby oder Jellyfin an, den Ordner des Eintrags zu scannen.
- **Ignorieren**: Der Eintrag und der Inhalt eines Ordners werden nicht mehr aufgelistet. Ignorierte Pfade stehen in den Einstellungen, wo du sie entfernen kannst.

**Hubarr löscht diese Dateien nicht**: Keine API von Radarr, Sonarr, Lidarr, Chaptarr, Plex, Emby oder Jellyfin löscht eine beliebige Datei. Kopiere den Pfad, um sie von Hand zu löschen.

Jede Aktion wird im [Aktivitätsprotokoll](./einstellungen.md#aktivitatsprotokoll) festgehalten (**Verwaiste Datei ignoriert**, **Medienserver aktualisiert (verwaiste Datei)**, **Verwaiste Datei importiert**), mit Pfad und Instanz.
