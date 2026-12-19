# Aktivität

Die Seite **Aktivität** (`/activite`) bündelt alles, was deine Medienserver melden: [Tracearr](./tracearr.md), [Tautulli](./tautulli.md), [Plex](./plex.md), [Emby](./emby.md) und [Jellyfin](./jellyfin.md). Sie hat einen einzigen Eintrag im Menü, im Dock und auf der Seite **Mehr**, der erscheint, sobald einer dieser Dienste eingerichtet und im Menü sichtbar ist. Ihr Badge zählt die aktuellen Streams. Sie zeigt auch deine Lesestatistiken in [BookOrbit](./bookorbit.md#lesestatistiken) und deine Hörstatistiken in [Audiobookshelf](./audiobookshelf.md#horstatistiken) in ihren Tabs **Mein BookOrbit** und **Mein Audiobookshelf**.

## Eine Seite, zusammengeführte Daten

Die Seite hat Tabs, am Computer oben und auf dem Handy in einer Reihe unter dem Titel. Die ersten vier Tabs führen alle Quellen zusammen, die dein Konto lesen darf:

- **Übersicht** (`/activite`): sechs Kacheln (Wiedergaben, Wiedergabezeit und Zuschauer heute, Wiedergaben und Zuschauer der letzten 30 Tage, dann die Warnungen von Tracearr über 7 Tage oder ohne Tracearr die aktuellen Streams), die aktuellen Streams mit **Alle anzeigen**, die Wiedergabeübersicht über eine **Woche**, einen **Monat** oder ein **Jahr** (Wiedergabezeit, Wiedergaben, Zuschauer, Anteil transkodiert, Top-Zuschauer, Filme, Serien und Clients) und die letzten Wiedergaben mit **Alle anzeigen**.
- **Aktuelle Wiedergaben** (`/activite/en-cours`): eine Karte pro Stream, alle 10 Sekunden aktualisiert, dann die letzten Neuzugänge jedes Medienservers (und die Bibliotheken von Plex).
- **Statistiken** (`/activite/statistiques`): über eine Woche, einen Monat oder ein Jahr, für alle Zuschauer oder einen einzelnen. Sechs Kacheln (Wiedergaben, Wiedergabezeit, Zuschauer, Anteil transkodiert, Spitze gleichzeitiger Streams, aktivster Tag), dann Wiedergaben pro Tag (pro Woche über ein Jahr), pro Stunde, pro Wochentag, pro Plattform, die tägliche Spitze gleichzeitiger Streams, Wiedergaben pro Zuschauer, die Aufteilung zwischen Direct Play, Direct Stream und Transkodierung sowie die Top-Zuschauer, -Filme, -Serien und -Clients.
- **Verlauf** (`/activite/historique`): jede Wiedergabe, die neueste zuerst, je 25 mit **Mehr laden**. Eine Wiedergabe öffnet ihre Details: Zuschauer (ein Link zu seinem Tracearr-Profil, wenn Tracearr ihn kennt), Quellen, Server, Player und Gerät, Start und Ende, gesehene Zeit von der Länge, Fortschritt, **Gesehen**, Qualität, Wiedergabemodus und Bitrate, wenn eine Quelle sie liefert; **Titel öffnen** öffnet seine Kurzansicht.

Die übrigen Tabs gehören zu einer einzelnen Anwendung und erscheinen nur, wenn sie vorhanden ist:

- **Mein Plex**, **Mein Emby**, **Mein Jellyfin**: dein eigener Wiedergabefortschritt auf jedem Server (siehe [Plex](./plex.md#mein-plex)).
- **Mein BookOrbit** (`/activite/mon-bookorbit`): deine Lesestatistiken in BookOrbit, aktuell und über die letzten 12 Monate oder ein Jahr deiner Wahl, deine gerade gelesenen Bücher, die nächsten Bände deiner Reihen und dein Leseverlauf, gelesen mit dem persönlichen API-Schlüssel deines Profils (siehe [BookOrbit](./bookorbit.md#lesestatistiken)). Ist es der einzige Tab, zeigt die Seite ihn allein.
- **Mein Audiobookshelf** (`/activite/mon-audiobookshelf`): deine Hörstatistiken in Audiobookshelf, aktuell und über die letzten 12 Monate oder ein Jahr deiner Wahl, deine gerade gehörten Bücher und die Bücher, die du beendet hast, gelesen mit dem persönlichen API-Schlüssel deines Profils (siehe [Audiobookshelf](./audiobookshelf.md#horstatistiken)). Ist es der einzige Tab, zeigt die Seite ihn allein.
- **Benutzer**: die Benutzer von Tracearr mit ihrem Profil, dann der Wiedergabefortschritt jedes Benutzers von Plex, Emby und Jellyfin, für Konten mit **Schreibzugriff** auf diese Quelle.
- **Vergleich**: der Benutzervergleich von Tracearr (siehe [Tracearr](./tracearr.md#vergleich)).
- **Tautulli**: die detaillierten Statistiken, Diagramme, der Verlauf, die Bibliotheken und Benutzer von Tautulli (siehe [Tautulli](./tautulli.md#der-tab-tautulli)).

## Nach Server filtern

Kennen die Quellen mehr als einen Server, beschränkt ein Schalter **Alle · Plex · Emby…** oben rechts (auf dem Handy unter dem Titel) die vier zusammengeführten Tabs auf einen Server; die Auswahl begleitet dich von einem Tab zum anderen. Server werden an ihrem Namen erkannt: Der Server, den Tracearr „Wohnzimmer“ nennt, und der Plex-Server mit dem Namen „Wohnzimmer“ sind derselbe.

## So werden Wiedergaben zusammengeführt

Dieselbe Wiedergabe wird oft mehrfach gemeldet: Tracearr, Tautulli und Plex sehen alle einen Film, der auf Plex geschaut wurde. Hubarr zeigt sie einmal, mit jeder Quelle, die sie gesehen hat, als Punkt (und **3 Quellen** in der Zeile). Zwei Wiedergaben sind dieselbe, wenn:

- sie denselben Titel betreffen (Film oder Serie und Episode);
- sie vom selben Server stammen, wenn beide Quellen ihn nennen;
- sich ihre Zeiten um etwa 10 Minuten überschneiden (Plex datiert nur das Ende einer Wiedergabe: Ihr Start wird anhand der Länge des Titels geschätzt);
- der Zuschauer denselben Namen hat (Groß-/Kleinschreibung wird ignoriert); weichen die Namen ab, werden die Wiedergaben nur zusammengeführt, wenn es keinen anderen Kandidaten gibt.

Zwei Wiedergaben derselben Quelle werden nie zusammengeführt. Die zusammengeführte Wiedergabe übernimmt jedes Feld von der reichhaltigsten Quelle: Tracearr, dann Tautulli, dann Plex, dann Emby und Jellyfin.

Die aktuellen Streams werden auf dieselbe Weise zusammengeführt. Nur Tracearr kann einen **Stream beenden**: Die Schaltfläche erscheint für Konten mit Schreibzugriff auf Tracearr bei einem Stream, den Tracearr sieht.

## Tiefe und Aktualität

Statistiken, Übersicht und Verlauf werden von Hubarr aus dem Verlauf jeder Quelle über die letzten **365 Tage** berechnet, bis zu den letzten **5.000 Wiedergaben pro Quelle** (die Seite weist darauf hin, wenn eine Quelle mehr hat). Der Verlauf jeder Quelle wird in die Datenbank von Hubarr kopiert: Der erste Besuch liest den gesamten Zeitraum, danach werden nur die Wiedergaben seit der letzten angefragt (höchstens einmal pro Minute), und jede Quelle wird einmal täglich im Hintergrund vollständig gelesen, um die dort gelöschten Wiedergaben zu entfernen. Der zusammengeführte Verlauf wird eine Minute lang aufbewahrt. Eine Quelle, die nicht antwortet, behält ihre letzte Kopie; eine, die noch nie geantwortet hat, bleibt bis zum nächsten Lesen außen vor, die Seite nennt sie, und ihre Wiedergaben fehlen in der Zwischenzeit. Tage und Stunden folgen der Zeitzone des Hubarr-Servers (`TZ`).

Emby und Jellyfin führen ohne Plugin keinen Wiedergabeverlauf: Sie speisen die aktuellen Streams, nicht die Statistiken.

## Zugriff

Jeder Tab verwendet nur die Quellen, die das Konto lesen darf. Ein Konto mit der Zugriffsstufe [**Persönlich**](./benutzer.md#zugriffsstufen) auf Plex, Emby oder Jellyfin hat nur seinen Tab **Mein Plex**, **Mein Emby** oder **Mein Jellyfin**, unabhängig von seinem Zugriff auf Tracearr und Tautulli, die diese Server überwachen; andere Tabs führen es zum ersten zurück, den es öffnen kann. **Benutzer** und die Benutzerprofile erfordern **Schreibzugriff**: auf Tracearr für die Profile von Tracearr, auf Plex, Emby oder Jellyfin für den Fortschritt der Benutzer dieses Servers; Links zu einem Profil (Statistiken, Übersicht, Vergleich, Wiedergabedetails) erscheinen nur mit diesem Zugriff. **Vergleich** erfordert nur Lesezugriff auf Tracearr. **Mein BookOrbit** erfordert mindestens die Zugriffsstufe **Persönlich** auf BookOrbit und einen im Profil gespeicherten persönlichen BookOrbit-Schlüssel. Ebenso erfordert **Mein Audiobookshelf** mindestens die Zugriffsstufe **Persönlich** auf Audiobookshelf und einen persönlichen Audiobookshelf-Schlüssel.

## Frühere Adressen

Die früheren Seiten jedes Dienstes führen zum passenden Tab: `/tracearr…`, `/tautulli…`, `/plex…`, `/emby…`, `/jellyfin…` (einschließlich `…/moi` und `…/suivi`), sodass Lesezeichen weiter funktionieren.
