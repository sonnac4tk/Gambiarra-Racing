#!/usr/bin/env python3
"""
Importa uma imagem feita no app do Gemini para o jogo: recorta (opcional), tira o fundo branco
e salva em app/src/main/assets/www/img/pecas/<categoria>/<id>.png.

  python3 tools/importar_imagem.py foto.jpg motor v8
  python3 tools/importar_imagem.py folha.jpg motor v8 --recorte 400,284,668,528   # x0,y0,x1,y1
"""
import argparse
import io
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gerar_imagens import OUT_DIR, PECAS, tirar_fundo  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("arquivo")
    ap.add_argument("categoria", choices=list(PECAS))
    ap.add_argument("id")
    ap.add_argument("--recorte", help="x0,y0,x1,y1 em pixels da imagem original")
    a = ap.parse_args()
    if a.id not in PECAS[a.categoria]:
        sys.exit(f"id desconhecido: {a.id}. Opções: {', '.join(PECAS[a.categoria])}")
    from PIL import Image
    img = Image.open(a.arquivo).convert("RGB")
    if a.recorte:
        x0, y0, x1, y1 = (int(v) for v in a.recorte.split(","))
        img = img.crop((x0, y0, x1, y1))
    # margem branca para o "balde de tinta" alcançar todo o fundo
    borda = Image.new("RGB", (img.width + 16, img.height + 16), (255, 255, 255))
    borda.paste(img, (8, 8))
    buf = io.BytesIO()
    borda.save(buf, "PNG")
    destino = os.path.join(OUT_DIR, a.categoria, a.id + ".png")
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    with open(destino, "wb") as f:
        f.write(tirar_fundo(buf.getvalue()))
    print("salvo:", os.path.relpath(destino))


if __name__ == "__main__":
    main()
