# Météo cuisine — Saint-Martin-de-Bréthencourt

Écran météo plein écran pour un vieux téléphone Android posé dans la cuisine.

| Élément | Choix |
|---|---|
| Données | [Open-Meteo](https://open-meteo.com) — gratuit (usage non commercial), sans clé |
| Modèles | « best match » : Météo-France AROME 1,3 km à courte échéance, puis ARPEGE/ECMWF |
| Lieu | 48.5072 N, 1.9157 E (modifiable en haut du script : `LAT`, `LON`) |
| Rafraîchissement | 10 min (`REFRESH_MIN`) |
| Écran assombri | 22 h → 6 h (`NIGHT_FROM`, `NIGHT_TO`) |

Affiche : heure, température, ressenti, vent/rafales, humidité, pression, pluie au quart d'heure sur 2 h, courbe 24 h, prévisions 5 jours. Hors ligne : garde les dernières données.

## Installation sur le téléphone

1. Brancher le téléphone en charge permanente.
2. Chrome → ouvrir l'URL GitHub Pages → menu ⋮ → **Ajouter à l'écran d'accueil**.
3. Ouvrir depuis l'icône (plein écran). Toucher l'écran une fois active le plein écran + écran allumé.
4. Options développeur → **Rester activé** (écran allumé en charge).

Option plus robuste : **Fully Kiosk Browser** (gratuit) → URL de démarrage = page météo, « Keep screen on », démarrage auto au boot.
