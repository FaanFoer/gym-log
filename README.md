# Gym Log

Kleine Web-App (PWA) zum Dokumentieren des 6-Wochen-Krafttrainingsplans: Gewicht und Wiederholungen pro Satz, „Letztes Mal“-Anzeige, Verlaufstabelle pro Training, Option 1 (3 Tage) / Option 2 (2 Tage).

- Läuft offline und lässt sich am Android-Handy über Chrome installieren („Zum Startbildschirm hinzufügen“ / „App installieren“).
- Alle Trainingsdaten liegen **nur auf dem Gerät** (localStorage). Backup über Einstellungen → Backup herunterladen / importieren.
- Keine Abhängigkeiten, kein Build: `index.html`, `style.css`, `app.js`, `sw.js`, `manifest.webmanifest`.

Bei Änderungen an den Dateien die Cache-Version `CACHE` in `sw.js` erhöhen, damit installierte Apps das Update laden.
