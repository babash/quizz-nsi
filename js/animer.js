/* QuizzNSI : la page projetée par l'enseignant·e (MIT, Babash - NSI Tani Malandi).
   Elle tient la séance : elle diffuse les diapositives et les questions, reçoit les réponses,
   calcule les points (js/bareme.js) et renvoie la correction. Rien n'est enregistré en ligne ;
   l'état de la séance reste dans cet onglet (sessionStorage), pour survivre à un rechargement.
   Sécurité : tout ce qui vient du canal (présence, réponses) est validé par js/messages.js ; les
   pseudos ne s'affichent que par textContent ; l'état relu dans le stockage est contrôlé.
   Les avatars (T275) : chaque téléphone envoie, chiffrée pour cette page, la description de son avatar (message « av ») ;
   elle est validée par le moteur du site (js/avatar.js) et remplacée par l'avatar de base si elle est hors catalogue ou mal
   formée. Modifiable au lobby, figée à « Commencer » (un·e élève qui arrive ensuite garde le premier avatar reçu). Au lobby,
   un téléphone peut faire dire à son avatar une phrase de la liste fermée du moteur, ou faire un geste : un numéro ou un nom
   connu, jamais un texte.
   La charge (T286, js/lobby.js) : une séance est prévue pour 40 élèves en même temps. Les signes suivent le rythme de la
   classe (0,5 par seconde pour toute la classe), appliqué aussi ici, à la réception ; au-delà de 40 élèves, ils se coupent,
   et la page le dit. Un avatar ou un signe rejoué (numéro déjà vu) est ignoré. Au lobby, la page ne renvoie rien aux
   téléphones qui arrivent (leur présence leur suffit). */
(function () {
  'use strict';
  const Q = window.QuizzNSI, $ = Q.$, B = Q.bareme, el = Q.el, MN = Q.bareme.minuterie;
  /* Une adresse affichée (sans https://) : elle ne passe à la ligne qu'après une barre oblique ou avant « ? » et « & »,
     jamais au milieu d'un nom (« quizz-n / si ») ; du texte et des <wbr>, jamais de HTML venu d'ailleurs. */
  function ecrireLien(z, url) {
    const morceaux = String(url).replace(/^https?:\/\//, '').split(/(?<=\/)|(?=[?&])/);
    // chaque morceau est insécable (css : .qz-lien span, white-space: nowrap) : rien ne coupe « quizz-nsi » à son trait d'union
    z.replaceChildren(...morceaux.flatMap((m, i) => (i ? [el('wbr')] : []).concat([el('span', {}, m)])));
  }
  let cours, seance = null, st, presents = new Map(), renvoi = null;
  const L = Q.lobby;
  let nbPresence = 0; // les élèves dans la présence (même compte que sur les téléphones : js/lobby.js)
  const cle = () => 'animer:' + cours.id;
  const sauver = () => Q.session.ecrire(cle(), st);
  const diapo = () => cours.diapositives[st.index];
  const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
  const envoyer = m => { if (seance) seance.envoyer(m); };
  // les diapositives où les élèves répondent : les questions à choix, et les autres types (js/activites.js)
  const inter = d => !!d && Q.INTERACTIFS.includes(d.type);
  const qcu = d => !!d && d.type === 'question';

  function etatNeuf(code) {
    return { code: code || Q.nouveauCode(), id: Q.nouvelId(), commence: false, index: 0, f: 0, duree: 45, podium: 'fin', series: true,
      adresse: 'monsieur', sansPseudos: false, joueurs: {}, bannis: [], q: {}, ordre: [], fini: false };
  }

  // L'état relu dans le stockage de l'onglet a pu être modifié : on ne garde que ce qui est conforme.
  const NONCE = /^[0-9a-f]{16}$/, EMPREINTE = /^[A-Za-z0-9_-]{86}$/;
  const DUREES = [0, 20, 30, 45, 60, 90], PODIUMS = ['fin', 'chaque', 'jamais'];
  function etatRelu(v) {
    const ent = (x, a, b) => Number.isSafeInteger(x) && x >= a && x <= b;
    if (!v || typeof v !== 'object' || Q.lireCode(v.code) !== v.code || !Q.messages.estId(v.id)) return null;
    if (!ent(v.index, 0, cours.diapositives.length - 1) || !DUREES.includes(v.duree) || !PODIUMS.includes(v.podium)) return null;
    const qids = new Set(cours.interactifs.map(q => q.id)), parId = new Map(cours.interactifs.map(q => [q.id, q]));
    const st = etatNeuf(v.code);
    Object.assign(st, { id: v.id, commence: v.commence === true, fini: v.fini === true, index: v.index, f: ent(v.f, 0, 100) ? v.f : 0, duree: v.duree, podium: v.podium, series: v.series !== false,
      adresse: v.adresse === 'madame' ? 'madame' : 'monsieur', sansPseudos: v.sansPseudos === true });
    st.bannis = Array.isArray(v.bannis) ? v.bannis.filter(c => typeof c === 'string' && /^[a-z0-9]{0,64}$/.test(c)) : [];
    st.ordre = Array.isArray(v.ordre) ? v.ordre.filter(q => qids.has(q)) : [];
    if (v.q && typeof v.q === 'object') for (const [qid, e] of Object.entries(v.q)) {
      if (!qids.has(qid) || !e || typeof e !== 'object' || !ent(e.ouverte, 0, 1e14)) continue;
      // la minuterie de la question : durée de départ, ajouts de 15 s, pauses (un état d'avant T131 n'a que « fin »)
      const ancienne = ent(e.fin, 0, 1e14) ? Math.round((e.fin - e.ouverte) / 1000) : 0;
      const duree = DUREES.includes(e.duree) ? e.duree : DUREES.includes(ancienne) ? ancienne : e.fin === null ? 0 : v.duree;
      const pauseDepuis = ent(e.pauseDepuis, e.ouverte, 1e14) && duree > 0 && e.ferme !== true ? e.pauseDepuis : null;
      st.q[qid] = { ouverte: e.ouverte, duree, ajouts: ent(e.ajouts, 0, MN.MAX_AJOUTS) && duree > 0 ? e.ajouts : 0, pauseMs: ent(e.pauseMs, 0, 1e10) ? e.pauseMs : 0, pauseDepuis,
        parTemps: e.parTemps === true && e.ferme === true, ferme: e.ferme === true, revelee: e.revelee === true, raison: typeof e.raison === 'string' ? e.raison.slice(0, 40) : '',
        rebonds: Array.isArray(e.rebonds) ? e.rebonds.filter(p => Q.filtrerPseudo(p).ok) : [],
        seuil: e.seuil === 2 ? 2 : 1, nuage: parId.get(qid).type === 'nuage' ? nuageRelu(e.nuage) : undefined };
    }
    if (v.joueurs && typeof v.joueurs === 'object') for (const [id, j] of Object.entries(v.joueurs)) {
      if (!Q.messages.estId(id) || !j || typeof j !== 'object' || !Q.filtrerPseudo(j.pseudo).ok || !ent(j.total, 0, 1e7)) continue;
      const rep = {};
      if (j.rep && typeof j.rep === 'object') for (const [qid, r] of Object.entries(j.rep)) {
        if (!qids.has(qid) || !r || !ent(r.ms, -1e7, 1e9)) continue;
        const dq = parId.get(qid);
        const k = ent(r.k, 0, B.MAX_CHANGEMENTS) ? r.k : 0;
        if (dq.type === 'question') { if (!ent(r.c, 0, 3)) continue; rep[qid] = { c: r.c, ms: r.ms, k }; }
        else { const a = Q.activites.valider(dq, r.a); if (a === null) continue; rep[qid] = { a, ms: r.ms, k }; }
        if (typeof r.n === 'string' && NONCE.test(r.n)) rep[qid].n = r.n; // le nombre tiré au hasard de l'envoi retenu
        if (typeof r.juste === 'boolean' && ent(r.gain, 0, 1000) && r.detail && typeof r.detail === 'object') {
          const d = {}; let ok = true;
          for (const k of ['participation', 'juste', 'rapidite', 'rebond']) { if (!ent(r.detail[k], 0, 1000)) ok = false; d[k] = r.detail[k]; }
          if (ok) Object.assign(rep[qid], { juste: r.juste, gain: r.gain, detail: d });
        }
      }
      st.joueurs[id] = { pseudo: j.pseudo, cle: Q.clePseudo(j.pseudo), rep, total: j.total, retire: j.retire === true, de: typeof j.de === 'string' && EMPREINTE.test(j.de) ? j.de : null,
        av: avatarGarde(j.av), avRecu: j.avRecu === true, avN: typeof j.avN === 'string' && NONCE.test(j.avN) ? j.avN : undefined,
        avQ: L.estNumero(j.avQ) ? j.avQ : undefined, sgQ: L.estNumero(j.sgQ) ? j.sgQ : undefined };
    }
    return st;
  }

  // Le nuage relu : chaque mot repasse le filtre, les identifiants sont contrôlés, les empreintes sont des nombres.
  function nuageRelu(v) {
    const n = Q.activites.nuageVide(), ent = (x, a, b) => Number.isSafeInteger(x) && x >= a && x <= b, ids = l => Array.isArray(l) ? [...new Set(l.filter(Q.messages.estId))].slice(0, 100000) : [];
    if (!v || typeof v !== 'object') return n;
    if (Array.isArray(v.supprimes)) n.supprimes = v.supprimes.filter(x => ent(x, 0, 2 ** 32 - 1)).slice(0, 5000);
    if (Array.isArray(v.mots)) for (const w of v.mots.slice(0, 20000)) {
      const f = w && Q.activites.filtrerMot(w.m);
      if (!f || !f.ok || f.mot !== w.m || !ent(w.k, 0, 99999) || n.mots.some(x => x.k === w.k || x.cle === Q.clePseudo(w.m))) continue;
      n.mots.push({ k: w.k, m: w.m, cle: Q.clePseudo(w.m), de: ids(w.de), votes: ids(w.votes) });
    }
    n.suivant = Math.max(ent(v.suivant, 0, 99999) ? v.suivant : 0, ...n.mots.map(w => w.k + 1));
    return n;
  }

  /* ── Les avatars (T275) ─────────────────────
     j.av : la description reçue du téléphone, validée par le moteur (js/avatar.js), ou null (pas d'avatar reçu, ou avatar
     refusé : l'avatar de base). Si le moteur n'est pas encore chargé (site lent), la description est gardée telle quelle,
     bornée, et validée dès qu'il arrive ; sans moteur, rien n'est dessiné que l'avatar de base. */
  const A = Q.avatar;
  function avatarGarde(av) {
    if (av === null || av === undefined) return null;
    if (A.moteur()) return A.valider(av);
    return av && typeof av === 'object' && !Array.isArray(av) && A.taille(av) <= A.MAX_OCTETS ? av : null;
  }
  function revaliderAvatars() { for (const j of Object.values(st.joueurs)) j.av = avatarGarde(j.av); }

  /* ── Les élèves ─────────────────────────── */
  const joueursActifs = () => Object.entries(st.joueurs).filter(([, j]) => !j.retire).map(([id, j]) => Object.assign({ id }, j));
  /* Clé perdue (docs/DONNEES.md) : un téléphone revenu avec un nouvel identifiant sous le même pseudo. L'ancien identifiant
     reste dans la séance (ses points restent comptés, rien n'est fusionné) ; tant qu'il est déconnecté et qu'un autre
     identifiant porte le même pseudo, c'est un « ancien appareil » : marqué en texte dans la liste, sans bouton « Retirer »
     (qui retirerait aussi le pseudo du nouvel appareil), ni sur le podium ni dans « En série ». Le nouveau garde le pseudo.
     Si aucun des deux n'est connecté, le plus récent garde le pseudo. */
  function anciensAppareils() {
    const groupes = new Map(), caches = new Set();
    for (const j of joueursActifs()) { if (!groupes.has(j.cle)) groupes.set(j.cle, []); groupes.get(j.cle).push(j); }
    for (const g of groupes.values()) {
      if (g.length < 2) continue;
      const garde = g.some(j => presents.has(j.id)) ? g.filter(j => presents.has(j.id)) : [g[g.length - 1]];
      for (const j of g) if (!garde.includes(j)) caches.add(j.id);
    }
    return caches;
  }
  const presentsActifs = () => [...presents.values()].filter(p => p.role === 'eleve' && st.joueurs[p.id] && !st.joueurs[p.id].retire);

  function onPresence(liste) {
    const avant = presents;
    presents = new Map();
    let arrive = false;
    nbPresence = L.compterEleves(liste);
    const toutes = (Array.isArray(liste) ? liste : []).map(Q.messages.presence).filter(Boolean);
    // une seule page projetée par séance : on prévient si une autre est dans la présence
    const autres = toutes.filter(p => p.role === 'hote' && !(p.id === st.id && p.cle && cleHote && p.cle.x === cleHote.publique.x));
    $('autreHote').hidden = !autres.length;
    $('autreHote').textContent = autres.length ? 'Attention : une autre page projetée est ouverte sur cette séance (onglet dupliqué, autre ordinateur ?). Ferme-la : les réponses des élèves risquent de n\'arriver qu\'à l\'une des deux.' : '';
    const valides = toutes.filter(p => p.role === 'eleve');
    for (const p of valides) {
      /* Un identifiant est relié, dès sa première présence, à la clé publique de son appareil (js/chiffre.js) et à son
         pseudo. Une entrée de présence qui porte cet identifiant avec une autre clé, sans clé, ou avec un autre pseudo
         (même en recopiant l'identifiant et la clé, deux valeurs publiques) est ignorée, sans rien changer ni envoyer : ni
         pseudo, ni refus, ni retrait. Un pseudo ne change donc jamais sous un même identifiant (le téléphone qui veut un autre
         pseudo repart avec un nouvel identifiant). L'identifiant d'un·e élève n'est connu des autres qu'une fois sa présence
         publiée, avec sa clé : personne ne peut le devancer. */
      const de = Q.chiffre.empreinte(p.cle), j = st.joueurs[p.id];
      if (j && ((j.de && de !== j.de) || !p.pseudo || Q.clePseudo(p.pseudo) !== j.cle)) continue;
      if (!p.pseudo || (!j && !de)) { envoyer({ t: 'refus', id: p.id, raison: 'invalide' }); continue; }
      const c = Q.clePseudo(p.pseudo);
      if (st.bannis.includes(c)) { if (!j || !j.retire) envoyer({ t: 'retire', id: p.id }); if (j) j.retire = true; continue; }
      const pris = Object.entries(st.joueurs).some(([id, k]) => id !== p.id && !k.retire && k.cle === c && (presents.has(id) || valides.some(x => x.id === id)));
      if (pris && !j) { envoyer({ t: 'refus', id: p.id, raison: 'pris' }); continue; }
      if (!j) st.joueurs[p.id] = { pseudo: p.pseudo, cle: c, rep: {}, total: 0, de };
      else if (!j.de && de) j.de = de; // un état d'avant T131b, sans clé reliée
      if (!avant.has(p.id)) arrive = true;
      presents.set(p.id, p);
    }
    sauver();
    majEleves();
    majCapacite();
    // un·e élève arrive ou revient pendant le cours : la phase en cours lui est renvoyée ; au lobby, rien (sa présence
    // lui suffit : le téléphone affiche le lobby dès qu'il voit la page projetée)
    if (arrive && (st.commence || st.fini)) planifierRenvoi();
  }
  /* Au-delà de 40 élèves (la capacité prévue, js/lobby.js) : une phrase discrète et vraie pour l'enseignant·e, au lobby, à
     côté du nombre d'élèves, et dans la légende des bustes pendant les questions. */
  function majCapacite() {
    const plus = nbPresence > L.CAPACITE, z = $('capacite');
    z.hidden = !plus;
    z.textContent = plus ? '⚠ Plus de ' + L.CAPACITE + ' élèves, la limite prévue : les signes du lobby sont coupés, et la connexion en direct peut décrocher (service gratuit).' : '';
    $('capaciteQ').hidden = !plus;
    $('capaciteQ').textContent = plus ? 'Plus de ' + L.CAPACITE + ' élèves : au-delà de ce qui est prévu.' : '';
    $('pastilleSeance').title = plus ? 'QuizzNSI est prévu pour ' + L.CAPACITE + ' élèves en même temps.' : '';
    majPhraseLobby();
  }
  // la phrase du lobby : vraie avec ou sans moteur d'avatars (site en panne), avec ou sans signes (plus de 40 élèves)
  let moteurEtat = 'attente';
  function majPhraseLobby() {
    const z = $('phraseLobby');
    if (!z) return;
    const base = 'Un prénom ou un pseudo, au choix de chaque élève, jamais un nom de famille. Un pseudo déplacé se retire d\'un clic : l\'élève en choisit un autre.';
    const av = moteurEtat === 'ok' ? (L.signesCoupes(nbPresence)
      ? ' Chaque élève vient avec l\'avatar de son compte (ou l\'Esprit en capuche, sans compte) et peut le changer jusqu\'à « Commencer ».'
      : ' Chaque élève vient avec l\'avatar de son compte (ou l\'Esprit en capuche, sans compte), peut le changer jusqu\'à « Commencer », et lui faire faire un geste ou dire une phrase toute faite.')
      : moteurEtat === 'ko' ? ' Le site Ressources NSI et SNT ne répond pas : tout le monde a l\'avatar de base, sans geste ni phrase.' : '';
    if (z.textContent !== base + av) z.textContent = base + av;
  }

  function majEleves() {
    const l = joueursActifs().sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'));
    const enLigne = l.filter(j => presents.has(j.id));
    const txt = pluriel(enLigne.length, 'élève');
    $('nbEleves').textContent = enLigne.length; $('nbEleves2').textContent = enLigne.length; $('nbBarre').textContent = txt;
    if (!st.fini) $('qrNb').textContent = 'Dans la séance : ' + txt + '.';
    const anciens = anciensAppareils();
    const items = () => l.map(j => el('li', { class: presents.has(j.id) ? '' : 'absent' },
      el('span', {}, j.pseudo, st.commence && !anciens.has(j.id) ? flammeDe(st.joueurs[j.id]) : null,
        presents.has(j.id) ? null : el('small', {}, anciens.has(j.id) ? ' (ancien appareil, déconnecté·e)' : ' (déconnecté·e)')),
      anciens.has(j.id) ? null : el('button', { type: 'button', class: 'ap-bt ap-bt-mini retirer', 'data-retirer': j.id, 'aria-label': 'Retirer le pseudo ' + j.pseudo }, 'Retirer')));
    // le plateau : regroupé (une arrivée groupée ne le redessine pas à chaque élève), sauf au premier affichage
    clearTimeout(plateauMinuterie);
    if (!cases.size || l.length === 0) majPlateau(l, anciens);
    else plateauMinuterie = setTimeout(() => { const ll = joueursActifs().sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr')); majPlateau(ll, anciensAppareils()); }, 250);
    $('eleves2').replaceChildren(...items());
    majStatut(); majReponses();
  }

  /* Le plateau du lobby (charte/applis.md du site : .ap-plateau) : un avatar par élève, sur sa dalle, son pseudo dessous
     (masquable d'un clic : la place reste) et son bouton « Retirer ». Les cases sont gardées d'une mise à jour à l'autre :
     un avatar n'est redessiné que si sa description change. */
  let plateauMinuterie = null;
  const cases = new Map(); // id -> { li, av (forme canonique), p (poignée du moteur), dessin ('moteur' | 'base'), t (taille) }
  /* La taille des avatars suit le nombre d'élèves (T286) : jusqu'à 40, tout le plateau tient à l'écran, sous le titre,
     sans défilement (en 1280 × 720 comme en 1440 × 900). On essaie les tailles de la plus grande à la plus petite ; la plus
     grande qui tient est gardée. Au-delà (plus de 40 élèves, ou un écran trop petit), la plus petite, et le plateau défile :
     une phrase le dit. Petit écran (une colonne) : le plateau suit la page, avec des avatars de 64 px au-delà de 12 élèves.
     Une taille : [avatar, place des bulles au-dessus de chaque rangée] ; sous 80 px, une bulle passe sur la rangée du dessus
     le temps de la lire (6 au plus à la fois, au rythme de la classe). */
  const TAILLES = [[96, 66], [80, 44], [72, 10], [64, 8], [56, 8], [48, 6]];
  let taillePlateau = 96, clePlateau = '', fenetrePlateau = '', nPlateau = 0;
  function ajusterPlateau() {
    const z = $('eleves');
    if (!z || $('accueil').hidden) return;
    const n = z.querySelectorAll('.ap-joueur').length;
    // la mesure ne se refait que si le nombre d'élèves, la fenêtre ou la ligne de capacité a changé
    const cle = n + ':' + window.innerWidth + 'x' + window.innerHeight + ':' + $('capacite').hidden + ':' + z.querySelectorAll('.ap-joueur.absent').length;
    if (cle === clePlateau) return false;
    // plus d'élèves dans la même fenêtre : on part de la taille actuelle (une ou deux mesures) ; sinon, de la plus grande
    const fenetre = window.innerWidth + 'x' + window.innerHeight, depart = fenetre === fenetrePlateau && n >= nPlateau ? Math.max(0, TAILLES.findIndex(x => x[0] === taillePlateau)) : 0;
    clePlateau = cle; fenetrePlateau = fenetre; nPlateau = n;
    $('accueil').classList.toggle('qz-lobby-plein', n > 24);
    const haut = z.getBoundingClientRect().top + window.scrollY;
    const dispo = Math.floor(window.innerHeight - haut - 10), large = window.innerWidth > 760 && dispo >= 200;
    let choix = TAILLES[0], tient = true;
    const poser = ([t, b]) => { z.style.setProperty('--qz-taille', t + 'px'); z.style.setProperty('--qz-bulle', b + 'px'); z.dataset.taille = String(t); };
    z.classList.remove('qz-plateau-defile'); z.style.maxHeight = '';
    if (!large) choix = n > 12 ? TAILLES[3] : TAILLES[0];
    else {
      tient = false;
      for (const x of TAILLES.slice(depart)) { poser(x); choix = x; if (z.scrollHeight <= dispo) { tient = true; break; } }
      if (!tient) { z.classList.add('qz-plateau-defile'); z.style.maxHeight = Math.max(dispo, 200) + 'px'; }
    }
    poser(choix);
    const note = $('plateauNote');
    note.hidden = tient;
    note.textContent = tient ? '' : n > L.CAPACITE ? 'Plus de ' + L.CAPACITE + ' élèves : le plateau défile (fais défiler la liste des avatars).' : 'L\'écran est trop petit pour tout le plateau : il défile (fais défiler la liste des avatars).';
    if (choix[0] !== taillePlateau) { taillePlateau = choix[0]; for (const c of cases.values()) c.t = 0; return true; }
    return false;
  }
  function majPlateau(l, anciens) {
    const z = $('eleves'), garder = new Set();
    for (const j of l) {
      garder.add(j.id);
      let c = cases.get(j.id);
      if (!c) {
        const li = el('li', { class: 'ap-joueur' }, el('span', { class: 'qz-av-case' }), el('span', { class: 'ap-dalle' }), el('span', { class: 'ap-pseudo' }));
        c = { li, av: undefined, p: null, dessin: null }; cases.set(j.id, c);
      }
      c.li.classList.toggle('absent', !presents.has(j.id));
      const ps = c.li.querySelector('.ap-pseudo');
      ecrirePseudo(ps, j.pseudo, st.commence && !anciens.has(j.id) ? flammeDe(st.joueurs[j.id]) : null,
        presents.has(j.id) ? null : el('small', {}, anciens.has(j.id) ? ' (ancien appareil, déconnecté·e)' : ' (déconnecté·e)'));
      ps.title = j.pseudo;
      const b = c.li.querySelector('.retirer');
      if (anciens.has(j.id)) { if (b) b.remove(); }
      else if (!b) c.li.appendChild(el('button', { type: 'button', class: 'ap-bt ap-bt-mini retirer', 'data-retirer': j.id, 'aria-label': 'Retirer le pseudo ' + j.pseudo }, 'Retirer'));
      z.appendChild(c.li); // dans l'ordre alphabétique (un nœud déjà là est seulement déplacé)
    }
    for (const [id, c] of cases) if (!garder.has(id)) { if (c.p) c.p.detruire(); c.li.remove(); cases.delete(id); }
    const vide = z.querySelector('li.vide');
    if (!l.length && !vide) z.appendChild(el('li', { class: 'vide' }, 'Personne pour l\'instant.'));
    if (l.length && vide) vide.remove();
    // la taille d'abord (les cases sont posées, sans dessin), puis les pseudos à leur place, puis les dessins : un avatar
    // n'est redessiné que si sa description ou la taille a changé
    ajusterPlateau();
    ajusterPseudos(z);
    for (const j of l) {
      const c = cases.get(j.id);
      const av = st.joueurs[j.id].av, cleAv = av ? A.canon(av) : '', dessin = A.moteur() ? 'moteur' : 'base';
      if (c.av !== cleAv || c.dessin !== dessin || c.t !== taillePlateau) {
        if (c.p) c.p.detruire();
        c.p = A.dessiner(c.li.firstChild, av, { taille: taillePlateau, etat: 'lobby', label: 'Avatar de ' + j.pseudo });
        c.av = cleAv; c.dessin = dessin; c.t = taillePlateau;
      }
    }
  }
  /* Un pseudo sous un avatar du plateau ou un buste (T295) : il passe à la ligne après « - », « _ », « . » ou une espace, ou
     avant les chiffres qui le terminent, jamais au milieu d'un mot. Un morceau trop large pour sa case est écrit plus petit
     (jusqu'à 85 %) ; s'il ne tient toujours pas, il est coupé une fois, en son milieu, avec un trait d'union.
     Du texte seulement (textContent), jamais de HTML. */
  const COUPURE = String.fromCharCode(0xAD); // le trait d'union conditionnel : visible seulement si la ligne s'y coupe
  function ecrirePseudo(z, pseudo, ...apres) {
    const morceaux = String(pseudo).split(/(?<=[-_.\s])|(?<=\D)(?=\d+$)/).filter(Boolean);
    z.replaceChildren(...morceaux.flatMap((m, i) => (i ? [el('wbr')] : []).concat([el('span', { class: 'qz-ps' }, m)])), ...apres.filter(x => x));
    z.style.fontSize = '';
  }
  function ajusterPseudos(racine) {
    const ps = [...racine.querySelectorAll('.ap-pseudo')].filter(p => p.offsetParent && p.querySelector('.qz-ps'));
    for (const p of ps) { p.style.fontSize = ''; p.style.minHeight = ''; for (const m of p.querySelectorAll('.qz-ps')) if (m.dataset.m) { m.textContent = m.dataset.m; delete m.dataset.m; } }
    // d'abord toutes les mesures, puis toutes les écritures (une seule mise en page)
    const mesures = ps.map(p => { const place = p.parentElement.getBoundingClientRect().width - 2, ms = [...p.querySelectorAll('.qz-ps')];
      return { p, place, base: parseFloat(getComputedStyle(p).fontSize), haut: p.getBoundingClientRect().height, ms: ms.map(m => ({ m, l: m.getBoundingClientRect().width })) }; });
    for (const { p, place, base, haut, ms } of mesures) {
      const large = Math.max(0, ...ms.map(x => x.l));
      if (!(large > place) || !(place > 0)) continue;
      const k = Math.max(0.85, place / large);
      p.style.fontSize = (Math.floor(base * k * 2) / 2) + 'px';
      p.style.minHeight = haut + 'px'; // la même hauteur qu'avant : les « Retirer » et les bustes restent alignés
      if (k > 0.85) continue;
      for (const { m, l } of ms) {
        const t = m.textContent;
        if (l * 0.85 <= place || t.length < 6) continue;
        const i = Math.round(t.length / 2);
        m.dataset.m = t; m.textContent = t.slice(0, i) + COUPURE + t.slice(i);
      }
    }
  }
  function basculerPseudos() {
    st.sansPseudos = !st.sansPseudos; sauver(); majPseudos();
    Q.annoncer(st.sansPseudos ? 'Pseudos masqués.' : 'Pseudos affichés.');
  }
  function majPseudos() {
    for (const id of ['eleves', 'reponsesRangee']) $(id).classList.toggle('ap-sans-pseudos', st.sansPseudos);
    for (const b of document.querySelectorAll('[data-pseudos]')) { b.setAttribute('aria-pressed', String(st.sansPseudos)); b.textContent = st.sansPseudos ? 'Montrer les pseudos' : 'Masquer les pseudos'; }
  }

  /* Pendant la question : la variante discrète (charte/applis.md : .ap-reponses). Un buste par élève connecté·e, immobile,
     « réfléchit » puis le fanion « a répondu » dès sa première réponse reçue (jamais juste ou faux, jamais ce qu'il ou elle a
     répondu, ni un changement d'avis) ; la flamme de sa série, si les séries sont affichées. */
  const bustes = new Map(); // id -> { s, p, av, dessin, etat, serie, t }
  /* La taille des bustes (T286) : ils tiennent entre la question et la barre des commandes, sans passer dessous. On essaie,
     de la plus grande à la plus petite : 48, 40 et 32 px avec les pseudos, puis 32 et 24 px sans eux (repli : le pseudo reste
     dans le texte de remplacement et au survol, et la légende le dit). Si la question laisse trop peu de place (un long code),
     la rangée défile dans la place qui reste. L'écran de question, lui, ne change pas. */
  const BUSTES = [[48, true], [40, true], [32, true], [32, false], [24, false]];
  let tailleBustes = BUSTES[0];
  function ajusterBustes() {
    const z = $('reponsesQ'), r = $('reponsesRangee'), barre = $('commandes');
    if (z.hidden || !r.children.length) return false;
    const fixe = getComputedStyle(barre).position === 'sticky' || getComputedStyle(barre).position === 'fixed';
    const poser = ([t, ps]) => { r.style.setProperty('--qz-buste', t + 'px'); r.classList.toggle('qz-bustes-sans-pseudo', !ps); };
    r.style.maxHeight = ''; r.classList.remove('qz-bustes-defile');
    let choix = BUSTES[0];
    if (fixe) {
      const bas = window.innerHeight - barre.getBoundingClientRect().height;
      const legende = z.getBoundingClientRect().bottom - r.getBoundingClientRect().bottom;
      const dispo = bas - (r.getBoundingClientRect().top + window.scrollY) - legende - 4;
      let tient = false;
      for (const x of BUSTES) { poser(x); choix = x; if (r.scrollHeight <= dispo) { tient = true; break; } }
      if (!tient) { r.classList.add('qz-bustes-defile'); r.style.maxHeight = Math.max(dispo, 40) + 'px'; }
    }
    poser(choix);
    $('bustesNote').hidden = choix[1];
    $('bustesNote').textContent = choix[1] ? '' : 'Pseudos : au survol d\'un buste';
    tailleBustes = choix;
  }
  function majReponses() {
    const z = $('reponsesQ'), d = st && st.commence && !st.fini ? diapo() : null, e = inter(d) && d.type !== 'nuage' ? st.q[d.id] : null;
    const voir = !!e && !e.revelee;
    if (z.hidden === voir) z.hidden = !voir;
    if (!voir) return;
    const anciens = anciensAppareils(), l = presentsActifs().map(p => Object.assign({ id: p.id }, st.joueurs[p.id])).filter(j => !anciens.has(j.id)).sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'));
    const r = $('reponsesRangee'), garder = new Set();
    let nouveaux = false;
    // d'abord les cases (pseudo, place), pour choisir la taille ; puis les dessins, une seule fois à la bonne taille
    for (const j of l) {
      garder.add(j.id);
      let b = bustes.get(j.id);
      if (!b) { const s = el('span', { class: 'qz-buste' }, el('span', { class: 'qz-av-case' }), el('span', { class: 'ap-pseudo' })); b = { s, p: null, av: undefined, dessin: null, etat: null, serie: -1, t: 0 }; bustes.set(j.id, b); nouveaux = true; }
      if (b.pseudo !== j.pseudo) { ecrirePseudo(b.s.lastChild, j.pseudo); b.pseudo = j.pseudo; nouveaux = true; }
      b.s.title = j.pseudo;
      r.appendChild(b.s);
    }
    for (const [id, b] of bustes) if (!garder.has(id)) { if (b.p) b.p.detruire(); b.s.remove(); bustes.delete(id); }
    // la taille ne se recalcule que si le nombre de bustes, la fenêtre ou la question a changé
    const cle = l.length + ':' + window.innerWidth + 'x' + window.innerHeight + ':' + d.id;
    if (cle !== cleBustes) { cleBustes = cle; ajusterBustes(); nouveaux = true; }
    if (nouveaux) ajusterPseudos(r);
    for (const j of l) {
      const b = bustes.get(j.id);
      const av = j.av, cleAv = av ? A.canon(av) : '', dessin = A.moteur() ? 'moteur' : 'base';
      if (b.av !== cleAv || b.dessin !== dessin || b.t !== tailleBustes[0]) { if (b.p) b.p.detruire(); b.p = A.dessiner(b.s.firstChild, av, { taille: tailleBustes[0], cadre: 'buste', etat: 'attente', anime: false }); b.av = cleAv; b.dessin = dessin; b.t = tailleBustes[0]; b.etat = null; b.serie = -1; }
      const repondu = !!j.rep[d.id], serie = st.series ? serieDe(j).n : 0, etat = repondu ? 'repondu' : 'attente';
      if (b.etat !== etat) { b.p.etat(etat); b.etat = etat; }
      if (b.serie !== serie) { b.p.serie(serie >= 2 ? serie : 0); b.serie = serie; }
      b.s.firstChild.setAttribute('role', 'img');
      b.s.firstChild.setAttribute('aria-label', j.pseudo + (repondu ? ', a répondu' : ', réfléchit') + (serie >= 2 ? ', série de ' + serie : ''));
    }
  }
  let cleBustes = '';

  function retirer(id) {
    const j = st.joueurs[id];
    if (!j) return;
    j.retire = true;
    if (!st.bannis.includes(j.cle)) st.bannis.push(j.cle);
    envoyer({ t: 'retire', id });
    sauver(); majEleves();
    Q.annoncer('Pseudo ' + j.pseudo + ' retiré.');
  }

  /* ── Les messages des élèves ─────────────── */
  let accuses = new Set(), accuseMinuterie = null;
  let cleHote = null; // la paire de clés de la page projetée (js/chiffre.js)
  async function onMessage(brut) {
    const env = Q.messages.versHote(brut);
    if (!env) return; // message non conforme : ignoré
    // « bonjour » : un téléphone revenu demande la phase en cours (au lobby, il n'en a pas besoin)
    if (env.t === 'bonjour') { if (st.commence || st.fini) planifierRenvoi(); return; }
    if (env.t === 'av') { recevoirAvatar(env); return; }
    if (env.t === 'rep') {
      if (!cleHote) return;
      const recu = Date.now();
      /* L'enveloppe ne dit pas qui l'envoie (js/chiffre.js) : la page projetée essaie les clés reliées aux élèves (non
         retiré·e·s) ; seule la bonne déchiffre. L'identifiant déchiffré doit être celui de l'élève relié·e à cette clé :
         aucun téléphone ne touche à la réponse d'un·e autre. Sinon : ignoré, sans accusé. */
      const x0 = await cleHote.dechiffrer(env, Object.values(st.joueurs).filter(j => !j.retire && j.de).map(j => j.de));
      if (!x0) return; // illisible, forgée ou d'une clé inconnue : ignorée
      const sg = Q.messages.signe(x0.objet);
      if (sg) { recevoirSigne(sg, x0.de); return; }
      if (!st.commence) return;
      const m = Q.messages.reponse(x0.objet);
      if (!m) return;
      const d = diapo(), etat = inter(d) ? st.q[d.id] : null;
      if (!etat || m.qid !== d.id) return;
      const j = st.joueurs[m.id];
      if (!j || j.retire || !j.de || j.de !== x0.de) return;
      const de = x0.de;
      if (d.type === 'nuage') { recevoirNuage(d, etat, m, recu); return; }
      if (etat.ferme) return; // après le zéro ou la correction : plus rien n'est accepté (pas d'accusé)
      // le choix reçu : une réponse d'un autre type est contrôlée contre la diapositive du cours (longueur, indices)
      const v = qcu(d) ? (m.c === undefined ? null : m.c) : (m.r === undefined ? null : Q.activites.valider(d, m.r));
      if (v === null) return;
      // changer d'avis : le dernier choix compte, et son instant (hors pause) pour la rapidité (js/bareme.js, retenir) ;
      // le temps hors pause : un choix fait pendant la pause compte le temps du début de la pause. Rien n'est affiché
      // de ces changements : le compteur ne voit qu'une réponse par élève.
      const avant = j.rep[d.id], ancien = avant ? { v: qcu(d) ? avant.c : avant.a, ms: avant.ms, k: avant.k || 0, n: avant.n } : null;
      const x = B.recevoir(j.de, ancien, { de, v, k: m.k, n: m.n }, MN.ecoule(etat, recu), (a, b) => JSON.stringify(a) === JSON.stringify(b));
      // rien de retenu (autre appareil, envoi plus ancien) : pas d'accusé, le téléphone ne dira pas « reçue »
      if (!x.accuse) return;
      if (x.rep !== ancien) {
        j.rep[d.id] = qcu(d) ? { c: x.rep.v, ms: x.rep.ms, k: x.rep.k, n: x.rep.n } : { a: x.rep.v, ms: x.rep.ms, k: x.rep.k, n: x.rep.n }; sauver(); majStatut();
      }
      // l'accusé de réception ne porte qu'un nombre tiré au hasard par le téléphone, pas son identifiant
      accuses.add(m.n);
      if (!accuseMinuterie) accuseMinuterie = setTimeout(() => { envoyer({ t: 'recus', qid: d.id, n: [...accuses] }); accuses = new Set(); accuseMinuterie = null; }, 400);
      // tout le monde a répondu : la question reste ouverte (on peut changer d'avis jusqu'au zéro ou à la correction)
    }
  }

  /* L'avatar d'un·e élève (message « av », chiffré pour cette page) : relié à sa clé comme une réponse. Accepté au lobby
     (il peut changer jusqu'à « Commencer »), puis figé : après « Commencer », seul le premier avatar d'un·e élève qui n'en
     avait pas encore envoyé est pris (arrivée en retard, nouvel appareil). Hors catalogue ou mal formé : l'avatar de base.
     L'accusé « avok » ne porte que le nombre tiré au hasard de l'envoi ; il part groupé, une fois par seconde au plus. Un
     envoi trop rapproché (moins de 1,5 s après le précédent du même téléphone) est ignoré sans accusé : le téléphone le
     renverra. Un envoi rejoué (son numéro q, chiffré avec la description, déjà vu ou plus petit pour cet appareil) est
     ignoré sans accusé : un espion ne remet pas un ancien avatar à l'écran (js/lobby.js, avatarRecu). */
  let avAccuses = new Set(), avMinuterie = null;
  const dernierAv = new Map();
  async function recevoirAvatar(env) {
    if (!cleHote) return;
    const recu = Date.now();
    const x0 = await cleHote.dechiffrer(env, Object.values(st.joueurs).filter(j => !j.retire && j.de).map(j => j.de));
    const m = x0 && Q.messages.avatarClair(x0.objet);
    if (!m) return;
    const j = st.joueurs[m.id];
    if (!j || j.retire || !j.de || j.de !== x0.de) return;
    const accuser = () => { avAccuses.add(m.n); if (!avMinuterie) avMinuterie = setTimeout(() => { envoyer({ t: 'avok', n: [...avAccuses] }); avAccuses = new Set(); avMinuterie = null; }, 1000); };
    const quoi = L.avatarRecu(j, m);
    if (quoi === 'meme') { accuser(); return; } // le même envoi, renvoyé : déjà pris
    if (quoi === 'ancien') return;              // un rejeu : ignoré, sans accusé
    if (recu - (dernierAv.get(m.id) || 0) < 1500) return;
    dernierAv.set(m.id, recu);
    j.avQ = m.q; j.avN = m.n;
    if (!st.commence || !j.avRecu) { j.av = avatarGarde(m.av); j.avRecu = true; majEleves(); }
    sauver();
    accuser();
  }
  /* Un signe du lobby : une phrase de la liste fermée du moteur (par son numéro) ou un geste, sur l'avatar de l'élève. Au
     lobby seulement, au rythme de la classe (js/lobby.js, accepterSigne) : un signe rejoué est ignoré ; au-delà de 40 élèves,
     aucun ; sinon, pour chaque élève, le délai que son téléphone respecte (à 20 % près), et pour toute la classe 0,5 signe
     par seconde (après une courte rafale). Le moteur en montre 6 au plus à la fois, les autres attendent. */
  const gardeSignes = L.creerGarde();
  /* La place d'une bulle (T295) : à 96 px, au-dessus de l'avatar, dans la place réservée ; plus petit, à côté de l'avatar, à
     sa hauteur (css/habillage.css) : du côté du centre du plateau, ou de l'autre côté si une autre bulle y est déjà, sans
     jamais sortir du plateau. Elle est placée dès que le moteur l'affiche (il en garde 6 au plus, les autres attendent),
     avant d'être peinte. Une bulle ne prend jamais le clic (pointer-events: none). */
  function placerBulle(b) {
    const z = $('eleves'), li = b.closest('.ap-joueur');
    if (!li || z.dataset.taille === '96') return;
    const zr = z.getBoundingClientRect(), lr = li.getBoundingClientRect();
    const autres = [...z.querySelectorAll('.eq-bulle')].filter(x => x !== b).map(x => x.getBoundingClientRect());
    const cout = gauche => {
      li.classList.toggle('qz-bulle-g', gauche);
      const r = b.getBoundingClientRect();
      let c = r.left < zr.left - 1 || r.right > zr.right + 1 ? 1e9 : 0;
      for (const o of autres) c += Math.max(0, Math.min(r.right, o.right) - Math.max(r.left, o.left)) * Math.max(0, Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top));
      return c;
    };
    const centre = lr.left + lr.width / 2 > zr.left + zr.width / 2, c1 = cout(centre);
    if (c1 > 0 && cout(!centre) >= c1) li.classList.toggle('qz-bulle-g', centre);
  }
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains('eq-bulle')) placerBulle(n); })
    .observe($('eleves'), { childList: true, subtree: true });
  function recevoirSigne(sg, de) {
    const j = st.joueurs[sg.id], c = cases.get(sg.id), t = Date.now();
    if (st.commence || !j || j.retire || !j.de || j.de !== de || !presents.has(sg.id) || !c || !c.p) return;
    if (!L.accepterSigne(gardeSignes, j, sg.id, sg.q, t, nbPresence)) return;
    sauver(); // le numéro du signe, gardé dans l'onglet
    if (sg.b !== undefined) c.p.bulle(sg.b, null, { duree: 5000 }); else c.p.geste(sg.g, { duree: 3000 });
  }

  /* Le nuage : autant de mots que voulu, et des voix. Frein contre l'inondation : un mot accepté toutes les
     2 secondes au plus par élève (un mot arrivé trop tôt n'a pas d'accusé de réception : le téléphone le renvoie),
     et 100 mots au plus par élève et par nuage. Un même envoi (même nombre tiré au hasard) n'est compté qu'une fois. */
  const dernierMot = new Map(), envoisVus = new Set();
  function accuser(qid, n) {
    accuses.add(n);
    if (!accuseMinuterie) accuseMinuterie = setTimeout(() => { envoyer({ t: 'recus', qid, n: [...accuses] }); accuses = new Set(); accuseMinuterie = null; }, 400);
  }
  function recevoirNuage(d, etat, m, recu) {
    if (envoisVus.has(m.n)) { accuser(d.id, m.n); return; }
    const a = m.r === undefined ? null : Q.activites.valider(d, m.r);
    if (a !== null && typeof a === 'object') {
      if (!etat.revelee) return; // on ne vote que pour un mot affiché
      Q.activites.voter(etat.nuage, m.id, a.vote);
    } else if (typeof a === 'string') {
      if (recu - (dernierMot.get(m.id) || 0) < 2000) return; // trop tôt : pas d'accusé, le téléphone renverra
      dernierMot.set(m.id, recu);
      Q.activites.proposer(etat.nuage, m.id, a);
    }
    // un mot refusé (filtre, mot supprimé, 100 mots déjà) reçoit aussi l'accusé : il ne sert à rien de le renvoyer
    if (envoisVus.size > 100000) envoisVus.clear();
    envoisVus.add(m.n); accuser(d.id, m.n);
    sauver(); majStatut(); majNuage(d); if ($('motsBoite').open) remplirMots(d);
    if (etat.revelee) planifierNuage(d);
  }
  let nuageMinuterie = null;
  function planifierNuage(d) { if (!nuageMinuterie) nuageMinuterie = setTimeout(() => { nuageMinuterie = null; const x = diapo(); if (x === d && st.q[d.id].revelee) envoyer(messageNuage(d)); }, 400); }
  // Ce que reçoivent les téléphones : seulement les mots affichés au tableau, leur numéro et leur nombre de voix.
  const messageNuage = d => ({ t: 'nuage', cours: cours.id, qid: d.id, mots: Q.activites.affiches(st.q[d.id].nuage, st.q[d.id].seuil) });

  // Un message renvoyé quand un·e élève arrive ou revient : il lui donne la phase en cours.
  function planifierRenvoi() {
    clearTimeout(renvoi);
    renvoi = setTimeout(() => { const m = messagePhase(); if (m) envoyer(m); }, 300);
  }

  // Les messages ne portent que des identifiants et des nombres : le texte est dans le fichier du cours.
  function messageQuestion(d) {
    const e = st.q[d.id];
    const t = Date.now(), duree = e ? MN.accordee(e) : 0, ferme = !!(e && e.ferme);
    return { t: 'question', cours: cours.id, qid: d.id, reste: duree ? Math.min(duree * 1000, Math.round(MN.reste(e, t))) : null, duree, ferme, pause: !!(e && duree && !ferme && MN.enPause(e)) };
  }
  // La correction ne diffuse que ce que l'écran projeté montre à toute la classe : la bonne réponse,
  // la répartition en nombres, le podium s'il est affiché. Chaque téléphone calcule ses points avec le
  // barème et la question corrigée juste avant (pour le rebond).
  /* Les choix retenus : le nombre tiré au hasard (n) de l'envoi retenu de chaque élève qui a répondu, trié. Chaque
     téléphone y reconnaît le sien et sait ainsi quel choix compte (un changement arrivé après la fermeture n'y est pas) ;
     pour les autres, ce ne sont que des nombres. */
  const retenusDe = d => [...new Set(joueursActifs().map(j => j.rep[d.id] && j.rep[d.id].n).filter(n => typeof n === 'string' && NONCE.test(n)))].sort();
  const podiumPublic = () => podium().filter(j => j.place <= 3).slice(0, 20).map(j => ({ pseudo: j.pseudo, total: j.total, place: j.place }));
  function messageCorrection(d) {
    const k = st.ordre.indexOf(d.id);
    if (!qcu(d)) {
      // un autre type : seulement le nombre de réponses et de réponses tout à fait justes ; chaque téléphone compare
      // sa réponse à la solution du fichier du cours. Les mots du nuage ne sont jamais envoyés aux téléphones.
      const l = joueursActifs().filter(j => j.rep[d.id]);
      return { t: 'corrige', cours: cours.id, qid: d.id, precedente: k > 0 ? st.ordre[k - 1] : null, duree: MN.accordee(st.q[d.id]), nb: l.length,
        justes: l.filter(j => j.rep[d.id].juste === true).length, podium: st.podium === 'chaque' ? podiumPublic() : null, series: st.series, retenus: retenusDe(d) };
    }
    return { t: 'correction', cours: cours.id, qid: d.id, precedente: k > 0 ? st.ordre[k - 1] : null, bonne: d.bonne, rep: repartition(d),
      bareme: Object.assign({}, B.BAREME), duree: MN.accordee(st.q[d.id]), podium: st.podium === 'chaque' ? podiumPublic() : null, series: st.series, retenus: retenusDe(d) };
  }
  function messagePhase() {
    const d = diapo();
    if (st.fini) return messageFin();
    if (!st.commence) return { t: 'attente' };
    if (inter(d)) { const e = st.q[d.id]; return e && e.revelee ? (d.type === 'nuage' ? messageNuage(d) : messageCorrection(d)) : messageQuestion(d); }
    // toute autre diapositive (titre, partie, question à la classe, humour, notion, bilan) : le téléphone
    // l'affiche à partir du fichier du cours, avec le même nombre d'éléments déjà apparus
    return { t: 'notion', cours: cours.id, n: st.index, f: st.f };
  }

  /* ── Le score ───────────────────────────── */
  function bilanJoueur(j) {
    const resultats = st.ordre.map(qid => { const r = j.rep[qid]; return r ? (r.juste ? 'juste' : 'faux') : null; });
    const p = B.progression(resultats);
    return { justes: p.justes, repondues: p.repondues, serie: p.serie, meilleure: p.meilleure, rebonds: p.rebonds, suite: resultats };
  }
  // la série en cours d'un·e élève (les flammes) : bonnes réponses d'affilée dans cette séance
  const serieDe = j => B.serie(bilanJoueur(j).suite);
  // la flamme et « 3 d'affilée », à côté d'un pseudo, à partir de 2 d'affilée (si le réglage le permet)
  const flammeDe = j => { if (!st.series || !j) return null; const s = serieDe(j); return s.n >= 2 ? Q.flamme(s.n, false) : null; };
  const repartition = d => B.repartition(joueursActifs().map(j => j.rep[d.id] ? j.rep[d.id].c : null));
  const podium = () => { const anciens = anciensAppareils(); return B.classer(joueursActifs().filter(j => !anciens.has(j.id)).map(j => ({ id: j.id, pseudo: j.pseudo, total: j.total, justes: bilanJoueur(j).justes }))); };

  function corriger(d) {
    const e = st.q[d.id];
    // le nuage n'est pas noté et reste ouvert : « Montrer le nuage » l'affiche au tableau et sur les téléphones
    if (d.type === 'nuage') { if (!e.revelee) { e.revelee = true; sauver(); envoyer(messageNuage(d)); } return; }
    if (!e.ferme) fermer(d, '');
    if (e.revelee) return;
    const precedente = st.ordre.length ? st.ordre[st.ordre.length - 1] : null;
    e.rebonds = [];
    for (const [, j] of Object.entries(st.joueurs)) {
      const r = j.rep[d.id];
      if (!r) continue;
      const pr = precedente && j.rep[precedente] ? (j.rep[precedente].juste ? 'juste' : 'faux') : null;
      let part;
      if (qcu(d)) r.juste = r.c === d.bonne;
      else { const n = Q.activites.noter(d, r.a); r.juste = n.juste; part = n.part; }
      // la rapidité : le temps écoulé hors pause, rapporté à la durée accordée (départ + ajouts)
      const p = B.points({ juste: r.juste, ms: r.ms, part }, { duree: MN.accordee(e), precedente: pr });
      r.gain = p.total; r.detail = p.detail; j.total += p.total;
      if (p.detail.rebond && !j.retire) e.rebonds.push(j.pseudo);
    }
    e.revelee = true;
    st.ordre.push(d.id);
    sauver();
    envoyer(messageCorrection(d));
    majEleves();
  }

  /* ── Ouvrir, fermer, corriger une question ── */
  function ouvrir(d) {
    if (st.q[d.id]) return;
    // la durée choisie au moment où la question s'ouvre (le nuage de mots n'a pas de minuterie)
    const duree = d.type === 'nuage' ? 0 : st.duree;
    st.q[d.id] = { ouverte: Date.now(), duree, ajouts: 0, pauseMs: 0, pauseDepuis: null, parTemps: false, ferme: false, revelee: false, seuil: 1, nuage: d.type === 'nuage' ? Q.activites.nuageVide() : undefined };
    sauver();
  }
  function fermer(d, raison, parTemps) {
    const e = st.q[d.id];
    if (!e || e.ferme) return;
    MN.reprendre(e, Date.now()); // une pause en cours s'arrête avec la question
    e.ferme = true; e.parTemps = !!parTemps; e.raison = raison || 'Réponses fermées.'; sauver();
    envoyer({ t: 'fermee', qid: d.id, retenus: retenusDe(d) });
    majStatut(); majAction(); majMinuterie();
  }

  /* ── La minuterie : + 15 s, pause, reprise ──
     Pour toute la classe : la page projetée change l'état de la question et renvoie le message « question » (temps
     restant hors pause, durée accordée, pause), que chaque téléphone suit. Le barème compte le temps écoulé hors pause,
     rapporté à la durée accordée (js/bareme.js). */
  const minuterieQ = () => { const d = st && st.commence ? diapo() : null; return inter(d) && d.type !== 'nuage' && st.q[d.id] && !st.q[d.id].revelee ? d : null; };
  // + 15 s : possible tant que la question n'est pas corrigée, même après le zéro (elle rouvre avec 15 s), et même
  // quand tout le monde a répondu (on peut laisser du temps pour changer d'avis)
  const peutAjouter = d => { const e = d && st.q[d.id]; return !!e && e.duree > 0 && e.ajouts < MN.MAX_AJOUTS && (!e.ferme || e.parTemps); };
  function plus15() {
    const d = minuterieQ(); if (!peutAjouter(d)) return;
    const e = st.q[d.id], t = Date.now();
    if (e.ferme) { e.ferme = false; e.parTemps = false; e.raison = ''; }
    MN.ajouter(e, t);
    sauver(); envoyer(messageQuestion(d)); majStatut(); majMinuterie(); majAction(); majChrono();
    Q.annoncer('15 secondes de plus : il reste ' + Math.ceil(MN.reste(e, t) / 1000) + ' s.');
  }
  function basculerPause() {
    const d = minuterieQ(); if (!d) return;
    const e = st.q[d.id], t = Date.now();
    if (e.ferme || !(e.duree > 0)) return;
    const ok = MN.enPause(e) ? MN.reprendre(e, t) : MN.pause(e, t);
    if (!ok) return;
    sauver(); envoyer(messageQuestion(d)); majStatut(); majMinuterie(); majChrono();
    Q.annoncer(MN.enPause(e) ? 'Minuterie en pause. Les élèves peuvent lire et répondre.' : 'Minuterie relancée.');
  }
  function majMinuterie() {
    const d = minuterieQ(), e = d ? st.q[d.id] : null, avec = !!e && e.duree > 0;
    $('plus15').disabled = !peutAjouter(d);
    const p = $('pause'), enP = avec && MN.enPause(e);
    p.disabled = !avec || e.ferme || (!enP && MN.reste(e, Date.now()) <= 0);
    p.setAttribute('aria-pressed', String(enP));
    p.textContent = enP ? '▶ Reprendre (S)' : '‖ Pause (S)';
    if ($('dureeSuite').value !== String(st.duree)) $('dureeSuite').value = String(st.duree);
  }

  /* ── Le chrono de la page projetée (maquette validée, T133b : « le chrono est très bien ») ──
     Un anneau qui se vide et le nombre de secondes, en haut à droite de la question, seulement quand elle est minutée.
     En pause : l'anneau de fond en pointillé et le mot « pause » sous le nombre (lisible sans les couleurs). Rien d'autre
     ne change dans l'écran de question : l'en-tête laisse juste la place de l'anneau. Décor seulement (aria-hidden) :
     le temps et la pause sont annoncés par la ligne d'état, en bas. */
  const NS = 'http://www.w3.org/2000/svg', TOUR = 2 * Math.PI * 44;
  function majChrono() {
    const sec = $('scene').querySelector('section.d-question'), d = st && st.commence ? diapo() : null;
    const e = sec && inter(d) && d.type !== 'nuage' ? st.q[d.id] : null;
    let z = $('chronoProjete');
    if (!e || !(e.duree > 0) || e.revelee) { if (z) z.remove(); if (sec) sec.classList.remove('qz-avec-chrono'); return; }
    if (!z || z.parentNode !== sec) {
      if (z) z.remove();
      const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('focusable', 'false');
      for (const c of ['ap-fond-arc', 'ap-arc']) { const k = document.createElementNS(NS, 'circle'); k.setAttribute('cx', '50'); k.setAttribute('cy', '50'); k.setAttribute('r', '44'); k.setAttribute('class', c); svg.appendChild(k); }
      z = el('div', { class: 'ap-minuteur qz-chrono', id: 'chronoProjete', 'aria-hidden': 'true' }, svg, el('b', {}), el('span', { class: 'qz-chrono-pause' }, 'pause'));
      sec.prepend(z); sec.classList.add('qz-avec-chrono');
    }
    const accorde = MN.accordee(e) * 1000, reste = Math.max(0, Math.min(accorde, MN.reste(e, Date.now()))), pause = MN.enPause(e);
    const arc = z.querySelector('.ap-arc');
    arc.setAttribute('stroke-dasharray', TOUR.toFixed(2)); arc.setAttribute('stroke-dashoffset', (TOUR * (1 - (accorde ? reste / accorde : 0))).toFixed(2));
    z.querySelector('b').textContent = String(Math.ceil(reste / 1000));
    z.classList.toggle('en-pause', pause);
  }

  /* ── L'affichage ────────────────────────── */
  function afficher() {
    const d = diapo();
    $('scene').innerHTML = Q.rendreDiapo(cours, d, { boutons: false });
    st.f = Math.min(st.f, Q.nbFragments($('scene'))); Q.montrerFragments($('scene'), st.f);
    $('compteur').textContent = (st.index + 1) + ' / ' + cours.diapositives.length + (qcu(d) ? ' · question ' + d.numero + ' sur ' + cours.total : inter(d) ? (d.type !== 'nuage' ? ' · question ' + d.numero + ' sur ' + cours.total : '') + ' · ' + Q.activites.NOMS[d.type].toLowerCase() : '');
    $('barre').style.width = ((st.index + 1) / cours.diapositives.length * 100) + '%';
    $('prec').disabled = st.index === 0;
    if (inter(d)) { ouvrir(d); if (st.q[d.id].revelee) montrerCorrection(d); else if (d.type === 'nuage') majNuage(d); }
    envoyer(messagePhase());
    majStatut(); majAction(); majMinuterie(); majChrono(); majReponses();
    $('scene').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function majStatut() {
    const d = cours && st && st.commence ? diapo() : null, z = $('statutQ');
    if (!inter(d) || !st.q[d.id]) { z.textContent = ''; return; }
    const e = st.q[d.id], n = joueursActifs().filter(j => j.rep[d.id]).length, total = presentsActifs().length;
    let t = 'Réponses : ' + n + ' / ' + total;
    if (d.type === 'nuage') {
      const nu = e.nuage, auteurs = new Set(nu.mots.flatMap(w => w.de)).size;
      z.textContent = pluriel(nu.mots.length, 'mot') + ' de ' + pluriel(auteurs, 'élève') + (e.revelee ? ' · nuage affiché' : '');
      return;
    }
    if (e.revelee) t = n + ' réponse' + (n > 1 ? 's' : '') + ' · correction affichée';
    else if (e.ferme) t += ' · ' + (e.raison || 'réponses fermées') + (e.parTemps ? ' (+ 15 s rouvre)' : '');
    else {
      // tout le monde a répondu : la question reste ouverte, chacun·e peut encore changer d'avis
      if (n > 0 && n >= total) t += ' · Tout le monde a répondu';
      if (e.duree > 0) t = (MN.enPause(e) ? '‖ En pause · ' : '⏱ ') + Math.ceil(MN.reste(e, Date.now()) / 1000) + ' s · ' + t;
    }
    z.textContent = t;
  }

  const fragmentsRestants = () => Q.nbFragments($('scene')) - st.f;
  function majAction() {
    const a = $('action'), d = diapo();
    if (d.type !== 'question' && fragmentsRestants() > 0) { a.textContent = 'Suite (' + fragmentsRestants() + ') →'; return; }
    if (st.index === cours.diapositives.length - 1) { a.textContent = st.fini ? 'Revoir le podium' : 'Terminer la séance'; return; }
    if (inter(d) && st.q[d.id] && !st.q[d.id].revelee) { a.textContent = d.type === 'nuage' ? 'Montrer le nuage' : 'Montrer la réponse'; return; }
    a.textContent = 'Suivante →';
  }

  function montrerCorrection(d) {
    if (!qcu(d)) { montrerCorrectionActivite(d); return; }
    const e = st.q[d.id], rep = repartition(d), total = rep.reduce((a, b) => a + b, 0);
    const sc = $('scene');
    sc.querySelectorAll('.option').forEach(o => {
      const i = +o.dataset.choix, pc = total ? Math.round(rep[i] / total * 100) : 0;
      if (i === d.bonne) { o.classList.add('bonne-rep'); o.appendChild(el('span', { class: 'etiquette' }, '✓ Bonne réponse')); }
      const barre = el('span', {}); barre.style.width = pc + '%';
      o.append(el('span', { class: 'rep-nb' }, rep[i] + ' réponse' + (rep[i] > 1 ? 's' : '') + ' ', el('small', {}, '(' + pc + ' %)')), el('span', { class: 'rep-barre', 'aria-hidden': 'true' }, barre));
    });
    sc.querySelector('.options').classList.add('corrigees', 'avec-barres');
    const justes = rep[d.bonne];
    let pire = -1;
    rep.forEach((n, i) => { if (i !== d.bonne && n > 0 && (pire < 0 || n > rep[pire])) pire = i; });
    const zone = sc.querySelector('.zone-correction');
    zone.replaceChildren(el('p', { class: 'bilan-q' }, el('strong', {}, justes + ' sur ' + total), ' ' + (justes > 1 ? 'ont' : 'a') + ' trouvé la bonne réponse, ' + Q.LETTRES[d.bonne] + '.',
      e.rebonds && e.rebonds.length ? el('span', { class: 'rebonds' }, ' Beaux rebonds : ' + e.rebonds.join(', ') + '.') : null));
    const ls = ligneSeries(); if (ls) zone.appendChild(ls);
    // le reste vient du fichier du cours (contenu local)
    if (pire >= 0) zone.appendChild(Q.fragmentCours('<div class="erreur-frequente">' + Q.pastille(pire) + '<div><p class="fb-titre">Erreur la plus fréquente</p><p>' + Q.texte(d.options[pire].feedback) + '</p></div></div>'));
    zone.appendChild(Q.fragmentCours(Q.rendreCorrection(d, null, { projection: true })));
    majStatut(); majAction();
    if (st.podium === 'chaque' && joueursActifs().length) setTimeout(montrerPodium, 50);
  }

  // Les séries en cours, à côté des pseudos (ordre alphabétique : ce n'est pas un classement), à partir de 2 d'affilée.
  function ligneSeries() {
    if (!st.series) return null;
    const anciens = anciensAppareils();
    const l = joueursActifs().filter(j => !anciens.has(j.id)).map(j => ({ j, s: serieDe(j) })).filter(x => x.s.n >= 2).sort((a, b) => a.j.pseudo.localeCompare(b.j.pseudo, 'fr'));
    if (!l.length) return null;
    return el('p', { class: 'series' }, el('strong', {}, 'En série : '), ...l.flatMap((x, i) => [i ? ', ' : '', el('span', { class: 'qui-serie' }, x.j.pseudo, ' ', Q.flamme(x.s.n, x.s.palier))]), '.');
  }

  /* ── Les autres types de questions, sur la page projetée ── */
  // Les réponses arrivent chiffrées pour cette page seule ; elle n'en montre que des nombres (et les mots du nuage).
  const barre = pc => { const b = el('span', {}); b.style.width = pc + '%'; return el('span', { class: 'rep-barre', 'aria-hidden': 'true' }, b); };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  function montrerCorrectionActivite(d) {
    const e = st.q[d.id], sc = $('scene'), zone = sc.querySelector('.zone-correction');
    if (d.type === 'nuage') { majNuage(d); zone.replaceChildren(Q.fragmentCours(Q.rendreCorrectionActivite(d, null))); majStatut(); majAction(); return; }
    const l = joueursActifs().filter(j => j.rep[d.id]), n = l.length, notes = l.map(j => Q.activites.noter(d, j.rep[d.id].a)), justes = notes.filter(x => x.juste).length;
    const quoi = d.type === 'relier' ? 'ont tout relié juste' : d.type === 'puzzle' ? 'ont remis tout le programme en ordre' : 'ont trouvé la ligne fautive';
    const stats = [el('p', { class: 'bilan-q' }, el('strong', {}, justes + ' sur ' + n), ' ' + quoi + '.',
      e.rebonds && e.rebonds.length ? el('span', { class: 'rebonds' }, ' Beaux rebonds : ' + e.rebonds.join(', ') + '.') : null)];
    if (n && d.type === 'relier') {
      const o = Q.activites.ordreDroite(d);
      stats.push(el('ol', { class: 'reussite' }, d.paires.map((p, i) => { const k = notes.filter(x => x.detail[i]).length; return el('li', {}, el('span', { class: 'q' }, (i + 1) + '→' + Q.LETTRES_LONGUES[o.indexOf(i)]), barre(pct(k, n)), el('span', {}, pct(k, n) + ' %')); })));
    } else if (n && d.type === 'puzzle') {
      const moy = notes.reduce((a, x) => a + x.detail.filter(Boolean).length, 0) / n;
      stats.push(el('p', {}, 'En moyenne, ' + (Math.round(moy * 10) / 10).toString().replace('.', ',') + ' ligne' + (moy >= 2 ? 's' : '') + ' sur ' + d.lignes.length + ' à leur place.'));
    } else if (n && d.type === 'ligne') {
      const c = d.code.map((_, i) => l.filter(j => j.rep[d.id].a === i).length);
      stats.push(el('ol', { class: 'reussite' }, c.map((k, i) => k || i === d.ligne - 1 ? el('li', { class: i === d.ligne - 1 ? 'bonne' : '' }, el('span', { class: 'q' }, 'L' + (i + 1)), barre(pct(k, n)), el('span', {}, k + ' (' + pct(k, n) + ' %)')) : null).filter(Boolean)));
    }
    const ls = ligneSeries(); if (ls) stats.push(ls);
    zone.replaceChildren(...stats);
    // la solution vient du fichier du cours (contenu local)
    zone.appendChild(Q.fragmentCours(Q.rendreCorrectionActivite(d, null, { tousOuverts: true })));
    if (d.type !== 'ligne') sc.querySelector('.zone-options').hidden = true;
    else sc.querySelector('.zone-options').replaceChildren();
    majStatut(); majAction();
    if (st.podium === 'chaque' && joueursActifs().length) setTimeout(montrerPodium, 50);
  }

  /* Le nuage de mots. Texte libre d'élèves, projeté en classe puis envoyé aux téléphones : chaque mot est filtré
     (js/activites.js), affiché par textContent, jamais avec son auteur·rice. L'enseignant·e garde la main : le nuage
     reste caché jusqu'à « Montrer le nuage » (les téléphones ne reçoivent rien avant), « Relire les mots » les montre
     en liste, et « Supprimer » retire un mot à tout moment, partout (tableau et téléphones), sans retour possible. */
  function supprimerMot(d, k) {
    const e = st.q[d.id];
    if (!Q.activites.supprimer(e.nuage, k)) return;
    sauver(); majNuage(d); majStatut(); if ($('motsBoite').open) remplirMots(d);
    if (e.revelee) envoyer(messageNuage(d)); // les téléphones l'effacent aussitôt
    Q.annoncer('Mot supprimé.');
  }
  function majNuage(d) {
    const z = $('scene').querySelector('.zone-nuage'); if (!z || !st.q[d.id] || !st.q[d.id].nuage) return;
    const e = st.q[d.id], nu = e.nuage, montres = Q.activites.affiches(nu, e.seuil);
    const reglages = el('div', { class: 'nuage-reglages' },
      el('label', { for: 'seuilNuage' }, 'Afficher'),
      (() => { const s = el('select', { id: 'seuilNuage' }, el('option', { value: '1' }, 'tous les mots'), el('option', { value: '2' }, 'les mots qui ont 2 voix au moins')); s.value = String(e.seuil); s.addEventListener('change', () => { e.seuil = s.value === '2' ? 2 : 1; sauver(); majNuage(d); if (e.revelee) envoyer(messageNuage(d)); }); return s; })(),
      (() => { const b = el('button', { type: 'button', class: 'bouton petit' }, 'Relire et supprimer (' + nu.mots.length + ')'); b.addEventListener('click', () => ouvrirMots(d)); return b; })());
    if (!e.revelee) {
      z.replaceChildren(el('p', { class: 'nuage-compte' }, el('strong', {}, pluriel(nu.mots.length, 'mot') + ' reçu' + (nu.mots.length > 1 ? 's' : '')), ' · le nuage s\'affiche au tableau et sur les téléphones quand tu cliques sur « Montrer le nuage ».'), reglages);
      return;
    }
    const max = montres.reduce((a, g) => Math.max(a, g.n), 1);
    const ordre = Q.melanger(montres, Q.graine(d.id)); // un nuage, pas un classement
    const ul = el('ul', { class: 'nuage', 'aria-label': 'Le nuage de mots de la classe' }, ordre.map((g, i) => {
      const b = el('button', { type: 'button', class: 'mot t' + Math.max(1, Math.round(g.n / max * 5)) + ' c' + (i % 4), 'aria-label': g.m + ', ' + pluriel(g.n, 'voix').replace('voixs', 'voix') + '. Supprimer ce mot', title: 'Supprimer ce mot' }, g.m, el('sup', { class: 'voix' }, String(g.n)));
      b.addEventListener('click', () => supprimerMot(d, g.k));
      return el('li', {}, b);
    }));
    z.replaceChildren(montres.length ? ul : el('p', { class: 'nuage-compte' }, e.seuil === 2 ? 'Aucun mot n\'a 2 voix pour l\'instant.' : 'Aucun mot pour l\'instant.'),
      el('p', { class: 'aide' }, 'La taille d\'un mot suit son nombre de voix (élèves qui l\'ont proposé ou qui ont voté pour). Un clic sur un mot le supprime, au tableau et sur les téléphones.'), reglages);
  }
  function remplirMots(d) {
    const nu = st.q[d.id].nuage, tous = nu.mots.slice().sort((a, b) => a.k - b.k);
    $('motsListe').replaceChildren(...(tous.length ? tous.map(w => {
      const b = el('button', { type: 'button', class: 'ap-bt ap-bt-mini', 'aria-label': 'Supprimer le mot ' + w.m }, 'Supprimer');
      b.addEventListener('click', () => supprimerMot(d, w.k));
      return el('li', {}, el('span', {}, w.m), el('small', {}, ' × ' + Q.activites.voix(w)), b);
    }) : [el('li', {}, 'Aucun mot pour l\'instant.')]));
  }
  function ouvrirMots(d) { remplirMots(d); const b = $('motsBoite'); if (!b.open) { try { b.showModal(); } catch (e) { b.setAttribute('open', ''); } } }

  function action() {
    const d = diapo();
    // d'abord les apparitions progressives de la diapositive, une à une
    if (d.type !== 'question' && fragmentsRestants() > 0) { st.f++; sauver(); Q.montrerFragments($('scene'), st.f); envoyer(messagePhase()); majAction(); return; }
    if (st.index === cours.diapositives.length - 1) { terminer(); return; }
    if (inter(d) && st.q[d.id] && !st.q[d.id].revelee) { corriger(d); montrerCorrection(d); majMinuterie(); majChrono(); majReponses(); Q.annoncer(d.type === 'nuage' ? 'Nuage affiché.' : 'Correction affichée.'); return; }
    aller(st.index + 1);
  }
  function aller(i) {
    const avant = st.index;
    st.index = Math.max(0, Math.min(cours.diapositives.length - 1, i));
    st.f = st.index < avant ? 100 : 0; // en revenant en arrière, tout est montré
    sauver(); afficher();
  }

  /* ── Podium et fin ──────────────────────── */
  function noeudsPodium(final) {
    const l = podium(), justes = cours.questions.filter(q => st.q[q.id] && st.q[q.id].revelee);
    if (!l.length) return [el('p', {}, 'Aucun·e élève connecté·e : pas de classement.')];
    const n = [];
    if (st.podium !== 'jamais' || final === 'force') {
      /* Le podium du socle (charte/applis.md : .ap-podium, une marche par place, la 1re au milieu) : l'avatar de chacun·e
         fait la fête au-dessus de sa marche (ex æquo : côte à côte, plusieurs pseudos sur la même marche) ; toute la classe
         applaudit dessous, sans pseudo. */
      const haut = l.filter(j => j.place <= 3).slice(0, 6);
      n.push(el('ol', { class: 'ap-podium podium' }, [1, 2, 3].map(p => {
        const ici = haut.filter(j => j.place === p);
        if (!ici.length) return null;
        // la taille tient dans la marche, même à 320 px et avec des ex æquo
        const etroit = window.innerWidth < 600, taille = ici.length > 1 ? (etroit ? 40 : 72) : (etroit ? 64 : 96);
        const avs = el('span', { class: 'qz-podium-avatars' }, ...ici.map(j => { const s = el('span', { class: 'qz-av-case' }); poigneesPodium.push(A.dessiner(s, st.joueurs[j.id].av, { taille, cadre: taille < 64 ? 'buste' : 'entier', etat: 'fete', label: 'Avatar de ' + j.pseudo })); return s; }));
        return el('li', { class: 'ap-place ap-place-' + p }, avs, el('div', { class: 'ap-marche' },
          el('span', { class: 'ap-rang' }, String(p), el('span', { class: 'visuel-cache' }, p === 1 ? 're place' : 'e place')),
          // le pseudo sur sa ligne (coupé par « … » s'il est trop long, en entier au survol) ; la flamme sur la sienne, jamais coupée
          ...ici.map(j => { const f = flammeDe(st.joueurs[j.id]); return el('p', { class: 'qui' }, el('span', { class: 'ap-pseudo', title: j.pseudo }, j.pseudo), f ? el('span', { class: 'qz-flamme-podium' }, f) : null, el('span', { class: 'pts' }, j.total + ' points')); })));
      })));
      // toute la classe, sans limite : au-delà de 40, des bustes plus petits et immobiles (la page reste fluide)
      const autres = l.filter(j => j.place > 3), beaucoup = autres.length > L.CAPACITE;
      if (autres.length) n.push(el('div', { class: 'ap-classe qz-classe' }, el('p', { class: 'ap-sous' }, 'Bravo à toute la classe !'),
        el('div', { class: 'ap-classe-rangee', 'aria-hidden': 'true' }, ...autres.map(j => { const s = el('span', { class: 'qz-av-case' }); poigneesPodium.push(A.dessiner(s, st.joueurs[j.id].av, { taille: beaucoup ? 32 : 48, cadre: 'buste', etat: 'applaudit', anime: !beaucoup })); return s; }))));
    }
    // la progression de la classe : la réussite question par question
    if (justes.length) {
      n.push(el('h3', { class: 'ap-sous' }, 'La classe, question par question'), el('ol', { class: 'reussite' }, justes.map(q => {
        const rep = repartition(q), t = rep.reduce((a, b) => a + b, 0), pc = t ? Math.round(rep[q.bonne] / t * 100) : 0;
        const b = el('span', {}); b.style.width = pc + '%';
        return el('li', {}, el('span', { class: 'q' }, 'Q' + q.numero), el('span', { class: 'rep-barre' }, b), el('span', {}, pc + ' %'));
      })));
      const rebonds = l.map(j => ({ pseudo: j.pseudo, n: bilanJoueur(st.joueurs[j.id]).rebonds })).filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 5);
      if (rebonds.length) n.push(el('p', { class: 'rebonds' }, el('strong', {}, 'Les rebonds'), ' (une bonne réponse juste après une erreur) : ' + rebonds.map(x => x.pseudo + ' (' + x.n + ')').join(', ') + '.'));
    }
    return n;
  }
  let poigneesPodium = [];
  function montrerPodium(final) {
    $('podiumTitre').textContent = st.podium === 'jamais' && final !== 'force' ? 'Bilan de la classe' : 'Podium';
    poigneesPodium.forEach(p => p.detruire()); poigneesPodium = [];
    $('podiumCorps').replaceChildren(...noeudsPodium(final));
    // à la fin de la séance : le QR code « rejouer » (lien fabriqué ici à partir de l'identifiant du cours)
    $('rejouerBloc').hidden = !st.fini;
    if (st.fini) { $('qrRejouer').innerHTML = qrSvg(Q.lienRejouer(cours.id)); ecrireLien($('lienRejouer'), Q.lienRejouer(cours.id)); }
    const b = $('podiumBoite');
    if (!b.open) { try { b.showModal(); } catch (e) { b.setAttribute('open', ''); } }
  }
  function messageFin() {
    return { t: 'fin', cours: cours.id, podium: st.podium === 'jamais' ? null : podiumPublic() };
  }
  function terminer() {
    st.fini = true; sauver();
    envoyer(messageFin());
    majAction();
    montrerPodium();
  }

  /* ── Le QR code en très grand ───────────── */
  // À tout moment (accueil, cours, question, fin) : le bouton ou la touche Q l'ouvre, Q, Échap ou « Fermer » le referme.
  // Un·e élève en retard rejoint en cours de route : la page projetée lui renvoie la diapositive ou la question en cours.
  // Après la fin de la séance, il montre le QR code « rejouer » : chaque élève rejoue le quizz seul·e.
  function qrSvg(lien) { try { const q = qrcode(0, 'M'); q.addData(lien); q.make(); return q.createSvgTag({ scalable: true, margin: 0 }); } catch (e) { return ''; } }
  function modeQrGrand() {
    const fin = !!(st && st.fini);
    $('qrTitre').textContent = fin ? 'Rejouer le quizz seul·e' : 'Rejoindre la séance';
    $('qrEtape2').hidden = $('codeGrand').hidden = fin;
    $('qrNb').textContent = fin ? 'Les questions dans un nouvel ordre, les réponses mélangées. Rien n\'est envoyé.' : 'Dans la séance : ' + pluriel(presentsActifs().length, 'élève') + '.';
    if (fin) { ecrireLien($('lienGrand'), Q.lienRejouer(cours.id)); $('qrGrand').innerHTML = qrSvg(Q.lienRejouer(cours.id)); $('qrGrand').setAttribute('aria-label', 'QR code pour rejouer le quizz seul·e'); }
    else { ecrireLien($('lienGrand'), Q.lienEleve(st.code)); $('qrGrand').innerHTML = qrSvg(Q.lienEleve(st.code)); $('qrGrand').setAttribute('aria-label', 'QR code du lien de la séance'); }
  }
  function basculerQrGrand() {
    const b = $('qrBoite');
    if (b.open) { b.close(); return; }
    modeQrGrand();
    if ($('podiumBoite').open) $('podiumBoite').close();
    try { b.showModal(); } catch (e) { b.setAttribute('open', ''); }
    $('qrFermer').focus();
  }

  /* ── La connexion ───────────────────────── */
  async function connecter() {
    if (seance) seance.fermer();
    seance = null;
    presents = new Map();
    const lien = Q.lienEleve(st.code);
    $('code').textContent = st.code; $('codePetit').textContent = st.code; $('codeBarre').textContent = st.code;
    ecrireLien($('lien'), lien); ecrireLien($('lienPetit'), lien);
    $('codeGrand').textContent = st.code; ecrireLien($('lienGrand'), lien);
    try {
      const q = qrcode(0, 'M'); q.addData(lien); q.make();
      const svgQr = q.createSvgTag({ scalable: true, margin: 0 });
      // le SVG vient du générateur de QR codes, à partir du lien de la séance (fabriqué ici, pas reçu du canal)
      $('qr').innerHTML = svgQr; $('qrPetit').innerHTML = svgQr; $('qrGrand').innerHTML = svgQr;
    } catch (e) { $('qr').textContent = ''; }
    const z = $('etatConnexion');
    if (!Q.chiffre.disponible()) { z.className = 'etat ko'; z.textContent = 'Ce navigateur ne peut pas chiffrer les réponses (page à ouvrir en https). Le cours marche sans les téléphones.'; return; }
    try { cleHote = await Q.chiffre.hote(); } catch (e) { z.className = 'etat ko'; z.textContent = 'Le chiffrement des réponses est impossible dans ce navigateur.'; return; }
    seance = Q.ouvrirSeance(st.code, { id: st.id, role: 'hote', cle: cleHote.publique }, {
      onMessage, onPresence,
      onEtat(e) {
        if (e === 'connexion') { z.className = 'etat'; z.textContent = 'Connexion à la séance en direct…'; }
        else if (e === 'connecte') { z.className = 'etat ok'; z.textContent = seance && seance.demo ? 'Mode démo : la séance passe entre les onglets de ce navigateur.' : 'Séance ouverte : les élèves peuvent rejoindre.'; if (st.commence || st.fini) planifierRenvoi(); }
        else if (e === 'erreur' || e === 'ferme') { z.className = 'etat ko'; z.replaceChildren('Pas de connexion à la séance en direct : vérifie le réseau, puis recharge la page. Tu peux projeter le cours sans les téléphones, et proposer aux élèves de ', el('a', { href: 'revision.html?cours=' + encodeURIComponent(cours.id) }, 'réviser seul·e·s'), ', sans réseau de classe.'); }
      },
    });
  }

  function demarrerCours() {
    const du = +$('duree').value, po = $('podium').value;
    st.duree = DUREES.includes(du) ? du : 45; st.podium = PODIUMS.includes(po) ? po : 'fin'; st.series = $('series').value !== 'non';
    st.commence = true; sauver(); // les avatars sont figés à partir d'ici (recevoirAvatar)
    document.body.classList.add('qz-scene'); // le cours et les questions gardent le style d'avant, fond compris
    $('accueil').hidden = true; $('scene').hidden = false; $('commandes').hidden = false;
    $('pastilleSeance').hidden = false; $('btnRejoindre').hidden = false; $('btnPodium').hidden = false;
    afficher();
  }

  /* ── Démarrage ──────────────────────────── */
  async function demarrer() {
    Q.theme();
    try { cours = await Q.chargerCours(Q.idCours()); }
    catch (e) { $('scene').hidden = false; Q.erreurPage($('scene'), e.message); return; }
    document.title = 'QuizzNSI · ' + cours.titre + ' · animer la séance';
    $('titreCours').textContent = cours.titre + ' · animer la séance';
    st = etatRelu(Q.session.lire('animer:' + cours.id, null));
    const reprise = st && st.commence;
    if (!st) st = etatNeuf();
    $('duree').value = String(st.duree); $('podium').value = st.podium; $('series').value = st.series ? 'oui' : 'non'; $('dureeSuite').value = String(st.duree);
    $('adresse').value = st.adresse; majPseudos();
    /* Le moteur d'avatars, depuis le site : en attendant (ou s'il ne répond pas), l'avatar de base pour tout le monde. */
    A.chargerMoteur().then(present => {
      moteurEtat = present ? 'ok' : 'ko'; majPhraseLobby();
      if (!present) return;
      const E = A.moteur(); E.plafond(8); E.adresse(st.adresse);
      revaliderAvatars(); sauver(); majEleves();
    });
    // la fenêtre change (plein écran, vidéoprojecteur) : le plateau et les bustes reprennent leur taille
    let redim = null;
    window.addEventListener('resize', () => { clearTimeout(redim); redim = setTimeout(() => { cleBustes = ''; majEleves(); }, 150); });
    $('accueil').hidden = false;
    if (reprise) { $('reprendre').hidden = false; $('commencer').textContent = 'Recommencer au début'; }
    connecter();
    majEleves();

    $('commencer').addEventListener('click', () => {
      /* « Recommencer au début » (page rechargée pendant le cours) : les questions et les points repartent de zéro ; les
         élèves restent dans la séance avec leur pseudo, la clé de leur appareil et leur avatar (figé : leur téléphone ne le
         renverrait pas), et un pseudo retiré reste retiré. */
      if (reprise) {
        const ancien = st; st = etatNeuf(ancien.code); st.id = ancien.id;
        Object.assign(st, { duree: ancien.duree, podium: ancien.podium, series: ancien.series, adresse: ancien.adresse, sansPseudos: ancien.sansPseudos, bannis: ancien.bannis });
        for (const [id, j] of Object.entries(ancien.joueurs)) st.joueurs[id] = { pseudo: j.pseudo, cle: j.cle, rep: {}, total: 0, retire: j.retire, de: j.de, av: j.av, avRecu: j.avRecu, avN: j.avN, avQ: j.avQ, sgQ: j.sgQ };
      }
      demarrerCours();
    });
    $('reprendre').addEventListener('click', demarrerCours);
    $('nouvelle').addEventListener('click', () => { st = etatNeuf(); sauver(); connecter(); majEleves(); $('reprendre').hidden = true; $('commencer').textContent = 'Commencer le cours'; });
    $('copier').addEventListener('click', async () => { try { await navigator.clipboard.writeText(Q.lienEleve(st.code)); $('copier').textContent = 'Lien copié'; } catch (e) { $('copier').textContent = 'Copie impossible'; } setTimeout(() => { $('copier').textContent = 'Copier le lien'; }, 1800); });
    document.addEventListener('click', ev => { const b = ev.target.closest('[data-retirer]'); if (b && Q.messages.estId(b.dataset.retirer)) retirer(b.dataset.retirer); });
    $('prec').addEventListener('click', () => aller(st.index - 1));
    $('action').addEventListener('click', action);
    $('plus15').addEventListener('click', plus15);
    $('pause').addEventListener('click', basculerPause);
    // le temps des questions suivantes : modifiable en cours de séance ; la question déjà ouverte garde le sien
    $('dureeSuite').addEventListener('change', () => {
      const v = +$('dureeSuite').value; if (!DUREES.includes(v)) return;
      st.duree = v; $('duree').value = String(v); sauver();
      Q.annoncer(v ? 'Questions suivantes : ' + v + ' s.' : 'Questions suivantes : sans minuterie.');
    });
    $('btnPodium').addEventListener('click', () => montrerPodium('force'));
    document.querySelectorAll('[data-pseudos]').forEach(b => b.addEventListener('click', basculerPseudos));
    // la phrase 19 du moteur : « Ne vous inquiétez pas, Monsieur. » ou « … Madame. » (l'élève envoie le même numéro)
    $('adresse').addEventListener('change', () => { st.adresse = $('adresse').value === 'madame' ? 'madame' : 'monsieur'; sauver(); if (A.moteur()) A.moteur().adresse(st.adresse); });
    $('btnRejoindre').addEventListener('click', () => { const c = $('carteRejoindre'); c.hidden = !c.hidden; $('btnRejoindre').setAttribute('aria-expanded', String(!c.hidden)); });
    $('btnPleinEcran').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); });
    $('btnQrGrand').addEventListener('click', basculerQrGrand);
    $('btnRejouerGrand').addEventListener('click', basculerQrGrand);
    $('qrBoite').addEventListener('close', () => { $('btnQrGrand').focus({ preventScroll: true }); });
    document.addEventListener('keydown', ev => {
      if ((ev.key === 'q' || ev.key === 'Q') && !ev.altKey && !ev.ctrlKey && !ev.metaKey && !(ev.target.closest && ev.target.closest('input, select, textarea'))) { ev.preventDefault(); basculerQrGrand(); return; }
      if (!st.commence || $('podiumBoite').open || $('qrBoite').open || $('motsBoite').open) return;
      if (ev.target.closest && ev.target.closest('input, select, textarea')) return;
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
      // la minuterie : + 15 s (touche + ou T), pause et reprise (touche S), même quand un bouton a le focus
      if (ev.key === '+' || ev.key === 't' || ev.key === 'T') { ev.preventDefault(); plus15(); return; }
      if (ev.key === 's' || ev.key === 'S') { ev.preventDefault(); basculerPause(); return; }
      if (ev.target.closest && ev.target.closest('button, a, summary')) return;
      if (ev.key === 'ArrowRight' || ev.key === 'Enter' || ev.key === ' ' || ev.key === 'PageDown') { ev.preventDefault(); action(); }
      else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); aller(st.index - 1); }
      else if (ev.key === 'p' || ev.key === 'P') montrerPodium('force');
      else if (ev.key === 'j' || ev.key === 'J') $('btnRejoindre').click();
    });
    setInterval(() => {
      if (!st.commence) return;
      const d = diapo();
      const e = inter(d) && d.type !== 'nuage' ? st.q[d.id] : null;
      if (e && !e.ferme && e.duree > 0 && !MN.enPause(e) && MN.reste(e, Date.now()) <= 0) fermer(d, 'Temps écoulé.', true);
      majStatut(); majMinuterie(); majChrono(); majReponses();
    }, 500);
  }
  demarrer();
})();
