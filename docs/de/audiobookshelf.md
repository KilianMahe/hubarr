# Audiobookshelf verbinden

[Audiobookshelf](https://www.audiobookshelf.org/) ist ein selbst gehosteter Server für Hörbücher und Podcasts. Hubarr zeigt deine neuesten Hörbücher und das, was du gerade hörst, auf der [Startseite](./dashboard.md), deine eigenen Hörstatistiken auf der Seite [Aktivität](./aktivitaet.md) und verfolgt seinen Zustand und seine Updates auf der Seite [Monitoring](./monitoring.md). Hubarr **liest** Audiobookshelf nur: Es ändert nie deine Bücher, deinen Hörfortschritt oder deine Einstellungen. Nur **Hörbuch**-Bibliotheken werden genutzt; Podcast-Bibliotheken werden ignoriert. Unterstützt wird Audiobookshelf **2.26 und neuer** (in dieser Version kamen die API-Schlüssel hinzu).

## Den Dienst hinzufügen

1. Melde dich in Audiobookshelf als Administrator an und öffne **Settings → Users**, um für Hubarr einen **normalen Benutzer** ohne die Berechtigungen **Can Update**, **Can Delete** und **Can Upload** anzulegen. Du kannst ihn auf bestimmte Bibliotheken beschränken: Hubarr sieht dann nur diese.
2. Öffne **Settings → API Keys**, füge einen Schlüssel für diesen Benutzer hinzu und prüfe, dass er **aktiv** ist. Kopiere den Schlüssel: Audiobookshelf zeigt ihn nur einmal an.
3. Öffne in Hubarr **Einstellungen → Dienste → Audiobookshelf** und gib die **URL** ein, unter der Hubarr ihn erreicht (zum Beispiel `http://audiobookshelf:80`, wenn beide Container ein Docker-Netzwerk teilen, oder `http://host:13378`), sowie den API-Schlüssel.
4. **Testen** prüft den Schlüssel, dann speichern.

Der Test warnt, ohne den Schlüssel abzulehnen, wenn er mehr Rechte gewährt, als Hubarr braucht:

- **Bearbeitungsrechte**: Der Benutzer des Schlüssels darf Bücher bearbeiten, löschen oder hochladen; Hubarr tut das nie, ein normaler Benutzer ohne diese Berechtigungen genügt;
- **Administratorschlüssel**: Der Schlüssel gehört einem Audiobookshelf-Administrator, der alle Rechte auf dem Server hat.

Der Zugriff wird wie bei den anderen Diensten unter **Einstellungen → Benutzer** vergeben.

## Bücherseiten

Audiobookshelf hat eine eigene Zeile in der Menügruppe **Bücher**, neben Chaptarr, BookOrbit und Audible, und im Umschalter der Kopfzeile (mobil unter dem Titel). Seine Seiten haben vier Reiter:

- **Bücher**: die Hörbücher deiner Bibliotheken als Raster, Wand, erweiterte Liste oder Tabelle (Standardansicht im Profil, **Anzeigeeinstellungen**). Suche nach Titel, Autor, Sprecher oder Reihe; Filter nach Hörstatus (**Nicht begonnen**, **Begonnen**, **Beendet**) und Bibliothek; Sortierung nach Hinzufügedatum, Titel, Autor, Dauer oder zuletzt gehört. Suche und Filter bleiben in der Adresse.
- **Hören**: die Hörbücher, die du gerade hörst (zuletzt gehört zuerst, mit Fortschritt), dann der nächste Band begonnener Reihen.
- **Autoren** und **Reihen**: Suche, Sortierung nach Name, Anzahl der Bücher oder Hinzufügedatum, dieselben Ansichten.

Die **Seite eines Buchs** zeigt Cover, Autoren, Reihe, Jahr, Dauer und Sprecher, dann die Zusammenfassung, deinen Hörfortschritt, die Kapitel und die Details (Bibliothek, Formate, Dateien, Größe, Verlag, Sprache, ISBN, ASIN, Genres, Tags). Die **Seite einer Reihe** listet ihre Bücher in Reihenfolge, die eines **Autors** seine Hörbücher.

Hubarr ändert dabei nichts in Audiobookshelf; nur Hörbücher werden gezeigt (keine Podcasts, keine reinen E-Books), Cover und Porträts liefert Hubarr, und kein Dateipfad des Servers wird angezeigt.

## Startseite

Zwei Widgets in der Gruppe **Bücher** von **Widget hinzufügen** (sie gehören nicht zum Standardlayout):

- **Zuletzt hinzugefügte Hörbücher**: die letzten 20 zu deinen Bibliotheken hinzugefügten Hörbücher, die neuesten zuerst, als Coverzeile mit dem Autor;
- **Wird gehört**: die Hörbücher, die du gerade hörst, das zuletzt gehörte zuerst, mit einem Fortschrittsbalken unter jedem Cover.

Das Widget **Kennzahlen** erhält außerdem eine Kachel **Hörbücher**: die Anzahl der Bücher in deinen Hörbuch-Bibliotheken und die Anzahl der Bibliotheken.

Einige Details:

- die Widgets und die Kachel folgen dem Audiobookshelf-Benutzer, dem der API-Schlüssel gehört: seinen Bibliotheken und seinem Hörfortschritt;
- Podcast-Bibliotheken werden ignoriert; ein Buch ohne Audiodatei (nur E-Book) oder dessen Dateien auf der Festplatte fehlen, wird in den Widgets ausgelassen;
- Cover werden von Hubarr ausgeliefert, nie direkt von Audiobookshelf; ein Buch ohne Cover zeigt ein Kopfhörer-Symbol;
- ein Cover öffnet die Seite des Buchs in Hubarr (siehe [Bücherseiten](#bucherseiten));
- Audiobookshelf wird höchstens einmal pro Minute gelesen; **Wird gehört** wird jede Minute aktualisiert, solange die Seite geöffnet ist;
- ein Widget ohne Inhalt (kein Buch, nichts in Arbeit) blendet sich aus.

## Hörstatistiken

Der Tab **Mein Audiobookshelf** der Seite [Aktivität](./aktivitaet.md) (`/activite/mon-audiobookshelf`) zeigt deine eigenen Hörstatistiken, aus Audiobookshelf gelesen mit **deinem persönlichen API-Schlüssel**. Der unter **Einstellungen → Dienste → Audiobookshelf** eingetragene Schlüssel bleibt der der Widgets und der Seiten: Er wird hier nicht verwendet.

Um deinen Schlüssel hinzuzufügen, lass einen Audiobookshelf-Administrator unter **Settings → API Keys** einen API-Schlüssel für **deinen eigenen** Audiobookshelf-Benutzer erstellen (ein Benutzer ohne **Can Update**, **Can Delete** oder **Can Upload** genügt), füge ihn dann in die Karte **Audiobookshelf** deines **Profils** ein und klicke auf **Speichern**. Hubarr prüft ihn zuerst bei Audiobookshelf: Ein Schlüssel, den Audiobookshelf ablehnt, wird nicht gespeichert. Die Karte zeigt dann den Audiobookshelf-Benutzer des Schlüssels; der Schlüssel selbst wird nie wieder angezeigt. **Schlüssel entfernen** löscht ihn, und Tab und Widget verschwinden.

Der Tab zeigt zuerst den aktuellen Stand:

- sechs Kacheln: die Hörzeit heute und in den letzten 7 Tagen (mit der Veränderung gegenüber den 7 Tagen davor), die aktuelle Serie von Hörtagen (mit der längsten der letzten 12 Monate), die Zahl der Hörtage in den letzten 12 Monaten, die beendeten Bücher (mit den begonnenen) und der durchschnittliche Fortschritt der begonnenen Bücher;
- die Hörzeit pro Tag der letzten 30 Tage;
- **Gerade gehört**: die fünf zuletzt gehörten Bücher, dann alle, mit Fortschritt und dem letzten Zeitpunkt, zu dem du sie gehört hast.

Danach wählt unter **Im Zeitraum** eine Auswahl die **letzten 12 Monate** (Standard) oder eines der Jahre, in denen du in Audiobookshelf gehört hast, und die folgenden Blöcke folgen ihr:

- vier Kacheln als Bilanz: die Hörzeit (mit der Veränderung gegenüber dem gleich langen Zeitraum davor), die im Zeitraum beendeten Bücher, die Hörtage von den Tagen des Zeitraums und die längste Serie von Hörtagen (mit dem Tag, an dem sie endete);
- ein Kalender des Zeitraums, ein Feld pro Tag, umso dunkler, je mehr an dem Tag gehört wurde; beim Überfahren eines Tages erscheinen seine Hörzeit und die Zahl der Sitzungen;
- **Hörrhythmus**: eine Zeile pro Wochentag und ein Feld pro Stunde, umso dunkler, je mehr du zu dieser Zeit hörst, mit deiner meistgehörten Zeit;
- **Sitzungsdauer**: deine typische Sitzung (die Hälfte deiner Hörzeit fiel auf Sitzungen dieser Länge oder kürzer), deine Sitzungen nach Dauer (unter 15 Min., 15 bis 30 Min., 30 Min. bis 1 Std., 1 Std. oder mehr) und die typische Sitzung jeder Woche;
- **Genres und Autoren**: die sechs Genres, die du am meisten hörst (jedes Buch zählt unter seinem ersten Genre), ihr Anteil an deiner Hörzeit und ihre wichtigsten Autoren.

Ganz unten listet **Beendete Bücher** die Bücher, die du beendet hast, nach dem Monat geordnet, in dem du sie beendet hast, 20 auf einmal (**Mehr anzeigen** für die nächsten), mit ihrer Dauer und der Zeit, die du sie gehört hast.

Die Cover liefert Hubarr mit deinem Schlüssel. Mit **Lesen**-Zugriff auf Audiobookshelf öffnet ein Buch seine Seite in Hubarr.

Ein Widget **Hörstatistiken** in der Gruppe **Bücher** von **Widget hinzufügen** zeigt die aktuelle Serie, die Hörzeit der letzten 7 Tage und die Hörzeit pro Tag über 30 Tage (bei einem Widget mit einer Zeile nur das Diagramm); sein Link öffnet den Tab.

Einige Details:

- die Karte **Audiobookshelf** des Profils wird Konten mit mindestens der Zugriffsstufe [**Persönlich**](./benutzer.md#zugriffsstufen) auf Audiobookshelf angeboten; Tab und Widget erscheinen erst, wenn ein persönlicher Schlüssel gespeichert ist. **Persönlich** gibt sonst nichts: Die Seiten **Bücher** von Audiobookshelf erfordern **Lesen**-Zugriff. Ist es der einzige Tab, zeigt die Seite **Aktivität** ihn allein;
- Audiobookshelf speichert deine Hörsitzungen, aber keine eigenen Statistiken: Hubarr berechnet sie aus diesen Sitzungen, nur für Hörbücher (Podcast-Folgen bleiben außen vor), mit Tagen in der Zeitzone von Hubarr (`TZ`);
- anders als BookOrbit kennt Audiobookshelf kein Leseziel und speichert nicht, wo ein Buch im Lauf der Zeit liegen blieb: Der Tab hat kein Ziel und kein **Wo Ihre Bücher enden**;
- die aktuelle Serie zählt ab heute, oder ab gestern, solange heute noch nichts gehört wurde;
- Audiobookshelf wird höchstens einmal pro Minute gelesen;
- ohne Hören in den letzten 12 Monaten sagt der Tab das, statt leere Diagramme zu zeigen.

## Monitoring

Audiobookshelf erscheint auf der Seite [Monitoring](./monitoring.md): sein Zustand (die Prüfung validiert den API-Schlüssel), seine Version und die auf GitHub veröffentlichten Updates.
