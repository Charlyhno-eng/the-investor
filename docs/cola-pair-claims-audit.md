# Coca-Cola / PepsiCo · audit des rendements annoncés

Audit du 3 décembre 2026. Deux publications annoncent des gains cumulés
spectaculaires sur KO/PEP. Le chiffre de +855,64 % est reproductible avec
les fichiers publiés, qui contiennent Ford et General Motors. La méthode
précise derrière le chiffre de +46 000 % reste inconnue. Les essais sur les
vraies actions KO et PEP ne justifient aucune adoption dans l’application.

## Le backtest à +855,64 %

Le tutoriel AlphaBeacon négocie le retour de l’écart sous ou au-dessus de
deux seuils asymétriques (−0,75 et +0,25 écart-type). Il limite les gains et
les pertes à des seuils calculés sur l’écart (5 % et 2,5 %) et configure
une marge de 20 %. Sur les 3 586 dates communes du 18 novembre 2010 au
21 février 2025, le notebook donne 31 positions closes, 955 638,16 USD
pour 100 000 USD au départ et un drawdown de −56,24 %.
[Vidéo](https://www.youtube.com/watch?v=ozFSiBJh6fk) ·
[Notebook et fichiers, révision du 3 mars 2025](https://github.com/AlphaBeacon/Stat-Arb/tree/6330281a41db1f9f4b8295a49139cc01a61db4bb)

| Fichier publié | Série Yahoo correspondant au fichier | Clôtures identiques au centime | Clôture du 21/02/2025 | Vraie clôture du titre annoncé |
|---|---|---:|---:|---:|
| KO | Ford (F) | 5 030 / 5 032 | 9,28 USD | 71,35 USD |
| PEP | General Motors (GM) | 3 585 / 3 586 | 46,29 USD | 153,50 USD |

Comparaison par date avec les clôtures Yahoo ajustées des fractionnements,
sans réinvestissement des dividendes. Même en tenant compte des quelques
divergences d’arrondi, la corrélation des niveaux dépasse 0,99999999
pour chaque fichier et son titre automobile correspondant.
[Historique Ford](https://finance.yahoo.com/quote/F/history/?period1=1633060642&period2=1790827034) ·
[Historique General Motors](https://www.financecharts.com/stocks/GM/summary/market-cap)

Le coefficient de couverture, la moyenne et l’écart-type sont estimés sur
toute la période avant le premier ordre. Sur le même premier jour, le score
vaut 0,93 si l’échantillon s’arrête en 2016, puis 1,38 s’il inclut les cours
jusqu’en 2025. Les quatre champs OHLC du moteur contiennent tous le même
écart synthétique. Le moteur achète ou vend cet écart comme un seul
instrument, avec une exposition pouvant atteindre cinq fois le capital,
une commission configurée à 0,4 % et aucun compte distinct pour les deux
actions, leurs dividendes et la location du titre vendu. La recherche
d’optimisation mentionne jusqu’à 2 000 essais sur ce même historique.
[Cellules 7 à 16 du notebook](https://github.com/AlphaBeacon/Stat-Arb/blob/6330281a41db1f9f4b8295a49139cc01a61db4bb/stat_arb.ipynb)

Les versions 0.4.0 et 0.5.0 de Backtesting.py reproduisent +855,64 %.
Les versions 0.6.1 et 0.6.2 donnent +424,02 % avec les mêmes données et
paramètres. Avec la version 0.5.0, les seuils par défaut de la classe
avant optimisation donnent −99,61 %. Le réglage optimisé ramené à une
exposition de 1× sur l’écart synthétique donne +80,34 %. En ne remplaçant
que le signal par un z-score calculé sur les 252 clôtures antérieures,
avec l’écart synthétique et la marge de 20 % toujours en place, le
résultat est −99,16 %. Ces diagnostics concernent le notebook et ses
séries automobiles.
[Historique des versions du moteur](https://github.com/kernc/backtesting.py/blob/master/CHANGELOG.md)

## Le reel à +46 000 %

Le reel attribué à Brando Le évoque l’achat de PepsiCo quand le titre est
en retard et la vente à découvert de Coca-Cola depuis 1972. Le seuil, la
fenêtre de calcul, les conditions de sortie, les frais et l’exposition
ne figurent pas dans la transcription disponible. L’original Instagram
n’a pas pu être lu directement lors de l’audit. Les travaux de Jacobs et
Weber documentent une sélection de paires sur des marchés internationaux.
[Reel référencé](https://www.instagram.com/reel/DeaHN_lJJkB/) ·
[Transcription de l’affirmation](https://checkthis.chat/fact-check/pepsi-coke-stock-pairs-trade-strategy-pitch-overstated-5dfc39/) ·
[Étude de Jacobs et Weber](https://www.sciencedirect.com/science/article/pii/S1386418114000809)

Trente interprétations simples testent cinq mesures du retard relatif
(1, 5, 21, 63 ou 252 séances) avec une décision toutes les 1, 5 ou 21
séances. Quinze ne détiennent la paire que lorsque PEP est en retard,
et les quinze autres achètent le titre en retard dans les deux sens.
À la date du reel, après 252 séances de préparation communes, les
meilleurs rendements cumulés calculés sur toute la période sont
**+33,10 %** dans le premier groupe et **+61,31 %** dans le second, avec
respectivement −35,56 % et −47,74 % de drawdown. Les deux utilisent
une mesure du retard et une cadence de 21 séances. Les chiffres sont
des maxima observés parmi les réglages essayés.

Avec ce réglage choisi uniquement en fonction du rendement avant 2003,
la version qui achète uniquement PEP passe de **+87,22 %** cumulés avant
2003 à **−31,94 %** sur 2003–2026. La version symétrique passe de
**+157,07 %** à **−43,72 %**. Les 30 interprétations ont un rendement
négatif sur les cinq et dix dernières années.

## Comparaison sur les vraies actions KO et PEP

Capital initial de 10 000 USD, titres entiers, 0,12 % de frais par ordre,
1 % annuel d’emprunt, dividendes encaissés sur la jambe longue et payés
sur la courte. Les ordres exécutent à la clôture commune suivante. La
référence achète les deux titres à parts égales puis conserve ses
positions et ses dividendes en espèces. Les positions encore ouvertes
sont valorisées au dernier cours.

Pour l’adaptation du tutoriel, la régression de KO sur PEP, la moyenne
et l’écart-type sont recalculés sur les 252 clôtures strictement
antérieures. Les seuils de signal publiés sont conservés sans nouvelle
optimisation. Un signal n’ouvre deux jambes opposées que si le
coefficient est positif. À l’exécution, le coefficient de couverture
fixe le ratio de titres, l’exposition brute initiale est plafonnée
à 100 % du capital et les distances de sortie de 5 % et 2,5 % sont
calculées sur la valeur absolue de l’écart à l’entrée. Un nouveau
signal admissible peut remplacer la position. Pour la règle du
retard, le rendement total détermine le signal et les deux jambes
ont le même budget initial.

### Rendement net annualisé

| Période | Adaptation AlphaBeacon 252 séances | Ancienne paire native | KO/PEP passif 50/50 |
|---|---:|---:|---:|
| Période du tutoriel, nov. 2010 → févr. 2025 | −1,83 % | +0,38 % | +7,97 % |
| Depuis la fin du tutoriel, févr. 2025 → déc. 2026 | 0,00 % | −0,53 % | +9,35 % |
| Cinq ans au 02/12/2026 | −0,50 % | −2,50 % | +8,09 % |
| Dix ans au 02/12/2026 | −1,69 % | −1,02 % | +8,62 % |

Sur la période du tutoriel, les cumuls respectifs sont **−23,16 %**,
**+5,62 %** et **+198,68 %**. L’adaptation ouvre 128 positions et son
drawdown maximal est de −25,55 %, face à −12,11 % pour la règle de
l’application et −26,80 % pour le passif. Sur cinq ans, les
drawdowns sont −8,23 %, −14,85 % et −16,52 %. Le 0,00 % après le
tutoriel correspond à zéro position ouverte. C’est une fenêtre
postérieure à la publication, déjà observée au moment de l’audit.

La fenêtre de 126 séances apporte un contre-exemple favorable sur cinq
ans (+0,32 %/an, drawdown −5,45 %), mais perd −2,99 %/an sur dix ans
et −1,39 %/an après le tutoriel. La fenêtre de 504 séances donne
−1,51 % et −2,69 %/an sur cinq et dix ans. Avec 0,24 % par ordre,
le témoin de recherche à 252 séances perd −1,34 %/an sur cinq ans
et −3,15 % sur dix ans.

## Autres résultats publiés

- Les **jusqu’à 11 % annualisés excédentaires** de Gatev, Goetzmann et
  Rouwenhorst concernent des portefeuilles de paires sélectionnées sur
  des actions américaines de 1962 à 2002. Do et Faff constatent des
  gains historiques bien plus modestes après frais et une rentabilité
  largement disparue après 2002 dans leur échantillon.
  [Gatev et al.](https://damoracapital.com/wp-content/uploads/2021/04/Pairs-Trading.pdf) ·
  [Do et Faff](https://onlinelibrary.wiley.com/doi/abs/10.1111/j.1475-6803.2012.01317.x)
- La prépublication de Graziano étudie spécifiquement KO/PEP. Sur
  100 000 USD de départ, la règle de cointégration calibrée rapporte
  +16,94 % en 2018–2023. Hors échantillon à partir de 2023, elle perd
  −28,13 % sur un seul aller-retour. Les variantes à régression mobile
  et filtre de Kalman donnent −27,16 % et −32,75 % dans cette même
  comparaison. Le faible nombre de positions limite l’inférence.
  [Prépublication et tables 4–5](https://arxiv.org/html/2609.35359v1)
- Une étude de cas Kalman annonce +42,3 % cumulés sur 2018–2023,
  soit +6,1 % par an, avec 0,5 point de base par transaction. La
  description ne fixe pas assez de paramètres pour reproduire exactement
  le signal et l’article n’expose pas de test sur une période réservée.
  L’étude Kalman–HMM de Tenyakov et Mamon met en évidence des profits
  hypothétiques sur la paire sans frais.
  [Étude de cas NordVarg](https://nordvarg.com/blog/statistical-arbitrage-strategies-from-theory-to-production#case-study-real-backtest-results-2018-2023) ·
  [Tenyakov et Mamon](https://link.springer.com/article/10.1186/s40537-017-0106-3)

## Reproduction

Relancer le notebook publié aux cellules 1–5, 7–8 et 11–16 avec
`backtesting==0.5.0` et les deux CSV de la révision citée. Pour vérifier
les identités, comparer la colonne `Close` à celle de Yahoo Finance
(`auto_adjust=False`) pour F et GM et compter les écarts absolus
inférieurs à 0,00501 USD.

Sur une base qui contient les deux historiques Yahoo, la commande suivante
crée une copie SQLite privée, vérifie que tronquer l’avenir ne modifie pas
les signaux antérieurs de la régression, puis enregistre les résultats de
la recherche sous `data/backtests/cola-pair-claims.json`.

```sh
uv run python scripts/study_cola_pair_claims.py
```

Les cours communs disponibles couvrent juin 1972 à décembre 2026. Les
tests longs démarrent en juin 1973 pour préparer les fenêtres de 252
séances. Les démarrages postérieurs repartent en espèces, ce qui explique
que les cumuls de deux sous-périodes ne se composent pas exactement.
Le test quotidien dépend des frais simulés et des seuls cours de clôture.
Il ne mesure ni les prix d’exécution intrajournaliers, ni le coût réel
d’emprunt chez un courtier. Lors du retrait ultérieur de la stratégie native, son témoin historique
a été conservé dans le script de recherche indépendant.
