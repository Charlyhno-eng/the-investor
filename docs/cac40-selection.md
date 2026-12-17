# CAC 40 · Comparaison du 17 décembre 2026

Critère de choix retenu pour cette comparaison exploratoire, rendement net cumulé sur toute la période disponible. Rééquilibrage à parts égales à la première clôture de janvier, fractions, 10 000 €, frais de 0,5 % par transaction, hors dividendes et sans vente finale. Chaque colonne repart du capital initial et finit le 16 décembre 2026. La dernière colonne double les frais depuis 2022.

| Sélection | Depuis 2022 | Depuis 2024 | 2026 | DD max depuis 2022 | Sharpe | Frais de 1 % |
|---|---:|---:|---:|---:|---:|---:|
| Performance 10 | 0,37 % | 10,72 % | 5,77 % | −33,85 % | 0,102 | −3,28 % |
| Performance 15 | 10,45 % | 19,39 % | 2,29 % | −31,77 % | 0,199 | 6,93 % |
| Performance 20 | 9,70 % | 18,44 % | 1,46 % | −30,60 % | 0,193 | 6,82 % |
| Poids estimé 10 | 22,34 % | 9,95 % | 0,99 % | −21,29 % | 0,324 | 20,90 % |
| Poids estimé 15 | 20,25 % | 11,41 % | −3,33 % | −21,30 % | 0,303 | 19,10 % |
| Poids estimé 20 | 10,02 % | 3,92 % | −1,46 % | −23,11 % | 0,198 | 8,82 % |
| CAC 40 | 12,02 % | 6,23 % | −1,68 % | | | |

La performance classe les variations de cours de décembre à décembre. Faute de cinq relevés officiels, le second classement estime les poids par régression robuste des différences de niveaux de l’indice sur celles des 40 membres de décembre. Chaque série est divisée par sa propre clôture finale. Coefficients positifs normalisés, perte soft L1 avec échelle d’un point de base. Hypothèse de quantités indicielles fixes sur 105 séances, imparfaite lors des révisions et opérations sur titres. Les rangs proches peuvent s’inverser.

Sur 80 ou 125 séances le Top 10 reste premier depuis 2022 (23,63 % et 22,34 %). En décembre 2021 le périmètre du Top 10 varie. Le Top 15 performance reste meilleur depuis 2024. Cinq sélections annuelles, fenêtres imbriquées et choix après observation limitent la portée des résultats. Aucune validation indépendante.

Reproduction hors ligne avec `uv run python scripts/study_cac40.py`. [Cours et limites](validation.md#cac-40--top-10-annuel).
