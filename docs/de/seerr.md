# Seerr verbinden

Hubarr verwaltet [Seerr](https://github.com/Fallenbagel/jellyseerr) (früher Jellyseerr / Overseerr): Benutzeranfragen, Konten und Berechtigungen, Einstellungen, Radarr- und Sonarr-Server, Jobs, Cache und Protokolle. Diese Bildschirme sind Administratoren vorbehalten. Benutzer mit der Stufe **Anfragen** können [Titel über Entdecken anfragen](./entdecken.md#mit-seerr-anfragen), als ihr eigener Seerr-Benutzer; ihre Anfrageseite listet nur ihre eigenen Anfragen auf (die ihres Seerr-Benutzers), und ihr Button **Neue Anfrage** öffnet Entdecken.

## Dienst konfigurieren

1. Kopiere in Seerr den **API-Schlüssel** (_Settings → General → API Key_).
2. Öffne in Hubarr **Einstellungen → Dienste → Seerr**, gib die **URL** (zum Beispiel `http://seerr:5055`) und den Schlüssel ein.
3. **Testen** prüft die Verbindung; speichere.

## Anfragen

Im Menü öffnet **Anfragen** die Seerr-Anfragen. Wird auch [BookOrbit](./bookorbit.md#buchanfragen) angezeigt, ist **Anfragen** eine Gruppe mit einer Zeile **Seerr** und einer Zeile **BookOrbit**, und ein Auswahlfeld anstelle von **Seerr** unter dem Seitentitel wechselt zu den Buchanfragen (auf dem Smartphone unter dem Titel).

Die Seite öffnet sich bei den **Ausstehenden** Anfragen, die neuesten zuerst. Status-Tabs mit ihren Zahlen (Chips auf dem Smartphone), Typ (Filme oder Serien) und Sortierung (Anfrage- oder Änderungsdatum) bleiben in der Seitenadresse erhalten, dazu ein Feld, das die Seite nach Titel oder Anfragendem filtert. Jede Zeile zeigt das Poster, den Titel, den Typ, das Jahr (und **in 4K angefragt**), den Anfragenden und wie lange es her ist. Eine ausstehende Anfrage hat eine einzige Auswahl **Ziel**, **● Server · Profil**, die die Profile jedes in Seerr eingerichteten Radarr- oder Sonarr-Servers auflistet: Sie ist mit dem Server der Anfrage oder dem Standardserver vorausgefüllt (dem 4K-Server bei einer 4K-Anfrage); eine andere Wahl wird vor **Genehmigen** gespeichert (der Stammordner folgt dem Server). **Ablehnen** steht daneben, und **Alle genehmigen (N)** genehmigt jede angezeigte ausstehende Anfrage, jeweils mit ihrem Ziel; auf dem Smartphone steht es in einem Banner **N Anfragen zu prüfen** über der Liste. Auf einem Computer zeigen andere Anfragen ihren Status als farbiges Badge (verfügbar, in Bearbeitung, teilweise verfügbar …); auf dem Smartphone als Punkt und Beschriftung. Das Menü **⋯** **bearbeitet** eine Anfrage (Qualitätsprofil, Stammordner, Radarr- oder Sonarr-Tags, Anfragender, Staffeln), **wiederholt** eine genehmigte und **löscht** jede Anfrage. Auf einem Computer öffnet **Benutzer** die Kontoliste.

## Benutzer

Eine Zeile pro Benutzer in einer abgerundeten Karte, mit der Anzahl der Benutzer neben dem Titel: Initialen, Name, Rollen-Badge, E-Mail, Anzahl der Anfragen und Registrierungsdatum (ab sechs Benutzern erscheint ein Suchfeld); ein Klick auf die Zeile oder den Namen öffnet die Seite des Benutzers, und der Papierkorb löscht das Konto nach Bestätigung. **Benutzer erstellen** (lokal), **Aus Jellyfin importieren** (es werden nur noch nicht importierte Konten angeboten; beide befinden sich auf dem Smartphone im Menü **⋮**). Die Seite eines Benutzers vereint, als Karten mit Einstellungszeilen, seine Einstellungen (Profil, Regionen und Sprachen, Kontingente: Limit und Tage nebeneinander), Passwort (mindestens 8 Zeichen), **Berechtigungen** (abhängige Berechtigungen sind wie in Seerr ausgegraut; 4K-Berechtigungen erscheinen nur, wenn ein 4K-Server existiert), Benachrichtigungen und Anfragen (eine pro Zeile mit Status-Badge); **Benutzer** über den Tabs führt zurück zur Liste, und jedes Formular hat einen Button **Abbrechen**, der die gespeicherten Werte wiederherstellt. Das Besitzerkonto wird nie von Hubarr aus geändert, und ein Administratorkonto kann nicht gelöscht werden.

## Einstellungen

Die Einstellungs- und Systemseiten von Seerr öffnen sich über **Einstellungen → Dienste → Seerr**, Button **Einstellungen**; ein Button **Zurück zu den Einstellungen** führt zurück, und zwei Tab-Reihen (Einstellungen, System, dann ihre Seiten) wechseln zwischen den Seiten.

- **Allgemein** und **Standardbenutzer**: Anwendungsname und URL, Regionen und Sprachen, Filter, teilweise Anfragen; Anmeldemodi, Standardkontingente und -berechtigungen.
- **Jellyfin**: schreibgeschützte Einstellungen und **manueller Bibliotheksscan**.
- **Dienste**: Radarr- und Sonarr-Server (hinzufügen, testen, bearbeiten, löschen) und Überschreibungsregeln.
- **Jobs & Cache**, **Protokolle**, **Über**, **Updates** (auf GitHub veröffentlichte Release Notes).

Einstellungsseiten sind Karten mit Einstellungszeilen (Titel links, Feld oder Schalter rechts), mit den Speichern-Buttons rechts unter den Karten; Server und Regeln werden eine pro Zeile mit den Badges **Standard** und **4K** aufgelistet; Jobs, Cache und Protokolle sind Tabellen in einer abgerundeten Karte, auf dem Smartphone ein Element pro Zeile.

API-Schlüssel (die von Seerr, Jellyfin und der Radarr-/Sonarr-Server) werden nie angezeigt: Das Feld zeigt `********`, und bleibt es unverändert, wird der gespeicherte Schlüssel beibehalten.
