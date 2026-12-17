# Repli et reprise · 17 décembre 2026

Trois règles fixes sur PSP5 en euros, liquidités à 0 %, 10 000 €, parts entières, clôture suivante, bande de cinq points, frais de 0,12 % par ordre. Sélection sur 2016–2021 par rendement annualisé net moins la moitié de la profondeur de baisse maximale. Le classement initial utilisait 252 séances par an. Le calcul en années calendaires de l’application conserve le même gagnant. Les périodes suivantes ont déjà servi à d’autres recherches.

| Règle | 2016–2021 | 2022–2024 | 2025 au 17/12/2026 | Ensemble |
|---|---|---|---|---|
| PSP5 conservé | 16,46 / −33,67 | 11,69 / −17,04 | 7,88 / −23,18 | 13,73 / −33,67 |
| Cinq modèles | 15,54 / −12,37 | 9,91 / −12,70 | 8,17 / −14,63 | 12,73 / −14,62 |
| Chocs | 15,65 / −22,81 | 9,65 / −18,56 | 6,37 / −20,36 | 12,44 / −22,81 |
| Repli et reprise | 17,53 / −16,92 | 8,28 / −20,30 | 7,72 / −17,52 | 13,31 / −20,27 |
| Baisses persistantes | 13,48 / −33,69 | 9,10 / −17,02 | 8,38 / −16,74 | 11,50 / −33,69 |

Chaque paire donne le rendement annualisé puis la baisse maximale en %. Chaque période redémarre avec le capital initial et les signaux antérieurs disponibles. L’ensemble commence le 4 janvier 2016.

La cible habituelle est de 100 %. Chocs vise 40 % si la racine de la moyenne des carrés des rendements logarithmiques négatifs (jours positifs à zéro) sur dix séances dépasse 25 % annualisés. Baisses persistantes vise 50 % si plus de 56 % des 32 rendements sont négatifs avec une somme négative. Repli et reprise vise 35 % sous la moyenne mobile de huit séances et à plus de 6 % sous le maximum de 32 séances. La remontée de la cible peut aussi venir de la sortie d’un ancien sommet de la fenêtre.

Seule Repli et reprise est ajoutée comme expérience distincte. L’avantage de rendement sur les cinq modèles disparaît à frais doublés sur l’ensemble (12,50 % contre 12,58 %). En 2022–2024 les deux critères se dégradent face au passif. Sur 200 parcours de 1 260 séances tirés du même historique (graines 71100 à 71299), 135 baisses maximales moins profondes et 39 victoires simultanées contre PSP5. Ces fréquences ne prédisent pas les probabilités futures.

Reproduction avec `PYTHONPATH=backend uv run python scripts/study_pea_recovery.py` sur copie SQLite privée. Sortie locale `data/backtests/pea-recovery.json` avec rendement, baisse maximale et frais en euros.
