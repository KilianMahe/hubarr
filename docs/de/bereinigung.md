# Bereinigungsvorschläge

Filme und Serien, die Speicherplatz belegen, ohne gesehen zu werden, oder die bereits alle gesehen haben, sind leicht zu vergessen. Die Seite **Bereinigung** (`/nettoyage`, Administratoren) listet sie nach dem Speicherplatz sortiert auf, den sie freigeben würden, und lässt dich sie löschen, die Überwachung aufheben oder sie ausschließen. **Nichts wird je automatisch gelöscht**: Jede Aktion wird bestätigt.

Die Seite ist der Tab **Bereinigung** der Seite **Wartung** am Ende des Abschnitts **Bibliothek** des Seitenmenüs (auf dem Handy: **Mehr › Bibliothek › Wartung**), für Administratoren mit Radarr oder Sonarr. Der andere Tab sind die [Verwaisten Dateien](./verwaiste-dateien.md).

## Woher die Wiedergaben kommen

- **Tracearr**: die Wiedergaben, die Hubarr von Tracearr für die mit einem Tracearr-Benutzer verknüpften Konten kopiert (siehe [Tracearr](./tracearr.md)).
- **Plex**: der Status „gesehen“ und die letzte Wiedergabe jedes Benutzers des Plex-Servers (Eigentümer und geteilte Benutzer), gelesen mit dem eigenen Token jedes Benutzers.

Mindestens eine davon muss eingerichtet sein: Ohne Wiedergaben würde jeder Titel ungesehen erscheinen, daher zeigt die Seite nichts an. Emby und Tautulli werden nicht verwendet.

## Regeln

Festgelegt unter **Einstellungen › Automatisierung › Bereinigung**:

- **Vorschlagen, was lange nicht gesehen wurde** (standardmäßig aktiviert, 12 Monate): keine Wiedergabe durch irgendjemanden seit N Monaten. Ein in diesem Zeitraum hinzugefügter Titel wird nicht vorgeschlagen, ebenso wenig eine Serie mit einer in diesem Zeitraum ausgestrahlten Episode (eine neue Staffel hatte noch keine Zeit, gesehen zu werden).
- **Vorschlagen, was alle gewählten Konten vollständig gesehen haben** (standardmäßig deaktiviert): wähle mit Plex oder Tracearr verknüpfte Hubarr-Konten. Ein Film muss von jedem von ihnen gesehen worden sein; eine Serie wird als Ganzes vorgeschlagen, wenn sie jede Staffel auf der Festplatte gesehen haben (Specials ausgenommen), andernfalls Staffel für Staffel. Ein Konto gilt als Betrachter eines Titels, wenn eine seiner Quellen es sagt. Hat ein gewähltes Konto keine Quelle mehr, schlägt die Regel nichts vor, und die Seite weist darauf hin.

Schutzmaßnahmen, die einen Titel aus der Liste heraushalten:

- **Geschützte Tags**: Tags von Radarr und Sonarr, nach Namen (Groß-/Kleinschreibung wird ignoriert);
- **Verschonte Seerr-Anfragen**: ein Titel, der vor weniger als N Tagen in Seerr angefragt wurde (standardmäßig 30, 0 zum Ausschalten). Antwortet Seerr nicht, schlägt die Berechnung fehl, statt einen soeben angefragten Titel vorzuschlagen;
- **Ausgeschlossene Titel**: Titel, die du von der Seite ausgeschlossen hast; entferne einen aus der Liste, um ihn wieder zu sehen. Das Ausschließen einer Serie umfasst auch ihre Staffeln.

## Berechnung

Die Berechnung läuft im Hintergrund als geplante Aufgabe **Bereinigungsvorschläge** (**Einstellungen › Automatisierung › Aufgaben**, standardmäßig deaktiviert, jede Stunde bis alle 24 Stunden) oder über **Neu berechnen** auf der Seite. Das Ergebnis bleibt bis zur nächsten Berechnung erhalten. Antwortet eine konfigurierte Quelle (Plex, Seerr) nicht, schlägt die Berechnung fehl, und das vorherige Ergebnis bleibt mit einem Banner bestehen: Eine unvollständige Sicht könnte gesehene Titel ungesehen erscheinen lassen. Eine nicht erreichbare Radarr- oder Sonarr-Instanz wird übersprungen und in einem Banner genannt.

## Die Seite

- Kopfzeile: wann das Ergebnis berechnet wurde, **Neu berechnen** und eine Schaltfläche zu den Regeln.
- Kennzahlen: rückgewinnbarer Speicherplatz, Anzahl der Vorschläge, nie gesehen, von allen gesehen (die letzten beiden filtern die Liste). Zwei Filter: **Alle / Filme / Serien** (Staffeln zählen als Serien; die Kennzahlen folgen ihm) und **Alle / Nie gesehen / Von allen gesehen**. Die Liste zeigt 50 Titel pro Seite.
- Eine Zeile pro Titel (oder Staffel): Poster, Instanz, Jahr, letzte Wiedergabe und wer sie gesehen hat, der Grund, **Nicht überwacht**, wenn der Titel nicht mehr überwacht wird, und seine Größe. Tippe auf eine Zeile, um sie auszuwählen; das Menü einer Zeile öffnet die Seite des Titels oder startet eine Aktion.
- Bei einer Auswahl zeigt die schwebende Auswahlleiste die ausgewählte Größe und wendet **Löschen**, **Nicht mehr überwachen** oder **Ausschließen** nacheinander auf alle ausgewählten Titel an.

## Aktionen

Jede Aktion öffnet eine Bestätigung, die die betroffenen Titel auflistet:

- **Löschen**: entfernt den Film oder die Serie aus Radarr oder Sonarr, mit seinen Dateien (**Auch die Dateien löschen**, standardmäßig angehakt) und, wenn du es anhakst, seinen Seerr-Anfragen. Eine **Staffel** verliert immer ihre Dateien und wird zuvor nicht mehr überwacht, damit sie nicht zurückkommen; die Serie bleibt.
- **Nicht mehr überwachen**: Radarr oder Sonarr suchen nicht mehr nach einem neuen Release (bei einer Staffel: nur diese Staffel). Die Dateien bleiben.
- **Ausschließen**: Der Titel wird nicht mehr vorgeschlagen (siehe **Ausgeschlossene Titel** oben).

Jede Aktion wird im [Aktivitätsprotokoll](./einstellungen.md#aktivitatsprotokoll) festgehalten (**Titel gelöscht (Bereinigung)**, **Titel nicht mehr überwacht (Bereinigung)**, **Titel von der Bereinigung ausgeschlossen**), mit dem Titel, der Instanz und, bei einer Löschung, den Optionen und der Größe.
