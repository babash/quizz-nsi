#!/usr/bin/env node
/* QuizzNSI : un faux compte commun, pour les essais (tests/test_avatar.py). MIT, Babash - NSI Tani Malandi.

   Il répond aux appels POST /rest/v1/rpc/commun_… comme la base, mais en mémoire, avec la démonstration du module du site
   (assets/compte-commun.js, construireDemo : la même logique que le SQL, des données fictives) : aucune requête ne part vers
   la vraie base, rien n'est écrit nulle part. Les comptes de démonstration ont des codes en DEMO-….
   Il note chaque appel (le nom de la fonction et le nom des paramètres, jamais leur valeur), lisibles par GET /journal.

   Lancement : node tests/faux_compte_commun.js <dossier d'une copie du site>
   Il écrit sur une ligne le port où il écoute, puis attend. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), vm = require('node:vm');
const site = process.argv[2];
if (!site) { console.error('usage : node tests/faux_compte_commun.js <dossier du site>'); process.exit(2); }
let source = fs.readFileSync(path.resolve(site, 'assets', 'compte-commun.js'), 'utf8');
// le module ne montre pas sa démonstration : on l'expose pour l'essai, sans rien changer à sa logique
const marque = 'window.CompteCommun = {';
if (!source.includes(marque)) { console.error('compte-commun.js : point d\'accroche introuvable'); process.exit(3); }
source = source.replace(marque, 'window.__essai = { construireDemo: construireDemo };\n  ' + marque);
const bac = { console, setTimeout, clearTimeout, Date, Math, JSON, Promise, URL };
bac.window = bac;
vm.createContext(bac);
vm.runInContext(source, bac, { filename: 'compte-commun.js' });
const A = JSON.parse(fs.readFileSync(path.resolve(site, 'donnees', 'compte-commun', 'apparences.json'), 'utf8'));
const demo = bac.__essai.construireDemo(A);
const journal = [];

const serveur = http.createServer((req, res) => {
  const entetes = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, content-type' };
  if (req.method === 'OPTIONS') { res.writeHead(204, entetes); res.end(); return; }
  if (req.method === 'GET' && req.url === '/journal') { res.writeHead(200, entetes); res.end(JSON.stringify(journal)); return; }
  const m = /^\/rest\/v1\/rpc\/(commun_[a-z_]+)$/.exec(req.url || '');
  if (req.method !== 'POST' || !m) { res.writeHead(404, entetes); res.end('{}'); return; }
  let corps = '';
  req.on('data', d => { corps += d; if (corps.length > 20000) req.destroy(); });
  req.on('end', () => {
    let p = {};
    try { p = JSON.parse(corps || '{}'); } catch (e) { p = {}; }
    journal.push({ fonction: m[1], parametres: Object.keys(p).sort(), cle: req.headers.apikey ? 'presente' : 'absente' });
    Promise.resolve().then(() => demo.appeler(m[1], p)).catch(e => ({ ok: false, message: 'erreur de la démonstration : ' + e.message })).then(r => {
      res.writeHead(200, entetes); res.end(JSON.stringify(r === undefined ? { ok: false, message: 'fonction inconnue' } : r));
    });
  });
});
serveur.listen(0, '127.0.0.1', () => { console.log(serveur.address().port); });
