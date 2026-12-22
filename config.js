// Hier stehen die beiden Adressen, die zur App gehören.
export const CONFIG = {
  // Firebase Realtime Database (Projekt stichfest). Die Adresse ist kein Geheimnis, geschützt wird über firebase-rules.json.
  // Leer = die App speichert nur auf dem jeweiligen Handy.
  dbUrl: "https://stichfest-54999-default-rtdb.europe-west1.firebasedatabase.app",
  // ntfy-Kanal für Spielvorschläge. In der ntfy-App genau diesen Namen abonnieren.
  ntfyServer: "https://ntfy.sh",
  ntfyTopic: "doko-block-8tavaes2h2",
};
