# Plex verbinden

Hubarr spricht direkt mit deinem [Plex Media Server](https://www.plex.tv): Seine aktuellen Streams und der Wiedergabeverlauf speisen die Seite [Aktivität](./aktivitaet.md), zusammengeführt mit den anderen Quellen, und Film- und Serienseiten erhalten einen Link **In Plex öffnen**. Plex allein genügt für das, was gerade läuft, und für Statistiken aus seinem Verlauf; Tautulli oder Tracearr ergänzen, was dem Verlauf fehlt (Plattformen, Wiedergabemodus, gleichzeitige Streams).

## Auf der Seite Aktivität

Plex speist die zusammengeführten Tabs der Seite [Aktivität](./aktivitaet.md) (Zusammenfassung, aktuelle Wiedergaben, Statistiken, Verlauf), für jedes Konto, das Plex lesen kann. Der Name seines Servers ist der, den der Serverfilter verwendet.

- **Aktuelle Wiedergaben**: die Streams von Plex, zusammengeführt mit denselben Streams, die Tracearr oder Tautulli sehen, dann seine Reihe **Zuletzt hinzugefügt** (die letzten 16 Filme, Episoden und Staffeln, Musik und Fotos ausgenommen; ein Klick öffnet die Kurzansicht, wenn Plex den TMDB-Eintrag kennt; höchstens einmal pro Minute gelesen) und seine **Bibliotheken** (Anzahl der Elemente und, bei Serienbibliotheken, der Episoden; alle 5 Minuten aktualisiert).

### Mein Plex

**Mein Plex** (`/activite/mon-plex`) zeigt deinen Wiedergabefortschritt, wenn dein Hubarr-Konto mit einem [Plex-Konto verknüpft](./benutzer.md#plex-konten) ist, das Zugriff auf den Server hat: **Weiterschauen** (Filme und Episoden, die du begonnen hast, mit Fortschrittsbalken) und **Als Nächstes** (die nächsten Episoden der Serien, die du schaust) in Reihen, dann **Pausierte Serien** in einem Raster (auf dem Smartphone eine scrollbare Reihe): Serien, die du begonnen, aber nicht beendet hast und die in keiner der beiden Reihen stehen (Plex hält eine Serie in **Als Nächstes**, solange du sie schaust, standardmäßig 16 Wochen). Ein Klick öffnet ihre Kurzansicht. Ohne verknüpftes Konto weist eine Meldung darauf hin. Ein Konto mit der Zugriffsstufe [**Persönlich**](./benutzer.md#zugriffsstufen) hat nur diesen Tab.

### Benutzer

Im Tab **Benutzer** (Konten mit Zugriff **Schreiben** auf Plex) zeigt ein Abschnitt **Plex** Wiedergaben, Wiedergabezeit und Zuschauer der letzten 30 Tage, dann eine Karte pro Plex-Benutzer (den Besitzer und die Benutzer, mit denen der Server geteilt ist) mit ihren Wiedergaben und ihrer Wiedergabezeit über 30 Tage, ihrer letzten Aktivität (ihrer letzten Wiedergabe im Verlauf) und dem in Hubarr verknüpften Konto. Die Liste bleibt schlank: Der Fortschritt eines Benutzers wird erst gelesen, wenn seine Seite geöffnet wird. Eine Karte öffnet die Seite des Benutzers (`/activite/utilisateurs/plex/…`), aufgebaut wie deine eigene: dieselben Zahlen mit seinen laufenden Titeln und pausierten Serien, dann sein **Weiterschauen**, **Als Nächstes** und **Pausierte Serien**. Die Liste wird höchstens alle 5 Minuten aktualisiert, die Seite eines Benutzers jede Minute.

### Was der Verlauf liefert

Der Wiedergabeverlauf von Plex (Filme und Episoden; Musik ausgenommen) wird für die letzten 365 Tage gelesen, bis zu den letzten 5.000 Wiedergaben, und in die Datenbank von Hubarr kopiert: Danach werden nur noch neue Wiedergaben gelesen, und der Verlauf wird einmal täglich vollständig gelesen (siehe [Aktivität](./aktivitaet.md)). Die Länge jedes Titels wird einmal gelesen, wenn seine Wiedergabe kopiert wird, und bleibt so bekannt, nachdem der Titel Plex verlassen hat. Plex zeichnet weder auf, wie lange eine Wiedergabe dauerte, noch die Plattform oder den Wiedergabemodus: Die Wiedergabezeit wird aus der Länge jedes gesehenen Titels geschätzt und der Beginn einer Wiedergabe aus ihrem Ende und dieser Länge. Wenn Tracearr oder Tautulli die Wiedergabe ebenfalls gesehen haben, gelten deren Zahlen. Tage und Stunden folgen der Zeitzone des Hubarr-Servers (`TZ`).

### Wie Hubarr den Fortschritt jedes Benutzers liest

Plex liefert nur den Fortschritt des Kontos, dessen Token verwendet wird. Hubarr verwendet für den Besitzer das Dienst-Token und für die Benutzer, mit denen der Server geteilt ist, das Token, das plex.tv dem Serverbesitzer für jeden von ihnen gibt (genauso wie Tautulli). Diese Tokens bleiben im Speicher von Hubarr, werden alle 15 Minuten neu gelesen und erreichen nie den Browser. Daher muss der Dienst mit dem Token des **Besitzers** konfiguriert sein. Von Plex Home verwaltete Benutzer ohne plex.tv-Konto werden nicht aufgeführt.

## In Plex öffnen

Auf einer Film- oder Serienseite (Radarr, Sonarr) öffnet ein Link **Plex** neben IMDb und TMDB den Titel in der Plex-Web-App (`app.plex.tv`), wenn er in einer deiner Plex-Bibliotheken ist. Hubarr ordnet Titel anhand ihrer TMDB-, TVDB- oder IMDb-Kennung zu, aus einem Index deiner Film- und Serienbibliotheken, der höchstens alle 15 Minuten gelesen wird: Ein gerade zu Plex hinzugefügter Titel braucht möglicherweise einige Minuten, bis er seinen Link erhält. Der Link wird nur Konten angezeigt, die Plex lesen dürfen.

## Gesehen

Filme und Episoden, die du auf Plex gesehen hast, werden in ganz Hubarr markiert, wie bei [Tracearr](./tracearr.md#gesehen), sobald dein Hubarr-Konto mit einem [Plex-Konto verknüpft](./benutzer.md#plex-konten) ist, das Zugriff auf den Server hat, und dein Konto **Mein Plex** öffnen kann (Zugriff **Lesen** oder **Persönlich**):

- ein Badge **Gesehen** auf Filmen, auf ihrer Seite und in der Radarr-Bibliothek (Karten und Liste);
- die Anzahl der gesehenen Episoden bei Serien (zum Beispiel **7/10 gesehen**), auf ihrer Seite und in der Sonarr-Bibliothek, pro Staffel, und eine Markierung **Gesehen** bei jeder Episode;
- im [Kalender](./kalender.md#monat-und-tagesliste) werden Veröffentlichungen, die du bereits gesehen hast, abgedunkelt dargestellt, mit einem Häkchen;
- dieselben Badges in den Dashboard-Reihen **Angesagt diese Woche** und **Kürzlich zu deiner Bibliothek hinzugefügt**.

Plex wird mit deinem eigenen Token für den Server gelesen (dem des Besitzers oder dem, das plex.tv für eine Freigabe gibt), es handelt sich also nur um deine Wiedergaben. [Emby](./emby.md) und [Jellyfin](./jellyfin.md) funktionieren genauso mit dem Benutzer, den ein Administrator mit deinem Konto verknüpft hat. Bei mehreren Quellen (Tracearr, Plex, Emby, Jellyfin) gilt ein Titel, der auf einer davon gesehen wurde, als gesehen. Filme werden über die TMDB-ID zugeordnet, Serien über die TVDB- oder TMDB-ID: Ein Titel, den der Medienserver nur unter einer anderen ID kennt, wird nicht markiert. Die Liste jedes Servers wird 5 Minuten pro Konto gespeichert; ein Server, der nicht antwortet, bleibt bis zum nächsten Lesen außen vor, ohne die anderen Quellen zu verdecken. Hubarr liest diesen Status nur: Es markiert nie einen Titel auf dem Server als gesehen oder nicht gesehen.

## Automatische Sprachen

Die Audiospur und die Untertitel, die ein Benutzer bei einer Episode wählt, können für jeden Plex-Benutzer auf die anderen Episoden der Serie übertragen werden. Siehe [Automatische Sprachen](./automatische-sprachen.md).

## Metadaten neuer Einträge

Ein früh zu Plex hinzugefügtes Element, bevor seine Metadaten veröffentlicht sind, behält einen Titel „TBA“, eine leere Zusammenfassung oder kein Vorschaubild, bis jemand es von Hand aktualisiert. Die geplante Aufgabe **Metadaten neuer Plex-Einträge** (**Einstellungen → Automatisierung → Aufgaben**, standardmäßig deaktiviert, nach dem Aktivieren täglich um Mitternacht) aktualisiert die Metadaten jedes Films und jeder Episode, die seit ihrem letzten erfolgreichen Lauf zu Plex hinzugefügt wurden: nur die Episode, nicht ihre Staffel oder Serie, eines nach dem anderen, um Plex nicht zu belasten. Der erste Lauf deckt die letzten 24 Stunden ab, und ein Lauf geht nie mehr als 7 Tage zurück. Wenn Plex nicht antwortet, wird der Lauf als fehlgeschlagen angezeigt, und der nächste beginnt wieder am selben Punkt. Die Aufgabe arbeitet im Stillen: Sie schreibt ins Serverprotokoll und sendet keine Benachrichtigung; **Jetzt ausführen** zeigt die Anzahl der aktualisierten Elemente.

## Episoden, die noch TBA sind

Eine Episode, die nach den 7 Tagen, die die obige Aufgabe abdeckt, noch „TBA“ ist, wird nie wieder aufgegriffen. Die geplante Aufgabe **Plex-Episoden mit Titel TBA** (**Einstellungen → Automatisierung → Aufgaben**, standardmäßig deaktiviert, nach dem Aktivieren jeden Montag um 03:00) geht jede Episode der Plex-Serienbibliotheken durch, unabhängig von ihrem Ausstrahlungsdatum, und aktualisiert die Metadaten jeder Episode, deren Titel noch „TBA“ oder „TBD“ ist (Groß-/Kleinschreibung und Leerzeichen werden ignoriert): nur die Episode, eine nach der anderen, um Plex nicht zu belasten. Die Standardtitel von Plex („Episode 5“) zählen nicht. Die Aufgabe arbeitet im Stillen: Sie schreibt ins Serverprotokoll und sendet keine Benachrichtigung; **Jetzt ausführen** zeigt die Anzahl der aktualisierten Episoden.

## Dienst konfigurieren

### Mit deinem Plex-Konto

1. Öffne in Hubarr **Einstellungen → Dienste → Plex** und klicke auf **Mit Plex anmelden**. Ein Plex-Fenster öffnet sich: Melde dich mit dem Konto an, das den Server **besitzt**, und autorisiere Hubarr.
2. Hubarr listet die Server auf, die dieses Konto besitzt (Server, die nur mit ihm geteilt sind, bleiben außen vor: Ihr Token gibt weder Zugriff auf den Verlauf noch auf Streams oder Benutzer). Wähle den Server, dann eine seiner Adressen: zuerst lokal, dann remote; das Plex-Relay ist gekennzeichnet, da es die Bandbreite begrenzt.
3. **Diesen Server verwenden** füllt URL und Token aus und führt den Test durch; speichere.

Hubarr behält nur das Token des Servers, nie das deines Plex-Kontos. Es erscheint in Plex unter **Autorisierte Geräte**: Wenn du Hubarr dort entfernst oder Plex das Token ablehnt, fordert dich die Seite **Aktivität** auf, dich in den Einstellungen erneut mit Plex anzumelden. Die Anmeldung bei Hubarr mit Plex ersetzt nie das Dienst-Token.

### Von Hand

1. Finde dein **Plex-Token** (`X-Plex-Token`): Öffne in Plex Web das Menü eines beliebigen Elements, **Info abrufen → XML anzeigen**; die Adresse der sich öffnenden Seite endet mit `X-Plex-Token=…`. Verwende das Token des Serverbesitzers: Versionsupdates werden nur dem Besitzer gemeldet.
2. Öffne in Hubarr **Einstellungen → Dienste → Plex**, gib die **URL** des Servers (zum Beispiel `http://plex:32400`) und das Token ein.
3. **Testen** prüft die Verbindung; speichere.

Sobald Plex konfiguriert ist, kannst du auch [seine Benutzer importieren und ihnen die Anmeldung mit Plex erlauben](./benutzer.md#plex-konten).

Plex ist Teil des [Monitorings](./monitoring.md): Status, Latenz, Version und das vom Server angebotene Update.

Poster laufen über Hubarr und das Token bleibt auf dem Server: Dein Browser kontaktiert deinen Plex-Server nie direkt.
