// Terreno, muro, portões, calçada e rua. Contas puras, sem DOM. Medidas em cm.
import { CFG, dentro, dist } from './geo.js';

export const FRENTES = ['Embaixo', 'À esquerda', 'Em cima', 'À direita'];
export const MUROS = [[0, 'Sem muro'], [100, 'Baixo (1 m)'], [220, 'Alto (2,2 m)']];
const CALCADA = 200, RUA = 700, ESP = 15;

/** Caixa da casa pelo lado de fora das paredes. */
export function caixaCasa(faces, proj) {
  const p = faces.externos.filter(x => !x.interno).flatMap(x => x.contorno), q = p.length ? p : proj.paredes.flatMap(w => [w.a, w.b]); if (!q.length) return null;
  const xs = q.map(k => k.x), ys = q.map(k => k.y);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** Portas e portões que dão para fora, com a direção para onde saem (0 embaixo, 1 esquerda, 2 em cima, 3 direita). */
export function saidas(proj, faces) {
  const r = [], em = p => faces.comodos.filter(c => dentro(p, c.eixo)).sort((a, b) => a.area - b.area)[0];
  for (const o of proj.aberturas) {
    const w = !o.peitoril && proj.paredes.find(p => p.id === o.parede); if (!w) continue;
    const d = dist(w.a, w.b) || 1, n = { x: -(w.b.y - w.a.y) / d, y: (w.b.x - w.a.x) / d }, p = { x: w.a.x + (w.b.x - w.a.x) * o.t / d, y: w.a.y + (w.b.y - w.a.y) * o.t / d }, k = w.esp / 2 + 10;
    const a = em({ x: p.x + n.x * k, y: p.y + n.y * k }), b = em({ x: p.x - n.x * k, y: p.y - n.y * k }); if (!a === !b) continue;
    const s = a ? -1 : 1, f = { x: n.x * s, y: n.y * s }, lado = f.y > .9 ? 0 : f.x < -.9 ? 1 : f.y < -.9 ? 2 : f.x > .9 ? 3 : -1;
    r.push({ o, p, lado, area: (a || b).area });
  }
  return r;
}
/** Lado da rua: para onde dá a porta do maior cômodo. Portão de garagem vale mais. */
export const frenteDe = (proj, faces) => saidas(proj, faces).filter(s => s.lado >= 0).sort((a, b) => (b.o.tipo === 'portao') - (a.o.tipo === 'portao') || b.area - a.area)[0]?.lado ?? 0;

/** Terreno novo em volta da casa: 5 m na frente, 3 m no fundo e 1,5 m dos lados. Do lado do portão de carro sobra espaço. */
export function novoTerreno(proj, faces) {
  const c = caixaCasa(faces, proj); if (!c) return null;
  const t = { x0: 0, y0: 0, x1: 0, y1: 0, frente: frenteDe(proj, faces), muro: 100, carro: true, gente: true };
  poeRecuos(t, c, { frente: 500, fundo: 300, esq: 150, dir: saidas(proj, faces).some(s => s.o.tipo === 'portao' && s.lado === t.frente) ? 150 : 350 }); return t;
}
// lado de cada recuo, na ordem frente, esquerda, fundo e direita de quem olha da rua
const LADOS = ['y1', 'x0', 'y0', 'x1'], SINAL = { x0: -1, y0: -1, x1: 1, y1: 1 }, ORDEM = { frente: 0, esq: 1, fundo: 2, dir: 3 };
const ladoDe = (t, k) => LADOS[(t.frente + ORDEM[k]) % 4];
export function recuos(t, c) { return Object.fromEntries(Object.keys(ORDEM).map(k => { const l = ladoDe(t, k); return [k, (t[l] - c[l]) * SINAL[l]]; })); }
export function poeRecuos(t, c, r) { for (const k in r) { const l = ladoDe(t, k); t[l] = c[l] + SINAL[l] * r[k]; } }

/** Tudo o que precisa ser desenhado, em retângulos { x0, y0, x1, y1 }. s corre pela frente do lote; d entra nele. */
export function partes(t, proj, faces) {
  const deita = t.frente % 2 === 0, L = deita ? t.x1 - t.x0 : t.y1 - t.y0, F = deita ? t.y1 - t.y0 : t.x1 - t.x0, c = caixaCasa(faces, proj);
  const p = (s, d) => [{ x: t.x0 + s, y: t.y1 - d }, { x: t.x0 + d, y: t.y0 + s }, { x: t.x1 - s, y: t.y0 + d }, { x: t.x1 - d, y: t.y1 - s }][t.frente];
  const volta = q => [{ s: q.x - t.x0, d: t.y1 - q.y }, { s: q.y - t.y0, d: q.x - t.x0 }, { s: t.x1 - q.x, d: q.y - t.y0 }, { s: t.y1 - q.y, d: t.x1 - q.x }][t.frente];
  const ret = (s0, s1, d0, d1) => { const a = p(s0, d0), b = p(s1, d1); return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) }; };
  const casa = c && (() => { const a = volta({ x: c.x0, y: c.y0 }), b = volta({ x: c.x1, y: c.y1 }); return { s0: Math.min(a.s, b.s), s1: Math.max(a.s, b.s), d0: Math.min(a.d, b.d) }; })();
  const ss = saidas(proj, faces).filter(x => x.lado === t.frente).map(x => ({ ...x, ...volta(x.p) })).filter(x => x.s > 60 && x.s < L - 60).sort((a, b) => b.area - a.area);
  const prende = (s, l) => Math.max(l / 2 + 30, Math.min(L - l / 2 - 30, s)), portoes = [], caminhos = [];
  const naCasa = (s, l) => casa && s + l / 2 > casa.s0 && s - l / 2 < casa.s1;
  if (t.carro && L > 450) {
    const g = ss.find(x => x.o.tipo === 'portao'), larg = Math.min(g ? Math.max(280, g.o.larg) : 300, L * .5), folga = casa ? [casa.s0, L - casa.s1] : [0, 0];
    const s = prende(g ? g.s : folga[0] > folga[1] ? folga[0] / 2 : L - folga[1] / 2, larg), fim = g ? g.d : naCasa(s, larg) ? casa.d0 : Math.min(F - 30, (casa?.d0 ?? 0) + 500);
    portoes.push({ tipo: 'carro', s, larg }); if (fim > 20) caminhos.push({ ...ret(s - larg / 2, s + larg / 2, 0, fim), tipo: 'carro' });
  }
  if (t.gente) {
    const g = ss.find(x => x.o.tipo !== 'portao'), larg = 100, carro = portoes[0]; let s = prende(g ? g.s : casa ? (casa.s0 + casa.s1) / 2 : L / 2, larg);
    if (carro && Math.abs(s - carro.s) < (carro.larg + larg) / 2 + 30) s = carro.s > L / 2 ? carro.s - (carro.larg + larg) / 2 - 30 : carro.s + (carro.larg + larg) / 2 + 30;
    if (s > larg / 2 && s < L - larg / 2) {
      const fim = g ? g.d : casa?.d0 ?? 300; portoes.push({ tipo: 'gente', s, larg }); if (fim > 20) caminhos.push({ ...ret(s - 60, s + 60, 0, fim), tipo: 'gente' });
      if (g && Math.abs(g.s - s) > 60) caminhos.push({ ...ret(Math.min(g.s, s) - 60, Math.max(g.s, s) + 60, fim - 120, fim), tipo: 'gente' });
    }
  }
  const muros = [];
  if (t.muro) {
    muros.push(ret(0, ESP, 0, F), ret(L - ESP, L, 0, F), ret(0, L, F - ESP, F)); let s = 0;
    for (const g of [...portoes].sort((a, b) => a.s - b.s)) { if (g.s - g.larg / 2 - s > 5) muros.push(ret(s, g.s - g.larg / 2, 0, ESP)); s = g.s + g.larg / 2; }
    if (L - s > 5) muros.push(ret(s, L, 0, ESP));
  }
  return { L, F, p, ret, casa, lote: ret(0, L, 0, F), calcada: ret(0, L, -CALCADA, 0), guia: ret(-1500, L + 1500, -CALCADA - 12, -CALCADA), rua: ret(-1500, L + 1500, -CALCADA - RUA, -CALCADA), faixa: ret(-400, L + 400, -CALCADA - 230, -CALCADA), meioRua: CALCADA + RUA / 2,
    portoes: portoes.map(g => ({ ...g, a: p(g.s - g.larg / 2, ESP / 2), b: p(g.s + g.larg / 2, ESP / 2), n: (q => ({ x: q.x - p(0, 0).x, y: q.y - p(0, 0).y }))(p(0, 1)) })), caminhos, muros, area: L * F };
}
/** Lugares para árvores e arbustos, longe da casa, dos caminhos e dos móveis. */
export function jardim(t, proj, faces) {
  const q = partes(t, proj, faces), r = [], bate = (x, y, f) => [...q.caminhos, caixaCasa(faces, proj)].some(c => c && x > c.x0 - f && x < c.x1 + f && y > c.y0 - f && y < c.y1 + f) || [...proj.moveis, ...r].some(o => Math.hypot(o.x - x, o.y - y) < f + Math.min(o.l, o.p) / 2);
  const tenta = (tipo, s, d, f) => { const k = q.p(s, d); if (s > f && s < q.L - f && d > f && d < q.F - f && !bate(k.x, k.y, f)) r.push({ tipo, ...k, l: f * 2, p: f * 2 }); };
  for (const [s, d] of [[140, q.F - 140], [q.L - 140, q.F - 140], [150, 200], [q.L - 150, 200], [q.L / 2, q.F - 140]]) tenta('arvore', s, d, 115);
  for (let s = 60; s < q.L - 40; s += 95) tenta('arbusto', s, 62, 38);
  return r;
}

/** Área coberta por retângulos que podem se sobrepor, sem contar nada duas vezes. vale(ponto) descarta pedaços. */
export function uniao(rs, vale = () => true) {
  const corta = (a, b) => [...new Set(rs.flatMap(r => [r[a], r[b]]))].sort((p, q) => p - q), xs = corta('x0', 'x1'), ys = corta('y0', 'y1'); let s = 0;
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) {
    const x = (xs[i] + xs[i - 1]) / 2, y = (ys[j] + ys[j - 1]) / 2;
    if (rs.some(r => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) && vale({ x, y })) s += (xs[i] - xs[i - 1]) * (ys[j] - ys[j - 1]);
  }
  return s;
}
/** Lado da fundação do muro, em cm: o digitado ou, se for 0, o usual para a altura. */
export const fundacao = (cfg, muro) => cfg.muroFund || (muro > 150 ? 40 : 30);
/**
 * Estrutura do muro, em valores usuais de obra. Concreto 1:2:3 na fundação corrida e nas colunas de 15 × 15 cm,
 * e na viga do topo (15 × 15 cm),
 * massa 1:6 para assentar (1,5 cm de junta) e, dos dois lados, chapisco e reboco de 2 cm. Tudo com 10% de perda.
 */
function estrutura(r, t, q, c) {
  const cada = c.muroColuna * 100, lado = fundacao(c, t.muro) / 100, alt = r.muroAlt, vaos = q.muros.reduce((s, m) => s + Math.ceil(Math.max(m.x1 - m.x0, m.y1 - m.y0) / cada - 1e-9), 0);
  r.fundLado = lado; r.fundComp = (2 * q.L + 2 * q.F - 4 * ESP) / 100; r.fundacao = r.fundComp * lado * lado; // segue por baixo dos portões
  r.colunas = vaos + q.portoes.length; r.concretoColunas = r.colunas * .15 * .15 * alt; // uma em cada ponta de trecho
  r.viga = r.muro * .15 * .15; r.blocosArea = Math.max(0, r.muro - r.colunas * .15) * Math.max(0, alt - .15);
  const conc = r.fundacao + r.concretoColunas + r.viga, faces = r.muroArea * 2, junta = r.blocosArea * .015, reboco = faces * .02, chapisco = faces * .005, k = 1.1;
  r.cimentoMuro = Math.ceil((conc * 350 + (junta + reboco) * 230 + chapisco * 450) * k / 50 - 1e-9);
  r.areiaMuro = (conc * .55 + (junta + reboco + chapisco) * 1.15) * k; r.britaMuro = conc * .75 * k;
  // aço: 4 barras de 10 mm por coluna e 4 de 8 mm na fundação e na viga, com estribos de 5 mm
  r.acoMuro = (r.colunas * ((alt + lado + .3) * 4 * .617 + Math.ceil(alt / .15) * .5 * .154) + r.fundComp * (4 * .395 + 5 * 4 * Math.max(.1, lado - .06) * .154) + r.muro * (4 * .395 + 5 * .5 * .154)) * k;
}
/** Muro, portões e calçadas, em m, m² e unidades. Sem terreno, devolve {}. */
export function calculaExterno(proj, faces) {
  const t = proj.terreno; if (!t) return {};
  const c = { ...CFG, ...proj.cfg }, q = partes(t, proj, faces), l = q.lote, e = t.muro ? ESP : 0, r = { muroAlt: t.muro / 100 };
  // muro: comprimento pela área no chão, para não contar os cantos duas vezes
  r.muro = uniao(q.muros) / ESP / 100; r.muroArea = r.muro * r.muroAlt; r.capaMuro = r.muro;
  if (t.muro) estrutura(r, t, q, c);
  r.blocosMuro = Math.ceil((r.blocosArea || 0) * c.blocos * 1.05 - 1e-9) || 0; r.tintaMuro = r.muroArea * 2 * c.demaos / c.rendimento;
  for (const [k, tipo] of [['portaoCarro', 'carro'], ['portaoGente', 'gente']]) { const g = t.muro ? q.portoes.filter(p => p.tipo === tipo) : []; r[k] = g.length; r[k + 'Larg'] = (g[0]?.larg || 0) / 100; }
  // piso: calçada da rua, caminhos e a faixa de 85 cm em volta da casa, só dentro do lote e fora da casa
  const area = k => (k.x1 - k.x0) * (k.y1 - k.y0), casas = faces.externos.filter(x => !x.interno), faixa = []; let torta = 0;
  for (const { contorno: p } of casas) p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    if (Math.abs(a.x - b.x) > 1 && Math.abs(a.y - b.y) > 1) torta += dist(a, b) * 85;
    else faixa.push({ x0: Math.min(a.x, b.x) - 85, x1: Math.max(a.x, b.x) + 85, y0: Math.min(a.y, b.y) - 85, y1: Math.max(a.y, b.y) + 85 });
  });
  const prende = k => ({ x0: Math.max(k.x0, l.x0 + e), x1: Math.min(k.x1, l.x1 - e), y0: Math.max(k.y0, l.y0 + e), y1: Math.min(k.y1, l.y1 - e) }), existe = k => k.x1 > k.x0 && k.y1 > k.y0, livre = k => !casas.some(x => dentro(k, x.contorno));
  // os caminhos passam pelo vão do portão, então vão até a divisa
  const cam = q.caminhos, vol = faixa.map(prende).filter(existe), contorno = casas.flatMap(x => x.contorno);
  const grade = contorno.map(k => ({ x0: k.x, x1: k.x, y0: k.y, y1: k.y })); // corta a conta também nas quinas da casa
  r.calcadaRua = area(q.calcada) / 1e4; r.caminhos = uniao([...cam, ...grade], livre) / 1e4; r.calcadaCasa = uniao([...cam, ...vol, ...grade], livre) / 1e4 - r.caminhos + torta / 1e4;
  r.calcada = r.calcadaRua + r.caminhos + r.calcadaCasa; return r;
}
