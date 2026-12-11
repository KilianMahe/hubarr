# Mobile App (PWA)

Hubarr ist eine **Progressive Web App**: Installiere sie auf dem Startbildschirm eines Smartphones, Tablets oder Computers, und sie öffnet sich danach im Vollbild, ohne Adressleiste, wie eine native App.

## Voraussetzungen

Für die Installation ist eine **HTTPS**-Verbindung nötig (siehe [Reverse Proxy](./reverse-proxy.md)). Unter `http://192.168.x.x:7070` funktioniert die App weiterhin im Browser, lässt sich aber nicht installieren.

## Installieren

- **Android (Chrome, Edge)**: Menü ⋮ → **App installieren** (oder **Zum Startbildschirm hinzufügen**).
- **iPhone und iPad (Safari)**: Teilen-Symbol → **Zum Home-Bildschirm**.
- **Desktop (Chrome, Edge)**: Installationssymbol rechts in der Adressleiste.

## Was offline gespeichert bleibt

Der Service Worker behält die **Hülle** der Anwendung (Seite, Skripte, Stile, Symbole) für einen schnellen Start. Eine neue Hubarr-Version wird beim nächsten Start übernommen.

## Benachrichtigungen

Die installierte App (oder der Browser) kann Hubarr-Benachrichtigungen auch bei geschlossener App anzeigen: Aktiviere sie unter **Profil → Benachrichtigungen**. Auf iPhone und iPad funktioniert das nur über die App, die zum Home-Bildschirm hinzugefügt wurde. Siehe [Benachrichtigungen](./benachrichtigungen.md#browser-benachrichtigungen-web-push).

## Sofortige Anzeige beim Wiederöffnen

Der Browser behält außerdem 24 Stunden lang, was du zuletzt im Dashboard, unter Entdecken, im Kalender, in den Bibliotheken sowie auf den Film- und Serienseiten gesehen hast. Wenn du Hubarr neu lädst oder wieder öffnest, zeigen diese Bildschirme sofort diesen Inhalt und aktualisieren ihn dann: Eine dünne Linie am oberen Bildschirmrand zeigt an, dass die Aktualisierung läuft.

- Protokolle, Einstellungen, dein Profil, die Aktivität und die Download-Warteschlangen werden nie gespeichert: Sie kommen immer direkt von deinen Diensten.
- Diese Kopie gehört zu deinem Konto und zur Hubarr-Version: Sie wird gelöscht, wenn du dich abmeldest, wenn deine Sitzung endet, wenn sich ein anderes Konto anmeldet und wenn Hubarr aktualisiert wird.
- Ohne Netzwerk öffnet sich die App mit diesem Inhalt, kann ihn aber nicht aktualisieren.

## Gesten auf dem Handy

Die Gesten für Mobilgeräte (Dock, langer Druck zum Auswählen, Ziehen zum Aktualisieren …) sind unter [Erster Start](./erster-start.md#auf-dem-smartphone) beschrieben.
