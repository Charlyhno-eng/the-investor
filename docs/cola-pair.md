# Coca-Cola / PepsiCo · Arbitrage de paire

Cette stratégie, retirée de l’application le 3 décembre 2026, appliquait à KO et PEP une adaptation de la méthode de
distance de Gatev, Goetzmann et Rouwenhorst. L’étude publiée trie de nombreuses
paires selon leur proximité historique et rapporte les résultats de
portefeuilles de paires. Ici, les deux titres sont fixés d’avance. Les chiffres
de l’article concernent ses portefeuilles diversifiés. [Article publié](https://doi.org/10.1093/rfs/hhj020)

## Règle et exécution

- Utiliser 252 clôtures communes pour estimer l’écart-type de la différence
  entre les deux séries de rendement total, ramenées au même niveau en début
  de formation. Rebaser les deux séries au début de la fenêtre de trading de
  126 séances et employer l’écart-type figé pendant cette fenêtre.
- Au-delà de deux écarts-types, acheter le titre en retard et vendre
  l’autre à découvert. À l’entrée, allouer 50 % du capital par jambe avant
  frais et arrondi. Le produit de la vente reste en liquidités
  dans le compte simulé. Réengager la paire si un nouveau signal apparaît
  après la clôture du précédent aller-retour.
- Sortir au croisement ou à la fin de la fenêtre. Exécuter les signaux à
  la clôture commune suivante. Si l’exposition brute franchit deux fois
  les fonds propres, programmer la clôture de la paire. En cas d’épuisement
  du capital entre deux clôtures, arrêter le compte simulé à zéro.
- Valoriser en USD. Les dividendes en espèces sont crédités sur la jambe
  longue et débités sur la jambe courte. Appliquer le taux de transaction
  sur chaque ordre et 1 % annuel simulé sur le montant emprunté. Le
  taux d’emprunt, la disponibilité des titres et la marge réelle dépendent
  du courtier. Le modèle ignore la fiscalité et les intérêts sur espèces.
- Comparer à un portefeuille passif qui investit 50 % par titre à la première
  clôture d’exécution, puis conserve ses positions et les dividendes en
  espèces. Les deux comptes partagent les mêmes frais par ordre et le même
  réglage de titres entiers. Les positions ouvertes en fin de test sont
  valorisées au dernier cours.

## Validation et simulation

L’ancienne entrée native importait les historiques et dividendes de KO et PEP
au premier calcul si nécessaire. Les deux modes proposaient un lot de 1 000
tirages ou un parcours individuel avec les deux courbes en base 100.

Le générateur tire ensemble les variations de clôture et les rendements de
dividendes des deux titres. Il utilise des blocs de longueur moyenne de 63
séances et le même niveau de bruit que la simulation S&P 500. Les blocs
conservent la dépendance locale entre les deux actions, avec des raccords
artificiels entre blocs. Les résultats décrivent ce modèle historique.

## Résultats de vérification

Vérification en USD sur 13 740 clôtures communes du 1er juin 1972 au
2 décembre 2026 importées dans une base de vérification isolée. Capital de
10 000 USD, titres entiers et 0,12 % de frais par ordre.

| Test | Rendement annuel net paire / passif | Drawdown maximal paire / passif |
|---|---:|---:|
| Historique 1 an | −5,48 / +17,73 % | −9,13 / −10,07 % |
| Historique 3 ans | −1,43 / +9,81 % | −11,17 / −16,02 % |
| Historique 5 ans | −2,50 / +8,09 % | −14,85 / −16,52 % |
| Historique 10 ans | −1,02 / +8,62 % | −17,81 / −29,84 % |
| 1 000 simulations à 5 ans | +0,51 / +11,87 % | −11,72 / −29,06 % |
| 300 simulations à 10 ans | +0,60 / +10,95 % | −16,53 / −34,87 % |

La paire bat le rendement du passif sur 107 des 1 000 parcours à cinq ans
et sur 12 des 300 parcours à dix ans. Son drawdown est moins profond sur
969 et 283 parcours respectivement. Les graines initiales des lots sont
`20261203` et `20263000`. L’ancienne API acceptait le sélecteur
`strategy: "cola_pair"` sur les routes de simulation simple et multiple, et
`mode: "cola_pair"` avec les identifiants `yf-ko` et `yf-pep` sur la route
de validation. Les résultats détaillés de la vérification locale sont dans
`data/backtests/cola-pair-verification.json`.
