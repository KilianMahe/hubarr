# Jellyfin verbinden

Hubarr liest die Sitzungen deines [Jellyfin](https://jellyfin.org)-Servers: aktuelle Streams, Direct Play oder Transkodierung, Bandbreite aufgeteilt zwischen lokalem Netzwerk und Internet. Sie erscheinen im Dashboard-Widget **Jellyfin-Aktivität** und auf der Seite [Aktivität](./aktivitaet.md), zusammengeführt mit den anderen Quellen. Jellyfin 10.9 oder neuer ist erforderlich.

## Auf der Seite Aktivität

Jellyfin speist den Tab **Aktuelle Wiedergaben** der Seite [Aktivität](./aktivitaet.md): seine Streams (Poster, Titel, Benutzer und Player, Wiedergabemodus, Codecs und Qualität, Fortschritt in Minuten, **42 / 112 min**), zusammengeführt mit denselben, von Tracearr gesehenen Streams, dann seine Zeile **Kürzlich hinzugefügt**: die letzten 16 zu Jellyfin hinzugefügten Filme und Episoden, mit der Angabe, wie lange das her ist; ein Klick öffnet die Schnellansicht, wenn Jellyfin den zugehörigen TMDB-Eintrag kennt (höchstens einmal pro Minute gelesen). Jellyfin führt ohne Plugin keinen Wiedergabeverlauf: Für Statistiken und Verlauf nutze [Tracearr](./tracearr.md) oder [Tautulli](./tautulli.md).

- **Mein Jellyfin** (`/activite/mon-jellyfin`): dein Wiedergabefortschritt, sobald ein Administrator [dein Hubarr-Konto mit einem Jellyfin-Benutzer verknüpft](./benutzer.md#emby-und-jellyfin-benutzer) hat: **Weiterschauen** (mit Fortschrittsbalken) und **Als Nächstes** in Zeilen, dann **Pausierte Serien** in einem Raster (auf dem Handy eine scrollbare Zeile): Serien, die du begonnen, aber nicht beendet hast und die in keiner der beiden Zeilen stehen. Ein Klick öffnet die Schnellansicht. Ohne verknüpftes Konto weist eine Meldung darauf hin. Ein Konto mit der Zugriffsstufe [**Persönlich**](./benutzer.md#zugriffsstufen) hat nur diesen Tab.
- **Benutzer** (Konten mit **Schreib**zugriff auf Jellyfin): ein Abschnitt **Jellyfin** mit einer Karte pro aktivem Jellyfin-Benutzer, seiner letzten Aktivität und dem mit ihm verknüpften Hubarr-Konto; eine Karte öffnet die Seite des Benutzers (`/activite/utilisateurs/jellyfin/…`), aufgebaut wie deine eigene, mit seinen laufenden Titeln und pausierten Serien (erst beim Öffnen der Seite gelesen). Die Liste wird höchstens alle 5 Minuten aktualisiert, die Seite eines Benutzers jede Minute.

Deine laufenden Titel erscheinen auch im Dashboard-Widget **Weiterschauen**, in einer Jellyfin-Zeile. Jellyfin-Bibliotheken werden von den [Verwaisten Dateien](./verwaiste-dateien.md) geprüft, wie Plex und Emby.

## Gesehen

Sobald dein Konto mit einem Jellyfin-Benutzer verknüpft ist, werden die Filme und Episoden, die dieser Benutzer gesehen hat, in ganz Hubarr markiert (Bibliothek, Film- und Serienseiten, Staffeln und Episoden, Kalender, Zeilen des Dashboards), wie bei [Plex](./plex.md#gesehen).

## Dienst konfigurieren

1. Erstelle in Jellyfin einen **API-Schlüssel** (_Dashboard → API Keys_).
2. Öffne in Hubarr **Einstellungen → Dienste → Jellyfin** und gib die **URL** (zum Beispiel `http://jellyfin:8096`, mit dem Basispfad, falls Jellyfin einen hat) und den Schlüssel ein.
3. **Testen** prüft die Verbindung; speichere anschließend.

Hubarr sendet den Schlüssel im Header `Authorization: MediaBrowser Token="…"`, den jedes Jellyfin akzeptiert; der veraltete Header `X-Emby-Token` wird nicht verwendet. Poster laufen über Hubarr: Dein Browser kontaktiert Jellyfin nie direkt.
