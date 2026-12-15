# Météo cuisine — Saint-Martin-de-Bréthencourt

Écran météo plein écran pour un vieux téléphone Android posé dans la cuisine.

| Élément | Choix |
|---|---|
| Données | [Open-Meteo](https://open-meteo.com) — gratuit (usage non commercial), sans clé |
| Modèles | « best match » : Météo-France AROME 1,3 km à courte échéance, puis ARPEGE/ECMWF |
| Lieu | 48.5072 N, 1.9157 E (modifiable en haut du script : `LAT`, `LON`) |
| Rafraîchissement | 10 min (`REFRESH_MIN`) |
| Écran assombri | 22 h → 6 h (`NIGHT_FROM`, `NIGHT_TO`) |

Affiche : heure, température, ressenti, vent/rafales, humidité, baromètre à aiguille (tendance sur 3 h, aiguille pointillée = il y a 3 h), pluie au quart d'heure sur 2 h, pluie tombée sur 7 jours, prévisions heure par heure et sur 5 jours. Hors ligne : garde les dernières données.

> Pluie passée et pression = valeurs du modèle (analyse Open-Meteo), pas un pluviomètre ni un baromètre physique. Bonne tendance, pas une mesure au mm près.

## Installation sur le téléphone

1. Brancher le téléphone en charge permanente.
2. Chrome → ouvrir l'URL GitHub Pages → menu ⋮ → **Ajouter à l'écran d'accueil**.
3. Ouvrir depuis l'icône (plein écran). Toucher l'écran une fois active le plein écran + écran allumé.
4. Options développeur → **Rester activé** (écran allumé en charge).

Option plus robuste : **Fully Kiosk Browser** (gratuit) → URL de démarrage = page météo, « Keep screen on », démarrage auto au boot.

## Page 2 : carte de la pluie sur 4 h

Glisser vers la gauche (ou toucher les points en bas) pour l'afficher. Ouvrir directement : `…/meteo-cuisine/#carte`.

| Élément | Détail |
|---|---|
| Données | Grille 12 × 12 points autour de la maison, pluie au ¼ h sur 4 h, modèle AROME (`meteofrance_seamless`) |
| Actualisation | 30 min (`MAP_REFRESH_MIN` dans `map.js`) → ~7 000 appels/jour + ~150 pour la page 1 |
| Fond | Tuiles OpenStreetMap (sans clé), assombries en CSS |
| Rotation auto | Si de la pluie est prévue sur la carte : page 1 pendant 45 s, carte pendant 20 s. Sinon reste sur la page 1. `AUTO_ROTATE = false` pour la couper. |
| Repère | Rond orange = coordonnées `LAT`/`LON`, cercles à 5 et 10 km |

> C'est une prévision du modèle, pas une image radar.
