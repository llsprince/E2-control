# E2 CONTROL V2 — Web/PWA

Tableau de bord BLE en lecture seule, interface sombre, optimisé mobile.

## Déploiement gratuit
Le site est servi par GitHub Pages depuis le dossier `e2-control-v2`. Aucune base de données, serveur payant, API payante ou abonnement n'est nécessaire.

## Utilisation
1. Ouvrir le lien GitHub Pages dans Chrome ou Edge Android.
2. Autoriser Bluetooth à la demande.
3. Appuyer sur Connecter en Bluetooth et sélectionner l'appareil.
4. Examiner les services visibles et les trames UART Notify.

## Fonctions
- Sélection d'un périphérique BLE et connexion GATT.
- Inventaire des services exposés.
- Lecture du niveau de batterie GATT standard (0x180F / 0x2A19), si disponible.
- Écoute passive de l'UART Notify Ninebot (6e400003...), si disponible.
- Journal hexadécimal des notifications reçues.
- PWA et cache hors ligne de l'interface.

## Limites
Le protocole propriétaire n'est pas décodé. Les valeurs non accessibles restent affichées comme indisponibles. Aucune commande d'écriture moteur, de modification de courant, de vitesse, de firmware ou de BMS n'est implémentée. Web Bluetooth nécessite HTTPS et peut être suspendu par Android lorsque le navigateur passe en arrière-plan.

## Confidentialité
Aucune donnée n'est envoyée à un serveur par le code de l'application. Les lectures restent dans le navigateur.