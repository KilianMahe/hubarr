# Kalender

Der Kalender (`/calendrier`, der Tab **Kalender** der [**Startseite**](./erster-start.md#startseite)) führt Film-Releases (Kino, digital, physisch) aller Radarr-Instanzen, Episoden aller Sonarr-Instanzen, Album-Releases aller [Lidarr](./lidarr.md)-Instanzen sowie Buch- und Hörbuch-Releases von [Chaptarr](./chaptarr.md) zusammen, 90 Tage zurück und voraus. Ein Film oder eine Episode, die mehrere Instanzen verfolgen (zum Beispiel 1080p und 4K), erscheint einmal, mit den Instanzen, die sie verfolgen, und dem Status der am weitesten fortgeschrittenen (heruntergeladen vor in Arbeit, fehlend, demnächst).

## Monat und Tagesliste

- Die **Monatskarte** zeigt keine Titel: Jeder Tag hat einen Punkt pro vorhandenem Typ — **gelb** für Filme, **blau** für Episoden, **grün** für Alben, **rosa** für Bücher — und über der Zahl die Beschriftung **Neue Staffel**, wenn an diesem Tag eine Staffel beginnt, auch auf dem Handy. Das Raster bleibt auch bei Hunderten von Releases im Monat lesbar; Screenreader sagen die Anzahlen jedes Tages an. Die heutige Zahl ist hervorgehoben; der ausgewählte Tag ist umrahmt. Eine Legende unter dem Raster benennt die Farben.
- Am Computer sitzt die Monatskarte (höchstens 640 px) links und die Tagesliste füllt die übrige Breite; auf einem schmaleren Bildschirm steht die Liste unter dem Raster.
- Klicke auf einen Tag, um seine Releases in der **Tagesliste** anzuzeigen, auf einem großen Bildschirm rechts, auf dem Handy unter dem Raster: eine Karte pro Release mit einem Balken in der Farbe des Typs, dem Poster, dem Titel, der Release-Art (Kino, digital, physisch) oder dem Episodencode und -titel, der Uhrzeit und der Instanz (alle ihre Instanzen mit ihren Farbmarkierungen, wenn mehrere sie verfolgen; auf dem Handy nur die Markierungen; fahre über einen Namen, um seinen eigenen Status zu sehen) und dem Status rechts. Eine Albumkarte zeigt ihr Cover, ihren Titel und den Künstler; eine Buchkarte zeigt ihr Cover, ihren Titel, den Autor und das Format (Buch oder Hörbuch). Zuerst kommen die Filme, dann die Alben, dann die Bücher, dann die Episoden nach Ausstrahlungszeit, alle aufgelistet. Mehrere Episoden derselben Serie am selben Tag teilen sich eine Karte (Episodenbereich wie `3x01 – 3x04` und Anzahl der Episoden): Klicke darauf, um eine Karte pro Episode aufzuklappen. Die erste Episode einer Staffel ist mit **Staffelpremiere** markiert.
- Releases, die du bereits gesehen hast (Filme und Episoden; eine Serienkarte, sobald alle ihre Episoden gesehen sind), werden abgedunkelt und mit einem Häkchen versehen, wenn dein Konto mit [Tracearr](./tracearr.md#gesehen), [Plex](./plex.md#gesehen), Emby oder Jellyfin verknüpft ist.
- **Heute**, **Zurück** und **Weiter** wechseln zwischen den Monaten. Eine Adresse wie `/calendrier?date=2026-11-25` öffnet direkt einen Tag.
- Ein Klick auf ein Release öffnet seine Kurzansicht; ein Album öffnet seine [Albumseite](./lidarr.md#albumseite), ein Buch seine [Buchseite](./chaptarr.md).

## Filter

- Chips **Alle · Filme · Episoden · Alben · Bücher** oben auf der Seite (**Filme**, wenn du Radarr lesen darfst, **Episoden**, wenn du Sonarr lesen darfst, **Alben**, wenn eine Lidarr-Instanz eingerichtet ist, **Bücher**, wenn du Chaptarr lesen darfst).
- **Filter** öffnet ein Panel mit den **Status**, den **Instanzen** (wenn du mehrere hast, Chaptarr eingeschlossen; ein Release, das mehrere Instanzen verfolgen, zeigt dann den Status der am weitesten fortgeschrittenen unter den gewählten), **Nicht überwachte ausblenden** (ein Schalter, standardmäßig aktiviert) und den **Film-Releases** (Kino, digital, physisch). Die Schaltfläche zeigt die Anzahl der aktiven Filter (**Filter · 1**); **Zurücksetzen** stellt die Standardwerte wieder her. Der Browser merkt sich deine Filter.
- Auf dem Handy öffnet die runde Filter-Schaltfläche neben dem Titel, mit einem Badge, das die aktiven Filter zählt, ein Bottom Sheet mit dem Typ, den Filtern und der iCal-Adresse.

Antwortet eine Instanz nicht, weist ein Banner darauf hin, ohne die anderen zu verbergen. Ein Dienst, den du nicht nutzt (keine aktivierte Instanz), zeigt nie ein Banner.

## Status

Jedes Release zeigt seinen **Download-Status** als Badge mit seiner Beschriftung auf getöntem Hintergrund:

| Farbe  | Status          | Bedeutung                                                                                                                                                                                                                                         |
| ------ | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grün   | Heruntergeladen | Die Datei ist da.                                                                                                                                                                                                                                 |
| Blau   | In Arbeit       | Der Film, die Episode, das Album oder das Buch befindet sich in der Warteschlange der Instanz.                                                                                                                                                    |
| Orange | Fehlend         | Erschienen (oder ausgestrahlt) und überwacht, ohne Datei. Bei einem Film folgt „erschienen“ seiner Mindestverfügbarkeit in Radarr: angekündigt, im Kino oder erschienen (digitales oder physisches Release, sonst 90 Tage nach dem Kino-Release). |
| Blau   | Demnächst       | Überwacht, noch nicht erschienen.                                                                                                                                                                                                                 |
| Grau   | Nicht überwacht | Nicht überwacht und ohne Datei (standardmäßig ausgeblendet).                                                                                                                                                                                      |

## iCal-Abonnement

Die Schaltfläche **iCal** gibt die Adresse des Feeds an: `https://your-hubarr/calendrier.ics`. Füge sie in deiner App als abonnierten Kalender hinzu. Der Feed deckt 30 Tage zurück und 180 Tage voraus ab, Alben und Bücher eingeschlossen; jedes Ereignis behält über die Instanzen hinweg dieselbe Kennung, sodass deine App es aktualisiert, statt es zu duplizieren.

::: warning Sitzung erforderlich
Der Feed erfordert eine Hubarr-Sitzung: Er funktioniert in einem angemeldeten Browser, noch nicht in Apps, die das Sitzungs-Cookie nicht senden.
:::
