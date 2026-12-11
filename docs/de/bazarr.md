# Bazarr verbinden

Hubarr steuert [Bazarr](https://www.bazarr.media): fehlende Untertitel für Filme und Episoden, Suche und Download bei den Anbietern, automatische Suche, Verlauf und Untertitel-Badges in den Radarr- und Sonarr-Bibliotheken. Diese Ansichten sind Administratoren vorbehalten.

## Dienst konfigurieren

1. Kopiere in Bazarr den **API-Schlüssel** (_Einstellungen → Allgemein → Sicherheit_).
2. Öffne in Hubarr **Einstellungen → Dienste → Bazarr**, gib die **URL** (zum Beispiel `http://bazarr:6767`) und den API-Schlüssel ein.
3. **Testen** prüft die Verbindung; dann speichern.

## Seiten

- **Gesucht**: Filme und Episoden ohne Untertitel, aktivierte Anbieter und die Einträge, denen die meisten Untertitel fehlen, mit **Automatische Suche**.
- **Filme** und **Serien**: die gesamte Bazarr-Bibliothek, mit Titelsuche, Filtern (vollständig, fehlend, nicht verfolgt), fehlender Sprache und Sortierung. Ein Film öffnet die **Untertitelsuche**; eine Serie öffnet ihre Episodenliste.
- **Serienepisoden**: Staffel, Episode, Titel, Audiosprachen und Status; **Suche** bei einer Episode ohne Untertitel.
- **Verlauf**: für Filme und Episoden heruntergeladene Untertitel.

**Filme** und **Serien** sehen aus wie die Radarr-Bibliothek: Suchfeld, Filter als Pill-Chips, Sprache und Sortierung rechts, Poster mit ihrem Status-Badge (auf dem Handy zwei Spalten). Episoden und Verlauf sind auf dem Computer Tabellen in einer abgerundeten Karte und auf dem Handy eine Zeile pro Eintrag. Die **Untertitelsuche** füllt auf dem Handy den Bildschirm aus, ein Ergebnis pro Zeile.

Die **Untertitelsuche** listet die Ergebnisse der Anbieter (Sprache, hörgeschädigt, erzwungen, Score, Release, Uploader); **Herunterladen** installiert den gewählten Untertitel.

## Badges in den Bibliotheken

Poster in den Radarr- und Sonarr-Bibliotheken tragen ein Badge: „Fehlend n“ (ein Film öffnet die Untertitelsuche, eine Serie führt zu ihren Episoden in Bazarr) oder „Untertitel“, wenn alles vorhanden ist. Ein Administrator kann diese Badges mit **Untertitel-Badges in Bibliotheken** (**Einstellungen → Anzeige**) ausblenden.

## Untertitel auf Detailseiten

Detailseiten zeigen die Untertitelsprachen immer an, ohne die Seite zu verlassen:

- **Film**: vorhandene Sprachen in Grün, fehlende orange umrandet („HI“ für hörgeschädigt, „F“ für erzwungen), und **Suche** öffnet die Untertitelsuche.
- **Serie**: Jede Episode der geöffneten Staffel zeigt unter ihrem Titel ihre vorhandenen und fehlenden Sprachen; eine Episode mit fehlender Sprache erhält eine **Untertitel**-Schaltfläche, die die Suche für diese Episode öffnet.

Die Suche steht jedem Konto offen, das Bazarr lesen darf; **Herunterladen** erfordert Schreibzugriff auf Bazarr.

Bazarr kennt nur eine Radarr- und eine Sonarr-Instanz: Badges erscheinen nur, wenn in Hubarr genau eine Instanz des Dienstes aktiviert ist.

## Daten laden

Hubarr speichert die Daten von Bazarr zwischen und aktualisiert sie im Hintergrund, sodass Badges und Seiten nie ausgebremst werden. Direkt nach einem Start meldet die Seite, dass die Daten geladen werden, und lädt sich selbst neu; kommen sie nicht an, erzwingt **Erneut versuchen** das Laden. Ein aus Hubarr heruntergeladener Untertitel erscheint sofort; eine in Bazarr vorgenommene Änderung erscheint innerhalb von etwa einer Minute.

## Fehlerbehebung

- **„Bazarr antwortet nicht“**: Die URL ist vom Hubarr-Container aus nicht erreichbar, oder Bazarr ist gestoppt.
- **Kein Badge**: Bazarr verfolgt den Eintrag nicht (kein Sprachprofil), oder mehrere Radarr-/Sonarr-Instanzen sind aktiviert.
- **Download abgelehnt**: Der Anbieter hat abgelehnt (Kontingent erreicht, abgelaufenes Ergebnis); suche erneut.
