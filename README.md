# 🛠️ Gambiarra Racing

Jogo de corrida para **Android** em que você **monta e evolui o seu próprio carro** com peças de ferro-velho
e tenta levá-lo da **LARGADA** até a **CHEGADA**, passando por subidas, descidas e muitos obstáculos.

## Como funciona

- **Monte o carro peça por peça** numa grade, na Garagem: toque numa peça da lista e depois nos quadradinhos.
  - **Estrutura**: madeira, ferro, aço ou placa blindada (mais forte = mais pesada).
  - **Rodas**, **Motores** (dá para pôr mais de um), **Vidros** e o **Banco do Piloto** (obrigatório).
  - **Pintura**: muda as cores e dá bônus. **Garagem**: compre grades maiores para carros maiores.
- **Cada peça tem peso de verdade.** O centro de gravidade (a marquinha amarela) muda conforme a montagem:
  peso alto capota, peso na frente embica.
- **Cada bloco tem sua própria vida.** Nas pancadas, o bloco que bateu quebra e **cai do carro**; o que ficar
  solto se desprende junto, e rodas podem sair rolando. Perdeu o piloto, todos os motores ou todas as rodas: acabou.
- **Obstáculos com comportamentos diferentes**, liberados aos poucos e cada vez mais fortes:
  freiam (lama, areia, óleo), quebram (caixa, cerca, pneus, tambor, pedra, barreira, muro de tijolos),
  explodem em cadeia (barril, botijão, mina), ferem (pregos, arame farpado) ou lançam (rampa, trampolim, tora rolando).
- **Extras** (acessórios): **mola** = botão PULAR; **foguete** = TURBO; **foguete + asas** = VOAR por alguns segundos.
- **500 fases** num **mapa com trilha** por 8 regiões em pixel art; cada fase vale até 3 estrelas
  (chegar, pegar 60% das moedas, chegar com o carro 60% inteiro).

## Controles

- **ACELERA** (direita) e **FREIO / RÉ** (esquerda) na tela. No ar, eles giram o carro.
- No computador: setas ou `A`/`D`, e `Esc` para pausar.

## Estrutura do projeto

```
app/src/main/java/com/gambiarra/racing/MainActivity.kt   # app Android (WebView em tela cheia)
app/src/main/assets/www/                                  # o jogo (HTML5 Canvas + JavaScript)
  index.html, css/style.css
  js/data.js      # catálogo de peças e fases
  js/terrain.js   # geração das pistas e obstáculos
  js/sim.js       # física do carro (planck.js), dano, regras
  js/render.js    # desenho do mundo, do carro e efeitos
  js/audio.js     # sons sintetizados
  js/save.js      # progresso salvo
  js/main.js      # telas, controles e loop
```

A física usa [planck.js](https://github.com/piqnt/planck.js) (MIT). Toda a pixel art é desenhada no código (`js/pixel.js`).
Fonte Pixelify Sans (OFL). Sons e músicas CC0: Kenney e "Apple Cider Juiced!" (Zane Little) — veja `audio/CREDITOS.txt`.

## Baixar / compilar o APK

Não precisa de Android Studio: o **GitHub Actions** (`.github/workflows/android.yml`) compila o APK a cada push
e publica na branch **`main`** os arquivos `gambiarra-racing.apk`, `version.json` e um README com o link de download.

- Download direto: `https://github.com/sonnac4tk/Gambiarra-Racing/raw/main/gambiarra-racing.apk`
- O app confere o `version.json` ao abrir e oferece a atualização automaticamente.
- Todas as versões são assinadas com a mesma chave (`app/gambiarra-release.jks`), então instalam por cima da anterior.

## Testar no navegador

O jogo inteiro roda num navegador comum:

```bash
cd app/src/main/assets/www && python3 -m http.server 8000
# abra http://localhost:8000
```

### Perigos aéreos e dano por velocidade

- A partir da fase 18 aparecem obstáculos no céu para quem pula ou voa: Balões de Gás (18), Fio de Alta Tensão (21), Bando de Urubus (25), Viga Suspensa (31) e Drone Bomba (38).
- O dano de cada batida cresce com o quadrado da velocidade de impacto (0,5x parado, 1x a 29 km/h, até 4x).

### 500 fases

- 25 regiões com cenário próprio, 20 fases cada: Estradinha de Terra, Ferro-Velho, Praia, Pedreira, Canavial, Lixão, Sertão, Favela, Serra, Pantanal, Desmanche, Cidade, Floresta Amazônica, Neve, Cemitério de Carros, Cânion, Vulcão, Usina, Geleira, Tempestade, Lua (gravidade 45%), Marte (65%), Inferno, Abismo e O Fim da Gambiarra.
- A dificuldade clássica chega ao máximo na fase 100; das fases 100 a 500 aumentam a quantidade de obstáculos, os túneis (fase 60+), as rajadas de vento (80+) e os canhões de rojão (120+).
- A fase 500 tem uma muralha de 600 m de altura: impossível de vencer.
