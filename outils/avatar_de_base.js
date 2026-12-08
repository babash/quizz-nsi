#!/usr/bin/env node
/* QuizzNSI : dessine d'avance l'avatar de base (l'Esprit en capuche) pour la panne du site (T275).
   MIT, Babash - NSI Tani Malandi ; le dessin vient du moteur d'avatars du site (assets/equipage.js, CC BY-SA 4.0).

   Quand le moteur du site ne se charge pas (site injoignable), js/avatar.js montre ces images à la place de chaque
   avatar : la séance marche, avec l'avatar de base pour tout le monde. Ce n'est pas une copie du moteur : deux images
   fixes, régénérées depuis une copie du site quand le dessin de l'Esprit change.

   Lancement, depuis la racine de QuizzNSI :  node outils/avatar_de_base.js <dossier d'une copie du site>
   Écrit img/avatar-de-base.svg (en entier, 96 px de haut) et img/avatar-de-base-buste.svg (le buste, 48 px). */
'use strict';
const fs = require('node:fs'), path = require('node:path');
const site = process.argv[2];
if (!site) { console.error('usage : node outils/avatar_de_base.js <dossier du site>'); process.exit(2); }
const E = require(path.resolve(site, 'assets', 'equipage.js'));
const racine = path.join(__dirname, '..');
const entete = 'Avatar de base de QuizzNSI (l’Esprit en capuche), dessiné par le moteur d’avatars du site Ressources NSI et SNT, version ' + E.version
  + ' (assets/equipage.js, Babash - NSI Tani Malandi, CC BY-SA 4.0). Régénéré par outils/avatar_de_base.js ; ne pas modifier à la main.';
const ecrire = (nom, svg) => {
  const avec = svg.replace(/^<svg([^>]*)>/, (m) => m + '<!-- ' + entete + ' -->');
  fs.writeFileSync(path.join(racine, 'img', nom), avec + '\n');
  console.log('écrit : img/' + nom + ' (' + avec.length + ' caractères)');
};
ecrire('avatar-de-base.svg', E.svg(E.neutre(), { taille: 96, cadre: 'entier', compagnon: false, anime: false, alt: '' }));
ecrire('avatar-de-base-buste.svg', E.svg(E.neutre(), { taille: 48, cadre: 'buste', anime: false, alt: '' }));
