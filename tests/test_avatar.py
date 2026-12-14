#!/usr/bin/env python3
"""QuizzNSI : l'avatar commun en séance (T275), dans un vrai navigateur (Playwright, Chromium).

Lancement, depuis la racine de QuizzNSI (QUIZZ_SITE : le dossier d'une copie du site, avec assets/, donnees/compte-commun/ et eleve/) :
    QUIZZ_SITE=../Babash-NSI-SNT python3 -I tests/test_avatar.py [DOSSIER_DES_CAPTURES]

Comme en ligne, QuizzNSI et le site sont servis à la même adresse (https://babash.github.io/quizz-nsi/ et
https://babash.github.io/Babash-NSI-SNT/, depuis les fichiers locaux) : le compte ouvert dans « Ma planque » se retrouve
dans QuizzNSI. Aucune requête ne sort : la base est remplacée par un faux compte commun (tests/faux_compte_commun.js, la
démonstration du module du site, en mémoire), le temps réel par tests/faux-temps-reel.js.

1. Le code se crée dans « Ma planque » seulement : depuis l'entrée, le lien ouvre la planque avec l'adresse de retour
   (?retour=, contrat de T281 : même onglet, sans code, jeton ni pseudo) ; on y crée son code (le bandeau de retour est caché
   pendant que le code est montré) ; « C'est noté », puis « Revenir à la séance » : l'entrée dit « Ton compte », avec le
   pseudo et l'avatar. À la fin d'une séance, « Me déconnecter » ferme la session ; rien de la séance ne reste sur l'appareil.
2. Une séance complète : la page projetée (1440 px), Zoé avec son code (390 px), Ixo sans compte (390 px) ; un espion qui écoute
   tout le canal. Le plateau, les signes du lobby (geste, phrase), « Masquer les pseudos », l'avatar changé au lobby puis
   figé à « Commencer », les bustes pendant la question (fanion, jamais juste ou faux), le buste du téléphone, le podium.
3. Les messages forgés par un téléphone de la séance (Mallory, sans compte, qui chiffre lui-même) : avatar de 601 octets et
   plus, objet hors catalogue, avatar au nom d'un·e autre, phrase n° 21, geste inconnu, texte libre, avatar changé après
   « Commencer » : rien ne passe ; ni code, ni jeton, ni clé du compte dans le canal.
4. La panne du site : sans le moteur d'avatars ni le compte commun, on entre sans compte, l'avatar de base s'affiche, la
   séance marche.
4 bis. Un message de la page projetée avant sa présence (T330, S1) : le lobby s'affiche, ses boutons de signe attendent la
   présence puis l'heure du premier signe ; un bouton actif envoie toujours son signe.
5. Les rendus : entrée, lobby, question, podium, à 320, 390, 768 et 1440 px, en clair et en obscur, sans défilement horizontal.
Aucune erreur JavaScript n'est tolérée.
"""
import json
import mimetypes
import os
import subprocess
import sys
import urllib.parse
import urllib.request

from playwright.sync_api import sync_playwright

RACINE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SITE_LOCAL = os.environ.get("QUIZZ_SITE")
if not SITE_LOCAL or not os.path.isfile(os.path.join(SITE_LOCAL, "assets", "compte-commun.js")):
    sys.exit("QUIZZ_SITE doit donner le dossier d'une copie du site (assets/, donnees/compte-commun/, eleve/)")
SITE_LOCAL = os.path.abspath(SITE_LOCAL)
SORTIE = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(RACINE, "tests", "captures-avatar")
os.makedirs(SORTIE, exist_ok=True)
FAUX_TR = open(os.path.join(RACINE, "tests", "faux-temps-reel.js"), encoding="utf-8").read()
Q = "https://babash.github.io/quizz-nsi/"
S = "https://babash.github.io/Babash-NSI-SNT/"
BASE = "https://cukahpyqkljiddmimpyi.supabase.co"
TYPES = {".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".html": "text/html", ".woff2": "font/woff2", ".png": "image/png"}
erreurs, externes = [], []


def faux_compte():
    p = subprocess.Popen(["node", os.path.join(RACINE, "tests", "faux_compte_commun.js"), SITE_LOCAL], stdout=subprocess.PIPE, text=True)
    return p, "http://127.0.0.1:" + p.stdout.readline().strip()


def rpc(faux, f, **p):
    return json.loads(urllib.request.urlopen(urllib.request.Request(faux + "/rest/v1/rpc/" + f, data=json.dumps(p).encode(), method="POST")).read())


def fichier(racine, chemin):
    chemin = chemin.split("?")[0].split("#")[0]
    if chemin == "" or chemin.endswith("/"):
        chemin += "index.html"
    c = os.path.normpath(os.path.join(racine, chemin))
    if not c.startswith(racine) or not os.path.isfile(c):
        return None, None
    return open(c, "rb").read(), TYPES.get(os.path.splitext(c)[1], mimetypes.guess_type(c)[0] or "application/octet-stream")


def contexte(nav, faux, sans_site=False, **kw):
    ctx = nav.new_context(**kw)

    def route(r):
        u = r.request.url
        if u.endswith("/vendor/temps-reel.js"):
            return r.fulfill(status=200, content_type="text/javascript", body=FAUX_TR)
        for prefixe, racine in ((Q, RACINE), (S, SITE_LOCAL)):
            if u.startswith(prefixe):
                if sans_site and racine == SITE_LOCAL:
                    return r.abort()
                corps, t = fichier(racine, u[len(prefixe):])
                if corps is None:
                    # ce dont QuizzNSI a besoin doit être là ; la planque lit aussi des fichiers que le site fabrique à la
                    # publication (donnees/bibliotheque.json), absents d'une copie : sans effet sur l'essai
                    if racine == RACINE or u[len(prefixe):].startswith(("assets/", "donnees/compte-commun/")):
                        erreurs.append("fichier absent : " + u)
                    return r.fulfill(status=404, body="")
                return r.fulfill(status=200, body=corps, content_type=t)
        if u.startswith(BASE + "/rest/v1/rpc/"):
            if sans_site:
                return r.abort()
            req = urllib.request.Request(faux + u[len(BASE):], data=r.request.post_data_buffer, method="POST",
                                         headers={"apikey": r.request.headers.get("apikey", ""), "Content-Type": "application/json"})
            return r.fulfill(status=200, content_type="application/json", body=urllib.request.urlopen(req).read(), headers={"Access-Control-Allow-Origin": "*"})
        if u.startswith("data:") or u.startswith("blob:"):
            return r.continue_()
        externes.append(u)
        return r.abort()
    ctx.route("**/*", route)
    return ctx


def surveiller(page, nom):
    page.on("pageerror", lambda e: erreurs.append(f"{nom} : {e}"))
    # sans le site, ses fichiers ne se chargent pas : c'est l'essai de la panne, pas une erreur
    page.on("console", lambda m: erreurs.append(f"{nom} (console) : {m.text}") if m.type == "error" and not ("sans site" in nom and m.text.startswith("Failed to load resource")) and not (nom in ("Naïm", "Zoé") and "404" in m.text) else None)


def attendre(page, js, arg=None, temps=15000):
    page.wait_for_function(js, arg=arg, timeout=temps)


def sans_compte(p):
    """« Jouer sans compte » (le lien discret) ; l'entrée y est déjà si ce téléphone l'avait choisie pour la séance."""
    attendre(p, "() => !document.getElementById('sansCompte').hidden || !document.getElementById('blocPseudo').hidden")
    if p.is_visible("#sansCompte"):
        p.click("#sansCompte")


def joueurs(prof):
    return prof.evaluate("() => { const s = JSON.parse(sessionStorage.getItem('quizz-nsi:animer:piles-files') || '{}'); return Object.values(s.joueurs || {}); }")


def canon(v):
    return json.dumps(v, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def sans_defilement(page, nom):
    l = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    assert l <= 1, f"{nom} : défilement horizontal de {l} px"


def theme(page, t):
    page.emulate_media(color_scheme=t)


def main():
    proc, faux = faux_compte()
    try:
        with sync_playwright() as pw:
            nav = pw.chromium.launch()
            essais(nav, faux)
            nav.close()
        journal = json.loads(urllib.request.urlopen(faux + "/journal").read())
    finally:
        proc.kill()
    # QuizzNSI ne fait que lire : entrer (le code de l'élève), reprendre (sa fiche), quitter (« Ce n'est pas moi »)
    appels = sorted({j["fonction"] for j in journal if j["cle"] == "presente"})
    print("  compte commun : appels de QuizzNSI et de la planque :", ", ".join(appels))
    assert not erreurs, "erreurs JavaScript :\n" + "\n".join(erreurs[:20])
    assert not externes, "requêtes vers un autre site : " + ", ".join(externes[:10])
    print("avatar : tout est conforme ; captures dans", SORTIE)


def essais(nav, faux):
    # le compte de Zoé, avec un avatar à elle (porté comme dans « Ma planque »)
    c = rpc(faux, "commun_creer", p_pseudo="Zoé", p_garde_jours=1)
    av = c["fiche"]["avatar"]
    av.update({"lignee": "cyber", "coiffure": "afro_pixel", "haut": "maillot_comores", "bas": "salouva"})
    av["couleurs"]["accent"] = "rose"
    assert rpc(faux, "commun_porter", p_jeton=c["jeton"], p_avatar=av)["ok"]
    code_zoe, jeton_zoe = c["code_affiche"], c["jeton"]

    # ── 1. Le code se crée dans « Ma planque » ──
    ctx0 = contexte(nav, faux, viewport={"width": 390, "height": 844})
    d = ctx0.new_page(); surveiller(d, "Naïm")
    d.goto(Q + "rejoindre.html?s=ABCD")
    attendre(d, "() => !document.getElementById('blocCode').hidden")
    # le lien vers la planque porte l'adresse de retour (le seul code de séance, public), dans le même onglet
    retour = Q + "rejoindre.html?s=ABCD"
    attendre(d, "h => document.getElementById('lienPlanque').href === h", S + "eleve/?retour=" + urllib.parse.quote(retour, safe=""))
    assert d.get_attribute("#lienPlanque", "target") is None, "la planque s'ouvre dans le même onglet"
    assert d.is_visible("#sansCompte") and not d.is_visible("#blocPseudo"), "l'entrée sans compte doit rester discrète"
    d.click("#lienPlanque")
    d.wait_for_url(S + "eleve/?retour=*")
    bandeau = d.locator(".cc-retour")
    attendre(d, "() => !!document.querySelector('.cc-retour a.cc-retour-lien')")
    assert d.locator(".cc-retour a.cc-retour-lien").get_attribute("href") == retour, "le bouton de la planque revient à la séance"
    assert "Revenir à la séance" in d.inner_text(".cc-retour a.cc-retour-lien")
    d.locator("form:has(button:has-text('Créer mon code')) input[type=text]").first.fill("Naïm")
    d.click("button:has-text('Créer mon code')")
    d.wait_for_selector(".cc-code-grand", timeout=15000)
    code_naim = d.inner_text(".cc-code-grand").strip()
    assert not bandeau.is_visible(), "pendant que le code est montré, le bandeau de retour est caché"
    d.fill(".cc-chiffres", code_naim[-3:])
    d.click("text=C'est noté")
    d.wait_for_selector(".cc-salut")
    assert bandeau.is_visible(), "après « C'est noté », le bandeau de retour revient"
    for x in (code_naim, code_naim.replace("-", ""), "jeton", "pseudo", "Na%C3%AFm", "Naïm"):
        assert x not in d.url, "dans l'adresse : " + x
    d.click(".cc-retour a.cc-retour-lien")
    d.wait_for_url(retour)
    attendre(d, "() => !document.getElementById('blocMoi').hidden && document.getElementById('nomCompte').textContent === 'Naïm'")
    attendre(d, "() => !!document.querySelector('#avatarEntree .eq, #avatarEntree svg')")
    d.screenshot(path=os.path.join(SORTIE, "entree-compte-390.png"), full_page=True)
    # « Ce n'est pas moi » ferme le compte sur ce téléphone et revient au code
    d.click("#pasMoi")
    attendre(d, "() => !document.getElementById('blocCode').hidden && document.getElementById('blocMoi').hidden")
    ctx0.close()
    print("  planque : lien avec ?retour= (même onglet), code créé dans « Ma planque » (bandeau caché pendant le code), « Revenir à la séance », « Ton compte » et l'avatar ; « Ce n'est pas moi »")

    # ── 2. Une séance complète ──
    ctx = contexte(nav, faux, viewport={"width": 1440, "height": 900})
    prof = ctx.new_page(); surveiller(prof, "prof")
    prof.goto(Q + "animer.html?cours=piles-files")
    attendre(prof, "() => /^[A-Z]{4}$/.test(document.getElementById('code').textContent.trim())")
    code = prof.inner_text("#code").strip()
    espion = ctx.new_page()
    espion.goto(Q + "index.html")
    espion.evaluate("canal => { window.__vus = []; window.__pres = []; const bc = new BroadcastChannel('faux:' + canal); bc.onmessage = ({ data }) => { if (data.k === 'b') window.__vus.push(data.payload); else if (data.k === 'p') window.__pres.push(data.info); }; bc.postMessage({ k: 'p', cle: 'espion', info: { id: 'eeeeeeeeeeeeeeee', role: 'spectateur' } }); }", "quizz-nsi:" + code)

    a = ctx.new_page(); surveiller(a, "Zoé"); a.set_viewport_size({"width": 390, "height": 844})
    a.goto(Q + f"rejoindre.html?s={code}")
    attendre(a, "() => !document.getElementById('blocCode').hidden")
    a.screenshot(path=os.path.join(SORTIE, "entree-code-390.png"), full_page=True)
    a.fill("#champMonCode", "nimporte quoi 000"); a.click("#rejoindre")
    attendre(a, "() => document.getElementById('erreurMonCode').textContent.length > 0")
    a.fill("#champMonCode", code_zoe.lower().replace("-", " ")); a.click("#rejoindre")   # lecture tolérante du code
    attendre(a, "() => !document.getElementById('jeu').hidden && !!document.getElementById('lobbyTel')")

    b = ctx.new_page(); surveiller(b, "Ixo"); b.set_viewport_size({"width": 390, "height": 844})
    b.goto(Q + f"rejoindre.html?s={code}")
    sans_compte(b); b.fill("#champPseudo", "Ixo")
    b.screenshot(path=os.path.join(SORTIE, "entree-sans-compte-390.png"), full_page=True)
    b.click("#rejoindre")
    attendre(b, "() => !!document.getElementById('lobbyTel')")

    attendre(prof, "() => document.querySelectorAll('#eleves .ap-joueur').length === 2")
    attendre(prof, "() => { const s = JSON.parse(sessionStorage.getItem('quizz-nsi:animer:piles-files') || '{}'); return Object.values(s.joueurs || {}).some(j => j.av); }")
    js = {j["pseudo"]: j for j in joueurs(prof)}
    attendu = a.evaluate("d => Equipage.normaliser(d)", av)
    assert canon(js["Zoé"]["av"]) == canon(attendu), "l'avatar de Zoé n'est pas celui de son compte"
    assert js["Ixo"].get("av") is None, "sans compte : l'avatar de base"
    attendre(prof, "() => document.querySelectorAll('#eleves .ap-joueur .eq').length === 2")
    print("  lobby : l'avatar du compte de Zoé, l'Esprit en capuche d'Ixo, sur le plateau")

    # les signes du lobby : un geste, la phrase 19 (Madame), « Masquer les pseudos »
    prof.select_option("#adresse", "madame")
    a.click(".qz-gestes button:has-text('Sauter de joie')")
    b.select_option("#phraseTel", "19"); b.click(".qz-phrase button")
    assert b.is_disabled(".qz-phrase button"), "après un signe, le suivant attend (rythme de la classe)"
    assert "prochain signe sera possible" in b.inner_text("#signeInfo"), b.inner_text("#signeInfo")
    attendre(prof, "() => [...document.querySelectorAll('#eleves .eq-bulle')].some(x => x.textContent === 'Ne vous inquiétez pas, Madame.')")
    prof.screenshot(path=os.path.join(SORTIE, "lobby-signes-1440.png"))
    a.screenshot(path=os.path.join(SORTIE, "lobby-tel-390.png"), full_page=True)
    prof.click("[data-pseudos] >> nth=0")
    assert prof.evaluate("getComputedStyle(document.querySelector('#eleves .ap-pseudo')).visibility") == "hidden"
    assert prof.get_attribute("[data-pseudos] >> nth=0", "aria-pressed") == "true"
    prof.screenshot(path=os.path.join(SORTIE, "lobby-sans-pseudos-1440.png"))
    prof.click("[data-pseudos] >> nth=0")
    print("  lobby : geste et phrase de la liste fermée (« Madame »), attente dite après un signe, pseudos masqués d'un clic")

    # 3. Mallory, sans compte, forge des messages chiffrés avec sa propre clé (le seul moyen d'être lu par la page projetée)
    m = ctx.new_page(); surveiller(m, "Mallory"); m.set_viewport_size({"width": 390, "height": 844})
    m.goto(Q + f"rejoindre.html?s={code}")
    sans_compte(m); m.fill("#champPseudo", "Mallory"); m.click("#rejoindre")
    attendre(m, "() => !!document.getElementById('lobbyTel')")
    attendre(prof, "() => document.querySelectorAll('#eleves .ap-joueur').length === 3")
    FORGER = """async ([canal, envois]) => {
      const Q = window.QuizzNSI, moi = Q.session.lire('eleve', null), ch = await Q.chiffre.eleve(moi.cle);
      const hote = window.__presHote;
      const bc = new BroadcastChannel('faux:' + canal);
      for (const [t, clair, long] of envois) {
        const c = JSON.parse(JSON.stringify(clair).replaceAll('MOI', moi.id));
        bc.postMessage({ k: 'b', event: 'm', payload: Object.assign({ t }, await ch.chiffrer(c, hote, long)) });
        await new Promise(r => setTimeout(r, 1700));
      }
      bc.close();
    }"""
    hote = [p for p in espion.evaluate("window.__pres") if p.get("role") == "hote"][-1]["cle"]
    m.evaluate("h => { window.__presHote = h; }", hote)
    id_zoe = next(i for i, j in prof.evaluate("() => Object.entries(JSON.parse(sessionStorage.getItem('quizz-nsi:animer:piles-files')).joueurs)") if j["pseudo"] == "Zoé")
    trop_long = dict(attendu, bourre="x" * 200)   # plus de 600 octets, mais assez court pour l'enveloppe
    hors = json.loads(json.dumps(attendu)); hors["objets"]["main"] = "objet_inconnu"
    n = "00112233aabbccd"
    m.evaluate(FORGER, ["quizz-nsi:" + code, [
        ["av", {"id": "MOI", "av": trop_long, "n": n + "1", "q": 1765180000001}, True],
        ["av", {"id": "MOI", "av": hors, "n": n + "2", "q": 1765180000002}, True],
        ["av", {"id": id_zoe, "av": hors, "n": n + "3", "q": 9007199254740990}, True],   # au nom de Zoé, avec la clé de Mallory
        ["rep", {"id": "MOI", "b": 21, "q": 1765180000003}, False],
        ["rep", {"id": "MOI", "g": "danse", "q": 1765180000004}, False],
        ["rep", {"id": "MOI", "texte": "<img src=x onerror=alert(1)>XSSMARK", "q": 1765180000005}, False],
    ]])
    prof.wait_for_timeout(800)
    js = {j["pseudo"]: j for j in joueurs(prof)}
    assert js["Mallory"].get("av") is None, "un avatar forgé (trop long, hors catalogue) doit donner l'avatar de base"
    assert canon(js["Zoé"]["av"]) == canon(attendu), "l'avatar de Zoé a changé par un message forgé"
    assert "XSSMARK" not in prof.content() and "danse" not in prof.inner_text("#eleves")
    print("  forgés : avatar de plus de 600 octets, objet hors catalogue, avatar au nom d'un·e autre, phrase n° 21, geste inconnu, texte libre : ignorés")

    # T286 : Zoé change d'avatar dans la vraie planque, depuis le lobby, et revient par « Revenir à la séance »
    retour_zoe = Q + f"rejoindre.html?s={code}"
    attendre(a, "h => document.getElementById('changerAvatar').href === h", S + "eleve/?retour=" + urllib.parse.quote(retour_zoe, safe=""))
    assert a.get_attribute("#changerAvatar", "target") is None
    a.screenshot(path=os.path.join(SORTIE, "lobby-tel-avant-planque-390.png"), full_page=True)
    a.click("#changerAvatar")
    a.wait_for_url(S + "eleve/?retour=*")
    attendre(a, "() => !!document.querySelector('#onglet-loge')")
    a.click("#onglet-loge")
    sel = a.locator(".cc-loge-choix select").nth(1)
    choix = [o for o in sel.locator("option").evaluate_all("os => os.map(o => o.value)") if o != sel.input_value()][0]
    sel.select_option(choix)
    a.click("text=Porter cet avatar")
    a.wait_for_selector(".cc-retour-loge a.cc-retour-lien")
    a.click(".cc-retour-loge a.cc-retour-lien")
    a.wait_for_url(retour_zoe)
    attendre(a, "() => !!document.getElementById('lobbyTel')")
    porte = rpc(faux, "commun_reprise", p_jeton=jeton_zoe)["fiche"]["avatar"]
    attendu_planque = a.evaluate("d => Equipage.normaliser(d)", porte)
    attendre(prof, "c => { const s = JSON.parse(sessionStorage.getItem('quizz-nsi:animer:piles-files')); const z = Object.values(s.joueurs).find(j => j.pseudo === 'Zoé'); return !!z && !!z.av && Object.keys(c).every(k => JSON.stringify(z.av[k]) === JSON.stringify(c[k])); }",
             attendu_planque, temps=20000)
    assert len([j for j in joueurs(prof) if j["pseudo"] == "Zoé"]) == 1, "au retour, Zoé garde son identifiant (pas de second pseudo)"
    # le lobby du téléphone est complet au retour : le grand avatar (le nouveau, dessiné par le moteur) et les signes
    attendre(a, "() => !!document.querySelector('#lobbyTel .qz-signes') && !!document.querySelector('#lobbyTel .qz-av-lobby .eq')", temps=20000)
    a.screenshot(path=os.path.join(SORTIE, "lobby-tel-retour-planque-390.png"), full_page=True)
    a.set_viewport_size({"width": 320, "height": 700}); a.wait_for_timeout(300)
    sans_defilement(a, "retour de la planque 320")
    a.screenshot(path=os.path.join(SORTIE, "lobby-tel-retour-planque-320.png"), full_page=True)
    a.set_viewport_size({"width": 390, "height": 844})
    print("  planque depuis le lobby : « Changer mon avatar » (avec ?retour=), avatar porté, « Revenir à la séance » : le même élève, le nouvel avatar à l'écran")

    # l'avatar changé au lobby (dans « Ma planque », un autre onglet) : relu au retour, envoyé, pris par la page projetée
    av2 = json.loads(json.dumps(av)); av2["coiffure"] = "tresses_fibre"
    assert rpc(faux, "commun_porter", p_jeton=jeton_zoe, p_avatar=av2)["ok"]
    a.evaluate("() => document.dispatchEvent(new Event('visibilitychange'))")
    attendu2 = a.evaluate("d => Equipage.normaliser(d)", av2)
    attendre(prof, "c => { const s = JSON.parse(sessionStorage.getItem('quizz-nsi:animer:piles-files')); return Object.values(s.joueurs).some(j => j.pseudo === 'Zoé' && j.av && j.av.coiffure === c); }", "tresses_fibre")
    print("  lobby : l'avatar changé dans « Ma planque » est relu au retour et remplace l'ancien")

    # T286, le rejeu : l'espion rejoue la première enveloppe « av » de Zoé (son ancien avatar) et tous les signes déjà
    # passés ; la page projetée les ignore (numéro déjà vu ou plus petit) : l'ancien avatar ne revient pas, aucun avatar ne
    # reparle
    vus0 = espion.evaluate("window.__vus")
    ancien_av = next(v for v in vus0 if v.get("t") == "av")
    anciens_reps = [v for v in vus0 if v.get("t") == "rep"]
    prof.wait_for_timeout(5600)   # les bulles du premier passage sont parties, et le délai de chaque élève est passé
    assert prof.evaluate("() => document.querySelectorAll('#eleves .eq-bulle').length") == 0
    espion.evaluate("([canal, l]) => { const bc = new BroadcastChannel('faux:' + canal); for (const m of l) bc.postMessage({ k: 'b', event: 'm', payload: m }); }", ["quizz-nsi:" + code, [ancien_av] + anciens_reps])
    prof.wait_for_timeout(2500)
    assert prof.evaluate("() => document.querySelectorAll('#eleves .eq-bulle').length") == 0, "un signe rejoué fait reparler un avatar"
    js = {j["pseudo"]: j for j in joueurs(prof)}
    assert js["Zoé"]["av"]["coiffure"] == "tresses_fibre", "un avatar rejoué a remplacé l'avatar de Zoé"
    print(f"  rejeu : l'ancien avatar de Zoé et {len(anciens_reps)} enveloppes de signes rejoués par l'espion : ignorés")

    # « Commencer » : les avatars sont figés
    prof.click("#commencer")
    for _ in range(40):
        if "question" in prof.inner_text("#compteur"):
            break
        prof.click("#action"); prof.wait_for_timeout(120)
    av3 = json.loads(json.dumps(av2)); av3["coiffure"] = "rase"
    assert rpc(faux, "commun_porter", p_jeton=jeton_zoe, p_avatar=av3)["ok"]
    a.evaluate("() => document.dispatchEvent(new Event('visibilitychange'))")
    m.evaluate(FORGER, ["quizz-nsi:" + code, [["av", {"id": "MOI", "av": attendu, "n": n + "4", "q": 1765180000009}, True]]])
    attendre(a, "() => !!document.querySelector('button.option')")
    attendre(prof, "() => !document.getElementById('reponsesQ').hidden && document.querySelectorAll('#reponsesRangee .qz-buste').length === 3")
    prof.wait_for_timeout(600)
    js = {j["pseudo"]: j for j in joueurs(prof)}
    assert js["Zoé"]["av"]["coiffure"] == "tresses_fibre", "après « Commencer », l'avatar ne change plus"
    assert js["Mallory"].get("av") is None, "après « Commencer », un premier avatar déjà reçu ne change plus"
    assert not a.is_visible("#lobbyTel")
    a.screenshot(path=os.path.join(SORTIE, "question-tel-390.png"))
    a.click("button.option[data-choix='1']")
    attendre(prof, "() => document.querySelectorAll('#reponsesRangee .eq-fanion').length === 1")
    lab = prof.get_attribute("#reponsesRangee .qz-buste .qz-av-case >> nth=2", "aria-label")
    assert lab == "Zoé, a répondu", lab
    attendre(a, "() => !!document.querySelector('#monAvatar .eq-fanion')")
    prof.screenshot(path=os.path.join(SORTIE, "question-1440.png"))
    a.screenshot(path=os.path.join(SORTIE, "question-tel-repondu-390.png"))
    texte_q = prof.inner_text("#reponsesQ")
    assert "juste" not in texte_q.lower() and "faux" not in texte_q.lower()
    b.click("button.option[data-choix='2']")
    prof.click("#action")   # la correction
    attendre(prof, "() => document.getElementById('reponsesQ').hidden")
    attendre(a, "() => !!document.querySelector('.verdict, .v-titre')")
    print("  question : avatars figés, bustes « réfléchit » puis fanion « a répondu » (jamais juste ou faux), buste du téléphone")

    # le podium
    for _ in range(90):
        t = prof.inner_text("#action")
        prof.click("#action")
        if "Terminer" in t:
            break
        prof.wait_for_timeout(60)
    attendre(prof, "() => document.getElementById('podiumBoite').open && document.querySelectorAll('#podiumCorps .ap-place .eq').length >= 1")
    prof.wait_for_timeout(2000)
    prof.screenshot(path=os.path.join(SORTIE, "podium-1440.png"))
    attendre(a, "() => /Fin de la séance/.test(document.body.innerText)")
    a.screenshot(path=os.path.join(SORTIE, "fin-tel-390.png"), full_page=True)
    # la fin, avec un compte (Zoé n'a pas coché « C'est mon téléphone ») : les mots de « Ma planque » (T288, S8), et
    # « Me déconnecter » ; sans compte, rien. Rien de la séance ne reste sur l'appareil (T295).
    assert "Tu es connecté·e dans cet onglet seulement" in a.inner_text("#ecran") and "sur ce téléphone" not in a.inner_text(".qz-compte-fin")
    assert a.inner_text("#deconnecter").strip() == "Me déconnecter"
    attendre(b, "() => /Fin de la séance/.test(document.body.innerText)")
    assert not b.is_visible("#deconnecter") and "connecté·e dans" not in b.inner_text("#ecran"), "sans compte : rien à déconnecter"
    for p, nom in ((a, "Zoé"), (b, "Ixo")):
        reste = p.evaluate("() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter(k => /^quizz-nsi:(eleve|hist:)/.test(k))")
        assert reste == [], f"{nom} : rien de la séance ne reste sur l'appareil après la fin ({reste})"
    a.click("#deconnecter")
    attendre(a, "() => /tu es déconnecté·e/.test(document.getElementById('ecran').innerText)")
    assert a.evaluate("() => window.CompteCommun.qui()") is None, "après « Me déconnecter », plus de compte ouvert sur le téléphone"
    a.screenshot(path=os.path.join(SORTIE, "fin-deconnecte-390.png"), full_page=True)
    # rechargées, les deux pages montrent l'entrée, vide : ni pseudo, ni avatar, ni code de séance
    for p, nom in ((a, "Zoé"), (b, "Ixo")):
        p.reload()
        attendre(p, "() => !document.getElementById('entree').hidden && document.getElementById('jeu').hidden")
        p.wait_for_timeout(800)
        assert p.input_value("#champCode") == "" and p.input_value("#champPseudo") == "" and nom not in p.inner_text("body"), f"{nom} : la page rechargée après la fin ne montre rien de la séance"
    a.screenshot(path=os.path.join(SORTIE, "fin-recharge-390.png"), full_page=True)
    print("  fin : « Tu es connecté·e dans cet onglet seulement », puis « Me déconnecter » ferme la session (sans compte : rien) ; rien de la séance ne reste, rechargée la page montre l'entrée vide")
    print("  podium : les avatars font la fête sur leur marche ; la classe applaudit dessous")

    # l'espion : ni code, ni jeton, ni pseudo de compte dans le canal ; les avatars, chiffrés, de longueur constante
    vus = espion.evaluate("window.__vus")
    pres = espion.evaluate("window.__pres")
    tout = json.dumps(vus) + json.dumps(pres)
    for secret in (code_zoe, code_zoe.replace("-", ""), jeton_zoe, "jeton", "tresses_fibre", "afro_pixel"):
        assert secret not in tout, "dans le canal : " + secret
    avs = [v for v in vus if v.get("t") == "av"]
    assert avs and all(set(v) == {"t", "iv", "donnees"} and len(v["donnees"]) == 1046 for v in avs)
    assert all(set(p) <= {"id", "pseudo", "role", "cle", "presence_ref"} for p in pres if p.get("role") == "eleve"), "la présence ne change pas"
    print(f"  espion : {len(vus)} messages et {len(pres)} présences écoutés ; {len(avs)} avatars chiffrés (1046 caractères) ; aucun code, jeton ni description lisible")
    ctx.close()

    # ── 4. La panne du site ──
    ctx2 = contexte(nav, faux, sans_site=True, viewport={"width": 1440, "height": 900})
    p2 = ctx2.new_page(); surveiller(p2, "prof sans site")
    p2.goto(Q + "animer.html?cours=piles-files")
    attendre(p2, "() => /^[A-Z]{4}$/.test(document.getElementById('code').textContent.trim())")
    code2 = p2.inner_text("#code").strip()
    e = ctx2.new_page(); surveiller(e, "élève sans site"); e.set_viewport_size({"width": 390, "height": 844})
    e.goto(Q + f"rejoindre.html?s={code2}")
    attendre(e, "() => !document.getElementById('blocPseudo').hidden", temps=20000)
    assert "ne répond pas" in e.inner_text("#erreurPseudo")
    assert not e.is_visible("#avecCompte")
    e.fill("#champPseudo", "Soilihi"); e.click("#rejoindre")
    attendre(p2, "() => document.querySelectorAll('#eleves .ap-joueur img.qz-av-base').length === 1", temps=20000)
    attendre(p2, "() => /ne répond pas/.test(document.getElementById('phraseLobby').textContent)", temps=20000)
    assert "phrase toute faite" not in p2.inner_text("#phraseLobby"), "pendant la panne, le lobby ne promet ni geste ni phrase"
    p2.screenshot(path=os.path.join(SORTIE, "panne-lobby-1440.png"))
    e.screenshot(path=os.path.join(SORTIE, "panne-tel-390.png"), full_page=True)
    p2.click("#commencer")
    for _ in range(40):
        if "question" in p2.inner_text("#compteur"):
            break
        p2.click("#action"); p2.wait_for_timeout(120)
    attendre(e, "() => !!document.querySelector('button.option')")
    e.click("button.option[data-choix='1']")
    attendre(p2, "() => /Réponses : 1 \\/ 1/.test(document.getElementById('statutQ').textContent)")
    ctx2.close()
    print("  panne du site : entrée sans compte (le message le dit), avatar de base dessiné d'avance, question jouée")

    signe_avant_presence(nav, faux)

    # ── 5. Les rendus ──
    ctx3 = contexte(nav, faux)
    r = ctx3.new_page(); surveiller(r, "rendus")
    for t in ("light", "dark"):
        theme(r, t)
        for lg in (320, 390, 768, 1440):
            r.set_viewport_size({"width": lg, "height": 900})
            r.goto(Q + "rejoindre.html?s=ABCD")
            attendre(r, "() => !document.getElementById('blocCode').hidden")
            sans_defilement(r, f"entrée {lg} {t}")
            r.screenshot(path=os.path.join(SORTIE, f"rendu-entree-{lg}-{t}.png"), full_page=True)
            r.click("#sansCompte")
            attendre(r, "() => !!document.querySelector('#avatarBase .eq')")
            sans_defilement(r, f"entrée sans compte {lg} {t}")
            r.screenshot(path=os.path.join(SORTIE, f"rendu-entree-sans-{lg}-{t}.png"), full_page=True)
    ctx3.close()
    rendus_seance(nav, faux)
    print("  rendus : entrée (avec et sans compte), lobby, question et podium à 320, 390, 768 et 1440 px, clair et obscur")


# Sur le téléphone de Nour : la présence de la page projetée est retenue (réseau lent) jusqu'à ce que l'essai la lâche
# (window.__lacher), après ses messages ; le premier signe, tiré au hasard, est possible TIRAGE ms après cette présence
# (valeur fixée du tirage).
RETARD_PRESENCE = """(() => {
  window.__presenceHote = false; window.__lacher = false;
  const BC = window.BroadcastChannel;
  window.BroadcastChannel = class extends BC {
    get onmessage() { return super.onmessage; }
    set onmessage(f) {
      super.onmessage = e => {
        const d = e.data;
        const lacher = () => { if (!window.__lacher) return setTimeout(lacher, 100); f.call(this, e); window.__presenceHote = true; };
        if (d && d.k === 'p' && d.info && d.info.role === 'hote') lacher();
        else f.call(this, e);
      };
    }
  };
  const g = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = a => { if (a instanceof Uint32Array && a.length === 1) { a[0] = TIRAGE; return a; } return g(a); };
})();"""

# Les camarades de Nour : des présences d'élèves simulées (sans téléphone), renvoyées à chaque nouvelle présence.
CAMARADES = """([canal, n]) => {
  window.__reps = 0;
  window.__bc = new BroadcastChannel('faux:' + canal);
  const faux = [];
  for (let i = 0; i < n; i++) faux.push({ k: 'p', cle: 'faux' + i, info: { id: (i + 1).toString(16).padStart(16, '0'), pseudo: 'Camarade' + i, role: 'eleve' } });
  window.__bc.onmessage = ({ data }) => {
    if (data.k === 'b' && data.payload && data.payload.t === 'rep') window.__reps++;
    if (data.k === 'p' && !String(data.cle).startsWith('faux')) for (const f of faux) window.__bc.postMessage(f);
  };
  for (const f of faux) window.__bc.postMessage(f);
}"""

# Les phrases exactes du téléphone, une par état (js/rejoindre.js, majSignes et onPresence ; T335)
SIGNES_AVANT = "Tes signes attendent que l'écran de la classe soit prêt."
SIGNES_PARTI = "Tes signes attendent le retour de l'écran de la classe."
LOBBY_PARTI = ("L'écran de la classe n'est plus connecté. S'il revient, tu restes dans la séance. "
               "Si l'enseignant·e donne un nouveau code, quitte et entre-le.")
LOBBY_LA = "L'enseignant·e est là. Regarde l'écran : le cours va commencer."
SIGNE_POSSIBLE = "Tu peux faire un signe."
def attente_connue(qui, ms):
    quand = "dans quelques secondes" if ms <= 15000 else "dans moins d'une minute" if ms <= 60000 else "dans une minute ou deux"
    return f"Toute la classe se partage l'écran : ton {qui} signe sera possible {quand}."


def signe_avant_presence(nav, faux):
    """T330, S1 : un message de la page projetée (l'accusé « avok » d'un·e camarade) arrive avant sa présence : le lobby
    s'affiche (T295), puis la présence fixe l'heure du premier signe. Un bouton de signe actif doit toujours envoyer le
    signe : avant la correction, il restait actif pendant l'attente et le signe était ignoré, sans rien dire.
    T335 : la phrase du téléphone est vraie dans chaque état, une phrase exacte par état, à 5, 30 et 40 élèves (le premier
    signe tiré à 1,5 s, 17 s et 20 s : au-delà de 15 s, la phrase dit « dans moins d'une minute ») ; puis la page projetée
    s'en va."""
    for n, tirage in ((5, 1500), (30, 17000), (40, 20000)):
        un_essai_signe(nav, faux, n, tirage)


def un_essai_signe(nav, faux, n, tirage):
    ctx = contexte(nav, faux, viewport={"width": 1440, "height": 900})
    prof = ctx.new_page(); surveiller(prof, f"prof S1 {n}")
    prof.goto(Q + "animer.html?cours=piles-files")
    attendre(prof, "() => /^[A-Z]{4}$/.test(document.getElementById('code').textContent.trim())")
    code = prof.inner_text("#code").strip()
    espion = ctx.new_page(); espion.goto(Q + "index.html")
    espion.evaluate(CAMARADES, ["quizz-nsi:" + code, n - 1])
    c = ctx.new_page(); surveiller(c, f"Nour {n}"); c.set_viewport_size({"width": 320, "height": 700})
    c.add_init_script(RETARD_PRESENCE.replace("TIRAGE", str(tirage)))
    c.goto(Q + f"rejoindre.html?s={code}")
    sans_compte(c); c.fill("#champPseudo", "Nour"); c.click("#rejoindre")
    attendre(c, "() => /Connecté/.test(document.getElementById('connexion').textContent)")
    espion.evaluate("() => window.__bc.postMessage({ k: 'b', event: 'm', payload: { t: 'avok', n: ['0123456789abcdef'] } })")
    attendre(c, "() => !!document.querySelector('#lobbyTel .qz-signes button')")
    assert not c.evaluate("window.__presenceHote"), "l'essai veut le lobby avant la présence de la page projetée"
    c.wait_for_timeout(300)

    def info():
        return c.inner_text("#signeInfo")

    def essai(moment, phrase):
        # un bouton actif envoie le signe ; un bouton inactif le dit, par la phrase exacte de son état
        if c.is_enabled(".qz-gestes button >> nth=0"):
            k = espion.evaluate("window.__reps")
            c.click(".qz-gestes button >> nth=0")
            try:
                attendre(espion, "k => window.__reps > k", k, temps=3000)
            except Exception:
                raise AssertionError(f"{n} élèves, {moment} : le bouton de signe est actif (« {info()} »), mais le signe est ignoré")
            return True
        assert info() == phrase, f"{n} élèves, {moment} : « {info()} » au lieu de « {phrase} »"
        return False

    assert not essai("avant la présence de la page projetée", SIGNES_AVANT)
    assert c.inner_text("#attenteTexte") == LOBBY_LA
    if n == 30:
        c.screenshot(path=os.path.join(SORTIE, "signe-avant-presence-320.png"), full_page=True)
    c.evaluate("() => { window.__lacher = true; }")
    attendre(c, "() => window.__presenceHote")
    c.wait_for_timeout(150)
    assert c.evaluate("() => document.querySelectorAll('.qz-gestes button').length > 0")
    loin = tirage > 15000
    assert not essai("juste après la présence", attente_connue("premier", tirage))
    if n == 30:
        c.screenshot(path=os.path.join(SORTIE, "signe-attente-connue-320.png"), full_page=True)
    if loin:
        # la phrase suit l'attente par paliers : à 15 s de l'heure, « dans quelques secondes »
        attendre(c, "p => document.getElementById('signeInfo').textContent === p", attente_connue("premier", 15000), temps=tirage - 15000 + 3000)
        assert not c.is_enabled(".qz-gestes button >> nth=0")
    attendre(c, "() => !document.querySelector('.qz-gestes button').disabled", temps=tirage + 4000)
    assert info() == SIGNE_POSSIBLE, info()
    assert essai("à l'heure du premier signe", SIGNE_POSSIBLE), "le bouton revient et le signe part"
    # le suivant attend le rythme de la classe (n ÷ 0,5 s, 4 s au moins ; 80 s à 40 élèves) : une durée connue, dite
    # par paliers
    prochain = max(4000, n * 2000)
    c.wait_for_timeout(150)
    assert not essai("après un signe", "C'est parti. " + attente_connue("prochain", prochain))
    attendre(prof, "() => document.querySelectorAll('#eleves .ap-joueur').length >= 1")
    # la page projetée s'en va (onglet fermé) : le téléphone le dit, sans promettre de durée, et le bouton reste inactif
    prof.close()
    attendre(c, "p => document.getElementById('signeInfo').textContent === p", SIGNES_PARTI, temps=5000)
    assert c.inner_text("#attenteTexte") == LOBBY_PARTI, c.inner_text("#attenteTexte")
    if n == 30:
        c.screenshot(path=os.path.join(SORTIE, "signe-page-partie-320.png"), full_page=True)
    if n == 5:
        c.wait_for_timeout(prochain + 1000)  # même une fois l'attente du prochain signe écoulée
    else:
        c.wait_for_timeout(1000)
    assert not essai("page projetée partie", SIGNES_PARTI)
    assert c.inner_text("#attenteTexte") == LOBBY_PARTI
    ctx.close()
    print(f"  signes à {n} élèves (premier signe tiré à {tirage / 1000:g} s) : une phrase exacte par état, avant la présence, "
          "attente connue, signe possible, après un signe, page projetée partie ; le bouton revient à l'heure et le signe part")


def rendus_seance(nav, faux):
    """Une séance à 6 élèves (dont 2 sans compte), regardée à chaque largeur et dans chaque thème."""
    for t in ("light", "dark"):
        ctx = contexte(nav, faux, viewport={"width": 1440, "height": 900}, color_scheme=t)
        prof = ctx.new_page(); surveiller(prof, "prof rendus")
        prof.goto(Q + "animer.html?cours=piles-files")
        attendre(prof, "() => /^[A-Z]{4}$/.test(document.getElementById('code').textContent.trim())")
        code = prof.inner_text("#code").strip()
        tels = []
        for i, (nom, coiffure) in enumerate([("Anli", "tresses"), ("Maëlle", "boucles"), ("Kenji", "court"), ("Fatima", "chignon_antenne"), (None, None), (None, None)]):
            p = ctx.new_page(); surveiller(p, f"tel {i}"); p.set_viewport_size({"width": 390, "height": 844})
            p.goto(Q + f"rejoindre.html?s={code}")
            if nom:
                if not p.is_visible("#champMonCode"):
                    attendre(p, "() => !document.getElementById('avecCompte').hidden"); p.click("#avecCompte")
                c = rpc(faux, "commun_creer", p_pseudo=nom, p_garde_jours=1)
                d = c["fiche"]["avatar"]; d["coiffure"] = coiffure; d["teint"] = 1 + i * 2
                rpc(faux, "commun_porter", p_jeton=c["jeton"], p_avatar=d)
                p.fill("#champMonCode", c["code_affiche"])
            else:
                sans_compte(p); p.fill("#champPseudo", ["Ixo", "Soilihi"][i - 4])
            p.click("#rejoindre")
            try:
                # en cas d'échec, l'état du téléphone est dit (T295 : un accusé « avok » arrivé avant la présence laissait le
                # téléphone sur « Connexion… » ; corrigé dans js/rejoindre.js, hoteArrive)
                attendre(p, "() => !!document.getElementById('lobbyTel')")
            except Exception:
                p.screenshot(path=os.path.join(SORTIE, f"echec-rendus-tel-{i}-{t}.png"), full_page=True)
                print(f"  rendus : le téléphone {i} ({nom or 'sans compte'}) n'est pas au lobby : « {p.inner_text('body')[:300]} » ; erreurs : {erreurs[:5]}")
                raise
            tels.append(p)
        attendre(prof, "() => document.querySelectorAll('#eleves .ap-joueur .eq').length === 6")
        tels[0].set_viewport_size({"width": 320, "height": 700})
        for lg in (320, 768, 1440):
            prof.set_viewport_size({"width": lg, "height": 900}); prof.wait_for_timeout(200)
            sans_defilement(prof, f"lobby {lg} {t}")
            prof.screenshot(path=os.path.join(SORTIE, f"rendu-lobby-{lg}-{t}.png"), full_page=True)
        tels[0].wait_for_timeout(200)
        sans_defilement(tels[0], f"lobby téléphone 320 {t}")
        tels[0].screenshot(path=os.path.join(SORTIE, f"rendu-lobby-tel-320-{t}.png"), full_page=True)
        # après un signe : le bouton attend, la phrase le dit (sans compte à rebours)
        tels[0].click(".qz-gestes button >> nth=0")
        attendre(tels[0], "() => /prochain signe sera possible/.test(document.getElementById('signeInfo').textContent)")
        sans_defilement(tels[0], f"lobby téléphone 320 après un signe {t}")
        tels[0].screenshot(path=os.path.join(SORTIE, f"rendu-lobby-tel-signe-320-{t}.png"), full_page=True)
        prof.set_viewport_size({"width": 1440, "height": 900})
        prof.click("#commencer")
        for _ in range(40):
            if "question" in prof.inner_text("#compteur"):
                break
            prof.click("#action"); prof.wait_for_timeout(120)
        for i, p in enumerate(tels[:4]):
            attendre(p, "() => !!document.querySelector('button.option')")
            p.click(f"button.option[data-choix='{[1, 1, 0, 2][i]}']")
        attendre(prof, "() => document.querySelectorAll('#reponsesRangee .eq-fanion').length === 4")
        for lg in (320, 768, 1440):
            prof.set_viewport_size({"width": lg, "height": 900}); prof.wait_for_timeout(200)
            sans_defilement(prof, f"question {lg} {t}")
            prof.screenshot(path=os.path.join(SORTIE, f"rendu-question-{lg}-{t}.png"), full_page=True)
        sans_defilement(tels[0], f"question téléphone 320 {t}")
        tels[0].screenshot(path=os.path.join(SORTIE, f"rendu-question-tel-320-{t}.png"))
        prof.set_viewport_size({"width": 1440, "height": 900})
        prof.click("#action")
        attendre(tels[0], "() => !!document.querySelector('.verdict')")
        tels[0].screenshot(path=os.path.join(SORTIE, f"rendu-correction-tel-320-{t}.png"))
        for lg in (320, 768, 1440):
            prof.set_viewport_size({"width": lg, "height": 900}); prof.wait_for_timeout(200)
            prof.evaluate("() => document.getElementById('podiumBoite').close()")
            prof.evaluate("() => document.getElementById('btnPodium').click()")
            attendre(prof, "() => document.getElementById('podiumBoite').open")
            prof.wait_for_timeout(1800)
            # les avatars des ex æquo tiennent dans leur marche
            assert prof.evaluate("() => [...document.querySelectorAll('.qz-podium-avatars')].every(z => z.scrollWidth <= z.parentElement.clientWidth + 1)"), f"podium {lg} : avatars qui débordent"
            prof.screenshot(path=os.path.join(SORTIE, f"rendu-podium-{lg}-{t}.png"))
        ctx.close()


if __name__ == "__main__":
    main()
