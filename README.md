# 🎯 QuizzNSI

**Un cours court en diapositives et des questions tout de suite, sur le téléphone de chaque élève.** Pour la NSI de première et de terminale.

> Tes élèves rejoignent la séance avec un QR code et leur code du site (ils arrivent avec leur avatar), ou sans compte avec un prénom ou un pseudo. Le cours avance au tableau, une notion par diapositive ; à chaque question, chacun·e répond depuis son téléphone et lit aussitôt l'explication de sa réponse, juste ou fausse. Après une erreur, l'explication dit pourquoi, et le « rebond » récompense la bonne réponse suivante. Le même cours se révise seul·e à la maison et s'imprime sur papier.

## 👉 [Essayer maintenant : babash.github.io/quizz-nsi](https://babash.github.io/quizz-nsi/)

**Gratuit · utilisable sans compte · rien à installer · aussi sur téléphone · sans compte, rien n'est enregistré en ligne ; les réponses passent seulement en direct dans la séance · prévu pour 40 élèves en même temps**

QuizzNSI fait partie des [Ressources NSI et SNT](https://babash.github.io/Babash-NSI-SNT/), rubrique [NSI Terminale](https://babash.github.io/Babash-NSI-SNT/nsi-terminale/). Il a d'abord été développé dans le dépôt du site, dont il garde l'historique ; les anciennes adresses redirigent ici.

---

## Une séance en trois étapes

1. **Tu** ouvres [la page d'animation](https://babash.github.io/quizz-nsi/animer.html?cours=piles-files) et la projettes : un code de 4 lettres, un lien et un QR code s'affichent. Tu choisis le temps par question (sans minuterie, ou de 20 s à 1 min 30), le classement (à la fin, après chaque question, ou aucun) et l'affichage des séries (les flammes : oui ou non).
2. **Les élèves** rejoignent avec le QR code, le lien ou le code, depuis un téléphone ou un ordinateur, avec **leur code du site** (deux mots et trois chiffres, créé dans [« Ma planque »](https://babash.github.io/Babash-NSI-SNT/eleve/) ; il sert aujourd'hui dans la planque et dans QuizzNSI) : ils arrivent avec leur pseudo et leur avatar ([l'avatar en séance](#lavatar-en-séance)). Sans code, un lien discret, « Jouer sans compte », garde l'entrée d'avant : un prénom ou un pseudo (jamais un nom de famille). Un pseudo déplacé se retire d'un clic : l'élève en choisit un autre. À tout moment, **QR code en grand** (ou la touche **Q**) affiche le QR code et le code de la séance en très grand, lisibles du fond de la classe ; Q ou Échap les referme. Un·e élève en retard rejoint en cours de route : son téléphone arrive directement sur la diapositive ou la question en cours.
3. **Tu avances dans le cours** (flèches, Entrée), 20 minutes environ pour une introduction, 20 à 45 pour une révision : les téléphones suivent les diapositives ; à chaque question, l'écran compte les réponses, puis **Montrer la réponse** affiche la répartition, l'erreur la plus fréquente avec son explication, et le feedback de chaque option. Pendant une question, tu ajoutes 15 s, tu mets la minuterie en pause et tu changes le temps des questions suivantes ([la minuterie](#la-minuterie-et-les-flammes)).

**À la fin de la séance, le quizz se rejoue.** Le téléphone de chaque élève propose « Rejouer le quizz seul·e », et la page projetée affiche un QR code « rejouer » (dans le podium, et en grand avec la touche Q) : chacun·e rejoue les questions sans l'enseignant·e, dans un nouvel ordre et avec les réponses mélangées, corrigées tout de suite. Rien n'est envoyé ; l'ordre et les réponses restent dans l'onglet du téléphone, effacés à sa fermeture. Le lien : `revision.html?cours=<id>&rejouer`.

Tu veux d'abord découvrir QuizzNSI seul·e ? Ouvre l'animation [en mode démo](https://babash.github.io/quizz-nsi/animer.html?cours=piles-files&demo) : la séance passe alors entre les onglets de ton navigateur. Le [mode autonome](https://babash.github.io/quizz-nsi/revision.html?cours=piles-files) sert à réviser seul·e ; [les questions à imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=piles-files) ont [leur corrigé](https://babash.github.io/quizz-nsi/imprimer.html?cours=piles-files&corrige) à part.

Une seule page projetée par séance : si une deuxième est ouverte (onglet dupliqué, autre ordinateur), la page avertit. Sans réseau, la page d'animation marche comme un simple diaporama, et la page élève propose le mode autonome.

## Les cours

22 cours-quizz d'introduction, un par fiche des [Fiches de révision NSI](https://babash.github.io/fiches-nsi/), et 3 révisions. Le titre ouvre le mode autonome.

**[L'accueil](https://babash.github.io/quizz-nsi/) les range en bibliothèque, par niveau, et s'affine comme [la bibliothèque du site](https://babash.github.io/Babash-NSI-SNT/bibliotheque/)** : des cases « Niveau », « Type » (cours-quizz d'introduction ou révision) et « Notions travaillées », chacune avec le nombre de quizz qu'elle donne ; plusieurs notions cochées, c'est l'une ou l'autre ; une puce par filtre actif, à retirer d'un clic. Les notions sont celles du thésaurus du site, avec les mêmes identifiants et les mêmes libellés (« Boucle », « Piles », « Files », « Récursivité », « Langage SQL »…), de 2 à 5 par quizz ; seules celles du niveau choisi sont proposées. La recherche lit les titres, les mots-clés et les notions avec les formulations voisines et les mots du code que le site leur donne (« POO », « dichotomie », « recursivite » : les accents ne comptent pas). Chaque carte a deux actions, **Animer en classe** et **Réviser seul·e**, et ses questions à imprimer. Les filtres restent dans l'adresse, avec les noms du site : un lien comme [`?niv=terminale&notion=donnees.pile`](https://babash.github.io/quizz-nsi/?niv=terminale&notion=donnees.pile) se partage tel quel. Sans JavaScript, l'accueil montre la liste complète. Le thème du programme de 2019 reste une donnée du catalogue, sans être un filtre.

| Niveau | Notions travaillées (nombre de quizz) |
|---|---|
| Première NSI | Boucle (3), Coût et complexité (3), Types construits (3), Fonction (2), Instruction conditionnelle (2), Tableaux et listes Python (2), puis une fois : Algorithmes de tri, Algorithmes gloutons, Chaînes de caractères, Dictionnaires, Écriture binaire et hexadécimale, p-uplets, Parcours séquentiel d'un tableau, Recherche dichotomique, Représentation des données, Stratégies algorithmiques, Tests, Types de données, Variable |
| Terminale NSI | Files (3), Piles (3), Récursivité (3), Arbres (2), Programmation orientée objet (2), puis une fois : Algorithmes de tri, Algorithmes sur les arbres, Arbres binaires de recherche, Classe et instance, Dictionnaires, Diviser pour régner, Fonction, Graphes, Interface et implémentation, Langage SQL, Modèle relationnel, Ordonnancement, Parcours en largeur, Processus, Protocoles de communication, Routage, Tableaux et listes Python |

**Première NSI** (12 introductions, 1 révision, dans l'ordre de l'année)

| Cours-quizz | Gabarit | Liens |
|---|---|---|
| [Variables et opérateurs](https://babash.github.io/quizz-nsi/revision.html?cours=variables) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=variables) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=variables) |
| [Conditions et boucles](https://babash.github.io/quizz-nsi/revision.html?cours=conditions-boucles) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=conditions-boucles) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=conditions-boucles) |
| [Fonctions](https://babash.github.io/quizz-nsi/revision.html?cours=fonctions) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=fonctions) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=fonctions) |
| [Révision : conditions, boucles, fonctions](https://babash.github.io/quizz-nsi/revision.html?cours=revision-conditions-boucles) | révision · 20 questions · 25 min | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=revision-conditions-boucles) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=revision-conditions-boucles) |
| [Chaînes de caractères](https://babash.github.io/quizz-nsi/revision.html?cours=chaines) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=chaines) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=chaines) |
| [Binaire et hexadécimal](https://babash.github.io/quizz-nsi/revision.html?cours=binaire) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=binaire) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=binaire) |
| [Tableaux (listes)](https://babash.github.io/quizz-nsi/revision.html?cours=listes) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=listes) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=listes) |
| [P-uplets (tuples)](https://babash.github.io/quizz-nsi/revision.html?cours=tuples) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=tuples) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=tuples) |
| [Dictionnaires](https://babash.github.io/quizz-nsi/revision.html?cours=dictionnaires) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=dictionnaires) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=dictionnaires) |
| [Parcours d'un tableau](https://babash.github.io/quizz-nsi/revision.html?cours=parcours-tableau) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=parcours-tableau) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=parcours-tableau) |
| [Tris par sélection et insertion](https://babash.github.io/quizz-nsi/revision.html?cours=tris) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=tris) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=tris) |
| [Recherche dichotomique](https://babash.github.io/quizz-nsi/revision.html?cours=dichotomie) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=dichotomie) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=dichotomie) |
| [Algorithmes gloutons](https://babash.github.io/quizz-nsi/revision.html?cours=gloutons) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=gloutons) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=gloutons) |

**Terminale NSI** (10 introductions, 2 révisions, dans l'ordre de l'année)

| Cours-quizz | Gabarit | Liens |
|---|---|---|
| [Programmation objet](https://babash.github.io/quizz-nsi/revision.html?cours=poo) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=poo) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=poo) |
| [Piles et files](https://babash.github.io/quizz-nsi/revision.html?cours=piles-files) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=piles-files) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=piles-files) |
| [Révision : piles et files](https://babash.github.io/quizz-nsi/revision.html?cours=revision-piles-files) | révision · 20 questions · 30 min | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=revision-piles-files) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=revision-piles-files) |
| [Révision : POO, piles, files et rappels](https://babash.github.io/quizz-nsi/revision.html?cours=revision-poo-piles-files) | révision · 20 questions · 20 min | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=revision-poo-piles-files) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=revision-poo-piles-files) |
| [Récursivité](https://babash.github.io/quizz-nsi/revision.html?cours=recursivite) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=recursivite) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=recursivite) |
| [Tri fusion](https://babash.github.io/quizz-nsi/revision.html?cours=tri-fusion) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=tri-fusion) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=tri-fusion) |
| [Arbres binaires](https://babash.github.io/quizz-nsi/revision.html?cours=arbres-binaires) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=arbres-binaires) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=arbres-binaires) |
| [Arbres binaires de recherche](https://babash.github.io/quizz-nsi/revision.html?cours=abr) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=abr) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=abr) |
| [Graphes](https://babash.github.io/quizz-nsi/revision.html?cours=graphes) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=graphes) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=graphes) |
| [Bases de données et SQL](https://babash.github.io/quizz-nsi/revision.html?cours=sql) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=sql) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=sql) |
| [Processus et ordonnancement](https://babash.github.io/quizz-nsi/revision.html?cours=processus) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=processus) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=processus) |
| [Routage : RIP et OSPF](https://babash.github.io/quizz-nsi/revision.html?cours=routage) | introduction · 12 questions · 20 min environ | [animer](https://babash.github.io/quizz-nsi/animer.html?cours=routage) · [imprimer](https://babash.github.io/quizz-nsi/imprimer.html?cours=routage) |

Chaque introduction ne dit que l'essentiel de la notion : le reste va au cours ou TD applicatif, aux TP, au TD type bac et à la fiche de révision.

## Ce que font les élèves

Deux gabarits de cours-quizz ([le format](cours/FORMAT.md#les-gabarits)) :

| Gabarit | Quand | Durée | Questions | Cours |
|---|---|---|---|---|
| **Introduction** | la première rencontre avec une notion, avant le cours ou TD applicatif, les TP, le TD type bac et la feuille de révision | 20 min environ | 12 | 8 écrans au plus, 25 mots au plus chacun : l'enseignant·e présente à l'oral, on apprend par les questions et leurs feedbacks |
| **Révision** | un bilan avant un contrôle | 20 à 45 min | 20 | peu ou pas de cours |

Le cours modèle, **piles et files**, est une introduction : 8 écrans très courts et 12 questions. Il part du quotidien à Mayotte (la boîte de chips en tube pour la pile, la file au doukabé et le bouchon vers Mamoudzou pour la file, les véhicules qui attendent la barge), puis passe à l'informatique (le bouton « Annuler », l'imprimante de la salle info).

**« Révision : conditions, boucles, fonctions »** (Première) est une séance de révision : pas de cours, mais [4 blocs de 5 questions](https://babash.github.io/quizz-nsi/animer.html?cours=revision-conditions-boucles) (les conditions, la boucle `for`, la boucle `while`, les fonctions). À la fin de chaque bloc, chaque élève note son score sur sa feuille de route : le quizz sert de bilan avant un contrôle.

**De nouveaux types de questions**, en plus des questions à choix : le **nuage de mots** (chaque élève propose autant de mots qu'il ou elle veut ; quand l'enseignant·e montre le nuage, il s'affiche au tableau et sur les téléphones, où l'on vote pour les mots des camarades ; l'enseignant·e supprime un mot à tout moment ; non noté), **relier** (un terme et sa définition, un code et sa sortie), le **puzzle de code** (remettre les lignes dans l'ordre et à la bonne indentation) et **la ligne fautive** (toucher la ligne qui contient l'erreur). Un cours de démonstration en a un de chaque : [demo-types-de-questions](https://babash.github.io/quizz-nsi/animer.html?cours=demo-types-de-questions) (un cours de révision garde ses 20 questions à choix ; l'introduction piles et files compte une ligne fautive parmi ses 12 questions). Chacun marche au téléphone (320 px, au clavier et au lecteur d'écran), sur la page projetée, en révision et sur papier ; son code est exécuté par le vérificateur ([le format](cours/FORMAT.md#les-autres-types-de-questions)).

Les 12 questions construisent la notion dans l'ordre :

| Étape | Ce que les élèves font |
|---|---|
| La pile | reconnaître LIFO, `empiler` et `depiler`, `sommet` qui lit sans retirer, l'état après une suite d'opérations, l'erreur d'une pile vide et la boucle `while not p.est_vide()` (6 questions) |
| La file | reconnaître FIFO, `enfiler`, `defiler` et `tete` à la barge, un élément défilé puis enfilé de nouveau (3 questions) |
| Reconnaître | quelle situation informatique est une file (1 question) |
| Lire un programme | une file qui passe par une pile, et la ligne fautive : empiler ou enfiler ? (2 questions) |

Les définitions (interface et implémentation), Python (`append`, `pop()`, `pop(0)` et son coût), la file à deux piles, les parenthèses et la pile d'appels viennent ensuite, dans le cours ou TD applicatif et le TD type bac, puis dans **[la révision « Piles et files »](https://babash.github.io/quizz-nsi/animer.html?cours=revision-piles-files)** (Terminale, 30 min) : 4 blocs de 5 questions (implémenter avec une liste, parcourir une pile, des files, applications), pour faire son bilan en fin de chapitre.

**[La révision « POO, piles, files et rappels »](https://babash.github.io/quizz-nsi/animer.html?cours=revision-poo-piles-files)** (Terminale, 20 min) fait le bilan avant un contrôle : 3 blocs de questions à choix (5 rappels de première, 8 questions de programmation objet, 7 sur les piles et les files), avec un point sur la feuille de route à la fin de chaque bloc.

Toutes les questions notées sont numérotées ensemble, quel que soit leur type : « Question 12 sur 12 » pour la ligne fautive de l'introduction (le nuage de mots, non noté, n'a pas de numéro). Dans une question « Trouve l'erreur » ou une ligne fautive dont le code s'arrête sur une erreur, le message réel de Python 3.13 s'affiche en entier (« Did you mean » compris) dans une console compacte sous le code ; le vérificateur exécute ce code et compare le message mot pour mot. Les messages de SQLite du cours SQL sont cités dans l'énoncé. Les autres codes n'affichent pas leur sortie : la trouver, c'est la question.

Chaque question a un objectif affiché, quatre options tirées d'erreurs fréquentes et un feedback pour chacune. Chaque code affiché a été exécuté par le vérificateur.

## L'avatar en séance

Décisions de l'enseignant du 8/12 : l'avatar du compte commun entre dans QuizzNSI, le code se crée à un seul endroit (« Ma planque », sur le site), et l'avatar se publie avant les hauts faits de séance.

- **L'entrée** : « Ton code » (deux mots et trois chiffres, écrits comme on veut : `pirate etrave 772` vaut `PIRATE-ETRAVE-772`), et la case « C'est mon téléphone » pour rester connecté·e. Un compte déjà ouvert sur le téléphone (dans « Ma planque », ou dans QuizzNSI lors d'une séance précédente) est reconnu : « Ton compte », avec le pseudo et l'avatar, et « Ce n'est pas moi ». Pas encore de code ? Le lien « Crée-le dans « Ma planque » » ouvre la planque dans le même onglet ; on y revient par le bouton « Revenir à la séance » de la planque, et l'entrée reconnaît le compte. Le pseudo de la séance est celui du compte ; un pseudo trop long ou déjà pris dans la séance se change pour la séance seulement. **Jouer sans compte** reste possible, par un lien discret : un pseudo et l'Esprit en capuche, le même pour tout le monde.
- **Le lobby** : sur l'écran projeté, le plateau des avatars, chacun sur sa dalle avec son pseudo et « Retirer » ; **Masquer les pseudos** les cache d'un clic. Sur le téléphone, l'avatar en grand, « Changer mon avatar dans « Ma planque » » (retour par « Revenir à la séance », l'avatar relu à l'arrivée) et des signes : 5 gestes (saluer, sauter de joie, rire, petite sieste, tempête) et 21 phrases toutes faites ; jamais un texte écrit. **Un rythme pour la classe** (décision de l'enseignant du 8/12) : après un signe, le téléphone attend 2 secondes par élève présent·e (4 secondes au moins : 20 s à 10 élèves, 80 s à 40) et le dit, sans compte à rebours ; le premier signe attend aussi, un temps tiré au hasard (jusqu'à la moitié de ce délai). Une fois la classe installée, les téléphones de toute la classe envoient ainsi un signe toutes les 2 secondes en moyenne ; pendant l'arrivée et les premières minutes, un peu plus (mesuré à 40 élèves qui signent dès que c'est permis : 0,7 signe par seconde en moyenne sur le lobby, jusqu'à 1,2 sur 10 secondes). L'écran, lui, n'en montre jamais plus de 6 d'un coup, puis un toutes les 2 secondes au plus : la page projetée ignore les autres. Une phrase s'affiche dans une bulle pendant 5 secondes : au-dessus de l'avatar quand il a sa place (96 px), sinon à côté de lui ; une bulle ne couvre jamais un bouton ni un pseudo, et un clic passe au travers. La phrase « Ne vous inquiétez pas, Monsieur. » devient « … Madame. » par un réglage de la page projetée.
- **Figé à « Commencer »** : l'avatar ne change plus jusqu'au podium.
- **Pendant la question** : sous l'écran de question (qui ne change pas), la variante discrète : un buste immobile par élève, qui réfléchit puis porte le fanion « a répondu » ; la flamme de sa série si les séries sont affichées ; jamais juste ou faux. Sur le téléphone, le buste de l'élève est dans la barre du haut, à côté du chrono : il fait la fête quand c'est juste, il reste au repos sinon.
- **Le podium** : les avatars des trois premières places font la fête sur leur marche ; toute la classe applaudit dessous.
- **Ce qui circule** : la description de l'avatar, chiffrée pour la page projetée, avec un numéro d'envoi qui fait ignorer un envoi rejoué ; jamais le code ni le jeton du compte. QuizzNSI ne crée pas de compte et ne change ni pseudo, ni avatar, ni crédits, ni hauts faits ; entrer son code ouvre une session du compte commun, comme dans la planque. La séance n'accorde ni crédit, ni haut fait. La page projetée remplace un avatar hors catalogue ou mal formé par l'avatar de base. Risque accepté par l'enseignant : l'avatar d'une séance est celui que le téléphone déclare ([docs/DONNEES.md](docs/DONNEES.md)).
- **Si le site ne répond pas** : on joue sans compte, avec l'avatar de base, sans geste ni phrase (le lobby le dit), et la séance marche.
- **À la fin**, avec un code, les mots de « Ma planque » : « Tu restes connecté·e dans ce navigateur » (avec « C'est mon téléphone » : 30 jours après la dernière visite) ou « Tu es connecté·e dans cet onglet seulement » (un jour au plus après l'entrée du code ; fermer l'onglet déconnecte), et le bouton **Me déconnecter**, utile sur un téléphone prêté. Avec ou sans code, tout ce que le téléphone gardait de la séance est effacé : rechargée, la page montre l'entrée, vide.

## Combien d'élèves

Décision de l'enseignant du 8/12 : QuizzNSI est prévu pour **40 élèves en même temps**. La séance passe par le temps réel de Supabase, offre gratuite : 100 événements par seconde (en moyenne sur une minute) et 20 messages de présence par seconde ; un message compte une fois envoyé, puis une fois par appareil qui le reçoit. **Ces limites valent pour tout le projet Supabase**, c'est-à-dire pour toutes les applications du site et toutes les séances en même temps : deux classes en direct, ou une autre application en direct pendant la séance, se les partagent.

**En classe** :
- 40 élèves au plus par séance ;
- faire entrer la classe sur une minute environ, rangée par rangée, jamais toute à la même seconde (la page projetée le rappelle sous le QR code) ;
- jamais deux classes en direct en même temps ;
- si la connexion décroche : recharger la page projetée, puis « Reprendre » (l'état de la séance reste dans l'onglet).

Ce que fait l'application :
- **Jusqu'à 40** : l'écran projeté montre tout le plateau sans défilement (en 1280 × 720 comme en 1440 × 900), les avatars rapetissent avec le nombre d'élèves ; pendant une question, les bustes tiennent au-dessus de la barre des commandes (sans pseudo s'il le faut : le pseudo reste au survol).
- **Au-delà de 40** : les signes du lobby se coupent d'eux-mêmes, et le téléphone le dit ; la page projetée affiche une ligne discrète (« Plus de 40 élèves, la limite prévue… ») ; le plateau défile ; les questions et le podium continuent, mais la connexion en direct peut décrocher.
- **Une arrivée groupée** (toute la classe en 30 s) dépasse la limite des messages de présence (20 par seconde), comme avant l'avatar : chaque arrivée est annoncée à tous les appareils. Sur une minute environ, on mesure 15 à 22 par seconde : à la limite (une mesure sur quatre la dépasse un moment, quand les premiers élèves arrivent groupés) ; plus l'entrée est étalée, plus la marge est grande.

Les mesures ci-dessous sont **simulées** : le faux temps réel du dépôt (aucun appel au vrai service), avec des messages comptés comme la documentation de Supabase le décrit (moyenne glissante sur 60 s, au plus), et 40 élèves exactement (39 téléphones simulés et un vrai téléphone), qui font des signes au rythme le plus rapide permis.

| Séance simulée de 40 élèves | Avant l'avatar (T275, mesuré à 41 élèves) | Avec l'avatar (T289 et T295) |
|---|---|---|
| entrée en une minute, puis le lobby : diffusion | 422 / s | 41 à 49 / s |
| les mêmes : présence (limite 20 / s) | 21 / s | 15 à 22 / s : à la limite |
| entrée en 30 s : diffusion | 423 / s | 62 à 74 / s |
| les mêmes : présence | 30 / s | 29 à 30 / s : **dépassée** (chaque arrivée est annoncée à tous les appareils) |
| deux questions de 45 s (rien de changé ici) | 94 / s | 81 à 92 / s (limite 100 / s) |
| 61 élèves (au-delà de la capacité) : lobby, puis questions | | 65 / s, puis 174 / s : la limite est dépassée, la connexion peut décrocher |

Six séances simulées de 40 élèves (trois du Gardien T289, trois de l'Atelier T295). Les outils de mesure sont ceux du Gardien (T280, T289), suivis par l'Atelier (T286, T295) ; le vrai service n'a pas été essayé.

## La minuterie et les flammes

**La minuterie, côté enseignant·e** (en bas de la page projetée, pendant une question) :

| Commande | Bouton | Touche | Ce qui se passe |
|---|---|---|---|
| Ajouter du temps | **+ 15 s** | **T** ou **+** | La fin de la question recule de 15 s pour toute la classe, autant de fois que tu veux (40 fois au plus, 10 min). Après le zéro, tant que la réponse n'est pas montrée, la question se rouvre avec 15 s. |
| Mettre en pause | **Pause** puis **Reprendre** | **S** | La minuterie s'arrête sur tous les écrans. Les élèves peuvent toujours lire **et répondre** : une réponse donnée pendant la pause compte le temps du début de la pause, sans gain ni perte de rapidité. |
| Changer le temps | menu **Ensuite** | | Sans minuterie, 20 s, 30 s, 45 s, 1 min ou 1 min 30 : le temps s'applique aux questions suivantes ; la question déjà ouverte garde le sien. |

« + 15 s » et « Pause » sont grisés sans minuterie et une fois la réponse montrée. « + 15 s » reste possible quand tout le monde a répondu : on peut laisser du temps pour changer d'avis. Quand tout le monde a répondu, la question reste ouverte (« Tout le monde a répondu » s'affiche) : **Montrer la réponse** la ferme quand tu veux. Tout se retrouve après un rechargement de la page projetée, pause comprise.

**Le chrono** (celui de la maquette validée) : sur la page projetée, un anneau qui se vide et le nombre de secondes, en haut à droite de la question minutée (en pause : l'anneau en pointillé et le mot « pause ») ; sur le téléphone, le temps dans la barre du haut, qui reste à l'écran quand on fait défiler la question.

**Ce que voient les élèves** : le temps restant, recalculé à chaque ajout ; en pause, « ‖ En pause · 23 s » dans un cadre pointillé et la phrase « Le temps est arrêté : tu peux lire et répondre » (lisible sans les couleurs). Un·e élève qui arrive ou revient pendant la question, ou pendant la pause, retrouve le même état. Après le zéro, « + 15 s » réaffiche la question sur le téléphone de celles et ceux qui n'ont pas répondu.

**Changer d'avis** : un choix est une réponse, envoyée tout de suite, mais l'élève peut en choisir une autre autant de fois qu'il ou elle veut (30 fois au plus par question), tant que la question est ouverte : jusqu'au zéro de la minuterie, ou jusqu'à « Montrer la réponse » sans minuterie, pendant la pause aussi. On ne peut pas revenir à « pas de réponse ». Au téléphone, le choix reste marqué « Ta réponse » (bouton enfoncé, pas seulement la couleur), avec « Tu peux changer d'avis jusqu'à la fin du temps. » ; pour relier, le puzzle et la ligne fautive, la réponse reste modifiable après « Valider » et le bouton devient « Changer ma réponse ». À la fermeture, seul le dernier choix reçu par la page projetée **avant la fermeture** compte (justesse, rapidité, rebond, série). Les choix se bloquent au zéro du téléphone ; un changement parti juste avant mais arrivé après la fermeture (réseau lent) ne compte pas, et le téléphone le dit : il n'écrit « reçue » puis « C'est ta réponse B qui compte » qu'après l'accusé de réception de la page projetée (avant : « envoi… »), et à la fermeture la page projetée envoie les nombres tirés au hasard des choix retenus, où chaque téléphone reconnaît le sien. Ainsi, le téléphone affiche le choix réellement retenu (« C'est ta réponse C qui compte : ton changement (B) est arrivé après la fin. ») et les mêmes points que la page projetée, première réponse tardive comprise. Aucun autre téléphone ne peut toucher à la réponse d'un·e élève : la page projetée relie son identifiant et son pseudo à la clé de son appareil ; et personne d'autre que la page projetée ne peut savoir qui a envoyé une réponse, ni donc qui a changé d'avis : l'enveloppe chiffrée ne porte ni clé ni identifiant, et a toujours la même longueur ; après un rechargement de la page, un choix déjà reçu par la page projetée n'est pas renvoyé (un seul cas rare reste devinable : un choix jamais reçu, renvoyé après un rechargement ; voir [docs/DONNEES.md](docs/DONNEES.md)). La page projetée compte un·e élève dès son premier choix (« Réponses : n / N » ne redescend jamais) et ne montre jamais qui a changé d'avis ni combien de fois. Un·e élève qui recharge sa page retrouve son dernier choix et peut encore le changer.

**Les flammes** : le nombre de bonnes réponses **d'affilée dans la séance en cours**. À partir de 2 d'affilée, une petite flamme dessinée et « 3 d'affilée » s'affichent après la correction, sur le téléphone de l'élève et sur l'écran projeté, à côté de son prénom ou pseudo (ligne « En série » sous la correction, dans l'ordre alphabétique ; liste des élèves ; podium). À 3, 5 et 10 d'affilée, la flamme bouge un instant (pas d'animation si l'appareil demande moins d'animations). Une erreur ou une question sans réponse lance une nouvelle série, sans reproche : « Nouvelle série à la prochaine. » Ce n'est pas une série de jours : rien n'est gardé d'une séance à l'autre, rien de plus n'est envoyé ni enregistré. Les séries ne rapportent aucun point. Le réglage **Afficher les séries : non** (à l'accueil de la séance, à côté du classement) les cache partout.

## Pour quels usages

| Usage | Comment |
|---|---|
| **Une séance en classe** (20 min environ pour une introduction, 20 à 45 pour une révision) | La page d'animation projetée, les téléphones des élèves. |
| **En îlots** | Un téléphone pour deux ou pour l'îlot : on se met d'accord avant de répondre. |
| **Pour s'entraîner seul·e** | Le mode autonome : les diapositives et les questions, des essais illimités, la correction quand on veut ; « Questions seules » saute les notions. |
| **Pour rejouer après la séance** | « Rejouer le quizz » : les questions seules, dans un nouvel ordre, les réponses mélangées ; « Rejouer encore » tire un autre ordre. |
| **Sur papier** | Les questions sur une feuille A4 en noir et blanc, le corrigé à part. |

## Pourquoi ça marche

- **Le pourquoi avant la définition** : la notion arrive comme la réponse à un problème que la classe a senti.
- **Un cours très court, on apprend par les questions** : un écran de quelques mots, présenté à l'oral, puis une ou deux questions dont les feedbacks expliquent.
- **Les erreurs expliquées, la correction immédiate** : chaque option a son explication, montrée tout de suite ; en révision, les essais sont illimités.
- **La progression valorisée** : le rebond récompense la bonne réponse qui suit une erreur ; les flammes saluent les bonnes réponses d'affilée, dans la séance seulement ; le podium compte peu et n'apparaît qu'à la fin.
- **Entraide en îlots** : un téléphone pour deux ou pour l'îlot, et le débat avant de répondre.

## Données des élèves

- **Enregistré en ligne** : sans compte, rien (la séance passe par les canaux temps réel de Supabase, sans aucune table). Le prénom ou le pseudo, l'avatar et les réponses passent en direct dans la séance, sans être gardés en ligne. Pas d'adresse électronique, pas de nom de famille. **Avec son code**, l'élève ouvre une session de son compte commun, comme dans « Ma planque » : la base enregistre un jeton de session (un jour, ou 30 jours après son dernier usage avec « C'est mon téléphone ») et la date de sa visite (qui repousse l'effacement du compte, 12 mois après la dernière visite) ; un code faux compte un essai manqué pour le réseau de l'établissement (effacé après 24 heures). QuizzNSI y lit le pseudo et l'avatar, et ne change rien au compte.
- **Visible par les autres** : pendant la séance seulement, ce que montre l'écran projeté (les pseudos et les avatars présents, les gestes et les phrases toutes faites du lobby, qui a répondu pendant une question (jamais quoi), la répartition des réponses, les rebonds, les flammes des séries de 2 et plus si le réglage est sur « oui », le podium quand il est affiché, et les mots du nuage, sans les pseudos, au tableau et sur les téléphones, quand l'enseignant·e montre le nuage). Les réponses partent chiffrées pour la page projetée ; une fausse page projetée, ouverte par quelqu'un qui connaît le code, les reçoit aussi (voir les risques acceptés, [docs/DONNEES.md](docs/DONNEES.md)).
- **Le nuage de mots** : le seul texte libre d'élève qui circule. Les mots partent chiffrés vers la page projetée ; rien ne s'affiche avant « Montrer le nuage » ; ensuite, les mots du tableau (jamais leur auteur·rice) partent en clair vers les téléphones de la classe, qui votent. Chaque mot est filtré (un ou deux mots, sans caractère spécial) et affiché comme du texte ; l'enseignant·e supprime un mot à tout moment, partout. Rien n'est gardé, ni en ligne ni sur les téléphones. Le filtre ne juge pas le sens : un mot déplacé s'affiche jusqu'à sa suppression (risques décrits dans [docs/DONNEES.md](docs/DONNEES.md)).
- **Sur l'appareil** : le code de séance, le pseudo, l'avatar, un identifiant, la paire de clés du téléphone, le numéro du dernier envoi, les réponses et les points de la séance (pas les mots ni les voix du nuage), dans le navigateur et dans l'onglet, effacés à la fin de la séance (les deux copies), et sinon au premier chargement d'une page de QuizzNSI après 12 heures ; avec un code, le jeton du compte commun, gardé après la séance (dans cet onglet seulement, un jour au plus ; avec « C'est mon téléphone », dans ce navigateur, 30 jours après la dernière visite) jusqu'à « Me déconnecter » ; en révision, la progression du mode autonome, gardée un jour après le dernier passage ; pour rejouer le quizz, l'ordre tiré et les réponses, dans l'onglet seulement (effacés à sa fermeture).
- **Pour effacer** : sans compte, rien à effacer en ligne ; avec un code, « Me déconnecter » (fin de la séance) ou « Ce n'est pas moi » (entrée) supprime la session en base, et « Effacer mes données » dans « Ma planque » efface le compte ; sur l'appareil, « Quitter » ou « Recommencer à zéro », ou l'effacement des données du navigateur.

Le détail : [docs/DONNEES.md](docs/DONNEES.md).

## Le barème

| Action | Points | Pourquoi |
|---|---|---|
| Répondre, même faux | +10 | oser répondre |
| Bonne réponse | +100 | l'essentiel : réfléchir |
| Rapidité (avec une minuterie, et seulement si c'est juste) | de +20 à 0 | un peu d'élan, sans écraser la réflexion |
| Série (les flammes) | 0 | le plaisir d'enchaîner, sans points en plus |
| Rebond : une bonne réponse juste après une erreur | +30 | valoriser la progression, pas seulement les meilleur·e·s |

Les autres types de questions : **relier** et **puzzle de code** rapportent la bonne réponse en proportion de ce qui est juste (3 paires sur 5 : +60 au lieu de +100 ; rapidité et rebond seulement si tout est juste) ; **la ligne fautive** se note comme une question à choix ; **le nuage de mots** n'est pas noté (il n'a pas de bonne réponse).

**La rapidité avec la pause et les ajouts** : rapidité = 20 × (1 − temps écoulé ÷ durée accordée), arrondie, où le temps écoulé est compté **hors pause** depuis l'ouverture de la question **jusqu'au dernier changement d'avis** (pas jusqu'au premier choix : cliquer au hasard tout de suite puis corriger ne rapporte rien de plus ; recliquer le même choix ne change rien), et la durée accordée est la durée de départ plus les ajouts (30 s + 2 × 15 s = 60 s). Elle reste toujours entre 0 et +20. Une réponse donnée ou changée pendant la pause compte le temps du début de la pause ; le temps passé à zéro avant un « + 15 s » n'est pas compté. Tout le monde est mesuré sur la même durée accordée : un ajout ne change pas l'ordre des plus rapides. La page projetée mesure le temps à la réception de chaque réponse ; un téléphone ne peut ni arrêter ni ralentir la minuterie.

Chaque téléphone calcule ses propres points ; la page projetée fait seule foi pour le podium. La place d'un·e élève n'est connue que s'il ou elle est sur le podium affiché.

## L'habillage

QuizzNSI prend le style du site [Ressources NSI et SNT](https://babash.github.io/Babash-NSI-SNT/) (« piste B », choisie par l'enseignant le 24/11) : sa palette, ses polices et le socle commun des applications de jeu, chargés depuis le site (une seule source), clair ou obscur selon l'appareil ou le choix fait sur le site comme ici. La touche propre à QuizzNSI : le plateau de jeu de la Flottille, une frise de cases sous la barre. **L'écran de question ne change pas** (« plus lisible, notamment le code » : une couleur et une forme par réponse, la coloration du code, l'indentation marquée) ; seul s'y ajoute le chrono. Si le site ne répond pas, une feuille de repli garde chaque page lisible et utilisable. Les avatars viennent du moteur du site ([l'avatar en séance](#lavatar-en-séance)) ; sans lui, l'avatar de base, dessiné d'avance.

## Pour aller plus loin

| Document | Contenu |
|---|---|
| [Installer sa copie](docs/INSTALLER.md) | la publication par GitHub Pages, le projet Supabase des séances, le mode démo |
| [Données et sécurité](docs/DONNEES.md) | ce qui est gardé, où, combien de temps ; ce que diffuse une séance ; les risques acceptés |
| [Architecture](docs/ARCHITECTURE.md) | le code, ajouter un cours, les tests |
| [Le format des cours](cours/FORMAT.md) | écrire un cours-quizz : diapositives, questions, schémas, vérifications |

## Feuille de route

- **Un essai en classe**, pour régler le temps par question et le barème ;
- **Les cours de SNT**, avec les compétences Pix explicitées.

## Contact

Conçu par Babash - NSI Tani Malandi pour les classes de NSI de première et de terminale de l'académie de Mayotte, développé avec l'aide de l'IA ([Claude Code](https://claude.com/claude-code)).
Une question, une idée, un bug ? Les [issues GitHub](https://github.com/babash/quizz-nsi/issues) du dépôt. Toutes les ressources sont sur le site [Ressources NSI et SNT](https://babash.github.io/Babash-NSI-SNT/).

## Licence

- **Le code** (les fichiers `.html`, `.css`, `.js` et `.py`, hors bibliothèques et polices) est sous licence [MIT](LICENSE).
- **Les documents** (les cours de `cours/`, ce README, `cours/FORMAT.md` et `docs/`) sont sous licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr).
- **Les bibliothèques** de `vendor/` (le client temps réel de [Supabase](https://supabase.com), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) de Kazuhiko Arase) : licence MIT, notices dans [vendor/LICENCES-BIBLIOTHEQUES.txt](vendor/LICENCES-BIBLIOTHEQUES.txt). « QR Code » est une marque déposée de DENSO WAVE.
- **Les polices** : Chakra Petch, intégrée dans `css/polices.css` (licence SIL OFL 1.1, copyright et texte dans [css/LICENCE-POLICES.txt](css/LICENCE-POLICES.txt)) ; les autres (Atkinson Hyperlegible, JetBrains Mono, Anton, VT323) viennent du site Ressources NSI et SNT, avec leurs licences (SIL OFL 1.1).

Tu peux les réutiliser et les modifier, y compris pour tes classes, en mentionnant Babash - NSI Tani Malandi et la licence ; un document modifié se partage sous la même licence. Si tu utilises l'IA pour les modifier, merci de le préciser.
