# PSP5 · Affinage du filtre de baisses et des cinq modèles

**Décision du 3 décembre 2026.** La stratégie à cinq modèles reste la seule
entrée native S&P 500. La règle à 32 séances, le poids de 25 % des modèles dans
la moyenne et la bande d’exécution de cinq points sont reconduits. La régression
v6 est retirée de l’interface. Son moteur et les identifiants historiques d’API
restent disponibles pour les vérifications reproductibles.

## Essais

Les 74 variantes explorent la longueur et le seuil du filtre binaire, une
transition progressive autour du seuil, un vote entre trois fenêtres voisines,
la bande de transaction et le poids des cinq modèles. Les cinq modèles et
l’équation d’accord sont conservés. Comparaison avec la règle active et PSP5
passif sur les mêmes clôtures EUR, avec 10 000 € initiaux, titres entiers,
0,12 % par achat ou vente et exécution à la clôture suivante. Le stress cumule
0,24 % par ordre et une exécution à la deuxième clôture. Les 3 211 clôtures du
20 mai 2014 au 3 décembre 2026 viennent d’une copie privée SQLite. La série
de transactions PSP5 et la série d’observations coïncident sur ces dates.

La sélection combine trois périodes historiques antérieures à 2021 et 200
parcours tirés des rendements disponibles à fin 2020. Une variante devait
améliorer les moyennes de Sharpe, CAGR net et drawdown signé face à la règle
active sur les deux ensembles, et face à PSP5 passif en simulation. **Aucune
variante admissible.** Pour mesurer le compromis, le meilleur score de Sharpe
combiné a figé une seule variante diagnostique avant les audits. Elle réduit
à 15 % le poids des cinq modèles dans la moyenne qui précède le facteur
d’accord, contre 25 % dans la règle active.

## Résultats de la variante figée

| Historique | CAGR net actif / variante / passif | Drawdown actif / variante / passif | Sharpe actif / variante / passif |
|---|---:|---:|---:|
| 3 ans | 15,28 / 15,44 / 17,78 % | −14,59 / −15,48 / −23,14 % | 1,317 / 1,292 / 1,177 |
| 5 ans | 10,40 / 10,38 / 11,85 % | −14,58 / −15,51 / −23,18 % | 0,903 / 0,882 / 0,796 |
| 10 ans | 13,33 / 13,45 / 14,17 % | −14,62 / −15,53 / −33,69 % | 1,097 / 1,080 / 0,882 |
| Depuis 2021, stress | 12,20 / 12,02 / 15,47 % | −17,98 / −19,23 / −23,18 % | 1,043 / 1,005 / 1,018 |

Sur les 36 fenêtres historiques chevauchantes de trois ans, la variante
améliore le rendement annuel sur 11 fenêtres. Le Sharpe baisse et le
drawdown se creuse sur les 36. Sur dix ans réels, la variante passe 71 ordres
contre 89, pour des frais de 354,34 € contre 354,66 €.

| Lot réservé | Gain moyen de CAGR vs actif | Gain moyen de drawdown signé vs actif | Gain moyen de Sharpe vs actif |
|---|---:|---:|---:|
| Cinq ans, 1 000 parcours | +0,285 point | −0,310 point | +0,00068 |
| Dix ans, 300 parcours | +0,310 point | −0,381 point | +0,00145 |
| Cinq ans, 300 parcours tirés des rendements depuis 2021 | +0,219 point | −0,346 point | −0,00117 |

À cinq ans sur le lot principal, l’intervalle apparié à 95 % du gain de
Sharpe est [−0,00009 ; +0,00145]. Le retard de rendement de la variante
sur PSP5 passif est de 1,50 point annuel en moyenne sur ce lot, pour
un drawdown moins profond de 6,84 points. Les trois lots réemploient
le générateur par blocs de l’application avec des plages de graines distinctes.
Leurs intervalles représentent la précision des moyennes dans ce modèle.
Les fenêtres historiques se recouvrent et les prix antérieurs ont déjà servi
à la recherche de la règle active.

## Reproduction

Lancer `PYTHONPATH=backend uv run python scripts/study_pea_agreement_refinements.py`
depuis la racine. Le script écrit le détail des réglages, contrôles et lots dans
`data/backtests/pea-agreement-refinements.json`. Le moteur C de recherche est
compilé dans un répertoire temporaire. Le témoin est vérifié contre les cibles
de production et son livre Python sur les mêmes prix.
