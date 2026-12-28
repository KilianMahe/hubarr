# BookOrbit verbinden

[BookOrbit](https://github.com/bookorbit/bookorbit) ist ein selbst gehosteter Leseserver für E-Books und Hörbücher. Hubarr liest ihn, um deine Bibliotheken auf seinen Seiten unter **Bücher** zu durchsuchen, deine neuesten Bücher und deine aktuelle Lektüre auf der [Startseite](./dashboard.md) zu zeigen, und verfolgt seinen Zustand und seine Updates auf der Seite [Monitoring](./monitoring.md). Seine Seite unter **Anfragen** listet die Buchanfragen deiner BookOrbit-Benutzer auf und lässt dich sie genehmigen oder ablehnen: Das ist die einzige Änderung, die Hubarr je in BookOrbit vornimmt. Unterstützt wird BookOrbit **3.13 und neuer**. Mit seinem eigenen persönlichen API-Schlüssel sieht jedes Konto seine Lesestatistiken, seine gerade gelesenen Bücher und seinen Leseverlauf im Tab **Mein BookOrbit** der Seite [Aktivität](./aktivitaet.md#eine-seite-zusammengefuhrte-daten).

## Den Dienst hinzufügen

1. Erstelle in BookOrbit einen **API-Schlüssel** (er beginnt mit `bok_`). Ein Schlüssel **mit Lesezugriff** genügt, und er kann auf bestimmte Bibliotheken beschränkt werden: Hubarr sieht dann nur diese. Gib dem Schlüssel für die [Buchanfragen](#buchanfragen) die Berechtigung **Manage book requests**; um Anfragen aus Hubarr zu genehmigen und abzulehnen, braucht der Schlüssel außerdem **Lese- und Schreibzugriff**.
2. Öffne in Hubarr **Einstellungen → Dienste → BookOrbit** und gib die **URL** ein, unter der Hubarr ihn erreicht (zum Beispiel `http://bookorbit:3000`, wenn beide Container ein Docker-Netzwerk teilen), sowie den API-Schlüssel.
3. **Testen** prüft den Schlüssel; speichere.

Der Test warnt, ohne den Schlüssel abzulehnen, wenn er mehr Rechte gewährt als nötig:

- **Schreibzugriff**: Der Schlüssel kann deinen Lesefortschritt und deine Bücher ändern, aber keine Buchanfragen verwalten, das Einzige, was Hubarr schreibt; ein Schlüssel mit Lesezugriff genügt;
- **Administratorschlüssel**: Der Schlüssel öffnet die Verwaltung von BookOrbit.

Der Zugriff wird wie bei den anderen Diensten unter **Einstellungen → Benutzer** vergeben: **Lesen** zeigt die BookOrbit-Seiten, -Widgets und die Kachel sowie die Buchanfragen; **Schreiben** erlaubt zusätzlich, Anfragen zu genehmigen und abzulehnen.

## Startseite

Zwei Widgets in der Gruppe **Bücher** von **Widget hinzufügen** (sie sind nicht im Standardlayout):

- **Neue Bücher**: die letzten 20 zu BookOrbit hinzugefügten Bücher, die neuesten zuerst, als Reihe von Covern mit Autor und Format (E-Book oder Hörbuch);
- **Aktuelle Lektüre**: die E-Books, die du liest, und die Hörbücher, die du hörst, das zuletzt gelesene zuerst, mit einem Fortschrittsbalken unter jedem Cover.

Das Widget **Kennzahlen** erhält außerdem eine Kachel **Bücher**: die Anzahl der Bücher deiner Bibliotheken, aufgeteilt in E-Books und Hörbücher. Ein Buch zählt als Hörbuch, wenn seine Hauptdatei eine Audiodatei ist (M4B, MP3, M4A, Opus, Ogg, FLAC).

Einige Details:

- die Widgets und die Kachel folgen dem BookOrbit-Benutzer, dem der API-Schlüssel gehört: seinen Bibliotheken und seiner Lektüre;
- ein Buch, dessen Dateien von der Festplatte verschwunden sind, wird ausgelassen;
- die Cover liefert Hubarr, nie BookOrbit direkt; ein Buch ohne Cover zeigt ein Buch- oder Kopfhörersymbol;
- ein Cover öffnet die BookOrbit-Seite des Buchs;
- BookOrbit wird höchstens einmal pro Minute gelesen; **Aktuelle Lektüre** wird jede Minute aktualisiert, solange die Seite offen ist;
- ein Widget ohne Inhalt (kein Buch, keine aktuelle Lektüre) blendet sich aus.

## BookOrbit-Seiten

Im Menü funktioniert **Bücher** wie die Radarr-Instanzen: Wird auch [Chaptarr](./chaptarr.md) angezeigt, ist es eine Gruppe mit einer Zeile **Chaptarr** und einer Zeile **BookOrbit**; mit nur einem der beiden öffnet **Bücher** ihn direkt. Auf den BookOrbit-Seiten (`/livres/bookorbit`) wechselt ein Auswahlfeld neben **Bücher** in der Kopfzeile zu Chaptarr; auf dem Handy lautet der Titel **Bücher** und das Auswahlfeld steht darunter.

BookOrbit hat fünf Tabs (auf dem Handy in der Tab-Reihe unter dem Titel):

- **Bücher** (`/livres/bookorbit`): deine BookOrbit-Bibliotheken, 48 Bücher pro Seite, mit einem Suchfeld (Titel oder Autor; auf dem Handy oben am Bildschirm), dem **Lesestatus** (**Alle**, **Ungelesen**, **In Arbeit**, **Möchte ich lesen**, **Beendet**), dem **Medientyp** (**Alle**, **Bücher** für E-Books, **Hörbücher**), der **Bibliothek**, wenn BookOrbit mehrere hat, und der **Sortierung** (**Zuletzt hinzugefügt**, **Titel**, **Autor**, **Zuletzt gelesen**). Vier Ansichten: **Raster**, **Wand** (kleinere Cover ohne Beschriftung), **Erweitert** (eine Zeile pro Buch mit Autoren, Jahr, Reihe und Nummer, Medientyp, Lesestatus und Fortschritt) oder **Tabelle**; der Reiter öffnet sich in der Ansicht, die in deinem **Profil** gewählt ist (**Profil → Anzeigeeinstellungen**; standardmäßig das Raster, auch auf dem Handy), und eine auf der Seite gewählte Ansicht gilt nur für den aktuellen Besuch;
- **Lesen** (`/livres/bookorbit/lecture`): drei Regale, **Gerade gelesen** (mit dem Fortschritt unter jedem Cover), **Weiter in der Reihe** und **Möchte ich lesen**;
- **Autoren** (`/livres/bookorbit/auteurs`): alle Autoren, mit ihrem Porträt, wenn BookOrbit eines hat (sonst dem Cover eines ihrer Bücher), und der Zahl ihrer Bücher;
- **Reihen** (`/livres/bookorbit/series`): alle Reihen, mit ihren Autoren, der Zahl ihrer Bücher und der Zahl der gelesenen Bücher. Der **Medientyp** (**Alle**, **Bücher**, **Hörbücher**) behält die Reihen, die mindestens ein Buch dieses Typs enthalten, und zählt dann nur diese Bücher: Eine Reihe mit Büchern und Hörbüchern erscheint unter beiden;
- **Entdecken** (`/livres/bookorbit/decouvrir`): Bücher, die du noch nicht hast, vorgeschlagen anhand deiner eigenen Lektüre (siehe [Entdecken](#entdecken)).

**Autoren** und **Reihen** haben ein Suchfeld und drei Sortierungen: **Name**, **Meiste Bücher**, **Zuletzt hinzugefügt**. Die Kriterien jedes Tabs bleiben in der Adresse: Eine gefilterte Liste lässt sich als Lesezeichen speichern oder teilen. Beide Tabs bieten dieselben Ansichten wie der Tab **Bücher** (**Raster**, **Wand**, **Erweitert**, **Tabelle**) und öffnen sich in der Ansicht, die in deinem **Profil** für BookOrbit gewählt ist.

Ein Buch öffnet seine Seite (`/livres/bookorbit/<id>`): Cover, Autoren, Reihe und Bandnummer, Jahr, Dauer (Hörbücher) oder Seiten, Sprecher, dann seine Beschreibung, eine Karte **Lesen** (Fortschritt, Beginn- und Enddatum) und eine Karte **Details** (Bibliothek, Formate, Dateien, Größe, Verlag, Sprache, ISBN, Genres, Tags, Hinzufügedatum). Die Reihe öffnet ihre Seite (`/livres/bookorbit/series/<id>`) mit ihren Büchern in der Reihenfolge der Bände und der Zahl der gelesenen Bücher; eine Reihe aus Büchern und Hörbüchern zeigt sie in zwei Karten, **Bücher** und **Hörbücher**, jeweils in der Reihenfolge der Bände und mit der Zahl der gelesenen; ein Autor öffnet seine (`/livres/bookorbit/auteurs/<id>`) mit Porträt, Beschreibung und Büchern (bis zu 100 Bücher pro Seite).

Abgesehen von den Anfragen liest Hubarr BookOrbit nur: Lesen und das Ändern des Fortschritts oder eines Status bleiben in BookOrbit. Dateipfade auf dem BookOrbit-Server werden nie angezeigt.

### Entdecken

Der Tab **Entdecken** zeigt die Vorschläge der Discover-Funktion von BookOrbit: Bücher, die in deiner Bibliothek fehlen, gefunden auf Audible und, wenn der BookOrbit-Administrator es aktiviert hat, auf Goodreads. **Für dich** geht von den Büchern aus, die du bewertet oder beendet hast oder besitzt; **Neuerscheinungen** listet kommende und kürzlich erschienene Hörbücher deiner Autoren (nur Audible). Eine Zeile öffnet die Beschreibung, die Gründe und einen Link zum Buch auf jeder Website.

BookOrbit fragt die Websites nur ab, wenn du auf **Suchen** oder **Mehr Vorschläge** klickst; vorher zeigt der Tab die bereits gespeicherten Vorschläge. Auch die Seite eines BookOrbit-Buchs hat eine Karte **Ähnliche Bücher**. Der Tab bietet dieselben Ansichten wie **Bücher**, eine Suche, Filter (Typ, Erscheinungsdatum, Mindestbewertung) und eine Sortierung; sie gelten für die bereits geladenen Vorschläge.

Voraussetzungen: **BookOrbit 3.14 oder neuer** mit aktiviertem Discover und ohne Inhaltsfilter für dein Konto; **dein persönlicher API-Schlüssel** im Profil mit der Berechtigung **Discover** (Lesezugriff genügt); der Hinweis von BookOrbit, einmal auf dessen Discover-Seite bestätigt, denn BookOrbit sendet Titel und Autoren deiner Bücher an die abgefragten Websites. Fehlt etwas davon, nennt es der Tab.

## Buchanfragen

Im Menü funktioniert **Anfragen** wie **Bücher**: Wird auch [Seerr](./seerr.md) angezeigt, ist es eine Gruppe mit einer Zeile **Seerr** und einer Zeile **BookOrbit**; mit nur einem der beiden öffnet **Anfragen** ihn direkt. Die BookOrbit-Anfrageseite (`/demandes/bookorbit`) trägt den Titel **Anfragen**, mit BookOrbit und der Zahl der zu bearbeitenden Anfragen unter dem Titel, wie die Seerr-Anfragen; werden beide angezeigt, wechselt dort ein Auswahlfeld zwischen Seerr und BookOrbit (auf dem Handy unter dem Titel).

Die Anfragen sind aktiv, sobald BookOrbit eingerichtet ist. Um sie auszublenden, entferne den Haken bei **Buchanfragen** in **Einstellungen → Dienste → BookOrbit** und speichere: BookOrbit verschwindet aus Menü und Auswahlfeld **Anfragen**, seine Anfrageseite lässt sich nicht mehr öffnen, und seine Anfragen werden weder geprüft noch gemeldet. Die anderen BookOrbit-Seiten und -Widgets bleiben verfügbar.

Die Seite zeigt die Freigabewarteschlange von BookOrbit in vier Abschnitten, jeweils mit der Zahl ihrer Anfragen: **Zu bearbeiten** (ausstehende Anfragen, die älteste zuerst, genehmigte, noch nicht gesuchte Anfragen und Anfragen, die fehlgeschlagen sind oder in BookOrbit geprüft werden müssen), **In Bearbeitung** (Suche, Download mit Fortschritt, Import), **Verfügbar** und **Geschlossen** (abgelehnt oder storniert); die letzten drei zeigen die neueste zuerst. Ein Suchfeld (Titel oder Autor; auf dem Handy oben am Bildschirm) und der **Medientyp** (**Alle**, **Bücher**, **Hörbücher**) grenzen die Liste ein, 20 Anfragen pro Seite.

Jede Anfrage zeigt Titel, Autoren, Reihe, Jahr, Format, wer sie wann gestellt hat und die Notiz des Anfragenden. Eine Anfrage, die in deiner Bibliothek angekommen ist, öffnet die Seite des Buchs.

Bei einer ausstehenden Anfrage erhält ein Konto mit Zugriff **Schreiben** auf BookOrbit:

- ein Auswahlfeld **Bibliothek**, auf die vom Anfragenden gewählte Bibliothek gesetzt (oder auf deine einzige Bibliothek); bleibt es leer, verwendet BookOrbit sein Standardziel und fordert dich auf, eine Bibliothek zu wählen, wenn es keines hat;
- **Genehmigen**: BookOrbit sucht dann das Buch und lädt es in diese Bibliothek herunter;
- **Ablehnen**: Ein Bestätigungsfenster nimmt eine optionale Notiz entgegen, die dem Anfragenden in BookOrbit angezeigt wird.

Jede Entscheidung wird im [Aktivitätsprotokoll](./einstellungen.md#aktivitatsprotokoll) festgehalten. Anfragen werden nur in BookOrbit erstellt.

Die Seite braucht einen API-Schlüssel mit der Berechtigung **Manage book requests**: Ohne sie erklärt die Seite, wie der Schlüssel zu korrigieren ist. Mit einem Schlüssel mit Lesezugriff werden die Anfragen aufgelistet, die Entscheidungen bleiben aber in BookOrbit, worauf die Seite über der Liste hinweist. Die Cover stammen nur aus deiner Bibliothek: Eine Anfrage, deren Buch noch nicht in BookOrbit ist, zeigt ein Symbol, nie ein Bild einer anderen Website.

Zwei Ereignisse der [Benachrichtigungen](./benachrichtigungen.md), standardmäßig aus, verfolgen die Anfragen, alle 2 Minuten geprüft: **Neue Buchanfrage (BookOrbit)** für jede neue ausstehende Anfrage (bei Browser-Benachrichtigungen an Konten mit Zugriff **Schreiben** auf BookOrbit gesendet) und **Angefragtes Buch verfügbar (BookOrbit)**, wenn eine Anfrage deine Bibliothek erreicht. Ein Klick darauf öffnet die BookOrbit-Anfrageseite.

## Lesestatistiken

Der Tab **Mein BookOrbit** der Seite [Aktivität](./aktivitaet.md) (`/activite/mon-bookorbit`) zeigt deine eigenen Lese- und Hörstatistiken, aus BookOrbit gelesen mit **deinem persönlichen API-Schlüssel**, über die Bibliotheken dieses Schlüssels. Der unter **Einstellungen → Dienste → BookOrbit** eingetragene Schlüssel bleibt der der Widgets, der Seiten und der Anfragen: Er wird hier nicht verwendet.

Um deinen Schlüssel hinzuzufügen, erstelle in BookOrbit einen API-Schlüssel, während du mit **deinem eigenen** BookOrbit-Konto angemeldet bist (ein Schlüssel **mit Lesezugriff** genügt), füge ihn dann in die Karte **BookOrbit** deines **Profils** ein und klicke auf **Speichern**. Hubarr prüft ihn zuerst bei BookOrbit: Ein Schlüssel, den BookOrbit ablehnt, wird nicht gespeichert. Die Karte zeigt dann das BookOrbit-Konto des Schlüssels; der Schlüssel selbst wird nie wieder angezeigt. **Schlüssel entfernen** löscht ihn, und Tab und Widget verschwinden.

Der Tab zeigt zuerst den aktuellen Stand:

- sechs Kacheln: die Lesezeit heute und in den letzten 7 Tagen (mit der Veränderung gegenüber den 7 Tagen davor), die aktuelle Serie von Lesetagen (mit der längsten des Jahres), die Zahl der Lesetage im Jahr, die beendeten Bücher (mit den begonnenen) und der durchschnittliche Fortschritt der geöffneten Bücher;
- die Lesezeit pro Tag der letzten 30 Tage.

Danach wählt unter **Im Zeitraum** eine Auswahl die **letzten 12 Monate** (Standard) oder eines der Jahre, in denen du in BookOrbit gelesen hast, und der Rest des Tabs folgt ihr:

- vier Kacheln als Bilanz: die Lesezeit (mit der Veränderung gegenüber dem gleich langen Zeitraum davor), die beendeten Bücher (mit deinem Leseziel in BookOrbit oder dem Tag, an dem du es erreicht hast), die Lesetage von den Tagen des Zeitraums und die längste Serie von Lesetagen (mit dem Tag, an dem sie endete);
- ein Kalender des Zeitraums, ein Feld pro Tag, umso dunkler, je mehr an dem Tag gelesen wurde; beim Überfahren eines Tages erscheinen seine Lesezeit und die Zahl der Sitzungen;
- **Leserhythmus**: eine Zeile pro Wochentag und ein Feld pro Stunde, umso dunkler, je mehr du zu dieser Zeit liest, mit deiner meistgelesenen Zeit;
- **Sitzungsdauer**: deine typische Sitzung (die Hälfte deiner Lesezeit fiel auf Sitzungen dieser Länge oder kürzer), deine Sitzungen nach Dauer (unter 15 Min., 15 bis 30 Min., 30 Min. bis 1 Std., 1 Std. oder mehr) und die typische Sitzung jeder Woche;
- **Genres und Autoren**: die sechs Genres, die du am meisten liest (jedes Buch zählt unter seinem Hauptgenre), ihr Anteil an deiner Lesezeit und ihre wichtigsten Autoren;
- **Wo Ihre Bücher enden**: wie viele der im Zeitraum begonnenen Bücher 25, 50 und 75 % überschritten haben und wie viele du beendet hast, für alle Bücher, das Lesen oder das Hören, neben dem Zeitraum davor.

Diese Zahlen stammen von BookOrbit, das die Tage in deiner BookOrbit-Zeitzone zählt.

Der Tab listet auch deine Bücher, mit demselben Schlüssel gelesen:

- **Gerade gelesen**, unter den Kacheln: die fünf zuletzt gelesenen Bücher, dann alle (höchstens 25; BookOrbit zeigt die übrigen), mit Fortschritt, geschätzter Restzeit in deinem Tempo, letzter Lektüre, Lesen oder Hören und **Liegen geblieben** für ein Buch, das seit mehr als 14 Tagen nicht geöffnet wurde;
- **Weiter in deinen Reihen**: der nächste Band jeder begonnenen Reihe, als Reihe von Covern;
- **Verlauf**, ganz unten: deine beendeten Lektüren, für alle Jahre oder ein Jahr, mit einer Bilanz (beendete Lektüren und dein BookOrbit-Leseziel oder deine erneuten Lektüren, Lesezeit, gelesene Seiten, durchschnittliche Bewertung) und einem Filter nach dem Ende der Lektüre (**Beendet**, **Überflogen**, **Abgebrochen**, mit ihrer Anzahl). Die Lektüren sind nach Monat geordnet, 50 auf einmal (**Mehr laden** für die nächsten), mit Daten, Nummer bei einer erneuten Lektüre, erreichtem Fortschritt einer unterbrochenen Lektüre, Dauer, Sitzungen und Bewertung.

Die Cover liefert Hubarr mit deinem Schlüssel. Mit **Lesen**-Zugriff auf BookOrbit öffnet ein Buch seine BookOrbit-Seite in Hubarr; ein seither aus deiner Bibliothek entferntes Buch behält seine Zeile, ohne Cover.

Ein Widget **Lesestatistiken** in der Gruppe **Bücher** von **Widget hinzufügen** zeigt die aktuelle Serie, die Lesezeit der letzten 7 Tage und die Lesezeit pro Tag über 30 Tage (bei einem Widget mit einer Zeile nur das Diagramm); sein Link öffnet den Tab.

Einige Details:

- die Karte **BookOrbit** des Profils wird Konten mit mindestens der Zugriffsstufe [**Persönlich**](./benutzer.md#zugriffsstufen) auf BookOrbit angeboten; Tab und Widget erscheinen erst, wenn ein persönlicher Schlüssel gespeichert ist. **Persönlich** gibt sonst nichts: Die Seiten **Bücher** und **Anfragen** von BookOrbit erfordern **Lesen**-Zugriff. Ist es der einzige Tab, zeigt die Seite **Aktivität** ihn allein;
- die Tage folgen dem Kalender von BookOrbit; die aktuelle Serie zählt ab heute, oder ab gestern, solange heute noch nichts gelesen wurde;
- BookOrbit wird höchstens einmal pro Minute gelesen, außer dem Verlauf, der beim Öffnen und bei jedem „Mehr laden“ gelesen wird;
- ohne Lektüre im ganzen Jahr sagt der Tab das, statt leere Diagramme zu zeigen.

## Monitoring

BookOrbit erscheint auf der Seite [Monitoring](./monitoring.md): sein Zustand (die Prüfung validiert den API-Schlüssel), seine Version und die auf GitHub veröffentlichten Updates.
