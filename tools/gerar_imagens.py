#!/usr/bin/env python3
"""
Gambiarra Racing - gera as imagens das peças com o Gemini (Nano Banana).

Uso:
  GEMINI_API_KEY=... python3 tools/gerar_imagens.py                 # gera as que faltam
  GEMINI_API_KEY=... python3 tools/gerar_imagens.py --cat motor      # só uma categoria
  GEMINI_API_KEY=... python3 tools/gerar_imagens.py --id v8 --refazer  # refaz uma peça
  python3 tools/gerar_imagens.py --so-prompts                        # só escreve os prompts (para colar no app do Gemini)

As imagens vão para app/src/main/assets/www/img/pecas/<categoria>/<id>.png
(PNG com fundo transparente, lado maior 512 px). O jogo usa a imagem automaticamente quando ela existe.

Sem dependências além do Pillow (pip install pillow).
"""
import argparse
import base64
import io
import json
import os
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "app", "src", "main", "assets", "www", "img", "pecas")
PROMPTS_MD = os.path.join(ROOT, "tools", "prompts-pecas.md")

# Modelos tentados em ordem (o primeiro que responder é usado). Pode trocar com --modelo.
MODELOS = ["gemini-3.1-flash-image", "gemini-3.1-flash-image-preview", "gemini-3-pro-image-preview", "gemini-2.5-flash-image"]

# Estilo comum: foto realista de produto, peça de ferro-velho improvisada, fundo branco liso.
ESTILO = (
    "2D game sprite for a side-scrolling mobile racing game, realistic painted style with detailed textures "
    "(scratched metal, rust, worn rubber, dirt, grease), orthographic side view with no perspective, "
    "single object only, entire object visible and centered, plain flat white background (#FFFFFF), "
    "no ground, no shadow, no text, no logos, no watermark, no people. "
    "Brazilian junkyard DIY 'gambiarra' look: improvised, repaired with zip ties, silver duct tape, wire and mismatched bolts."
)

# Enquadramento por categoria: tudo de lado, para encaixar no carro dentro da corrida.
ENQUADRAMENTO = {
    "motor": "Perfect side view of the engine (as seen from the side of the car), engine front pointing right.",
    "rodas": "Perfect side view of the wheel and tire, perfectly circular, looking straight at the hub.",
    "chassi": "Perfect side profile of the vehicle body facing right, with empty wheel arches (no wheels), no engine visible.",
    "vidros": "Perfect side view of a car side window / windshield piece, as a separate part.",
    "design": "Perfect side view of a loose old car door panel showing this paint finish.",
}

# Descrição de cada peça (os ids batem com js/data.js).
PECAS = {
    "motor": {
        "liquidificador": "A kitchen blender motor base repurposed as a car engine: plastic blender base with the glass jar still attached, a rubber belt and a small pulley bolted on, wires taped together.",
        "cortador": "A small red single-cylinder lawn mower engine with pull-start cord, recoil cover, little muffler, mounted on a crude welded steel plate.",
        "fusca": "A classic air-cooled flat-four boxer engine from an old Volkswagen Beetle, gray cooling shroud, round air filter, dusty and oily, some hoses patched with tape.",
        "opala": "A big old inline six-cylinder engine painted blue (Brazilian 1970s Chevrolet style), chrome valve cover partly rusted, carburetor with round air filter.",
        "v8": "A huge V8 engine rescued from a junkyard: chrome blower supercharger on top, belt drive, exhaust headers, mismatched spark plug wires, rust spots and grease.",
        "jato": "A small aircraft jet turbine engine improvised for a car: cylindrical polished metal turbine with intake fan blades visible, mounted on a welded rusty frame with hose clamps and duct tape.",
    },
    "rodas": {
        "carrinho": "A small wheelbarrow wheel: thin black pneumatic tire on a red painted steel rim with spokes, a little rusty.",
        "careca": "A completely bald worn-out car tire with no tread left, on a plain gray steel rim, cracks on the sidewall.",
        "pneufusca": "A classic Volkswagen Beetle tire with white sidewall stripe and a shiny domed chrome hubcap.",
        "offroad": "An aggressive knobby off-road tire on a black steel wheel, with several visible rubber patches and a vulcanized repair, mud stuck in the tread.",
        "trator": "A big tractor rear tire with deep chevron lugs on a yellow steel rim, dirty with dry soil.",
        "monstro": "A gigantic monster-truck tire with huge tread blocks on a red rim, slightly worn.",
    },
    "chassi": {
        "rolima": "A homemade wooden soapbox cart (Brazilian 'carrinho de rolimã'): planks of wood nailed together, a seat made of a crate, a rope for steering.",
        "fuscacarcaca": "The rusty body shell of an old Volkswagen Beetle, faded paint, dents, primer patches, no wheels.",
        "kombi": "The body of an old Volkswagen Kombi van (Type 2 bus), two-tone faded white and blue, rust bubbles, dents, no wheels.",
        "jipe": "The body of an old military jeep in olive drab green, open top with a simple roll bar, bullet-like dents, no wheels.",
        "gaiola": "A homemade tubular space-frame buggy chassis welded from steel pipes, visible welds and paint drips, a bucket seat, no wheels.",
        "blindado": "The heavy armored body of an old armored cash-transport truck, thick steel plates with rivets, small reinforced windows, scratched dark gray paint, no wheels.",
    },
    "vidros": {
        "nenhum": "An empty car windshield frame with no glass at all, just a bent metal frame, slightly rusty.",
        "filme": "A car windshield frame covered with several layers of kitchen plastic cling film stretched and wrinkled, held with duct tape.",
        "box": "A piece of textured fluted bathroom shower-box glass cut to the shape of a car windshield, edges covered with tape.",
        "acrilico": "A thick clear acrylic sheet (like a bakery display case) cut and bolted into a car windshield shape, slightly scratched.",
        "temperado": "A real clean tempered glass car windshield with a slight blue tint and rubber seal around it.",
        "blindado": "A very thick bulletproof armored glass windshield block, greenish edge, layered glass visible on the side, heavy steel frame.",
    },
    "design": {
        "ferrugem": "Completely rusty orange-brown oxidized bare metal, flaking paint, authentic decay.",
        "silvertape": "Faded blue paint almost entirely covered with strips of silver duct tape crisscrossing over dents and holes.",
        "spray": "Uneven glossy blue spray paint job done at home, with drips, overspray and a few runs.",
        "chamas": "Glossy black paint with hand-painted hot-rod flames in yellow, orange and red, slightly amateur brush strokes.",
        "camuflado": "A green military truck canvas tarp strapped over the panel, olive camouflage pattern, ropes and buckles.",
        "cromado": "A panel covered in shiny chrome made of mismatched hubcaps and polished metal sheets riveted together.",
        "arcoiris": "Rainbow stripes painted by hand (red, orange, yellow, green, blue, purple), joyful and slightly messy.",
    },
}

NOMES = {}  # preenchido a partir de data.js (só para o arquivo de prompts)


def montar_prompt(cat, pid):
    return f"{ESTILO} {ENQUADRAMENTO[cat]} Subject: {PECAS[cat][pid]}"


def chamar_gemini(prompt, modelo, chave):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent"
    corpo = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "1:1"}},
    }
    req = urllib.request.Request(
        url, data=json.dumps(corpo).encode(), method="POST",
        headers={"Content-Type": "application/json", "x-goog-api-key": chave},
    )
    with urllib.request.urlopen(req, timeout=180) as r:
        resp = json.loads(r.read())
    for cand in resp.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            dados = part.get("inlineData") or part.get("inline_data")
            if dados and dados.get("data"):
                return base64.b64decode(dados["data"])
    raise RuntimeError("resposta sem imagem: " + json.dumps(resp)[:400])


def tirar_fundo(png_bytes, tamanho=512):
    """Deixa transparente o fundo branco ligado às bordas e recorta/redimensiona para tamanho x tamanho."""
    from PIL import Image, ImageDraw, ImageFilter

    img = Image.open(io.BytesIO(png_bytes)).convert("RGBA")
    w, h = img.size
    # pinta de magenta o fundo claro conectado às bordas (flood fill), depois vira transparente
    marcador = (255, 0, 255, 255)
    rgb = img.convert("RGB")
    for x, y in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]:
        r, g, b = rgb.getpixel((x, y))
        if r > 225 and g > 225 and b > 225:
            ImageDraw.floodfill(rgb, (x, y), (255, 0, 255), thresh=40)
    mask = Image.new("L", (w, h), 255)
    px, mp = rgb.load(), mask.load()
    for yy in range(h):
        for xx in range(w):
            if px[xx, yy] == (255, 0, 255):
                mp[xx, yy] = 0
    mask = mask.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.0))  # come a borda branca
    img.putalpha(mask)
    bbox = mask.point(lambda v: 255 if v > 20 else 0).getbbox() or (0, 0, w, h)
    img = img.crop(bbox)
    # recortado justo, lado maior = tamanho (o jogo encaixa pela proporção)
    escala = tamanho / max(img.size)
    if escala < 1:
        img = img.resize((max(1, round(img.width * escala)), max(1, round(img.height * escala))), Image.LANCZOS)
    quadro = img
    out = io.BytesIO()
    quadro.save(out, "PNG", optimize=True)
    return out.getvalue()


def ler_nomes():
    try:
        js = open(os.path.join(ROOT, "app/src/main/assets/www/js/data.js"), encoding="utf-8").read()
        import re
        for pid, nome in re.findall(r"id: '([^']+)', name: '([^']+)'", js):
            NOMES.setdefault(pid, nome)
    except OSError:
        pass


def escrever_prompts():
    ler_nomes()
    linhas = ["# Prompts das peças (Gemini)", "",
              "Cole cada prompt no Gemini, baixe a imagem e salve com o nome indicado em",
              "`app/src/main/assets/www/img/pecas/<categoria>/<id>.png`.", ""]
    for cat, itens in PECAS.items():
        linhas += [f"## {cat}", ""]
        for pid in itens:
            linhas += [f"### {NOMES.get(pid, pid)} → `{cat}/{pid}.png`", "", "```", montar_prompt(cat, pid), "```", ""]
    with open(PROMPTS_MD, "w", encoding="utf-8") as f:
        f.write("\n".join(linhas))
    print("Prompts salvos em", os.path.relpath(PROMPTS_MD, ROOT))


def main():
    ap = argparse.ArgumentParser(description="Gera as imagens das peças com o Gemini.")
    ap.add_argument("--cat", choices=list(PECAS) + ["todas"], default="todas")
    ap.add_argument("--id", help="gera só esta peça (id do data.js)")
    ap.add_argument("--refazer", action="store_true", help="gera de novo mesmo se a imagem já existir")
    ap.add_argument("--modelo", help="modelo do Gemini (padrão: tenta " + ", ".join(MODELOS) + ")")
    ap.add_argument("--so-prompts", action="store_true", help="só escreve tools/prompts-pecas.md")
    args = ap.parse_args()

    escrever_prompts()
    if args.so_prompts:
        return 0

    chave = os.environ.get("GEMINI_API_KEY")
    if not chave:
        print("ERRO: defina a variável GEMINI_API_KEY (chave em https://aistudio.google.com/apikey).")
        return 1

    modelos = [args.modelo] if args.modelo else list(MODELOS)
    cats = list(PECAS) if args.cat == "todas" else [args.cat]
    feitas, falhas = 0, []
    for cat in cats:
        os.makedirs(os.path.join(OUT_DIR, cat), exist_ok=True)
        for pid in PECAS[cat]:
            if args.id and pid != args.id:
                continue
            destino = os.path.join(OUT_DIR, cat, pid + ".png")
            if os.path.exists(destino) and not args.refazer:
                print(f"= {cat}/{pid} já existe (use --refazer)")
                continue
            prompt = montar_prompt(cat, pid)
            ok = False
            for tentativa in range(3 + len(MODELOS)):
                try:
                    bruto = chamar_gemini(prompt, modelos[0], chave)
                    with open(destino, "wb") as f:
                        f.write(tirar_fundo(bruto))
                    print(f"+ {cat}/{pid} ({modelos[0]})")
                    feitas += 1
                    ok = True
                    break
                except urllib.error.HTTPError as e:
                    msg = e.read().decode(errors="replace")
                    if e.code in (404, 429) and len(modelos) > 1:
                        motivo = "indisponível" if e.code == 404 else "sem cota"
                        print(f"  modelo {modelos[0]} {motivo}, tentando {modelos[1]}")
                        modelos.pop(0)
                        continue
                    if e.code == 429:
                        print("\nERRO: o Gemini recusou por COTA (429) em todos os modelos de imagem.")
                        print("Normalmente a chave está no plano gratuito, que não inclui geração de imagens.")
                        print("Ative o faturamento em https://aistudio.google.com (Plano / Billing) e rode de novo.")
                        print("Detalhe do Google:\n" + msg[:1500])
                        return 3
                    print(f"  erro HTTP {e.code} em {cat}/{pid}: {msg[:600]}")
                    time.sleep(10 * (tentativa + 1))
                except Exception as e:  # noqa: BLE001
                    print(f"  erro em {cat}/{pid}: {e}")
                    time.sleep(5)
            if not ok:
                falhas.append(f"{cat}/{pid}")
            time.sleep(2)  # gentileza com o limite de requisições
    print(f"\nPronto: {feitas} imagem(ns) gerada(s).")
    if falhas:
        print("Falharam:", ", ".join(falhas))
        return 2 if not feitas else 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
