// Geometria e cálculo de materiais. Funções puras, sem DOM. Medidas em centímetros.

const TOL = 1;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Projeta p no segmento ab: t em cm a partir de a (limitado ao segmento), ponto e distância. */
export function projeta(p, a, b) {
  const c = dist(a, b) || 1e-9;
  const t = Math.max(0, Math.min(c, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / c));
  const q = { x: a.x + (b.x - a.x) * t / c, y: a.y + (b.y - a.y) * t / c };
  return { t, x: q.x, y: q.y, d: dist(p, q) };
}

export function areaSinal(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; s += p.x * q.y - q.x * p.y; }
  return s / 2;
}
export const perimetro = pts => pts.reduce((s, p, i) => s + dist(p, pts[(i + 1) % pts.length]), 0);

export function dentro(p, pts) {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}

/** Partes de ab que ainda não estão cobertas por paredes na mesma linha. */
export function trechosLivres(a, b, paredes) {
  const c = dist(a, b);
  if (c < TOL) return [];
  const ux = (b.x - a.x) / c, uy = (b.y - a.y) / c;
  const loc = p => ({ t: (p.x - a.x) * ux + (p.y - a.y) * uy, d: Math.abs((p.x - a.x) * -uy + (p.y - a.y) * ux) });
  let livres = [[0, c]];
  for (const w of paredes) {
    const p = loc(w.a), q = loc(w.b);
    if (p.d > TOL || q.d > TOL) continue;
    const i = Math.min(p.t, q.t), f = Math.max(p.t, q.t);
    livres = livres.flatMap(([x, y]) => (f <= x || i >= y) ? [[x, y]] : [[x, i], [f, y]].filter(([m, n]) => n - m > TOL));
  }
  const pt = t => t === 0 ? { ...a } : t === c ? { ...b } : { x: Math.round(a.x + ux * t), y: Math.round(a.y + uy * t) };
  return livres.map(([i, f]) => ({ a: pt(i), b: pt(f) }));
}

function grafo(paredes) {
  const nos = [], arestas = new Map();
  const no = p => {
    let i = nos.findIndex(n => dist(n, p) <= TOL);
    if (i < 0) i = nos.push({ x: p.x, y: p.y }) - 1;
    return i;
  };
  for (const w of paredes) {
    const c = dist(w.a, w.b);
    if (c < TOL) continue;
    const cortes = [0, c];
    for (const v of paredes) {
      if (v === w) continue;
      for (const p of [v.a, v.b]) { const q = projeta(p, w.a, w.b); if (q.d <= TOL) cortes.push(q.t); }
      const rx = w.b.x - w.a.x, ry = w.b.y - w.a.y, sx = v.b.x - v.a.x, sy = v.b.y - v.a.y, k = rx * sy - ry * sx;
      if (Math.abs(k) < 1e-6) continue;
      const t = ((v.a.x - w.a.x) * sy - (v.a.y - w.a.y) * sx) / k, u = ((v.a.x - w.a.x) * ry - (v.a.y - w.a.y) * rx) / k;
      if (t > 0 && t < 1 && u > 0 && u < 1) cortes.push(t * c);
    }
    cortes.sort((x, y) => x - y);
    let ant = 0, u = no(w.a);
    for (const t of cortes) {
      if (t - ant <= TOL && t !== c) continue;
      const v = no({ x: w.a.x + (w.b.x - w.a.x) * t / c, y: w.a.y + (w.b.y - w.a.y) * t / c });
      if (v === u) continue;
      const ch = Math.min(u, v) + '-' + Math.max(u, v);
      if (!arestas.has(ch)) arestas.set(ch, { u, v, esp: w.esp, parede: w.id, t0: ant, t1: t });
      ant = t; u = v;
    }
  }
  return { nos, arestas: [...arestas.values()] };
}

/** Contorno deslocado para dentro pela metade da espessura de cada parede. */
function recua(pts, lados) {
  const n = pts.length, r = [];
  const linha = i => {
    const a = pts[i], b = pts[(i + 1) % n], c = dist(a, b), dx = (b.x - a.x) / c, dy = (b.y - a.y) / c, e = lados[i].esp / 2;
    return { x: a.x - dy * e, y: a.y + dx * e, dx, dy, nx: -dy * e, ny: dx * e };
  };
  for (let i = 0; i < n; i++) {
    const p = linha((i + n - 1) % n), q = linha(i), k = p.dx * q.dy - p.dy * q.dx, v = pts[i];
    if (Math.abs(k) < 1e-3) {
      r.push({ x: v.x + p.nx, y: v.y + p.ny });
      if (Math.hypot(p.nx - q.nx, p.ny - q.ny) > .01) r.push({ x: v.x + q.nx, y: v.y + q.ny });
    } else {
      const t = ((q.x - p.x) * q.dy - (q.y - p.y) * q.dx) / k;
      r.push({ x: p.x + p.dx * t, y: p.y + p.dy * t });
    }
  }
  return r;
}

/** Remove pontos no meio de um lado reto. */
export function simplifica(pts) {
  return pts.filter((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], c = dist(a, b);
    return dist(a, p) > .01 && (c < .01 || Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / c > .5);
  });
}

function centro(pts, furos) {
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const folga = p => {
    if (!dentro(p, pts) || furos.some(f => dentro(p, f))) return -1;
    let m = Infinity;
    for (const c of [pts, ...furos]) for (let i = 0; i < c.length; i++) m = Math.min(m, projeta(p, c[i], c[(i + 1) % c.length]).d);
    return m;
  };
  const meio = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  let melhor = meio, fm = folga(meio);
  const f0 = fm;
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const p = { x: x0 + (x1 - x0) * i / 16, y: y0 + (y1 - y0) * j / 16 }, f = folga(p);
    if (f > fm + .01) { fm = f; melhor = p; }
  }
  return f0 > fm * .6 ? meio : melhor;
}

/**
 * Acha os cômodos fechados pelas paredes.
 * Devolve { comodos, externos }; cada um com eixo (linha central), contorno (face da parede), lados e área em cm².
 */
export function achaComodos(paredes) {
  const g = grafo(paredes);
  let ar = g.arestas;
  for (;;) {
    const grau = new Map();
    for (const e of ar) for (const n of [e.u, e.v]) grau.set(n, (grau.get(n) || 0) + 1);
    const r = ar.filter(e => grau.get(e.u) > 1 && grau.get(e.v) > 1);
    if (r.length === ar.length) break;
    ar = r;
  }
  const saidas = new Map();
  const poe = (u, v, e) => {
    if (!saidas.has(u)) saidas.set(u, []);
    saidas.get(u).push({ u, v, e, ang: Math.atan2(g.nos[v].y - g.nos[u].y, g.nos[v].x - g.nos[u].x) });
  };
  for (const e of ar) { poe(e.u, e.v, e); poe(e.v, e.u, e); }
  for (const l of saidas.values()) l.sort((a, b) => a.ang - b.ang);
  const visto = new Set(), comodos = [], externos = [];
  for (const l of saidas.values()) for (const ini of l) {
    if (visto.has(ini)) continue;
    const ciclo = [];
    let h = ini;
    while (!visto.has(h)) {
      visto.add(h); ciclo.push(h);
      const s = saidas.get(h.v), i = s.findIndex(o => o.v === h.u);
      h = s[(i + s.length - 1) % s.length];
    }
    const eixo = ciclo.map(c => g.nos[c.u]), lados = ciclo.map(c => c.e), a = areaSinal(eixo);
    const f = { eixo, lados, contorno: simplifica(recua(eixo, lados)), furos: [], furosEixo: [], ladosFuros: [] };
    if (a > 1) { f.area = Math.max(0, areaSinal(f.contorno)); comodos.push(f); }
    else if (a < -1) { f.area = Math.abs(areaSinal(f.contorno)); externos.push(f); }
  }
  // construção solta dentro de um cômodo: desconta a área
  for (const x of externos) {
    const p = x.eixo[0], a = Math.abs(areaSinal(x.eixo));
    const pai = comodos.filter(c => !c.eixo.some(q => dist(q, p) <= TOL) && dentro(p, c.eixo) && areaSinal(c.eixo) > a)
      .sort((m, n) => areaSinal(m.eixo) - areaSinal(n.eixo))[0];
    if (!pai) continue;
    x.interno = true;
    pai.furos.push(x.contorno); pai.furosEixo.push(x.eixo); pai.ladosFuros.push(...x.lados); pai.area -= x.area;
  }
  for (const c of comodos) c.centro = centro(c.contorno, c.furos);
  return { comodos, externos };
}

import { estruturaCasa } from './estrutura.js';
export const CFG = { casaColuna: 4, peDireito: 270, perda: 10, caixa: 2, demaos: 2, rendimento: 10, blocos: 12.5, muroColuna: 2.5, muroFund: 0, telhas: 16 };
/** Pisos que não se compram em caixa, e os que são assentados com argamassa. */
const SEM_PISO = new Set(['cimento', 'grama']), COM_COLA = new Set(['claro', 'cinza', 'marmore', 'ceramica', 'barro']);

/** Telhado de duas águas com beiral de 50 cm, se o contorno for um retângulo; senão, laje. Áreas em m². Igual ao 3D. */
export function telhado(contorno) {
  const xs = contorno.map(p => p.x), ys = contorno.map(p => p.y), l = Math.max(...xs) - Math.min(...xs), a = Math.max(...ys) - Math.min(...ys), area = Math.abs(areaSinal(contorno));
  if (area < l * a * .985) return { laje: area / 1e4, aguas: 0 };
  const meio = Math.min(l, a) / 2 + 50; return { laje: 0, aguas: 2 * Math.hypot(meio, meio * .32) * (Math.max(l, a) + 100) / 1e4 };
}

/** Quantidades por cômodo e totais. Áreas em m², comprimentos em m. */
export function calcula(proj, faces = achaComodos(proj.paredes)) {
  const cfg = { ...CFG, ...proj.cfg }, pd = cfg.peDireito / 100;
  const noLado = lados => proj.aberturas.filter(o => lados.some(l => l.parede === o.parede && o.t >= l.t0 && o.t < l.t1));
  const vao = l => l.reduce((s, o) => s + o.larg * Math.min(o.alt, cfg.peDireito) / 1e4, 0);
  const comodos = faces.comodos.map(c => {
    const m = metaDe(c, proj.comodos), per = (perimetro(c.contorno) + c.furos.reduce((s, f) => s + perimetro(f), 0)) / 100;
    const ab = noLado([...c.lados, ...c.ladosFuros]);
    return {
      nome: m?.nome || 'Cômodo', azulejo: !!m?.azulejo, compra: SEM_PISO.has(m?.piso) ? 0 : c.area / 1e4, cola: COM_COLA.has(m?.piso || 'claro') ? c.area / 1e4 : 0, contrapiso: m?.piso === 'grama' ? 0 : c.area / 1e4, area: c.area / 1e4, perimetro: per,
      parede: Math.max(0, per * pd - vao(ab)),
      rodape: m?.azulejo || m?.piso === 'grama' ? 0 : Math.max(0, per - ab.filter(o => !o.peitoril).reduce((s, o) => s + o.larg / 100, 0)),
    };
  });
  const soma = (l, k) => l.reduce((s, c) => s + c[k], 0), k = 1 + cfg.perda / 100;
  const piso = soma(comodos, 'area'), azulejo = soma(comodos.filter(c => c.azulejo), 'parede');
  const pintura = soma(comodos.filter(c => !c.azulejo), 'parede');
  const fora = faces.externos.filter(x => !x.interno);
  const externa = fora.reduce((s, x) => s + Math.max(0, perimetro(x.contorno) / 100 * pd - vao(noLado(x.lados))), 0);
  const alvenaria = Math.max(0, proj.paredes.reduce((s, w) => s + dist(w.a, w.b) / 100 * pd, 0) - vao(proj.aberturas));
  // massa 1:6 para assentar os blocos (1,5 cm) e, nas faces, chapisco de 0,5 cm e reboco de 2 cm; contrapiso de 4 cm, 1:4
  const comprado = soma(comodos, 'compra'), contrapiso = soma(comodos, 'contrapiso'), faces2 = pintura + azulejo + externa, est = fora.length ? estruturaCasa(proj.paredes, pd, cfg.casaColuna) : { estParede: 0 }, areaBlocos = Math.max(0, alvenaria - est.estParede), massa = areaBlocos * .015 + faces2 * .02, colado = soma(comodos, 'cola') + azulejo;
  const telh = fora.map(x => telhado(x.contorno)), aguas = telh.reduce((s, t) => s + t.aguas, 0), laje = telh.reduce((s, t) => s + t.laje, 0);
  const litros = a => a * cfg.demaos / cfg.rendimento;
  return {
    ...est, areaBlocos, comodos, construida: soma(fora, 'area') / 1e4, piso, azulejo, pintura, teto: piso, externa, alvenaria,
    cimento: Math.ceil((massa * 230 + faces2 * .005 * 450 + contrapiso * .04 * 300) * 1.1 / 50 - 1e-9) + 0, areia: ((massa + faces2 * .005) * 1.15 + contrapiso * .04 * 1.1) * 1.1,
    colado, cola: Math.ceil(colado * 5 * k / 20 - 1e-9) + 0, rejunte: colado * .3 * k, telhado: aguas, telhas: Math.ceil(aguas * cfg.telhas * 1.1 - 1e-9) + 0, laje,
    pisoCompra: comprado * k, caixas: Math.ceil(comprado * k / cfg.caixa - 1e-9) + 0, azulejoCompra: azulejo * k,
    rodape: soma(comodos, 'rodape') * k, tinta: litros(pintura), tintaTeto: litros(piso), tintaExterna: litros(externa),
    blocos: Math.ceil(areaBlocos * cfg.blocos * 1.05 - 1e-9) + 0,
    portas: proj.aberturas.filter(o => o.tipo !== 'vao' && !o.peitoril).length, janelas: proj.aberturas.filter(o => o.peitoril).length,
  };
}

export const metaDe = (c, metas = []) => metas.find(m => dentro(m, c.eixo) && !c.furosEixo.some(f => dentro(m, f)));

/** Medidas internas do cômodo, se ele for um retângulo alinhado à folha. */
export function medidasRetangulo(c) {
  const p = c.contorno;
  if (p.length !== 4 || p.some((a, i) => { const b = p[(i + 1) % 4]; return Math.abs(a.x - b.x) > .5 && Math.abs(a.y - b.y) > .5; })) return null;
  const xs = p.map(q => q.x), ys = p.map(q => q.y);
  return { larg: Math.max(...xs) - Math.min(...xs), prof: Math.max(...ys) - Math.min(...ys) };
}

/** Parede a mover para mudar a largura ('x') ou a profundidade ('y'), de preferência uma sem vizinho. */
export function ladoMovel(c, comodos, eixo) {
  const v = c.eixo.map(p => p[eixo]), achar = (lim, sentido) => {
    const l = c.lados.filter((_, i) => Math.abs(c.eixo[i][eixo] - lim) < 1 && Math.abs(c.eixo[(i + 1) % c.eixo.length][eixo] - lim) < 1);
    return { parede: l[0]?.parede, sentido, vizinho: comodos.some(o => o !== c && l.some(k => o.lados.includes(k))) };
  };
  const fim = achar(Math.max(...v), 1), ini = achar(Math.min(...v), -1);
  return fim.vizinho && !ini.vizinho ? ini : fim;
}

/** Paredes e aberturas que sobram ao apagar um cômodo. O que é dividido com outro cômodo fica. */
export function semComodo(proj, faces, c, novoId) {
  const outros = faces.comodos.filter(o => o !== c), usados = new Set(faces.comodos.flatMap(o => [...o.lados, ...o.ladosFuros]).map(l => l.parede));
  const fora = c.lados.filter(l => !outros.some(o => o.lados.includes(l)));
  return { ...tiraTrechos(proj, fora, w => !usados.has(w.id) && dentro({ x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 }, c.eixo), novoId), mudou: fora.length > 0 };
}
/** Tira pedaços de parede (parede, t0, t1) e as paredes em que pula(w) é verdadeiro. */
function tiraTrechos(proj, fora, pula, novoId) {
  const paredes = [], aberturas = [];
  for (const w of proj.paredes) {
    const t = dist(w.a, w.b), cortes = fora.filter(l => l.parede === w.id);
    if (pula(w)) continue;
    let partes = [[0, t]];
    for (const l of cortes) partes = partes.flatMap(([x, y]) => l.t1 <= x || l.t0 >= y ? [[x, y]] : [[x, l.t0], [l.t1, y]].filter(([m, n]) => n - m > TOL));
    const ponto = k => k === 0 ? { ...w.a } : k === t ? { ...w.b } : { x: Math.round((w.a.x + (w.b.x - w.a.x) * k / t) * 10) / 10, y: Math.round((w.a.y + (w.b.y - w.a.y) * k / t) * 10) / 10 };
    partes.forEach(([i, f], n) => {
      const id = n ? novoId() : w.id;
      paredes.push({ ...w, id, a: ponto(i), b: ponto(f) });
      for (const o of proj.aberturas) if (o.parede === w.id && o.t >= i && o.t <= f) aberturas.push({ ...o, parede: id, t: o.t - i });
    });
  }
  return { paredes, aberturas };
}

/** Itens que aceitam preço: unidade e quantidade a comprar. O piso conta caixas fechadas. */
export const PRECOS = {
  piso: ['m²', (r, c) => r.caixas * c.caixa], rodape: ['m', r => r.rodape], azulejo: ['m²', r => r.azulejoCompra], tinta: ['L', r => r.tinta], tintaTeto: ['L', r => r.tintaTeto],
  tintaExterna: ['L', r => r.tintaExterna], blocos: ['un', r => r.blocos], portas: ['un', r => r.portas], janelas: ['un', r => r.janelas], obra: ['m²', r => r.construida],
  cimento: ['saco', r => r.cimento], areia: ['m³', r => r.areia], cola: ['saco', r => r.cola], rejunte: ['kg', r => r.rejunte], telhas: ['un', r => r.telhas], madeirame: ['m²', r => r.telhado], laje: ['m²', r => r.laje], obraMuro: ['m²', r => r.muroArea],
  ...Object.fromEntries([['luzes', 'un'], ['interruptores', 'un'], ['tomadas', 'un'], ['caixinhas', 'un'], ['disjuntores', 'un'], ['fio15', 'm'], ['fio25', 'm'], ['fio6', 'm'], ['fio10', 'm'], ['eletroduto', 'm'], ['chuveiros', 'un'],
    ['cano25', 'm'], ['esgoto100', 'm'], ['esgoto50', 'm'], ['ventilacao', 'm'], ['regGaveta', 'un'], ['regPressao', 'un'], ['ralos', 'un'], ['caixaInspecao', 'un'], ['caixaGordura', 'un'], ['vasos', 'un'], ['cubas', 'un'], ['tanques', 'un'], ['torneiras', 'un'], ['pontosEletrica', 'ponto'], ['pontosAgua', 'ponto']].map(([k, u]) => [k, [u, r => r[k]]])),
  estCimento: ['saco', r => r.estCimento], estAreia: ['m³', r => r.estAreia], estBrita: ['m³', r => r.estBrita], estAco: ['kg', r => r.estAco], estForma: ['m²', r => r.estForma],
  quadroLuz: ['un', r => r.circuitos ? 1 : 0], caixaAgua: ['un', r => r.caixaAgua ? 1 : 0],
  cimentoMuro: ['saco', r => r.cimentoMuro], areiaMuro: ['m³', r => r.areiaMuro], britaMuro: ['m³', r => r.britaMuro], acoMuro: ['kg', r => r.acoMuro],
  blocosMuro: ['un', r => r.blocosMuro], capaMuro: ['m', r => r.capaMuro], tintaMuro: ['L', r => r.tintaMuro], portaoCarro: ['un', r => r.portaoCarro], portaoGente: ['un', r => r.portaoGente], calcada: ['m²', r => r.calcada],
};
/** Custo de cada item com preço e o total, em reais. */
export function custos(r, cfg) {
  const itens = {}; let total = 0;
  for (const [k, [, qtd]] of Object.entries(PRECOS)) { const p = cfg.precos?.[k]; if (p > 0) total += itens[k] = Math.round((qtd(r, cfg) || 0) * p * 100) / 100; }
  return { itens, total };
}

/**
 * Separa um cômodo do resto da planta, para mover, girar ou copiar.
 * As paredes divididas com outro cômodo ficam para o vizinho, e o cômodo leva uma cópia delas.
 * fica: o que resta; vai: o que anda junto. As portas vão junto, a não ser que o vizinho fique sem nenhuma.
 */
export function separa(proj, faces, c, novoId) {
  const base = semComodo(proj, faces, c, novoId), usados = new Set(faces.comodos.flatMap(o => [...o.lados, ...o.ladosFuros]).map(l => l.parede));
  const parede = id => proj.paredes.find(w => w.id === id), ponto = (w, t) => { const k = t / (dist(w.a, w.b) || 1); return { x: w.a.x + (w.b.x - w.a.x) * k, y: w.a.y + (w.b.y - w.a.y) * k }; };
  const toca = (f, o) => [...f.lados, ...f.ladosFuros].some(l => l.parede === o.parede && o.t > l.t0 && o.t < l.t1);
  const trechos = [];
  for (const l of [...c.lados].sort((x, y) => x.parede === y.parede ? x.t0 - y.t0 : x.parede < y.parede ? -1 : 1)) {
    const u = trechos.at(-1);
    if (u?.parede === l.parede && l.t0 - u.t1 <= TOL) u.t1 = Math.max(u.t1, l.t1); else trechos.push({ parede: l.parede, t0: l.t0, t1: l.t1 });
  }
  const paredes = trechos.map(l => { const w = parede(l.parede); return { ...w, id: novoId(), a: ponto(w, l.t0), b: ponto(w, l.t1) }; });
  const soltas = proj.paredes.filter(w => !usados.has(w.id) && dentro(ponto(w, dist(w.a, w.b) / 2), c.eixo));
  paredes.push(...soltas.map(w => ({ ...w, id: novoId(), a: { ...w.a }, b: { ...w.b } })));
  const meus = proj.aberturas.filter(o => toca(c, o) || soltas.some(w => w.id === o.parede));
  const passa = o => !o.peitoril, fecha = new Set(meus.filter(o => faces.comodos.every(v => v === c || !toca(v, o) || proj.aberturas.some(q => passa(q) && !meus.includes(q) && toca(v, q)))).map(o => o.id));
  const aberturas = meus.map(o => { const w = parede(o.parede), d = dist(w.a, w.b) || 1; return { o: { ...o }, p: ponto(w, o.t), u: { x: (w.b.x - w.a.x) / d, y: (w.b.y - w.a.y) / d } }; });
  return { fica: { paredes: base.paredes, aberturas: base.aberturas.filter(o => !fecha.has(o.id)) }, vai: { paredes, aberturas } };
}

/** Coloca as paredes separadas no lugar novo; move é a função que leva um ponto do lugar antigo ao novo. */
export function pousa(fica, vai, move, novoId) {
  const paredes = [...fica.paredes], aberturas = fica.aberturas.map(o => ({ ...o }));
  for (const w of vai.paredes) trechosLivres(move(w.a), move(w.b), fica.paredes).forEach((s, i) => paredes.push({ ...w, ...s, id: i ? novoId() : w.id }));
  const zero = move({ x: 0, y: 0 });
  for (const { o, p, u } of vai.aberturas) {
    const q = move(p), k = move(u), v = { x: k.x - zero.x, y: k.y - zero.y };
    const r = paredes.map(w => ({ w, r: projeta(q, w.a, w.b), c: dist(w.a, w.b) })).filter(x => x.r.d < 2 && Math.abs((x.w.b.x - x.w.a.x) * v.x + (x.w.b.y - x.w.a.y) * v.y) > x.c * .99).sort((x, y) => x.r.d - y.r.d)[0];
    if (!r || aberturas.some(x => x.parede === r.w.id && Math.abs(x.t - r.r.t) < (x.larg + o.larg) / 2)) continue;
    const vira = (r.w.b.x - r.w.a.x) * v.x + (r.w.b.y - r.w.a.y) * v.y < 0;
    aberturas.push({ ...o, id: aberturas.some(x => x.id === o.id) ? novoId() : o.id, parede: r.w.id, t: r.r.t, lado: vira ? -o.lado : o.lado, inv: vira ? !o.inv : o.inv });
  }
  return { paredes, aberturas };
}

/** Cômodo cercado: tira a divisa mais comprida e junta o espaço ao vizinho. */
export function juntaVizinho(proj, faces, c, novoId) {
  const l = c.lados.filter(l => faces.comodos.some(o => o !== c && o.lados.includes(l))).sort((a, b) => (b.t1 - b.t0) - (a.t1 - a.t0))[0]; if (!l) return null;
  const viz = faces.comodos.find(o => o !== c && o.lados.includes(l));
  return { ...tiraTrechos(proj, c.lados.filter(q => viz.lados.includes(q)), () => false, novoId), viz };
}
