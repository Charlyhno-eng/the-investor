# Interface et thème

Le point d’entrée est `frontend/src/theme/index.css`, importé une fois par
`src/main.tsx`. L’ordre des imports détermine la priorité entre les règles
de même spécificité.

| Besoin | Fichier dans `src/theme` |
| --- | --- |
| Palette, police, rayons, espacements, hauteur des contrôles | `tokens.css` |
| Navigation et emplacement des volets | `shell.css` |
| Catalogue, recherche et listes latérales | `library.css` |
| Boutons, onglets, cartes, dialogues et titres partagés | `components.css` |
| Synthèse du patrimoine et suivi des positions | `portfolio.css` |
| Tableaux et visualisations spécialisés | `holdings.css`, `allocation.css`, `risk.css`, `analysis.css` |
| Outils de stratégie | `strategies.css`, `simulation.css`, `validation.css` |

Utiliser `--gutter` pour les marges de page, `--gap` entre les sections et
`--inset` à l’intérieur des cartes. Les contrôles partagent `--control` et
`--control-radius`. Les couleurs des séries tracées sur canvas sont aussi
définies dans les composants graphiques TypeScript.

La zone centrale est un conteneur CSS. Pour adapter une carte à la place
disponible quand le volet est ouvert ou fermé, utiliser une requête
`@container`. La navigation est horizontale à partir de 1 120 px. Entre 701 et
1 119 px, elle occupe une colonne compacte. Sur mobile, elle passe sur deux
lignes en haut de page. À partir de 890 px de largeur utile, la répartition
se place à droite de la courbe des titres. Garder `contain: size` sur la
courbe pour que la taille du canvas ne modifie pas celle de la grille.

Depuis `frontend/`, lancer `npm run check` puis
`npm test -- tests/e2e/layout.spec.ts tests/e2e/workspace.spec.ts`.
Contrôler aussi les libellés longs, les grands montants, la navigation au
clavier et les tableaux avec le volet ouvert puis fermé.

## Revue en images

Depuis `frontend/`, lancer cette commande pour générer les captures sur
ordinateur et mobile avec les données fictives des tests.

```sh
INVESTOR_SCREENSHOTS=1 npm test -- visual.spec.ts --output=playwright-report/visual
```

Chaque dossier contient les captures pleine page dans l’ordre du parcours
de `tests/e2e/visual.spec.ts`. Le parcours vérifie aussi le débordement horizontal.
Les scénarios de validation, de simulation et d’analyse qui nécessitent des
réponses spécifiques ont leurs propres captures dans les tests spécialisés.
Les captures servent à l’inspection humaine. Les tests de mise en page vérifient
séparément que le titre Portfolio tient sur une ligne et que la commande du
volet reste à droite entre 320 et 1 920 pixels.
