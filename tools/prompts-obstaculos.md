# Folhas de obstáculos (app do Gemini)

Cada obstáculo tem 4 quadros da sequência de quebra (o jogo troca o quadro conforme você bate):
1 inteiro · 2 rachado · 3 muito danificado · 4 destroços.
O movimento (rolar, cair, empurrar) é feito pela física do jogo.

Importar (exemplo da folha 1):
`python3 tools/importar_folha.py folha1.jpg obstaculos --ids pedra_1,pedra_2,pedra_3,pedra_4,caixa_1,caixa_2,caixa_3,caixa_4`

## Folha 1: pedra e caixa
```
Gere uma folha com 2 linhas de 4 quadros, todos separados e bem espaçados, em fundo branco liso. Sprite 2D para jogo de corrida de celular visto de lado, estilo realista pintado e detalhado, vista perfeitamente de lado sem perspectiva, sem chão, sem sombra, sem texto. Em cada linha é o MESMO objeto, no MESMO tamanho e MESMA posição, mostrando a sequência de quebra da esquerda para a direita: 1) inteiro, 2) com rachaduras, 3) muito quebrado e lascado, 4) só destroços e pedaços espalhados.
Linha 1: uma pedra grande e irregular, cinza, com musgo.
Linha 2: um caixote de madeira velho de feira, quadrado.
```

## Folha 2: tora e tambor
```
Gere uma folha com 2 linhas de 4 quadros, todos separados e bem espaçados, em fundo branco liso. Sprite 2D para jogo de corrida de celular visto de lado, estilo realista pintado e detalhado, sem perspectiva, sem chão, sem sombra, sem texto. Em cada linha é o MESMO objeto, no MESMO tamanho e MESMA posição, mostrando a sequência de quebra da esquerda para a direita: 1) inteiro, 2) com rachaduras, 3) muito quebrado, 4) só destroços e pedaços.
Linha 1: um tronco de árvore cortado visto de PONTA (círculo perfeito mostrando os anéis da madeira e a casca em volta).
Linha 2: um tambor de óleo de metal azul em pé, enferrujado, visto de lado.
```

## Folha 3: barreira e pneu
```
Gere uma folha com 2 linhas de 4 quadros, todos separados e bem espaçados, em fundo branco liso. Sprite 2D para jogo de corrida de celular visto de lado, estilo realista pintado e detalhado, vista perfeitamente de lado sem perspectiva, sem chão, sem sombra, sem texto. Em cada linha é o MESMO objeto, no MESMO tamanho e MESMA posição, mostrando a sequência de quebra da esquerda para a direita: 1) inteiro, 2) com rachaduras, 3) muito quebrado, 4) só destroços e pedaços.
Linha 1: uma barreira de concreto de estrada (tipo New Jersey) com faixas vermelhas e brancas, formato de trapézio.
Linha 2: um pneu velho de carro DEITADO no chão, visto de lado (formato retangular arredondado, mostrando a banda de rodagem).
```

## Folha 4: rampa e pregos (não quebram, 1 quadro cada)
```
Gere uma folha com 2 objetos separados e bem espaçados, em fundo branco liso. Sprite 2D para jogo de corrida de celular visto de lado, estilo realista pintado e detalhado, vista perfeitamente de lado sem perspectiva, sem chão, sem sombra, sem texto.
1) uma rampa de madeira improvisada em formato de triângulo retângulo, subindo da esquerda para a direita, feita de tábuas pregadas e cavaletes.
2) uma tábua comprida e baixa cheia de pregos enferrujados apontando para cima (armadilha de pregos), vista de lado.
```
