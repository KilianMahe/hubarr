# Prowlarr verbinden

Hubarr steuert [Prowlarr](https://prowlarr.com) (API v1): Indexer, Suche über alle Indexer, synchronisierte Anwendungen, Einstellungen und System. Diese Bildschirme sind für Administratoren.

## Den Dienst konfigurieren

1. Kopiere in Prowlarr den **API-Schlüssel** (_Einstellungen → Allgemein → Sicherheit_).
2. Öffne in Hubarr **Einstellungen → Dienste → Prowlarr**, gib die **URL** ein, unter der Hubarr ihn erreicht (zum Beispiel `http://prowlarr:9696`), und den API-Schlüssel.
3. **Testen** prüft die Verbindung; speichere.

::: tip Netzwerkzugriff
Hubarr ruft Prowlarr aus seinem eigenen Container auf: `localhost` ist Hubarr selbst. Verwende den Docker-Dienstnamen oder die Adresse des Hosts.
:::

## Indexer

Die Prowlarr-Seiten bestehen aus vier Tabs: **Indexer**, **Suche**, **Verlauf** und **Anwendungen**.

Die Seite **Indexer** zeigt die Anzahlen unter ihrem Titel (Indexer, aktiviert, synchronisierte Anwendungen) und rechts **Suche**, **Alle testen**, **Apps synchronisieren** und **Hinzufügen** (auf dem Handy in einem Menü **⋯**). Jedes von Prowlarr gemeldete Problem ist ein getöntes Banner mit **Protokolle anzeigen** (Administratoren) und **Testen**. Die Indexer-Tabelle zeigt den Namen mit seiner Privatsphäre und Definition, das Protokoll, die Fähigkeiten (Badges **RSS**, **Suche**), die Priorität, Abfragen, Grabs, Fehler (rot ab null) und einen Statuspunkt; deaktivierte Indexer sind ausgeblendet. Ein Feld **Filter** schränkt die Liste auf aktivierte, deaktivierte, Torrent- oder Usenet-Indexer ein. Auf dem Handy ist jeder Indexer eine Karte mit seinen Badges für Protokoll und Privatsphäre (öffentlich in Grün, halbprivat in Orange, privat in Rot), seinem Status, seinen Zählern, einem Schalter und den Schaltflächen **Bearbeiten**, **Testen** und **Löschen**; **Hinzufügen** ist die runde Schaltfläche über dem Dock.

- **Hinzufügen**: Wähle eine Definition aus dem Katalog (akzentunabhängige Suche, Filter nach Protokoll, Privatsphäre, Sprache und Kategorie), fülle dann den Namen, das Anwendungsprofil, die Priorität, die Weiterleitung, die Tags (**Neu** legt direkt einen an) und die eigenen Felder des Indexers aus. **Teste** vor dem Hinzufügen. Auf dem Handy füllt das Formular den Bildschirm, mit **Testen**, **Abbrechen** und **Speichern** unten fixiert.
- **Indexer-Zeile**: Das Menü **⋯** bearbeitet, testet, aktiviert oder deaktiviert ihn oder löscht ihn (ein Schalter und Schaltflächen auf den Karten des Handys). Der Name öffnet seine **Details**: Beschreibung, Suchfähigkeiten, Kategorien und letzter Verlauf.
- **Alle testen**: Jeder aktivierte Indexer wird getestet; fehlschlagende werden mit ihrem Grund genannt.
- **Apps synchronisieren**: überträgt die Indexer an Radarr, Sonarr… und verfolgt den Befehl bis zum Abschluss.
- **Auswahl**: Hake Indexer an, um sie gleichzeitig zu aktivieren, zu deaktivieren, ihr Profil, ihre Priorität oder Tags zu ändern oder sie zu löschen.

Passwörter und Schlüssel der Indexer werden nie an den Browser gesendet: Ein Geheimnisfeld zeigt `********` und behält seinen Wert, sofern du ihn nicht änderst. Wenn du die Adresse oder den Typ des Indexers änderst, gib das Geheimnis erneut ein: Hubarr sendet das gespeicherte nicht an ein neues Ziel.

## Suche

Der Tab **Suche** fragt ab zwei Zeichen alle aktivierten Indexer ab (oder nur einen). Die Ergebnisse (Titel, Indexer, Größe, Seeds, Alter) lassen sich nach Spalte sortieren; der Titel verlinkt auf die Seite des Indexers, wenn dieser eine liefert. **Grab** sendet das Release an den Download-Client des Indexers.

Die Suche erfordert **Schreibzugriff** auf Prowlarr: Mit **Lesen** sind der Tab und die Schaltfläche **Suche** ausgeblendet, und die Suchadresse führt zu den Indexern zurück.

## Anwendungen

Der Tab **Anwendungen** zeigt eine Kachel pro Anwendung, mit der Prowlarr seine Indexer synchronisiert (Radarr, Sonarr…), dann die Synchronisierungsprofile, schreibgeschützt (eine Tabelle am Computer, ein Profil pro Zeile auf dem Handy). Administratoren verwalten sie mit **Verwalten**, das die unten beschriebenen Prowlarr-Einstellungen öffnet.

## Einstellungen und System

Diese Seiten öffnen sich über **Einstellungen → Dienste → Prowlarr**, Schaltfläche **Einstellungen** (Gruppen-Tabs, dann Seiten-Tabs); eine Schaltfläche **Zurück zu den Einstellungen** führt zurück. Die Einstellungen enthalten:

| Seite              | Inhalt                                                                            |
| ------------------ | --------------------------------------------------------------------------------- |
| Anwendungen        | Synchronisierte Anwendungen (Synchronisierungsstufe) und Synchronisierungsprofile |
| Download-Clients   | Clients, die Prowlarr für seine eigenen Grabs verwendet                           |
| Benachrichtigungen | Benachrichtigungen (Grab, Health, Update)                                         |
| Tags               | Tags und ihre Verwendung; ein verwendeter Tag kann nicht gelöscht werden          |
| Allgemein          | Host, Sicherheit, Proxy, Protokollierung (der API-Schlüssel wird nicht angezeigt) |
| UI                 | Datums- und Zeitformate, Design, Oberflächensprache von Prowlarr                  |

Die Gruppe **System** zeigt Status und Health, geplante Aufgaben (bei Bedarf ausführbar), Sicherungen (erstellen, löschen), Updates (in einem Container das Image aktualisieren) und Protokolle (Level, Suche); auf dem Handy listen Aufgaben, Sicherungen, Tags und Protokolle einen Eintrag pro Zeile auf. Der Tab **Verlauf** listet Abfragen, RSS und Grabs auf, seitenweise oder seit einem Datum (eine Zeile pro Ereignis auf dem Handy).

## Fehlerbehebung

- **„Prowlarr antwortet nicht“**: Die URL ist vom Hubarr-Container aus nicht erreichbar, oder Prowlarr ist gestoppt. **Erneut versuchen** prüft erneut.
- **Hinzufügen abgelehnt**: Die Meldung von Prowlarr wird unverändert angezeigt (ungültige Adresse, abgelehnte Zugangsdaten…).
- **Suche zu lang**: Prowlarr fragt jeden Indexer live ab; nach 90 Sekunden gibt Hubarr auf und sagt es.
