#!/usr/bin/env python3
"""
Importa uma FOLHA com várias peças (feita no app do Gemini) de uma vez.
Acha cada peça na imagem, ordena por linha (esquerda -> direita, de cima para baixo),
recorta, tira o fundo e salva com o id da peça na ordem do catálogo.

  python3 tools/importar_folha.py folha_rodas.jpg rodas
  python3 tools/importar_folha.py folha.jpg motor --ids liquidificador,cortador,fusca,opala,v8,jato
  python3 tools/importar_folha.py folha.jpg motor --pular 4      # ignora a 4ª peça (repetida)
  python3 tools/importar_folha.py folha.jpg motor --mostrar       # só lista o que encontrou
"""
import argparse
import collections
import io
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gerar_imagens import OUT_DIR, PECAS, tirar_fundo  # noqa: E402


def achar_pecas(img, limiar=225, reducao=2, dilatar=1, min_area=800):
    """Retorna caixas (x0,y0,x1,y1) de cada objeto não-branco da imagem."""
    from PIL import Image  # noqa: F401
    W, H = img.size
    sm = img.resize((max(1, W // reducao), max(1, H // reducao)))
    w, h = sm.size
    px = sm.load()
    m = [[1 if min(px[x, y]) < limiar else 0 for x in range(w)] for y in range(h)]
    d = [[0] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if m[y][x]:
                for yy in range(max(0, y - dilatar), min(h, y + dilatar + 1)):
                    row = d[yy]
                    for xx in range(max(0, x - dilatar), min(w, x + dilatar + 1)):
                        row[xx] = 1
    seen = [[0] * w for _ in range(h)]
    caixas = []
    for y in range(h):
        for x in range(w):
            if d[y][x] and not seen[y][x]:
                q = collections.deque([(x, y)])
                seen[y][x] = 1
                x0 = x1 = x
                y0 = y1 = y
                n = 0
                while q:
                    cx, cy = q.popleft()
                    n += 1
                    x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and d[ny][nx] and not seen[ny][nx]:
                            seen[ny][nx] = 1
                            q.append((nx, ny))
                if n >= min_area:
                    caixas.append([x0 * reducao, y0 * reducao, (x1 + 1) * reducao, (y1 + 1) * reducao])
    # ordena em linhas: agrupa por sobreposição vertical
    caixas.sort(key=lambda b: (b[1] + b[3]) / 2)
    linhas = []
    for b in caixas:
        cy = (b[1] + b[3]) / 2
        for ln in linhas:
            if ln["y0"] <= cy <= ln["y1"]:
                ln["itens"].append(b)
                break
        else:
            linhas.append({"y0": b[1], "y1": b[3], "itens": [b]})
    out = []
    for ln in linhas:
        out += sorted(ln["itens"], key=lambda b: b[0])
    return out


def abrir_furos(png_bytes, limiar=228, area_min=0.0):
    """Deixa transparente o branco preso dentro da peça (vãos entre raios, janelas).
    area_min: só abre regiões brancas maiores que essa fração da imagem (protege reflexos)."""
    from PIL import Image, ImageChops, ImageFilter
    img = Image.open(io.BytesIO(png_bytes)).convert("RGBA")
    W, H = img.size
    px = img.load()
    branco = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            r, g, b, al = px[x, y]
            branco[y][x] = al > 0 and r > limiar and g > limiar and b > limiar and max(r, g, b) - min(r, g, b) < 18
    mask = Image.new("L", img.size, 255)
    mp = mask.load()
    visto = [[False] * W for _ in range(H)]
    minimo = area_min * W * H
    for y in range(H):
        for x in range(W):
            if branco[y][x] and not visto[y][x]:
                q = collections.deque([(x, y)])
                visto[y][x] = True
                regiao = []
                while q:
                    cx, cy = q.popleft()
                    regiao.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < W and 0 <= ny < H and branco[ny][nx] and not visto[ny][nx]:
                            visto[ny][nx] = True
                            q.append((nx, ny))
                if len(regiao) >= minimo:
                    for cx, cy in regiao:
                        mp[cx, cy] = 0
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    img.putalpha(ImageChops.multiply(img.getchannel("A"), mask))
    out = io.BytesIO()
    img.save(out, "PNG", optimize=True)
    return out.getvalue()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("arquivo")
    ap.add_argument("categoria", help="motor, rodas, chassi, vidros, design ou outra pasta (ex.: obstaculos, com --ids)")
    ap.add_argument("--ids", help="ids na ordem das peças da folha (padrão: ordem do catálogo)")
    ap.add_argument("--pular", default="", help="posições a ignorar, ex.: 4 ou 4,7 (começa em 1)")
    ap.add_argument("--furos", default="", help="ids que têm buracos (ex.: raios de roda): o branco de dentro também vira transparente")
    ap.add_argument("--limiar-furos", dest="limiar_furos", type=int, default=228)
    ap.add_argument("--area-furos", dest="area_furos", type=float, default=0.0)
    ap.add_argument("--espelhar", default="", help="ids para virar horizontalmente (ex.: frente virada para o lado errado)")
    ap.add_argument("--molduras", action="store_true", help="a folha tem quadros com borda: recorta por dentro de cada quadro")
    ap.add_argument("--grade", help="divide a folha em grade COLxLIN (ex.: 4x2) em vez de detectar as peças")
    ap.add_argument("--mostrar", action="store_true", help="só mostra as peças encontradas")
    a = ap.parse_args()
    from PIL import Image
    img = Image.open(a.arquivo).convert("RGB")
    if a.grade:
        nc, nl = (int(v) for v in a.grade.lower().split("x"))
        cw, ch = img.width / nc, img.height / nl
        caixas = [[int(c * cw) + 4, int(l * ch) + 4, int((c + 1) * cw) - 4, int((l + 1) * ch) - 4] for l in range(nl) for c in range(nc)]
    else:
        caixas = achar_pecas(img)
    if a.molduras:  # fica só com os quadros (descarta o que está dentro deles)
        caixas = [b for b in caixas if not any(o is not b and o[0] <= b[0] and o[1] <= b[1] and o[2] >= b[2] and o[3] >= b[3] for o in caixas)]
    pular = {int(p) for p in a.pular.split(",") if p.strip()}
    print(f"{len(caixas)} peça(s) encontrada(s):")
    for i, b in enumerate(caixas, 1):
        print(f"  {i}: x={b[0]}..{b[2]} y={b[1]}..{b[3]}" + ("  (pulada)" if i in pular else ""))
    if a.mostrar:
        return
    caixas = [b for i, b in enumerate(caixas, 1) if i not in pular]
    if not a.ids and a.categoria not in PECAS:
        sys.exit("para a categoria '%s' informe os nomes com --ids" % a.categoria)
    ids = a.ids.split(",") if a.ids else list(PECAS[a.categoria])
    if len(caixas) != len(ids):
        print(f"\nATENÇÃO: achei {len(caixas)} peças mas a categoria tem {len(ids)}. Use --pular ou --ids.")
    for b, pid in zip(caixas, ids):
        if a.molduras or a.grade:
            m = -10 if a.molduras else 0  # entra 10 px para dentro da borda do quadro
        else:
            m = 8
        crop = img.crop((max(0, b[0] - m), max(0, b[1] - m), min(img.width, b[2] + m), min(img.height, b[3] + m)))
        borda = Image.new("RGB", (crop.width + 16, crop.height + 16), (255, 255, 255))
        borda.paste(crop, (8, 8))
        buf = io.BytesIO()
        borda.save(buf, "PNG")
        pasta = OUT_DIR if a.categoria in PECAS else os.path.join(os.path.dirname(OUT_DIR), a.categoria)
        destino = os.path.join(pasta, a.categoria, pid + ".png") if a.categoria in PECAS else os.path.join(pasta, pid + ".png")
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        dados = tirar_fundo(buf.getvalue())
        if pid in a.furos.split(","):
            dados = abrir_furos(dados, a.limiar_furos, a.area_furos)
        if pid in a.espelhar.split(","):
            im2 = Image.open(io.BytesIO(dados)).transpose(Image.FLIP_LEFT_RIGHT)
            o = io.BytesIO()
            im2.save(o, "PNG", optimize=True)
            dados = o.getvalue()
        with open(destino, "wb") as f:
            f.write(dados)
        print("  salvo:", os.path.relpath(destino))


if __name__ == "__main__":
    main()
