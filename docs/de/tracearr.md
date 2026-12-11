# Tracearr verbinden

[Tracearr](https://github.com/connorgallopo/Tracearr) verfolgt die Aktivität deiner Plex-, Jellyfin- oder Emby-Server. Hubarr führt seine aktuellen Streams und seinen Verlauf mit denen der anderen Quellen auf der Seite [Aktivität](./aktivitaet.md) zusammen und ergänzt seine Benutzer, deren Profile und deren Vergleich. Die Seite steht jedem Hubarr-Benutzer offen, der Tracearr lesen darf; Benutzer und ihre Profile erfordern **Schreibzugriff** auf Tracearr, und ein Konto mit der Stufe **Persönlich** auf einem Medienserver hat keinen Zugriff auf Tracearr (siehe [Aktivität](./aktivitaet.md#zugriff)).

## Den Dienst konfigurieren

1. Erstelle in Tracearr einen **öffentlichen API-Schlüssel** (er beginnt mit `trr_pub_`).
2. Öffne in Hubarr **Einstellungen → Dienste → Tracearr**, gib die **URL** (zum Beispiel `http://tracearr:3000`) und den Schlüssel ein.
3. **Testen** prüft die Verbindung; speichere.

## Auf der Seite Aktivität

Tracearr speist die zusammengeführten Tabs der Seite [Aktivität](./aktivitaet.md) (Übersicht, aktuelle Wiedergaben, Statistiken, Verlauf) und ist die reichhaltigste Quelle: Sieht es eine Wiedergabe, haben seine Details Vorrang (Player, Qualität, Wiedergabemodus, Bitrate). Außerdem bringt es:

- **Einen Stream beenden**: Bei einem Stream, den Tracearr sieht, erhalten Konten mit Schreibzugriff auf Tracearr in den Details des Streams **Wiedergabe beenden**; nach der Bestätigung beendet Tracearr den Stream und kann dem Zuschauer eine optionale Nachricht anzeigen (bis zu 200 Zeichen).
- **Warnungen**: Der Tab Übersicht zeigt die Anzahl der Tracearr-Warnungen der letzten 7 Tage.
- Tab **Benutzer**: eine Karte pro Tracearr-Benutzer (Initialen, Server, Wiedergaben, letzte Aktivität, Vertrauenswert als farbiger Balken), der zuletzt aktive zuerst, mit einer Namenssuche ab sechs Benutzern. Ein Tippen auf eine Karte öffnet das **Profil** (`/activite/utilisateurs/tracearr/…`): Wiedergaben, gesehene Stunden, Filme und Episoden, letzte Aktivität, Plattformen, meistgesehene Titel und die letzten 50 Wiedergaben. Die öffentliche API von Tracearr kennt keinen Verlauf pro Benutzer, daher decken diese Zahlen die letzten 500 Wiedergaben des Servers ab (das Profil weist darauf hin, wenn der Verlauf länger ist). Die Profiladresse ist ein Hubarr-Token, der bei jedem Neustart erneuert wird: Die Tracearr-ID des Benutzers wird nie an den Browser gesendet.

### Vergleich

Der Tab **Vergleich** reiht die Benutzer über **7 Tage**, **30 Tage**, **1 Jahr** oder **seit Beginn** nach **Wiedergaben** oder nach **Wiedergabezeit**: Summen des Zeitraums (Wiedergaben, Wiedergabezeit, aktive Benutzer), dann eine Zeile pro Benutzer mit einem Balken proportional zum aktivsten, nach Plattform aufgeteilt (die fünf meistgenutzten, der Rest unter **Andere**), ihr Anteil an der Summe, Wiedergabezeit (oder Wiedergaben), Filme und Episoden sowie die Zahlen pro Plattform. Ein Name öffnet das Profil des Benutzers. Die öffentliche API von Tracearr kennt keine Summen pro Benutzer, daher berechnet Hubarr sie aus seiner Kopie des Tracearr-Verlaufs (die letzten 365 Tage, in seiner Datenbank gespeichert und höchstens einmal pro Minute um die neuen Wiedergaben ergänzt, siehe [Aktivität](./aktivitaet.md)); die Seite weist darauf hin, wenn die Kopie vor Beginn des Zeitraums endet. **Seit Beginn** reicht weiter zurück als die Kopie: Hubarr liest den Verlauf aus Tracearr, bis zu den letzten 5.000 Wiedergaben, und behält das Ergebnis 10 Minuten.

Hubarr verwendet die v2-API von Tracearr, wenn verfügbar, und fällt andernfalls auf v1 zurück.

## Gesehen

Hubarr kann die Filme und Episoden markieren, die du gesehen hast, so wie Tracearr sie erfasst. Plex, Emby und Jellyfin können dieselben Markierungen liefern, wenn dein Konto mit ihnen verknüpft ist (siehe [Plex](./plex.md#gesehen)); bei mehreren Quellen gilt ein Titel, der auf einer davon gesehen wurde, als gesehen.

1. Ein Administrator verknüpft dein Hubarr-Konto mit deinem Tracearr-Konto: **Einstellungen → Benutzer**, **Bearbeiten**, **Tracearr-Konto** (siehe [Benutzer](./benutzer.md#tracearr-konto)). Dein **Profil** (Menü unter deinem Avatar) zeigt das verknüpfte Konto in seiner Karte **Tracearr**, die nur erscheint, wenn Tracearr konfiguriert ist.
2. Hubarr importiert deine Wiedergaben im Hintergrund (die Karte zeigt „Wiedergaben werden importiert…“, dann das Datum der letzten Synchronisierung und die Anzahl der Wiedergaben) und aktualisiert sie anschließend alle 15 Minuten.
3. Danach:
   - ein Badge **Gesehen** markiert die Filme, die du gesehen hast, auf ihrer Seite und in der Radarr-Bibliothek (Karten und Liste);
   - Serien zeigen die Anzahl der gesehenen Episoden, zum Beispiel **3/10 gesehen**, auf ihrer Seite und in der Sonarr-Bibliothek; jede Staffel zeigt ihre Anzahl, und jede gesehene Episode ist mit **Gesehen** markiert;
   - im [Kalender](./kalender.md#monat-und-tagesliste) werden Releases, die du bereits gesehen hast, abgedunkelt und mit einem Häkchen versehen;
   - im Dashboard tragen **Angesagt diese Woche** und **Kürzlich zu deiner Bibliothek hinzugefügt** dieselben Badges (bei einer Trend-Serie die Anzahl der gesehenen Episoden);
   - Entdecken zeigt eine Reihe **Für dich empfohlen**, empfohlen anhand deiner letzten Wiedergaben (siehe [Entdecken](./entdecken.md#startseite-und-suche)).

Nur Wiedergaben, die Tracearr als vollständig ansieht, zählen. Specials werden aus der Zählung einer Serie ausgenommen. Ein Tracearr-Konto kann nur mit einem Hubarr-Konto verknüpft werden, sodass niemand sieht, was jemand anderes schaut; die Auswahl von **Keines** hebt die Verknüpfung auf und vergisst die importierten Wiedergaben.

Administratoren finden auf der Karte eine Schaltfläche **Neu synchronisieren**, die den gesamten Verlauf der verknüpften Konten neu importiert (nützlich nach einer Änderung der Bibliothek in Tracearr).

Diese Funktion benötigt die **v2-API** von Tracearr: Nur ihr Verlauf enthält die TMDB-IDs der Filme und filtert Wiedergaben nach Benutzer. Bei einem älteren Tracearr weist die Karte darauf hin. Filme werden über die TMDB-ID zugeordnet, Serien über die TVDB-ID (die von Sonarr) oder die TMDB-ID. Die Wiedergaben werden in der Datenbank von Hubarr gespeichert (Tabelle `tracearr_watch`); die Tracearr-ID deines Kontos wird nie an den Browser gesendet.

## Aktivitätsquelle

Sind sowohl Tautulli als auch Tracearr konfiguriert, wählt **Einstellungen → Anzeige → Aktivitätsquelle** die Quelle, die das Aktivitäts-Widget speist; ein nicht verfügbarer Dienst überlässt der anderen den Vorrang.
