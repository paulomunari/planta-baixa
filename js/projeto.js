// Modelo do projeto: criação, modelos prontos e leitura de arquivo.
import { CFG, PRECOS, achaComodos, dentro } from './geo.js';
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
    [3, 210, 'correr'], [0, 250, 'janela'], [0, 730, 'janela'], [1, 570, 'janela', { larg: 120 }], [2, 375, 'basculante'],
    [4, 357, 'vao', { larg: 90 }], [5, 330, 'vao', { larg: 200 }],
    [6, 70, 'porta', { lado: -1 }], [7, 75, 'porta', { larg: 70, lado: 1 }], [7, 240, 'porta', { lado: 1 }],
  ], [
    [250, 500, 'Sala', 'madeira'], [250, 150, 'Cozinha', 'claro'], [730, 150, 'Quarto do casal', 'madeira'], [585, 560, 'Banheiro', 'ceramica', true], [815, 560, 'Quarto', 'madeira'], [730, 357, 'Corredor', 'madeira'],
  ], [
    ['tapete', 240, 500], ['sofa3', 240, 354, 0], ['centro', 240, 500], ['rack', 200, 691, 180], ['poltrona', 450, 520, 90], ['planta', 40, 350],
    ['geladeira', 46, 46, 0], ['bancada', 160, 38, 0], ['fogao', 268, 39, 0], ['aereo', 160, 26, 0], ['balcao', 360, 38, 0], ['mesa4', 410, 190, 90],
    ['casal', 750, 110, 0], ['criado', 650, 30, 0], ['criado', 850, 30, 0], ['roupa', 540, 150, 270, { l: 170 }], ['comoda', 750, 270, 180],
    ['box', 620, 667, 180, { l: 84 }], ['vaso', 541, 640, 270], ['pia', 531, 540, 270, { l: 60 }],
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
    ['casal', 108, 108, 0, { l: 138 }], ['criado', 205, 30, 0], ['sofa2', 170, 366, 180], ['rack', 320, 30, 0, { l: 130 }], ['tapete', 250, 270, 0, { l: 180, p: 120 }],
    ['geladeira', 577, 244, 0], ['bancada', 470, 238, 0, { l: 140 }], ['mesa4', 430, 345, 0, { l: 90, p: 130 }],
    ['box', 568, 52, 0], ['vaso', 490, 42, 0], ['pia', 560, 169, 180, { l: 60 }], ['planta', 40, 380],
  ]),
};

const num = (v, min, max, pad) => Number.isFinite(+v) ? Math.max(min, Math.min(max, +v)) : pad;
const hex = (v, pad) => /^#[0-9a-f]{6}$/i.test(v) ? v : pad;
const ponto = p => ({ x: num(p?.x, -1e5, 1e5, 0), y: num(p?.y, -1e5, 1e5, 0) });
const lista = v => Array.isArray(v) ? v.slice(0, 2000) : [];

/** Confere um projeto vindo de arquivo e descarta o que não serve. Lança erro se não for uma planta. */
export function confere(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.paredes)) throw new Error('arquivo inválido');
  const p = vazio(); p.nome = String(o.nome || p.nome).slice(0, 60);
  const ids = new Set(), id = v => { let s = /^[\w-]{1,40}$/.test(v) ? String(v) : novoId(); if (ids.has(s)) s = novoId(); ids.add(s); return s; };
  p.paredes = lista(o.paredes).map(w => ({ id: id(w?.id), a: ponto(w?.a), b: ponto(w?.b), esp: num(w?.esp, 5, 60, 15) }));
  p.aberturas = lista(o.aberturas).filter(a => a && ['porta', 'correr', 'vao', 'portao', 'janela'].includes(a.tipo) && p.paredes.some(w => w.id === a.parede))
    .map(a => ({ id: id(a.id), parede: a.parede, t: num(a.t, 0, 1e5, 0), tipo: a.tipo, larg: num(a.larg, 30, 1000, 80), alt: num(a.alt, 30, 500, 210), peitoril: a.tipo === 'janela' ? num(a.peitoril, 1, 300, 100) : 0, inv: !!a.inv, lado: a.lado < 0 ? -1 : 1 }));
  p.moveis = lista(o.moveis).filter(f => f && Object.hasOwn(MOVEIS, f.tipo)).map(f => { const m = MOVEIS[f.tipo]; return { id: id(f.id), tipo: f.tipo, ...ponto(f), rot: num(f.rot, -100, 100, 0), l: num(f.l, 5, 2000, m.l), p: num(f.p, 2, 2000, m.p), a: num(f.a, 1, 600, m.a), cor: hex(f.cor, m.cor) }; });
  p.comodos = lista(o.comodos).filter(Boolean).map(c => ({ id: id(c.id), ...ponto(c), nome: String(c.nome || 'Cômodo').slice(0, 40), piso: Object.hasOwn(PISOS, c.piso) ? c.piso : 'claro', azulejo: !!c.azulejo, ...(hex(c.parede) && { parede: c.parede }) }));
  const f = o.fundo;
  if (f && /^[\w-]{1,40}$/.test(f.id)) p.fundo = { id: f.id, ...ponto(f), esc: num(f.esc, .001, 1000, 1), rot: num(f.rot, -100, 100, 0), op: num(f.op, .05, 1, .6) };
  const t = o.terreno;
  if (t && typeof t === 'object') { const a = ponto({ x: t.x0, y: t.y0 }), b = ponto({ x: t.x1, y: t.y1 }); if (b.x - a.x >= 200 && b.y - a.y >= 200) p.terreno = { x0: a.x, y0: a.y, x1: b.x, y1: b.y, frente: [0, 1, 2, 3].includes(t.frente) ? t.frente : 0, muro: num(t.muro, 0, 400, 100), carro: !!t.carro, gente: !!t.gente }; }
  const c = o.cfg || {};
  p.cfg = { peDireito: num(c.peDireito, 200, 600, 270), perda: num(c.perda, 0, 50, 10), caixa: num(c.caixa, .1, 20, 2), demaos: num(c.demaos, 1, 6, 2), rendimento: num(c.rendimento, 1, 30, 10), blocos: num(c.blocos, 1, 100, 12.5), telhas: num(c.telhas, 5, 50, 16), casaColuna: num(c.casaColuna, 2, 6, 4), muroColuna: num(c.muroColuna, 1, 6, 2.5), muroFund: +c.muroFund > 0 ? num(c.muroFund, 15, 100, 0) : 0, corParede: hex(c.corParede, '#f3efe8'), precos: Object.fromEntries(Object.keys(PRECOS).map(k => [k, num(c.precos?.[k], 0, 1e6, 0)]).filter(([, v]) => v > 0)) };
  return p;
}
