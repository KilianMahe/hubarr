# Automatische Sprachen (Plex)

Plex merkt sich die Audiospur und die Untertitel, die jeder Benutzer wählt, aber Episode für Episode: Wenn du bei einer Episode eine Serie auf Englisch mit französischen Untertiteln umstellst, bleiben die nächsten auf den Standardspuren. Mit den **automatischen Sprachen** wendet Hubarr dieselbe Auswahl auf die anderen Episoden der Serie an, nur für diesen Benutzer. Die Idee stammt von [Plex-Auto-Languages](https://github.com/JourneyDocker/Plex-Auto-Languages) (MIT); Hubarr hat seine eigene Implementierung.

Die Einstellungen befinden sich unter **Einstellungen → Automatisierung → Automatische Sprachen** (`/admin/settings/automation/plex-languages`, Administratoren). Die Funktion benötigt den Dienst [Plex](./plex.md) und ist **standardmäßig aus**.

## So funktioniert es

- **Wiedergabe**: Wenn jemand eine Episode abspielt, liest Hubarr die dabei gewählten Spuren mit dem Plex-Token dieser Person und setzt die passenden Spuren bei den anderen Episoden der Serie. Auch ein Spurwechsel während der Wiedergabe wird erfasst. Eine bereits angewendete Auswahl wird nicht erneut angewendet.
- **Neue Episoden** (optional, standardmäßig an): Wenn Plex eine Episode hinzufügt, erhält jeder Benutzer die Spuren der letzten von ihm gesehenen Episode der Serie, sofern die neue Episode im unten genannten Bereich liegt. Benutzer, die die Serie nicht gesehen haben, bleiben unberührt.
- **Benutzer**: der Serverbesitzer und jeder Benutzer, mit dem der Plex-Server geteilt ist, jeweils mit seinem eigenen Token (auf plex.tv gelesen, nie an den Browser gesendet). Die Auswahl jedes Benutzers ändert nur seine eigenen Spuren.

Hubarr hört die Ereignisse von Plex über eine WebSocket-Verbindung ab. Ist die Verbindung nicht verfügbar, prüft es stattdessen alle 30 Sekunden die aktuelle Wiedergabe; neue Episoden werden dann bei der nächsten Wiedergabe eingerichtet. Der Zustand wird unter dem Abschnittstitel angezeigt: **Hört auf Plex**, **Plex-Verbindung nicht verfügbar** oder **Gestoppt**.

## Passende Spuren

Für jede Episode wählt Hubarr die Spur, die der gewählten am nächsten kommt:

- **Audio**: dieselbe Sprache; eine Audiodeskription oder ein Kommentar nur, wenn genau das gewählt wurde; dann punkten derselbe Codec, dasselbe Kanallayout und derselbe Titel höher. Haben alle Kandidaten denselben Titel, bevorzugt eine gewählte Stereospur eine Surround-Spur.
- **Untertitel**: dieselbe Sprache, erzwungene Untertitel, wenn erzwungene gewählt wurden, SDH (für Hörgeschädigte), wenn SDH gewählt wurde; dann derselbe Titel und Codec. Bei ausgeschalteten Untertiteln werden nur erzwungene Untertitel in der Audiosprache beibehalten, andernfalls werden die Untertitel ausgeschaltet.

Eine Episode ohne passende Spur behält ihre eigenen Spuren.

## Einstellungen

| Einstellung                | Bedeutung                                                                                                                        |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Aktualisierte Episoden     | **Folgende Episoden der Serie** (Standard), **Ganze Staffel** oder **Ganze Serie**                                               |
| Auch Untertitel übernehmen | Aus: Nur die Audiospur wird übertragen                                                                                           |
| Neue Episoden einrichten   | Wendet die Spuren der zuletzt gesehenen Episode auf neu hinzugefügte Episoden an                                                 |
| Jede Änderung melden       | Sendet für jede aktualisierte Serie eine [Benachrichtigung](./benachrichtigungen.md) **Automatische Aktion** (standardmäßig aus) |
| Benutzer                   | Ein Schalter pro Plex-Benutzer: aus, werden ihre Spuren nie geändert                                                             |

Ein mit Plex verknüpftes Hubarr-Konto (siehe [Plex-Konten](./benutzer.md#plex-konten)) kann die Funktion unter **Profil → Automatische Sprachen** auch für sich selbst ausschalten; der Schalter erscheint dann in der Benutzerliste als aus.

**Letzte Änderungen** listet die letzten 20 Änderungen auf: Serie, Benutzer, gewählte Spuren, Referenzepisode, Auslöser (Wiedergabe oder neue Episode) und Anzahl der geänderten Episoden.
