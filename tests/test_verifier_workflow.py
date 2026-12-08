#!/usr/bin/env python3
"""QuizzNSI : le workflow .github/workflows/verifier.yml reste du YAML lisible (T286).

Le 8/12, un « : » dans le nom d'une étape (sans guillemets) a rendu le fichier illisible : GitHub n'a plus lancé aucun
contrôle, sans rien dire. Chaque valeur simple qui contient « : » ou « # » doit donc être entre guillemets ; si PyYAML est
installé, le fichier entier est aussi relu par un vrai analyseur.
Lancement : python3 -I -m unittest discover -s tests -p "test_v*.py"
"""
import os
import re
import unittest

RACINE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
FICHIER = os.path.join(RACINE, ".github", "workflows", "verifier.yml")


class Workflow(unittest.TestCase):
    def test_valeurs_simples(self):
        fautes = []
        for i, ligne in enumerate(open(FICHIER, encoding="utf-8"), 1):
            m = re.match(r"^\s*(?:- )?[A-Za-z_-]+: (.+)$", ligne.rstrip("\n"))
            if not m:
                continue
            v = m.group(1).split(" #")[0].strip()
            if v[:1] in "\"'|>[{" or v.startswith("${{"):
                continue
            if ": " in v or v.endswith(":"):
                fautes.append(f"ligne {i} : {v[:60]}")
        self.assertEqual(fautes, [], "valeurs à mettre entre guillemets : " + " ; ".join(fautes))

    def test_analyseur(self):
        try:
            import yaml
        except ImportError:
            self.skipTest("PyYAML absent")
        d = yaml.safe_load(open(FICHIER, encoding="utf-8"))
        etapes = d["jobs"]["verifier"]["steps"]
        self.assertTrue(len(etapes) >= 10)
        self.assertTrue(all(isinstance(e.get("name", ""), str) for e in etapes))


if __name__ == "__main__":
    unittest.main()
