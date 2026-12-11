# Automatischer Import

Radarr, Sonarr, Lidarr und Chaptarr beenden manchmal einen Download, ohne ihn zu importieren: „Unknown Movie“, „Unknown Series“, „Unable to parse“, „Found matching movie via grab history, but release was matched by ID“… Der Download wartet dann in der Warteschlange, bis jemand den manuellen Import öffnet. Hubarr kann diese Downloads finden und von selbst importieren, wenn die Zuordnung sicher ist.

## Einrichten

Alles wird unter **Einstellungen › Automatisierung › Aufgaben** bei der Aufgabe **Automatischer Import für Radarr, Sonarr, Lidarr und Chaptarr** festgelegt (Administratoren):

- **Aktiviert** schaltet den automatischen Import insgesamt ein, und **Häufigkeit** legt fest, wie oft er läuft (standardmäßig jede Stunde);
- **Verarbeitete Instanzen** listet jede aktivierte Radarr-, Sonarr- und Lidarr-Instanz auf, und Chaptarr, wenn es eingerichtet ist: Hake die zu verwaltenden an. Standardmäßig ist keine angehakt.

Ist die Aufgabe aktiv, läuft Hubarr mit der gewählten Häufigkeit auf den angehakten Instanzen und auch kurz nachdem ein Download beim Import in einer ihrer Warteschlangen hängen bleibt (erkannt durch die Prüfung der [blockierten Downloads](./blockierte-downloads.md), alle 2 Minuten; einmal pro Download, die weiteren Versuche folgen der Aufgabe).

## So wird eine Datei zugeordnet

Für jede Datei eines Downloads fragt Hubarr mehrere Quellen ab und behält die erste Antwort:

1. die Zuordnung von Radarr oder Sonarr selbst (Vorschau des manuellen Imports);
2. wofür das Release geladen wurde (Grab-Verlauf);
3. der Release-Namen-Parser von Radarr oder Sonarr, auf den Dateinamen, dann auf den Release-Namen;
4. der genaue Titel eines Films oder einer Serie der Bibliothek, alternative Titel eingeschlossen (Akzente, Groß-/Kleinschreibung und Satzzeichen werden ignoriert); ein Film muss zusätzlich im **Jahr** übereinstimmen.

Bei Sonarr stammen die Episoden aus der Vorschau, andernfalls aus dem Parser (Staffel und Episode, absolute Nummerierung oder Ausstrahlungsdatum), abgeglichen mit den Episoden der Serie; ein Download mit einer einzelnen Datei kann auf die Episoden des Grabs zurückgreifen.

Eine Datei wird **in Ruhe gelassen**, wenn:

- zwei Quellen auf unterschiedliche Filme, Serien oder Episoden zeigen;
- das Erscheinungsjahr vom Jahr des Films abweicht;
- sie ein Sample ist;
- ein Film-Download mehrere Videodateien enthält;
- Radarr oder Sonarr sie nach der Zuordnung weiterhin ablehnen würde („Not an upgrade for existing movie file(s)“…): Hubarr prüft jede Datei vor dem Import mit der Anwendung.

## Musik (Lidarr)

Für [Lidarr](./lidarr.md) ist die Regel strenger, ohne Parser und ohne Titelabgleich: Eine Datei wird nur importiert, wenn

- Lidarr selbst sie in seiner Vorschau des manuellen Imports erkennt: Künstler, Album, Album-Release und Titel, **ohne jede Ablehnung** (Hubarr übergeht nie eine Ablehnung von Lidarr wie „Album match is not close enough“);
- und dieses Album dasjenige ist, für das das Release **geladen** wurde (Grab-Verlauf).

Andernfalls wird die Datei in Ruhe gelassen: **Keine sichere Zuordnung** (nicht erkannt), **Album gefunden, Titel nicht erkannt**, **Von der Anwendung abgelehnt**, **Die Hinweise widersprechen sich** (ein anderes Album als das geladene) oder **Kein Grab, mit dem das Album abgeglichen werden kann**. Unmittelbar vor dem Import liest Hubarr die Vorschau von Lidarr erneut: Eine Datei, deren Erkennung sich zwischenzeitlich geändert hat oder die Lidarr nun ablehnt, wird nicht importiert. Der Import verwendet die Erkennung von Lidarr unverändert (Befehl `ManualImport`).

## Bücher (Chaptarr)

Für [Chaptarr](./chaptarr.md) gilt dieselbe Regel wie für Lidarr: Eine Datei wird nur importiert, wenn

- Chaptarr selbst sie in seiner Vorschau des manuellen Imports erkennt: Autor, Buch und Edition, **ohne jede Ablehnung** (Hubarr übergeht nie eine Ablehnung von Chaptarr);
- und dieses Buch dasjenige ist, für das das Release **geladen** wurde (Grab-Verlauf).

Andernfalls wird die Datei in Ruhe gelassen: **Keine sichere Zuordnung** (nicht erkannt), **Buch gefunden, Ausgabe nicht erkannt**, **Von der Anwendung abgelehnt**, **Die Hinweise widersprechen sich** (ein anderes Buch als das geladene) oder **Kein Grab zum Vergleich mit dem Album oder Buch**. Unmittelbar vor dem Import liest Hubarr die Vorschau von Chaptarr erneut: Eine Datei, deren Buch sich zwischenzeitlich geändert hat oder die Chaptarr nun ablehnt, wird nicht importiert. Der Import verwendet die Erkennung von Chaptarr unverändert (Befehl `ManualImport`).

## Importbefehl

Der Import selbst läuft genauso ab wie der manuelle Import der Warteschlange (Befehl `ManualImport`, Radarr oder Sonarr wählen Kopieren, Hardlink oder Verschieben).

## Vorschau und jetzt ausführen

Jede Zeile von **Verarbeitete Instanzen** zeigt den Dienst der Instanz und ihren letzten Lauf (importierte Downloads) sowie eine Schaltfläche **Vorschau**. Die Vorschau öffnet sich in einem Fenster, ohne die Einstellungen zu verlassen: jeder beim Import hängende Download, mit dem pro Datei beibehaltenen Film oder der Serie und den Episoden und woher die Zuordnung stammt, oder warum die Datei übersprungen wird. Nichts ändert sich, bis du auf **Jetzt ausführen** klickst, was auf dieser Instanz läuft (auch wenn sie nicht angehakt ist) und dann zeigt, was importiert wurde; **Aktualisieren** liest die Warteschlange erneut.

## Aktivitätsprotokoll und Benachrichtigungen

Jeder Import wird im [Aktivitätsprotokoll](./einstellungen.md#aktivitatsprotokoll) als Aktion von **Hubarr (automatisch)** festgehalten, mit der Instanz, dem Release und den verwendeten Quellen; **Jetzt ausführen** wird unter dem Namen des Administrators festgehalten. Sind [Benachrichtigungen](./benachrichtigungen.md) eingerichtet, sendet jeder Import eine Benachrichtigung **Automatische Aktion**, die **Einstellungen › Automatisierung › Aufgaben** öffnet.
