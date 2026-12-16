![The Investor — Finance quantitative, décisions éclairées](docs/assets/banner.svg)

# The Investor

The Investor est une application locale d’aide à la décision d’investissement fondée sur la finance quantitative. Elle analyse les données chiffrées des marchés pour étudier les performances, les risques et les tendances, sans intégrer l’analyse macroéconomique ni l’analyse fondamentale traditionnelle des entreprises. **Elle s’utilise sur des entreprises préalablement sélectionnées pour leur solidité et leurs très bons fondamentaux.** Sans cette sélection, les signaux quantitatifs peuvent conduire à de mauvaises décisions : l’application ne permet pas, à elle seule, de juger la qualité d’une entreprise.

## Quick Start

Prérequis : **Python 3.12**, **uv**, **Node.js 22 ou supérieur**, **npm** et **make**. Une connexion Internet est nécessaire pour importer et actualiser les données.

```sh
git clone https://github.com/Charlyhno-eng/the-investor.git
cd the-investor
make install
make import
```

Après installation, lancer l’application depuis la racine du projet.

```sh
make start
```

La commande compile l’interface, démarre les deux services sans surveillance des fichiers et ouvre [l’application](http://localhost:5173). Ctrl+C arrête les deux services. Au premier démarrage après la mise à jour, ouvrez d’abord l’application dans le navigateur et à l’adresse qui contiennent vos données. Si vous utilisiez [127.0.0.1](http://127.0.0.1:5173), utilisez cette adresse pour la reprise.

Le portefeuille, le journal, les comptes, les stratégies, les favoris, les actifs masqués et les réglages momentum sont partagés via `data/profile.sqlite3`. Sauvegardez ce fichier avec l’application arrêtée. Tous les navigateurs ayant accès au serveur local utilisent le même profil sans authentification. Gardez le serveur sur la boucle locale. Les onglets visibles vérifient les mises à jour toutes les trois secondes et au retour dans la fenêtre. Après une saisie, un bouton permet de recharger les données. Si deux versions divergent, une boîte de dialogue propose de choisir laquelle privilégier et conserve une copie des deux dans le stockage du navigateur sous une clé `investor-profile-backup-…`.

En développement, `make api` et `make web` restent disponibles séparément. La [documentation de l’API](http://127.0.0.1:8000/docs) est accessible pendant l’exécution.

Ajouter ensuite les actions choisies depuis l’interface ; l’API assure leur import et leur actualisation en arrière-plan.

Les méthodes de calcul, les sources de données et les commandes complémentaires sont détaillées dans la [documentation technique](docs/guide-technique.md).

Le [journal des essais et des décisions](docs/journal-des-essais.md) rassemble les recherches sur les stratégies, leurs résultats favorables et défavorables, les limites et les décisions retenues.
