# Rotation momentum sur 11 actions

Sur l’univers actions déjà utilisé pour les essais, la rotation trimestrielle
améliore le rendement et le risque en 2016–2021. Elle perd face à
l’équipondération en 2021–2024 et 2024–2026, où son drawdown est aussi plus
profond, aux deux niveaux de frais. Le critère de l’essai échoue. L’onglet
de validation est disponible à la demande de l’utilisateur.

## Protocole

La règle classe le rendement ajusté en euros du douzième au premier mois
avant le signal. Elle répartit le capital à parts égales entre les actions du
tiers supérieur, dont l’effectif est arrondi au supérieur. Les poids sont
révisés tous les trois mois et les ordres passent à la clôture commune
suivante. Le témoin équipondéré applique les mêmes dates,
les mêmes règles d’exécution et couvre toutes les actions classables.
Le retour à la moyenne avec les paramètres actuels sert de comparaison
supplémentaire sur les mêmes 11 actions. Chaque période repart avec
10 000 €, des titres entiers et 0,5 % ou 1 % de frais par ordre.

Le critère fixé avant calcul demande un CAGR net strictement supérieur à
l’équipondération, un Sharpe au moins égal et un drawdown au plus aussi
profond sur chacune des périodes 2021–2024 et 2024–2026, aux deux niveaux
de frais. L’essai utilise une seule règle.

## Résultats

| Dates effectives | Frais | CAGR net rotation / équipondération / retour à la moyenne | Drawdown rotation / équipondération / retour à la moyenne |
|---|---:|---|---|
| 14/11/2016–12/11/2021 | 0,5 % | 39,59 % / 29,22 % / 11,91 % | −31,09 % / −41,04 % / −39,14 % |
| 14/11/2016–12/11/2021 | 1 % | 37,98 % / 28,61 % / 11,55 % | −31,48 % / −41,05 % / −39,72 % |
| 15/11/2021–14/11/2024 | 0,5 % | 3,19 % / 21,14 % / 24,24 % | −15,06 % / −12,29 % / −13,74 % |
| 15/11/2021–14/11/2024 | 1 % | 1,38 % / 20,83 % / 23,73 % | −16,09 % / −12,24 % / −12,91 % |
| 15/11/2024–13/11/2026 | 0,5 % | 14,13 % / 33,12 % / 43,27 % | −23,52 % / −16,60 % / −17,40 % |
| 15/11/2024–13/11/2026 | 1 % | 12,40 % / 32,85 % / 42,51 % | −23,89 % / −16,60 % / −17,58 % |
| 15/11/2021–13/11/2026 | 0,5 % | 6,90 % / 25,38 % / 32,20 % | −23,42 % / −16,79 % / −14,67 % |
| 15/11/2021–13/11/2026 | 1 % | 5,09 % / 24,96 % / 31,54 % | −23,77 % / −16,88 % / −14,90 % |

Sur la dernière fenêtre de cinq ans, à 0,5 % par ordre, le Sharpe de la rotation
est de 0,43 contre 1,51 pour l’équipondération et 1,69 pour le retour à la
moyenne. Hors entrée, sa rotation annuelle atteint 324 % du capital contre
53 % pour l’équipondération. Les frais cumulés sont de 945,99 € et 284,10 €.

L’univers a été choisi aujourd’hui et les périodes ont déjà été étudiées.
La fenêtre de cinq ans recouvre les deux périodes retenues pour le critère.
Les résultats sont rétrospectifs et exposés aux biais de sélection et de
survivance.

## Reproduction

`PYTHONPATH=backend uv run python scripts/study_momentum_rotation.py`

Le script lit la base d’origine en lecture seule et calcule sur une copie
SQLite temporaire. Le rapport `data/backtests/momentum-rotation.json` contient
l’empreinte de la copie, les paramètres, les métriques et les dates effectives.
