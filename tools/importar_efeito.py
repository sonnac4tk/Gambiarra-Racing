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
    """Índices de linhas (eixo='y') ou colunas (eixo='x') que são bordas cinzas de quadro:
    uma linha fina clara com escuro dos dois lados."""
    px = img.load()
    W, H = img.size
    n, m = (H, W) if eixo == "y" else (W, H)

    def lum(i, j):
        if i < 0 or i >= n:
            return 0
        r, g, b = px[j, i] if eixo == "y" else px[i, j]
        return max(r, g, b)

    res = []
    for i in range(n):
        cont = 0
        for j in range(0, m, 2):
            r, g, b = px[j, i] if eixo == "y" else px[i, j]
            v = max(r, g, b)
            if 30 <= v <= 220 and v - min(r, g, b) < 25 and (lum(i - 5, j) < v - 25 or lum(i + 5, j) < v - 25):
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


def tirar_preto(cel, tamanho=256, kmax=1.6, sem_cinza=False):
    from PIL import Image
    cel = cel.convert("RGB")
    out = Image.new("RGBA", cel.size)
    src, dst = cel.load(), out.load()
    for y in range(cel.height):
        for x in range(cel.width):
            r, g, b = src[x, y]
            m = max(r, g, b)
            a = min(255, int(max(0, m - 12) * 1.7))
            if sem_cinza and m - min(r, g, b) < 40:
                a = 0  # apaga o que é cinza (canos, peças) e deixa só o fogo colorido
            if a <= 0:
                dst[x, y] = (0, 0, 0, 0)
            else:
                k = min(255 / max(m, 1), kmax)  # clareia um pouco, mas fumaça continua escura
                dst[x, y] = (min(255, int(r * k)), min(255, int(g * k)), min(255, int(b * k)), a)
    # suaviza as bordas do quadro (fumaça grande não fica com corte reto)
    W, H = out.size
    borda = max(4, int(min(W, H) * 0.12))
    px = out.load()
    for y in range(H):
        for x in range(W):
            d = min(x, y, W - 1 - x, H - 1 - y)
            if d < borda:
                r, g, b, al = px[x, y]
                px[x, y] = (r, g, b, int(al * (d / borda)))
    if max(out.size) > tamanho:
        out.thumbnail((tamanho, tamanho), Image.LANCZOS)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("arquivo")
    ap.add_argument("nome", help="ex.: explosao, fumaca, faisca, fogo, poeira")
    ap.add_argument("--cortar-baixo", dest="cortar_baixo", type=float, default=0.0, help="fração de baixo de cada quadro a descartar (ex.: 0.15)")
    ap.add_argument("--clarear", type=float, default=1.6, help="quanto clarear a cor (1 = mantém escuro, bom para fumaça)")
    ap.add_argument("--sem-cinza", dest="sem_cinza", action="store_true", help="apaga partes cinzas (ex.: o cano desenhado junto do fogo)")
    ap.add_argument("--espelhar", action="store_true", help="vira os quadros na horizontal")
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
        ys = segmentos(gy, img.height)
        if ys:
            maior = max(b - a for a, b in ys)
            ys = [(a, b) for a, b in ys if b - a > 0.6 * maior]
        if not ys:
            sys.exit("não achei as linhas dos quadros; use --grade COLxLIN")
        caixas = [(x0, y0, x1, y1) for (y0, y1) in ys for (x0, x1) in xs]
    os.makedirs(OUT, exist_ok=True)
    for i, b in enumerate(caixas, 1):
        x0, y0, x1, y1 = b
        y1 = int(y1 - (y1 - y0) * a.cortar_baixo)
        q = tirar_preto(img.crop((x0, y0, x1, y1)), kmax=a.clarear, sem_cinza=a.sem_cinza)
        if a.espelhar:
            q = q.transpose(Image.FLIP_LEFT_RIGHT)
        destino = os.path.join(OUT, f"{a.nome}_{i}.png")
        q.save(destino, optimize=True)
        print("salvo:", os.path.relpath(destino, ROOT), q.size)


if __name__ == "__main__":
    main()
