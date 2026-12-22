// Hier stehen die Adressen, die zur App gehören.
export const CONFIG = {
  // Firebase Realtime Database (Projekt stichfest). Die Adresse ist kein Geheimnis, geschützt wird über firebase-rules.json.
  // Leer = die App speichert nur auf dem jeweiligen Handy.
  dbUrl: "https://stichfest-54999-default-rtdb.europe-west1.firebasedatabase.app",
  // Spielvorschläge: Die App legt sie unter diesem Code in Firebase ab (12 Zeichen, ohne I, L, O und U).
  // GitHub holt sie dort alle paar Minuten ab und schickt sie an ntfy, siehe werkzeug/vorschlaege.mjs.
  // Direkt aus der App geht das nicht: ntfy.sh nimmt nichts an, was von einer Webseite kommt.
  wishCode: "BR1EFKASTEN0",
  // ntfy-Kanal für die Vorschläge. In der ntfy-App genau diesen Namen abonnieren.
  ntfyServer: "https://ntfy.sh",
  ntfyTopic: "doko-block-8tavaes2h2",
};
