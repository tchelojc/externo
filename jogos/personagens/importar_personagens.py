"""Copia os personagens do pacote "Blocky Characters" (Kenney, CC0) para jogos/presidente/personagens/.
1. Baixe o zip em https://kenney.nl/assets/blocky-characters
2. python importar_personagens.py caminho/do/pacote.zip
"""
import sys, zipfile
from pathlib import Path

destino = Path(__file__).resolve().parent / "jogos" / "presidente" / "personagens"
with zipfile.ZipFile(sys.argv[1]) as z:
    modelos = [n for n in z.namelist() if n.lower().endswith(".glb") and "character-" in n.lower()]
    if not modelos:
        sys.exit("Não achei arquivos .glb de personagem neste zip.")
    base = modelos[0].rsplit("/", 1)[0] + "/"
    total = 0
    for nome in z.namelist():
        if nome.startswith(base) and not nome.endswith("/") and ".." not in nome:
            alvo = destino / nome[len(base):]
            alvo.parent.mkdir(parents=True, exist_ok=True)
            alvo.write_bytes(z.read(nome))
            total += 1
print(total, "arquivos copiados para", destino)
