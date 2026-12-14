/* QuizzNSI : la page élève, pensée pour un téléphone (MIT, Babash - NSI Tani Malandi).
   L'élève entre le code de la séance et un prénom ou un pseudo, puis répond aux questions.
   Points : le téléphone calcule lui-même ses points (js/bareme.js) à partir de sa réponse, de son temps,
   de la bonne réponse et du barème reçus à la correction ; personne d'autre ne les reçoit. Sa réponse
   part chiffrée pour la page projetée (js/chiffre.js).
   Sécurité : chaque message reçu est validé par js/messages.js (schéma strict) ; le texte des
   notions et des questions vient du fichier du cours (cours/<id>.json, même site), jamais du canal ;
   les valeurs reçues (points, séries, pseudos du podium) s'affichent par textContent seulement.
   La séance n'enregistre rien en ligne (le compte commun : plus bas). Sur l'appareil (localStorage, et sa copie dans
   l'onglet, sessionStorage) : le code, le pseudo, un identifiant de séance, la paire de clés du téléphone (js/chiffre.js),
   l'avatar, le numéro d'envoi, et l'historique (réponses et points), pour revenir après une coupure avec ses points (même
   code et même pseudo) ; tout est effacé à la fin de la séance (oublierSeance), et sinon au premier chargement d'une page
   de QuizzNSI après 12 heures (js/commun.js, Q.menage). La page projetée relie l'identifiant à la clé :
   un téléphone qui a perdu sa clé ne réutilise jamais l'identifiant, il rejoint avec un nouvel identifiant (docs/DONNEES.md).
   Le compte commun et l'avatar (T275 ; décisions de l'enseignant du 8/12) : le code de l'élève se crée à un seul endroit,
   « Ma planque » (pages eleve/ du site) ; ici, on entre avec ce code (ou avec le compte déjà ouvert sur le téléphone), ou
   sans compte, par une entrée discrète (un pseudo, l'Esprit en capuche). Le téléphone lit l'avatar dans le compte commun
   (assets/compte-commun.js du site) et l'envoie, chiffré, à la page projetée : jamais le code ni le jeton du compte.
   QuizzNSI ne crée pas de compte et ne change rien au compte de l'élève (ni pseudo, ni avatar, ni crédits, ni hauts faits) ;
   entrer son code ouvre une session du compte commun, comme dans la planque : un jeton et la date de visite sont enregistrés
   en base, et l'élève reste connecté·e après la séance (dans cet onglet seulement, un jour au plus après l'entrée du code ;
   avec « C'est mon téléphone », dans ce navigateur, 30 jours après la dernière visite), jusqu'à « Me déconnecter » (fin de
   la séance) ou « Ce n'est pas moi » (entrée).
   La charge (T286) : les signes du lobby suivent le rythme de la classe et se coupent au-delà de 40 élèves (js/lobby.js) ;
   l'avatar n'est renvoyé que 3 fois, de plus en plus espacées, faute d'accusé. */
(function () {
  'use strict';
  const Q = window.QuizzNSI, $ = Q.$, el = Q.el;
  const DOUZE_HEURES = 12 * 3600 * 1000;
  let moi = null, seance = null, phase = null, question = null, attenteHote = null, hoteVu = false, renvoi = null, chrono = null, total = 0, numero = 0;
  let clesHote = [], chiffreur = null, essais = 0;
  let seriesVisibles = true; // le réglage « Afficher les séries » de l'enseignant·e, reçu avec chaque correction
  const A = Q.avatar, CFG = window.QUIZZ_CONFIG || {};
  /* L'entrée : 'code' (pas de compte ouvert ici : le code de l'élève), 'moi' (le compte ouvert sur ce téléphone) ou
     'sans' (sans compte). compte : { pseudo, av } lu dans le compte commun. */
  let mode = 'code', compte = null, CC = null, monAv = null, lobbyAv = null, fige = false, avEnvoi = null, signePret = 0;
  const L = Q.lobby;
  /* hoteEu : la présence de la séance a déjà montré la page projetée ; hoteParti : elle l'a montrée, puis ne la montre plus
     (onglet fermé ou rechargé, réseau perdu) */
  let hoteEu = false, hoteParti = false;
  // les phrases du téléphone quand la page projetée manque (T335 : elles ne disent que ce que le téléphone sait, sans durée)
  const SIGNES_AVANT = 'Tes signes attendent que l\'écran de la classe soit prêt.';
  const SIGNES_PARTI = 'Tes signes attendent le retour de l\'écran de la classe.';
  const LOBBY_PARTI = 'L\'écran de la classe n\'est plus connecté. S\'il revient, tu restes dans la séance. Si l\'enseignant·e donne un nouveau code, quitte et entre-le.';
  let nbEleves = 0, signeMaj = null, envoye = false; // envoye : au moins un signe envoyé dans cette page // le nombre d'élèves présent·e·s (la présence de la séance), et la mise à jour des signes
  // le compte commun : 'attente' (son module se charge depuis le site), 'ok', 'ko' (le site ne répond pas), 'coupe' (config.js)
  let etatCC = 'attente', chargementCC = Promise.resolve(false);
  // les avatars de l'entrée : un dessin à la fois par emplacement (le précédent est détruit)
  const peints = new Map();
  function peindre(id, av, o) { if (peints.has(id)) peints.get(id).detruire(); peints.set(id, A.dessiner($(id), av, o)); }
  const ESSAIS_AVANT_ALERTE = 4; // 4 envois, toutes les 2 s, sans accusé de réception : on prévient
  const lesCours = new Map();

  function obtenirCours(id) {
    if (!lesCours.has(id)) lesCours.set(id, Q.chargerCours(id).catch(() => { lesCours.delete(id); return null; }));
    return lesCours.get(id);
  }

  /* ── L'entrée ───────────────────────────── */
  function afficherEntree(message) {
    if (seance) { seance.fermer(); seance = null; }
    clearInterval(renvoi); clearInterval(chrono); chrono = null; clearTimeout(attenteHote);
    $('jeu').hidden = true; $('entree').hidden = false; $('quitter').hidden = true;
    $('moi').textContent = ''; $('points').textContent = ''; $('lieu').textContent = 'Rejoindre la séance';
    document.body.classList.remove('qz-scene'); majChrono();
    arreterAvatar(); $('monAvatar').hidden = true; if (monAv) { monAv.detruire(); monAv = null; }
    phase = null; question = null; total = 0; fige = false;
    // un pseudo refusé ou retiré : avec un compte aussi, on choisit un autre pseudo pour la séance
    if (message && mode !== 'sans') { $('champPseudo').value = moi ? moi.pseudo : $('champPseudo').value; montrerPseudo(true); }
    $('erreurPseudo').textContent = message || '';
    if (message) $('champPseudo').focus();
  }

  /* Les trois façons d'entrer, montrées une à la fois. */
  function choisirMode(m) {
    mode = m;
    const sans = m === 'sans', avecCompte = m === 'moi';
    $('blocMoi').hidden = !avecCompte; $('blocCode').hidden = m !== 'code'; $('creerCode').hidden = m !== 'code';
    $('infoSansCompte').hidden = !sans; $('sansCompte').hidden = sans; $('avecCompte').hidden = !sans || etatCC === 'ko' || etatCC === 'coupe';
    $('ouCompte').hidden = sans && $('avecCompte').hidden;
    $('autrePseudo').hidden = !avecCompte;
    montrerPseudo(sans);
    $('erreurPseudo').textContent = ''; $('erreurMonCode').textContent = '';
    if (sans) peindre('avatarBase', null, { taille: 48, cadre: 'buste', label: 'L\'Esprit en capuche' });
  }
  function montrerPseudo(v) {
    $('blocPseudo').hidden = !v;
    if (mode === 'moi') $('autrePseudo').hidden = v;
  }
  function montrerCompte() {
    $('nomCompte').textContent = compte ? compte.pseudo : (CC && CC.qui() ? CC.qui().pseudo || '' : '');
    peindre('avatarEntree', compte ? compte.av : null, { taille: 96, etat: 'lobby', label: compte ? 'Ton avatar' : 'Avatar' });
  }
  // Le compte ouvert sur ce téléphone (par « Ma planque », ou par QuizzNSI lors d'une séance précédente) : sa fiche, pour l'avatar.
  function lireCompte() {
    if (!CC || !CC.qui()) return Promise.resolve(false);
    choisirMode('moi'); montrerCompte(); $('etatCompte').textContent = 'Lecture de ton avatar…';
    return CC.reprendre().then(r => {
      if (r && r.ok && r.fiche) { compte = { pseudo: String(r.fiche.pseudo || ''), av: r.fiche.avatar || null }; $('etatCompte').textContent = ''; montrerCompte(); return true; }
      if (r && r.sans_session) { compte = null; choisirMode('code'); $('erreurMonCode').textContent = 'Ton compte s\'est fermé sur ce téléphone : entre ton code.'; return false; }
      // la base ne répond pas : on peut jouer quand même, avec le pseudo gardé et l'avatar de base
      compte = { pseudo: (CC.qui() && CC.qui().pseudo) || '', av: null };
      $('etatCompte').textContent = (r && r.message ? r.message + ' ' : '') + 'Ton avatar ne s\'affichera pas cette fois.';
      montrerCompte(); return true;
    });
  }

  let enCours = false;
  async function rejoindre(ev) {
    if (ev) ev.preventDefault();
    if (enCours) return;
    const code = Q.lireCode($('champCode').value);
    $('erreurCode').textContent = code ? '' : 'Le code de la séance a 4 lettres (sans I ni O), comme ABCD.';
    $('erreurMonCode').textContent = ''; $('erreurPseudo').textContent = '';
    if (!code) { $('champCode').focus(); return; }
    // avec son code : le compte s'ouvre sur ce téléphone (comme dans « Ma planque »), puis on lit son pseudo et son avatar
    if (mode === 'code') {
      const saisi = $('champMonCode').value;
      if (etatCC === 'attente') { enCours = true; $('rejoindre').disabled = true; await chargementCC; enCours = false; $('rejoindre').disabled = false; }
      if (!CC) { $('erreurMonCode').textContent = 'Le compte commun ne répond pas pour l\'instant : choisis « Jouer sans compte ».'; return; }
      if (!CC.normaliserCode(saisi)) { $('erreurMonCode').textContent = 'Entre ton code (deux mots et trois chiffres), ou choisis « Jouer sans compte ».'; $('champMonCode').focus(); return; }
      enCours = true; $('rejoindre').disabled = true; $('rejoindre').textContent = 'Vérification du code…';
      const r = await CC.entrer(saisi, { appareil: $('monTel').checked });
      enCours = false; $('rejoindre').disabled = false; $('rejoindre').textContent = 'Rejoindre';
      if (!r || !r.ok || !r.fiche) { $('erreurMonCode').textContent = (r && r.message) || 'Ce code n\'ouvre aucun compte.'; $('champMonCode').focus(); return; }
      $('champMonCode').value = '';
      compte = { pseudo: String(r.fiche.pseudo || ''), av: r.fiche.avatar || null };
      choisirMode('moi'); montrerCompte();
    }
    // le pseudo de la séance : celui du compte (s'il passe la règle de QuizzNSI), ou celui choisi pour la séance
    const brut = mode === 'sans' || !$('blocPseudo').hidden ? $('champPseudo').value : (compte ? compte.pseudo : '');
    const f = Q.filtrerPseudo(brut);
    if (!f.ok) {
      if ($('blocPseudo').hidden) { $('champPseudo').value = brut.slice(0, 16); montrerPseudo(true); $('erreurPseudo').textContent = 'Ton pseudo de compte ne passe pas dans QuizzNSI. ' + f.raison + (/[.!]$/.test(f.raison) ? '' : '.') + ' Choisis un pseudo pour cette séance.'; }
      else $('erreurPseudo').textContent = f.raison;
      $('champPseudo').focus(); return;
    }
    const avecCompte = mode === 'moi', av = avecCompte && compte ? avatarEnvoye(compte.av) : null;
    const ancien = lireAncien();
    // même code et même pseudo dans les 12 heures : on garde son identifiant, donc ses points
    // (avec la clé de l'appareil : sans elle, la page projetée n'accepterait plus les réponses de cet identifiant)
    const memes = ancien && ancien.code === code && Q.clePseudo(ancien.pseudo) === Q.clePseudo(f.pseudo) && ancien.cle;
    moi = memes ? { id: ancien.id, pseudo: f.pseudo, code, cle: ancien.cle, jusqua: ancien.jusqua, q: ancien.q, connu: true } : { id: Q.nouvelId(), pseudo: f.pseudo, code, cle: null, jusqua: Date.now() + DOUZE_HEURES, q: ancien ? ancien.q : 0, connu: false };
    moi.compte = avecCompte; moi.av = av;
    entrer();
  }
  // La description envoyée : normalisée par le moteur s'il est là ; sinon telle que le compte la donne, bornée (la page
  // projetée la valide de toute façon). Rien d'autre du compte ne part : ni code, ni jeton, ni crédits, ni hauts faits.
  function avatarEnvoye(av) {
    if (!av || typeof av !== 'object' || Array.isArray(av)) return null;
    if (A.moteur()) return A.valider(A.moteur().normaliser(av));
    return A.taille(av) <= A.MAX_OCTETS ? av : null;
  }

  // Le stockage peut avoir été modifié : chaque valeur relue est contrôlée.
  // La clé gardée doit être bien formée ; sinon elle est perdue (cle: null) et l'identifiant ne sera pas réutilisé.
  function lireAncien() {
    const a = Q.stock.lire('eleve', null);
    if (!a || typeof a !== 'object' || !Number.isFinite(a.jusqua) || a.jusqua < Date.now() || a.jusqua > Date.now() + DOUZE_HEURES) return null;
    const f = Q.filtrerPseudo(a.pseudo);
    return Q.lireCode(a.code) === a.code && f.ok && f.pseudo === a.pseudo && Q.messages.estId(a.id) ? { id: a.id, pseudo: a.pseudo, code: a.code, cle: Q.chiffre.estGarde(a.cle) ? a.cle : null, jusqua: a.jusqua, compte: a.compte === true, av: a.compte === true ? avatarEnvoye(a.av) : null, q: L.estNumero(a.q) ? a.q : 0 } : null;
  }
  function lireOnglet() {
    const a = Q.session.lire('eleve', null);
    if (!a || typeof a !== 'object') return null;
    // comme la copie durable : plus rien après 12 heures (Q.menage l'efface déjà au chargement)
    if (!Number.isFinite(a.jusqua) || a.jusqua < Date.now()) { Q.session.oublier('eleve'); return null; }
    const f = Q.filtrerPseudo(a.pseudo);
    if (!(Q.lireCode(a.code) === a.code && f.ok && f.pseudo === a.pseudo && Q.messages.estId(a.id))) return null;
    const cle = Q.chiffre.estGarde(a.cle) ? a.cle : null;
    // sans sa clé, cet onglet ne reprend pas l'identifiant : un nouvel identifiant, même pseudo
    const avecCompte = a.compte === true, av = avecCompte ? avatarEnvoye(a.av) : null;
    const q = L.estNumero(a.q) ? a.q : 0;
    return cle ? { id: a.id, pseudo: a.pseudo, code: a.code, cle, jusqua: Number.isFinite(a.jusqua) ? Math.min(a.jusqua, Date.now() + DOUZE_HEURES) : Date.now() + DOUZE_HEURES, compte: avecCompte, av, q, connu: true }
      : { id: Q.nouvelId(), pseudo: a.pseudo, code: a.code, cle: null, jusqua: Date.now() + DOUZE_HEURES, compte: avecCompte, av, q, connu: false };
  }
  // Garder sur l'appareil, pour la séance : code, pseudo, identifiant et paire de clés (rien de cela n'est envoyé,
  // sauf l'identifiant, le pseudo et la clé publique, dans la présence), l'avatar de la séance (envoyé chiffré) et le numéro
  // du dernier envoi d'avatar ou de signe (js/lobby.js : la page projetée ignore un numéro déjà vu).
  function garder() {
    const v = { id: moi.id, pseudo: moi.pseudo, code: moi.code, cle: moi.cle, jusqua: moi.jusqua, compte: !!moi.compte, av: moi.av || null, q: moi.q || 0 };
    Q.stock.ecrire('eleve', v); Q.session.ecrire('eleve', v);
  }

  // Sans chiffrement, le téléphone ne peut pas envoyer de réponse : on le dit dès l'entrée.
  function sansChiffrement() {
    if (seance) { seance.fermer(); seance = null; }
    $('connexion').className = 'etat ko'; $('connexion').textContent = '';
    ecran(el('div', { class: 'ap ap-message ap-message-encore', role: 'alert' },
      el('p', {}, el('strong', {}, 'Ce navigateur ne peut pas participer à la séance en direct'), ' : il ne sait pas chiffrer les réponses (il faut une page en https et un navigateur à jour).'),
      el('p', {}, 'Tu peux suivre le même cours seul·e, avec les mêmes questions corrigées : ', el('a', { href: 'revision.html' }, 'réviser seul·e'), '.')));
  }

  async function entrer(reprise) {
    $('entree').hidden = true; $('jeu').hidden = false; $('quitter').hidden = false;
    $('moi').textContent = moi.pseudo; $('lieu').textContent = 'Séance ' + moi.code;
    majPoints();
    ecran(el('div', { class: 'ap qz-attente' }, el('p', { class: 'ap-titre' }, 'Connexion…'), el('p', {}, 'Séance ' + moi.code)));
    hoteVu = false; clesHote = []; hoteEu = false; hoteParti = false;
    total = historique().total; majPoints();
    if (!chiffreur || !moi.cle || chiffreur.cle.x !== moi.cle.x) {
      try { if (!Q.chiffre.disponible()) throw new Error('crypto.subtle absent'); chiffreur = await Q.chiffre.eleve(moi.cle); }
      catch (e) { chiffreur = null; sansChiffrement(); return; }
      // la clé gardée était illisible : elle est perdue, l'identifiant n'est pas réutilisé (règle de la clé perdue)
      if (moi.cle && chiffreur.cle.x !== moi.cle.x) { moi.id = Q.nouvelId(); moi.jusqua = Date.now() + DOUZE_HEURES; moi.connu = false; }
      moi.cle = chiffreur.cle;
    }
    garder();
    total = historique().total; majPoints();
    dessinerMonAvatar();
    seance = Q.ouvrirSeance(moi.code, { id: moi.id, pseudo: moi.pseudo, role: 'eleve', cle: chiffreur.publique }, { onMessage, onPresence, onEtat });
    if (reprise && moi.compte && !fige) relireAvatar(); // page rouverte (retour de « Ma planque ») : l'avatar a peut-être changé
  }

  /* ── Mon avatar dans la séance ──────────────
     Le buste dans la barre du haut, à côté du chrono (charte/applis.md du site), et le grand avatar du lobby. L'avatar
     part à la page projetée, chiffré pour elle (message « av », js/chiffre.js), dès qu'elle est là, puis à chaque
     changement au lobby, avec un numéro qui croît à chaque envoi (la page projetée ignore un envoi rejoué). Faute d'accusé
     de réception (« avok »), il est renvoyé 3 fois au plus, 3, 6 puis 12 s plus tard, puis plus rien (une ancienne page
     projetée, en cache, n'accuse jamais). Au premier message du cours, il est figé : la page projetée ne prendrait plus de
     changement. Sans compte : rien n'est envoyé, la page projetée montre l'Esprit en capuche. */
  function dessinerMonAvatar() {
    if (monAv) monAv.detruire();
    $('monAvatar').hidden = false;
    monAv = A.dessiner($('monAvatar'), moi.compte ? moi.av : null, { taille: 40, cadre: 'buste', etat: 'lobby', label: 'Ton avatar' });
  }
  // L'état du buste de la barre : au repos, réfléchit (question), a répondu (fanion), fait la fête (juste) ; après une
  // erreur, il revient au repos : rien de moqueur. La flamme suit la série, si l'enseignant·e affiche les séries.
  function etatMoi(etat, serie) {
    if (!monAv) return;
    monAv.etat(etat);
    if (serie !== undefined) monAv.serie(seriesVisibles && serie >= 2 ? serie : 0);
  }
  function arreterAvatar() { if (avEnvoi) { clearTimeout(avEnvoi.t); avEnvoi = null; } }
  // le numéro du prochain envoi (avatar ou signe), gardé sur l'appareil pour survivre à un rechargement
  function numeroEnvoi() { moi.q = L.numeroSuivant(moi.q); garder(); return moi.q; }
  function envoyerAvatar() {
    arreterAvatar();
    if (!moi || !moi.compte || !moi.av || fige || !seance || !chiffreur || !clesHote.length) return;
    moi.avRecu = false;
    const n = Q.nouvelId(), clair = { id: moi.id, av: moi.av, n, q: numeroEnvoi() };
    const ici = avEnvoi = { n, essais: 0, t: null };
    const envoi = async () => {
      if (avEnvoi !== ici || fige) return;
      if (chiffreur && clesHote.length) for (const k of clesHote) { try { const env = await chiffreur.chiffrer(clair, k, true); if (seance) seance.envoyer(Object.assign({ t: 'av' }, env)); } catch (e) { /* clé illisible, ou avatar trop long : rien n'est envoyé */ } }
      // 3 renvois au plus, de plus en plus espacés, puis plus rien
      const attente = L.RENVOIS_AV[ici.essais++];
      if (attente && avEnvoi === ici) ici.t = setTimeout(envoi, attente); else if (avEnvoi === ici) avEnvoi = null;
    };
    envoi();
  }
  // Relire l'avatar dans le compte commun (au retour de « Ma planque ») ; s'il a changé et que la séance n'a pas commencé,
  // le redessiner et l'envoyer.
  function relireAvatar() {
    if (!CC || !CC.qui() || !moi || !moi.compte || fige) return;
    CC.reprendre().then(r => {
      if (!r || !r.ok || !r.fiche || !moi || !moi.compte || fige) return;
      const av = avatarEnvoye(r.fiche.avatar);
      if (!av || (moi.av && A.canon(av) === A.canon(moi.av))) return;
      moi.av = av; compte = { pseudo: String(r.fiche.pseudo || ''), av }; garder();
      dessinerMonAvatar();
      if ($('lobbyTel')) { redessinerLobby(); Q.annoncer('Ton nouvel avatar est sur l\'écran de la classe.'); }
      if (hoteVu) envoyerAvatar();
    });
  }
  /* Un signe au lobby : une phrase de la liste fermée du moteur (son numéro) ou un geste ; chiffré pour la page projetée
     comme une réponse, avec son numéro d'envoi. Jamais de texte écrit. Le rythme pour la classe (enseignant, 8/12 ;
     js/lobby.js) : après un signe, le suivant attend le nombre de présent·e·s ÷ 0,5 s (4 s au moins) ; au-delà de 40
     élèves, les signes sont coupés. Le téléphone le dit sans compte à rebours. */
  async function faireSigne(sg) {
    if (fige || !chiffreur || !clesHote.length || Date.now() < signePret || L.signesCoupes(nbEleves)) return;
    signePret = Date.now() + L.delaiSigne(nbEleves); envoye = true;
    const clair = Object.assign({ id: moi.id }, sg, { q: numeroEnvoi() });
    for (const k of clesHote) { try { const env = await chiffreur.chiffrer(clair, k); if (seance) seance.envoyer(Object.assign({ t: 'rep' }, env)); } catch (e) { /* rien */ } }
    if (lobbyAv) { if (sg.b !== undefined) lobbyAv.bulle(sg.b, null, { duree: 4000 }); else lobbyAv.geste(sg.g, { duree: 3000 }); }
    majSignes();
    Q.annoncer(sg.b !== undefined ? 'Phrase envoyée à l\'écran de la classe.' : 'Geste envoyé à l\'écran de la classe.');
  }
  /* L'état des signes sur le téléphone : prêts, en attente (le prochain viendra plus tard), ou coupés (plus de 40 élèves).
     Un bouton actif envoie toujours son signe (T330) : tant que la présence de la page projetée n'est pas arrivée (pas de
     clé pour chiffrer, ni d'heure du premier signe ; un message d'elle peut arriver avant et afficher le lobby), ou si elle
     est partie, on attend aussi ; onPresence rappelle cette fonction quand l'un ou l'autre change. Une durée n'est dite que
     si elle est connue (T335) : sans page projetée, la phrase dit seulement qu'on l'attend. */
  function majSignes() {
    clearTimeout(signeMaj); signeMaj = null;
    const bloc = document.querySelector('.qz-signes'), info = $('signeInfo');
    if (!bloc || !info) return;
    const coupes = L.signesCoupes(nbEleves), reste = signePret - Date.now(), sansEcran = !signePret || !clesHote.length, attend = !coupes && (reste > 0 || sansEcran);
    bloc.querySelectorAll('button, select').forEach(b => { b.disabled = coupes || (attend && b.tagName === 'BUTTON'); });
    bloc.classList.toggle('qz-signes-coupes', coupes);
    const texte = coupes ? 'Plus de ' + L.CAPACITE + ' élèves dans la séance : les signes sont coupés, pour que la connexion tienne pour toute la classe. Ton avatar reste sur l\'écran.'
      : attend && sansEcran ? (hoteParti ? SIGNES_PARTI : SIGNES_AVANT)
      : attend ? (envoye ? 'C\'est parti. ' : '') + 'Toute la classe se partage l\'écran : ton ' + (envoye ? 'prochain' : 'premier') + ' signe sera possible ' + (reste <= 15000 ? 'dans quelques secondes.' : reste <= 60000 ? 'dans moins d\'une minute.' : 'dans une minute ou deux.')
      : 'Tu peux faire un signe.';
    if (info.textContent !== texte) info.textContent = texte;
    // la phrase suit l'attente par paliers (pas de compte à rebours) ; le bouton revient à la fin de l'attente
    if (attend && !sansEcran && reste > 0) signeMaj = setTimeout(majSignes, Math.min(reste + 50, reste > 60000 ? reste - 60000 + 50 : reste > 15000 ? reste - 15000 + 50 : reste + 50));
  }

  function onEtat(e) {
    const z = $('connexion');
    if (e === 'connexion') { z.className = 'etat'; z.textContent = 'Connexion à la séance…'; }
    else if (e === 'connecte') {
      z.className = 'etat ok'; z.textContent = 'Connecté·e à la séance ' + moi.code + '.';
      // pas de « bonjour » ici : la présence suffit à la page projetée pour un nouvel identifiant ; un téléphone qui revient
      // avec son identifiant le dit une fois, quand il voit la page projetée (onPresence)
      clearTimeout(attenteHote);
      attenteHote = setTimeout(() => {
        if (!hoteVu) ecran(el('div', { class: 'ap qz-attente' }, el('p', { class: 'ap-titre' }, 'En attente de l\'enseignant·e'),
          el('p', {}, 'Vérifie le code de la séance : ', el('strong', {}, moi.code), '. S\'il est faux, quitte et entre le bon code.')));
      }, 9000);
    } else if (e === 'erreur' || e === 'ferme') {
      z.className = 'etat ko'; z.textContent = '';
      const b = el('button', { type: 'button', class: 'ap-bt ap-bt-mini' }, 'Réessayer');
      b.addEventListener('click', () => { if (seance) seance.fermer(); entrer(); });
      z.append('Pas de connexion à la séance : vérifie le réseau (wifi ou données mobiles), puis réessaie. ', b,
        ' Tu peux aussi suivre le cours seul·e : ', el('a', { href: 'revision.html' }, 'réviser seul·e'), '.');
    }
  }

  function onPresence(liste) {
    const hotes = (Array.isArray(liste) ? liste : []).map(Q.messages.presence).filter(v => v && v.role === 'hote');
    // la réponse est chiffrée pour chaque page projetée présente (en pratique, une seule)
    const avantCles = clesHote.length > 0;
    clesHote = hotes.filter(h => h.cle).slice(0, 50).map(h => h.cle);
    const avant = nbEleves;
    nbEleves = L.compterEleves(liste);
    let signes = L.signesCoupes(avant) !== L.signesCoupes(nbEleves) || avantCles !== clesHote.length > 0;
    const vu = hotes.length > 0;
    // la page projetée part ou revient : la phrase des signes et celle du lobby le disent (T335)
    if (vu) hoteEu = true;
    if (majParti(!vu && hoteEu)) signes = true;
    /* le premier signe suit aussi le rythme de la classe : il devient possible après un temps tiré au hasard, entre 0 et la
       moitié du délai (à 40 élèves, 40 s au plus), pour que la classe qui arrive ne signe pas toute en même temps ; le
       lobby, s'il est déjà affiché, le dit aussitôt (T330 : avant, le bouton restait actif et le signe était ignoré) */
    if (vu && !signePret && !fige) { const a = new Uint32Array(1); crypto.getRandomValues(a); signePret = Date.now() + a[0] % Math.floor(L.delaiSigne(nbEleves) / 2 + 1); signes = true; }
    if (signes) majSignes();
    if (vu) hoteArrive();
    if (vu && clesHote.length && moi.compte && moi.av && !fige && !avEnvoi && !moi.avRecu) envoyerAvatar();
  }

  // la page projetée part (plus dans la présence) ou revient (dans la présence, ou par un message d'elle) : le lobby le dit
  function majParti(parti) {
    if (parti === hoteParti) return false;
    hoteParti = parti;
    const t = $('attenteTexte');
    if (t && $('lobbyTel')) t.textContent = parti ? LOBBY_PARTI : texteAttente;
    return true;
  }

  /* La page projetée est là : vue dans la présence, ou par un premier message reçu d'elle (un accusé « avok » d'un·e
     camarade, par exemple, peut arriver avant la présence). Dans les deux cas, une seule fois : le lobby s'affiche (T295 :
     avant, un message arrivé le premier laissait le téléphone sur « Connexion… »), et un identifiant déjà connu dit
     « bonjour ». */
  function hoteArrive() {
    clearTimeout(attenteHote);
    if (hoteVu) return;
    hoteVu = true;
    if (!phase) ecran(attente('L\'enseignant·e est là. Regarde l\'écran : le cours va commencer.'));
    // « bonjour » : seulement pour un identifiant déjà connu de la page projetée (retour après une coupure, un
    // rechargement, la planque), pour qu'elle renvoie la phase en cours ; un nouvel identifiant n'en a pas besoin
    if (moi.connu && seance) seance.envoyer({ t: 'bonjour', id: moi.id });
    moi.connu = true;
  }

  /* ── Les messages de la séance ──────────── */
  function onMessage(brut) {
    if (!moi) return;
    const m = Q.messages.versEleve(brut, moi.id);
    if (!m) return; // message non conforme : ignoré
    if (majParti(false)) majSignes(); // un message d'elle : elle n'est plus « partie » (sa présence suivra)
    hoteArrive();
    if (m.t === 'avok') { if (avEnvoi && m.n.includes(avEnvoi.n)) { arreterAvatar(); moi.avRecu = true; } return; }
    // le cours a commencé : l'avatar est figé jusqu'au podium (la page projetée ne prend plus de changement)
    if (m.t !== 'attente' && m.t !== 'recus' && m.t !== 'retire' && m.t !== 'refus' && !fige) { fige = true; arreterAvatar(); }
    if (m.t === 'retire') { if (m.pourMoi) { Q.stock.oublier('eleve'); Q.session.oublier('eleve'); Q.stock.oublier('hist:' + moi.id); afficherEntree('L\'enseignant·e a retiré ce pseudo. Choisis-en un autre : ton prénom ou un pseudo, jamais ton nom de famille.'); } return; }
    if (m.t === 'refus') { if (m.pourMoi) { Q.session.oublier('eleve'); afficherEntree(m.raison === 'pris' ? 'Ce pseudo est déjà pris dans la séance : choisis-en un autre.' : 'Ce pseudo n\'est pas accepté : choisis-en un autre.'); } return; }
    if (m.t === 'recus') {
      if (nuage && m.qid === nuage.qid) { for (const x of m.n) if (nuage.envois.has(x)) { nuage.envois.get(x).fait(); nuage.envois.delete(x); } majNuageTel(); }
      if (question && m.qid === question.qid && question.n && m.n.includes(question.n)) {
        question.recu = true; clearInterval(renvoi); majEnvoyee();
        // gardé dans l'historique de la séance : après un rechargement, un envoi accusé n'est pas renvoyé (un renvoi juste
        // après le retour de l'élève dans la présence, puis son accusé, permettraient à un tiers de relier ce nombre au pseudo)
        const h = historique(), a = h.reps[question.qid];
        if (a && a.n === question.n && a.acc !== question.n) { a.acc = question.n; ecrireHistorique(h); }
      }
      return;
    }
    if (m.t === 'attente' && phase === 'attente' && $('lobbyTel')) return; // déjà au lobby : rien ne bouge (bulles, choix en cours)
    if (m.t === 'attente') { phase = 'attente'; question = null; etatMoi('lobby'); ecran(attente('Regarde l\'écran : la suite arrive.')); return; }
    if (m.t === 'fermee') {
      if (question && m.qid === question.qid) {
        question.ferme = true; question.pause = false; clearInterval(chrono); chrono = null; clearInterval(renvoi);
        question.retenu = retenuDe(question.qid, m.retenus); // le choix que la page projetée a retenu, ou null
        if ($('pauseInfo')) $('pauseInfo').textContent = '';
        if (question.choix == null) ecran(attente('Temps écoulé : la correction arrive à l\'écran.')); else { bloquer(); majEnvoyee(); }
      }
      return;
    }
    /* la fin déjà affichée : une fin renvoyée (un·e camarade revient après la fin, et la page projetée renvoie la phase à
       toute la classe) ne la refait pas. L'historique est effacé (oublierSeance) : refaite, elle perdait le bilan (T330). */
    if (m.t === 'fin' && phase === 'fin') return;
    const n = ++numero; // seul le dernier message reçu s'affiche, même si son cours arrive plus tard
    obtenirCours(m.cours).then(cours => {
      if (!cours || n !== numero) return;
      if (m.t === 'notion') afficherNotion(cours, m);
      else if (m.t === 'question') afficherQuestion(cours, m);
      else if (m.t === 'correction') afficherCorrection(cours, m);
      else if (m.t === 'corrige') afficherCorrige(cours, m);
      else if (m.t === 'nuage') afficherNuage(cours, trouverQuestion(cours, m.qid), m.mots);
      else if (m.t === 'fin') afficherFin(cours, m);
    });
  }

  function ecran(noeud) {
    if (nuage && phase !== 'nuage') nuage = null; // on quitte le nuage : ses envois en cours s'arrêtent
    if (lobbyAv) { lobbyAv.detruire(); lobbyAv = null; }
    const z = $('ecran'); z.textContent = ''; delete z.dataset.n; z.appendChild(noeud);
    // le cours, les questions et leur correction gardent le style d'avant (fond compris) ; l'attente et la fin prennent le socle
    document.body.classList.toggle('qz-scene', !noeud.classList.contains('ap'));
    majChrono();
  }
  /* L'attente. Avant le cours (le lobby) : le grand avatar, « Changer mon avatar » (avec un compte) et les signes : un
     geste ou une phrase de la liste fermée du moteur, qui s'affichent sur l'écran de la classe jusqu'au début du cours. */
  let texteAttente = '';
  function attente(texte) {
    texteAttente = texte;
    const z = el('div', { class: 'ap qz-attente' }, el('p', { class: 'ap-titre' }, moi.pseudo + ', tu es dans la séance.'), el('p', { id: 'attenteTexte' }, hoteParti && !fige ? LOBBY_PARTI : texte));
    if (fige) return z;
    z.id = 'lobbyTel';
    const cadre = el('span', { class: 'qz-av-case qz-av-lobby' });
    z.appendChild(cadre);
    setTimeout(redessinerLobby, 0);
    if (moi.compte) {
      const lien = el('a', { class: 'ap-bt ap-bt-mini', id: 'changerAvatar', href: lienPlanque() }, 'Changer mon avatar dans « Ma planque »');
      lien.addEventListener('click', () => { lien.href = lienPlanque(); });
      z.append(el('p', { class: 'qz-changer-av' }, lien, el('span', { class: 'ap-petit' }, ' puis reviens avec « Revenir à la séance » : tu restes dans la séance.')));
    }
    const E = A.moteur();
    if (E) {
      const gestes = el('div', { class: 'qz-gestes' }, ...E.gestes.filter(g => A.GESTES.includes(g.id)).map(g => {
        const b = el('button', { type: 'button', class: 'ap-bt ap-bt-mini' }, g.nom);
        b.addEventListener('click', () => faireSigne({ g: g.id })); return b; }));
      const choix = el('select', { id: 'phraseTel', class: 'ap-champ' }, ...E.phrases.slice(0, A.NB_PHRASES).map((t, i) => el('option', { value: String(i) }, i === 19 ? 'Ne vous inquiétez pas, Monsieur (ou Madame).' : t)));
      const dire = el('button', { type: 'button', class: 'ap-bt ap-bt-mini' }, 'Dire');
      dire.addEventListener('click', () => { const n = A.phrase(+choix.value); if (n !== null) faireSigne({ b: n }); });
      z.appendChild(el('div', { class: 'qz-signes ap-carte' }, el('p', { class: 'ap-label' }, 'Faire un signe à la classe'), gestes,
        el('div', { class: 'qz-phrase' }, el('label', { class: 'visuel-cache', for: 'phraseTel' }, 'Une phrase toute faite'), choix, dire),
        el('p', { class: 'ap-petit qz-signe-info', id: 'signeInfo', role: 'status' }),
        el('p', { class: 'ap-petit' }, 'Tes gestes et tes phrases partent vers l\'écran de la classe, jusqu\'au début du cours.')));
      setTimeout(majSignes, 0);
    }
    return z;
  }
  // le grand avatar du lobby : dessiné à l'arrivée, puis de nouveau quand le moteur arrive ou que l'avatar change
  function redessinerLobby() {
    const cadre = document.querySelector('#lobbyTel .qz-av-lobby');
    if (!cadre || !moi) return;
    if (lobbyAv) lobbyAv.detruire();
    lobbyAv = A.dessiner(cadre, moi.compte ? moi.av : null, { taille: 112, etat: 'lobby', label: moi.compte ? 'Ton avatar' : 'L\'Esprit en capuche, ton avatar sans compte' });
  }
  function majPoints() { $('points').textContent = total + ' pts'; }
  const trouverQuestion = (cours, qid) => cours.interactifs.find(q => q.id === qid) || null;
  const qcu = q => q.type === 'question';

  function afficherNotion(cours, m) {
    const d = cours.diapositives[m.n];
    if (!d || Q.INTERACTIFS.includes(d.type)) return;
    // même diapositive : on ne montre que les éléments apparus en plus (pas de clignotement)
    if (phase === 'notion' && question === null && $('ecran').dataset.n === String(m.n)) { Q.montrerFragments($('ecran'), m.f); return; }
    phase = 'notion'; question = null; etatMoi('lobby');
    const z = el('div', {}, el('p', { class: 'aide' }, 'Le cours, en même temps que l\'écran :'));
    z.appendChild(Q.fragmentCours(Q.rendreDiapo(cours, d, { fin: '' })));
    ecran(z);
    $('ecran').dataset.n = String(m.n);
    Q.montrerFragments($('ecran'), m.f);
  }

  function afficherQuestion(cours, m) {
    const q = trouverQuestion(cours, m.qid);
    if (!q) return;
    if (q.type === 'nuage') { afficherNuage(cours, q, null); return; }
    if (question && question.qid === q.id && phase === 'question') {
      // déjà affichée : la minuterie suit la page projetée (+ 15 s, pause, reprise) ; une question fermée au zéro
      // puis rouverte par « + 15 s » se réaffiche, pour répondre
      if (!(question.ferme && !m.ferme)) { if (m.ferme) { question.ferme = true; clearInterval(chrono); chrono = null; bloquer(); majEnvoyee(); } else synchroniser(m); majChrono(); return; }
    }
    phase = 'question';
    const ancienne = historique().reps[q.id] || null; // la page rouverte retrouve la réponse déjà donnée
    // une réponse déjà donnée (page rouverte) : contrôlée de nouveau contre la question du cours
    const avant = !ancienne ? null : qcu(q) ? (Number.isInteger(ancienne.c) ? ancienne.c : null) : Q.activites.valider(q, ancienne.r);
    question = { qid: q.id, q, choix: avant, ms: ancienne ? ancienne.ms : null, n: ancienne ? ancienne.n : null, k: ancienne ? ancienne.k : 0, recu: false, ferme: m.ferme, retenu: undefined };
    synchroniser(m);
    etatMoi(avant != null ? 'repondu' : 'attente');
    const s = el('section', { class: 'd-question' + (qcu(q) ? '' : ' d-activite d-' + q.type) });
    if (qcu(q)) {
      s.appendChild(Q.fragmentCours(Q.rendreEnonce(q, cours.total)));
      s.append(el('p', { class: 'chrono' }), el('p', { class: 'pause-info', id: 'pauseInfo', role: 'status' })); // le temps est dans la barre ; ce paragraphe vide garde l'espacement d'avant
      s.appendChild(Q.fragmentCours(Q.rendreOptions(q, { boutons: true })));
    } else {
      s.appendChild(Q.fragmentCours(Q.rendreEnonceActivite(q, cours.total)));
      s.append(el('p', { class: 'chrono' }), el('p', { class: 'pause-info', id: 'pauseInfo', role: 'status' })); // le temps est dans la barre ; ce paragraphe vide garde l'espacement d'avant
      question.ui = Q.activiteUI(q, { reponse: avant, libelle: avant != null ? 'Changer ma réponse' : 'Valider', onValider: choisir });
      s.appendChild(question.ui.noeud);
    }
    s.append(el('p', { class: 'envoyee', id: 'envoyee', role: 'status' }), el('p', { class: 'aide changer', id: 'changer' }));
    ecran(s);
    $('ecran').querySelectorAll('button.option').forEach(b => b.addEventListener('click', () => choisir(+b.dataset.choix)));
    if (question.ferme || question.k >= Q.bareme.MAX_CHANGEMENTS) bloquer(); else marquerChoix();
    // page rouverte : un choix déjà accusé n'est pas renvoyé ; un choix jamais accusé l'est, après un délai tiré au hasard
    if (question.choix != null) { question.recu = !!(ancienne && ancienne.acc && ancienne.acc === ancienne.n); majEnvoyee(); if (!question.recu) envoyerReponse(true); }
    clearInterval(chrono); chrono = null;
    if (question.duree > 0 && !question.ferme) { majChrono(); chrono = setInterval(majChrono, 500); }
    $('ecran').focus({ preventScroll: true }); window.scrollTo(0, 0);
    Q.annoncer('Question ' + q.numero + ' : ' + q.nom.replace(/`/g, ''));
  }
  /* La minuterie, d'après le dernier message « question » de la page projetée : le temps déjà écoulé hors pause
     (durée accordée moins le temps restant), puis le temps qui court depuis la réception, sauf en pause. */
  function synchroniser(m) {
    if (!question) return;
    question.duree = m.duree; question.pause = m.pause;
    question.base = m.duree > 0 && m.reste != null ? Math.max(0, m.duree * 1000 - m.reste) : 0;
    question.depuis = m.pause ? null : Date.now();
    if (m.duree > 0 && !question.ferme && !chrono) chrono = setInterval(majChrono, 500);
  }
  const ecouleIci = () => !question ? 0 : (question.base || 0) + (question.depuis ? Date.now() - question.depuis : 0);
  /* Le chrono est dans la barre du haut (maquette validée, T133b), qui reste en haut de l'écran pendant qu'on fait défiler
     la question ; il n'est affiché que pendant une question minutée. */
  function majChrono() {
    const z = $('chrono'); if (!z) return;
    if (!question || phase !== 'question' || !(question.duree > 0)) { z.hidden = true; z.textContent = ''; z.classList.remove('en-pause'); return; }
    const s = Math.max(0, Math.ceil((question.duree * 1000 - ecouleIci()) / 1000));
    // la pause se lit sans la couleur : le symbole, le mot, un cadre pointillé et une phrase
    z.hidden = false;
    z.textContent = (question.pause ? '‖ En pause · ' : '') + s + ' s';
    z.classList.toggle('en-pause', !!question.pause);
    const p = $('pauseInfo');
    if (p) p.textContent = question.pause && !question.ferme ? (question.choix == null ? 'Le temps est arrêté : tu peux lire et répondre, sans gain ni perte de rapidité.' : 'Le temps est arrêté : tu peux encore changer d\'avis.') : '';
    if (s === 0 && !question.pause) {
      clearInterval(chrono); chrono = null;
      // le zéro du téléphone : les choix se bloquent tout de suite (un changement fait maintenant arriverait trop tard) ;
      // « + 15 s » ou une pause de la page projetée rouvrent la question (nouveau message « question »)
      if (!question.ferme) { question.ferme = true; clearInterval(renvoi); bloquer(); majEnvoyee(); }
    }
  }
  /* Changer d'avis (règle du 24/11) : tant que la question est ouverte (pause comprise), le premier choix est
     envoyé tout de suite comme réponse, reste sélectionné (étiquette « Ta réponse » et bouton enfoncé, pas la couleur
     seule), et un autre choix le remplace ; on ne peut pas revenir à « pas de réponse ». Seul le dernier choix reçu
     par la page projetée compte, avec son instant pour la rapidité (js/bareme.js, retenir). */
  function marquerChoix() {
    const z = $('changer');
    if (z) z.textContent = question.ferme || question.k >= Q.bareme.MAX_CHANGEMENTS ? '' : question.duree > 0 ? 'Tu peux changer d\'avis jusqu\'à la fin du temps.' : 'Tu peux changer d\'avis jusqu\'à la correction.';
    if (question.ui) return;
    // après la fermeture, l'étiquette « Ta réponse » va au choix que la page projetée a retenu, s'il est connu
    const montre = question.ferme && question.retenu !== undefined ? (question.retenu ? question.retenu.v : null) : question.choix;
    $('ecran').querySelectorAll('button.option').forEach(b => {
      const moi = +b.dataset.choix === montre, et = b.querySelector('.etiquette');
      b.classList.toggle('choisie', moi); b.setAttribute('aria-pressed', String(moi));
      if (moi && !et) b.appendChild(el('span', { class: 'etiquette' }, 'Ta réponse'));
      if (!moi && et) et.remove();
    });
  }
  function bloquer() {
    if (!question) return;
    if (question.ui) question.ui.bloquer();
    else $('ecran').querySelectorAll('button.option').forEach(b => { b.disabled = true; });
    const ferme = question.ferme; question.ferme = true; marquerChoix(); question.ferme = ferme;
  }
  function choisir(c) {
    if (!question || question.ferme) return;
    const q = question.q;
    if (qcu(q) ? !(Number.isInteger(c) && c >= 0 && c <= 3) : Q.activites.valider(q, c) === null) return;
    if (!qcu(q)) c = Q.activites.valider(q, c);
    // le même choix recliqué ne change rien (ni la réponse, ni l'instant)
    if (question.choix != null && JSON.stringify(c) === JSON.stringify(question.choix)) return;
    const k = question.choix == null ? 0 : (question.k || 0) + 1;
    if (k > Q.bareme.MAX_CHANGEMENTS) return;
    question.choix = c; question.k = k; question.ms = Math.round(ecouleIci()); question.n = Q.nouvelId(); question.recu = false;
    // chaque envoi de la question (son nombre tiré au hasard, le choix, l'instant) : à la fermeture, la page projetée dit
    // lequel elle a retenu (« retenus »), et le téléphone affiche et compte celui-là
    const h = historique(), e = ((h.reps[question.qid] && h.reps[question.qid].e) || []).concat([[question.n, c, question.ms]]).slice(-(Q.bareme.MAX_CHANGEMENTS + 1));
    h.reps[question.qid] = qcu(q) ? { c, ms: question.ms, n: question.n, k, e } : { r: c, ms: question.ms, n: question.n, k, e }; ecrireHistorique(h);
    // 30 changements au plus : ensuite, la réponse est gardée telle quelle (frein contre l'inondation, sans reproche)
    if (k >= Q.bareme.MAX_CHANGEMENTS) bloquer(); else marquerChoix();
    if (question.ui && question.ui.renommer) question.ui.renommer('Changer ma réponse');
    majEnvoyee(); envoyerReponse(); etatMoi('repondu');
    Q.annoncer(qcu(q) ? 'Réponse ' + Q.LETTRES[c] + ' choisie.' + (k ? '' : ' Tu peux encore changer d\'avis.') : 'Réponse envoyée.');
  }
  /* differe : après un rechargement, le premier envoi attend 2 à 10 s, tirées au hasard, pour ne pas suivre de près le
     retour de l'élève dans la présence (voir docs/DONNEES.md : ce qui reste de ce lien). */
  function envoyerReponse(differe) {
    const envoi = async () => {
      if (!(question && question.choix != null && !question.recu && !question.ferme)) { clearInterval(renvoi); return; }
      if (!chiffreur || !clesHote.length) { majEnvoyee(); return; } // pas encore de page projetée : on réessaie dans 2 s
      const clair = qcu(question.q) ? { id: moi.id, qid: question.qid, c: question.choix, n: question.n, k: question.k } : { id: moi.id, qid: question.qid, r: question.choix, n: question.n, k: question.k };
      let parti = false;
      // chiffrée pour chaque page projetée présente (en principe, une seule)
      for (const k of clesHote) { try { const env = await chiffreur.chiffrer(clair, k); if (seance) { seance.envoyer(Object.assign({ t: 'rep' }, env)); parti = true; } } catch (e) { /* clé illisible : ignorée */ } }
      if (parti) essais++;
      majEnvoyee();
    };
    essais = 0;
    clearInterval(renvoi);
    if (differe) { const a = new Uint32Array(1); crypto.getRandomValues(a); renvoi = setTimeout(() => { envoi(); renvoi = setInterval(envoi, 2000); }, 2000 + a[0] % 8001); return; }
    envoi(); renvoi = setInterval(envoi, 2000);
  }
  // « reçue » seulement après l'accusé de réception de la page projetée.
  function majEnvoyee() {
    const z = $('envoyee'); if (!z || !question || question.choix == null) return;
    const l = qcu(question.q) ? Q.LETTRES[question.choix] : '';
    if (question.ferme) {
      // « qui compte » seulement pour un choix que la page projetée a retenu (accusé reçu, ou liste « retenus »)
      z.className = 'envoyee';
      const r = question.retenu, meme = r && JSON.stringify(r.v) === JSON.stringify(question.choix);
      const lr = r && qcu(question.q) ? Q.LETTRES[r.v] : '';
      if (r === null) z.textContent = (l ? 'Ta réponse ' + l : 'Ta réponse') + ' n\'est pas arrivée à temps à la page projetée : elle ne compte pas.';
      else if (r && !meme) z.textContent = 'C\'est ' + (lr ? 'ta réponse ' + lr : 'ta réponse précédente') + ' qui compte : ton changement' + (l ? ' (' + l + ')' : '') + ' est arrivé après la fin.';
      else if (meme || question.recu) z.textContent = 'C\'est ' + (l ? 'ta réponse ' + l : 'ta dernière réponse') + ' qui compte. La correction arrive à l\'écran.';
      else z.textContent = 'Temps écoulé. La page projetée n\'a pas confirmé ' + (l ? 'ta réponse ' + l : 'ta dernière réponse') + ' : la correction dira laquelle compte.';
    }
    else if (question.recu) { z.className = 'envoyee'; z.textContent = (l ? 'Réponse ' + l : 'Ta réponse') + ' reçue par la page projetée.'; }
    else if (!clesHote.length) { z.className = 'envoyee'; z.textContent = (l ? 'Réponse ' + l + ' choisie' : 'Réponse prête') + ' : en attente de la page projetée…'; }
    else if (essais >= ESSAIS_AVANT_ALERTE) { z.className = 'envoyee alerte'; z.textContent = 'La page projetée n\'a pas encore reçu ta réponse' + (l ? ' ' + l : '') + ' : vérifie le réseau (wifi ou données). Le téléphone continue d\'essayer.'; }
    else { z.className = 'envoyee'; z.textContent = (l ? 'Réponse ' + l + ' choisie' : 'Réponse prête') + ' : envoi à la page projetée…'; }
  }

  /* ── Mes points, calculés ici ───────────── */
  // L'historique de la séance, sur l'appareil (comme l'entrée « eleve » : effacé à la fin de la séance, et sinon
  // au premier chargement d'une page de QuizzNSI après 12 heures) : les questions corrigées dans l'ordre,
  // mes résultats, mes réponses données.
  // Il permet de rouvrir la page (onglet fermé, QR code scanné de nouveau) sans perdre ses points.
  function historique() {
    const v = moi ? Q.stock.lire('hist:' + moi.id, null) : null, h = { ordre: [], res: {}, reps: {}, total: 0 };
    if (!v || typeof v !== 'object' || v.code !== moi.code || v.id !== moi.id || !Number.isFinite(v.jusqua) || v.jusqua < Date.now()
      || !Array.isArray(v.ordre) || !v.res || typeof v.res !== 'object') return h;
    if (v.reps && typeof v.reps === 'object') for (const [qid, a] of Object.entries(v.reps)) {
      if (!Q.messages.estQid(qid) || !a || typeof a !== 'object' || !Number.isFinite(a.ms) || a.ms < 0 || a.ms >= 1e8 || typeof a.n !== 'string' || !/^[0-9a-f]{16}$/.test(a.n)) continue;
      const k = Number.isInteger(a.k) && a.k >= 0 && a.k <= Q.bareme.MAX_CHANGEMENTS ? a.k : 0; // le numéro du dernier choix
      const qc = Number.isInteger(a.c) && a.c >= 0 && a.c <= 3;
      // les envois de la question : [n, choix, instant], 31 au plus, chacun contrôlé
      const e = Array.isArray(a.e) ? a.e.slice(-(Q.bareme.MAX_CHANGEMENTS + 1)).filter(x => Array.isArray(x) && x.length === 3 && typeof x[0] === 'string' && /^[0-9a-f]{16}$/.test(x[0])
        && Number.isFinite(x[2]) && x[2] >= 0 && x[2] < 1e8 && (qc ? Number.isInteger(x[1]) && x[1] >= 0 && x[1] <= 3 : Q.messages.formeReponse(x[1]) !== undefined)).map(x => [x[0], qc ? x[1] : Q.messages.formeReponse(x[1]), x[2]]) : [];
      const acc = typeof a.acc === 'string' && /^[0-9a-f]{16}$/.test(a.acc) ? a.acc : undefined; // le dernier envoi accusé
      if (qc) h.reps[qid] = { c: a.c, ms: a.ms, n: a.n, k, e, acc };
      else if (a.r !== undefined && Q.messages.formeReponse(a.r) !== undefined) h.reps[qid] = { r: Q.messages.formeReponse(a.r), ms: a.ms, n: a.n, k, e, acc }; // contrôlée contre la question à l'usage
    }
    for (const qid of v.ordre.slice(0, 1000)) {
      const r = v.res[qid];
      if (!Q.messages.estQid(qid) || !r || typeof r !== 'object' || h.res[qid]) continue;
      const ok = (r.c === null || (Number.isInteger(r.c) && r.c >= 0 && r.c <= 3)) && Number.isInteger(r.gain) && r.gain >= 0 && r.gain <= 1000;
      if (!ok) continue;
      h.ordre.push(qid); h.res[qid] = { c: r.c, juste: r.juste === true, gain: r.gain, rebond: r.rebond === true, p: r.p === null || Q.messages.estQid(r.p) ? r.p : undefined }; h.total += r.gain;
    }
    return h;
  }
  // Parmi les envois de cette question, celui dont le nombre tiré au hasard est dans la liste « retenus » de la page
  // projetée ({ v, ms }), ou null : aucun de ses envois n'a été retenu (arrivé trop tard, ou jamais arrivé).
  function retenuDe(qid, liste) {
    const a = historique().reps[qid];
    if (!a) return null;
    return Q.bareme.retenuParmi(a.e && a.e.length ? a.e : [[a.n, a.c !== undefined ? a.c : a.r, a.ms]], liste);
  }
  function ecrireHistorique(h) {
    Q.stock.ecrire('hist:' + moi.id, { code: moi.code, id: moi.id, jusqua: Date.now() + DOUZE_HEURES, ordre: h.ordre, res: h.res, reps: h.reps });
  }
  function noter(m) {
    const h = historique();
    if (h.res[m.qid]) return { h, r: h.res[m.qid], detail: null };
    // le choix que la page projetée a retenu (liste « retenus » de la correction), pas forcément le dernier fait ici :
    // un changement arrivé après la fermeture ne compte ni là-bas ni ici
    const rt = retenuDe(m.qid, m.retenus), rep = rt ? { c: rt.v, ms: rt.ms } : null;
    const pr = m.precedente && h.res[m.precedente] && h.res[m.precedente].c !== null ? (h.res[m.precedente].juste ? 'juste' : 'faux') : null;
    const juste = rep ? rep.c === m.bonne : false;
    // le barème est celui du moteur (js/bareme.js), jamais celui reçu : une correction forgée ne gonfle pas les points
    const p = Q.bareme.points(rep ? { juste, ms: rep.ms } : null, { duree: m.duree, precedente: pr }, Q.bareme.BAREME);
    const r = { c: rep ? rep.c : null, juste, gain: p.total, rebond: p.detail.rebond > 0, p: m.precedente };
    h.ordre.push(m.qid); h.res[m.qid] = r; h.total += p.total;
    ecrireHistorique(h);
    return { h, r, detail: rep ? p.detail : null };
  }
  const bilanDe = h => {
    const suite = h.ordre.map(q => h.res[q].c === null ? null : h.res[q].juste ? 'juste' : 'faux');
    // pour la série : une correction manquée (téléphone hors ligne) compte comme une question sans réponse, comme
    // sur la page projetée ; on la repère à la question corrigée juste avant, notée avec chaque résultat
    const pourSerie = [];
    h.ordre.forEach((q, i) => { const p = h.res[q].p; if (typeof p === 'string' && p !== h.ordre[i - 1]) pourSerie.push(null); pourSerie.push(suite[i]); });
    return Object.assign(Q.bareme.progression(suite), { suite, flamme: Q.bareme.serie(pourSerie) });
  };
  // La flamme après la correction (à partir de 2 d'affilée), ou « nouvelle série à la prochaine », jamais un reproche.
  function blocSerie(b) {
    if (!seriesVisibles) return null;
    if (b.flamme.n >= 2) return el('p', { class: 'serie' }, Q.flamme(b.flamme.n, b.flamme.palier), ' ', el('span', { class: 'serie-mot' }, b.flamme.palier ? 'Bravo, ça chauffe !' : 'Continue comme ça.'));
    if (b.flamme.casse) return el('p', { class: 'serie neutre' }, 'Nouvelle série à la prochaine.');
    return null;
  }

  function suite(s) {
    if (!s.length) return null;
    return el('ol', { class: 'suite', 'aria-label': 'Tes réponses, question par question' }, s.map((r, i) =>
      el('li', { class: r === 'juste' ? 'j' : r === 'faux' ? 'f' : '', title: 'Question jouée n° ' + (i + 1) },
        el('span', { 'aria-hidden': 'true' }, r === 'juste' ? '✓' : r === 'faux' ? '✗' : '–'),
        el('span', { class: 'visuel-cache' }, r === 'juste' ? 'juste' : r === 'faux' ? 'faux' : 'sans réponse'))));
  }
  const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');

  function afficherCorrection(cours, m) {
    const q = trouverQuestion(cours, m.qid);
    if (!q) return;
    if (q.bonne !== m.bonne) return; // la bonne réponse annoncée doit être celle du fichier du cours
    clearInterval(renvoi); clearInterval(chrono); chrono = null;
    phase = 'correction';
    seriesVisibles = m.series;
    const note = noter(m), r = note.r;
    const choix = r.c;
    question = { qid: q.id, q, choix, recu: true, ferme: true };
    total = note.h.total; majPoints();
    const s = el('section', { class: 'd-question' },
      el('header', { class: 'q-tete' }, el('p', { class: 'q-num' }, 'Question ' + q.numero + ' sur ' + cours.total + ' · correction'),
        (() => { const h = el('h2', { class: 'q-nom' }); h.appendChild(Q.fragmentCours(Q.texte(q.nom))); return h; })()));
    if (choix == null) s.appendChild(el('div', { class: 'verdict neutre', role: 'status' }, el('span', { class: 'symbole', 'aria-hidden': 'true' }, '•'),
      el('div', {}, el('p', { class: 'v-titre' }, 'Pas de réponse cette fois. La bonne réponse est ' + Q.LETTRES[q.bonne] + '.'))));
    s.appendChild(Q.fragmentCours(Q.rendreCorrection(q, choix)));
    const dernier = note.h.reps[q.id] ? note.h.reps[q.id].c : null;
    if (dernier != null && dernier !== choix) s.appendChild(el('p', { class: 'aide' }, 'Ton dernier choix (' + Q.LETTRES[dernier] + ') est arrivé à la page projetée après la fin'
      + (choix == null ? ' : aucune réponse n\'a été reçue à temps.' : ' : c\'est ta réponse ' + Q.LETTRES[choix] + ' qui compte.')));
    if (note.detail && r.gain > 0) {
      const d = note.detail, parts = [];
      if (d.juste) parts.push(d.juste + ' bonne réponse'); if (d.participation) parts.push(d.participation + ' participation');
      if (d.rapidite) parts.push(d.rapidite + ' rapidité'); if (d.rebond) parts.push(d.rebond + ' rebond');
      s.appendChild(el('p', { class: 'gains' }, '+' + r.gain + ' points ', el('small', {}, '(' + parts.join(', ') + ')')));
      if (d.rebond) s.appendChild(el('p', { class: 'rebonds' }, 'Beau rebond : tu t\'es repris·e juste après une erreur.'));
    }
    {
      const b = bilanDe(note.h);
      etatMoi(choix != null && choix === q.bonne ? 'fete' : 'lobby', b.flamme.n);
      s.appendChild(el('div', { class: 'cadre' }, blocSerie(b), el('p', {}, el('strong', {}, pluriel(b.justes, 'juste')), ' sur ' + pluriel(b.repondues, 'réponse')
        + (b.rebonds ? ' · rebonds : ' + b.rebonds : '')), suite(b.suite)));
    }
    if (m.podium && m.podium.some(p => p.pseudo === moi.pseudo)) s.appendChild(el('p', { class: 'rebonds' }, 'Tu es sur le podium en ce moment.'));
    ecran(s);
    $('ecran').focus({ preventScroll: true }); window.scrollTo(0, 0);
    Q.annoncer(choix == null ? 'Correction : pas de réponse.' : choix === q.bonne ? 'Bonne réponse.' : 'Pas cette fois. Lis l\'explication.');
  }

  // La correction d'une question d'un autre type : le téléphone compare sa propre réponse à la solution du
  // fichier du cours et calcule ses points (js/activites.js et js/bareme.js) ; le nuage de mots n'est pas noté.
  function afficherCorrige(cours, m) {
    const q = trouverQuestion(cours, m.qid);
    if (!q || qcu(q)) return;
    clearInterval(renvoi); clearInterval(chrono); chrono = null;
    phase = 'correction';
    seriesVisibles = m.series;
    const h0 = historique();
    // le choix retenu par la page projetée (liste « retenus »), pas forcément le dernier fait ici ; le nuage n'est pas noté
    const rt = q.type === 'nuage' ? null : retenuDe(q.id, m.retenus);
    const brute = q.type === 'nuage' ? (question && question.qid === q.id ? question.choix : null) : rt ? rt.v : null;
    const reponse = brute == null ? null : Q.activites.valider(q, brute), ms = rt ? rt.ms : 0;
    const tardif = !h0.res[q.id] && q.type !== 'nuage' && h0.reps[q.id] && JSON.stringify(h0.reps[q.id].r) !== JSON.stringify(reponse);
    question = { qid: q.id, q, choix: reponse, recu: true, ferme: true };
    const s = el('section', { class: 'd-question d-activite d-' + q.type },
      el('header', { class: 'q-tete' }, el('p', { class: 'q-num' }, (q.type !== 'nuage' ? 'Question ' + q.numero + ' sur ' + cours.total + ' · ' : '') + Q.activites.NOMS[q.type] + ' · correction'),
        (() => { const t = el('h2', { class: 'q-nom' }); t.appendChild(Q.fragmentCours(Q.texte(q.nom))); return t; })()));
    if (q.type === 'nuage') {
      s.appendChild(reponse ? el('div', { class: 'verdict neutre', role: 'status' }, el('span', { class: 'symbole', 'aria-hidden': 'true' }, '•'),
        el('div', {}, el('p', { class: 'v-titre' }, 'Ton mot : ', el('strong', {}, reponse)), el('p', {}, 'Regarde le nuage de la classe à l\'écran. Non noté.')))
        : el('p', { class: 'v-titre' }, 'Regarde le nuage de la classe à l\'écran.'));
      s.appendChild(Q.fragmentCours(Q.rendreCorrectionActivite(q, null)));
      ecran(s); Q.annoncer('Le nuage de mots est à l\'écran.');
      return;
    }
    let r = null, gain = 0, detail = null;
    if (!h0.res[q.id]) {
      const pr = m.precedente && h0.res[m.precedente] && h0.res[m.precedente].c !== null ? (h0.res[m.precedente].juste ? 'juste' : 'faux') : null;
      const n = reponse == null ? null : Q.activites.noter(q, reponse);
      const p = Q.bareme.points(n ? { juste: n.juste, ms, part: n.part } : null, { duree: m.duree, precedente: pr }, Q.bareme.BAREME);
      r = { c: n ? 0 : null, juste: !!(n && n.juste), gain: p.total, rebond: p.detail.rebond > 0, p: m.precedente };
      h0.ordre.push(q.id); h0.res[q.id] = r; h0.total += p.total; ecrireHistorique(h0);
      gain = p.total; detail = n ? p.detail : null;
    } else r = h0.res[q.id];
    total = h0.total; majPoints();
    if (reponse == null) s.appendChild(el('div', { class: 'verdict neutre', role: 'status' }, el('span', { class: 'symbole', 'aria-hidden': 'true' }, '•'), el('div', {}, el('p', { class: 'v-titre' }, 'Pas de réponse cette fois. Voici la correction.'))));
    if (tardif) s.appendChild(el('p', { class: 'aide' }, 'Ta dernière réponse est arrivée à la page projetée après la fin : ' + (reponse == null ? 'aucune réponse n\'a été reçue à temps.' : 'c\'est ta réponse précédente qui compte.')));
    s.appendChild(Q.fragmentCours(Q.rendreCorrectionActivite(q, reponse)));
    if (detail && gain > 0) {
      const parts = [];
      if (detail.juste) parts.push(detail.juste + (r.juste ? ' tout juste' : ' en partie juste')); if (detail.participation) parts.push(detail.participation + ' participation');
      if (detail.rapidite) parts.push(detail.rapidite + ' rapidité'); if (detail.rebond) parts.push(detail.rebond + ' rebond');
      s.appendChild(el('p', { class: 'gains' }, '+' + gain + ' points ', el('small', {}, '(' + parts.join(', ') + ')')));
      if (detail.rebond) s.appendChild(el('p', { class: 'rebonds' }, 'Beau rebond : tu t\'es repris·e juste après une erreur.'));
    }
    const b = bilanDe(h0);
    etatMoi(r && r.juste ? 'fete' : 'lobby', b.flamme.n);
    s.appendChild(el('div', { class: 'cadre' }, blocSerie(b), el('p', {}, el('strong', {}, pluriel(b.justes, 'juste')), ' sur ' + pluriel(b.repondues, 'réponse')
      + (b.rebonds ? ' · rebonds : ' + b.rebonds : '')), suite(b.suite)));
    if (m.podium && m.podium.some(p => p.pseudo === moi.pseudo)) s.appendChild(el('p', { class: 'rebonds' }, 'Tu es sur le podium en ce moment.'));
    ecran(s);
    $('ecran').focus({ preventScroll: true }); window.scrollTo(0, 0);
    Q.annoncer(reponse == null ? 'Correction : pas de réponse.' : r.juste ? 'Tout est juste.' : 'Pas tout à fait. Lis la correction.');
  }

  /* ── Le nuage de mots, au téléphone ─────────
     Proposer autant de mots qu'on veut (un toutes les 3 secondes au plus), puis, une fois le nuage montré au
     tableau, voter pour les mots des camarades (une voix par mot ; pas pour ses propres mots). Les mots reçus sont
     ceux du tableau, sans auteur·rice ; ils passent le filtre (js/messages.js) et s'affichent par textContent.
     Rien n'est gardé sur le téléphone : ni ses mots, ni ses voix. */
  let nuage = null;
  const ATTENTE_MOT = 3000;
  function envoyerNuage(r, quoi) {
    const n = Q.nouvelId(), clair = { id: moi.id, qid: nuage.qid, r, n, k: 0 }, ici = nuage;
    let essais = 0;
    const envoi = async () => {
      if (nuage !== ici || !ici.envois.has(n)) { clearInterval(t); return; }
      if (++essais > 8) { clearInterval(t); ici.envois.delete(n); ici.erreur = 'Un envoi n\'est pas arrivé à la page projetée : vérifie le réseau, puis réessaie.'; majNuageTel(); return; }
      if (!chiffreur || !clesHote.length) return;
      for (const k of clesHote) { try { const env = await chiffreur.chiffrer(clair, k); if (seance) seance.envoyer(Object.assign({ t: 'rep' }, env)); } catch (e) { /* clé illisible */ } }
    };
    ici.envois.set(n, { fait: quoi });
    const t = setInterval(envoi, 2200); envoi();
  }
  function afficherNuage(cours, q, mots) {
    if (!q || q.type !== 'nuage') return;
    clearInterval(renvoi); clearInterval(chrono); chrono = null;
    if (!nuage || nuage.qid !== q.id || phase !== 'nuage') {
      phase = 'nuage'; question = null;
      nuage = { qid: q.id, q, mots: null, miens: new Map(), votes: new Set(), envois: new Map(), pret: 0, erreur: '' };
      const s = el('section', { class: 'd-question d-activite d-nuage' });
      s.appendChild(Q.fragmentCours(Q.rendreEnonceActivite(q, cours.total)));
      const champ = el('input', { type: 'text', id: 'motNuage', maxlength: String(Q.activites.MOT_MAX + 6), autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none', 'aria-describedby': 'motAide motErreur' });
      const f = el('form', { class: 'nuage-form', novalidate: '' }, el('label', { for: 'motNuage' }, 'Un mot (ou deux)'), champ,
        el('p', { class: 'aide', id: 'motAide' }, 'Autant de mots que tu veux, un à la fois. Ils s\'affichent au tableau et sur les téléphones de la classe, sans ton pseudo.'),
        el('p', { class: 'erreur-champ', id: 'motErreur', role: 'alert' }), el('button', { type: 'submit', class: 'bouton fort', id: 'motEnvoyer' }, 'Envoyer'));
      f.addEventListener('submit', ev => {
        ev.preventDefault();
        const r = Q.activites.filtrerMot(champ.value);
        nuage.erreur = r.ok ? '' : r.raison;
        if (r.ok && Date.now() < nuage.pret) nuage.erreur = 'Attends un peu avant le mot suivant.';
        if (nuage.erreur) { majNuageTel(); champ.focus(); return; }
        const cle = Q.clePseudo(r.mot);
        nuage.miens.set(cle, { m: r.mot, recu: false });
        nuage.pret = Date.now() + ATTENTE_MOT;
        envoyerNuage(r.mot, () => { const x = nuage.miens.get(cle); if (x) x.recu = true; });
        champ.value = ''; champ.focus();
        Q.annoncer('Mot envoyé.');
        majNuageTel();
        setTimeout(majNuageTel, ATTENTE_MOT + 50);
      });
      s.append(f, el('div', { id: 'nuageMiens', class: 'nuage-miens', 'aria-live': 'polite' }), el('div', { id: 'nuageClasse' }));
      ecran(s);
    }
    if (mots) nuage.mots = mots;
    majNuageTel();
  }
  function majNuageTel() {
    if (!nuage || phase !== 'nuage' || !$('nuageClasse')) return;
    $('motErreur').textContent = nuage.erreur;
    const attente = nuage.pret - Date.now();
    $('motEnvoyer').disabled = attente > 0;
    $('motEnvoyer').textContent = attente > 0 ? 'Mot suivant dans un instant…' : 'Envoyer';
    const miens = [...nuage.miens.values()];
    $('nuageMiens').replaceChildren(...(miens.length ? [el('p', {}, 'Tes mots : ', ...miens.flatMap((w, i) => [i ? ', ' : '', el('strong', {}, w.m), w.recu ? '' : ' (envoi…)']))] : []));
    if (!nuage.mots) { $('nuageClasse').replaceChildren(el('p', { class: 'aide' }, 'Le nuage de la classe s\'affichera ici quand l\'enseignant·e le montrera au tableau ; tu pourras alors voter pour les mots de tes camarades.')); return; }
    const max = nuage.mots.reduce((a, w) => Math.max(a, w.n), 1);
    const ul = el('ul', { class: 'nuage nuage-tel', 'aria-label': 'Le nuage de la classe : vote pour les mots de tes camarades' }, nuage.mots.map(w => {
      const mien = nuage.miens.has(Q.clePseudo(w.m)), vote = nuage.votes.has(w.k);
      const b = el('button', { type: 'button', class: 'bouton petit', 'aria-pressed': String(vote), 'aria-label': (mien ? 'Ton mot ' : vote ? 'Tu as voté pour ' : 'Voter pour ') + w.m + ' (' + w.n + ' voix)' }, mien ? 'à toi' : vote ? '✓ voté' : '+1');
      if (mien || vote) b.disabled = true;
      b.addEventListener('click', () => { nuage.votes.add(w.k); envoyerNuage({ vote: w.k }, () => {}); Q.annoncer('Voix envoyée pour ' + w.m + '.'); majNuageTel(); });
      return el('li', {}, el('span', { class: 'mot t' + Math.max(1, Math.round(w.n / max * 5)) }, w.m), el('small', { class: 'voix' }, String(w.n)), b);
    }));
    $('nuageClasse').replaceChildren(el('h3', {}, 'Le nuage de la classe'), nuage.mots.length ? ul : el('p', { class: 'aide' }, 'Aucun mot pour l\'instant.'));
  }

  function afficherFin(cours, m) {
    phase = 'fin'; question = null; clearInterval(renvoi); clearInterval(chrono); chrono = null;
    const h = historique(), s = el('section', { class: 'ap qz-fin', 'aria-labelledby': 'titreFin' },
      el('h1', { class: 'ap-titre', id: 'titreFin' }, 'Fin de la séance'), el('p', { class: 'ap-petit' }, cours.titre));
    if (h.ordre.length) {
      total = h.total; majPoints();
      const b = bilanDe(h);
      const carte = el('div', { class: 'ap-carte qz-bilan' }, el('p', { class: 'ap-signal' }, 'Ta séance'), el('p', { class: 'gains' }, el('span', { class: 'ap-gros-chiffre' }, String(total)), ' points'),
        el('p', {}, el('strong', {}, b.justes + ' sur ' + cours.interactifs.filter(q => q.type !== 'nuage').length), ' bonnes réponses' + (seriesVisibles ? ' · meilleure série : ' + b.meilleure : '') + ' · rebonds : ' + b.rebonds));
      const sv = suite(b.suite); if (sv) carte.appendChild(sv);
      // la place n'est connue que sur le podium affiché à toute la classe ; aucune autre place n'est envoyée
      const pl = m.podium ? m.podium.find(p => p.pseudo === moi.pseudo) : null;
      etatMoi(pl ? 'fete' : 'applaudit', 0);
      if (pl) carte.appendChild(el('p', { class: 'rebonds' }, 'Bravo, tu es sur le podium : ' + pl.place + (pl.place === 1 ? 're' : 'e') + ' place.'));
      const arevoir = h.ordre.filter(q => !h.res[q].juste).map(q => (cours.questions.find(x => x.id === q) || {}).numero).filter(Number.isInteger);
      const autres = h.ordre.filter(q => !h.res[q].juste).map(q => cours.interactifs.find(x => x.id === q)).filter(q => q && !qcu(q));
      if (autres.length) carte.appendChild(el('p', {}, 'À revoir aussi : ' + autres.map(q => Q.activites.brut(q.nom)).join(' ; ') + '.'));
      carte.appendChild(arevoir.length ? el('p', {}, 'À revoir : question' + (arevoir.length > 1 ? 's' : '') + ' ' + arevoir.join(', ') + '.') : el('p', {}, 'Tout juste : tu peux aider un·e camarade.'));
      s.appendChild(carte);
    } else s.appendChild(el('p', {}, 'Merci d\'avoir suivi le cours.'));
    // rejouer le quizz seul·e, sans l'enseignant·e : questions et réponses mélangées, rien n'est envoyé
    s.appendChild(el('p', { class: 'fin-liens' }, el('a', { class: 'ap-bt ap-bt-principal ap-bt-large', href: 'revision.html?cours=' + encodeURIComponent(cours.id) + '&rejouer' }, 'Rejouer le quizz seul·e'),
      el('a', { class: 'ap-bt ap-bt-large', href: 'revision.html?cours=' + encodeURIComponent(cours.id) }, 'Revoir le cours')));
    s.appendChild(el('p', { class: 'ap-petit' }, 'Rejouer : les questions dans un nouvel ordre, les réponses mélangées, corrigées tout de suite. Rien n\'est envoyé.'));
    const ouvert = blocCompteOuvert(); if (ouvert) s.appendChild(ouvert);
    ecran(s);
    oublierSeance();
  }
  /* La séance est finie (ou l'élève se déconnecte) : tout ce que l'appareil gardait d'elle est effacé, la copie durable
     (localStorage : l'entrée « eleve » et l'historique) comme celle de l'onglet (sessionStorage : code, pseudo, identifiant,
     paire de clés, avatar, numéro d'envoi), et le code de séance quitte l'adresse de la page. Rechargée, la page montre
     l'entrée, vide. L'écran de fin reste affiché tant que la page est ouverte. */
  function oublierSeance() {
    Q.stock.oublier('eleve'); Q.session.oublier('eleve');
    if (moi) Q.stock.oublier('hist:' + moi.id);
    try { if (location.search || location.hash) history.replaceState(null, '', location.pathname); } catch (e) { /* rien */ }
  }

  /* ── La planque et le retour (contrat de l'Architecte, T281) ──
     Le lien vers « Ma planque » porte l'adresse de retour (?retour=) : la planque affiche alors « Revenir à la séance ».
     Même onglet (le compte ouvert dans l'onglet suit). L'adresse de retour est refaite ici, avec le seul code de séance
     (public) : jamais le code de l'élève, ni son jeton, ni son pseudo. */
  function adresseRetour() {
    const u = new URL('rejoindre.html', location.href);
    u.search = ''; u.hash = '';
    const code = (moi && moi.code) || Q.lireCode($('champCode').value) || Q.lireCode(new URLSearchParams(location.search).get('s'));
    if (code) u.searchParams.set('s', code);
    return u.href;
  }
  function lienPlanque() {
    const r = adresseRetour();
    if (CC && typeof CC.lienPlanque === 'function') { const l = CC.lienPlanque(r); if (/[?&]retour=/.test(l)) return l; }
    return A.SITE + 'eleve/?retour=' + encodeURIComponent(r);
  }

  /* La fin de la séance, avec un compte : la session du compte commun reste ouverte (règle du compte commun), avec les
     mots de « Ma planque » (T288, S8) : `qui().appareil` dit le cas. Avec « C'est mon téléphone », dans tout ce navigateur
     (localStorage), 30 jours après la dernière visite ; sans, dans cet onglet seulement (sessionStorage), un jour au plus
     après l'entrée du code, et fermer l'onglet déconnecte. « Me déconnecter » la ferme (la session est supprimée en base,
     et l'appareil l'oublie) : utile sur un téléphone prêté. */
  function blocCompteOuvert() {
    const s = CC && CC.qui && CC.qui();
    if (!s) return null;
    const texte = s.appareil
      ? el('p', {}, el('strong', {}, 'Tu restes connecté·e dans ce navigateur'), ' : tu as coché « C\'est mon téléphone ». Ton compte y reste ouvert 30 jours après ta dernière visite.')
      : el('p', {}, el('strong', {}, 'Tu es connecté·e dans cet onglet seulement'), ' : un jour au plus après l\'entrée de ton code. Fermer l\'onglet te déconnecte.');
    const b = el('button', { type: 'button', class: 'ap-bt', id: 'deconnecter' }, 'Me déconnecter');
    const z = el('div', { class: 'ap-carte qz-compte-fin' }, texte, el('p', { class: 'ap-petit' }, 'Ce n\'est pas ton téléphone ? Déconnecte-toi avant de le rendre.'), b);
    b.addEventListener('click', () => {
      b.disabled = true;
      CC.quitter().then(() => {
        compte = null; oublierSeance();
        z.replaceChildren(el('p', { role: 'status' }, el('strong', {}, 'C\'est fait'), ' : tu es déconnecté·e. Ton code marche toujours, ailleurs ou plus tard.'));
        Q.annoncer('Tu es déconnecté·e.');
      }, () => { b.disabled = false; });
    });
    return z;
  }

  /* ── Démarrage ──────────────────────────── */
  function demarrer() {
    Q.theme();
    const p = new URLSearchParams(location.search), code = Q.lireCode(p.get('s'));
    const ancien = lireAncien();
    if (code) $('champCode').value = code;
    else if (ancien) $('champCode').value = ancien.code;
    if (ancien) $('champPseudo').value = ancien.pseudo;
    $('lienPlanque').href = lienPlanque();
    $('lienPlanque').addEventListener('click', () => { $('lienPlanque').href = lienPlanque(); });
    $('champCode').addEventListener('change', () => { $('lienPlanque').href = lienPlanque(); });
    $('entree').addEventListener('submit', rejoindre);
    $('quitter').addEventListener('click', () => { Q.stock.oublier('eleve'); Q.session.oublier('eleve'); if (moi) Q.stock.oublier('hist:' + moi.id); afficherEntree(''); $('champPseudo').value = ''; });
    $('sansCompte').addEventListener('click', () => { choisirMode('sans'); $('champPseudo').focus(); });
    $('avecCompte').addEventListener('click', () => { if (CC && CC.qui()) lireCompte(); else { choisirMode('code'); $('champMonCode').focus(); } });
    $('changerPseudo').addEventListener('click', () => { $('champPseudo').value = compte ? compte.pseudo.slice(0, 16) : ''; montrerPseudo(true); $('champPseudo').focus(); });
    $('pasMoi').addEventListener('click', () => { const c = CC; compte = null; choisirMode('code'); if (c) c.quitter(); $('champMonCode').focus(); Q.annoncer('Compte fermé sur ce téléphone. Entre ton code, ou joue sans compte.'); });
    // L'entrée sans compte, discrète : d'emblée si l'élève l'avait choisie pour cette séance, ou si le compte commun
    // est coupé dans config.js ; sinon, le code de l'élève, ou son compte déjà ouvert sur ce téléphone.
    const sansCompte = CFG.COMPTE_COMMUN === false;
    if (sansCompte) etatCC = 'coupe';
    choisirMode(sansCompte || (ancien && !ancien.compte) ? 'sans' : 'code');
    if (!sansCompte) chargementCC = A.chargerCompte().then(present => {
      CC = present ? A.compteCommun() : null;
      if (CC) {
        try { CC.configurer({ en_ligne: true, url: CFG.SUPABASE_URL, cle_publique: CFG.SUPABASE_KEY }); } catch (e) { CC = null; }
        if (CC && CC.mode() !== 'supabase') CC = null; // jamais la démonstration du compte commun dans une vraie séance
      }
      etatCC = CC ? 'ok' : 'ko';
      $('lienPlanque').href = lienPlanque();
      if (!CC) { if (mode !== 'sans') { choisirMode('sans'); $('erreurPseudo').textContent = 'Le compte commun ne répond pas pour l\'instant : tu peux jouer sans compte, avec un pseudo.'; } else choisirMode('sans'); return false; }
      if (mode !== 'sans') { if (CC.qui()) lireCompte(); else choisirMode('code'); }
      else choisirMode('sans'); // « J'ai un code » s'affiche maintenant que le compte commun répond
      if (!$('jeu').hidden) relireAvatar(); // page rechargée en pleine séance : l'avatar a peut-être changé au lobby
      return true;
    });
    A.chargerMoteur().then(() => { if (mode === 'moi') montrerCompte(); else if (mode === 'sans') peindre('avatarBase', null, { taille: 48, cadre: 'buste', label: 'L\'Esprit en capuche' }); if (moi && !$('jeu').hidden) { dessinerMonAvatar(); if ($('lobbyTel')) ecran(attente(texteAttente)); } }); // le lobby gagne ses signes
    // retour de « Ma planque » (bouton Retour, ou autre onglet) : le compte ouvert là-bas, ou l'avatar changé
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || !CC) return;
      if (!$('entree').hidden && mode === 'code' && CC.qui()) lireCompte();
      else if (!$('jeu').hidden) relireAvatar();
    });
    // une page revenue du cache du navigateur (bouton Retour) : on la recharge, pour reprendre la séance proprement
    window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    // la page rechargée dans le même onglet revient directement dans la séance
    const onglet = lireOnglet();
    if (onglet && (!code || code === onglet.code)) { moi = onglet; mode = moi.compte ? 'moi' : 'sans'; entrer(true); }
  }
  demarrer();
})();
