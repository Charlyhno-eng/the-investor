# Quatre saisons et ETF PEA · 17 décembre 2026

[Comparateur autonome](pea-seasons.html) · [Journal](journal-des-essais.md)

Dernière clôture commune au 16 décembre. Les études antérieures intégraient parfois le cours du 17. Aucun changement dans les stratégies de production. Aucune des 16 règles finalistes ne satisfait les quatre contrôles face aux cinq modèles. 537 configurations étudiées en trois campagnes, avec des signaux parfois corrélés ou équivalents. Le nombre d’essais augmente le risque de sélectionner un hasard favorable.

## Comparaison principale

Rendement annualisé et baisse maximale en %, du 4 janvier 2016 au 16 décembre 2026. Le S&P 500 est représenté par PSP5 et le Nasdaq-100 par PUST. Les lignes multi-actifs sont des comparaisons hors PEA sur un calendrier différent.

| Règle | Rendement | Baisse maximale |
|---|---:|---:|
| Cinq modèles | 12,59 | −14,62 |
| PSP5 conservé | 13,55 | −33,67 |
| PUST piloté par les cinq modèles calculés sur PSP5 | 15,90 | −23,23 |
| Idem avec limite de risque relatif | 13,73 | −17,60 |
| 75 % PSP5 et 25 % répartis entre Nasdaq, zone euro et Asie | 12,31 | −14,16 |
| Quatre saisons | 6,35 | −16,98 |
| Permanent | 6,65 | −12,02 |
| Parité de risque multi-actifs | 6,44 | −13,19 |
| 60 % actions et 40 % obligations | 9,07 | −18,94 |

Le Nasdaq sans limite de risque gagne davantage dans 166 des 168 fenêtres glissantes mais subit une baisse maximale plus sévère dans les 168. En retardant d’une séance supplémentaire l’exécution sur tout l’historique, il atteint 15,40 % et −26,10 % contre 12,15 % et −17,66 % pour la référence. Les fenêtres de trois et cinq ans à départ mensuel se chevauchent.

## Sélection et contrôles

10 000 € par départ, parts entières pour Paris, achats et ventes à la clôture suivante, liquidités à 0 %, aucun levier, aucune vente à découvert. Aucun transfert entre budgets indépendants. Bande de cinq points par compte quotidien, somme des écarts absolus pour les rotations. Les frais réels de courtage et fourchettes peuvent différer.

Sur chacune des périodes 2022–2024 et 2025–16 décembre 2026, à 0,12 % puis 0,24 % par ordre, il faut au moins 0,50 point de rendement annuel supplémentaire sans aggraver la baisse ou au moins 2 points de baisse évités en cédant au maximum 0,25 point annuel. L’historique est déjà connu et les deux extensions sont exploratoires. Seuls les finalistes sont jugés sur ces quatre contrôles.

1. **237 configurations**. 48 combinaisons par paire, 12 mondiales, 81 filtrages par signaux de marché et 96 rotations. Les rotations révisent chaque mois ou trimestre, selon la parité de risque, la volatilité inverse ou les deux meilleurs rendements bruts ou ajustés du risque. Les signaux américains sont décalés au dernier jour strictement antérieur. Choix d’un candidat par famille sur 2016–2021 par écart de rendement plus écart de baisse maximale signé, avec un poids de 25 % pour les améliorations de baisse et de 100 % pour les détériorations.
2. **120 configurations supplémentaires**. Ajustement du Nasdaq par volatilité relative, risque baissier, objectif de volatilité ou quatre régimes avec ou sans limite de risque. Croissance approchée par les actions américaines et européennes, inflation par les obligations indexées relativement aux nominales et les matières premières. Ce sont des signaux financiers imparfaits. Sélection sur le pire des scores des deux moitiés de 2016–2021 et de la période entière, aux deux frais. Score égal au gain de rendement moins 1,5 fois la dégradation éventuelle de baisse maximale.
3. **180 configurations supplémentaires**. Filtrage par or, obligations longues, pente relative, repli ou combinaison. Sélection sur substituts américains en euros sur 2007–2015 et deux sous-périodes, aux deux frais, selon le pire écart de rendement augmenté de la moitié de l’écart signé de baisse. La règle or et obligations sur 200 séances obtient 9,45 % et −28,33 % sur 2007–2015 contre 5,91 % et −41,09 %. Sur Paris en 2022–2024 elle tombe à 9,16 % et −16,80 % contre 9,91 % et −12,70 %.

## Résistance du Nasdaq

La limite relative multiplie la cible des cinq modèles par le rapport des volatilités PSP5 et PUST sur 63 séances, plafonné à un. En 2022–2024 la variante obtient 9,15 % et −16,82 % contre 9,91 % et −12,70 %. Sur la période suivante elle atteint 8,40 % et −13,85 % contre 7,38 % et −14,63 %.

900 parcours de 1 260 séances après 1 260 séances de préparation. Tirages synchronisés des variations logarithmiques des ETF et indicateurs par blocs de longueur géométrique, sans raccord circulaire. Signaux recalculés, cours normalisés au départ, calendrier synthétique de jours ouvrés. Graines 871000–871299, 872000–872299 et 873000–873299. Écarts moyens en points face aux cinq modèles, signe positif favorable.

| Scénario | Rendement | Baisse évitée | Deux indicateurs meilleurs |
|---|---:|---:|---:|
| Blocs de 21 séances en moyenne | +1,13 | +0,31 | 116/300 |
| Blocs de 63 séances | +1,21 | −0,16 | 126/300 |
| 63 séances, excédent logarithmique moyen du Nasdaq retiré | −1,73 | −1,40 | 45/300 |

Le dernier scénario neutralise une prime historique, sans prédire sa disparition. Ces parcours recyclent le même historique et ne constituent pas des observations indépendantes de marchés futurs.

## Hors PEA et crises

Le principe de [Bridgewater](https://www.bridgewater.com/resources/all-weather-story.pdf) consiste à équilibrer le risque entre surprises de croissance et d’inflation. Notre version fixe illustrative répartit 30 % sur SPY, 40 % sur TLT, 15 % sur IEF et 7,5 % chacun sur GLD et DBC. La version indexée remplace 20 points de TLT et 5 d’IEF par 20 de TIP et 2,5 chacun d’or et de matières premières. Le permanent répartit à parts égales SPY, TLT, or et liquidités EUR. Parité par contributions égales à la variance sur 252 séances. Révision trimestrielle, fractions, distributions réinvesties. Aucun de ces paniers américains n’est proposé à l’achat en PEA.

Les crises utilisent SPY et QQQ à la clôture américaine convertis avec les [changes BCE](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip), sans reproduire exactement les ETF parisiens. Le comparatif multi-actifs principal utilise le change Yahoo, d’où des écarts. La série 2000 démarre avec moins d’un an de préparation pour certains modèles. Entre octobre 2007 et mars 2009, baisse maximale de 47,47 % pour les cinq modèles reconstitués contre 10,35 % pour le quatre saisons. Sur 2022, pertes cumulées de 11,06 % et 13,91 % respectivement. Le filtre trimestriel conservant les actifs au-dessus de leur moyenne de 200 séances limite la perte à 5,70 %, mais ne rapporte que 4,22 % par an sur 2016–2026. Les régimes dynamiques emploient quatre allocations selon le signe des rendements SPY et TIP/IEF sur 126 séances. Les horaires, devises, frais et historiques diffèrent de Paris. Aucun plafond de perte ne peut être déduit de ces essais.

## Reproduction

Cours ajustés Yahoo Finance, téléchargements séparés dans data/backtests/seasons, sans connexion à la base utilisateur. Pas de reconstitution de l’éligibilité PEA passée. Fiches [PUST](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR0011871110/FRA/FRA/INSTITUTIONNEL/ETF/20260930), [C50](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/LU1681047236/ENG/FRA/INSTITUTIONNEL/ETF/20250930) et [PAEJ](https://www.amundietf.fr/pdfDocuments/monthly-factsheet/FR0011869312/FRA/FRA/RETAIL/ETF/20260531).

Depuis la racine, exécuter successivement les scripts suivants. Les sorties results.json, audit.json, stress.json et hedge.json conservent les statistiques détaillées. Les vérifications comparent les deux moteurs sur un même ETF, les budgets de risque et les signaux recalculés en coupant l’historique après 1 901 observations.

```sh
for study in study audit stress hedge check report
do
  PYTHONPATH=backend uv run python "scripts/${study}_pea_seasons.py" || exit 1
done
```
