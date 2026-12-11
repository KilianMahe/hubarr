# Tautulli verbinden

Hubarr liest die Aktivität deines Plex-Servers über [Tautulli](https://tautulli.com): Die aktuellen Streams und der Verlauf speisen die Seite [Aktivität](./aktivitaet.md) zusammen mit denen der anderen Quellen, und die detaillierten Statistiken, Diagramme, Bibliotheken und Benutzer haben einen eigenen Tab **Tautulli**. Offen für jeden Hubarr-Benutzer, der Tautulli lesen darf, es sei denn, das Konto hat die Stufe **Persönlich** auf einem Medienserver (siehe [Aktivität](./aktivitaet.md#zugriff)).

## Dienst konfigurieren

1. Kopiere in Tautulli den **API-Schlüssel** (_Settings → Web Interface → API_).
2. Öffne in Hubarr **Einstellungen → Dienste → Tautulli** und gib die **URL** (zum Beispiel `http://tautulli:8181`) und den API-Schlüssel ein.
3. **Testen** prüft die Verbindung; speichere anschließend.

## Der Tab Tautulli

Tautulli speist die zusammengeführten Tabs der Seite [Aktivität](./aktivitaet.md) (Übersicht, aktuelle Wiedergaben, Statistiken, Verlauf): Eine von ihm erfasste Wiedergabe wird mit derselben, von Tracearr oder Plex gesehenen Wiedergabe zusammengeführt. Der aus Tautulli gelesene Name seines Servers ist der, den der Serverfilter verwendet. Der eigene Tab **Tautulli** (`/activite/tautulli`) behält, was nur Tautulli liefert:

- **Filter**: Zeitraum (7, 30 oder 90 Tage), Metrik (Anzahl der Wiedergaben oder Dauer) und Benutzer; sie gelten für Statistiken und Diagramme.
- **Statistiken**: vier Kacheln (meistgesehener Film, meistgesehene Serie, aktivster Benutzer, Spitze gleichzeitiger Streams mit Tag und Uhrzeit der Spitze) und das Diagramm **Wiedergaben nach Wochentag**, Filme in der Akzentfarbe und Serien in Orange; unter **Details** die meistgesehenen und beliebtesten Filme und Serien, die aktivsten Benutzer und Plattformen, die meisten gleichzeitigen Streams.
- **Diagramme**: Wiedergaben im Zeitverlauf (nach Medien- oder Stream-Typ), nach Uhrzeit, nach Plattform, nach Quelle und Stream-Auflösung, nach Benutzer sowie gleichzeitige Streams. Jedes Diagramm hat eine Wertskala; fahre über einen Balken (oder tippe ihn an), um seine Werte pro Serie und ihre Summe zu sehen.
- **Verlauf**: 25 Wiedergaben, dann **Mehr laden**; eine Wiedergabe öffnet die Details des Titels (Zusammenfassung, Genres, Regisseure, Besetzung, Dateidetails). Danach **Bibliotheken** und **Benutzer**.

Poster laufen über Hubarr: Dein Browser kontaktiert Tautulli oder Plex nie direkt.

## Fehlerbehebung

- **„Tautulli is unreachable“**: Die URL ist vom Hubarr-Container aus nicht erreichbar.
- **„Invalid Tautulli API key“**: Kopiere den API-Schlüssel von Tautulli erneut.
