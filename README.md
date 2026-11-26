# 🛠️ Gambiarra Racing

Jogo de corrida para **Android** em que você **monta e evolui o seu próprio carro** com peças de ferro-velho
e tenta levá-lo da **LARGADA** até a **CHEGADA**, passando por subidas, descidas e muitos obstáculos.

## Como funciona

- **Monte o carro na Garagem**, escolhendo uma peça de cada categoria:
  | Categoria | O que muda |
  |-----------|------------|
  | ⚙️ **Motor** | potência (força pra subir), giro (velocidade), peso, durabilidade e proteção |
  | 🛞 **Rodas** | tamanho (passa por cima de obstáculos), aderência, suspensão, durabilidade e proteção |
  | 🚙 **Chassi** | tamanho, peso, durabilidade (vida principal do carro) e proteção |
  | 🪟 **Vidros** | protegem a cabine e o piloto em capotadas e pancadas por cima |
  | 🎨 **Design** | visual + bônus (proteção, potência, aderência ou moedas) |
- **Cada peça tem proteção**: a soma reduz o dano de cada pancada (até 70%).
- **Dano por peça**: cada batida quebra um pouco a parte que bateu (chassi, motor, rodas ou vidros).
  - Motor danificado perde força; rodas furadas perdem aderência; vidro estilhaçado deixa o chassi exposto.
  - Se o **chassi** ou o **motor** chegarem a zero, o carro vira sucata. Ficar de rodas pro ar também encerra a corrida.
- **Obstáculos quebráveis**: pedras, barreiras, toras, tambores, pneus e caixas. Se não dá pra passar,
  dê ré e meta o pé — dá pra quebrar, mas o carro sofre. Cuidado com as tábuas de **pregos** (furam os pneus)
  e aproveite as **rampas**.
- **8 pistas** com dificuldade crescente (de "Estradinha de Terra" a "Inferno da Gambiarra").
- Moedas da pista + bônus de distância + prêmio da fase ⇒ compre peças melhores. O progresso fica salvo no aparelho.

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

A física usa [planck.js](https://github.com/piqnt/planck.js) (licença MIT, incluída em `js/`).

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

## Imagens realistas com o Gemini

O script `tools/gerar_imagens.py` gera fotos realistas de cada peça com o Gemini (Nano Banana), tira o fundo
e salva em `app/src/main/assets/www/img/pecas/<categoria>/<id>.png`. A garagem mostra a foto quando ela existe.

**Pelo GitHub (sem instalar nada):**
1. Pegue uma chave em https://aistudio.google.com/apikey.
2. No repositório: *Settings → Secrets and variables → Actions → New repository secret*,
   nome `GEMINI_API_KEY`, valor = a chave.
3. Aba *Actions → Gerar imagens com Gemini → Run workflow*. Escolha a categoria (ou "todas").
   As imagens são salvas no repositório e uma nova versão do APK é compilada sozinha.

**Manual:** os prompts de cada peça estão em `tools/prompts-pecas.md` para colar no app do Gemini.
