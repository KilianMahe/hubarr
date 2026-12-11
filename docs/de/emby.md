# Emby verbinden

Hubarr liest die Sitzungen deines [Emby](https://emby.media)-Servers: aktuelle Streams, Direct Play oder Transkodierung, Bandbreite aufgeteilt zwischen lokalem Netzwerk und Internet. Sie erscheinen im Aktivitäts-Widget des Dashboards und auf der Seite [Aktivität](./aktivitaet.md), zusammengeführt mit den anderen Quellen.

## Auf der Seite Aktivität

Emby speist den Tab **Aktuelle Wiedergaben** der Seite [Aktivität](./aktivitaet.md): seine Streams (Poster, Titel, Benutzer und Player, Wiedergabemodus, Codecs und Qualität, Fortschritt in Minuten, **42 / 112 min**), zusammengeführt mit denselben, von Tracearr gesehenen Streams, dann seine Zeile **Kürzlich hinzugefügt**: die letzten 16 zu Emby hinzugefügten Filme und Episoden, mit der Angabe, wie lange das her ist; ein Klick öffnet die Schnellansicht, wenn Emby den zugehörigen TMDB-Eintrag kennt (höchstens einmal pro Minute gelesen). Emby führt ohne Plugin keinen Wiedergabeverlauf: Für Statistiken und Verlauf nutze [Tracearr](./tracearr.md) oder [Tautulli](./tautulli.md).

- **Mein Emby** (`/activite/mon-emby`): dein Wiedergabefortschritt, sobald ein Administrator [dein Hubarr-Konto mit einem Emby-Benutzer verknüpft](./benutzer.md#emby-und-jellyfin-benutzer) hat: **Weiterschauen** (mit Fortschrittsbalken) und **Als Nächstes** in Zeilen, dann **Pausierte Serien** in einem Raster (auf dem Handy eine scrollbare Zeile): Serien, die du begonnen, aber nicht beendet hast und die in keiner der beiden Zeilen stehen. Ein Klick öffnet die Schnellansicht. Ohne verknüpftes Konto weist eine Meldung darauf hin. Ein Konto mit der Zugriffsstufe [**Persönlich**](./benutzer.md#zugriffsstufen) hat nur diesen Tab.
- **Benutzer** (Konten mit **Schreib**zugriff auf Emby): ein Abschnitt **Emby** mit einer Karte pro aktivem Emby-Benutzer, seiner letzten Aktivität und dem mit ihm verknüpften Hubarr-Konto; eine Karte öffnet die Seite des Benutzers (`/activite/utilisateurs/emby/…`), aufgebaut wie deine eigene, mit seinen laufenden Titeln und pausierten Serien (erst beim Öffnen der Seite gelesen). Die Liste wird höchstens alle 5 Minuten aktualisiert, die Seite eines Benutzers jede Minute.

## Gesehen

Sobald dein Konto mit einem Emby-Benutzer verknüpft ist, werden die Filme und Episoden, die dieser Benutzer gesehen hat, in ganz Hubarr markiert (Bibliothek, Film- und Serienseiten, Staffeln und Episoden, Kalender, Zeilen des Dashboards), wie bei [Plex](./plex.md#gesehen).

## Dienst konfigurieren

1. Erstelle in Emby einen **API-Schlüssel** (_Dashboard → Advanced → API Keys_).
2. Öffne in Hubarr **Einstellungen → Dienste → Emby** und gib die **URL** (zum Beispiel `http://emby:8096`) und den Schlüssel ein. Das Präfix `/emby` wird ergänzt, falls es fehlt.
3. **Testen** prüft die Verbindung; speichere anschließend.

Poster laufen über Hubarr: Dein Browser kontaktiert Emby nie direkt.
