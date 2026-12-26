// Modelo do projeto: criação, modelos prontos e leitura de arquivo.
import { CFG, PRECOS, achaComodos, dentro } from './geo.js';
import { MAX_PAVIMENTOS, migra } from './andares.js';
import { mobilia } from './mobilia.js';
import { MOVEIS, novoMovel } from './moveis.js';
import { PISOS } from './desenho.js';

let cont = 0;
export const novoId = () => Date.now().toString(36) + (cont++).toString(36);

export const ABERTURAS = {
  porta: { n: 'Porta', tipo: 'porta', larg: 80, alt: 210, peitoril: 0 },
  correr: { n: 'Porta de correr', tipo: 'correr', larg: 200, alt: 210, peitoril: 0 },
  vao: { n: 'Vão livre', tipo: 'vao', larg: 120, alt: 220, peitoril: 0 },
  portao: { n: 'Portão', tipo: 'portao', larg: 300, alt: 230, peitoril: 0 },
  janela: { n: 'Janela', tipo: 'janela', larg: 150, alt: 110, peitoril: 100 },
  basculante: { n: 'Janela de banheiro', tipo: 'janela', larg: 60, alt: 60, peitoril: 150 },
};

/** Medidas comuns: [largura, altura, peitoril] em cm. */
export const COMUNS = {
  porta: [[60], [70], [80], [90], [100]], correr: [[120], [160], [200], [300]], vao: [[80], [100], [150], [200]], portao: [[250], [300], [500]],
  janela: [[60, 60, 150], [100, 100, 110], [120, 100, 110], [150, 110, 100], [200, 120, 100]],
};

/** Planta de um andar só. Os modelos usam este formato; migra() faz dela uma obra. */
export const vazio = () => ({ v: 1, nome: 'Minha planta', paredes: [], aberturas: [], moveis: [], comodos: [], cfg: { ...CFG, corParede: '#f3efe8', precos: {} } });

/** comodos: [x, y, nome, piso, azulejo, ambiente]. Com ambiente, os móveis são escolhidos pelo mobiliador. */
function monta(nome, paredes, aberturas, comodos, moveis = []) {
  const p = vazio(); p.nome = nome;
  p.paredes = paredes.map(([x1, y1, x2, y2, esp = 15]) => ({ id: novoId(), a: { x: x1, y: y1 }, b: { x: x2, y: y2 }, esp }));
  p.aberturas = aberturas.map(([i, t, tipo, o]) => { const { n, ...d } = ABERTURAS[tipo]; return { id: novoId(), parede: p.paredes[i].id, t, inv: false, lado: 1, ...d, ...o }; });
  p.comodos = comodos.map(([x, y, nome, piso, azulejo]) => ({ id: novoId(), x, y, nome, piso, azulejo: !!azulejo }));
  p.moveis = moveis.map(([tipo, x, y, graus = 0, o]) => ({ id: novoId(), ...novoMovel(tipo, x, y), rot: graus * Math.PI / 180, ...o }));
  const faces = achaComodos(p.paredes);
  for (const [x, y, , , , amb] of comodos) {
    const c = amb && faces.comodos.find(c => dentro({ x, y }, c.eixo));
    if (c) p.moveis.push(...mobilia(c, p, amb).map(o => ({ id: novoId(), ...o })));
  }
  return p;
}

export const MODELOS = {
  vazio,
  casa: () => monta('Casa com 2 quartos', [
    [0, 0, 960, 0], [960, 0, 960, 720], [960, 720, 0, 720], [0, 720, 0, 0],
    [500, 0, 500, 720], [0, 300, 500, 300], [500, 300, 960, 300], [500, 415, 960, 415], [670, 415, 670, 720],
  ], [
    [2, 560 + 0, 'porta', { larg: 90, lado: 1 }], // entrada, pela sala
    [3, 210, 'correr'], [0, 160, 'janela'], [0, 730, 'janela'], [1, 570, 'janela', { larg: 120 }], [2, 375, 'basculante'],
    [4, 357, 'vao', { larg: 90 }], [5, 370, 'vao', { larg: 160 }],
    [6, 70, 'porta', { lado: -1 }], [7, 75, 'porta', { larg: 70, lado: 1 }], [7, 240, 'porta', { lado: 1 }],
  ], [
    [250, 500, 'Sala', 'madeira'], [250, 150, 'Cozinha', 'claro'], [730, 150, 'Quarto do casal', 'madeira'], [585, 560, 'Banheiro', 'ceramica', true], [815, 560, 'Quarto', 'madeira'], [730, 357, 'Corredor', 'madeira'],
  ], [
    ['tapete', 135, 510], ['sofa3', 130, 354, 0], ['centro', 130, 510], ['rack', 130, 691, 180], ['poltrona', 450, 520, 90], ['planta', 262, 680],
    ['geladeira', 46, 46, 0], ['bancada', 160, 38, 0], ['fogao', 268, 39, 0], ['aereo', 360, 26, 0], ['balcao', 360, 38, 0], ['mesa4', 410, 180, 90],
    ['casal', 750, 110, 0], ['criado', 650, 30, 0], ['criado', 850, 30, 0], ['roupa', 540, 115, 270, { l: 160 }], ['comoda', 929.5, 200, 90],
    ['box', 586, 672, 180, { l: 150, p: 80 }], ['vaso', 541, 592, 270], ['pia', 531, 528, 270, { l: 60 }],
    ['solteiro', 900, 610, 180], ['escrivaninha', 755, 682, 180, { l: 110 }], ['cadesc', 755, 617, 0], ['roupa', 923, 458, 90, { l: 70 }],
    ['arvore', -220, 120], ['carro', 1120, 480, 0],
  ]),
  casa1: () => monta('Casa com 1 quarto', [
    [0, 0, 780, 0], [780, 0, 780, 620], [780, 620, 0, 620], [0, 620, 0, 0], [0, 300, 780, 300], [360, 0, 360, 300], [530, 0, 530, 300],
  ], [
    [2, 180, 'porta', { larg: 90 }], [3, 170, 'janela'], [2, 560, 'janela'], [0, 180, 'janela'], [0, 445, 'basculante'], [0, 655, 'janela', { larg: 120 }],
    [4, 305, 'porta', { lado: -1, inv: true }], [4, 445, 'porta', { larg: 70, lado: -1 }], [4, 655, 'vao', { larg: 130 }],
  ], [[180, 150, 'Quarto', 'madeira', false, 'casal'], [445, 150, 'Banheiro', 'ceramica', true, 'banheiro'], [655, 150, 'Cozinha', 'claro', false, 'cozinha'], [390, 460, 'Sala', 'madeira', false, 'sala']]),
  casa3: () => monta('Casa com 3 quartos', [
    [0, 0, 1200, 0], [1200, 0, 1200, 820], [1200, 820, 0, 820], [0, 820, 0, 0], [380, 0, 380, 440], [540, 0, 540, 330], [870, 0, 870, 330],
    [380, 330, 1200, 330], [0, 440, 1200, 440], [520, 440, 520, 820], [820, 440, 820, 820], [1010, 440, 1010, 820],
  ], [
    [2, 1120, 'porta', { larg: 90 }], [3, 190, 'janela', { larg: 180 }], [3, 600, 'janela'], [0, 460, 'basculante'], [0, 705, 'janela'], [0, 1035, 'janela'],
    [2, 530, 'janela', { larg: 120 }], [2, 285, 'basculante'], [1, 630, 'basculante'],
    [4, 385, 'porta', { lado: 1 }], [4, 285, 'porta', { larg: 70, lado: -1 }], [7, 220, 'porta', { lado: -1 }], [7, 550, 'porta', { lado: -1 }],
    [8, 450, 'vao', { larg: 110 }], [8, 1060, 'porta', { larg: 70, lado: 1 }], [9, 110, 'vao', { larg: 120 }], [10, 310, 'porta', { larg: 70, lado: -1 }],
  ], [[190, 220, 'Suíte', 'madeira', false, 'casal'], [460, 160, 'Banheiro da suíte', 'ceramica', true, 'banheiro'], [705, 160, 'Quarto 1', 'madeira', false, 'solteiro'], [1035, 160, 'Quarto 2', 'madeira', false, 'solteiro'],
    [800, 385, 'Corredor', 'madeira'], [260, 630, 'Sala', 'madeira', false, 'sala'], [670, 630, 'Cozinha', 'claro', false, 'cozinha'], [915, 630, 'Área de serviço', 'ceramica', false, 'servico'], [1105, 630, 'Banheiro', 'ceramica', true, 'banheiro']]),
  estreita: () => monta('Lote estreito com garagem', [
    [0, 0, 500, 0], [500, 0, 500, 1240], [500, 1240, 0, 1240], [0, 1240, 0, 0], [0, 300, 500, 300], [0, 680, 500, 680], [350, 300, 350, 680], [350, 480, 500, 480],
  ], [
    [2, 250, 'portao'], [5, 70, 'porta', { larg: 90, lado: -1 }], [4, 180, 'vao', { larg: 160 }], [6, 70, 'porta', { larg: 60, lado: -1 }], [6, 285, 'vao', { larg: 100 }],
    [0, 170, 'janela', { larg: 120 }], [0, 430, 'porta', { lado: 1, inv: true }], [3, 750, 'janela', { larg: 120 }], [1, 390, 'basculante'],
  ], [[250, 150, 'Cozinha', 'claro', false, 'cozinha'], [170, 490, 'Sala', 'madeira', false, 'sala'], [425, 390, 'Lavabo', 'ceramica', true], [425, 580, 'Escada', 'claro'], [250, 960, 'Garagem', 'cimento', false, 'garagem']],
  [['vaso', 459, 440, 90], ['pia', 469, 345, 90, { l: 45 }]]),
  loja: () => monta('Loja pequena', [
    [0, 0, 600, 0], [600, 0, 600, 1000], [600, 1000, 0, 1000], [0, 1000, 0, 0], [0, 280, 600, 280], [180, 0, 180, 280],
  ], [
    [2, 420, 'correr', { larg: 200 }], [2, 150, 'janela', { larg: 200, alt: 180, peitoril: 40 }], [4, 90, 'porta', { larg: 80, lado: -1 }], [4, 400, 'porta', { lado: -1 }], [0, 90, 'basculante'],
  ], [[90, 140, 'Banheiro', 'ceramica', true], [390, 140, 'Depósito', 'cimento'], [300, 640, 'Loja', 'claro']],
  [['vaso', 145, 41, 0], ['pia', 33, 38, 0, { l: 45 }], ['estante', 250, 23, 0], ['estante', 345, 23, 0], ['estante', 440, 23, 0], ['armserv', 569, 120, 90],
    ['estante', 23, 420, 270], ['estante', 23, 515, 270], ['estante', 23, 610, 270], ['estante', 23, 705, 270], ['estante', 577, 560, 90], ['estante', 577, 655, 90], ['estante', 577, 750, 90],
    ['balcao', 480, 420, 0, { l: 200, p: 50, a: 100 }], ['banqueta', 480, 360, 0], ['centro', 300, 650, 0, { l: 120, p: 80, a: 80 }], ['planta', 560, 950, 0]]),
  kitnet: () => monta('Kitnet', [
    [0, 0, 620, 0], [620, 0, 620, 420], [620, 420, 0, 420], [0, 420, 0, 0], [420, 0, 420, 200], [420, 200, 620, 200],
  ], [
    [2, 70, 'porta', { larg: 90, lado: 1 }], [3, 210, 'janela', { larg: 180 }], [0, 520, 'basculante'], [4, 145, 'porta', { larg: 70, lado: 1, inv: true }],
  ], [[210, 220, 'Quarto e sala', 'madeira'], [520, 100, 'Banheiro', 'ceramica', true]], [
    ['casal', 108, 108, 0, { l: 138 }], ['criado', 205, 30, 0], ['sofa2', 170, 366, 180], ['rack', 320, 30, 0, { l: 130 }], ['tapete', 185, 270, 0, { l: 180, p: 120 }],
    ['geladeira', 577, 244, 0], ['bancada', 470, 238, 0, { l: 140 }], ['mesa4', 330, 345, 0, { l: 90, p: 130 }],
    ['box', 568, 52, 0], ['vaso', 490, 42, 0], ['pia', 560, 169, 180, { l: 60 }], ['planta', 40, 380],
  ]),
};

/** Junta plantas numa obra. andares: [planta, nome, vezes, escadas], de baixo para cima; escada: [tipo, x, y, graus, larg]. */
const empilha = (nome, andares) => ({ ...migra(vazio()), nome, andares: andares.map(([p, n, vezes, escadas = []]) => ({ ...migra(p).andares[0], nome: n, vezes,
  escadas: escadas.map(([tipo, x, y, graus, larg]) => ({ id: novoId(), tipo, x, y, rot: graus * Math.PI / 180, larg, inv: false })) })) });

function sobrado() {
  const fora = [[0, 0, 860, 0], [860, 0, 860, 850], [860, 850, 0, 850], [0, 850, 0, 0], [0, 310, 860, 310], [0, 515, 860, 515]];
  return empilha('Sobrado com 3 quartos', [
    [monta('', [...fora, [600, 0, 600, 310], [690, 310, 690, 515], [570, 515, 570, 850]], [
      [2, 370, 'porta', { larg: 90 }], [2, 670, 'janela', { larg: 200, alt: 120 }], [2, 145, 'janela'], // entrada, sala e escritório
      [1, 412, 'basculante'], [0, 300, 'janela'], [0, 730, 'janela', { larg: 120 }], [1, 230, 'porta'], // lavabo, cozinha e serviço
      [5, 430, 'vao', { larg: 200 }], [4, 400, 'vao'], [6, 230, 'porta', { lado: -1 }], [7, 60, 'porta', { larg: 70, lado: -1 }], [8, 55, 'porta', { lado: -1 }],
    ], [[280, 680, 'Sala', 'madeira', false, 'sala'], [715, 680, 'Escritório', 'madeira', false, 'escritorio'], [450, 412, 'Circulação', 'madeira'], [775, 412, 'Lavabo', 'ceramica', true],
      [300, 150, 'Cozinha', 'claro', false, 'cozinha'], [730, 150, 'Área de serviço', 'ceramica', false, 'servico']],
    [['vaso', 820, 470, 90], ['pia', 829, 360, 90, { l: 60 }]]), 'Térreo', 1, [['U', 148.5, 412.5, -90, 90]]],
    [monta('', [...fora, [420, 0, 420, 310], [620, 310, 620, 515], [680, 515, 680, 850]], [
      [0, 200, 'janela'], [0, 640, 'janela'], [2, 530, 'janela', { larg: 200, alt: 120 }], [1, 412, 'basculante'], [1, 690, 'basculante'], [3, 438, 'janela', { larg: 100, alt: 100, peitoril: 110 }],
      [4, 365, 'porta', { lado: -1, inv: true }], [4, 475, 'porta', { lado: -1 }], [5, 560, 'porta', { inv: true }], [7, 60, 'porta', { larg: 70, lado: -1 }], [8, 270, 'porta', { larg: 70, lado: -1, inv: true }],
    ], [[210, 150, 'Quarto 1', 'madeira', false, 'solteiro'], [640, 150, 'Quarto 2', 'madeira', false, 'solteiro'], [450, 412, 'Circulação', 'madeira'], [740, 412, 'Banheiro', 'ceramica', true, 'banheiro'],
      [340, 680, 'Suíte', 'madeira', false, 'casal'], [770, 680, 'Banheiro da suíte', 'ceramica', true, 'banheiro']]), '1º andar', 1],
  ]);
}

function predio() {
  const L = 1625, fora = [[0, 0, L, 0], [L, 0, L, 850], [L, 850, 0, 850], [0, 850, 0, 0]], escada = ['U', 812.5, 163.5, 0, 120];
  // o apartamento da direita é o da esquerda espelhado
  const apto = [[0, 310, 680, 310], [0, 480, 340, 480], [340, 0, 340, 850], [230, 310, 230, 480], [535, 0, 535, 310]], n = 10 + apto.length;
  const portas = [[0, 470, 'vao', { larg: 100 }], [2, 385, 'vao', { larg: 100 }], [0, 285, 'porta', { lado: -1, inv: true }], [1, 285, 'porta', { inv: true }], [3, 75, 'porta', { larg: 70 }], [4, 250, 'porta', { larg: 70, lado: -1, inv: true }]];
  const alta = { larg: 100, alt: 100, peitoril: 110 }, comodos = [[170, 150, 'Quarto do casal', 'madeira', false, 'casal'], [170, 650, 'Quarto', 'madeira'], [115, 385, 'Banheiro', 'ceramica', true],
    [285, 385, 'Circulação', 'madeira'], [435, 150, 'Cozinha', 'claro'], [607, 150, 'Área de serviço', 'ceramica', false, 'servico'], [510, 600, 'Sala', 'madeira']];
  const moveis = [['solteiro', 55, 742, 180], ['criado', 128, 822, 180], ['escrivaninha', 250, 812, 180], ['cadesc', 250, 748], ['roupa', 36.5, 556, 270, { l: 120 }],
    ['box', 47.5, 395, 270, { l: 155, p: 80 }], ['vaso', 112, 440, 180], ['pia', 180, 449, 180, { l: 60 }], ['espelho', 180, 470, 180, { l: 45 }],
    ['fogao', 379, 40, 270], ['bancada', 377.5, 130, 270, { l: 120 }], ['geladeira', 383.5, 226, 270], ['mesa4', 605, 560, 0, { l: 90, p: 130 }],
    ['sofa3', 394, 700, 270], ['tapete', 565, 725, 270, { l: 180, p: 170 }], ['centro', 545, 725, 270, { l: 90 }], ['rack', 784, 752, 90, { l: 140 }], ['planta', 375, 565]];
  const tipo = monta('', [...fora, [680, 0, 680, 655], [945, 0, 945, 655], [680, 655, 945, 655], [855, 480, 855, 655], [855, 480, 945, 480], [812.5, 655, 812.5, 850],
    ...apto, ...apto.map(([x1, y1, x2, y2]) => [L - x1, y1, L - x2, y2])], [
    [4, 400, 'porta', { larg: 90 }], [5, 400, 'porta', { larg: 90, lado: -1 }], [8, 45, 'porta', { larg: 60 }], [0, 812.5, 'janela', { larg: 120, alt: 85, peitoril: 20 }], // a da escada fica embaixo do patamar, alta para quem está no patamar de baixo
    
    [3, 695, 'janela'], [1, 155, 'janela'], [3, 465, 'basculante'], [1, 385, 'basculante'],
    ...[[2, 170, 'janela'], [2, 580, 'janela', { larg: 200, alt: 120 }], [0, 475, 'janela', alta], [0, 607, 'basculante']].flatMap(([w, t, ...o]) => [[w, t, ...o], [w, L - t, ...o]]),
    ...portas.flatMap(([w, t, tp, o = {}]) => [[10 + w, t, tp, o], [n + w, t, tp, { ...o, lado: -(o.lado || 1) }]]),
  ], [[812, 400, 'Hall', 'claro'], [900, 570, 'Medidores', 'cimento'], ...comodos, ...comodos.map(([x, ...c]) => [L - x, ...c])], [...moveis, ...moveis.map(([m, x, y, g = 0, o]) => [m, L - x, y, -g, o])]);
  const terreo = monta('', [...fora, [680, 0, 680, 850], [945, 0, 945, 250], [945, 250, L, 250], [1060, 250, 1060, 850], [0, 310, 680, 310], [170, 0, 170, 310], [340, 0, 340, 310]], [
    [2, 670, 'correr', { larg: 160 }], [4, 395, 'correr', { larg: 120 }], [2, 283, 'portao', { larg: 500 }], [7, 150, 'porta'], [6, 215, 'porta', { larg: 90, lado: -1 }],
    [8, 120, 'porta', { larg: 70, lado: -1, inv: true }], [8, 290, 'porta', { larg: 70, lado: -1, inv: true }], [8, 440, 'vao'],
    [0, 85, 'basculante'], [0, 255, 'basculante'], [0, 510, 'janela'], [0, 1285, 'janela'], [2, 1145, 'janela', { larg: 200, alt: 120 }], [2, 1455, 'janela', { larg: 200, alt: 120 }], [3, 270, 'janela', { larg: 200, alt: 120 }],
  ], [[950, 600, 'Hall de entrada', 'claro'], [340, 580, 'Salão de festas', 'claro'], [85, 150, 'Banheiro 1', 'ceramica', true], [255, 150, 'Banheiro 2', 'ceramica', true], [510, 150, 'Copa', 'claro', false, 'cozinha'],
    [1340, 600, 'Garagem', 'cimento'], [1285, 130, 'Depósito', 'cimento']],
  [...[0, 170].flatMap(x => [['vaso', x + 90, 41, 0], ['pia', x + 30, 150, 270, { l: 60 }], ['espelho', x + 10, 150, 270, { l: 45 }]]), ...[1015, 1110, 1460, 1555].map(x => ['estante', x, 23]),
    ['mesa6', 130, 510], ['mesa6', 380, 510], ['mesa6', 130, 730], ['mesa6', 380, 730], ['sofa3', 626, 690, 90], ['planta', 640, 535], ['sofa2', 732, 755, 270], ['planta', 1025, 560], ['carro', 1220, 610, 0], ['carro', 1465, 610, 0]]);
  return empilha('Prédio pequeno', [[terreo, 'Térreo', 1, [escada, ['elevador', 767.5, 567.5, 180, 160]]], [tipo, 'Andar tipo', 4, [escada]]]);
}

/** Modelos com mais de um andar, já no formato da obra. */
export const OBRAS = { sobrado, predio };
/** Abre qualquer modelo, de MODELOS ou de OBRAS, sempre como obra. */
export const modelo = k => Object.hasOwn(OBRAS, k) ? OBRAS[k]() : migra(MODELOS[k]());

const num = (v, min, max, pad) => Number.isFinite(+v) ? Math.max(min, Math.min(max, +v)) : pad;
const hex = (v, pad) => /^#[0-9a-f]{6}$/i.test(v) ? v : pad;
const ponto = p => ({ x: num(p?.x, -1e5, 1e5, 0), y: num(p?.y, -1e5, 1e5, 0) });
const lista = v => Array.isArray(v) ? v.slice(0, 2000) : [];

const ESCADAS = ['reta', 'L', 'U', 'elevador'];

/** Preços e padrões da obra, com a altura do andar junto, como a vista de um andar usa. */
export const confereCfg = (c = {}) => ({ peDireito: num(c.peDireito, 200, 600, 270), perda: num(c.perda, 0, 50, 10), caixa: num(c.caixa, .1, 20, 2), demaos: num(c.demaos, 1, 6, 2), rendimento: num(c.rendimento, 1, 30, 10), blocos: num(c.blocos, 1, 100, 12.5), telhas: num(c.telhas, 5, 50, 16), casaColuna: num(c.casaColuna, 2, 6, 4), muroColuna: num(c.muroColuna, 1, 6, 2.5), muroFund: +c.muroFund > 0 ? num(c.muroFund, 15, 100, 0) : 0, corParede: hex(c.corParede, '#f3efe8'), precos: Object.fromEntries(Object.keys(PRECOS).map(k => [k, num(c.precos?.[k], 0, 1e6, 0)]).filter(([, v]) => v > 0)) });

/** O desenho de um andar. `id` não deixa repetir um id na obra; a abertura acompanha a parede que mudou de id. */
function confereAndar(o, i, id) {
  const novos = new Map(), p = { id: id(o.id), nome: String(o.nome || (i ? i + 'º andar' : 'Térreo')).slice(0, 40), peDireito: num(o.peDireito, 200, 600, 270), vezes: i ? Math.round(num(o.vezes, 1, MAX_PAVIMENTOS, 1)) : 1 };
  p.paredes = lista(o.paredes).map(w => { const n = id(w?.id); if (w?.id != null && !novos.has(w.id)) novos.set(w.id, n); return { id: n, a: ponto(w?.a), b: ponto(w?.b), esp: num(w?.esp, 5, 60, 15) }; });
  p.aberturas = lista(o.aberturas).filter(a => a && ['porta', 'correr', 'vao', 'portao', 'janela'].includes(a.tipo) && novos.has(a.parede))
    .map(a => ({ id: id(a.id), parede: novos.get(a.parede), t: num(a.t, 0, 1e5, 0), tipo: a.tipo, larg: num(a.larg, 30, 1000, 80), alt: num(a.alt, 30, 500, 210), peitoril: a.tipo === 'janela' ? num(a.peitoril, 1, 300, 100) : 0, inv: !!a.inv, lado: a.lado < 0 ? -1 : 1 }));
  p.moveis = lista(o.moveis).filter(f => f && Object.hasOwn(MOVEIS, f.tipo)).map(f => { const m = MOVEIS[f.tipo]; return { id: id(f.id), tipo: f.tipo, ...ponto(f), rot: num(f.rot, -100, 100, 0), l: num(f.l, 5, 2000, m.l), p: num(f.p, 2, 2000, m.p), a: num(f.a, 1, 600, m.a), cor: hex(f.cor, m.cor) }; });
  p.comodos = lista(o.comodos).filter(Boolean).map(c => ({ id: id(c.id), ...ponto(c), nome: String(c.nome || 'Cômodo').slice(0, 40), piso: Object.hasOwn(PISOS, c.piso) ? c.piso : 'claro', azulejo: !!c.azulejo, ...(hex(c.parede) && { parede: c.parede }) }));
  p.escadas = lista(o.escadas).filter(e => e && ESCADAS.includes(e.tipo)).map(e => ({ id: id(e.id), tipo: e.tipo, ...ponto(e), rot: num(e.rot, -100, 100, 0), larg: num(e.larg, 60, 300, 90), inv: !!e.inv }));
  const f = o.fundo;
  if (f && /^[\w-]{1,40}$/.test(f.id)) p.fundo = { id: f.id, ...ponto(f), esc: num(f.esc, .001, 1000, 1), rot: num(f.rot, -100, 100, 0), op: num(f.op, .05, 1, .6) };
  return p;
}

/** Confere uma obra vinda de arquivo, link ou navegador e descarta o que não serve. A planta antiga, de um andar só, vira obra. Lança erro se não for uma planta. */
export function confere(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.andares) && !Array.isArray(o.paredes)) throw new Error('arquivo inválido');
  o = migra({ ...o, cfg: o.cfg || {} });
  const andares = lista(o.andares).filter(a => a && typeof a === 'object'); if (!andares.length) throw new Error('arquivo inválido');
  const { peDireito, ...cfg } = confereCfg(o.cfg), p = { v: 2, nome: String(o.nome || vazio().nome).slice(0, 60), cfg, andares: [] };
  const ids = new Set(), id = v => { let s = v != null && /^[\w-]{1,40}$/.test(v) ? String(v) : novoId(); if (ids.has(s)) s = novoId(); ids.add(s); return s; };
  let resta = MAX_PAVIMENTOS;
  for (const a of andares) { if (!resta) break; const n = confereAndar(a, p.andares.length, id); n.vezes = Math.min(n.vezes, resta); resta -= n.vezes; p.andares.push(n); }
  const t = o.terreno;
  if (t && typeof t === 'object') { const a = ponto({ x: t.x0, y: t.y0 }), b = ponto({ x: t.x1, y: t.y1 }); if (b.x - a.x >= 200 && b.y - a.y >= 200) p.terreno = { x0: a.x, y0: a.y, x1: b.x, y1: b.y, frente: [0, 1, 2, 3].includes(t.frente) ? t.frente : 0, muro: num(t.muro, 0, 400, 100), carro: !!t.carro, gente: !!t.gente }; }
  return p;
}
