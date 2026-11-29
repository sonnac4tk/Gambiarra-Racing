/* Gambiarra Racing - catálogo de peças, regras de montagem e fases */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});

  // Unidades de física: metros e segundos. Cada célula da grade tem CELL metros.
  // "mass" é a massa no motor físico; na tela mostramos kg = mass * KG_PER_MASS.
  const CELL = 0.5;

  // ---------- catálogo de peças (206 itens) ----------
  // Tabelas compactas: cada linha vira um objeto. "style" diz como a peça é desenhada; "pal" são as cores.
  const E = (id, name, desc, style, mass, hp, prot, price, pal, extra) => Object.assign({ id, name, desc, style, mass, hp, prot, price, pal }, extra || {});
  const MOT = (id, name, desc, style, torque, speed, mass, hp, prot, price, color) => ({ id, name, desc, style, torque, speed, mass, hp, prot, price, color });
  const ROD = (id, name, desc, radius, grip, mass, hp, prot, price, look, susp, damp) => ({ id, name, desc, radius, grip, mass, hp, prot, price, look,
    susp: susp || 3.4 + Math.min(1.4, grip * 0.6), damp: damp || 0.5 + Math.min(0.22, grip * 0.1) });
  const ACC = (id, name, desc, style, mass, hp, prot, price, fx) => Object.assign({ id, name, desc, style, mass, hp, prot, price }, fx);
  const DES = (id, name, desc, pattern, colors, price, b) => Object.assign({ id, name, desc, pattern, colors, price, prot: 0, power: 0, coins: 0, grip: 0 }, b || {});

  const PARTS = {
    estrutura: [
      E('madeira', 'Tábua de Madeira', 'Leve e barata. Racha fácil.', 'wood', 0.12, 30, 0, 0, ['#a8703a', '#c8955a', '#7a4a22']),
      E('isopor', 'Placa de Isopor', 'Quase não pesa. Quase não protege.', 'foam', 0.02, 8, 0, 40, ['#f2f2ee', '#ffffff', '#cfcfc8']),
      E('caixote', 'Tábua de Caixote', 'Tirada da feira de domingo.', 'wood', 0.1, 22, 0, 60, ['#c9a46a', '#e0c28c', '#9a7a48']),
      E('papelao', 'Papelão Dobrado', 'Leve igual pluma. Cuidado com a chuva.', 'cardboard', 0.04, 12, 0, 80, ['#c8a06a', '#dfbd8a', '#9a7444']),
      E('pinus', 'Tábua de Pinus', 'Madeira de reflorestamento, honesta.', 'wood', 0.13, 34, 0, 150, ['#d4a868', '#e8c48a', '#a87c40']),
      E('compensado', 'Compensado Naval', 'Camadas coladas. Aguenta umidade.', 'wood', 0.15, 40, 0.01, 300, ['#b98a50', '#d8aa6a', '#8a5f30']),
      E('bambu', 'Bambu Amarrado', 'Leve e flexível. Gambiarra ecológica.', 'bamboo', 0.08, 28, 0, 350, ['#9ab84a', '#c2dc6a', '#6a8a2a']),
      E('ferro', 'Chapa de Ferro', 'Lata de fogão velho. Aguenta um tranco.', 'metal', 0.3, 48, 0.05, 400, null, { paint: true }),
      E('tijolo', 'Parede de Tijolo', 'Pedreiro de fim de semana fez.', 'brick', 0.45, 70, 0.04, 450, ['#b5502e', '#d8724a', '#6a2a18']),
      E('grade', 'Grade de Janela', 'Leve e vazada. Boa pra gaiola.', 'mesh', 0.12, 35, 0.03, 500, ['#5a5f66', '#8a95a0', '#2a2e33']),
      E('caixadagua', "Caixa d'Água Cortada", 'Plástico azul resistente.', 'tank', 0.15, 45, 0.03, 550, ['#3b7dc9', '#6aa8ea', '#1f4f87']),
      E('colchao', 'Colchão de Mola', 'Absorve pancada que é uma beleza.', 'mattress', 0.1, 45, 0.12, 600, ['#e8e0c8', '#ffffff', '#b8ae94']),
      E('peroba', 'Tábua de Peroba', 'Madeira de lei, pesada e boa.', 'wood', 0.2, 52, 0.02, 700, ['#8a5a32', '#a8784a', '#5a3818']),
      E('cano', 'Cano de PVC Grosso', 'Cola, encaixa e reza.', 'pipe', 0.16, 50, 0.05, 700, ['#e8e8e8', '#ffffff', '#a8a8a8']),
      E('fogao', 'Lateral de Fogão', 'Esmaltada e meio amassada.', 'appliance', 0.26, 58, 0.05, 750, ['#e8e8e0', '#ffffff', '#9a9a90']),
      E('galvanizada', 'Chapa Galvanizada', 'Não enferruja tão fácil.', 'metal', 0.28, 55, 0.06, 800, null, { paint: true }),
      E('concreto', 'Bloco de Concreto', 'Barato e pesado como a sogra.', 'concrete', 0.7, 140, 0.08, 900, ['#a5a198', '#c4c0b8', '#6e6a62']),
      E('geladeira', 'Porta de Geladeira', 'Ainda tem ímã de pizzaria grudado.', 'appliance', 0.22, 60, 0.05, 900, ['#f2f2f2', '#ffffff', '#b0b0b0']),
      E('ipe', 'Tábua de Ipê', 'Madeira duríssima. Prego entorta.', 'wood', 0.24, 64, 0.03, 1200, ['#6e4428', '#8e6038', '#46280f']),
      E('xadrez', 'Chapa Xadrez', 'Aquela de caçamba, antiderrapante.', 'plate', 0.34, 65, 0.07, 1300, null, { paint: true }),
      E('pneus', 'Bloco de Pneus Velhos', 'Amarrados com arame. Amortece muito.', 'tires', 0.3, 100, 0.14, 1500, ['#2a2a2a', '#454545', '#151515']),
      E('aluminio', 'Chapa de Alumínio', 'Leve e firme. Panela de vó derretida.', 'metal', 0.18, 50, 0.06, 1600, null, { paint: true, tint: '#c9d1d9' }),
      E('aco', 'Viga de Aço', 'Soldada no capricho. Forte e não tão pesada.', 'brace', 0.38, 85, 0.1, 1600, null, { paint: true }),
      E('dormente', 'Dormente de Trem', 'Madeira tratada, pesada e resistente.', 'wood', 0.32, 80, 0.04, 1900, ['#5a4030', '#7a5a42', '#2e2018']),
      E('borracha', 'Manta de Borracha', 'Absorve as pancadas. Quica um pouco.', 'rubber', 0.25, 90, 0.15, 2200, ['#2e2e2e', '#4a4a4a', '#181818']),
      E('inox', 'Chapa de Inox', 'Brilha e aguenta. Coisa fina.', 'metal', 0.4, 95, 0.11, 2600, null, { paint: true, tint: '#dfe5ea' }),
      E('trilho', 'Pedaço de Trilho', 'Aço de ferrovia. Pesadão.', 'brace', 0.5, 110, 0.12, 3400, null, { paint: true }),
      E('vigah', 'Viga H de Prédio', 'Sobrou da obra. Ninguém viu.', 'brace', 0.46, 120, 0.12, 4200, null, { paint: true }),
      E('blindado', 'Placa Blindada', 'Pedaço de carro-forte. Pesadíssima.', 'armor', 0.75, 160, 0.18, 5000, null, { paint: true }),
      E('titanio', 'Chapa de Titânio', 'Leve e fortíssima. Veio de avião.', 'metal', 0.3, 120, 0.13, 9000, null, { paint: true, tint: '#9aa3ab' }),
      E('carbono', 'Fibra de Carbono', 'Leve, forte e chique. Muito chique.', 'carbon', 0.2, 105, 0.12, 11000, ['#2a2a2e', '#4a4a52', '#141418']),
      E('cofre', 'Porta de Cofre', 'Ninguém abre. Nem pedra quebra.', 'armor', 0.9, 200, 0.2, 12000, null, { paint: true }),
      E('tanque', 'Placa de Tanque de Guerra', 'Blindagem de verdade.', 'armor', 0.95, 220, 0.22, 14000, null, { paint: true }),
      E('casco', 'Casco de Navio', 'Aço naval rebitado. Indestrutível (quase).', 'armor', 1.2, 280, 0.25, 20000, null, { paint: true }),
      E('nave', 'Placa de Nave Espacial', 'Caiu do céu num sítio do interior.', 'carbon', 0.45, 260, 0.24, 35000, ['#d9dee2', '#ffffff', '#8a95a0'])
    ],
    vidro: [
      E('filme', 'Plástico Filme', 'Três voltas de plástico de cozinha.', 'glass', 0.04, 10, 0, 0, null, { g: 'rgba(220,240,255,0.45)', f: '#8f8f8f', s: 'rgba(255,255,255,0.8)' }),
      E('garrafa', 'Garrafa PET Cortada', 'Reciclagem é tudo.', 'glass', 0.03, 8, 0, 50, null, { g: 'rgba(180,230,200,0.5)', f: '#6a8a70', s: 'rgba(255,255,255,0.8)' }),
      E('tela', 'Tela de Galinheiro', 'Deixa o vento passar e segura pedrinha.', 'glass', 0.05, 15, 0.01, 120, null, { g: 'rgba(0,0,0,0)', f: '#8a8f94', s: 'rgba(0,0,0,0)', net: true }),
      E('janela', 'Vidro de Janela', 'Comum. Quebra fácil.', 'glass', 0.1, 22, 0.01, 200, null, { g: 'rgba(200,230,245,0.55)', f: '#7a6a5a', s: 'rgba(255,255,255,0.85)' }),
      E('box', 'Vidro de Box', 'Canelado. Não dá pra ver nada.', 'glass', 0.1, 25, 0.02, 300, null, { g: 'rgba(190,220,230,0.75)', f: '#7a8a90', s: 'rgba(255,255,255,0.6)', ridges: true }),
      E('fume', 'Vidro com Insulfilm', 'Fumê pra ninguém ver o piloto.', 'glass', 0.11, 30, 0.02, 450, null, { g: 'rgba(30,30,40,0.7)', f: '#2a2a2a', s: 'rgba(200,200,220,0.6)' }),
      E('acrilico', 'Acrílico Grosso', 'Vitrine de padaria reaproveitada.', 'glass', 0.12, 45, 0.04, 900, null, { g: 'rgba(160,220,255,0.55)', f: '#5b6b75', s: 'rgba(255,255,255,0.85)' }),
      E('policarbonato', 'Policarbonato', 'Aquele de cobertura. Quase inquebrável.', 'glass', 0.12, 60, 0.05, 1400, null, { g: 'rgba(200,240,255,0.4)', f: '#4a5a64', s: 'rgba(255,255,255,0.9)', ridges: true }),
      E('aramado', 'Vidro Aramado', 'Com tela por dentro. Racha mas não cai.', 'glass', 0.17, 75, 0.06, 1800, null, { g: 'rgba(190,215,225,0.6)', f: '#4a5258', s: 'rgba(255,255,255,0.7)', net: true }),
      E('temperado', 'Vidro Temperado', 'De verdade! Quase nem é gambiarra.', 'glass', 0.16, 70, 0.07, 2200, null, { g: 'rgba(80,160,220,0.6)', f: '#2b3a44', s: 'rgba(220,245,255,0.9)' }),
      E('parabrisa', 'Para-brisa de Ônibus', 'Enorme e grosso.', 'glass', 0.2, 80, 0.05, 2600, null, { g: 'rgba(120,180,210,0.6)', f: '#222', s: 'rgba(230,250,255,0.9)' }),
      E('aquario', 'Vidro de Aquário', 'Ainda tem um peixinho desenhado.', 'glass', 0.25, 90, 0.06, 3200, null, { g: 'rgba(90,200,200,0.55)', f: '#1f4a4a', s: 'rgba(220,255,255,0.9)' }),
      E('laminado', 'Vidro Laminado', 'Duas camadas e uma película.', 'glass', 0.18, 100, 0.08, 4500, null, { g: 'rgba(100,170,210,0.6)', f: '#1e2a33', s: 'rgba(230,250,255,0.9)' }),
      E('blindado', 'Vidro Blindado', 'Veio junto com o carro-forte.', 'glass', 0.3, 130, 0.12, 6000, null, { g: 'rgba(60,110,90,0.75)', f: '#1f2a24', s: 'rgba(200,240,220,0.7)', thick: true }),
      E('cristal', 'Cristal Temperado de Luxo', 'Brilha mais que o carro.', 'glass', 0.2, 120, 0.09, 7000, null, { g: 'rgba(210,230,255,0.5)', f: '#c9a227', s: 'rgba(255,255,255,1)' }),
      E('blindado2', 'Vidro de Carro-forte', 'Aguenta tiro de canhão de festa.', 'glass', 0.38, 170, 0.15, 10000, null, { g: 'rgba(50,90,80,0.8)', f: '#111814', s: 'rgba(200,240,220,0.7)', thick: true })
    ],
    motor: [
      MOT('liquidificador', 'Motor de Liquidificador', 'Bate vitamina e sobe ladeira. Às vezes.', 'blender', 16, 24, 0.3, 40, 0, 0, '#e6e6e6'),
      MOT('hamster', 'Roda de Hamster', 'Dois hamsters revezando. Piada pronta.', 'hamster', 6, 18, 0.08, 15, 0, 10, '#c8955a'),
      MOT('pedal', 'Pedal de Bicicleta', 'Motor a perna. Do piloto.', 'pedal', 9, 18, 0.1, 30, 0, 30, '#8a95a0'),
      MOT('ventilador', 'Motor de Ventilador', 'Gira rápido, força nenhuma.', 'electric', 10, 20, 0.12, 25, 0, 50, '#f2f2f2'),
      MOT('secador', 'Motor de Secador de Cabelo', 'Esquenta mais do que anda.', 'electric', 11, 30, 0.1, 20, 0, 70, '#ff7ab8'),
      MOT('espremedor', 'Motor de Espremedor', 'Cheiro de laranja garantido.', 'blender', 13, 23, 0.2, 30, 0, 90, '#ff9a1a'),
      MOT('furadeira', 'Furadeira de Impacto', 'Barulhenta e decidida.', 'electric', 12, 26, 0.15, 30, 0, 120, '#f1c40f'),
      MOT('lavadora', 'Motor de Máquina de Lavar', 'Centrifuga até o piloto.', 'electric', 18, 23, 0.35, 50, 0.01, 200, '#e8e8e8'),
      MOT('geladeira', 'Compressor de Geladeira', 'Pesado e teimoso.', 'electric', 20, 22, 0.4, 70, 0.02, 300, '#2a2a2a'),
      MOT('cortador', 'Motor de Cortador de Grama', 'Barulhento, fedido e valente.', 'mower', 22, 27, 0.45, 60, 0.02, 350, '#c0392b'),
      MOT('patinete', 'Elétrico de Patinete', 'Silencioso e rapidinho.', 'electric', 15, 30, 0.18, 35, 0.01, 400, '#38b764'),
      MOT('motosserra', 'Motor de Motosserra', 'Ronca alto e assusta galinha.', 'mower', 24, 30, 0.35, 55, 0.02, 600, '#ff7a1a'),
      MOT('moto125', 'Motor de Moto 125', 'Econômico e valente.', 'moto', 26, 34, 0.4, 65, 0.02, 800, '#c0392b'),
      MOT('fusca', 'Motor de Fusca 1300', 'Refrigerado a ar e a fé.', 'boxer', 34, 32, 0.7, 90, 0.03, 1100, '#8e9aa6'),
      MOT('popa', 'Motor de Popa', 'Tirado de um barquinho de pesca.', 'outboard', 30, 30, 0.55, 75, 0.02, 1300, '#5a6a7a'),
      MOT('moto250', 'Motor de Moto 250', 'Esperta nas subidas.', 'moto', 32, 38, 0.5, 80, 0.03, 1500, '#3b5dc9'),
      MOT('kombi', 'Motor de Kombi', 'Lento, mas leva a família toda.', 'boxer', 38, 30, 0.85, 100, 0.04, 1700, '#d8c8a0'),
      MOT('ap', 'Motor 1.8 de Retífica', 'Retificado três vezes. Sempre volta.', 'inline6', 44, 36, 0.85, 105, 0.04, 2100, '#c0392b'),
      MOT('opala', 'Motor de Opala 6cc', 'Seis canecos de puro torque.', 'inline6', 50, 37, 0.95, 120, 0.05, 2600, '#2e6da4'),
      MOT('barco', 'Motor de Barco Pesqueiro', 'Diesel teimoso que não para nunca.', 'diesel', 55, 30, 1.3, 140, 0.05, 3000, '#2e6da4'),
      MOT('v6', 'V6 de Sedan Velho', 'Macio e forte.', 'v8', 60, 40, 1.05, 130, 0.05, 3800, '#7f8c8d'),
      MOT('vapor', 'Máquina a Vapor', 'Piuí! Precisa de lenha, mas tem força.', 'steam', 75, 26, 1.6, 190, 0.06, 4200, '#c9a227'),
      MOT('diesel', 'Diesel de Caminhonete', 'Fumaça preta e torque de sobra.', 'diesel', 66, 33, 1.4, 170, 0.06, 4500, '#2a2a2a'),
      MOT('v8', 'V8 do Ferro-Velho', 'Achado no fundo do desmanche. Ronca alto.', 'v8', 72, 43, 1.2, 150, 0.06, 5500, '#b7b7b7'),
      MOT('trator', 'Motor de Trator', 'Força bruta, pressa nenhuma.', 'diesel', 80, 28, 1.7, 200, 0.07, 6500, '#38b764'),
      MOT('eletrico', 'Elétrico Importado', 'Torque instantâneo e silêncio.', 'electric', 70, 48, 1.0, 140, 0.06, 8000, '#41a6f6'),
      MOT('radial', 'Motor Radial de Avião', 'Nove cilindros em roda.', 'radial', 85, 45, 1.3, 160, 0.07, 9000, '#b7b7b7'),
      MOT('v8blower', 'V8 com Blower Duplo', 'Dois compressores. Zero juízo.', 'v8', 90, 46, 1.45, 170, 0.07, 10000, '#d62c1a'),
      MOT('caminhao', 'Motor de Caminhão', 'Puxa até a garagem junto.', 'diesel', 95, 32, 2.0, 240, 0.08, 11000, '#ff7a1a'),
      MOT('jato', 'Turbina de Avião', 'Ninguém sabe de onde veio. Melhor não perguntar.', 'jet', 100, 52, 1.35, 180, 0.08, 12000, '#f39c12'),
      MOT('v12', 'V12 de Leilão', 'Doze cilindros e uma dívida.', 'v8', 110, 50, 1.6, 200, 0.08, 16000, '#c9a227'),
      MOT('helicoptero', 'Turbina de Helicóptero', 'Rodopia de vontade de voar.', 'jet', 115, 55, 1.4, 190, 0.08, 18000, '#38b764'),
      MOT('locomotiva', 'Motor de Locomotiva', 'Absurdamente forte e pesado.', 'diesel', 140, 35, 2.6, 320, 0.1, 22000, '#f1c40f'),
      MOT('caca', 'Turbina de Caça', 'Velocidade de filme de ação.', 'jet', 135, 62, 1.5, 210, 0.09, 26000, '#3a3f44'),
      MOT('espacial', 'Motor de Foguete Espacial', 'Foi pro espaço e voltou pro ferro-velho.', 'jet', 160, 70, 1.7, 220, 0.1, 40000, '#f2f2f2')
    ],
    rodas: [
      ROD('carrinho', 'Roda de Carrinho de Mão', 'Emprestada da obra do vizinho.', 0.28, 0.8, 0.1, 30, 0, 0, { tire: '#262626', rim: '#c0392b', rimR: 0.66, spokes: 6, hub: '#c0392b' }),
      ROD('cadeira', 'Rodinha de Cadeira de Escritório', 'Gira pra todo lado. Menos pra frente.', 0.16, 0.6, 0.04, 15, 0, 40, { tire: '#1e1e1e', rim: '#5a5a5a', rimR: 0.5 }),
      ROD('rolima', 'Rolimã', 'Barulho de infância.', 0.18, 0.5, 0.05, 20, 0, 20, { tire: '#9aa3ab', rim: '#d9dee2', rimR: 0.5, holes: true }),
      ROD('bebe', 'Roda de Carrinho de Bebê', 'O bebê não sentiu falta.', 0.22, 0.65, 0.06, 20, 0, 60, { tire: '#f2f2f2', rim: '#5a5a5a', rimR: 0.55 }),
      ROD('skate', 'Roda de Skate', 'Uretano duro, rola liso.', 0.2, 0.7, 0.06, 25, 0, 80, { tire: '#f5e6c8', rim: '#9aa3ab', rimR: 0.4 }),
      ROD('patinete', 'Roda de Patinete', 'Pequena e esperta.', 0.2, 0.75, 0.06, 20, 0, 100, { tire: '#2a2a2a', rim: '#38b764', rimR: 0.55, holes: true }),
      ROD('bike', 'Roda de Bicicleta', 'Leve, fina e cheia de raio.', 0.3, 0.8, 0.07, 25, 0, 150, { tire: '#262626', rim: '#b8bec4', rimR: 0.82, spokes: 10, hub: '#8a95a0' }),
      ROD('careca', 'Pneu Careca', 'Liso igual sabonete, mas roda.', 0.28, 0.95, 0.13, 45, 0.02, 300, { tire: '#2b2b2b', rim: '#8a9096', rimR: 0.55, holes: true }),
      ROD('carroca', 'Roda de Carroça', 'Madeira e aro de ferro. Raiz.', 0.4, 0.9, 0.2, 60, 0.02, 400, { tire: '#3a3a3a', rim: '#a8703a', rimR: 0.85, spokes: 8, hub: '#7a4a22' }),
      ROD('moto', 'Pneu de Moto', 'Fininho e aderente.', 0.32, 1.0, 0.14, 55, 0.02, 500, { tire: '#222', rim: '#b8bec4', rimR: 0.65, spokes: 12, hub: '#5a5a5a' }),
      ROD('pilates', 'Bola de Pilates', 'Quica muito. Muito mesmo.', 0.45, 0.9, 0.05, 20, 0, 500, { tire: '#ff7ab8', rim: '#ff9ad0', rimR: 0.3 }, 2.2, 0.15),
      ROD('aro13', 'Pneu Aro 13 Recauchutado', 'Remoldado na borracharia da esquina.', 0.3, 1.0, 0.15, 55, 0.03, 600, { tire: '#262626', rim: '#7f8c8d', rimR: 0.55, holes: true }),
      ROD('carretel', 'Carretel de Cabo', 'Disco de madeira gigante. Pesado.', 0.36, 0.8, 0.3, 120, 0.04, 700, { tire: '#8a5a32', rim: '#c8955a', rimR: 0.75, holes: true }),
      ROD('tampa', 'Tampa de Bueiro', 'Ferro fundido. Dura e escorregadia.', 0.3, 0.6, 0.4, 200, 0.05, 900, { tire: '#3a3a3a', rim: '#5a5a5a', rimR: 0.9, chevron: true }),
      ROD('pneufusca', 'Pneu de Fusca', 'Clássico. Calota cromada inclusa.', 0.32, 1.15, 0.17, 70, 0.03, 900, { tire: '#222', rim: '#d9dee2', rimR: 0.55, white: true, cap: true }),
      ROD('aro15', 'Pneu Aro 15', 'Pneu de carro normal. Coisa rara aqui.', 0.33, 1.1, 0.17, 70, 0.03, 1000, { tire: '#222', rim: '#aab4bc', rimR: 0.55, holes: true }),
      ROD('kart', 'Pneu de Kart', 'Baixinho e grudento.', 0.22, 1.4, 0.08, 40, 0.02, 1100, { tire: '#1a1a1a', rim: '#e74c3c', rimR: 0.55 }),
      ROD('van', 'Pneu de Van', 'Reforçado para carga.', 0.34, 1.15, 0.19, 90, 0.04, 1300, { tire: '#232323', rim: '#5a6a7a', rimR: 0.55, holes: true }),
      ROD('esportivo', 'Pneu Slick de Pista', 'Liso de propósito. Gruda no asfalto.', 0.32, 1.3, 0.16, 60, 0.03, 1800, { tire: '#111', rim: '#c9a227', rimR: 0.6, holes: true }),
      ROD('caminhonete', 'Pneu de Caminhonete', 'Cravo médio, bom pra tudo.', 0.38, 1.25, 0.22, 110, 0.05, 2000, { tire: '#1f1f1f', rim: '#3a3f44', rimR: 0.5, knobs: 12, holes: true }),
      ROD('offroad', 'Pneu Off-Road Remendado', 'Mais remendo que borracha. Agarra tudo.', 0.38, 1.45, 0.22, 100, 0.05, 2200, { tire: '#1f1f1f', rim: '#34495e', rimR: 0.5, knobs: 10, holes: true }),
      ROD('tratord', 'Pneu Dianteiro de Trator', 'Garra de trator em tamanho médio.', 0.36, 1.5, 0.2, 100, 0.05, 2400, { tire: '#262626', rim: '#f1c40f', rimR: 0.5, knobs: 10, chevron: true, holes: true }),
      ROD('lameiro', 'Pneu Lameiro', 'Feito pra atolar e sair.', 0.4, 1.5, 0.24, 95, 0.05, 2600, { tire: '#2a2218', rim: '#5a4030', rimR: 0.5, knobs: 9, holes: true }),
      ROD('quadri', 'Pneu de Quadriciclo', 'Baixinho e cheio de cravo.', 0.34, 1.6, 0.18, 85, 0.05, 2900, { tire: '#1f1f1f', rim: '#e74c3c', rimR: 0.55, knobs: 12, holes: true }),
      ROD('aviao', 'Roda de Avião', 'Aguenta pouso duro.', 0.3, 1.1, 0.2, 120, 0.06, 3200, { tire: '#1a1a1a', rim: '#dfe5ea', rimR: 0.6, cap: true }),
      ROD('onibus', 'Pneu de Ônibus', 'Grande e cansado de rodar.', 0.48, 1.35, 0.33, 160, 0.07, 3800, { tire: '#222', rim: '#5a5f66', rimR: 0.5, holes: true }),
      ROD('caminhao', 'Pneu de Caminhão', 'Aguenta peso de verdade.', 0.5, 1.4, 0.35, 170, 0.07, 4200, { tire: '#1e1e1e', rim: '#c0392b', rimR: 0.5, holes: true }),
      ROD('trator', 'Rodão de Trator', 'Tirado de um trator que nem andava.', 0.46, 1.8, 0.32, 150, 0.07, 5000, { tire: '#262626', rim: '#f1c40f', rimR: 0.45, knobs: 12, chevron: true, holes: true }),
      ROD('areia', 'Pneu de Areia com Pás', 'Joga areia pra trás e voa na duna.', 0.42, 1.9, 0.26, 100, 0.06, 6000, { tire: '#2a2a2a', rim: '#ff7a1a', rimR: 0.5, knobs: 8, holes: true }),
      ROD('corrente', 'Pneu com Corrente', 'Agarra até em sabão.', 0.38, 2.0, 0.28, 110, 0.06, 7000, { tire: '#262626', rim: '#8a95a0', rimR: 0.5, knobs: 16, holes: true }),
      ROD('monstro', 'Pneu Monstro', 'Passa por cima de qualquer problema.', 0.56, 2.1, 0.4, 210, 0.09, 11000, { tire: '#1e1e1e', rim: '#d62c1a', rimR: 0.45, knobs: 14, holes: true }),
      ROD('mineradora', 'Pneu de Mineradora', 'Do tamanho de uma casa (quase).', 0.65, 2.0, 0.5, 260, 0.1, 15000, { tire: '#1a1a1a', rim: '#f1c40f', rimR: 0.4, knobs: 14, chevron: true, holes: true }),
      ROD('esteira', 'Roda de Esteira de Tanque', 'Dentada e indestrutível.', 0.4, 1.8, 0.45, 260, 0.12, 18000, { tire: '#3a3f44', rim: '#5a5f66', rimR: 0.75, knobs: 18, holes: true }),
      ROD('monstro2', 'Pneu Monstro Turbinado', 'Ainda maior e mais bravo.', 0.68, 2.3, 0.45, 280, 0.11, 22000, { tire: '#1a1a1a', rim: '#73eff7', rimR: 0.45, knobs: 16, holes: true }),
      ROD('ouro', 'Roda de Ouro', 'Ostentação pura. Roda bem, inclusive.', 0.36, 1.2, 0.3, 140, 0.06, 30000, { tire: '#1a1a1a', rim: '#ffcd38', rimR: 0.65, cap: true })
    ],
    acessorios: [
      ACC('mola_cama', 'Mola de Cama Velha', 'Pulinho tímido. Botão PULAR.', 'mola', 0.1, 20, 0, 300, { jump: 4, pal: '#9aa3ab' }),
      ACC('mola', 'Mola de Colchão', 'Dá um pulinho. Libera o botão PULAR.', 'mola', 0.15, 30, 0, 800, { jump: 5, pal: '#d9dee2' }),
      ACC('amortecedor', 'Amortecedor a Gás', 'Pulo firme e controlado.', 'mola', 0.22, 45, 0.01, 1500, { jump: 6, pal: '#3b5dc9' }),
      ACC('pulapula', 'Lona de Pula-Pula', 'Diversão garantida. Botão PULAR.', 'mola', 0.18, 35, 0, 2500, { jump: 7, pal: '#38b764' }),
      ACC('molao', 'Mola de Caminhão', 'Pula alto de verdade.', 'mola', 0.3, 60, 0.02, 3500, { jump: 8, pal: '#b13e53' }),
      ACC('mola_trem', 'Mola de Vagão', 'Pulo de trem descarrilado.', 'mola', 0.45, 80, 0.03, 7000, { jump: 9.5, pal: '#5a5f66' }),
      ACC('catapulta', 'Catapulta de Elástico', 'Arremessa o carro pro alto.', 'mola', 0.4, 70, 0.02, 14000, { jump: 11, pal: '#c9a227' }),
      ACC('bombinha', 'Bombinha de Festa', 'Empurrãozinho barulhento. TURBO.', 'rojao', 0.08, 15, 0, 400, { thrust: 6, fuel: 1.5, pal: '#38b764' }),
      ACC('extintor', 'Extintor de Incêndio', 'Jato de pó pra trás. TURBO.', 'rojao', 0.2, 40, 0.01, 900, { thrust: 8, fuel: 3, pal: '#d62c1a' }),
      ACC('rojao', 'Rojão de São João', 'Empurrão curtinho. Libera o TURBO.', 'rojao', 0.15, 25, 0, 1500, { thrust: 9, fuel: 2.5, pal: '#d62c1a' }),
      ACC('nitro', 'Garrafa de Nitro', 'Pouco combustível, muita força.', 'rojao', 0.2, 35, 0.01, 3500, { thrust: 12, fuel: 2, pal: '#41a6f6' }),
      ACC('foguete', 'Foguete de Sucata', 'Turbo forte e mais combustível.', 'foguete', 0.4, 60, 0.03, 6000, { thrust: 15, fuel: 4, pal: '#c9d1d9' }),
      ACC('reveillon', 'Foguetão de Réveillon', 'Dura bastante e faz festa.', 'foguete', 0.35, 50, 0.02, 8000, { thrust: 13, fuel: 5, pal: '#ffcd38' }),
      ACC('poscombustor', 'Pós-combustor de Jato', 'Força de avião de caça.', 'foguete', 0.55, 80, 0.04, 16000, { thrust: 20, fuel: 3.5, pal: '#3a3f44' }),
      ACC('propulsor', 'Propulsor Espacial', 'O melhor turbo que existe.', 'foguete', 0.6, 90, 0.05, 32000, { thrust: 24, fuel: 6, pal: '#f2f2f2' }),
      ACC('asa_papelao', 'Asa de Papelão', 'Plana um pouquinho.', 'asa', 0.05, 10, 0, 300, { lift: 0.5, pal: '#c8a06a' }),
      ACC('guardachuva', 'Guarda-chuva Aberto', 'Segura a queda, estilo Mary Poppins.', 'asa', 0.06, 12, 0, 600, { lift: 0.7, pal: '#d62c1a' }),
      ACC('asalona', 'Asa de Lona', 'Plana nas quedas. Com um foguete: o carro VOA!', 'asa', 0.1, 20, 0, 1200, { lift: 1, pal: '#e2cf9a' }),
      ACC('asadelta', 'Asa-delta Dobrada', 'Sustenta bem no ar.', 'asa', 0.12, 30, 0.01, 2600, { lift: 1.3, pal: '#41a6f6' }),
      ACC('asaalu', 'Asa de Alumínio', 'Sustenta mais no ar. Com foguete: voa mais.', 'asa', 0.18, 45, 0.02, 5000, { lift: 1.6, pal: '#c9d1d9' }),
      ACC('tecoteco', 'Asa de Teco-teco', 'Asa de avião de verdade.', 'asa', 0.25, 60, 0.02, 9000, { lift: 2, pal: '#ffcd38' }),
      ACC('asacarbono', 'Asa de Fibra de Carbono', 'Leve e sustenta muito.', 'asa', 0.15, 70, 0.03, 18000, { lift: 2.4, pal: '#3a3a42' }),
      ACC('galao', 'Galão de Gasolina', '+1,5 s de combustível para foguetes.', 'tanque', 0.2, 25, 0, 700, { fuelExtra: 1.5, pal: '#d62c1a' }),
      ACC('reserva', 'Tanque Reserva', '+3 s de combustível para foguetes.', 'tanque', 0.35, 45, 0.01, 2400, { fuelExtra: 3, pal: '#38b764' }),
      ACC('tambor_comb', 'Tambor de Combustível', '+5 s de combustível para foguetes.', 'tanque', 0.6, 70, 0.02, 6000, { fuelExtra: 5, pal: '#3b5dc9' }),
      ACC('lastro', 'Lastro de Chumbo', 'Peso puro: abaixa o centro de gravidade.', 'lastro', 0.8, 150, 0.03, 200, { pal: '#5a5f66' }),
      ACC('bigorna', 'Bigorna', 'Mais peso ainda. Prende o carro no chão.', 'lastro', 1.4, 250, 0.05, 600, { pal: '#2a2e33' }),
      ACC('giroscopio', 'Giroscópio de Brinquedo', 'Ajuda o carro a ficar de pé.', 'giro', 0.12, 30, 0, 1200, { stab: 0.5, pal: '#c9a227' }),
      ACC('giroscopio2', 'Giroscópio de Satélite', 'Quase impossível de capotar.', 'giro', 0.25, 60, 0.02, 6500, { stab: 1, pal: '#73eff7' }),
      ACC('ima', 'Ímã de Geladeira Gigante', 'Puxa moedas de perto.', 'ima', 0.15, 30, 0, 900, { magnet: 1.5, pal: '#d62c1a' }),
      ACC('ima2', 'Eletroímã de Ferro-Velho', 'Puxa moedas de longe.', 'ima', 0.4, 70, 0.02, 5500, { magnet: 3, pal: '#3b5dc9' }),
      ACC('compressor', 'Turbo-compressor', '+10% de potência nos motores.', 'compressor', 0.2, 40, 0.01, 3000, { boost: 0.1, pal: '#b7b7b7' }),
      ACC('compressor2', 'Turbo Duplo', '+20% de potência nos motores.', 'compressor', 0.35, 60, 0.02, 9000, { boost: 0.2, pal: '#ffcd38' }),
      ACC('airbag', 'Airbag de Boia', 'O piloto toma 30% menos dano.', 'airbag', 0.08, 25, 0, 1500, { airbag: 0.3, pal: '#ff9a1a' }),
      ACC('airbag2', 'Airbag de Carro de Luxo', 'O piloto toma 55% menos dano.', 'airbag', 0.12, 40, 0, 6000, { airbag: 0.55, pal: '#f2f2f2' })
    ],
    design: [
      DES('ferrugem', 'Ferrugem Raiz', 'A cor original de fábrica: laranja-oxidado.', 'rust', ['#a0522d', '#c9733f', '#6e3519'], 0),
      DES('cinza', 'Primer Cinza', 'Ia pintar depois. Nunca pintou.', 'solid', ['#8a8f94', '#aab0b6', '#5a5f64'], 100),
      DES('branco', 'Branco Geladeira', 'Limpinho por 5 minutos.', 'solid', ['#e8e8e0', '#ffffff', '#a8a8a0'], 150),
      DES('preto', 'Preto Fosco', 'Discreto e malvado.', 'solid', ['#2a2a2e', '#4a4a52', '#121216'], 200, { prot: 0.01 }),
      DES('bege', 'Bege Kombi', 'Nostalgia em tinta.', 'solid', ['#d8c8a0', '#efe2c0', '#a8986e'], 250, { coins: 0.03 }),
      DES('vermelho', 'Vermelho Bombeiro', 'Vermelho é mais rápido. Todo mundo sabe.', 'solid', ['#d62c1a', '#f05a4a', '#8a1a10'], 300, { power: 0.02 }),
      DES('amarelo', 'Amarelo Táxi', 'Ninguém deixa de ver.', 'solid', ['#ffcd38', '#ffe27a', '#c99a10'], 300, { coins: 0.04 }),
      DES('silvertape', 'Fita Silver Tape', 'Conserta tudo. +8% de proteção.', 'tape', ['#6f8796', '#c8ccd0', '#465a66'], 400, { prot: 0.08 }),
      DES('verdelimao', 'Verde Limão', 'Brilha no escuro (quase).', 'solid', ['#9ae63a', '#c2ff6a', '#5a9a1a'], 450, { grip: 0.02 }),
      DES('rosa', 'Rosa Choque', 'Estiloso e corajoso.', 'solid', ['#ff4a9a', '#ff8ac0', '#b01a60'], 500, { coins: 0.05 }),
      DES('roxo', 'Roxo Berinjela', 'Cor de quem sabe o que quer.', 'solid', ['#6a2a8a', '#9a4aba', '#3a1050'], 550, { prot: 0.02 }),
      DES('laranja', 'Laranja Cone', 'Cor de obra. Combina com o carro.', 'solid', ['#ff7a1a', '#ffa04a', '#b04a0a'], 600, { grip: 0.03 }),
      DES('turquesa', 'Turquesa Piscina', 'Refrescante.', 'solid', ['#2ab8b8', '#5ae0e0', '#127070'], 650, { coins: 0.05 }),
      DES('vinho', 'Vinho Tinto', 'Elegância de garagem.', 'solid', ['#7a1a2a', '#a83a4a', '#4a0a14'], 700, { prot: 0.03 }),
      DES('spray', 'Spray Azul Turbo', 'Azul deixa mais rápido. +6% de potência.', 'solid', ['#2a6fd1', '#5c9bf0', '#163f80'], 800, { power: 0.06 }),
      DES('listras', 'Listras de Corrida', 'Duas faixas brancas. +5% de potência.', 'stripes', ['#2a6fd1', '#ffffff', '#163f80'], 900, { power: 0.05 }),
      DES('bolinhas', 'Bolinhas', 'Divertido e sem vergonha. +8% de moedas.', 'dots', ['#d62c1a', '#ffffff', '#8a1a10'], 1000, { coins: 0.08 }),
      DES('verdeexercito', 'Verde Exército', '+6% de proteção.', 'solid', ['#4b5d2e', '#6b7f3a', '#2f3a1c'], 1100, { prot: 0.06 }),
      DES('listrasvermelhas', 'Faixas de Rali', 'Vermelho com branco. +4% potência e aderência.', 'stripes', ['#d62c1a', '#ffffff', '#8a1a10'], 1300, { power: 0.04, grip: 0.04 }),
      DES('xadrez', 'Xadrez de Bandeira', 'Clima de chegada. +6% de moedas e potência.', 'checker', ['#f2f2f2', '#111111', '#888888'], 1500, { coins: 0.06, power: 0.04 }),
      DES('zebra', 'Zebra', 'Listras selvagens. +7% de proteção.', 'zebra', ['#f2f2f2', '#111111', '#888888'], 1700, { prot: 0.07 }),
      DES('chamas', 'Adesivo de Chamas', 'Chamas dão +12% de potência.', 'flames', ['#262626', '#4a4a4a', '#0d0d0d'], 2000, { power: 0.12 }),
      DES('onca', 'Onça Pintada', 'Rainha do mato. +6% de aderência e proteção.', 'onca', ['#e0a040', '#f2c070', '#3a2410'], 2200, { grip: 0.06, prot: 0.06 }),
      DES('bolinhasazuis', 'Bolinhas Azuis', '+10% de moedas.', 'dots', ['#2a6fd1', '#ffffff', '#163f80'], 2400, { coins: 0.1 }),
      DES('chamasazuis', 'Chamas Azuis', 'Mais quentes que as vermelhas. +14% de potência.', 'flames', ['#141e3a', '#2a3a6a', '#0a0f20'], 2800, { power: 0.14, flameCols: ['#e0f8ff', '#41a6f6', '#2a3ac9'] }),
      DES('camuflado', 'Camuflado de Lona', 'Lona de caminhão. +12% de proteção.', 'camo', ['#4b5d2e', '#6b7f3a', '#2f3a1c'], 3000, { prot: 0.12, grip: 0.05 }),
      DES('camodeserto', 'Camuflado Deserto', '+10% proteção, +5% aderência.', 'camo', ['#c8a868', '#e0c890', '#8a6a3a'], 3300, { prot: 0.1, grip: 0.05, camoCols: ['#8a6a3a', '#a08050', '#6a4a2a'] }),
      DES('camoneve', 'Camuflado Neve', '+11% de proteção.', 'camo', ['#d9dee2', '#ffffff', '#8a95a0'], 3600, { prot: 0.11, camoCols: ['#8a95a0', '#b8c0c8', '#5a6470'] }),
      DES('camourbano', 'Camuflado Urbano', '+9% proteção, +5% potência.', 'camo', ['#5a5f66', '#8a8f94', '#2a2e33'], 3900, { prot: 0.09, power: 0.05, camoCols: ['#2a2e33', '#8a8f94', '#c4c8cc'] }),
      DES('dourado', 'Dourado Ostentação', 'Brilha de longe. +20% de moedas.', 'chrome', ['#c9a227', '#ffe27a', '#8a6a10'], 4200, { coins: 0.2 }),
      DES('cromado', 'Cromado de Calota', 'Brilha tanto que atrai moedas. +30% de moedas.', 'chrome', ['#aeb8c2', '#eef3f7', '#6c7a86'], 4500, { prot: 0.03, coins: 0.3 }),
      DES('xadrezvermelho', 'Xadrez de Piquenique', '+8% de moedas e aderência.', 'checker', ['#d62c1a', '#ffffff', '#8a1a10'], 5000, { coins: 0.08, grip: 0.08 }),
      DES('listrasouro', 'Listras Douradas', 'Preto com ouro. +8% potência, +12% moedas.', 'stripes', ['#1a1a1a', '#ffcd38', '#000000'], 5500, { power: 0.08, coins: 0.12 }),
      DES('tapepreta', 'Fita Preta de Eletricista', '+14% de proteção.', 'tape', ['#3a3a3a', '#141414', '#1a1a1a'], 6000, { prot: 0.14 }),
      DES('neon', 'Neon Verde', 'Brilha na noite. +8% em tudo menos proteção.', 'stripes', ['#0a1a0a', '#3aff6a', '#000000'], 6500, { power: 0.08, coins: 0.08, grip: 0.08 }),
      DES('oncapreta', 'Onça Preta', 'Rara e perigosa. +10% de aderência e proteção.', 'onca', ['#2a2a2e', '#4a4a52', '#0a0a0a'], 7000, { grip: 0.1, prot: 0.1 }),
      DES('chamasverdes', 'Chamas Tóxicas', 'Verdes e assustadoras. +16% de potência.', 'flames', ['#0f1a0f', '#2a3a2a', '#050a05'], 7500, { power: 0.16, flameCols: ['#e0ffd0', '#3aff6a', '#1a8a2a'] }),
      DES('arcoiris', 'Arco-íris da Gambiarra', 'Um pouquinho de tudo: +6% em tudo.', 'rainbow', ['#e74c3c', '#ff8a7a', '#9e2b20'], 8000, { prot: 0.06, power: 0.06, coins: 0.15, grip: 0.06 }),
      DES('cromadopreto', 'Cromo Negro', 'Espelho escuro. +10% proteção e moedas.', 'chrome', ['#3a3f44', '#8a95a0', '#141618'], 9000, { prot: 0.1, coins: 0.1 }),
      DES('galaxia', 'Galáxia', 'Pintura de van dos anos 80. +10% potência e moedas.', 'dots', ['#1a1040', '#ffffff', '#0a0820'], 10000, { power: 0.1, coins: 0.1 }),
      DES('bandeira', 'Verde e Amarelo', 'Torcida organizada. +8% em tudo.', 'stripes', ['#2a9a3a', '#ffcd38', '#1a6a28'], 12000, { prot: 0.08, power: 0.08, coins: 0.08, grip: 0.08 }),
      DES('ouropuro', 'Ouro Maciço', 'Puro exagero. +40% de moedas.', 'chrome', ['#ffcd38', '#fff6c8', '#c99a10'], 16000, { coins: 0.4, prot: 0.04 }),
      DES('lendario', 'Pintura Lendária', 'Chamas sobre cromo. +10% em tudo.', 'flames', ['#aeb8c2', '#eef3f7', '#6c7a86'], 25000, { prot: 0.1, power: 0.1, coins: 0.1, grip: 0.1 }),
      DES('arcoirisneon', 'Arco-íris Neon', 'O máximo da gambiarra. +12% em tudo.', 'rainbow', ['#ff4a9a', '#ff8ac0', '#b01a60'], 40000, { prot: 0.12, power: 0.12, coins: 0.2, grip: 0.12 })
    ],
    garagem: [
      { id: 'g6x4', name: 'Garagem de Fundo de Quintal', desc: 'Grade de 6 x 4 para montar o carro.', price: 0, cols: 6, rows: 4 },
      { id: 'g7x4', name: 'Puxadinho', desc: 'Grade de 7 x 4. Um pouquinho mais de espaço.', price: 600, cols: 7, rows: 4 },
      { id: 'g8x5', name: 'Galpão Alugado', desc: 'Grade de 8 x 5. Cabe um carro maior.', price: 1500, cols: 8, rows: 5 },
      { id: 'g9x5', name: 'Borracharia', desc: 'Grade de 9 x 5.', price: 3000, cols: 9, rows: 5 },
      { id: 'g10x6', name: 'Oficina de Verdade', desc: 'Grade de 10 x 6. Monte o que quiser.', price: 6000, cols: 10, rows: 6 },
      { id: 'g12x7', name: 'Hangar Abandonado', desc: 'Grade de 12 x 7. Carro de tamanho absurdo.', price: 15000, cols: 12, rows: 7 }
    ]
  };

  // abas da garagem
  const CATEGORIES = [
    { key: 'estrutura', label: 'Estrutura', icon: '🧱', place: true },
    { key: 'rodas', label: 'Rodas', icon: '🛞', place: true },
    { key: 'motor', label: 'Motor', icon: '⚙️', place: true },
    { key: 'vidro', label: 'Vidro', icon: '🪟', place: true },
    { key: 'acessorios', label: 'Extras', icon: '🚀', place: true },
    { key: 'design', label: 'Pintura', icon: '🎨' },
    { key: 'garagem', label: 'Garagem', icon: '🏚️' }
  ];

  // banco do piloto (peça única e obrigatória)
  const PILOTO = { id: 'piloto', name: 'Banco do Piloto', mass: 0.22, hp: 45, prot: 0 };

  // ---------- obstáculos: comportamento e em que fase aparecem pela primeira vez ----------
  const OBSTACLES = {
    caixa: { name: 'Caixote', kind: 'quebra', desc: 'Quebra fácil.', unlock: 1, w: 3 },
    pedra: { name: 'Pedra', kind: 'quebra', desc: 'Dura. Bata forte ou passe por cima.', unlock: 1, w: 3 },
    rampa: { name: 'Rampa', kind: 'ajuda', desc: 'Joga o carro pro alto.', unlock: 1, w: 1 },
    cerca: { name: 'Cerca de Madeira', kind: 'quebra', desc: 'Quebra fácil, mas segura o carro.', unlock: 2, w: 2 },
    pneus: { name: 'Pilha de Pneus', kind: 'quebra', desc: 'Quica e empurra o carro de volta.', unlock: 3, w: 2 },
    lama: { name: 'Lamaçal', kind: 'freia', desc: 'Freia o carro. Entre com velocidade!', unlock: 4, w: 2 },
    tambor: { name: 'Tambor', kind: 'quebra', desc: 'Pesado, dá pra empurrar.', unlock: 6, w: 2 },
    pregos: { name: 'Tábua de Pregos', kind: 'fere', desc: 'Fura os pneus.', unlock: 8, w: 2 },
    tora: { name: 'Tora Rolando', kind: 'rola', desc: 'Rola morro abaixo na sua direção.', unlock: 10, w: 2 },
    barril: { name: 'Barril Explosivo', kind: 'explode', desc: 'EXPLODE na batida e arremessa tudo.', unlock: 12, w: 2 },
    mola: { name: 'Trampolim', kind: 'ajuda', desc: 'Lança o carro pra cima.', unlock: 14, w: 1 },
    oleo: { name: 'Mancha de Óleo', kind: 'freia', desc: 'As rodas escorregam.', unlock: 16, w: 2 },
    barreira: { name: 'Barreira de Concreto', kind: 'quebra', desc: 'Muito dura. Melhor pular.', unlock: 19, w: 2 },
    arame: { name: 'Arame Farpado', kind: 'fere', desc: 'Arranha tudo que encosta.', unlock: 22, w: 2 },
    areia: { name: 'Areia Fofa', kind: 'freia', desc: 'Freia e as rodas patinam.', unlock: 26, w: 2 },
    tijolos: { name: 'Muro de Tijolos', kind: 'quebra', desc: 'Desmorona em pedaços pesados.', unlock: 30, w: 2 },
    botijao: { name: 'Botijão de Gás', kind: 'explode', desc: 'Explosão enorme.', unlock: 35, w: 2 },
    mina: { name: 'Mina Terrestre', kind: 'explode', desc: 'Escondida no chão. Explode quando a roda passa.', unlock: 40, w: 2 },
    // obstáculos aéreos: atrapalham quem pula alto ou voa
    balao: { name: 'Balões de Gás', kind: 'aereo', air: true, desc: 'Flutuam no céu e EXPLODEM se você voar neles.', unlock: 18, w: 2 },
    fio: { name: 'Fio de Alta Tensão', kind: 'aereo', air: true, desc: 'Choque elétrico: fere e desliga o turbo e o voo.', unlock: 21, w: 2 },
    urubu: { name: 'Bando de Urubus', kind: 'aereo', air: true, desc: 'Voam na sua direção. Quanto mais rápido, pior a batida.', unlock: 25, w: 2 },
    viga: { name: 'Viga Suspensa', kind: 'aereo', air: true, desc: 'Viga de aço pendurada no guindaste. Não quebra!', unlock: 31, w: 2 },
    drone: { name: 'Drone Bomba', kind: 'aereo', air: true, desc: 'Sobe e desce no céu e explode no contato.', unlock: 38, w: 2 },
    // contra quem voa
    teto: { name: 'Túnel de Pedra', kind: 'aereo', feature: true, desc: 'Montanha alta demais pra voar por cima: tem que passar por dentro.', unlock: 60, w: 0 },
    vento: { name: 'Rajada de Vento', kind: 'aereo', feature: true, desc: 'Empurra pra baixo e pra trás quem estiver no ar.', unlock: 80, w: 0 },
    canhao: { name: 'Canhão de Rojão', kind: 'explode', desc: 'Atira rojões em quem pula alto ou voa. Dá pra quebrar batendo.', unlock: 120, w: 2 }
  };

  // ---------- regiões do mapa (cada uma com seu cenário): 25 regiões x 20 fases = 500 ----------
  const REGIONS = [
    { scene: 'campo', name: 'Estradinha de Terra', theme: { sky1: '#7ec8f0', sky2: '#d8f1ff', hill: '#9fc98a', ground: '#8b5a2b', top: '#5fa83a', rock: '#8a8278' } },
    { scene: 'ferrovelho', name: 'Morro do Ferro-Velho', theme: { sky1: '#f6b26b', sky2: '#ffe5c2', hill: '#c9a074', ground: '#7a4b25', top: '#9c7a3c', rock: '#7d7369' } },
    { scene: 'praia', name: 'Praia do Gambiarrão', theme: { sky1: '#5fc3f0', sky2: '#e6f7ff', hill: '#2f8fb8', ground: '#d9b26a', top: '#f0d58c', rock: '#a89880' } },
    { scene: 'pedreira', name: 'Pedreira Abandonada', theme: { sky1: '#9fb6c9', sky2: '#e3e9ee', hill: '#a5a5a0', ground: '#6b6660', top: '#8d8a80', rock: '#5e5a55' } },
    { scene: 'canavial', name: 'Canavial do Interior', theme: { sky1: '#f2c46b', sky2: '#fff0c8', hill: '#8fae4a', ground: '#7a4a2a', top: '#a8c24a', rock: '#8a7a68' } },
    { scene: 'lixao', name: 'Lixão Radical', theme: { sky1: '#a3b86c', sky2: '#e9f0c9', hill: '#7f8c4a', ground: '#4f4a35', top: '#6f7a3a', rock: '#5a5648' } },
    { scene: 'sertao', name: 'Sertão Rachado', theme: { sky1: '#f0a050', sky2: '#ffe0a8', hill: '#c98a4a', ground: '#a8643a', top: '#c8904a', rock: '#9a7a60' } },
    { scene: 'favela', name: 'Morro da Gambiarra', theme: { sky1: '#6fb0e8', sky2: '#f2e6d8', hill: '#b07a5a', ground: '#7a4a30', top: '#9a6a40', rock: '#7a6a60' } },
    { scene: 'serra', name: 'Serra da Gambiarra', theme: { sky1: '#5d8fc9', sky2: '#cfe3f7', hill: '#4f7c5a', ground: '#4b3a2a', top: '#3f8a3c', rock: '#6d6a66' } },
    { scene: 'pantanal', name: 'Pantanal Atolado', theme: { sky1: '#8ac0c8', sky2: '#e8f4e0', hill: '#4a7a4a', ground: '#4a3a24', top: '#5a8a3a', rock: '#6a6a58' } },
    { scene: 'desmanche', name: 'Trilha do Desmanche', theme: { sky1: '#c96b5d', sky2: '#f7d6cf', hill: '#8a5a4f', ground: '#5a3626', top: '#8a5a2a', rock: '#6b5650' } },
    { scene: 'cidade', name: 'Centro da Cidade', theme: { sky1: '#8a9ab8', sky2: '#e0e4ec', hill: '#5a6278', ground: '#4a4a50', top: '#6a6a70', rock: '#7a7a80' } },
    { scene: 'floresta', name: 'Floresta Amazônica', theme: { sky1: '#6ab08a', sky2: '#d8f0d0', hill: '#1f5a2a', ground: '#3a2a18', top: '#2a7a2a', rock: '#5a5a48' } },
    { scene: 'neve', name: 'Serra Congelada', theme: { sky1: '#a8c8e8', sky2: '#f4f8ff', hill: '#d8e4f0', ground: '#6a7a8a', top: '#f4f8ff', rock: '#8a96a4' } },
    { scene: 'cemiterio', name: 'Cemitério de Carros', theme: { sky1: '#1a1a30', sky2: '#4a4a6a', hill: '#2a2a3a', ground: '#2a2420', top: '#3a4a2a', rock: '#4a4a50' } },
    { scene: 'canion', name: 'Cânion Vermelho', theme: { sky1: '#e88a4a', sky2: '#ffd8b0', hill: '#b4502a', ground: '#8a3a1a', top: '#c0602a', rock: '#9a4a2a' } },
    { scene: 'vulcao', name: 'Vulcão do Ferro-Velho', theme: { sky1: '#3b1f2b', sky2: '#a8452f', hill: '#4a2a2a', ground: '#2a1a16', top: '#7a2e12', rock: '#3d3533' } },
    { scene: 'usina', name: 'Usina Abandonada', theme: { sky1: '#7a8a6a', sky2: '#d8dcc0', hill: '#5a6050', ground: '#3a3a32', top: '#5a6a3a', rock: '#6a6a60' } },
    { scene: 'geleira', name: 'Geleira do Fim do Mundo', theme: { sky1: '#4a6a9a', sky2: '#c8e0f8', hill: '#9ac8e8', ground: '#4a7aa8', top: '#d8f0ff', rock: '#7aa8c8' } },
    { scene: 'tempestade', name: 'Tempestade Elétrica', theme: { sky1: '#1a2030', sky2: '#4a5468', hill: '#2a3040', ground: '#2a2a2a', top: '#3a4a3a', rock: '#4a4a4a' } },
    { scene: 'lua', name: 'Lua de Lata', g: -4.5, theme: { sky1: '#05050c', sky2: '#14142a', hill: '#6a6a72', ground: '#8a8a90', top: '#b4b4ba', rock: '#5a5a62' } },
    { scene: 'marte', name: 'Marte Enferrujado', g: -6.5, theme: { sky1: '#c87a4a', sky2: '#f0c8a0', hill: '#a04a2a', ground: '#7a2a14', top: '#b4502a', rock: '#8a3a20' } },
    { scene: 'inferno', name: 'Inferno da Gambiarra', theme: { sky1: '#14121f', sky2: '#4a2a5e', hill: '#2c2140', ground: '#1c1626', top: '#5e2a7a', rock: '#3a3348' } },
    { scene: 'abismo', name: 'Abismo Sem Fundo', theme: { sky1: '#000000', sky2: '#1a0a2a', hill: '#14081e', ground: '#120a18', top: '#3a1a5a', rock: '#2a1a3a' } },
    { scene: 'fim', name: 'O Fim da Gambiarra', theme: { sky1: '#200000', sky2: '#6a0a0a', hill: '#3a0a0a', ground: '#1a0808', top: '#8a1a1a', rock: '#4a1a1a' } }
  ];
  const PER_REGION = 20;
  const TOTAL_LEVELS = REGIONS.length * PER_REGION; // 500

  // monta a definição de cada fase: tudo fica mais difícil conforme avança
  //  t: dificuldade "clássica" (chega no máximo na fase 100)
  //  x: dificuldade extra das fases 100 a 500 (mais obstáculos, túneis, vento, canhões)
  function makeLevelDef(n) {
    const ri = Math.floor((n - 1) / PER_REGION), k = n - ri * PER_REGION;
    const reg = REGIONS[ri];
    const t = Math.min(1, (n - 1) / 99);
    const x = Math.max(0, (n - 100) / (TOTAL_LEVELS - 100));
    const types = {};
    const airTypes = {};
    for (const id in OBSTACLES) {
      const ob = OBSTACLES[id];
      if (ob.unlock > n || ob.feature) continue;
      // obstáculo recém-liberado aparece mais nas fases seguintes
      (ob.air ? airTypes : types)[id] = ob.w * (n - ob.unlock < 3 ? 2.5 : 1) * (id === 'canhao' ? 1 + x * 3 : 1);
    }
    const novos = Object.keys(OBSTACLES).filter(id => OBSTACLES[id].unlock === n);
    const last = n === TOTAL_LEVELS;
    return {
      id: n, region: ri, scene: reg.scene, regionName: reg.name, theme: reg.theme,
      name: last ? 'A Muralha Impossível' : reg.name + ' ' + k,
      gravity: reg.g || -10,
      length: Math.round((280 + 760 * t + 420 * x + (n % 5) * 30) / 10) * 10,
      amp: 1.4 + 9.2 * t + 3 * x, bumps: Math.round(6 + 26 * t + 14 * x), maxSlope: 0.42 + 0.85 * t + 0.15 * x,
      every: Math.max(9, 44 - 28 * t - 7 * x), seed: 1000 + n * 37, diff: t, extra: x,
      types, novos, airTypes, airEvery: Math.max(8, 62 - 34 * t - 18 * x),
      // túneis (não dá pra voar por cima) e rajadas de vento que derrubam quem está no ar
      tunnels: n >= OBSTACLES.teto.unlock ? 1 + Math.floor(t * 1.5 + x * 4) : 0,
      winds: n >= OBSTACLES.vento.unlock ? 1 + Math.floor(t + x * 5) : 0,
      wall: last, // a última fase tem uma muralha que ninguém passa
      reward: Math.round((250 + 110 * Math.min(n, 100) + 60 * Math.max(0, n - 100) + 2500 * t * t) / 10) * 10
    };
  }
  const LEVELS = [];
  for (let n = 1; n <= TOTAL_LEVELS; n++) LEVELS.push(makeLevelDef(n));

  function getPart(cat, id) {
    const list = PARTS[cat];
    return list.find(p => p.id === id) || list[0];
  }

  // ---------- carro montado na grade ----------
  // Cada célula guarda null ou uma string "categoria:id" (ex.: "estrutura:ferro", "rodas:offroad", "piloto").
  function cellPart(code) {
    if (!code) return null;
    if (code === 'piloto') return { cat: 'piloto', part: PILOTO };
    const i = code.indexOf(':');
    const cat = code.slice(0, i), id = code.slice(i + 1);
    if (!PARTS[cat]) return null;
    return { cat, part: getPart(cat, id) };
  }

  function defaultCar() {
    const cols = 6, rows = 4;
    const cells = [];
    for (let r = 0; r < rows; r++) { cells.push(new Array(cols).fill(null)); }
    cells[1][2] = 'piloto';
    cells[1][4] = 'motor:liquidificador';
    for (let c = 0; c < cols; c++) cells[2][c] = 'estrutura:madeira';
    cells[3][1] = 'rodas:carrinho';   // rodas um bloco para dentro: as pontas viram para-choque
    cells[3][4] = 'rodas:carrinho';
    return { cols, rows, cells, design: 'ferrugem' };
  }

  // muda o tamanho da grade mantendo o carro encostado embaixo e centralizado
  function resizeCar(car, cols, rows) {
    const cells = [];
    for (let r = 0; r < rows; r++) cells.push(new Array(cols).fill(null));
    const dc = Math.floor((cols - car.cols) / 2), dr = rows - car.rows;
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) cells[nr][nc] = car.cells[r][c];
    }
    return { cols, rows, cells, design: car.design };
  }

  // posição local (m) do centro de uma célula; y para cima, origem no centro da grade
  function cellPos(car, c, r) {
    return { x: (c - (car.cols - 1) / 2) * CELL, y: ((car.rows - 1) / 2 - r) * CELL };
  }

  // valida as regras de montagem
  function validateCar(car) {
    const erros = [], avisos = [];
    let pilotos = 0, motores = 0, rodas = 0;
    const solid = (r, c) => {
      if (r < 0 || c < 0 || r >= car.rows || c >= car.cols) return false;
      const p = cellPart(car.cells[r][c]);
      return !!p && p.cat !== 'rodas';
    };
    let pr = -1, pc = -1;
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
      const p = cellPart(car.cells[r][c]);
      if (!p) continue;
      if (p.cat === 'piloto') { pilotos++; pr = r; pc = c; }
      if (p.cat === 'motor') motores++;
      if (p.cat === 'rodas') rodas++;
    }
    if (pilotos !== 1) erros.push(pilotos ? 'Só pode ter um banco do piloto.' : 'Coloque o banco do piloto.');
    if (!motores) erros.push('Coloque pelo menos um motor.');
    if (rodas < 2) erros.push('Coloque pelo menos duas rodas.');
    // tudo precisa estar ligado ao piloto
    if (pilotos === 1) {
      const seen = new Set([pr + ',' + pc]);
      const fila = [[pr, pc]];
      while (fila.length) {
        const [r, c] = fila.pop();
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr, nc = c + dc, k = nr + ',' + nc;
          if (!seen.has(k) && solid(nr, nc)) { seen.add(k); fila.push([nr, nc]); }
        }
      }
      let soltas = 0, rodasSoltas = 0;
      for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
        const p = cellPart(car.cells[r][c]);
        if (!p) continue;
        if (p.cat === 'rodas') {
          const preso = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => seen.has((r + dr) + ',' + (c + dc)));
          if (!preso) rodasSoltas++;
        } else if (!seen.has(r + ',' + c)) soltas++;
      }
      if (soltas) erros.push(soltas + ' peça(s) solta(s): tudo precisa estar encostado no resto do carro.');
      if (rodasSoltas) erros.push(rodasSoltas + ' roda(s) sem nada para prender.');
    }
    return { ok: !erros.length, erros, avisos, pilotos, motores, rodas };
  }

  // atributos do carro montado
  function computeStats(car) {
    const d = getPart('design', car.design);
    let mass = 0, mx = 0, my = 0, power = 0, maxSpeed = 0, hp = 0, prot = 0, nprot = 0, wheels = [], grip = 0, nMotor = 0, jump = 0, thrust = 0, fuel = 0, lift = 0, fuelExtra = 0, stab = 0, magnet = 0, boost = 0, airbag = 0;
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
      const cp = cellPart(car.cells[r][c]);
      if (!cp) continue;
      const p = cp.part, pos = cellPos(car, c, r);
      mass += p.mass; mx += p.mass * pos.x; my += p.mass * pos.y;
      hp += p.hp; prot += p.prot || 0; nprot++;
      if (cp.cat === 'motor') { power += p.torque; maxSpeed = Math.max(maxSpeed, p.speed); nMotor++; }
      if (cp.cat === 'rodas') { wheels.push(p); grip += p.grip; }
      if (cp.cat === 'acessorios') {
        if (p.jump) jump = Math.max(jump, p.jump);
        if (p.thrust) { thrust += p.thrust; fuel += p.fuel; }
        if (p.lift) lift += p.lift;
        if (p.fuelExtra) fuelExtra += p.fuelExtra;
        if (p.stab) stab += p.stab;
        if (p.magnet) magnet = Math.max(magnet, p.magnet);
        if (p.boost) boost += p.boost;
        if (p.airbag) airbag = Math.max(airbag, p.airbag);
      }
    }
    const meanR = wheels.length ? wheels.reduce((a, w) => a + w.radius, 0) / wheels.length : 0.3;
    // vários motores: soma a força, a velocidade é a do mais rápido (com um bônus pequeno)
    const speed = maxSpeed * (1 + Math.min(0.25, (nMotor - 1) * 0.08));
    return {
      design: d, mass,
      kg: Math.round(mass * GR.KG_PER_MASS),
      com: mass ? { x: mx / mass, y: my / mass } : { x: 0, y: 0 },
      power: power * (1 + d.power + Math.min(0.4, boost)),
      speed,
      topSpeedKmh: Math.round(speed * meanR * 3.6),
      grip: (wheels.length ? grip / wheels.length : 0) * (1 + d.grip),
      prot: Math.min(0.6, (nprot ? prot / nprot : 0) + d.prot),
      totalHp: hp,
      coinMult: 1 + d.coins,
      powerToWeight: mass ? power / mass : 0,
      nMotor, nWheels: wheels.length,
      jump, thrust: Math.min(thrust, 24), fuel: thrust ? fuel + fuelExtra : 0, lift: Math.min(lift, 4),
      stab: Math.min(stab, 1.5), magnet, boost: Math.min(0.4, boost), airbag,
      canFly: thrust > 0 && lift > 0
    };
  }

  GR.PARTS = PARTS;
  GR.PILOTO = PILOTO;
  GR.CATEGORIES = CATEGORIES;
  GR.LEVELS = LEVELS;
  GR.REGIONS = REGIONS;
  GR.PER_REGION = PER_REGION;
  GR.OBSTACLES = OBSTACLES;
  GR.CELL = CELL;
  GR.getPart = getPart;
  GR.cellPart = cellPart;
  GR.cellPos = cellPos;
  GR.defaultCar = defaultCar;
  GR.resizeCar = resizeCar;
  GR.validateCar = validateCar;
  GR.computeStats = computeStats;
  GR.KG_PER_MASS = 250;
})(typeof window !== 'undefined' ? window : globalThis);
