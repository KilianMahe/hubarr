# Wochenbericht

Der Wochenbericht (`/resume-semaine`, **Wochenbericht** im Seitenmenü, auf dem Smartphone auf der Seite **Mehr**) fasst die letzten sieben Tage zusammen: was in deinen Bibliotheken angekommen ist und was am meisten gesehen wurde. Er steht jedem Konto offen und zeigt nur die Dienste und Instanzen, die das Konto lesen darf; der Eintrag erscheint, sobald eines von Radarr, Sonarr, Lidarr, Chaptarr, Tracearr, Tautulli oder Plex eingerichtet ist.

## Importe der Woche

Die Kacheln oben zählen die in der Woche importierten **Filme**, **Episoden**, **Alben** und **Bücher**, dann folgt eine Poster-Reihe pro Art:

- **Filme**: die Filme, die Radarr aus einem Download importiert hat, auf allen Instanzen;
- **Serien**: die Serien, die neue Episoden erhalten haben, mit der Anzahl der importierten Episoden (eine neue Episode einer Serie, der du bereits folgst, zählt mit);
- **Alben**: die Alben, für die Lidarr Titel importiert hat, mit dem Künstler;
- **Bücher**: die Bücher und Hörbücher, die Chaptarr importiert hat, mit dem Autor.

Hubarr liest den Importverlauf jeder Instanz (Radarr und Sonarr _download imported_, Lidarr _track file imported_, Chaptarr _book file imported_): Ein Titel, der nur zu einer Bibliothek hinzugefügt wurde und noch keine Datei hat, zählt nicht. Ein Film oder eine Serie öffnet ihren Schnellblick; ein Album seine [Albumseite](./lidarr.md#albumseite), ein Buch seine [Buchseite](./chaptarr.md). Wenn eine Instanz nicht antwortet, nennt ein Banner sie, und der Rest des Abschnitts bleibt erhalten. Jede Reihe zeigt bis zu 24 Titel, die neuesten zuerst; die Kachel zählt alle.

## Am meisten gesehen

Wiedergabezeit, Wiedergaben und die fünf meistgesehenen Filme und Serien der letzten sieben Tage, aus einer einzigen Quelle, damit eine Wiedergabe nie doppelt gezählt wird: [Tracearr](./tracearr.md), sonst [Tautulli](./tautulli.md), sonst [Plex](./plex.md) (sein eigener Wiedergabeverlauf). Die Seite nennt die verwendete Quelle. Zuschauer und Clients werden hier nicht angezeigt, da jedes Konto die Seite öffnen kann.

## Auf der Startseite

Das Widget **Wochenrückblick** (**Widget hinzufügen** auf der [Startseite](./dashboard.md#zusatzliche-widgets)) fasst den Bericht zusammen: Importe und gesehene Stunden, die Kacheln, dann je nach Größe die Poster der Importe der Woche.

## Wöchentliche Benachrichtigung

Administratoren erhalten den Bericht als Benachrichtigung **Wochenbericht**: Hake sie unter **Ereignisse** eines Kanals an (standardmäßig aus) oder unter **Profil → Benachrichtigungen** für Browser-Benachrichtigungen. Sie sendet die Anzahl der importierten Filme, Episoden, Alben und Bücher sowie den meistgesehenen Titel und öffnet beim Klick die Seite.

Tag und Uhrzeit werden in der Karte **Wochenbericht** unter **Einstellungen → Benachrichtigungen** festgelegt (standardmäßig Montag, 9:00 Uhr, in der Zeitzone des Hubarr-Servers, `TZ`); die Karte zeigt den nächsten Versand. Wird Hubarr weniger als sechs Stunden nach der Uhrzeit des Berichts neu gestartet, wird der Bericht beim Start gesendet; für dieselbe Woche wird er nie zweimal gesendet. Ohne Kanal oder Gerät, die ihn angehakt haben, berechnet Hubarr ihn nicht.
