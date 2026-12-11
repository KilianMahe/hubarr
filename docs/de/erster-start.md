# Erster Start

Beim ersten Start öffnet Hubarr seinen Einrichtungsassistenten: Solange das Administratorkonto nicht existiert, führt jede Seite dorthin zurück. Der Assistent hat fünf Schritte, die oben auf dem Bildschirm angezeigt werden.

## 1. Willkommen

Der Willkommensbildschirm stellt vor, was Hubarr abdeckt: Bibliotheken (Radarr, Sonarr, Lidarr, Chaptarr), Entdecken und Anfragen (TMDB, Seerr), Downloads (Torrent- und Usenet-Clients, Gluetun), Indexer und Untertitel (Prowlarr, Bazarr), Aktivität (Plex, Emby, Jellyfin, Tautulli, Tracearr) und Monitoring (Verfügbarkeit der Dienste, TrueNAS, Benachrichtigungen, Wochenbericht).

Der Assistent öffnet sich in der Sprache deines Browsers, sofern Hubarr sie unterstützt, andernfalls auf Englisch. Wähle oben rechts die Oberflächensprache, jede Sprache wird mit ihrem eigenen Namen aufgeführt: Sie wird zur Standardsprache der Instanz. Solange keine Sprache gewählt wurde, erhält jeder Browser seine eigene.

## 2. Administratorkonto

Gib eine E-Mail-Adresse, einen optionalen Anzeigenamen und ein Passwort mit mindestens 8 Zeichen ein, zweimal getippt. Das Konto wird erstellt und du bist sofort angemeldet.

Ab dann sind die ersten beiden Schritte endgültig geschlossen: Die folgenden sind gewöhnliche Administratorseiten.

## 3. Dienste

Verbinde die Dienste, die du nutzt: Das ist die Dienstliste der [Einstellungen](./einstellungen.md), mit Adresse und Schlüssel jedes Dienstes, einem Verbindungstest vor dem Speichern und mehreren Instanzen für Radarr, Sonarr und Lidarr. Der Schritt ist optional: **Diesen Schritt überspringen** geht weiter, solange nichts verbunden ist, **Weiter**, sobald ein Dienst verbunden ist.

## 4. Voreinstellungen

Wähle die beim Start geöffnete Seite, die Zeitzone (standardmäßig die des Servers) sowie die Datums- und Zeitformate; eine Vorschau zeigt das Ergebnis. Nichts wird gespeichert, wenn du nichts änderst. Das Theme bleibt eine Wahl jedes Browsers (Button oben rechts), und der Rest der Anzeige (Menü, Dock, Aktualisierungsintervalle, Aufbau der Startseite) wird unter **Einstellungen → Anzeige** festgelegt.

## 5. Fertig

Eine Zusammenfassung listet die verbundenen Dienste auf (mit der Anzahl der Instanzen, wenn es mehrere gibt), dann **Zur Startseite** oder **Einstellungen öffnen** (Benutzer, Benachrichtigungen, Sicherung …).

Die Schritte **Dienste**, **Voreinstellungen** und **Fertig** bleiben Administratoren unter `/setup/services`, `/setup/preferences` und `/setup/fin` zugänglich.

## Seitenmenü

Auf einem Computer ist das Seitenmenü immer sichtbar; es gibt keine obere Leiste, jede Seite trägt ihren eigenen Titel. Von oben nach unten:

- das Logo und die Version, dann nebeneinander die Lupe der **globalen Suche** (`Ctrl+K`) und die Benachrichtigungsglocke;
- **Startseite**, **Entdecken**, **Kalender**, **Wochenbericht** und **Anfragen**;
- **Bibliothek** (**Bibliotheken**, wenn sie mehrere Einträge enthält): **Filme** und **Serien**, eine Zeile pro Radarr- oder Sonarr-Instanz, jeweils mit ihrem Farbquadrat (ein direkter Link, wenn es nur eine Instanz gibt), **Musik**, **Bücher** und **Wartung** (Administratoren);
- **Pipeline**: **Downloads** (die Seite, die alle Clients vereint), **Indexer** (Prowlarr), **Untertitel** (Bazarr) und **Aktivität** (Tautulli, Tracearr, Plex, Emby, Jellyfin);
- **Infrastruktur**: **TrueNAS** und **Dienste** (Administratoren: wie viele Dienste antworten, ein Link zu **Monitoring**);
- unten dein Konto (Avatar, Name und Rolle), dann der Button **Einstellungen** (Administratoren) und der Hell/Dunkel-Button.

Der Eintrag der aktuellen Seite ist hervorgehoben. Zähler stehen in einer kleinen Pille rechts neben ihrem Eintrag: ausstehende Anfragen, aktive Downloads und die aktuelle Download-Geschwindigkeit (**↓ 22 MB/s**), laufende Streams (mit grünem Punkt), die Anzahl der Filme oder Serien jeder Instanz und wie viele Dienste antworten. Ein nicht erreichbarer Dienst oder eine nicht erreichbare Instanz oder ein **Dienste**-Zähler mit einem Vorfall wird rot. Ein deaktivierter Dienst oder einer, bei dem **Im Menü** unter **Einstellungen → Anzeige** abgehakt ist, erscheint nicht.

Jedes Konto kann sein eigenes Menü außerdem unter **Im Menü** anordnen (**Profil → Anzeigeeinstellungen**, auf einem Computer): Ordne die Bereiche **Bibliothek**, **Pipeline** und **Infrastruktur** und die Einträge innerhalb jedes Bereichs neu an (ein Eintrag bleibt in seinem Bereich), indem du eine Zeile an ihrem Griff ziehst oder die Buttons Nach oben/Nach unten verwendest; blende einen Eintrag oder einen ganzen Bereich mit seinem Augen-Button aus. **Startseite** bleibt immer oben. **Standardmenü** stellt die Standardreihenfolge mit allem Sichtbaren wieder her. Die Auswahl folgt deinem Konto auf jedem Gerät und ändert nichts für andere Konten. Sie gilt nur für die Einträge, die dein Konto sieht: Ein Eintrag, der unter **Einstellungen → Anzeige** ausgeblendet ist oder den dein Konto nicht lesen kann, kommt nie zurück, und ein später aktivierter Dienst erscheint an seinem Standardplatz.

Ein Klick auf dein Konto öffnet sein Menü: **Mein Profil**, **Über** (die [Seite Über](#seite-uber), mit einem Punkt, wenn eine neue Version erschienen ist), **Seitenleiste einklappen** und **Abmelden**.

Das Menü lässt sich über das Kontomenü oder mit der Taste `[` zu einer schmalen Icon-Spalte einklappen: Der Name jedes Eintrags erscheint beim Darüberfahren, Zähler und Vorfälle werden zu einem Punkt auf dem Icon, und **Filme**, **Serien** oder **Aktivität** öffnen ihre Instanzen in einem kleinen Menü. Jeder Browser merkt sich die Auswahl. In einem Fenster, das schmaler als 1280 px ist, klappt das Menü von selbst ein; `[` öffnet es für die Sitzung, ohne die gespeicherte Auswahl zu ändern.

Fenster mit Tabs (das Blatt eines Torrents, das Blatt eines Indexers) behalten von einem Tab zum nächsten dieselbe Größe: Nur ihr Inhalt scrollt. Hinter jedem Fenster wird die Seite abgedunkelt und leicht unscharf dargestellt (keine Unschärfe, wenn das System darum bittet, Transparenz zu reduzieren).

## Startseite

Die **Startseite** vereint fünf Seiten: **Dashboard**, **Entdecken**, **Explorer**, **Merkliste** und **Kalender**. Auf einem Computer führt das Seitenmenü zum Dashboard, zu Entdecken und zum Kalender, und Entdecken, Explorer und Merkliste sind über Tabs verlinkt; auf dem Smartphone befinden sich Dashboard und Kalender im Dock, und Entdecken steht auf der Seite **Mehr**. Jede Seite behält ihre Adresse (`/tableau-de-bord`, `/decouverte`, `/decouverte/explorer`, `/decouverte/watchlist`, `/calendrier`). Entdecken, Explorer und Merkliste werden angezeigt, wenn TMDB konfiguriert ist, der Kalender, wenn Radarr oder Sonarr konfiguriert ist; Entdecken (mit Explorer und Merkliste) und der Kalender lassen sich unter **Einstellungen → Anzeige** ausblenden. Die in den Einstellungen gewählte Startseite (`/`, wird auch über das Logo geöffnet) bleibt unverändert.

## Auf dem Smartphone

Die Oberfläche passt sich schmalen Bildschirmen an:

- **Dock**, eine schwebende Leiste am unteren Rand jedes Bildschirms: bis zu vier angeheftete Einträge, dann **Mehr**. Standardmäßig **Startseite**, **Filme** und **Serien** (die zuletzt geöffnete Instanz), **Kalender**; jedes Konto wählt seine eigenen unter **Im Dock** (**Profil → Anzeigeeinstellungen**, für Administratoren auch unter **Einstellungen → Anzeige**): jeder Eintrag des Menüs, in der Reihenfolge deiner Wahl (ziehe eine Zeile an ihrem Griff oder verwende die Buttons Nach oben/Nach unten). Die Auswahl folgt deinem Konto auf jedem Gerät. Die aktuelle Seite wird als farbige Pille mit ihrem Namen angezeigt, die anderen als Icons. Ein angehefteter Eintrag, dessen Dienst nicht konfiguriert ist oder der im Menü ausgeblendet ist, fehlt im Dock, bleibt aber angeheftet, mit der Markierung **Nicht verfügbar**, bis du ihn entfernst. Das Dock weicht bei einer Mehrfachauswahl und auf einer Film- oder Serienseite zurück, die ihre eigene Aktionsleiste hat.
- Seite **Mehr**: Benachrichtigungen und globale Suche neben dem Titel, eine Karte mit deinem Konto (Profil, **Einstellungen** für Administratoren, Abmelden), dann Karten mit Zählern: **Bibliotheken** (Filme, Serien, Musik, Bücher, eine Zeile pro Instanz, und Wartung für Administratoren), **Pipeline** (Downloads, Indexer, Untertitel, Aktivität), **Infrastruktur** (TrueNAS, Dienste für Administratoren) und **Erkunden** (Entdecken, Anfragen, Wochenbericht). Administratoren sehen, wie viele Dienste nicht aktiviert sind, mit **Verwalten**, das zu **Einstellungen → Dienste** führt. Ganz unten **App** (Über, Hell/Dunkel) und die Version. Eine von dort geöffnete Seite hat neben ihrem Titel einen Zurück-Button.
- **Seitentitel und Tabs**: Es gibt keine obere Leiste; jede Seite zeigt ihren Titel, und ein Dienst mit mehreren Seiten (Radarr, Sonarr, Prowlarr, Bazarr, Seerr, Tracearr, SABnzbd, NZBGet) zeigt sie als Tabs unter dem Titel, seitlich scrollbar. Die Hauptaktion (einen Film, eine Serie, einen Indexer, eine NZB hinzufügen) ist ein runder schwebender Button über dem Dock.
- **Einstellungen**: Auf der Seite **Einstellungen** enthalten die Tabs ihre Gruppen, und der angezeigte Abschnitt ist unter dem Titel benannt. Auf den Einstellungsseiten eines Dienstes enthalten die Tabs die Gruppen (Profile, Integrationen, Allgemein, System …): Ein Tippen auf eine Gruppe listet ihre Seiten auf.
- **Tab Server** (Radarr, Sonarr): Dienstversion, Bibliothekszähler, weitere Instanzseiten und Befehle. Die Dienstkonfiguration öffnet sich über **Einstellungen → Dienste**.
- **Suche**: In einer Bibliothek steht ihr eigenes Suchfeld unter dem Titel; die globale Suche befindet sich auf dem Dashboard (Lupe) und auf der Seite **Mehr**.
- **Langes Drücken** auf einen Film, eine Serie oder einen Torrent: Er wird ausgewählt; eine Leiste oben zeigt, wie viele Elemente ausgewählt sind, „Alle auswählen“ und einen Weg aus der Auswahl, während die Aktionen unten bleiben. Ein kurzes Tippen fügt dann ein Element hinzu oder entfernt es.
- **Nach unten ziehen** am Anfang einer Bibliothek oder Download-Liste, um sie zu aktualisieren.
- **Film- oder Serienseite**: Die Suchen und das Aktualisieren bleiben auf der Seite, unter dem Überwachungs-Button; der schwebende Button bearbeitet den Film, und bei einer Serie vereint der Blitz-Button Umbenennen, Dateien und Bearbeiten.
- Bestätigungsmeldungen erscheinen am oberen Bildschirmrand.

## Seite „Über“

Die Seite **Über** (`/a-propos`), für jedes Konto zugänglich über **Über** im Kontomenü am unteren Rand des Seitenmenüs (**Über** auf der mobilen Seite **Mehr**), vereint die Version, den Link **Hilfe** (diese Dokumentation, in der Oberflächensprache), den **Quellcode**, die **Lizenz** (AGPL-3.0-or-later), die Hinweise und Danksagungen (Hubarr ist von Prismarr inspiriert) und die wichtigen Open-Source-Bibliotheken, auf denen Hubarr aufbaut. Der Anmeldebildschirm behält seinen eigenen Link **Quellcode**.

### Hinweis auf eine neue Version

Administratoren sehen auf der Seite Über außerdem eine Karte **Updates**. Wenn eine neue Version von Hubarr veröffentlicht wird, erscheint ein Punkt an deinem Konto am unteren Rand des Seitenmenüs und bei **Über** in seinem Menü (beim Eintrag **Über** der Seite **Mehr** auf dem Smartphone), und die Karte zeigt die neue Version, ihr Veröffentlichungsdatum, ihre Release Notes und einen Link zum Release auf GitHub; die [Benachrichtigung](./benachrichtigungen.md) **Neue Hubarr-Version** wird einmal pro Version gesendet. Andernfalls sagt die Karte, ob Hubarr aktuell ist oder warum nicht geprüft wird.

Hubarr liest das neueste Release seines öffentlichen GitHub-Repositorys zusammen mit den [Updates der Dienste](./monitoring.md#versionen-und-updates) alle 6 Stunden und nur, wenn **Auf GitHub nach Updates suchen** angehakt ist (**Einstellungen → Automatisierung → Monitoring**): Ist es nicht angehakt, kontaktiert Hubarr GitHub nie. Vorabversionen werden nie angeboten, und eine Entwicklungsversion oder ein lokal gebautes Image wird nie geprüft. Das Aktualisieren bleibt in deiner Hand: Lade das neue Image (siehe [Installation](./installation.md)).

## Anmelden

Der Anmeldebildschirm ist wie der Einrichtungsassistent eine Karte, zentriert auf dem Indigo-Verlauf der Begrüßung der Startseite, mit dem Hell/Dunkel-Button oben rechts und der Lizenz sowie dem Link **Quellcode** darunter. Er fragt nach E-Mail-Adresse und Passwort. Nach **5 Fehlversuchen innerhalb von 15 Minuten** wird die Anmeldung für dieses Konto und diese IP-Adresse bis zum Ende des Zeitfensters gesperrt. Nach 10 Versuchen auf demselben Konto von beliebigen Adressen wartet jeder weitere Versuch eine sich verdoppelnde Zeitspanne (bis zu 1 Minute), außer von den Adressen, von denen sich das Konto in den letzten 30 Tagen angemeldet hat (siehe [Fehlerbehebung](./fehlerbehebung.md)).

„Angemeldet bleiben“ hält die Sitzung nach deinem letzten Besuch 7 Tage lang offen, auch nach dem Schließen des Browsers.

## Passwort vergessen

Es gibt kein Zurücksetzen per E-Mail. Auf dem Rechner, der Hubarr hostet:

```sh
docker exec -it hubarr hubarr user:reset-password admin@example.com
```

Der Befehl fragt zweimal nach dem neuen Passwort, ohne es anzuzeigen, und schließt dann alle Sitzungen des Kontos.
