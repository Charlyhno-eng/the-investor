# S&P 500 · Sélection annuelle diversifiée

Le critère fixé avant calcul est le rendement cumulé net sur la période commune. Le portefeuille est constitué à la première clôture de janvier après classement au dernier cours de décembre. Chaque entreprise reçoit 1/N après frais. On parcourt le classement en sautant les titres qui feraient dépasser 20 % de cible par secteur, soit 2, 4 ou 6 entreprises. Les poids dérivent ensuite jusqu’en janvier. Les deux classements utilisent respectivement la variation du cours en dollars sur l’année civile précédente et le poids en fin d’année dans le fonds indiciel IVV.

## Résultats au 16 décembre 2026

Capital initial de 10 000 €, fractions, 0,5 % sur chaque achat et vente, pas de liquidation finale. Actions et S&P 500 classique hors dividendes en euros. Les colonnes de rendement commencent à la clôture du dernier jour de bourse précédant l’année indiquée. Les deux dernières colonnes couvrent toute la période avec les frais normaux.

| Sélection | Depuis 2022 | Depuis 2024 | 2026 | Depuis 2022 à 1 % de frais | Baisse max. | Sharpe |
|---|---:|---:|---:|---:|---:|---:|
| S&P 500 | 54,01 % | 50,41 % | 11,23 % | 54,01 % | −23,17 % | 0,555 |
| Poids 10 | 57,93 % | 71,68 % | 10,07 % | 55,82 % | −25,84 % | 0,542 |
| Poids 20 | 84,89 % | 64,67 % | 12,60 % | 82,29 % | −23,03 % | 0,745 |
| Poids 30 | 86,09 % | 63,33 % | 16,44 % | 83,64 % | −22,34 % | 0,804 |
| Performance 10 | 100,63 % | 125,35 % | 32,31 % | 92,19 % | −37,07 % | 0,589 |
| **Performance 20** | **102,50 %** | 115,67 % | 21,95 % | **94,37 %** | −35,22 % | 0,631 |
| Performance 30 | 82,29 % | 88,16 % | 15,80 % | 75,31 % | −31,77 % | 0,590 |

Le Top 20 par performance est intégré à la demande de l’utilisateur. Le capital atteint 20 250,40 € avec 489,92 € de frais. Il devance le Top 10 par performance de seulement 187,05 € et perd la première place sur les deux fenêtres récentes. Le Top 30 par poids offre le meilleur Sharpe. Cinq classements et des fenêtres qui se recouvrent ne permettent pas de conclure à une supériorité future.

## Données et limites

- Reproduction hors ligne avec `uv run python scripts/study_sp500_rotation.py`. Les fichiers `spranks.csv.gz` et `spprices.csv.gz` sont des instantanés dans `backend/investor/portfolio`. Actualisation manuelle nécessaire après le 16 décembre 2026.
- Les [inventaires d’IVV](https://www.ishares.com/us/products/239726/ishares-core-s-p-500-etf) fournissent les secteurs et une approximation des poids officiels. Quantités multipliées par cours puis normalisées sur les actions aux 31/12/2021, 30/12/2022, 29/12/2023, 31/12/2024 et 31/12/2025. Les classes multiples sont regroupées par entreprise, dont Alphabet représentée par GOOGL. Les titres sans année entière de prix sont exclus du classement de performance.
- Clôtures Yahoo Finance, [indice ^GSPC](https://finance.yahoo.com/quote/%5EGSPC/history/) et change EURUSD=X avec report du dernier taux en cas d’absence. Les changements de symbole et les opérations sur titres peuvent affecter les séries historiques, notamment les scissions.
- Pour les titres radiés, complément par les cours des inventaires iShares IVV et IJH. Cours du 7 juillet 2022 reconduits le 8 pour MRO, SIVB et SBNY en raison d’un inventaire absent. Après le [rachat de WBD](https://www.sec.gov/Archives/edgar/data/1421985/000143710726000083/xslF345X06/wk-form4_1791492564.xml), la contrepartie de 31,01666668 USD par titre est conservée en dollars sans intérêt dès le 6 octobre 2026. Aucune fiscalité ni commission de change distincte.
- Simulation aléatoire uniquement. Les 478 valeurs de décembre 2025 à historique complet sont figées, puis les variations quotidiennes sont tirées conjointement avec l’indice en blocs de 21 séances en moyenne. Le classement est recalculé chaque janvier. Cet univers restreint introduit un biais de survivance en simulation.
