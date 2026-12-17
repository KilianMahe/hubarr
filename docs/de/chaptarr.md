# Chaptarr verbinden

Hubarr steuert einen [Chaptarr](https://github.com/Chaptarr/chaptarr)-Server (native API v1) in einer Seite **Bücher**: Bücher und Hörbücher in einer Bibliothek, Autoren- und Buchseiten, Buchsuche und -hinzufügung, Releases und Download-Warteschlange.

## Den Dienst hinzufügen

1. Kopiere in Chaptarr den **API-Schlüssel** (_Einstellungen → Allgemein → Sicherheit_).
2. Öffne in Hubarr **Einstellungen → Dienste → Chaptarr** und gib die **URL** ein, unter der Hubarr ihn erreicht (zum Beispiel `http://chaptarr:8789`, wenn beide Container ein Docker-Netzwerk teilen), sowie den API-Schlüssel.
3. **Testen** prüft die Verbindung; speichere.

Chaptarr ist ein einzelner Dienst, nicht instanzbasiert: Die Seite liegt unter `/livres`, unter **Bücher** im Seitenmenü (auf dem Handy auf der Seite **Mehr**). Der Zugriff wird wie bei den anderen Diensten unter **Einstellungen → Benutzer** vergeben: Lesezugriff zum Stöbern, Schreibzugriff zum Überwachen, Suchen, Hinzufügen oder Löschen.

::: tip Netzwerkzugriff
Hubarr ruft Chaptarr aus seinem eigenen Container auf: `localhost` bedeutet Hubarr selbst. Verwende den Docker-Dienstnamen oder die Adresse des Host-Rechners.
:::

## Bibliothek

Chaptarr führt einen Eintrag pro Format: Derselbe Titel kann als **Buch** (E-Book) und als **Hörbuch** existieren, jeweils mit eigenen Dateien und eigener Überwachung. Die Seite **Bücher** zeigt beide in einer einzigen Liste, mit einem Badge auf jedem Cover.

- Segmentierte Auswahl **Medientyp** (**Alle**, **Bücher**, **Hörbücher**), mit Anzahlen.
- **Filter** (alle, überwacht, nicht überwacht, fehlend, vorhanden) als Pill-Chips mit Anzahlen.
- **Suche** nach Titel, Autor oder Reihe (Akzente werden ignoriert) und **Sortierung** nach Titel, Autor, Hinzufügedatum, Erscheinungsdatum oder Größe. Die Kriterien bleiben in der Adresse der Seite erhalten.
- **Cover**: unter jedem Cover der Statuspunkt (vorhanden, fehlend, wird heruntergeladen, demnächst, nicht überwacht) und der Autor. Das **Lesezeichen** überwacht das Buch oder hebt die Überwachung auf, ohne es zu öffnen.
- **Ansichten**: **Raster**, **Wand** (kleinere Cover ohne Beschriftung), **Erweitert** (eine Zeile pro Buch mit Autor, Jahr, Größe, Status, Medientyp und Lesezeichen) oder **Tabelle** (Titel, Autor, Jahr, Medientyp, Größe, Status), auswählbar mit den Symbolschaltflächen nach der Sortierung am Computer oder mit der Schaltfläche **Anzeige** auf dem Handy. Die Seite öffnet sich in der Ansicht, die in deinem **Profil** gewählt ist (**Profil → Anzeigeeinstellungen**; standardmäßig das Raster, auch auf dem Handy); eine auf der Seite gewählte Ansicht gilt nur für den aktuellen Besuch.
- **Buch hinzufügen** (Schaltfläche am Computer, schwebende **+**-Schaltfläche auf dem Handy): wähle **Buch** oder **Hörbuch** und suche dann auf dem Metadatenserver von Chaptarr nach Titel, Autor oder ISBN (mindestens zwei Buchstaben). Eine bereits in der Bibliothek vorhandene Kopie des gewählten Formats öffnet ihre Seite; ein anderes Ergebnis öffnet das Formular: Stammordner, Qualitätsprofil und Metadatenprofil dieses Formats, **Dieses Buch überwachen** und **Jetzt nach dem Buch suchen**.

Chaptarr kann auf eine Hinzufügung auf mehrere Arten antworten, die Hubarr unverändert anzeigt:

- **Hinzugefügt**: Die Seite des neuen Buchs öffnet sich.
- **Ausstehend**: Chaptarr bereitet die Metadaten noch vor. Das ist kein Fehler: Das Buch erscheint in der Bibliothek, sobald es bereit ist.
- **Mehrere mögliche Ausgaben**: Der Titel passt zu mehreren Kopien, die Chaptarr bereits kennt; Hubarr listet sie auf (Format, Sprecher, Dateien) und öffnet die, die du auswählst.
- **Abgelehnt**: Der Metadatenserver lehnt diesen Titel ab (zum Beispiel einen Sammelband). Der Grund wird angezeigt, und die Hinzufügung wird nicht erneut versucht.
- **Metadatenserver nicht verfügbar**: Der Metadatenserver von Chaptarr antwortet im Moment nicht; versuche es einige Minuten später erneut.

## Buchseite

Ein Klick auf ein Buch öffnet seine Seite unter `/livres/<id>`: Cover, Status, Format, Autor (Link zu dessen Seite, auch im Pfad oben), Erscheinungsdatum, Reihe, Seitenzahl oder Länge, Sprecher, Größe und Genres, dann **Dieses Buch suchen**, **Überwachen** und **Buch löschen** (mit oder ohne seine Dateien und optional zur Import-Ausschlussliste hinzugefügt). Darauf folgen die Zusammenfassung und die vorhandenen Dateien mit Pfad, Qualität und Größe. Auf dem Handy trägt eine unten fixierte Leiste die Aktionen. Auf der Seite eines Buchs folgt **Auf Audible folgen** dem Buch oder seiner Reihe auf [Audible](./audible.md#aus-chaptarr-folgen), wenn dieser Dienst aktiviert ist.

## Autoren

Der Tab **Autoren** (`/livres/auteurs`) zeigt jeden Autor mit seinem Porträt, den vorhandenen Büchern von den bekannten und ihre Anzahl; ein Suchfeld filtert die Liste. Die Seite eines Autors (`/livres/auteurs/<id>`) zeigt die Biografie, Genres und Links, die Überwachung **jedes Formats**, das für den Autor konfiguriert ist (Bücher, Hörbücher), **Überwachte Bücher suchen**, **Aktualisieren und scannen** und **Autor löschen** (alle seine Bücher, in beiden Formaten), dann seine Bücher, das neueste zuerst, jeweils mit Format, Status, Suche und Überwachung. Auf der Seite eines Autors bietet **Auf Audible folgen** seine auf [Audible](./audible.md#aus-chaptarr-folgen) gefundenen Reihen an.

Die Tabs **Autoren** und **Reihen** bieten dieselben Ansichten wie die Bibliothek: **Raster**, **Wand**, **Erweitert** (eine Zeile pro Autor oder Reihe, mit Anzahl der Bücher, Status, Medientyp und vorhandenen Büchern) oder **Tabelle**, und öffnen sich in der Ansicht, die in deinem **Profil** für Chaptarr gewählt ist; eine auf der Seite gewählte Ansicht gilt nur für den aktuellen Besuch.

## Releases und Warteschlange

- **Releases** (`/livres/sorties`): überwachte Bücher, die in den letzten 14 Tagen erschienen sind oder in den nächsten 90 erwartet werden, in zwei Blöcken (**Demnächst**, dann **Kürzlich**) mit ihrer Anzahl, ein Buch pro Zeile (Cover, Titel und Status, dann Format, Autor und Datum). Ein Buch öffnet seine Seite.
- **Warteschlange** (`/livres/file-attente`): Bücher, die heruntergeladen oder importiert werden, mit Fortschritt, Restzeit, Client, Qualität, Format und den Meldungen von Chaptarr, alle 10 Sekunden neu gelesen. Ein Download, dessen Import auf eine Bestätigung in Chaptarr wartet, weist darauf hin. Ein Buch öffnet seine Seite; der Papierkorb entfernt den Download, optional auch aus dem Client, und fügt das Release der Sperrliste hinzu.

## Verwaltung

Administratoren verwalten einen Teil der Einstellungen von Chaptarr in Hubarr, mit denselben Bildschirmen wie bei [Lidarr](lidarr.md#verwaltung) und [Radarr und Sonarr](arr-verwaltung.md). Sie öffnen sich über **Einstellungen → Dienste → Chaptarr** oder über das Zahnrad oben auf der Seite **Bücher**, deren Schaltfläche **Zurück zu** dann zur Seite zurückführt.

- **Profile → Qualität**: Qualitätsprofile, jeweils für ein Format (**Bücher** oder **Hörbücher**, in der Spalte **Format** angezeigt), mit ihren erlaubten Qualitäten, Cutoff und Upgrades sowie den Qualitätsdefinitionen (Größenlimits pro Qualität). **Hinzufügen** fragt nach dem Format und startet mit der Vorlage, die Chaptarr dafür bereitstellt; das Format eines vorhandenen Profils ändert sich nicht.
- **Profile → Metadatenprofile**: was Chaptarr für einen Autor behält: der Profiltyp (**Allgemein**, **Bücher** oder **Hörbücher**), Mindestpopularität und Mindestseitenzahl, erlaubte Sprachen (ISO-Codes durch Kommas getrennt, leer für alle Sprachen), ignorierte Begriffe und die zu überspringenden Editionen (ohne Erscheinungsdatum, ISBN oder ASIN, Sammelbände, Teile und Sets, sekundäre Reihen). Füge ein Profil hinzu (aus der Vorlage von Chaptarr), bearbeite oder lösche es; der Typ eines vorhandenen Profils ändert sich nicht.
- **Allgemein → Stammordner**: die Ordner, in denen Chaptarr Bücher ablegt. Ein Chaptarr-Stammordner hat einen **Namen** (standardmäßig der letzte Ordner des Pfads), einen **Typ** (**Bücher**, **Hörbücher** oder **Gemischt**) und für jedes Format, das er aufnimmt, das **Qualitätsprofil** und das **Metadatenprofil**, die den dort hinzugefügten Autoren zugewiesen werden. Calibre-Bibliotheken werden mit einem Badge **Calibre** angezeigt und können gelöscht werden, werden aber in Chaptarr angelegt.

Die übrigen Chaptarr-Einstellungen (Indexer, Download-Clients, Benennung, Calibre, Sicherungen…) bleiben in der eigenen Oberfläche von Chaptarr.

## Anderswo in Hubarr

- **[Kalender](./kalender.md)**: Releases von Büchern und Hörbüchern, überwacht oder nicht, mit dem Filter **Bücher**; ein Buch öffnet seine Seite.
- **[Blockierte Downloads](./blockierte-downloads.md)**: Ein Eintrag der Chaptarr-Warteschlange mit einer Warnung während des Downloads erscheint unter **Zu erledigen** (Autor · Buch), mit **Entfernen, auf Sperrliste setzen und suchen**.
- **[Verwaiste Dateien](./verwaiste-dateien.md#bucher-chaptarr)**: Die Chaptarr-Stammordner (nicht die Calibre-Bibliotheken) werden nach E-Books und Audiodateien durchsucht, die kein Autor verfolgt; **Importieren…** übergibt die Bücher, die Chaptarr selbst erkennt, an seinen manuellen Import.
- **[Automatischer Import](./automatischer-import.md#bucher-chaptarr)**: Downloads, die in der Chaptarr-Warteschlange beim Import hängen, werden importiert, wenn Chaptarr das geladene Buch selbst erkennt.

## Fehlerbehebung

- **„Chaptarr nicht erreichbar“**: Die URL ist vom Hubarr-Container aus nicht erreichbar, oder Chaptarr ist gestoppt. Das Banner der Seite nennt die Ursache.
- **Kein Cover**: Hubarr zeigt die Bilder, die Chaptarr in seinem Cache hält (_MediaCover_); ein gerade hinzugefügtes Buch erhält seine Bilder, sobald Chaptarr es aktualisiert hat.
- **Große Bibliothek**: Die Liste wird eine Minute lang zwischengespeichert und im Hintergrund aktualisiert; eine in Hubarr vorgenommene Änderung erscheint sofort, eine in Chaptarr vorgenommene innerhalb einer Minute.
