/* QuizzNSI : la charge d'une séance et les gardes du lobby (T286) (MIT, Babash - NSI Tani Malandi).

   Décisions de l'enseignant du 8/12 : une séance est prévue pour 40 élèves en même temps (CAPACITE) ; les signes du lobby
   (gestes et phrases des avatars) suivent « un rythme pour la classe » : pas de quota par élève, mais un délai entre deux
   signes d'un·e même élève qui grandit avec le nombre de présent·e·s (n ÷ SIGNES_PAR_S secondes), et un premier signe
   retardé d'un temps tiré au hasard (jusqu'à la moitié de ce délai, js/rejoindre.js). Une fois la classe installée, les
   téléphones envoient ainsi SIGNES_PAR_S signe par seconde en moyenne (0,53 mesuré sur 10 min à 40 élèves) ; pendant
   l'arrivée et les premières minutes, un peu plus (mesuré à 40 élèves qui signent dès que c'est permis : 0,69 à 0,71 par
   seconde en moyenne sur un lobby de 100 s, jusqu'à 1,2 sur 10 s), car le délai reste petit tant que la classe se remplit.
   L'écran, lui, n'en montre jamais plus de RESERVE d'un coup, puis SIGNES_PAR_S par seconde (accepterSigne). Le temps réel
   de Supabase (offre gratuite) compte chaque message une fois envoyé, puis une fois par appareil qui le reçoit : un signe
   coûte donc environ autant d'événements qu'il y a d'appareils dans la séance. À 40 élèves, 0,5 signe par seconde fait
   environ 21 événements par seconde (la limite est de 100 en moyenne sur 60 s).

   Au-delà de CAPACITE élèves présent·e·s, les signes se coupent d'eux-mêmes (le téléphone et la page projetée le disent) :
   les questions et le podium continuent.

   Le nombre de présent·e·s vient de la présence de la séance, que chaque appareil reçoit déjà : aucun message de plus.
   La page projetée applique les mêmes règles à la réception (par appareil, et pour toute la classe) : un téléphone trafiqué
   ne fait pas afficher plus de signes. Elle ignore aussi un envoi rejoué : chaque avatar et chaque signe portent un numéro
   (q) qui croît à chaque envoi de l'appareil, à l'intérieur de l'enveloppe chiffrée.

   Fonctions pures, testées par tests/test_messages.js. */
(function (racine) {
  'use strict';
  const Q = racine.QuizzNSI = racine.QuizzNSI || {};

  const CAPACITE = 40;          // élèves en même temps (enseignant, 8/12)
  const SIGNES_PAR_S = 0.5;     // le débit de signes de toute la classe
  const SIGNE_MIN = 4000;       // le plancher : 4 s entre deux signes d'un·e même élève
  const RESERVE = 6;            // la page projetée accepte une courte rafale (6 signes), puis le débit de la classe
  const TOLERANCE = 0.8;        // la page projetée laisse 20 % de marge à l'horloge et au réseau d'un téléphone honnête

  /* Le nombre d'élèves présent·e·s dans la séance : les identifiants distincts des entrées de présence « eleve » valides
     (le téléphone et la page projetée comptent la même liste, celle que Supabase leur donne). */
  function compterEleves(liste) {
    if (!Array.isArray(liste) || !Q.messages) return 0;
    const ids = new Set();
    for (const brut of liste) { const p = Q.messages.presence(brut); if (p && p.role === 'eleve') ids.add(p.id); }
    return ids.size;
  }
  const signesCoupes = n => n > CAPACITE;
  // le délai, en millisecondes, entre deux signes d'un·e même élève quand n élèves sont présent·e·s
  const delaiSigne = n => Math.max(SIGNE_MIN, Math.ceil(Math.max(1, n || 0) / SIGNES_PAR_S * 1000));

  /* Le numéro d'un envoi : il croît à chaque envoi d'un même appareil (l'heure de l'appareil, en millisecondes, et toujours
     plus que le précédent, gardé sur l'appareil). La page projetée ignore un numéro déjà vu ou plus petit. */
  const numeroSuivant = dernier => Math.max(Date.now(), (Number.isSafeInteger(dernier) ? dernier : 0) + 1);
  const estNumero = q => Number.isSafeInteger(q) && q > 0;

  /* L'avatar reçu par la page projetée, comparé au dernier pris pour cet appareil ({ avN, avQ }) :
     'meme' (le même envoi, renvoyé : on accuse réception), 'ancien' (un numéro déjà vu ou plus petit : un rejeu, ignoré
     sans accusé), 'nouveau'. */
  function avatarRecu(j, m) {
    if (j && j.avN && j.avN === m.n && j.avQ === m.q) return 'meme';
    if (j && estNumero(j.avQ) && !(m.q > j.avQ)) return 'ancien';
    return 'nouveau';
  }

  /* La garde des signes sur la page projetée. g : { jetons, maj, prochain: Map } (creerGarde) ; j : l'élève (son dernier
     numéro de signe, j.sgQ) ; t : l'heure de réception ; n : le nombre d'élèves présent·e·s. Renvoie true si le signe
     s'affiche. Un numéro déjà vu est toujours ignoré (rejeu) ; puis : signes coupés au-delà de CAPACITE, délai de l'élève,
     débit de la classe. */
  const creerGarde = () => ({ jetons: RESERVE, maj: null, prochain: new Map() });
  function accepterSigne(g, j, id, q, t, n) {
    if (!j || !estNumero(q) || (estNumero(j.sgQ) && !(q > j.sgQ))) return false;
    j.sgQ = q;
    if (signesCoupes(n)) return false;
    if (t < (g.prochain.get(id) || 0)) return false;
    g.jetons = g.maj === null ? g.jetons : Math.min(RESERVE, g.jetons + Math.max(0, t - g.maj) / 1000 * SIGNES_PAR_S);
    g.maj = t;
    if (g.jetons < 1) return false;
    g.jetons -= 1;
    g.prochain.set(id, t + TOLERANCE * delaiSigne(n));
    return true;
  }

  /* Les renvois de l'avatar tant que la page projetée n'a pas accusé réception : 3, puis 6, puis 12 s après l'envoi
     précédent (4 envois en 21 s au plus), puis silence (une ancienne page projetée, en cache, n'accuse jamais). */
  const RENVOIS_AV = [3000, 6000, 12000];

  Q.lobby = { CAPACITE, SIGNES_PAR_S, SIGNE_MIN, RESERVE, RENVOIS_AV, compterEleves, signesCoupes, delaiSigne, numeroSuivant, estNumero, avatarRecu, creerGarde, accepterSigne };
  if (typeof module !== 'undefined' && module.exports) module.exports = Q.lobby;
})(typeof window !== 'undefined' ? window : globalThis);
