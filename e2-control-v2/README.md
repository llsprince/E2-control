# E2 CONTROL V2.1 — Web/PWA

Tableau de bord BLE sombre, mobile-first et en lecture seule.

## Hébergement gratuit
Le projet est prévu pour GitHub Pages. Aucun serveur, base de données, API payante ou abonnement n'est requis. GitHub Pages doit être activé dans les paramètres du dépôt avec la source **GitHub Actions**. Le workflow du dépôt publie le dossier `e2-control-v2` à chaque modification pertinente.

## Utilisation
1. Ouvrir le site publié en HTTPS avec un navigateur Android compatible Web Bluetooth.
2. Appuyer sur **Connecter en Bluetooth** et sélectionner le scooter.
3. Vérifier les services et caractéristiques accessibles.
4. Si l'UART expose des notifications, les trames brutes s'affichent dans le journal.
5. Appuyer sur **Exporter le diagnostic JSON** pour enregistrer localement les résultats et les trames capturées.

## Fonctions
- Connexion BLE/GATT via Web Bluetooth.
- Inventaire des services et caractéristiques avec leurs propriétés.
- Lecture du niveau de batterie standard GATT (0x180F / 0x2A19), seulement si exposé.
- Écoute passive de l'UART Notify Ninebot (6e400003...), si disponible.
- Journal des notifications et export JSON local.
- PWA avec cache hors ligne de l'interface et bouton d'installation lorsque le navigateur le propose.
- Messages d'erreur plus explicites et indicateur HTTPS.

## Limites techniques
Le protocole propriétaire Ninebot n'est pas décodé. Les trames UART restent affichées en hexadécimal et ne sont pas interprétées comme des mesures. Les valeurs non accessibles restent indisponibles. Le code n'écrit aucune donnée sur le scooter et ne modifie ni courant, ni puissance, ni vitesse, ni firmware, ni BMS.

Web Bluetooth exige HTTPS et un navigateur compatible. Les connexions et notifications peuvent être suspendues lorsque le navigateur passe en arrière-plan ou que le téléphone est verrouillé. Une PWA n'offre pas les mêmes capacités BLE qu'une application Android native.

## Confidentialité
Le rapport JSON est généré dans le navigateur et téléchargé localement. Le code de l'application n'envoie pas les données BLE vers un serveur.
