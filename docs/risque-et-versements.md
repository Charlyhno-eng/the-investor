# Risque, versements et robustesse

Dans Portfolio → Analyse → Risque et versements ou dans une stratégie personnelle,
le calcul utilise toutes les lignes détenues. Il requiert au moins 61 cours
journaliers communs ajustés en euros et une variance positive pour chaque actif.
Les dates réellement couvertes sont affichées. Les cours unitaires des achats
sont les derniers cours de valorisation en euros, éventuellement de dates différentes.
Les calculs ne passent aucun ordre et ne modifient aucune quantité.

## Allocation et versement

Le formulaire propose 1 000 € à 0,5 % de frais et trois ans d’historique.
Les cibles théoriques sont positives ou nulles et totalisent 100 %, sans plafond
individuel. Elles sont calculées avant prise en compte des positions verrouillées.
La variance minimale utilise la covariance empirique des rendements simples.
La cible robuste moyenne 1 000 optimisations sur des tirages avec remise de
blocs circulaires de 20 observations, identiques pour tous les actifs d’un tirage.
La graine 42 rend les calculs reproductibles. Les quantiles 5 et 95 % décrivent
la dispersion de chaque poids. Une faible dispersion ne prouve pas une meilleure
performance. Les autres cibles sont l’équipondération, la parité de risque,
le ratio de diversification maximal et le Sharpe historique maximal à taux nul.

Le programme linéaire mixte minimise la somme des écarts absolus en euros à
la cible sur le capital augmenté du budget hors frais, plus 1,01 fois le budget
hors frais inutilisé. Ce coefficient favorise l’emploi du versement, y compris si
la cible est inaccessible. Seules les actions et ETF entiers et les cryptos
fractionnaires non verrouillés peuvent être achetés. Aucun emprunt ni vente.
Les frais réduisent la somme investissable. Le solde est inclus dans les poids
après achat. Les métriques appliquent les deux allocations fixes à la même série
historique, sans débit rétrospectif des frais uniques. Annualisation sur 252
observations, 365 pour un panier entièrement crypto.

## Risque actuel

Pour les poids w et la covariance C, la contribution relative de la ligne i vaut
wᵢ(Cw)ᵢ / (wᵀCw). Les contributions totalisent 100 % et peuvent être négatives.
L’ACP porte sur diag(w) C diag(w). Ses valeurs propres divisées par leur somme
donnent les parts p de variance. Le nombre effectif vaut exp(−Σ p log p).
Il décrit la concentration de la variance autour des axes principaux.

## Validation historique

Ouvrir « Robustesse et risque de surapprentissage » après une validation.
Une courbe nette de 120 rendements au moins permet d’estimer le Sharpe
probabiliste au seuil zéro, avec correction d’asymétrie et de kurtosis,
et une plage centrale à 90 % du Sharpe annualisé par bootstrap circulaire.
La plage est masquée si moins de 900 des 1 000 tirages sont exploitables.

Exporter les autres validations et sélectionner leurs fichiers ensemble.
Les dates doivent être strictement alignées. Un fichier regroupé est aussi
accepté, avec en-tête date puis noms, séparateurs virgules et point décimal.
Inclure toutes les variantes réellement testées, sans dupliquer la méthode
affichée ni ses rendements. Jusqu’à 200 séries au total.

- Le Sharpe déflaté (DSR) repose sur la dispersion des Sharpe journaliers des
  variantes et sur le nombre effectif d’essais indépendants renseigné.
  Les estimations PSR et DSR supposent l’indépendance temporelle des rendements.
- La PBO utilise les 70 partages de huit blocs en deux moitiés. Elle compte les
  gagnants en apprentissage classés à la médiane ou en dessous sur le complément.
  Les ex æquo en apprentissage se partagent le poids du découpage.
- La sélection chronologique choisit au début de chacun des quatre derniers
  blocs la meilleure variante sur le passé et rapporte le rendement du bloc
  suivant sur sa courbe existante. Aucun coût de transition entre courbes
  ni réentraînement de modèle. Ce diagnostic ne crée pas de données inédites.

Les routes POST /api/portfolio/quantitative et /api/portfolio/robustness
sont indépendantes des politiques de validation et de simulation existantes.
