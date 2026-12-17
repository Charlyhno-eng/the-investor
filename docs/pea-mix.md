# Actions de Paris et PSP5 · 17 décembre 2026

Référence exclusive pour la sélection : les cinq modèles en production. Critère fixé avant calcul, sur 2022–2024 et 2025 au 17 décembre 2026, à 0,12 % puis 0,24 % par ordre. Il faut dans chaque cas gagner 0,50 point de rendement annuel sans dégrader la baisse maximale ou limiter le retard à 0,25 point en réduisant la profondeur de baisse d’au moins deux points.

Chaque période démarre avec 10 000 € répartis entre deux comptes indépendants. Respectivement 10, 25, 50 ou 100 % vont aux actions et le solde suit les cinq modèles sur PSP5. Parts entières, cash non rémunéré, exécution à la clôture suivante. Dividendes des actions crédités en espèces à la date disponible. Cinq titres à poids égaux, arrondis par défaut avec réserve de deux fois les frais proportionnels. Les titres trop chers peuvent donc rester absents.

Premier test de 32 configurations. Au départ puis chaque trimestre, classement des 29 actions parisiennes locales selon le rendement ajusté de 252 à 21 séances, ce rendement divisé par la volatilité sur 126 séances, la volatilité la plus basse ou la proximité du sommet sur 252 séances. Investissement systématique ou seulement si la cible PSP5 atteint 75 % lors de la décision.

Quatre configurations franchissent les seuils. Voici leur rendement annualisé et leur baisse maximale en % de janvier 2016 au 17 décembre 2026 à 0,12 %.

| Règle | Rendement | Baisse maximale |
|---|---:|---:|
| Cinq modèles | 12,73 | −14,62 |
| Rendement 25 % | 12,99 | −20,18 |
| Rendement filtré 25 % | 11,90 | −16,39 |
| Rendement ajusté du risque 25 % | 12,85 | −17,45 |
| Rendement filtré 50 % | 10,93 | −23,77 |

Le dernier cas gagne 11,24 % contre 9,91 % en 2022–2024 et 9,53 % contre 8,17 % en 2025–2026. Mais en 2016–2021 il gagne 11,34 % contre 15,54 % et chute de 23,77 % contre 12,37 %. Décision après examen de cette fragilité historique : aucune adoption.

Exploration complémentaire après examen des résultats, 48 variantes. Révision également aux changements quotidiens de trois filtres : cible PSP5 à 75 %, au moins 40 % des actions avec historique suffisant au-dessus de leur moyenne sur 200 séances, ou les deux. Aucune ne franchit les seuils.

Univers actuel choisi rétrospectivement, biais de survie et multiplicité des essais. Les fenêtres sont connues et ne valent pas validation prospective. Éligibilité PEA individuelle historique non vérifiée. Fiscalité, taxe sur transactions financières et écarts de cotation non modélisés séparément.

Reproduction sur copie privée avec `PYTHONPATH=backend uv run python scripts/study_pea_mix.py`. Résultats locaux dans `data/backtests/pea-mix.json`, borne annuelle finale exclusive.
