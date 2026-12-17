type CompanyProfile = {
  position: string;
  competitors: string;
  advantage: string;
  reference: string;
  activity: string;
  description: string;
  detail: string;
  activities: string[];
  website: string;
};

const ferrari: CompanyProfile = {
  activity: "Voitures de sport de luxe et compétition",
  description:
    "Ferrari conçoit et assemble à Maranello des voitures de sport pour la route et les circuits. Aux modèles de série s’ajoutent des éditions limitées comme la F80. Les clients peuvent choisir les matériaux, les couleurs et les finitions sur mesure.",
  detail:
    "Après la livraison, Ferrari vend des pièces et assure l’entretien et la restauration des voitures. La Scuderia Ferrari apporte des revenus de sponsoring et donne à la marque une visibilité mondiale en Formule 1. Ferrari exploite aussi son nom à travers des licences, des boutiques et des musées.",
  position:
    "Une référence des sportives de luxe, avec plusieurs rivaux directs",
  competitors:
    "Lamborghini et McLaren disputent à Ferrari les acheteurs de supercars. Pour une grande routière, le choix peut aussi se porter sur Aston Martin ou certaines Porsche. Un classement par nombre de voitures vendues reflète mal cette concurrence, car Ferrari limite volontairement sa production.",
  advantage:
    "Un concurrent peut égaler les performances d’une voiture. Il lui est plus difficile de reproduire le palmarès de Ferrari et les liens tissés avec les collectionneurs. Les séries rares et les options sur mesure soutiennent les prix. Cet avantage dépend du désir des clients. Des volumes trop élevés pourraient affaiblir l’exclusivité qui justifie ces prix.",
  activities: [
    "Voitures et personnalisation",
    "Formule 1 et sponsoring",
    "Pièces, entretien et restauration",
    "Licences et produits de marque",
  ],
  website: "www.ferrari.com",
  reference:
    "https://www.sec.gov/Archives/edgar/data/1648416/000164841626000024/race-20251231.htm",
};

export const companyProfiles: Partial<Record<string, CompanyProfile>> = {
  "yf-race.mi": ferrari,
  "yf-race": ferrari,
  "yf-2330.tw": {
    position: "Leader de la fabrication pour compte de tiers",
    competitors:
      "Au quatrième trimestre 2025, TrendForce attribuait à TSMC 70,4 % du chiffre d’affaires mondial de la fonderie, devant Samsung Foundry à 7,1 %. Ce classement exclut les puces produites pour compte propre.",
    advantage:
      "Pour les accélérateurs d’IA, TSMC transforme les plans de concepteurs comme NVIDIA en puces et peut les assembler avec la mémoire. Transférer un modèle chez Samsung ou Intel impose d’adapter sa conception puis de vérifier combien de puces fonctionnent par plaque. Ce coût protège une génération de produits, moins la suivante.",
    reference:
      "https://www.trendforce.com/presscenter/news/20260312-12965.html",
    activity: "Fabrication de puces sur commande",
    description:
      "TSMC fabrique les puces que d’autres entreprises conçoivent. Ses usines gravent les circuits sur des plaques de silicium pour des produits comme les smartphones et les serveurs.",
    detail:
      "Un concepteur de processeurs fournit les plans de ses circuits à TSMC. La production se fait par lots de plusieurs centaines de puces sur une même plaque. TSMC peut aussi réunir plusieurs composants dans un seul boîtier, par exemple un processeur et sa mémoire.",
    activities: [
      "Gravure sur silicium",
      "Assemblage de puces",
      "Tests électriques",
    ],
    website: "www.tsmc.com",
  },
  "yf-aapl": {
    position: "Un écosystème intégré face à Android",
    competitors:
      "Samsung et Xiaomi concurrencent l’iPhone. Google est à la fois un concurrent avec les Pixel et le fournisseur d’Android pour de nombreux fabricants. La force d’Apple tient au contrôle conjoint des appareils, des puces et du logiciel.",
    advantage:
      "Changer de téléphone peut aussi obliger à remplacer sa montre, transférer ses photos et modifier ses habitudes familiales. Cet obstacle est bien plus faible pour un premier acheteur ou pour quelqu’un qui utilise déjà des services disponibles sur les deux systèmes.",
    reference:
      "https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm",
    activity: "Appareils et services numériques",
    description:
      "Apple conçoit l’iPhone, le Mac et l’Apple Watch ainsi que leurs systèmes d’exploitation. Elle vend aussi des abonnements au stockage en ligne avec iCloud et à la musique avec Apple Music.",
    detail:
      "Les appareils fonctionnent ensemble grâce aux logiciels de la marque. Une photo prise sur un iPhone peut ainsi apparaître sur un Mac via iCloud. Après la vente de l’appareil, Apple continue de percevoir des revenus sur les abonnements et certains achats dans l’App Store.",
    activities: [
      "iPhone et Mac",
      "Montres et écouteurs",
      "Services par abonnement",
    ],
    website: "www.apple.com/fr/",
  },
  "yf-aca.pa": {
    position: "Une banque appuyée sur un réseau mutualiste",
    competitors:
      "En France, les réseaux de BNP Paribas, BPCE et Crédit Mutuel proposent aussi crédit, assurance et épargne. Crédit Agricole S.A. s’appuie sur les caisses régionales pour distribuer les produits de ses filiales. La société cotée ne détient pas l’ensemble de ce réseau.",
    advantage:
      "Amundi peut répartir les coûts de gestion d’un fonds sur les encours de nombreux réseaux bancaires. L’accès aux épargnants compte autant que le produit. Les banques en ligne et les fonds indiciels à faibles frais limitent toutefois les commissions possibles.",
    reference: "https://www.credit-agricole.com/en/pdfPreview/124380#page=196",
    activity: "Banque, épargne et assurance",
    description:
      "Crédit Agricole S.A. regroupe notamment LCL, des banques à l’étranger et des filiales spécialisées. Elles financent des projets, gèrent l’épargne et assurent les particuliers et les entreprises.",
    detail:
      "Un client peut obtenir un prêt immobilier auprès de sa banque, assurer son logement avec Pacifica et placer son épargne dans un fonds géré par Amundi. Ces filiales travaillent aussi avec les caisses régionales du Crédit Agricole, qui distribuent leurs produits.",
    activities: ["Crédit immobilier", "Gestion d’actifs", "Assurance vie"],
    website: "www.credit-agricole.com",
  },
  "yf-ai.pa": {
    position: "Un des grands fournisseurs mondiaux de gaz",
    competitors:
      "Linde et Air Products rivalisent avec Air Liquide pour équiper les grands sites industriels. Les clients comparent le coût du gaz livré, sa pureté et les garanties de continuité. La concurrence est particulièrement forte avant la construction d’une unité.",
    advantage:
      "Une usine de puces a besoin de gaz très purs en continu. Une fois les canalisations raccordées et les procédés validés, remplacer le fournisseur devient difficile. Pour des bouteilles standard livrées par camion, les solutions de remplacement sont plus nombreuses.",
    reference:
      "https://www.airliquide.com/sites/airliquide.com/files/2026-04/air-liquide-2025-universal-registration-document-eaccessible.pdf#page=28",
    activity: "Gaz pour l’industrie et la santé",
    description:
      "Air Liquide produit et livre notamment de l’oxygène, de l’azote et de l’hydrogène. Ses clients vont des hôpitaux qui soignent les patients sous oxygène aux usines qui fabriquent des puces électroniques.",
    detail:
      "Pour un grand site industriel, le groupe peut construire une unité de production sur place et livrer le gaz en continu par canalisation. Pour de plus petits volumes, il livre des bouteilles ou remplit des réservoirs par camion.",
    activities: [
      "Gaz industriels",
      "Oxygène médical",
      "Gaz pour l’électronique",
    ],
    website: "www.airliquide.com/fr",
  },
  "yf-air.pa": {
    position: "Un duopole sur les grands avions de ligne",
    competitors:
      "Airbus et Boeing se partagent l’essentiel du marché des grands avions commerciaux. Le C919 de COMAC vise aussi le segment de l’A320 et du 737. Sur les hélicoptères, Airbus affronte plutôt Leonardo et Bell.",
    advantage:
      "Une flotte homogène simplifie la formation des pilotes, le stockage des pièces et la maintenance. Cela favorise le constructeur déjà présent. Mais sans moteurs et équipements livrés à temps par ses fournisseurs, Airbus ne peut pas remettre un avion complet au client.",
    reference:
      "https://www.airbus.com/sites/default/files/2026-02/airbus_se_report_of_the_board_of_directors_fy_2025_1.pdf#page=130",
    activity: "Avions, hélicoptères et satellites",
    description:
      "Airbus construit des avions de ligne comme l’A320 et l’A350 pour les compagnies aériennes. Le groupe fabrique aussi des hélicoptères de secours, des avions militaires et des satellites.",
    detail:
      "Pour livrer un avion de ligne, Airbus coordonne des fournisseurs de moteurs, de sièges et de systèmes électroniques, puis assemble et teste l’appareil. Après la livraison, la compagnie aérienne peut lui confier la formation des équipages et commander des pièces de rechange.",
    activities: ["Aviation commerciale", "Hélicoptères", "Défense et spatial"],
    website: "www.airbus.com",
  },
  "yf-am.pa": {
    position: "Deux marchés avec des rivaux différents",
    competitors:
      "Le Rafale rencontre notamment le F-35 de Lockheed Martin, l’Eurofighter Typhoon et le Gripen de Saab. Pour les Falcon, les principaux points de comparaison sont les jets Gulfstream et Bombardier. Les décisions militaires dépendent aussi des alliances entre États.",
    advantage:
      "Dassault est responsable de l’intégration de l’avion complet, notamment des moteurs de Safran et du radar de Thales sur le Rafale. Une armée équipée dépend longtemps du constructeur pour les évolutions. Lors du prochain appel d’offres, le prix, les délais et les accords industriels peuvent faire basculer le choix.",
    reference:
      "https://www.dassault-aviation.com/wp-content/blogs.dir/1/files/2026/04/RA_2025_VF_BD.pdf#page=68",
    activity: "Avions de combat et d’affaires",
    description:
      "Dassault Aviation conçoit et assemble les avions de combat Rafale et les jets d’affaires Falcon. L’entreprise fournit aussi les pièces et les services nécessaires à leur entretien.",
    detail:
      "Les commandes militaires viennent des États, tandis que les Falcon sont destinés aux entreprises, aux particuliers et aux opérateurs de vols privés. Un même appareil peut rester en service plusieurs décennies et recevoir de nouveaux équipements au fil des révisions.",
    activities: ["Rafale", "Gamme Falcon", "Maintenance aéronautique"],
    website: "www.dassault-aviation.com",
  },
  "yf-argx.br": {
    position: "Une avance ciblée en immunologie",
    competitors:
      "Dans la myasthénie généralisée, Vyvgart fait face notamment à Rystiggo d’UCB. Les deux ciblent le récepteur FcRn. Des traitements comme Ultomiris d’Alexion interviennent sur un autre mécanisme immunitaire. Ils ne concernent pas tous les mêmes patients.",
    advantage:
      "L’expérience acquise avec les spécialistes et les données cliniques peuvent faciliter l’adoption d’une nouvelle présentation. Chaque nouvelle maladie exige toutefois ses propres preuves. Une avance sur une indication ne donne pas une exclusivité sur toutes les maladies auto-immunes.",
    reference: "https://www.ema.europa.eu/en/medicines/human/EPAR/vyvgart",
    activity: "Traitements des maladies auto-immunes",
    description:
      "argenx développe des médicaments pour les maladies où le système immunitaire attaque l’organisme. Son traitement Vyvgart est notamment utilisé contre une forme de myasthénie, une maladie qui affaiblit les muscles.",
    detail:
      "Les équipes étudient notamment le rôle des anticorps qui s’attaquent par erreur aux tissus du corps. Elles évaluent ensuite, maladie par maladie, si une même approche peut servir à développer de nouveaux traitements.",
    activities: [
      "Recherche sur les anticorps",
      "Essais cliniques",
      "Médicaments spécialisés",
    ],
    website: "argenx.com",
  },
  "yf-asmi.vi": {
    position: "Une spécialité dans le dépôt de couches atomiques",
    competitors:
      "ASM se présente comme leader du dépôt par couches atomiques. Tokyo Electron et Lam Research proposent aussi des procédés de dépôt. Le classement varie selon le matériau à déposer et la façon de traiter les plaques.",
    advantage:
      "Dans un processeur d’IA, les transistors en trois dimensions exigent des films uniformes jusque dans les creux. Une fois un procédé validé en usine, changer de machine oblige à refaire des essais. Le fabricant peut néanmoins retenir un autre équipementier pour la génération suivante.",
    reference:
      "https://investorday.asm.com/app/uploads/2025/09/ASM_ID2025_presentation.pdf#page=101",
    activity: "Machines de dépôt pour puces électroniques",
    description:
      "ASM International équipe les usines de semi-conducteurs. Ses machines déposent des couches de matière parfois épaisses d’un seul atome pour former les composants des puces.",
    detail:
      "Sur une puce, certaines couches conduisent le courant et d’autres l’isolent. La difficulté consiste à recouvrir uniformément les reliefs minuscules d’un transistor. ASM fournit les machines, les procédés de dépôt et l’assistance technique aux fabricants.",
    activities: [
      "Dépôt de couches atomiques",
      "Croissance de cristaux",
      "Entretien des machines",
    ],
    website: "www.asm.com/our-technology-products/ald",
  },
  "yf-asml.as": {
    position: "Seul fournisseur commercial en EUV",
    competitors:
      "ASML est le seul à livrer aux usines des machines de lithographie à ultraviolet extrême (EUV) pour la production en série. Sur la génération précédente, l’ultraviolet profond (DUV), Nikon et Canon restent concurrents. Une même usine utilise les deux technologies selon la finesse du motif.",
    advantage:
      "Pour un accélérateur d’IA de pointe, NVIDIA conçoit le circuit et une fonderie comme TSMC le fabrique. Elle utilise les machines EUV d’ASML pour les couches les plus fines. Les remplacer à cadence industrielle exigerait de revoir tout le procédé. Cette dépendance concerne la fabrication de nouvelles puces avancées. Un serveur déjà équipé peut exécuter un modèle sans ASML, et des puces plus anciennes font aussi tourner de l’IA.",
    reference:
      "https://www.sec.gov/Archives/edgar/data/937966/000162828026011378/asml-20251231.htm",
    activity: "Machines de lithographie",
    description:
      "ASML fabrique les machines qui projettent, à l’aide de lumière, les motifs des circuits électroniques sur des plaques de silicium. Les fabricants de puces répètent cette opération couche après couche.",
    detail:
      "La difficulté est de répéter l’opération à très grande vitesse sans décaler les couches. Dans ses machines les plus avancées, un laser frappe des gouttes d’étain pour produire la lumière. Des miroirs la dirigent sous vide vers la plaque. C’est la maîtrise simultanée de ces étapes, jusque dans la maintenance en usine, qui rend le système difficile à reproduire.",
    activities: [
      "Lithographie ultraviolette",
      "Contrôle de précision",
      "Maintenance en usine",
    ],
    website: "www.asml.com",
  },
  "yf-besi.as": {
    position: "Un spécialiste de l’assemblage de précision",
    competitors:
      "Besi affronte notamment ASMPT et Kulicke & Soffa sur certaines étapes d’assemblage. Sa spécialité est d’aligner et de fixer de minuscules composants. En collage hybride, les surfaces de deux puces sont reliées directement, sans grosses billes de soudure.",
    advantage:
      "Rapprocher calcul et mémoire peut accélérer les échanges dans les systèmes d’IA. L’intérêt des machines de Besi dépend du choix d’architecture du fabricant. D’autres techniques d’assemblage peuvent suffire lorsque leur coût est inférieur ou leur production plus fiable.",
    reference:
      "https://www.besi.com/investor-relations/press-releases/details/applied-materials-to-increase-its-strategic-investment-in-be-semiconductor-industries/",
    activity: "Assemblage de puces électroniques",
    description:
      "Besi construit des machines qui positionnent et fixent les puces sur leur support. Certaines permettent aussi d’empiler plusieurs puces et de les relier entre elles.",
    detail:
      "Après la découpe d’une plaque de silicium, il faut manipuler chaque puce sans l’endommager. Les machines de Besi alignent ses contacts avec ceux du support pour établir les connexions électriques, puis des équipements de moulage protègent l’ensemble.",
    activities: [
      "Fixation des puces",
      "Empilement de composants",
      "Mise en boîtier",
    ],
    website: "www.besi.com",
  },
  "yf-bnp.pa": {
    position: "Une banque européenne présente à plusieurs étapes",
    competitors:
      "BNP Paribas concurrence Société Générale et Crédit Agricole dans la banque de détail française. Pour financer une multinationale ou organiser une émission obligataire, elle rencontre aussi des banques internationales comme JPMorgan et HSBC.",
    advantage:
      "Un groupe implanté dans plusieurs pays peut centraliser paiements, devises et financements chez BNP Paribas. Relier sa comptabilité aux systèmes de la banque demande du travail. Les grandes entreprises gardent cependant plusieurs partenaires pour négocier les tarifs et répartir leurs risques.",
    reference:
      "https://group.bnpparibas/en/the-group/publications/group-documents",
    activity: "Banque de détail et financement des entreprises",
    description:
      "BNP Paribas tient des comptes, accorde des crédits et propose des placements aux particuliers. Elle aide aussi les grandes entreprises à financer leurs projets et à lever des fonds en Bourse.",
    detail:
      "Pour ouvrir une usine à l’étranger, une entreprise peut demander à BNP Paribas de réunir plusieurs banques autour d’un prêt et de la couvrir contre les variations de change. La banque perçoit des intérêts sur les crédits et des commissions sur ces services.",
    activities: [
      "Comptes et crédits",
      "Financement de projets",
      "Épargne et placements",
    ],
    website: "group.bnpparibas",
  },
  "yf-cofa.pa": {
    position: "Un marché concentré autour de trois groupes",
    competitors:
      "Coface fait partie des grands assureurs-crédit internationaux avec Allianz Trade et Atradius. Les fournisseurs les comparent sur la qualité des informations locales, le montant couvert par acheteur et la rapidité d’indemnisation.",
    advantage:
      "Voir les retards de paiement signalés par de nombreux assurés aide à détecter une dégradation avant la publication des comptes. Les concurrents disposent aussi de leurs propres données, et un grand fournisseur peut préférer supporter lui-même le risque d’impayé.",
    reference: "https://business-information.coface.com/us/about-us",
    activity: "Assurance contre les factures impayées",
    description:
      "Coface évalue la capacité des clients d’une entreprise à régler leurs factures. En cas d’impayé, elle aide à récupérer les sommes dues et indemnise l’entreprise selon son contrat.",
    detail:
      "Un fournisseur qui livre aujourd’hui et accorde 60 jours pour payer assume un risque pendant deux mois. Coface analyse la situation financière de l’acheteur et fixe le montant qu’elle accepte de couvrir. Cette information aide le fournisseur à décider du crédit qu’il peut accorder.",
    activities: ["Évaluation des clients", "Assurance-crédit", "Recouvrement"],
    website: "www.coface.com",
  },
  "yf-cs.pa": {
    position: "Des positions différentes selon le risque assuré",
    competitors:
      "Sur les contrats des particuliers, AXA rencontre notamment Allianz, Generali et les bancassureurs. Pour assurer des usines ou la responsabilité de multinationales, sa filiale AXA XL affronte plutôt Chubb et Zurich.",
    advantage:
      "Pour couvrir un groupe industriel dans plusieurs pays, il faut évaluer les sites, émettre des contrats locaux et coordonner les sinistres. Peu d’assureurs réunissent ces compétences partout. En automobile individuelle, le client peut comparer les prix et changer plus facilement.",
    reference:
      "https://axaxl.com/-/media/axaxl/files/pdfs/axa-xl-us-appetite-guide-print.pdf?hash=A36D972167ABBBA11D37421DF7F97F13&rev=e1fb7fcd6b684f28a8f752dd3a69f8c1&sc_lang=pt#page=11",
    activity: "Assurance des personnes et des biens",
    description:
      "AXA assure les particuliers et les entreprises contre des risques comme les accidents, les incendies et les dégâts des eaux. Le groupe propose aussi des assurances santé et des contrats d’épargne.",
    detail:
      "Pour une entreprise, un incendie peut à la fois détruire un atelier et interrompre la production. Selon les garanties choisies, AXA peut prendre en charge la remise en état des locaux et compenser une partie des revenus perdus pendant les travaux.",
    activities: [
      "Habitation et automobile",
      "Santé et prévoyance",
      "Risques professionnels",
    ],
    website: "www.axa.com",
  },
  "yf-dg.pa": {
    position: "Constructeur et exploitant de longue durée",
    competitors:
      "VINCI rencontre Eiffage et Bouygues sur les grands travaux, et des opérateurs comme Ferrovial pour certaines concessions. Une autoroute donnée a un exploitant exclusif pendant le contrat, mais plusieurs candidats peuvent concourir à son attribution.",
    advantage:
      "La capacité à financer, construire puis entretenir un ouvrage aide à chiffrer son coût sur plusieurs décennies. Une fois l’ouvrage ouvert, le trafic et les règles de péage déterminent les recettes. La concession a une échéance et peut revenir à un autre opérateur.",
    reference:
      "https://www.vinci.com/publi/vinci/vinci-2024-universal-registration-document.pdf#page=38",
    activity: "Construction et exploitation d’infrastructures",
    description:
      "VINCI construit des bâtiments, des routes et des réseaux électriques. Le groupe exploite aussi des autoroutes à péage et des aéroports dans le cadre de contrats de longue durée.",
    detail:
      "Les travaux et les concessions suivent deux calendriers différents. Pour un chantier, VINCI facture les prestations au fil des travaux. Sur une autoroute en concession, le groupe finance et entretient l’infrastructure et perçoit des péages pendant la durée du contrat.",
    activities: [
      "Chantiers et génie civil",
      "Réseaux énergétiques",
      "Autoroutes et aéroports",
    ],
    website: "www.vinci.com",
  },
  "yf-el.pa": {
    position: "Une présence du verre jusqu’au magasin",
    competitors:
      "Zeiss et Hoya rivalisent avec EssilorLuxottica sur les verres correcteurs, Safilo sur les montures et Fielmann dans la distribution. Peu de groupes combinent à cette échelle laboratoires, marques de lunettes et magasins.",
    advantage:
      "Une enseigne du groupe peut présenter une monture Ray-Ban, proposer des verres Essilor et faire réaliser le montage dans son réseau. Cette maîtrise de la distribution favorise ses produits. Un opticien indépendant peut toutefois choisir séparément monture et verrier.",
    reference: "https://www.essilorluxottica.com/en/group/strategy/",
    activity: "Verres, montures et magasins d’optique",
    description:
      "EssilorLuxottica fabrique des verres correcteurs comme les Varilux et des lunettes de marques comme Ray-Ban et Oakley. Le groupe les distribue chez les opticiens et dans ses propres enseignes.",
    detail:
      "Pour une paire de lunettes de vue, le groupe peut intervenir à chaque étape. Il conçoit la monture, adapte les verres à l’ordonnance, applique des traitements antireflets et assure la vente au client dans un magasin de son réseau.",
    activities: [
      "Verres correcteurs",
      "Montures et solaires",
      "Distribution optique",
    ],
    website: "www.essilorluxottica.com",
  },
  "yf-eli.br": {
    position: "Un monopole régional encadré",
    competitors:
      "Elia en Belgique et 50Hertz dans le nord-est de l’Allemagne gèrent chacun un territoire. TenneT et Amprion sont d’autres gestionnaires de réseau. Un industriel raccordé ne choisit pas entre eux comme il choisirait un fournisseur d’électricité.",
    advantage:
      "Construire un second réseau parallèle serait très coûteux. Le gestionnaire local est donc difficile à remplacer, notamment pour raccorder des éoliennes en mer. En contrepartie, les régulateurs encadrent les recettes autorisées et examinent les investissements.",
    reference:
      "https://investor.eliagroup.eu/-/media/project/elia/shared/documents/elia-group/publications/annual-reports/2023/20230414_integrated-annual-report-2022_full_en.pdf#page=14",
    activity: "Transport d’électricité à haute tension",
    description:
      "Elia Group exploite des réseaux électriques en Belgique et dans le nord-est de l’Allemagne. Ses équipes acheminent l’électricité des producteurs vers les distributeurs et les grands sites industriels.",
    detail:
      "Quand la production éolienne augmente en mer du Nord, il faut pouvoir transporter cette électricité vers les lieux de consommation. Le groupe construit les raccordements et surveille en temps réel les flux pour éviter de surcharger les lignes.",
    activities: [
      "Lignes à haute tension",
      "Postes électriques",
      "Équilibre du réseau",
    ],
    website: "www.eliagroup.eu",
  },
  "yf-engi.pa": {
    position: "Un rôle différent selon le contrat d’énergie",
    competitors:
      "ENGIE affronte EDF et TotalEnergies pour fournir de l’électricité. Pour les réseaux de chaleur urbains, les collectivités comparent notamment ses offres à celles de Dalkia et de Veolia. La concurrence se joue alors au moment de l’appel d’offres.",
    advantage:
      "Une fois les immeubles raccordés à une chaufferie commune, le réseau enterré est difficile à reproduire. L’exploitation reste liée à la durée du contrat. Pour un simple abonnement d’électricité, le client peut changer de fournisseur sans modifier ses installations.",
    reference:
      "https://www.engie.com/en/our-activities/infrastructures/district-heating-and-cooling-networks/",
    activity: "Production et fourniture d’énergie",
    description:
      "ENGIE produit de l’électricité avec des parcs éoliens, des installations solaires et des centrales à gaz. Le groupe fournit aussi du gaz et de l’électricité et exploite des réseaux de chaleur urbains.",
    detail:
      "Dans un quartier, ENGIE peut exploiter une chaufferie centrale et distribuer l’eau chaude à plusieurs immeubles par des canalisations enterrées. Les habitants disposent ainsi de chauffage sans que chaque bâtiment ait sa propre chaudière.",
    activities: [
      "Énergies renouvelables",
      "Fourniture de gaz",
      "Chauffage urbain",
    ],
    website: "www.engie.com",
  },
  "yf-enx.pa": {
    position: "Une Bourse intégrée face à plusieurs plateformes",
    competitors:
      "Euronext concurrence Deutsche Börse et Nasdaq pour attirer certaines cotations européennes. Une action cotée à Paris peut également se négocier sur une autre plateforme, comme Cboe Europe. Cotation et exécution d’un ordre sont deux services distincts.",
    advantage:
      "Un carnet qui réunit beaucoup d’acheteurs et de vendeurs attire de nouveaux ordres car il facilite les transactions. Euronext intervient aussi après l’échange pour sécuriser le règlement. Les courtiers peuvent néanmoins acheminer leurs ordres ailleurs si le prix obtenu est meilleur.",
    reference: "https://www.euronext.com/en/about/our-journey",
    activity: "Exploitation de places boursières",
    description:
      "Euronext gère plusieurs Bourses européennes, dont celles de Paris et d’Amsterdam. Elle organise la cotation des entreprises, permet aux investisseurs d’échanger des titres et vend des données de marché.",
    detail:
      "Lorsqu’une société entre en Bourse, elle paie pour faire admettre ses actions à la cotation. Une fois les titres cotés, Euronext rapproche les ordres d’achat et de vente et distribue les cours aux banques et aux fournisseurs d’informations financières.",
    activities: [
      "Introductions en Bourse",
      "Échanges de titres",
      "Indices et données",
    ],
    website: "www.euronext.com",
  },
  "yf-fgr.pa": {
    position: "Des positions locales dans les travaux et les concessions",
    competitors:
      "Eiffage affronte VINCI et Bouygues sur les chantiers. Les travaux électriques mettent aussi ses équipes face à SPIE. Sur les autoroutes, sa filiale APRR bénéficie de droits d’exploitation limités à des axes et à une durée définis.",
    advantage:
      "Coordonner génie civil, électricité et maintenance permet de proposer un contrat unique sur un ouvrage complexe. Cet avantage pèse moins pour des travaux standardisés où des entreprises locales peuvent proposer un prix inférieur.",
    reference:
      "https://www.eiffage.com/files/live/sites/eiffagev2/files/Finance/R%C3%A9sultats/2026/Comptesconsolidesau%2031.12.25v2.pdf#page=17",
    activity: "Bâtiment, travaux publics et concessions",
    description:
      "Eiffage construit et rénove des logements, des bureaux, des ponts et des voies ferrées. Le groupe exploite également des autoroutes à péage à travers sa filiale APRR.",
    detail:
      "Sur un projet d’hôpital, différentes équipes du groupe peuvent réaliser la structure du bâtiment, installer les circuits électriques et assurer l’entretien technique après l’ouverture. Ses contrats de concession lui permettent aussi d’exploiter certains ouvrages pendant plusieurs années.",
    activities: [
      "Construction",
      "Installations électriques",
      "Réseau autoroutier",
    ],
    website: "www.eiffage.com",
  },
  "yf-gtt.pa": {
    position: "Une technologie dominante sur les grands méthaniers",
    competitors:
      "GTT domine le confinement à membranes des grands méthaniers. Les cuves sphériques de type Moss et les membranes coréennes KC-1 constituent d’autres approches. Le chantier qui construit la coque est généralement le client de GTT.",
    advantage:
      "Une fuite ou une perte d’isolation peut immobiliser le navire. Les armateurs accordent donc du poids aux années de service en mer et à la maîtrise des procédés par les chantiers. Cet avantage ne garantit aucune commande si les armateurs réduisent leurs investissements.",
    reference:
      "https://www.gtt.fr/sites/default/files/GTT%20-%202025%20Universal%20Registration%20Document%202.pdf#page=51",
    activity: "Cuves pour le transport de gaz liquéfié",
    description:
      "GTT conçoit les membranes étanches et les systèmes d’isolation des cuves de méthaniers. Les chantiers navals utilisent ses plans sous licence pour transporter du gaz naturel à très basse température.",
    detail:
      "À bord du navire, une fine membrane retient le liquide tandis que les couches isolantes limitent son réchauffement. GTT adapte la conception aux dimensions du bateau, accompagne le chantier lors de la construction et perçoit des redevances pour sa technologie.",
    activities: [
      "Cuves à membranes",
      "Isolation thermique",
      "Licences et assistance",
    ],
    website: "www.gtt.fr",
  },
  "yf-ho.pa": {
    position: "Des concurrents différents dans le civil et la défense",
    competitors:
      "Thales se classe premier en Europe pour les radars de surface dans son rapport 2024. Leonardo et Saab rivalisent avec lui dans la défense électronique. En avionique civile, les alternatives incluent Honeywell et Collins Aerospace (RTX). Pour l’identité numérique, le groupe rencontre notamment IDEMIA.",
    advantage:
      "Sur le Rafale, Dassault assemble l’avion, Safran fournit les moteurs et Thales le radar RBE2. Changer ce radar impose de revoir les interfaces, les essais en vol et la formation. Cette dépendance vaut pour une configuration précise. Une autre armée peut choisir un autre avion et ses équipements lors du renouvellement de sa flotte.",
    reference:
      "https://www.thalesgroup.com/sites/default/files/2025-08/Thales-Universal-Registration-Document-2024-EN.pdf#page=28",
    activity: "Aéronautique, défense, spatial et sécurité numérique",
    description:
      "Thales équipe les avions civils en instruments de cockpit et fournit les systèmes qui permettent aux contrôleurs de suivre le trafic aérien. Pour les armées, le groupe développe des radars, des sonars pour les navires et des communications sécurisées.",
    detail:
      "Avec Leonardo, il construit aussi des satellites d’observation et de télécommunications au sein de Thales Alenia Space. Sa branche numérique protège les données des entreprises et fournit des composants et logiciels pour les cartes bancaires et les passeports.",
    activities: [
      "Avionique et trafic aérien",
      "Défense terrestre, navale et aérienne",
      "Satellites",
      "Cybersécurité et identité numérique",
    ],
    website: "www.thalesgroup.com",
  },
  "yf-kbc.br": {
    position: "Une bancassurance ancrée localement",
    competitors:
      "En Belgique, KBC concurrence BNP Paribas Fortis, Belfius et ING. En Tchéquie, sa filiale ČSOB se mesure notamment à Česká spořitelna. La densité du réseau et la notoriété changent d’un pays à l’autre.",
    advantage:
      "Distribuer prêts et assurances dans la même application réduit les démarches pour le client et permet de partager des coûts commerciaux. Un emprunteur peut néanmoins comparer les assurances séparément et répartir ses contrats entre plusieurs établissements.",
    reference: "https://www.kbc.com/en/working-at-kbc/our-ambition.html",
    activity: "Banque et assurance de proximité",
    description:
      "KBC propose comptes courants, prêts, placements et assurances au sein d’un même réseau. Ses clients sont surtout des particuliers et des entreprises en Belgique et en Europe centrale et orientale.",
    detail:
      "Lors de l’achat d’un logement, le client peut souscrire auprès du même interlocuteur un prêt, une assurance habitation et une couverture en cas de décès. KBC perçoit des intérêts sur les prêts, des primes d’assurance et des commissions sur les placements.",
    activities: ["Banque de détail", "Prêts professionnels", "Assurances"],
    website: "www.kbc.com",
  },
  "yf-ko": {
    position: "Une marque mondiale relayée par des embouteilleurs",
    competitors:
      "Pepsi est le concurrent direct du Coca-Cola classique. Selon le pays et la boisson, le groupe affronte aussi Keurig Dr Pepper et des marques locales. La concurrence porte autant sur la place en rayon et les contrats de restauration que sur la recette.",
    advantage:
      "Un réseau dense de livraisons, de fontaines et de réfrigérateurs rend les boissons immédiatement disponibles. Un nouvel entrant doit obtenir ces emplacements. Le consommateur, lui, peut choisir une autre boisson à chaque achat sans coût de changement.",
    reference:
      "https://www.sec.gov/Archives/edgar/data/21344/000162828026010047/ko-20251231.htm",
    activity: "Marques de boissons et concentrés",
    description:
      "Coca-Cola commercialise des boissons comme Coca-Cola, Fanta et Sprite. L’entreprise vend notamment des concentrés à des partenaires qui préparent les boissons, les mettent en bouteille et les livrent aux magasins.",
    detail:
      "Le groupe définit les recettes et finance les grandes campagnes publicitaires. Les partenaires locaux gèrent une grande partie des usines, des camions et des relations avec les commerces. Pour les restaurants équipés de fontaines, la boisson est préparée sur place à partir de sirop.",
    activities: [
      "Marques de boissons",
      "Sirops et concentrés",
      "Distribution sous licence",
    ],
    website: "www.coca-colacompany.com",
  },
  "yf-ldo.mi": {
    position: "Un industriel de défense à plusieurs rôles",
    competitors:
      "Leonardo concurrence Airbus Helicopters et Bell sur les hélicoptères, Thales et Saab sur les radars. Il participe aussi avec Airbus et BAE Systems au programme Eurofighter. Deux industriels peuvent donc être associés sur un avion et rivaux sur un équipement.",
    advantage:
      "Sur un hélicoptère Leonardo, le groupe maîtrise l’intégration de l’appareil et peut assurer le soutien pendant des années. Sur un avion construit par un partenaire, son rôle dépend du partage industriel et du choix des capteurs pour chaque version.",
    reference:
      "https://www.leonardo.com/documents/15646808/32047172/Results%2Bat%2B31%2BMarch%2B2026.pdf?t=1778048937562#page=11",
    activity: "Hélicoptères et électronique de défense",
    description:
      "Leonardo construit des hélicoptères civils et militaires ainsi que des avions d’entraînement. Le groupe équipe aussi les avions et les navires de radars et de systèmes de surveillance.",
    detail:
      "Pour une mission de sauvetage en mer, Leonardo peut fournir à la fois l’hélicoptère et les capteurs qui aident l’équipage à repérer une embarcation. L’entreprise propose aussi des simulateurs de vol, des formations et un suivi technique des appareils.",
    activities: ["Hélicoptères", "Avions d’entraînement", "Radars et capteurs"],
    website: "www.leonardo.com",
  },
  "yf-lr.pa": {
    position: "Une spécialisation dans les équipements du bâtiment",
    competitors:
      "Schneider Electric et ABB concurrencent Legrand sur les installations électriques. Dans les centres de données, Vertiv propose aussi des baies et des systèmes d’alimentation. La concurrence se joue souvent produit par produit.",
    advantage:
      "Quand un centre de données ajoute des serveurs d’IA, les prises et unités de distribution doivent supporter des charges élevées. La compatibilité avec les baies installées facilite les extensions. Une installation neuve laisse davantage de choix à l’exploitant.",
    reference:
      "https://legrandgroup.com/sites/default/files/Documents_PDF_Legrand/Solutions/vertical_area/EX217014_DataCenter_Integrated_Solutions_2017_EN.pdf#page=32",
    activity: "Équipements électriques des bâtiments",
    description:
      "Legrand fabrique des prises, des interrupteurs et des tableaux électriques pour les logements et les bureaux. Il fournit aussi les baies et les systèmes d’alimentation qui équipent les centres de données.",
    detail:
      "Dans une salle informatique, ses armoires accueillent les serveurs et ses boîtiers distribuent le courant à chaque appareil. Les exploitants peuvent suivre la consommation par équipement et maintenir l’alimentation en cas de coupure grâce à des batteries de secours.",
    activities: [
      "Prises et interrupteurs",
      "Protection électrique",
      "Centres de données",
    ],
    website: "www.legrandgroup.com",
  },
  "yf-mc.pa": {
    position: "Un groupe de luxe diversifié",
    competitors:
      "Gucci chez Kering et Hermès rivalisent avec Louis Vuitton en maroquinerie. Cartier chez Richemont concurrence Tiffany et Bulgari en joaillerie. Sephora est aussi un distributeur de marques extérieures au groupe.",
    advantage:
      "Les maisons peuvent partager des savoir-faire immobiliers, des fournisseurs et des moyens de distribution tout en gardant leur identité. Un emplacement rare dans une grande capitale est difficile à reproduire. Il ne suffit toutefois pas à garantir le succès d’une nouvelle collection.",
    reference: "https://urd.lvmh.com/en/urd-2023-va_vdef.pdf#page=14",
    activity: "Maisons de luxe",
    description:
      "LVMH réunit des maisons qui créent et vendent des sacs, des vêtements, des bijoux, des parfums et des vins et spiritueux. Parmi elles figurent Louis Vuitton, Dior et Moët & Chandon. Le groupe possède aussi Sephora.",
    detail:
      "Chaque maison conserve ses équipes créatives et développe ses propres collections. Pour la maroquinerie, le groupe maîtrise une grande partie du parcours du produit, depuis le choix du cuir et la fabrication en atelier jusqu’à la vente dans ses boutiques.",
    activities: [
      "Mode et maroquinerie",
      "Parfums et cosmétiques",
      "Vins et spiritueux",
    ],
    website: "www.lvmh.com",
  },
  "yf-monc.mi": {
    position: "Une marque spécialiste du vêtement haut de gamme",
    competitors:
      "Canada Goose et Herno sont des alternatives sur les doudounes haut de gamme. Stone Island affronte également des marques de mode urbaine. Le prix dépend de l’image de marque autant que de la protection contre le froid.",
    advantage:
      "Les boutiques en propre permettent de maîtriser la présentation des collections et le niveau des remises. Cette distribution suppose de supporter les loyers et les stocks. Un hiver doux ou une évolution des goûts peut réduire les ventes sans que les coûts baissent autant.",
    reference:
      "https://www.monclergroup.com/v3/assets/blt61bda6b71f29a239/blt535c4ef78666460a/69c3e95b57432eb13c460cc2/Report_GOVERNANCE_2025_ENG.pdf#page=6",
    activity: "Vêtements haut de gamme",
    description:
      "Moncler conçoit et vend des vêtements sous les marques Moncler et Stone Island. Ses collections comprennent notamment des doudounes, des vestes techniques et des accessoires, vendus en boutique et en ligne.",
    detail:
      "Moncler décline ses vêtements de montagne en collections destinées à la ville. Stone Island travaille notamment sur la teinture et le traitement des tissus. Les deux marques distribuent leurs collections dans leurs propres magasins et chez des revendeurs sélectionnés.",
    activities: [
      "Doudounes Moncler",
      "Collections Stone Island",
      "Boutiques et vente en ligne",
    ],
    website: "www.monclergroup.com",
  },
  "yf-msft": {
    position: "Un acteur du cloud déjà présent au bureau",
    competitors:
      "Azure affronte Amazon Web Services et Google Cloud. Au bureau, Google Workspace concurrence Microsoft 365. Un client peut conserver Excel et Teams tout en hébergeant ses applications chez un autre fournisseur.",
    advantage:
      "Microsoft achète des capacités de calcul, les loue sur Azure et intègre des assistants d’IA dans ses logiciels. Les comptes utilisateurs, les autorisations et les documents déjà organisés facilitent le déploiement. Un modèle concurrent peut toutefois être utilisé depuis les mêmes applications.",
    reference: "https://www.microsoft.com/investor/reports/ar25/index.html",
    activity: "Logiciels et informatique en ligne",
    description:
      "Microsoft édite Windows et les applications Microsoft 365 comme Word et Excel. Avec Azure, les entreprises louent de la puissance de calcul et du stockage pour faire fonctionner leurs propres applications.",
    detail:
      "Une entreprise peut payer un abonnement par salarié pour la messagerie et les outils de travail, puis une facture variable selon les ressources utilisées sur Azure. Microsoft touche aussi les particuliers avec les consoles Xbox, les jeux et le catalogue par abonnement Game Pass.",
    activities: ["Microsoft 365", "Azure", "Xbox et jeux vidéo"],
    website: "www.microsoft.com/fr-fr/",
  },
  "yf-nex.pa": {
    position: "Un cercle restreint pour les grandes liaisons en mer",
    competitors:
      "Prysmian et NKT figurent parmi les rivaux de Nexans pour les câbles sous-marins à haute tension. Les câbles destinés aux bâtiments sont un marché différent, avec davantage de fournisseurs et une logistique plus locale.",
    advantage:
      "Une liaison en mer exige des kilomètres de câble sans défaut, une usine disponible et un navire de pose au bon moment. Réunir ces moyens limite le nombre de candidats. Un retard sur un seul projet peut en revanche mobiliser durablement le navire.",
    reference:
      "https://www.nexans.com/electrification-solutions/markets/transmission/",
    activity: "Câbles pour les réseaux électriques",
    description:
      "Nexans fabrique et installe des câbles qui transportent l’électricité jusqu’aux bâtiments. Ses câbles sous-marins relient notamment les parcs éoliens en mer au réseau terrestre.",
    detail:
      "Pour un raccordement en mer, Nexans étudie le tracé, fabrique de grandes longueurs de câble et les déroule depuis un navire spécialisé. À terre, ses câbles alimentent aussi les quartiers, les usines et les installations électriques des logements.",
    activities: [
      "Câbles sous-marins",
      "Réseaux de distribution",
      "Câblage des bâtiments",
    ],
    website: "www.nexans.com",
  },
  "yf-nvda": {
    position: "Une position forte dans le calcul pour l’IA",
    competitors:
      "AMD propose les accélérateurs Instinct. Google avec ses TPU et Amazon avec Trainium développent aussi des puces pour leurs propres centres de données. Ces groupes peuvent être simultanément clients de NVIDIA et concepteurs de solutions concurrentes.",
    advantage:
      "NVIDIA conçoit les puces, les interconnexions et les logiciels CUDA, puis confie la fabrication à des fondeurs comme TSMC. Adapter un programme très optimisé pour CUDA peut coûter cher. Pour des tâches répétitives bien définies, une puce dédiée peut offrir une alternative économique.",
    reference:
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm",
    activity: "Processeurs graphiques et calcul intensif",
    description:
      "NVIDIA conçoit des processeurs qui effectuent de nombreux calculs en parallèle. Ils servent à afficher les images des jeux vidéo et à entraîner des modèles d’intelligence artificielle dans les centres de données.",
    detail:
      "NVIDIA confie la fabrication de ses puces à des usines spécialisées. Elle fournit aussi les cartes, les équipements réseau et les logiciels nécessaires pour faire travailler ensemble des milliers de processeurs. Les développeurs utilisent notamment ses outils CUDA pour programmer ces calculs.",
    activities: ["Cartes GeForce", "Serveurs pour l’IA", "Logiciels CUDA"],
    website: "www.nvidia.com/fr-fr/",
  },
  "yf-or.pa": {
    position: "Un leader mondial de la beauté sur plusieurs circuits",
    competitors:
      "L’Oréal affronte Estée Lauder dans le prestige, Beiersdorf dans les soins et Procter & Gamble dans les produits capillaires. Sa place mondiale dans la beauté ne signifie pas que chacune de ses marques arrive en tête dans chaque pays.",
    advantage:
      "La recherche sur une formule peut servir plusieurs marques, avec des textures, des prix et des canaux différents. Obtenir une présence simultanée en pharmacie, en salon et en grande surface est coûteux. Une petite marque peut néanmoins trouver rapidement son public en ligne.",
    reference:
      "https://www.loreal-finance.com/en/annual-report-2025/financial-performance",
    activity: "Cosmétiques et soins capillaires",
    description:
      "L’Oréal développe et commercialise des produits de soin, du maquillage, des parfums et des colorations. Ses marques, dont Garnier, Lancôme et La Roche-Posay, sont distribuées en grande surface, en parfumerie et en pharmacie.",
    detail:
      "Les laboratoires du groupe élaborent les formules et testent la texture, la tenue ou la facilité d’application. Le même savoir-faire sert différents publics, du coiffeur qui réalise une coloration en salon au particulier qui achète une crème en pharmacie.",
    activities: [
      "Soins de la peau",
      "Maquillage et parfums",
      "Produits capillaires",
    ],
    website: "www.loreal.com",
  },
  "yf-ora.pa": {
    position: "Un opérateur de réseau et un vendeur de forfaits",
    competitors:
      "En France, Orange se mesure à Free, Bouygues Telecom et SFR sur les abonnements. Sur le marché de gros, d’autres opérateurs peuvent lui louer l’accès à une partie du réseau pour proposer leurs propres forfaits.",
    advantage:
      "Déployer de la fibre dans une rue exige des travaux et des accords d’accès. Posséder l’infrastructure donne une place durable à Orange, même si le foyer change de marque. L’accès réglementé au réseau et la portabilité des numéros facilitent la concurrence commerciale.",
    reference:
      "https://wholesale.orange.com/france/fr/actualites/fibre-dediee/",
    activity: "Téléphonie et accès à Internet",
    description:
      "Orange déploie des réseaux mobiles et de fibre optique pour vendre des forfaits téléphoniques et des abonnements Internet. L’opérateur relie aussi les sites des entreprises et sécurise leurs communications.",
    detail:
      "Pour raccorder un foyer, Orange déploie la fibre, installe la box et assure le dépannage pendant l’abonnement. Pour une enseigne de magasins, ses équipes peuvent relier les caisses au siège et surveiller le réseau pour détecter les incidents.",
    activities: ["Téléphonie mobile", "Fibre optique", "Réseaux d’entreprise"],
    website: "www.orange.com",
  },
  "yf-pep": {
    position: "Deux réseaux de concurrence en grande distribution",
    competitors:
      "Coca-Cola est son rival direct dans les sodas. Sur les biscuits apéritifs et les chips, PepsiCo rencontre notamment les marques des distributeurs et des producteurs régionaux. Une enseigne peut vendre ses boissons et choisir un autre fournisseur de snacks.",
    advantage:
      "Sur les marchés où ses équipes livrent en magasin, PepsiCo peut réapprovisionner rapidement les produits et organiser les promotions. Un volume élevé amortit les tournées. Les distributeurs gardent toutefois la maîtrise de l’espace en rayon et du prix de leurs propres marques.",
    reference:
      "https://www.sec.gov/Archives/edgar/data/77476/000130817926000172/pep015012-ars.pdf#page=15",
    activity: "Boissons et produits apéritifs",
    description:
      "PepsiCo fabrique et distribue des boissons comme Pepsi et Gatorade. Le groupe vend aussi des produits alimentaires, notamment les chips Lay’s et Doritos et les céréales Quaker.",
    detail:
      "Pour ses chips, le groupe s’approvisionne en pommes de terre ou en maïs, transforme ces matières premières en usine et conditionne les produits en sachets. Dans certains marchés, ses équipes livrent directement les magasins et réapprovisionnent les rayons.",
    activities: [
      "Boissons",
      "Chips et biscuits apéritifs",
      "Produits céréaliers",
    ],
    website: "www.pepsico.com",
  },
  "yf-pltr": {
    position: "Un spécialiste de l’intégration de données opérationnelles",
    competitors:
      "Databricks et Snowflake couvrent une partie du travail sur les données. Un client peut aussi assembler ses propres outils avec un intégrateur. Pour certains contrats publics, les exigences de sécurité réduisent le nombre de fournisseurs possibles.",
    advantage:
      "Palantir se situe entre les bases de données, les modèles d’IA et les équipes qui prennent les décisions. Reproduire les droits d’accès et les règles d’une usine peut être long. Si le besoin se limite à un tableau de bord, cette intégration apporte beaucoup moins.",
    reference:
      "https://www.sec.gov/Archives/edgar/data/1321655/000132165526000011/pltr-20251231.htm",
    activity: "Logiciels d’analyse de données",
    description:
      "Palantir aide les entreprises et les administrations à réunir des données issues de plusieurs systèmes. Une usine peut par exemple croiser ses commandes, ses stocks et ses délais de livraison pour ajuster sa production.",
    detail:
      "Si un fournisseur annonce un retard, les responsables peuvent voir quelles commandes seront touchées et comparer plusieurs solutions avant de déplacer du stock. Palantir fournit le logiciel, configure les accès selon les métiers et accompagne les équipes qui le déploient.",
    activities: [
      "Intégration de données",
      "Planification des opérations",
      "Applications d’IA",
    ],
    website: "www.palantir.com",
  },
  "yf-pry.mi": {
    position: "Un grand câblier présent de l’usine au navire",
    competitors:
      "Nexans et NKT sont des rivaux directs sur les interconnexions sous-marines à haute tension. En fibre optique, Prysmian se mesure aussi à Corning. Les capacités industrielles utiles diffèrent fortement entre ces marchés.",
    advantage:
      "Pouvoir fabriquer, transporter et installer une liaison complète réduit le nombre d’intervenants à coordonner pour le gestionnaire de réseau. La flotte de navires est longue à constituer, mais elle devient aussi une charge si les chantiers sont décalés.",
    reference:
      "https://www.prysmian.com/en/media/press-releases/prysmian-takes-delivery-of-alessandro-volta-the-worlds-most-advanced-submarine-cable-laying-vessel-ahead-of-its-london-christening-in-2027",
    activity: "Câbles électriques et fibre optique",
    description:
      "Prysmian fournit des câbles aux gestionnaires de réseaux électriques et aux opérateurs télécoms. Le groupe installe notamment des liaisons électriques sous-marines entre pays et fabrique de la fibre optique pour Internet.",
    detail:
      "Pour relier deux réseaux séparés par la mer, Prysmian conçoit un câble adapté à la profondeur et à la puissance à transporter. Ses navires le posent sur le fond marin et les équipes réalisent les raccordements aux installations terrestres.",
    activities: [
      "Interconnexions électriques",
      "Câbles industriels",
      "Fibre optique",
    ],
    website: "www.prysmian.com",
  },
  "yf-rms.pa": {
    position: "Une maison intégrée autour de la maroquinerie",
    competitors:
      "Louis Vuitton, Chanel et Bottega Veneta proposent aussi des sacs de luxe. Hermès se distingue par la place de ses ateliers, la formation interne des artisans et un réseau de distribution qu’elle contrôle étroitement.",
    advantage:
      "Former les artisans et garantir une qualité homogène prend du temps. Cela rend difficile une reproduction rapide de son offre, mais limite aussi la vitesse à laquelle Hermès peut augmenter sa propre production. Les clients restent libres de changer de maison.",
    reference: "https://finance.hermes.com/en/strategy/",
    activity: "Maroquinerie et artisanat de luxe",
    description:
      "Hermès fabrique et vend des articles en cuir, notamment les sacs Birkin et Kelly. Ses ateliers produisent aussi des carrés de soie, des vêtements, des bijoux et des objets pour la maison.",
    detail:
      "La sellerie, métier d’origine de la maison, se retrouve dans le choix des cuirs et les techniques de couture des sacs. Hermès distribue ses collections principalement dans son réseau de boutiques et propose également des services de réparation pour prolonger la vie des objets.",
    activities: [
      "Sacs et sellerie",
      "Soie et prêt-à-porter",
      "Montres et bijoux",
    ],
    website: "www.hermes.com",
  },
  "yf-saf.pa": {
    position: "Une place qui dépend du modèle d’avion",
    competitors:
      "CFM International, détenue par Safran et GE Aerospace, fournit le seul moteur proposé sur le Boeing 737 MAX. Sur la famille A320neo, son LEAP concurrence le moteur GTF de Pratt & Whitney. Le choix dépend donc du programme.",
    advantage:
      "Une fois le moteur sélectionné, changer de famille suppose de revoir pièces, outillage et formation. Le parc en service soutient la demande de maintenance pendant des années. Une compagnie peut cependant choisir un autre motoriste lors d’une commande future si l’avion le permet.",
    reference:
      "https://www.safran-group.com/pressroom/boc-aviation-announces-order-300-leap-engines-2026-07-20",
    activity: "Moteurs et équipements aéronautiques",
    description:
      "Safran développe avec GE Aerospace les moteurs LEAP qui équipent notamment des Airbus A320neo et des Boeing 737 MAX. Le groupe assure aussi la maintenance des moteurs et fabrique des trains d’atterrissage et des sièges.",
    detail:
      "La livraison du moteur marque le début d’une longue relation avec la compagnie aérienne. Après de nombreux vols, le moteur revient en atelier pour être démonté, inspecté et remis en service. Les réparations et les pièces de rechange génèrent alors de nouvelles ventes.",
    activities: [
      "Moteurs d’avions",
      "Trains d’atterrissage",
      "Équipements de cabine",
    ],
    website: "www.safran-group.com",
  },
  "yf-san.pa": {
    position: "Des positions par médicament et par maladie",
    competitors:
      "Sanofi partage le développement de Dupixent avec Regeneron. Dans la dermatite atopique, des traitements de LEO Pharma et d’AbbVie figurent parmi les alternatives. Pour les vaccins, les concurrents incluent GSK, Pfizer et MSD selon la maladie.",
    advantage:
      "La protection d’un médicament repose sur ses brevets, ses résultats cliniques et les indications autorisées. Produire un anticorps à grande échelle ajoute une difficulté industrielle. Les protections expirent et un traitement différent peut s’imposer bien avant leur échéance.",
    reference:
      "https://www.sanofi.com/assets/dotcom/pressreleases/2026/2026-01-29-06-30-00-3228191-en.pdf#page=15",
    activity: "Médicaments et vaccins",
    description:
      "Sanofi développe et fabrique des médicaments contre des maladies comme l’asthme et la dermatite atopique. Ses usines produisent aussi des vaccins, notamment contre la grippe.",
    detail:
      "Le groupe suit les médicaments depuis la recherche en laboratoire jusqu’à la production industrielle. Pour un vaccin, il faut notamment fabriquer la substance active, contrôler chaque lot et organiser les livraisons aux professionnels de santé en amont des campagnes de vaccination.",
    activities: ["Immunologie", "Maladies rares", "Vaccins"],
    website: "www.sanofi.com",
  },
  "yf-sgo.pa": {
    position: "Une industrie où la proximité compte",
    competitors:
      "Knauf concurrence Saint-Gobain dans les plaques de plâtre et ROCKWOOL dans les isolants. Pour les vitrages, le groupe rencontre notamment AGC. Les parts de marché varient selon le matériau et le rayon de livraison.",
    advantage:
      "Transporter des plaques lourdes ou de la laine isolante volumineuse coûte cher. Une usine proche des chantiers et un réseau de négoces bien approvisionnés facilitent les livraisons rapides. Cet avantage local s’estompe là où un concurrent est mieux implanté.",
    reference:
      "https://www.saint-gobain.com/sites/saint-gobain.com/files/media/document/Saint-Gobain%20RI%202024%20pap%20ENG%20lite.pdf#page=43",
    activity: "Matériaux de construction et d’isolation",
    description:
      "Saint-Gobain fabrique des vitrages, des plaques de plâtre, des mortiers et des isolants. Le groupe fournit aussi les artisans sur leurs chantiers grâce à des enseignes comme Point.P.",
    detail:
      "Lors d’une rénovation, un artisan peut associer de la laine de verre Isover pour limiter les pertes de chaleur, des plaques de plâtre Placo pour habiller les murs et du double vitrage pour les fenêtres. Le groupe intervient ainsi sur plusieurs parties du même bâtiment.",
    activities: [
      "Isolation thermique",
      "Vitrages",
      "Distribution de matériaux",
    ],
    website: "www.saint-gobain.com",
  },
  "yf-stmpa.pa": {
    position: "Un fabricant intégré de puces spécialisées",
    competitors:
      "Infineon, NXP et Renesas concurrencent ST dans l’automobile. Pour les capteurs de mouvement, Bosch Sensortec fournit aussi des composants aux fabricants d’appareils. Ces marchés ont des exigences différentes de celles des grands processeurs d’IA.",
    advantage:
      "Un constructeur valide ses puces pour une plage de température et une durée de vie précises. Remplacer un composant peut obliger à tester de nouveau toute la carte. Pour le prochain modèle, le constructeur peut sélectionner un autre fournisseur ou prévoir deux sources dès le départ.",
    reference:
      "https://www.st.com/content/st_com/en/products/microcontrollers-microprocessors/automotive-microcontrollers/stellar-32-bit-automotive-mcus/stellar-e-electrification.html",
    activity: "Composants électroniques et capteurs",
    description:
      "STMicroelectronics conçoit et fabrique des puces qui commandent les appareils électroniques. Ses composants servent par exemple à détecter les mouvements d’un téléphone ou à contrôler le moteur d’une voiture électrique.",
    detail:
      "Dans une voiture électrique, des capteurs mesurent la position de certaines pièces, un microcontrôleur traite les informations et des composants de puissance dosent l’énergie envoyée au moteur. ST fournit ces différentes familles de puces aux équipementiers automobiles.",
    activities: [
      "Microcontrôleurs",
      "Capteurs de mouvement",
      "Électronique de puissance",
    ],
    website: "www.st.com",
  },
  "yf-su.pa": {
    position: "Un fournisseur de l’infrastructure électrique de l’IA",
    competitors:
      "Schneider rencontre Siemens dans les automatismes, ABB et Eaton dans la distribution électrique, Vertiv dans l’alimentation et le refroidissement des centres de données. Un même site peut associer les équipements de plusieurs marques.",
    advantage:
      "Les serveurs d’IA exigent du courant stable et une évacuation efficace de la chaleur. Schneider peut réunir protection, alimentation de secours, refroidissement et supervision. Ces fonctions sont indispensables au site, mais un exploitant peut les acheter séparément chez d’autres fournisseurs.",
    reference:
      "https://www.se.com/ww/en/work/solutions/data-centers-and-networks/",
    activity: "Gestion électrique et automatisation",
    description:
      "Schneider Electric fournit des disjoncteurs, des tableaux électriques et des systèmes d’alimentation de secours. Ses automates et logiciels pilotent aussi des lignes de production et suivent la consommation d’énergie des bâtiments.",
    detail:
      "Dans une usine, un automate peut arrêter un convoyeur lorsqu’un capteur détecte un blocage. En parallèle, les compteurs électriques et les logiciels de Schneider aident le responsable du site à repérer quelles machines consomment le plus et à quel moment.",
    activities: [
      "Distribution électrique",
      "Automatisation industrielle",
      "Alimentation de secours",
    ],
    website: "www.se.com/fr/fr/",
  },
  "yf-te.pa": {
    position: "Un spécialiste des grands projets de gaz liquéfié",
    competitors:
      "Bechtel et JGC figurent parmi les autres groupes capables de réaliser de grandes unités de liquéfaction. Selon le projet, les ingénieristes peuvent aussi former un consortium pour se répartir les travaux et les risques.",
    advantage:
      "Le propriétaire du terminal choisit une équipe capable de coordonner technologies, fournisseurs et chantier jusqu’aux essais de production. Les références sur des usines déjà en service comptent beaucoup. Une erreur de chiffrage sur un contrat à prix fixe peut cependant coûter cher.",
    reference:
      "https://www.ten.com/en/media/press-releases/technip-energies-receives-full-notice-proceed-major-epc-contract-commonwealth",
    activity: "Ingénierie de grandes installations énergétiques",
    description:
      "Technip Energies conçoit des usines et en coordonne la construction pour les industriels de l’énergie et de la chimie. Elle réalise notamment des installations qui refroidissent le gaz naturel pour le liquéfier avant son transport par bateau.",
    detail:
      "Avant le début des travaux, ses ingénieurs définissent les étapes de transformation et dimensionnent les équipements. Le groupe peut ensuite acheter les machines, superviser les travaux sur place et accompagner le client lors du démarrage de l’usine.",
    activities: [
      "Liquéfaction du gaz",
      "Chimie industrielle",
      "Production d’hydrogène",
    ],
    website: "www.ten.com",
  },
  "yf-tpro.mi": {
    position: "Un spécialiste du test avant assemblage",
    competitors:
      "FormFactor et Japan Electronic Materials proposent aussi des cartes de test. Les constructeurs de machines de test, comme Advantest, fournissent un équipement complémentaire. La carte de Technoprobe assure le contact entre la machine et la puce.",
    advantage:
      "Pour un processeur d’IA coûteux à assembler avec sa mémoire, repérer un défaut avant l’assemblage évite de perdre d’autres composants. La précision des pointes compte beaucoup. Le fabricant peut qualifier plusieurs fournisseurs ou changer de carte à la génération suivante.",
    reference:
      "https://www.technoprobe.com/wp-content/uploads/2025/09/dbAccess-EU-TMT-Conference.pdf#page=14",
    activity: "Test des puces électroniques",
    description:
      "Technoprobe fabrique des cartes équipées de minuscules pointes qui touchent les circuits sur une plaque de silicium. Elles permettent de repérer les puces défectueuses avant de les découper et de les assembler.",
    detail:
      "Chaque modèle de puce possède sa propre disposition de contacts. Technoprobe adapte donc la carte au circuit à tester. Une machine envoie des signaux à travers les pointes et mesure les réponses pour vérifier que chaque puce fonctionne comme prévu.",
    activities: ["Cartes de test", "Pointes de contact", "Contrôle électrique"],
    website: "www.technoprobe.com",
  },
  "yf-trn.mi": {
    position: "Un monopole national réglementé",
    competitors:
      "Terna gère le réseau italien de transport d’électricité. RTE en France et Elia en Belgique exercent des fonctions comparables sur d’autres territoires. Les distributeurs locaux prennent ensuite le relais pour alimenter les foyers.",
    advantage:
      "Une centrale italienne dépend du gestionnaire pour accéder au réseau national. Dupliquer les lignes serait coûteux et nécessiterait de nouvelles autorisations. En contrepartie, le régulateur italien encadre les recettes et la rémunération des investissements.",
    reference: "https://www.terna.it/en/about-us/business",
    activity: "Réseau électrique italien",
    description:
      "Terna exploite et entretient les lignes à haute tension en Italie. Ses centres de contrôle veillent en permanence à l’équilibre entre l’électricité injectée sur le réseau et celle que les utilisateurs consomment.",
    detail:
      "Si la consommation augmente brusquement, Terna peut demander à des producteurs d’ajuster leur production. L’entreprise développe aussi les liaisons entre les régions italiennes et avec les pays voisins afin de faciliter les échanges d’électricité.",
    activities: [
      "Lignes à haute tension",
      "Pilotage du réseau",
      "Liaisons transfrontalières",
    ],
    website: "www.terna.it",
  },
  "yf-tsla": {
    position: "Un constructeur intégré face à plusieurs marchés",
    competitors:
      "BYD, Volkswagen et Hyundai proposent aussi des voitures électriques. Dans les batteries stationnaires, Tesla rencontre notamment Fluence. Pour la recharge rapide, les alternatives comprennent Ionity en Europe et Electrify America aux États-Unis.",
    advantage:
      "Tesla coordonne voiture, planification des trajets, logiciel et recharge. Cette intégration simplifie les longs parcours. L’ouverture de certaines stations à d’autres marques réduit l’exclusivité pour les conducteurs de Tesla, tout en permettant de vendre davantage de recharges.",
    reference:
      "https://www.sec.gov/Archives/edgar/data/1318605/000162828026003952/tsla-20251231.htm",
    activity: "Véhicules électriques et stockage d’énergie",
    description:
      "Tesla fabrique et vend des voitures électriques comme les Model 3 et Model Y et exploite un réseau de recharge rapide. Ses batteries fixes stockent aussi de l’électricité pour les maisons et les réseaux électriques.",
    detail:
      "Chez un particulier, une batterie Powerwall peut conserver l’énergie solaire produite à midi pour alimenter la maison le soir. À plus grande échelle, les systèmes Megapack permettent aux exploitants de réseaux de restituer de l’électricité lors des pics de consommation.",
    activities: [
      "Voitures électriques",
      "Bornes de recharge",
      "Batteries stationnaires",
    ],
    website: "www.tesla.com/fr_fr",
  },
  "yf-tte.pa": {
    position: "Un groupe intégré du gisement à la vente",
    competitors:
      "Shell et ExxonMobil sont des rivaux sur les grands projets pétroliers et gaziers. Pour fournir de l’électricité en France, TotalEnergies concurrence plutôt EDF et ENGIE. Un même concurrent peut aussi être partenaire sur un gisement.",
    advantage:
      "Avec des contrats de production, du transport maritime et des clients dans plusieurs régions, le groupe peut adapter certaines livraisons de gaz aux besoins locaux. Il reste exposé aux prix mondiaux et aux contraintes des terminaux disponibles.",
    reference:
      "https://totalenergies.com/system/files/documents/totalenergies_sustainability-climate-2026-progress-report_2026_en.pdf#page=26",
    activity: "Pétrole, gaz et électricité",
    description:
      "TotalEnergies extrait du pétrole et du gaz, raffine du pétrole brut et vend des carburants en station-service. Le groupe produit et commercialise également de l’électricité, notamment solaire et éolienne.",
    detail:
      "Pour le gaz naturel, le groupe peut intervenir depuis l’exploitation du gisement jusqu’à la livraison au client. Le gaz est refroidi pour prendre moins de place, transporté par méthanier puis remis à l’état gazeux avant de rejoindre le réseau de distribution.",
    activities: [
      "Exploration et production",
      "Raffinage et carburants",
      "Production électrique",
    ],
    website: "totalenergies.com",
  },
  "yf-ucb.br": {
    position: "Une spécialisation par maladie",
    competitors:
      "Dans la myasthénie généralisée, Rystiggo rencontre Vyvgart d’argenx. Dans le psoriasis, Bimzelx se mesure notamment à Cosentyx de Novartis et à Skyrizi d’AbbVie. Ces comparaisons portent sur des marchés distincts et des populations qui peuvent différer.",
    advantage:
      "Travailler durablement avec les mêmes spécialistes aide à organiser des essais et à comprendre les besoins des patients. Cette expérience ne dispense pas de démontrer l’intérêt de chaque nouvelle molécule et de négocier son remboursement pays par pays.",
    reference:
      "https://www.ucb.com/sites/default/files/2024-06/RYSTIGGO_COL_6_2024.pdf#page=2",
    activity: "Médicaments en neurologie et immunologie",
    description:
      "UCB développe et commercialise des traitements pour les maladies du système nerveux et du système immunitaire. Ses médicaments concernent notamment l’épilepsie, le psoriasis et certaines inflammations des articulations.",
    detail:
      "En neurologie, les chercheurs s’intéressent notamment aux mécanismes qui déclenchent les crises d’épilepsie. En immunologie, ils étudient les protéines qui entretiennent l’inflammation. Les équipes du groupe organisent les essais cliniques puis la fabrication et la distribution des médicaments.",
    activities: ["Neurologie", "Immunologie", "Recherche clinique"],
    website: "www.ucb.com",
  },
  "yf-vk.pa": {
    position: "Des tubes et raccords pour les puits difficiles",
    competitors:
      "Tenaris et Nippon Steel proposent aussi des tubes destinés aux puits de pétrole et de gaz. Les exigences de pression, de température et de corrosion réduisent le nombre de produits acceptables sur les forages complexes.",
    advantage:
      "Les raccords VAM doivent rester étanches sur toute la profondeur du puits. Un opérateur qui a validé un modèle évite de le remplacer sans nouveaux essais. Sur un forage moins exigeant, des tubes plus standard peuvent suffire et le prix redevient décisif.",
    reference: "https://www.vallourec.com/our-solutions/oil-and-gas/",
    activity: "Tubes en acier sans soudure",
    description:
      "Vallourec fabrique des tubes capables de résister à de fortes pressions. Les sociétés énergétiques les utilisent notamment pour renforcer les parois des puits de pétrole, de gaz et de géothermie.",
    detail:
      "Un puits profond nécessite d’assembler de nombreux tubes bout à bout. Vallourec usine aussi les filetages qui assurent l’étanchéité des raccords. Sur le chantier, ses équipes peuvent superviser le vissage et contrôler la qualité de l’installation.",
    activities: [
      "Tubes sans soudure",
      "Raccords étanches",
      "Services sur chantier",
    ],
    website: "www.vallourec.com",
  },
  "yf-wkl.as": {
    position: "Des logiciels spécialisés par profession",
    competitors:
      "Thomson Reuters concurrence Wolters Kluwer sur les logiciels fiscaux et les contenus juridiques. En médecine, ClinicalKey d’Elsevier et DynaMed d’EBSCO répondent à une partie des besoins couverts par UpToDate.",
    advantage:
      "Un cabinet qui a configuré ses dossiers, ses modèles et ses contrôles dans un logiciel doit les transférer et former ses équipes pour changer d’outil. L’IA facilite la recherche documentaire, mais la vérification des sources et la mise à jour des règles restent des tâches distinctes.",
    reference:
      "https://assets.contenthub.wolterskluwer.com/api/public/content/2630611-wolters-kluwer-2024-annual-report-cd216d4be7?v=7a259453#page=9",
    activity: "Logiciels et documentation pour professionnels",
    description:
      "Wolters Kluwer vend des abonnements à des logiciels et à des bases documentaires spécialisées. Les médecins consultent par exemple UpToDate pour éclairer leurs décisions, tandis que les comptables utilisent ses outils pour préparer des déclarations fiscales.",
    detail:
      "Dans un cabinet comptable, le logiciel peut reprendre les données d’un dossier, appliquer les règles fiscales et signaler les incohérences avant l’envoi de la déclaration. L’abonnement donne accès aux outils et aux mises à jour lorsque la réglementation évolue.",
    activities: [
      "Documentation médicale",
      "Fiscalité et comptabilité",
      "Droit et conformité",
    ],
    website: "www.wolterskluwer.com",
  },
};
