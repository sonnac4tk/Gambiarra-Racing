#!/usr/bin/env python3
"""
Importa uma folha de animação de EFEITO (fundo preto) feita no Gemini.
Acha os quadros (pelas bordas cinzas ou por grade), tira o fundo preto
(a parte escura vira transparente) e salva img/efeitos/<nome>_1.png, _2.png...

  python3 tools/importar_efeito.py folha.jpg explosao
  python3 tools/importar_efeito.py folha.jpg fumaca --grade 4x2
"""
import argparse
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "app", "src", "main", "assets", "www", "img", "efeitos")


def linhas_de_borda(img, eixo):
    """Índices de linhas (eixo='y') ou colunas (eixo='x') que são bordas cinzas de quadro."""
    px = img.load()
    W, H = img.size
    n, m = (H, W) if eixo == "y" else (W, H)
    res = []
    for i in range(n):
        cont = 0
        for j in range(0, m, 2):
            r, g, b = px[j, i] if eixo == "y" else px[i, j]
            if 30 <= max(r, g, b) <= 200 and max(r, g, b) - min(r, g, b) < 25:
                cont += 1
        if cont > (m / 2) * 0.35:
            res.append(i)
    return res


def grupos(idx):
    g = []
    for i in idx:
        if g and i - g[-1][1] <= 3:
            g[-1][1] = i
        else:
            g.append([i, i])
    return g


def segmentos(bordas, total):
    """Entre bordas consecutivas, pega os trechos 'de dentro' dos quadros."""
    segs = []
    for a, b in zip(bordas, bordas[1:]):
        if b[0] - a[1] > 40:
            segs.append((a[1] + 4, b[0] - 4))
    return segs


def tirar_preto(cel, tamanho=256):
    from PIL import Image
    cel = cel.convert("RGB")
    out = Image.new("RGBA", cel.size)
    src, dst = cel.load(), out.load()
    for y in range(cel.height):
        for x in range(cel.width):
            r, g, b = src[x, y]
            m = max(r, g, b)
            a = min(255, int(max(0, m - 12) * 1.7))
            if a <= 0:
                dst[x, y] = (0, 0, 0, 0)
            else:
                k = min(255 / max(m, 1), 1.6)  # clareia um pouco, mas fumaça continua escura
                dst[x, y] = (min(255, int(r * k)), min(255, int(g * k)), min(255, int(b * k)), a)
    if max(out.size) > tamanho:
        out.thumbnail((tamanho, tamanho), Image.LANCZOS)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("arquivo")
    ap.add_argument("nome", help="ex.: explosao, fumaca, faisca, fogo, poeira")
    ap.add_argument("--grade", help="COLxLIN se a folha não tiver bordas nos quadros")
    a = ap.parse_args()
    from PIL import Image
    img = Image.open(a.arquivo).convert("RGB")
    if a.grade:
        nc, nl = (int(v) for v in a.grade.lower().split("x"))
        cw, ch = img.width / nc, img.height / nl
        caixas = [(int(c * cw) + 6, int(l * ch) + 6, int((c + 1) * cw) - 6, int((l + 1) * ch) - 6) for l in range(nl) for c in range(nc)]
    else:
        gx = grupos(linhas_de_borda(img, "x"))
        gy = grupos(linhas_de_borda(img, "y"))
        xs = segmentos(gx, img.width)
        if xs:
            maior = max(b - a for a, b in xs)
            xs = [(a, b) for a, b in xs if b - a > 0.6 * maior]
        if not xs:
            sys.exit("não achei as bordas dos quadros; use --grade COLxLIN")
        lado = sorted(b - a for a, b in xs)[len(xs) // 2]
        # linhas: pares de bordas com altura parecida com a largura dos quadros (quadros quadrados)
        ys, fim = [], -1
        for i, ga in enumerate(gy):
            if ga[0] <= fim:
                continue
            for gb in gy[i + 1:]:
                alt = gb[0] - ga[1]
                if 0.85 * lado <= alt <= 1.15 * lado:
                    ys.append((ga[1] + 4, gb[0] - 4))
                    fim = gb[1]
                    break
        if not ys:
            sys.exit("não achei as linhas dos quadros; use --grade COLxLIN")
        caixas = [(x0, y0, x1, y1) for (y0, y1) in ys for (x0, x1) in xs]
    os.makedirs(OUT, exist_ok=True)
    for i, b in enumerate(caixas, 1):
        q = tirar_preto(img.crop(b))
        destino = os.path.join(OUT, f"{a.nome}_{i}.png")
        q.save(destino, optimize=True)
        print("salvo:", os.path.relpath(destino, ROOT), q.size)


if __name__ == "__main__":
    main()
