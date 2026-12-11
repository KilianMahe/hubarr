# NZBGet verbinden

Hubarr steuert [NZBGet](https://nzbget.com) über seine JSON-RPC-API, mit derselben Seite wie bei SABnzbd. Diese Bildschirme sind Administratoren vorbehalten.

## Dienst konfigurieren

1. Notiere in NZBGet Benutzername und Passwort der Steuerung (_Settings → Security_).
2. Öffne in Hubarr **Einstellungen → Dienste → NZBGet** und gib die **URL** (zum Beispiel `http://nzbget:6789`), den Benutzernamen und das Passwort ein.
3. **Testen** prüft die Verbindung; speichere anschließend.

## Unterschiede zu SABnzbd

Die Seite ist in der Anleitung zu [SABnzbd](./sabnzbd) beschrieben. Bei NZBGet gilt:

- Die Geschwindigkeit wird pro Download angegeben; die verbleibende Zeit gilt für die gesamte Warteschlange;
- die Fehlerursachen im Verlauf (Reparatur, Entpacken, Duplikat …) sind übersetzt;
- die beim Hinzufügen angebotenen Kategorien stammen aus der Konfiguration von NZBGet.

## Fehlerbehebung

- **401**: Benutzername oder Passwort falsch (das „eingeschränkte“ Konto kann die Warteschlange nicht steuern).
