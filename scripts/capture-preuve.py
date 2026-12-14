"""Transforme une preuve texte (docs/preuves-tests/sec-XX-rouge.txt ou -vert.txt) en image
style terminal, pour le rapport et les slides — Dia (issue #19).

Usage :  python scripts/capture-preuve.py docs/preuves-tests/sec-03-rouge.txt
Résultat : docs/preuves-tests/sec-03-rouge.png
Nécessite Python 3 et Pillow (pip install pillow).
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FOND = (30, 30, 30)
TEXTE = (220, 220, 220)
GRIS = (140, 140, 140)
ROUGE = (241, 76, 76)
VERT = (35, 209, 139)
JAUNE = (229, 229, 16)

POLICES = ["C:/Windows/Fonts/consola.ttf", "C:/Windows/Fonts/CascadiaMono.ttf",
           "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", "/System/Library/Fonts/Menlo.ttc"]


SYMBOLES = ["C:/Windows/Fonts/seguisym.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/System/Library/Fonts/Apple Symbols.ttf"]


def police(taille, chemins=POLICES):
    for chemin in chemins:
        if Path(chemin).exists():
            return ImageFont.truetype(chemin, taille)
    return ImageFont.load_default()


def couleur(ligne):
    if ligne.startswith("✓") or "VERT" in ligne:
        return VERT
    if ligne.startswith("✕") or "ROUGE" in ligne:
        return ROUGE
    if ligne.strip().startswith("→"):
        return JAUNE
    if ligne.startswith(("Date", "Branche", "Commit", "Tag", "Commande", "=")):
        return GRIS
    return TEXTE


def main(source):
    source = Path(source)
    lignes = source.read_text(encoding="utf-8").rstrip().splitlines()
    f = police(16)
    hauteur_ligne = 22
    marge = 20
    largeur = max(int(f.getlength(l)) for l in lignes) + 2 * marge
    hauteur = len(lignes) * hauteur_ligne + 2 * marge + 28

    image = Image.new("RGB", (max(largeur, 700), hauteur), FOND)
    dessin = ImageDraw.Draw(image)
    # Barre de titre façon fenêtre de terminal
    dessin.rectangle([0, 0, image.width, 28], fill=(50, 50, 50))
    for i, c in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        dessin.ellipse([12 + i * 20, 8, 24 + i * 20, 20], fill=c)
    dessin.text((90, 5), f"Terminal — npm test — {source.stem}", font=police(13), fill=GRIS)

    symboles = police(16, SYMBOLES)
    y = 28 + marge
    for ligne in lignes:
        if ligne[:1] in ("✓", "✕"):
            # Consolas n'a pas ces caractères : on les dessine avec une police de symboles.
            dessin.text((marge, y), ligne[0], font=symboles, fill=couleur(ligne))
            dessin.text((marge + f.getlength(" "), y), ligne[1:], font=f, fill=couleur(ligne))
        else:
            dessin.text((marge, y), ligne, font=f, fill=couleur(ligne))
        y += hauteur_ligne

    sortie = source.with_suffix(".png")
    image.save(sortie)
    print(f"Image enregistrée : {sortie}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
