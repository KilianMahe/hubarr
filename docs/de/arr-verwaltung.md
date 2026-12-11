# Radarr- und Sonarr-Verwaltung

Hubarr stellt die Einstellungen deiner [Radarr](https://radarr.video)- und [Sonarr](https://sonarr.tv)-Instanzen bereit: Qualitätsprofile, Indexer, Download-Clients, Benennung, Sicherungen… Dieselben Bildschirme dienen beiden Diensten, jeweils mit ihren Besonderheiten. Sie sind Administratoren vorbehalten.

[Lidarr](lidarr.md#verwaltung) nutzt dieselben Bildschirme für seine Qualitätsprofile, Metadatenprofile und Stammordner, ebenso [Chaptarr](chaptarr.md#verwaltung), mit Profilen pro Format (Bücher, Hörbücher) und typisierten Stammordnern.

## Die Einstellungen öffnen

Die Konfigurations- und Systemseiten einer Instanz öffnest du unter **Einstellungen → Dienste** über das Symbol **Einstellungen** (Zahnrad) in der Radarr- oder Sonarr-Karte oder, als Administrator, über das Zahnrad oben auf den Seiten der Instanz (Filme, Serien, Warteschlange, Verlauf…), das die Einstellungen der gerade angezeigten Instanz öffnet. Jede Seite behält ihre Adresse (`/medias/<slug>/radarr/qualite`…) und zeigt eine Schaltfläche **Zurück zu den Einstellungen** (**Zurück zu** gefolgt vom Instanznamen, wenn sie von einer Instanzseite aus geöffnet wurde: Sie führt zu dieser Seite zurück, auch nach dem Wechsel zwischen Einstellungsseiten), dann zwei Tab-Reihen: die unten genannten Gruppen, danach die Seiten der Gruppe. Auf dem Handy sind die Gruppen die Tabs unter dem Titel, und ein Tippen auf eine Gruppe listet ihre Seiten auf. Alltägliche Seiten (Befehle, Sonarr-Kalender, Bibliotheksimport, Vorschläge, Ausschlüsse) bleiben in der Instanznavigation: Menü **Mehr** am Computer, Tab **Server** auf dem Handy. Die Seiten sind wie in Radarr und Sonarr gruppiert:

| Gruppe        | Seiten                                                                                                |
| ------------- | ----------------------------------------------------------------------------------------------------- |
| Aktivität     | Befehle; Kalender (Sonarr)                                                                            |
| Gesucht       | Bibliotheksimport                                                                                     |
| Entdeckung    | Vorschläge (Radarr), Ausschlüsse                                                                      |
| Profile       | Qualität, Verzögerungsprofile, Release-Profile, Benutzerdefinierte Formate, Benutzerdefinierte Filter |
| Integrationen | Indexer, Download-Clients, Importlisten, Benachrichtigungen                                           |
| Allgemein     | Auto-Tags, Tags, Umbenennen (Radarr), Medienverwaltung, UI, Stammordner, Remote-Pfade, Metadaten      |
| System        | Allgemein (Host), Aufgaben, Protokolle, Statistiken, Titel analysieren, Sicherungen, Updates          |

Jede Seite behält die ursprüngliche Adresse: `/medias/<slug>/radarr/qualite`, `/medias/<slug>/sonarr/indexeurs`…

Jede Seite zeigt ihren Titel und die Anzahl, mit ihren Aktionen rechts (auf dem Handy unter dem Titel). Listen (Indexer, Profile, Tags, Protokolle, Aufgaben…) sind am Computer Tabellen in einer abgerundeten Karte; auf dem Handy zeigen sie einen Eintrag pro Zeile (Name und Aktionen, dann die Details), ohne seitliches Scrollen, und ein Kontrollkästchen **Alle auswählen** ersetzt den Tabellenkopf, wo Zeilen angehakt werden können. Der Tab **Server** einer Instanz zeigt die Bibliothekszähler als Kacheln, dann ihre Seiten und Befehle als Karten mit Zeilen.

## Indexer, Clients, Listen, Benachrichtigungen, Metadaten

Diese Elemente werden von der Instanz selbst beschrieben: Das Formular zeigt die Felder, die Radarr oder Sonarr für jeden Typ deklariert.

1. **Hinzufügen** öffnet das Formular; wähle den **Typ** (Newznab, Torznab, qBittorrent, Discord…). Der Name ist mit dem Typ vorausgefüllt.
2. Fülle die Felder aus. Kategorielisten bieten die Standard-Newznab-Kategorien an; freie Listen werden wie Tags bearbeitet.
3. Optionen der Familie erscheinen über den Feldern: RSS, Suchen und Priorität eines Indexers; Aktivierungsstatus und Priorität eines Clients; Profil und Stammordner einer Liste; **Trigger** einer Benachrichtigung (die der Typ unterstützt).
4. **Testen** weist die Instanz an, die Konfiguration zu prüfen, und zeigt ihre Antwort; **Speichern** legt das Element an oder aktualisiert es.

**Metadaten**-Verbraucher werden nicht angelegt: Du aktivierst, deaktivierst oder bearbeitest sie.

::: info Passwörter und API-Schlüssel
Hubarr zeigt ein gespeichertes Passwort oder einen API-Schlüssel nie an: Das Feld zeigt `********`. Bleibt es unberührt, behält es beim Speichern den aktuellen Wert; gib einen neuen Wert ein, um ihn zu ersetzen. Wenn du änderst, worauf die Ressource zeigt (URL, Host, Port, Implementierung), gib das Passwort oder den Schlüssel erneut ein: Hubarr weigert sich, den gespeicherten an ein neues Ziel zu senden. Der eigene API-Schlüssel der Instanz (Seite **Allgemein**) wird in Hubarr weder angezeigt noch kann er bearbeitet werden.
:::

## Profile

- **Qualität**: Profile (Name, Upgrades, Sprache bei Radarr, Mindest- und Cutoff-Punktzahl der benutzerdefinierten Formate, Punktzahl jedes Formats, erlaubte Qualitäten per Drag-and-drop oder Pfeilen sortiert, Cutoff unter den erlaubten Qualitäten) und **Definitionen** (Titel, minimale, bevorzugte und maximale Größe in GiB pro Stunde, mit der Größe eines Films von 60, 90 und 120 Minuten), zusammen gespeichert.
- **Verzögerungsprofile**: Protokolle, Usenet- und Torrent-Verzögerungen, Umgehung; Tags werden nach Namen gewählt. Das Standardprofil kann nicht gelöscht werden.
- **Release-Profile**: Begriffe, die der Release-Titel enthalten muss (mindestens einen) oder nicht enthalten darf, wie Tags eingegeben (`/regex/i` wird akzeptiert), der betroffene Indexer (standardmäßig beliebig) und Tags (alle Serien oder Filme ohne Tag); ein Profil kann deaktiviert werden.
- **Benutzerdefinierte Formate** und **Auto-Tags**: Bedingungen, gewählt unter den Typen der Instanz (Release-Titel, Größe, Genre…), mit Negieren und Erforderlich.
- **Benutzerdefinierte Filter**: Filter der Oberfläche der Instanz, Bedingungen als JSON.

## Konfiguration

- **Medienverwaltung**: Benennung (Formate, Ersetzung des Doppelpunkts, Mehrfachepisoden-Stil bei Sonarr) mit **Vorschau**, die vor dem Speichern Beispiele aus den gerade bearbeiteten Formaten berechnet; Dateiverwaltung (leere Ordner, Hardlinks, Zusatzdateien, Propers, Dateidatum, Papierkorb, Berechtigungen).
- **UI**: Datum, Uhrzeit, Design, Sprachen der Instanz.
- **Allgemein**: Host, Sicherheit, Proxy, Protokollierung, Updates, Sicherungen; Einstellungen für Indexer, Clients und Listen schreibgeschützt angezeigt.
- **Stammordner**, **Remote-Pfade** und **Tags** (mit der Anzahl der Elemente, die jeden Tag verwenden; ein verwendeter Tag kann nicht gelöscht werden).

## System

| Seite               | Inhalt                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| Befehle             | Letzte Befehle, alle 5 s aktualisiert; einen wartenden oder laufenden Befehl abbrechen           |
| Aufgaben            | Geplante Aufgaben, letzte und nächste Ausführung; jetzt ausführen                                |
| Protokolle          | Protokolldateien, letzte Zeilen pro Seite, Level-Filter, Suche                                   |
| Statistiken         | Bibliothekszähler, Datenträger, Aufschlüsselung nach Qualität, Genre, Jahrzehnt oder Sender      |
| Titel analysieren   | Die Analyse eines Release-Namens durch die Instanz und der passende Film oder die passende Serie |
| Sicherungen         | Erstellung bis zum Abschluss verfolgt, Wiederherstellung (die Instanz startet neu), Löschung     |
| Updates             | Installierte und verfügbare Versionen; in einem Container laufen Updates über das Docker-Image   |
| Bibliotheksimport   | Einen Ordner scannen, automatische Suche für jeden Unterordner, Import der angehakten Zeilen     |
| Vorschläge (Radarr) | Von Importlisten vorgeschlagene Filme, Hinzufügen mit einem Klick                                |
| Umbenennen (Radarr) | Umbenennungsvorschläge für einen Film und Umbenennung                                            |
| Kalender (Sonarr)   | Episoden der nächsten 30 Tage                                                                    |

Protokolldateien und Sicherungen können nicht aus Hubarr heruntergeladen werden.

## Fehlerbehebung

- **„Radarr/Sonarr nicht erreichbar“**: Die Instanz ist gestoppt oder vom Hubarr-Container aus nicht erreichbar (siehe [Radarr verbinden](./radarr.md)).
- **Speichern abgelehnt**: Die Meldung der Instanz wird unverändert angezeigt (fehlendes Feld, Verbindung fehlgeschlagen…).
- **Test fehlgeschlagen**: Die Antwort der Instanz nennt das fehlerhafte Feld; behebe es und teste erneut, bevor du speicherst.
