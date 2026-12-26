// Escadas e elevador: medidas, degraus, vão no piso de cima e caminho de quem sobe. Funções puras, sem DOM. Medidas em cm.
//
// Coordenadas: as da planta, com y para baixo. `rot` gira como nos móveis (g.rotate do canvas), em torno do centro (x, y) da caixa.
// Com rot 0, o primeiro lance sobe para cima na folha (-y) e o pé fica no lado de baixo da caixa.
//   reta: chega pelo lado de cima.  L: vira à direita no patamar e chega pelo lado direito.
//   U: sobe pela esquerda, dá meia-volta e desce a folha pela direita, chegando pelo lado de baixo.
// `inv` espelha esquerda e direita, antes do giro.
// Alturas (topo, z) contam do piso do andar de onde a escada sai. altura = peDireito + LAJE.
import { LAJE } from './andares.js';

export const ESCADAS = { reta: { n: 'Escada reta', larg: 90 }, L: { n: 'Escada em L', larg: 90 }, U: { n: 'Escada em U', larg: 90 }, elevador: { n: 'Elevador', larg: 160 } };
/** Altura livre sobre quem sobe, folga entre os lances do U, quanto o caminho avança no piso de cima e menor largura aceita. */
export const LIVRE = 200, FOLGA_U = 10, CHEGADA = 30, LARG_MIN = 60;

/** Escada com os valores padrão, sem id. */
export const novaEscada = (tipo, x, y) => ({ tipo, x, y, rot: 0, larg: ESCADAS[tipo].larg, inv: false });

/**
 * Caixa sem giro (l no eixo x, p no eixo y) e degraus.
 * n conta as subidas (espelhos). O último nível é o próprio piso de cima, então há n - 1 peças em degraus(), com o patamar.
 */
export function medidas(e, altura) {
  if (e.tipo === 'elevador') return { l: 160, p: 160, n: 0, espelho: 0, piso: 0 };
  const g = lances(e, altura); return { l: g.l, p: g.p, n: g.n, espelho: g.espelho, piso: g.piso };
}

/** Medidas mais os degraus de cada lance: a antes do patamar, b depois. No U, o segundo é o mais longo, para chegar à borda da caixa. */
function lances(e, altura) {
  const larg = Math.max(LARG_MIN, e.larg || ESCADAS[e.tipo].larg), n = Math.max(3, Math.round(altura / 17.5)), espelho = altura / n, piso = 63 - 2 * espelho;
  const r = { larg, n, espelho, piso };
  if (e.tipo === 'L') { const b = Math.floor((n - 2) / 2), a = n - 2 - b; return { ...r, a, b, l: larg + b * piso, p: larg + a * piso }; }
  if (e.tipo === 'U') { const a = Math.floor((n - 2) / 2), b = n - 2 - a; return { ...r, a, b, l: 2 * larg + FOLGA_U, p: larg + b * piso }; }
  return { ...r, a: n - 1, b: 0, l: larg, p: (n - 1) * piso };
}

/** Leva um ponto da caixa (centro em 0,0) para a planta. */
function naPlanta(e) {
  const c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0), k = e.inv ? -1 : 1;
  return (x, y) => ({ x: e.x + x * k * c - y * s, y: e.y + x * k * s + y * c });
}
/** Polígono na planta, sempre no mesmo sentido (areaSinal positiva), mesmo espelhado. */
function poligono(e, pts) { const f = naPlanta(e), r = pts.map(([x, y]) => f(x, y)); return e.inv ? r.reverse() : r; }
const caixa = (l, y0, y1) => [[-l / 2, y0], [l / 2, y0], [l / 2, y1], [-l / 2, y1]];

/** Caixa girada na planta, para desenhar e selecionar: 4 pontos. */
export function contorno(e, altura) { const { l, p } = medidas(e, altura); return poligono(e, caixa(l, -p / 2, p / 2)); }

/**
 * Peças do pé ao topo: [{ x, y, rot, l, p, topo, patamar? }]. x, y = centro; l = largura, de lado a lado; p = profundidade, no sentido da subida.
 * Quem sobe anda na direção (sen rot, -cos rot). topo = altura do piso da peça; a última fica um espelho abaixo do piso de cima.
 */
export function degraus(e, altura) {
  if (e.tipo === 'elevador') return [];
  const g = lances(e, altura), f = naPlanta(e), r = [], { larg, piso, a, b } = g, x1 = (larg - g.l) / 2, meio = (larg - g.p) / 2;
  const poe = (x, y, giro, l, p, extra) => r.push({ ...f(x, y), rot: (e.rot || 0) + (e.inv ? -giro : giro), l, p, topo: (r.length + 1) * g.espelho, ...extra });
  const pe = e.tipo === 'reta' ? g.p / 2 : larg - g.p / 2 + a * piso;
  for (let i = 0; i < a; i++) poe(x1, pe - (i + .5) * piso, 0, larg, piso);
  if (e.tipo === 'reta') return r;
  if (e.tipo === 'L') poe(x1, meio, 0, larg, larg, { patamar: true }); else poe(0, meio, 0, g.l, larg, { patamar: true });
  for (let i = 0; i < b; i++) {
    const d = (i + .5) * piso;
    if (e.tipo === 'L') poe(x1 + larg / 2 + d, meio, Math.PI / 2, larg, piso); else poe(-x1, meio + larg / 2 + d, Math.PI, larg, piso);
  }
  return r;
}

/**
 * Vão no piso de cima. Na reta, começa onde a laje deixaria menos de LIVRE sobre quem sobe e vai até a chegada.
 * No L, acompanha os dois lances (6 pontos), e o canto que sobra continua sendo piso. No U e no elevador, é a caixa inteira.
 */
export function vao(e, altura) {
  if (e.tipo === 'reta') {
    const g = lances(e, altura), k = (altura - LAJE - LIVRE) / g.espelho + 1e-9;
    // sob a laje cabem os degraus inteiros até k e o caminho de subida(), que passa meio espelho acima da borda de cada degrau
    const coberto = Math.max(0, Math.min(Math.floor(k), k - .5)) * g.piso;
    return poligono(e, caixa(g.l, -g.p / 2, g.p / 2 - coberto));
  }
  if (e.tipo === 'L') {
    const { l, p, larg } = lances(e, altura), x = l / 2, y = p / 2;
    return poligono(e, [[-x, -y], [x, -y], [x, larg - y], [larg - x, larg - y], [larg - x, y], [-x, y]]);
  }
  return contorno(e, altura);
}

/**
 * Linha de centro [{ x, y, z }], para andar interpolando entre os pontos. Começa no pé, com z 0, e passa pelo centro de cada degrau.
 * O penúltimo ponto fica na borda da chegada e o último, CHEGADA cm adiante, já no piso de cima; os dois com z = altura.
 */
export function subida(e, altura) {
  if (e.tipo === 'elevador') return [];
  const g = lances(e, altura), ds = degraus(e, altura), r = [];
  const anda = (d, k, z) => r.push({ x: d.x + Math.sin(d.rot) * k, y: d.y - Math.cos(d.rot) * k, z });
  anda(ds[0], -g.piso / 2, 0);
  ds.forEach((d, i) => {
    if (!d.patamar) return anda(d, 0, d.topo);
    // patamar plano: entra em linha com o lance de baixo, passa pelo meio e sai em linha com o de cima
    const antes = ds[i - 1], depois = ds[i + 1], ate = (g.larg + g.piso) / 2;
    anda(antes, g.piso, d.topo); anda(antes, ate, d.topo);
    if (e.tipo === 'U') anda(depois, -ate, d.topo);
    anda(depois, -g.piso, d.topo);
  });
  const fim = ds.at(-1);
  anda(fim, g.piso / 2, altura); anda(fim, g.piso / 2 + CHEGADA, altura);
  return r;
}
