/* QuizzNSI : l'avatar commun dans une séance (T275) (MIT, Babash - NSI Tani Malandi).

   Le moteur d'avatars (assets/equipage.js) et le compte commun (assets/compte-commun.js) viennent du site Ressources NSI
   et SNT, à la même adresse (babash.github.io) : une seule source, rien n'est recopié ici. Ils sont chargés à la demande,
   sans bloquer la page. Si le site ne répond pas, la séance marche quand même : chacun·e a l'avatar de base (l'Esprit en
   capuche, dessiné d'avance dans img/, voir outils/avatar_de_base.js), et on joue sans compte.

   Règles de la séance (CLAUDE.md du site, « En séance ») : l'avatar est pris à l'entrée, modifiable au lobby, figé de la
   première question au podium ; un avatar ne parle que par les phrases de la liste fermée du moteur ; pendant la question,
   la variante discrète. Aucune donnée ne passe par innerHTML venue d'un autre appareil : le moteur dessine une description
   déjà validée, et le pseudo n'est jamais donné au moteur (texte de remplacement posé ici, par setAttribute).

   Fonctions pures (valider, canon, taille) testées par tests/test_messages.js ; le reste dans le navigateur. */
(function (racine) {
  'use strict';
  const Q = racine.QuizzNSI = racine.QuizzNSI || {};
  const SITE = 'https://babash.github.io/Babash-NSI-SNT/';
  const MAX_OCTETS = 600;              // la description normalisée la plus longue fait 558 octets (moteur 2.2) ; 600 au plus
  const GESTES = ['salue', 'saute', 'rit', 'sieste', 'tempete'];   // Equipage.gestes, version 2.2 (liste fermée)
  const NB_PHRASES = 21;               // Equipage.phrases, version 1 : numéros 0 à 20 (liste fermée, on n'en retire jamais)

  const objet = v => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
  // la forme canonique d'une valeur JSON : les clés triées (le canal temps réel ne garde pas l'ordre des clés)
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v !== null && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  const taille = v => { try { return new TextEncoder().encode(JSON.stringify(v)).length; } catch (e) { return Infinity; } };
  // profondeur et nombre de clés bornés avant toute autre lecture : un objet forgé énorme ne coûte rien
  function borne(v, prof) {
    if (prof > 3) return false;
    if (Array.isArray(v)) return false;
    if (v !== null && typeof v === 'object') { const k = Object.keys(v); return objet(v) && k.length <= 20 && k.every(x => x.length <= 20 && borne(v[x], prof + 1)); }
    return v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 40);
  }

  /* Valider une description reçue d'un autre appareil : un objet simple, 600 octets au plus, et que le moteur garde telle
     quelle (Equipage.normaliser ne change rien, aux clés près). Sinon null : la page montre l'avatar de base. Un objet du
     catalogue que l'élève n'a pas encore gagné passe (risque accepté par l'enseignant le 8/12 : l'avatar d'une séance est
     celui que le téléphone déclare ; rien n'est gardé ni gagné). E : le moteur (window.Equipage, ou un module en test). */
  function valider(av, E) {
    E = E || racine.Equipage;
    if (!E || typeof E.normaliser !== 'function' || !objet(av) || !borne(av, 0) || taille(av) > MAX_OCTETS) return null;
    let n;
    try { n = E.normaliser(av); } catch (e) { return null; }
    return canon(n) === canon(av) && taille(n) <= MAX_OCTETS ? n : null;
  }
  const geste = g => typeof g === 'string' && GESTES.includes(g) ? g : null;
  const phrase = n => Number.isSafeInteger(n) && n >= 0 && n < NB_PHRASES ? n : null;

  /* ── Chargement des modules du site, sans bloquer la page ── */
  const charges = {};
  function script(nom, test, delai) {
    if (test()) return Promise.resolve(true);
    if (!charges[nom]) charges[nom] = new Promise(resoudre => {
      if (typeof document === 'undefined') { resoudre(false); return; }
      const s = document.createElement('script');
      const fin = ok => { clearTimeout(t); resoudre(ok && test()); };
      const t = setTimeout(() => fin(false), delai || 8000);   // site trop lent : on continue sans lui (il peut arriver plus tard)
      s.src = SITE + 'assets/' + nom; s.async = true;
      s.onload = () => fin(true); s.onerror = () => fin(false);
      document.head.appendChild(s);
    });
    return charges[nom];
  }
  const moteur = () => racine.Equipage && typeof racine.Equipage.creer === 'function' && typeof racine.Equipage.normaliser === 'function' ? racine.Equipage : null;
  const chargerMoteur = delai => script('equipage.js', () => !!moteur(), delai);
  const compteCommun = () => racine.CompteCommun && typeof racine.CompteCommun.configurer === 'function' ? racine.CompteCommun : null;
  const chargerCompte = delai => script('compte-commun.js', () => !!compteCommun(), delai);

  /* ── Dessiner ──
     dessiner(conteneur, av, { taille, cadre, etat, label }) : l'avatar av (description validée, ou null pour l'avatar de
     base) ; rend une poignée (etat, options, maj, bulle, geste, marque, serie, detruire). Sans le moteur : l'image de l'avatar
     de base (img/), et une poignée qui ne fait rien ; dessinerDeNouveau() la remplace quand le moteur arrive. */
  const RIEN = { etat() { return this; }, options() { return this; }, maj() { return this; }, marque() { return this; }, serie() { return this; }, bulle() { return false; }, geste() { return false; }, detruire() {}, fixe: true };
  function dessiner(conteneur, av, o) {
    o = o || {};
    const E = moteur(), t = o.taille || 96, buste = o.cadre === 'buste' || (o.cadre !== 'entier' && t < 64);
    conteneur.classList.add('qz-av');
    if (o.label !== undefined) { conteneur.setAttribute('role', 'img'); conteneur.setAttribute('aria-label', o.label); }
    if (E) {
      try {
        const zone = document.createElement('span');
        zone.className = 'qz-av-dessin';
        conteneur.replaceChildren(zone);
        return E.creer(zone, av || E.neutre(), { taille: t, cadre: buste ? 'buste' : 'entier', etat: o.etat || 'lobby', compagnon: o.compagnon === true, anime: o.anime !== false, alt: '' });
      } catch (e) { /* l'image de base ci-dessous */ }
    }
    const img = document.createElement('img');
    img.src = buste ? 'img/avatar-de-base-buste.svg' : 'img/avatar-de-base.svg';
    img.alt = ''; img.width = buste ? t : Math.round(t * 48 / 56); img.height = t; img.className = 'qz-av-base';
    conteneur.replaceChildren(img);
    return Object.create(RIEN);
  }

  Q.avatar = { SITE, MAX_OCTETS, GESTES, NB_PHRASES, canon, taille, valider, geste, phrase, moteur, chargerMoteur, compteCommun, chargerCompte, dessiner,
    base: () => { const E = moteur(); return E ? E.neutre() : null; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = Q.avatar;
})(typeof window !== 'undefined' ? window : globalThis);
