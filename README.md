# Stichfest

**Zur App: https://pery-5.github.io/stichfest/**

Punktezettel für Doppelkopf und jedes andere Spiel. Läuft als Web-App auf iPhone, Android und PC.
Alle an einem Tisch sehen dieselbe Tabelle, und das Log zeigt, wer wann was eingetragen hat.

## Einrichten (einmal, nur für die Person, die die App betreibt)

### 1. Gemeinsamer Speicher: Firebase

Kostenlos, ohne Kreditkarte. Geht auch am Handy im Browser.

1. Auf https://console.firebase.google.com mit einem Google-Konto anmelden und ein Projekt erstellen, zum Beispiel `stichfest`. Google Analytics wird nicht gebraucht.
2. Im Menü **Realtime Database** öffnen (nicht „Firestore“) und **Datenbank erstellen** wählen. Standort: Belgien (`europe-west1`). Modus: **gesperrt**.
3. Oben auf **Regeln** tippen, alles löschen, den Inhalt von `firebase-rules.json` einfügen und **Veröffentlichen**.
4. Unter **Daten** steht die Adresse, ungefähr `https://stichfest-default-rtdb.europe-west1.firebasedatabase.app`. Diese in `config.js` bei `dbUrl` eintragen.

Ohne Schritt 3 lehnt die Datenbank alles ab. Die Adresse ist kein Geheimnis, sie steht ohnehin in der App.

### 2. App ins Netz stellen: GitHub Pages

1. Alle Dateien in ein öffentliches GitHub-Repository legen. Die Spielstände liegen nicht dort, sondern in Firebase.
2. Im Repository unter **Settings → Pages** als Quelle den Branch `main` und den Ordner `/ (root)` wählen.
3. Kurz danach läuft die App unter `https://DEIN-NAME.github.io/REPO-NAME/`.

### 3. Spielvorschläge: ntfy

In der ntfy-App den Kanal abonnieren, der in `config.js` bei `ntfyTopic` steht. Wer den Kanalnamen kennt, kann dort mitlesen und schreiben.

ntfy.sh nimmt keine Nachrichten an, die direkt von einer Webseite kommen. Deshalb legt die App Vorschläge in Firebase ab, und
GitHub Actions (`.github/workflows/vorschlaege.yml`) holt sie alle paar Minuten ab und schickt sie an ntfy, höchstens fünf auf einmal.
GitHub schaltet das ab, wenn sich im Repository 60 Tage nichts ändert. Unter **Actions** lässt es sich mit einem Tipp wieder einschalten.

## Eltern und Freunde dazuholen

Eine neue Spielrunde lässt sich allein anlegen. Danach wartet sie auf die anderen: **Link verschicken** oder den QR-Code zeigen.
Wer beitritt, sitzt sofort mit am Tisch. Leute ohne eigenes Handy trägt man dort mit Namen ein. Später geht es oben rechts über **Einladen**.
Auf dem iPhone: Link in **Safari** öffnen, **Teilen → Zum Home-Bildschirm**, dann die App über das neue Symbol öffnen.
Zeigt sie dort keine Einladung an, auf „Ich habe einen Einladungscode“ tippen und den Code eingeben.
Stehen schon Namen am Tisch, sucht sich jede Person beim Beitreten ihren aus. Name und Bild aus dem Profil gelten dann überall.

## Wie sicher ist das Log?

- Der Server nimmt nur neue Einträge an. Ändern, Löschen und falsche Uhrzeiten lehnt er ab, auch wenn jemand an der App vorbei zugreift.
- „Löschen“ und „Korrigieren“ in der App sind selbst neue Einträge. Alles bleibt sichtbar und lässt sich zurücknehmen.
- Es gibt keine Passwörter. Wer den Code hat, kann eintragen und dabei einen beliebigen Namen angeben. Deshalb steht im Log zusätzlich eine Gerätekennung. Sie hilft gegen Mogeln am Tisch, nicht gegen Profis.

## Für Bastler

- `js/doko.js` Punkterechner, `js/state.js` Tabelle aus dem Log berechnen, `js/sync.js` Speichern und Abgleichen, `js/rules.js` Regeltexte, `js/app.js` Oberfläche, `js/art.js` Titelbilder und Profilbilder, `js/rueckblick.js` Rückblick und Bild zum Verschicken, `js/motion.js` Animationen, `js/welt.js` und `welten.css` die eigenen Welten für Catan, Azul, Wizard und Risiko
- Tests: `npm test`. Lokal starten: `npm start`, dann http://localhost:8080
- QR-Code: `js/qrcode.js` von Kazuhiko Arase (MIT). Schriften: Grenze Gotisch, Alegreya Sans, Vollkorn, Federo, Almendra und Stardos Stencil (SIL Open Font License).
- Kartenbilder: Blatt von Chris Aguilar, aufbereitet von Mike Hall und Younes Touati (LGPL-3.0), unverändert, umgewandelt mit `werkzeug/karten.cjs`. Genaueres in `blatt/HERKUNFT.md`.
- Profilbilder: Ausschnitte aus diesem Blatt und aus SVG-cards von David Bellot und anderen (LGPL-2.1), zum Teil lustig übermalt, erzeugt mit `werkzeug/koepfe.cjs`. Genaueres in `koepfe/HERKUNFT.md`.
- Nach jeder Änderung an der App in `sw.js` die Nummer bei `CACHE` hochzählen.
