// Colisão e caminho para andar pela casa. Sem DOM. Medidas em cm.
import { areaComum, areaSinal, cobertura, dentro, dist, projeta } from './geo.js';
import { MOVEIS } from './moveis.js';
import { LAJE } from './andares.js';
import { contorno, degraus, subida, vao } from './escada.js';

const CORPO = 20, FOLGA = 14, CEL = 15, BEIRA = 18, CORRIMAO = 95, BOLSAO = 15000;
const MIOLO = { arvore: .2, guardasol: .35 }; // copa e guarda-sol não barram, só o meio

const aBorda = (p, pts) => pts.reduce((m, a, i) => Math.min(m, projeta(p, a, pts[(i + 1) % pts.length]).d), 1e9);
/**
 * Prepara os obstáculos uma vez e devolve a função que diz se um ponto está ocupado.
 * lig é o pavimento em ligacoes(): o vão no piso, o corpo da escada, a caixa do elevador e a beira da laje também barram.
 */
export function obstaculos(proj, muros = [], lig = null) {
  const ws = proj.paredes.map(w => ({ w, r: w.esp / 2 + CORPO, vaos: proj.aberturas.filter(o => o.parede === w.id && !o.peitoril && o.tipo !== 'portao') }));
  const ms = proj.moveis.filter(o => o.a >= 25 && !(MOVEIS[o.tipo].y > 100)).map(o => {
    const k = MIOLO[o.tipo] || 1; return { x: o.x, y: o.y, c: Math.cos(o.rot), s: Math.sin(o.rot), l: o.l * k / 2 + FOLGA, p: o.p * k / 2 + FOLGA };
  });
  const parede = p => ws.some(({ w, r, vaos }) => { const q = projeta(p, w.a, w.b); return q.d <= r && !vaos.some(o => Math.abs(q.t - o.t) < o.larg / 2 - 12); });
  const movel = p => ms.some(o => { const dx = p.x - o.x, dy = p.y - o.y; return Math.abs(dx * o.c + dy * o.s) < o.l && Math.abs(-dx * o.s + dy * o.c) < o.p; });
  const muro = p => muros.some(m => p.x > m.x0 - CORPO && p.x < m.x1 + CORPO && p.y > m.y0 - CORPO && p.y < m.y1 + CORPO);
  if (!lig) return p => movel(p) || parede(p) || muro(p);
  // o pé da escada fica livre: o primeiro degrau só barra a partir da própria borda
  const ds = lig.sobe.flatMap(k => degraus(k.e, k.altura).map((d, i) => ({ ...d, c: Math.cos(d.rot), s: Math.sin(d.rot), pe: i ? FOLGA : 0 })));
  const escada = p => ds.some(d => { const dx = p.x - d.x, dy = p.y - d.y, u = dx * d.s - dy * d.c; return Math.abs(dx * d.c + dy * d.s) < d.l / 2 + FOLGA && u > -d.p / 2 - d.pe && u < d.p / 2 + FOLGA; });
  const buracos = [...lig.vaos, ...lig.elevadores.map(k => k.vao)], buraco = p => buracos.some(v => dentro(p, v) || aBorda(p, v) < BEIRA);
  const pisa = p => lig.piso.some(l => dentro(p, l)), queda = lig.n && lig.piso.length ? p => ![[0, 0], [BEIRA, 0], [-BEIRA, 0], [0, BEIRA], [0, -BEIRA]].every(([x, y]) => pisa({ x: p.x + x, y: p.y + y })) : () => false;
  return p => movel(p) || parede(p) || muro(p) || escada(p) || buraco(p) || queda(p);
}

/**
 * O que liga um pavimento ao outro. pavs vem de pavimentos(obra); projs e faces têm um item por andar.
 * Para cada pavimento: sobe (escadas que saem dele: { e, altura, pts }), desce (as que chegam nele), elevadores ({ e, n, vao, porta }) que param nele,
 * vaos no piso dele, tetoVaos no teto, terracos (contornos do pavimento de baixo que ficam em parte descobertos e viram laje),
 * soltos (contornos dele sem nada em cima, com telhado próprio), sobre (contornos do de cima) e piso (onde se pode pisar).
 */
export function ligacoes(pavs, projs, faces) {
  const ultimo = pavs.length - 1, contornos = p => p ? faces[p.i].externos.filter(x => !x.interno).map(x => x.contorno) : [], elevadores = [];
  // o elevador sobe do primeiro pavimento do andar em que está; outro no mesmo lugar, mais acima, é o mesmo
  for (const p of pavs) if (!p.rep && p.n < ultimo) for (const e of projs[p.i].escadas || []) if (e.tipo === 'elevador' && !elevadores.some(o => dist(o.e, e) < 80)) elevadores.push({ e, n: p.n, vao: vao(e, p.peDireito + LAJE), porta: portaElevador(e) });
  const r = pavs.map(p => {
    const altura = p.peDireito + LAJE, meus = contornos(p), sobre = contornos(pavs[p.n + 1]), falta = c => sobre.reduce((s, x) => s + areaComum(c, x), 0) <= Math.abs(areaSinal(c)) * .01;
    const sobe = p.n < ultimo ? (projs[p.i].escadas || []).filter(e => e.tipo !== 'elevador').map(e => ({ e, altura, pts: subida(e, altura), vao: vao(e, altura), caixa: contorno(e, altura) })) : [];
    return { n: p.n, meus, sobre, sobe, elevadores: elevadores.filter(o => o.n <= p.n), novos: elevadores.filter(o => o.n < p.n), soltos: p.n === ultimo ? [] : meus.filter(falta), descobertos: p.n === ultimo ? [] : meus.filter(c => !falta(c) && cobertura(c, sobre).laje > 0) };
  });
  return r.map((k, n) => {
    const de = r[n - 1], terracos = de?.descobertos || [];
    return { ...k, desce: de?.sobe || [], vaos: de ? [...de.sobe.map(e => e.vao), ...k.novos.map(o => o.vao)] : [], tetoVaos: n < ultimo ? [...k.sobe.map(e => e.vao), ...k.elevadores.map(o => o.vao)] : [], terracos, piso: [...k.meus, ...terracos] };
  });
}
/** Lugar em frente à porta do elevador: o lado de baixo da caixa, como o pé das escadas. */
export const portaElevador = (e, longe = 80 + CORPO + 22) => ({ x: e.x - Math.sin(e.rot || 0) * longe, y: e.y + Math.cos(e.rot || 0) * longe });

/** Onde a pessoa para antes de subir (ou de descer), um passo antes da escada. */
export function pontaEscada(k, descendo) {
  const [a, b] = descendo ? [k.pts.at(-1), k.pts.at(-2)] : k.pts, d = dist(a, b) || 1, q = descendo ? 0 : 25; return { x: a.x - (b.x - a.x) / d * q, y: a.y - (b.y - a.y) / d * q, dx: (b.x - a.x) / d, dy: (b.y - a.y) / d };
}
/** Trajeto de quem está em p, com z contado do piso de onde a escada sai. */
export function trajeto(k, p, descendo) {
  const l = descendo ? [...k.pts].reverse() : k.pts, r = [{ x: p.x, y: p.y, z: l[0].z }, ...l]; let s = 0;
  return r.map((q, i) => ({ ...q, s: s += i ? Math.hypot(q.x - r[i - 1].x, q.y - r[i - 1].y) : 0 }));
}
/** Ponto do trajeto depois de andar s cm. */
export function noTrajeto(l, s) {
  let i = 1; while (i < l.length - 1 && l[i].s < s) i++;
  const a = l[i - 1], b = l[i], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}
/** Escada em que a pessoa entra andando na direção (vx, vy): { k, descendo }, ou null. */
export function escadaNoPe(lig, p, vx, vy) {
  const v = Math.hypot(vx, vy); if (v < .01) return null;
  for (const [l, descendo] of [[lig.sobe, false], [lig.desce, true]]) for (const k of l) {
    const q = pontaEscada(k, descendo), dx = p.x - q.x, dy = p.y - q.y, u = dx * q.dx + dy * q.dy;
    if (u > -14 && u < 40 && Math.abs(dx * q.dy - dy * q.dx) < Math.max(20, k.e.larg / 2 - 8) && (vx * q.dx + vy * q.dy) / v > .6) return { k, descendo };
  }
  return null;
}
/** O raio passa pelo corpo da escada, dos degraus até o corrimão? z conta do piso de onde ela sai, e o raio vai até a distância fim. */
export function cruzaEscada(k, o, d, fim) {
  return degraus(k.e, k.altura).some(g => {
    const c = Math.cos(g.rot), s = Math.sin(g.rot), x = o.x - g.x, y = o.y - g.y; let a = 0, b = fim;
    for (const [p, v, m0, m1] of [[x * c + y * s, d.x * c + d.y * s, -g.l / 2, g.l / 2], [y * c - x * s, d.y * c - d.x * s, -g.p / 2, g.p / 2], [o.z, d.z, g.topo - 30, g.topo + CORRIMAO]]) {
      if (Math.abs(v) < 1e-9) { if (p < m0 || p > m1) return false; continue; }
      const t0 = (m0 - p) / v, t1 = (m1 - p) / v; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1));
    }
    return a <= b;
  });
}
/**
 * Escada que a pessoa quis tocar: { k, descendo }, ou null. O raio sai de o na direção d (unitária), com z contado do piso atual,
 * e para em alvo: { t (distância), n (pavimento), e (escada tocada, se for uma), guarda (tocou o guarda-corpo do vão dela) }. pd é a altura do teto.
 */
export function escadaTocada(lig, o, d, alvo, pd) {
  const { t, n, e, guarda } = alvo, em = s => ({ x: o.x + d.x * s, y: o.y + d.y * s });
  const peloVao = (l, z) => { const s = (z - o.z) / d.z; return s > 0 && s < t - .5 ? l.find(k => dentro(em(s), k.vao)) : null; };
  const teto = () => peloVao(lig.sobe, pd), piso = () => peloVao(lig.desce, 0);
  if (e) {
    const descendo = n < lig.n || !!guarda && n === lig.n, l = descendo ? lig.desce : lig.sobe, p = em(t);
    const k = l.find(k => k.e === e) || (descendo ? piso() : teto()) || [...l].sort((a, b) => dist(a.e, p) - dist(b.e, p))[0]; if (k) return { k, descendo };
  }
  // entre as barras do corrimão, a parede atrás dos degraus ou o outro piso visto pelo vão
  const k = lig.sobe.find(k => cruzaEscada(k, o, d, t)) || teto(); if (k) return { k, descendo: false };
  const b = piso(); return b ? { k: b, descendo: true } : null;
}
/** Volta de p em direção a quem olhou, em de, até um lugar livre a pelo menos um passo: a frente da parede, do vidro ou do móvel tocado. */
export function recua(p, de, bate) {
  const n = Math.ceil(dist(p, de) / 5); for (let i = 5; i < n; i++) { const q = { x: p.x + (de.x - p.x) * i / n, y: p.y + (de.y - p.y) * i / n }; if (!bate(q)) return q; }
  return { x: de.x, y: de.y };
}
/** Partes do contorno em que quer(ponto, n) é verdade, de passo em passo: [{ a, b, n }], n = normal para fora do polígono. */
export function trechos(pts, quer, passo = 10) {
  const r = [], s = Math.sign(areaSinal(pts)) || 1;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], d = dist(p, q); if (d < .5) return;
    const m = Math.max(1, Math.round(d / passo)), n = { x: (q.y - p.y) / d * s, y: -(q.x - p.x) / d * s }, em = t => ({ x: p.x + (q.x - p.x) * t / m, y: p.y + (q.y - p.y) * t / m });
    // entre duas amostras diferentes, acha o ponto da troca
    const troca = (a, b, v) => { for (let k = 0; k < 9; k++) { const c = (a + b) / 2; if (!!quer(em(c), n) === v) a = c; else b = c; } return (a + b) / 2; }; let ini = -1;
    for (let j = 0; j <= m; j++) { const v = j < m && quer(em(j + .5), n); if (v && ini < 0) ini = j ? troca(j - .5, j + .5, false) : 0; else if (!v && ini >= 0) { r.push({ a: em(ini), b: em(j < m ? troca(j - .5, j + .5, true) : m), n }); ini = -1; } }
  });
  return r;
}

/** Quadriculado dos lugares por onde dá para passar, calculado uma vez ao abrir o 3D. */
export function quadricula(proj, bate, margem = 250, mais = []) {
  const pts = [...mais, ...proj.paredes.flatMap(w => [w.a, w.b]), ...proj.moveis]; if (!pts.length) pts.push({ x: 0, y: 0 });
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y), x0 = Math.min(...xs) - margem, y0 = Math.min(...ys) - margem;
  const cel = Math.max(CEL, (Math.max(...xs) - x0 + margem) / 260, (Math.max(...ys) - y0 + margem) / 260);
  const n = Math.ceil((Math.max(...xs) + margem - x0) / cel), m = Math.ceil((Math.max(...ys) + margem - y0) / cel), livre = new Uint8Array(n * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) livre[j * n + i] = bate({ x: x0 + (i + .5) * cel, y: y0 + (j + .5) * cel }) ? 0 : 1;
  const q = { x0, y0, n, m, cel, livre }; tiraBolsoes(q, bate); return q;
}
const centro = (q, k) => ({ x: q.x0 + (k % q.n + .5) * q.cel, y: q.y0 + (Math.floor(k / q.n) + .5) * q.cel });
function celula(q, p) { const i = Math.floor((p.x - q.x0) / q.cel), j = Math.floor((p.y - q.y0) / q.cel); return i < 0 || j < 0 || i >= q.n || j >= q.m ? -1 : j * q.n + i; }

/** Vão pequeno sem saída, como atrás de um sofá, deixa de contar como livre: quem fosse posto ali ficaria preso. */
function tiraBolsoes(q, bate) {
  const { n, m, livre, cel } = q, visto = new Uint8Array(n * m), presos = []; let sobra = false;
  const meio = (a, b) => { const p = centro(q, a), r = centro(q, b); return { x: (p.x + r.x) / 2, y: (p.y + r.y) / 2 }; };
  // só perto de um obstáculo pode haver uma quina fina entre duas células livres
  const beira = c => { const i = c % n; return !i || i === n - 1 || c < n || c >= n * (m - 1) || !(livre[c - 1] && livre[c + 1] && livre[c - n - 1] && livre[c - n] && livre[c - n + 1] && livre[c + n - 1] && livre[c + n] && livre[c + n + 1]); };
  for (let k = 0; k < livre.length; k++) if (livre[k] && !visto[k]) {
    const l = [k]; visto[k] = 1;
    for (let h = 0; h < l.length; h++) {
      const c = l[h], i = c % n, b = beira(c);
      for (const v of [i ? c - 1 : -1, i < n - 1 ? c + 1 : -1, c - n, c + n]) if (v >= 0 && v < n * m && livre[v] && !visto[v] && (!b && !beira(v) || !bate(meio(c, v)))) { visto[v] = 1; l.push(v); }
    }
    if (l.length * cel * cel < BOLSAO) presos.push(...l); else sobra = true;
  }
  if (sobra) for (const k of presos) livre[k] = 0;
}
/** O ponto está num lugar de onde dá para sair andando? */
export const temSaida = (q, p) => { const k = celula(q, p); return k >= 0 && !!q.livre[k]; };

const reta = (a, b, bate) => { const n = Math.ceil(dist(a, b) / 2.5); for (let i = 1; i <= n; i++) if (bate({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n })) return false; return true; };

/** Caminho de a até o lugar alcançável mais perto de b. Devolve os pontos, sem o primeiro. */
export function rota(q, a, b, bate) {
  const { n, m, livre } = q; let ini = celula(q, a);
  if (ini < 0 || !livre[ini]) { let d = 1e9; for (let k = 0; k < livre.length; k++) if (livre[k]) { const e = dist(centro(q, k), a); if (e < d) { d = e; ini = k; } } if (d > 120) return []; }
  const beira = (i, j) => { for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (i + x < 0 || j + y < 0 || i + x >= n || j + y >= m || !livre[(j + y) * n + i + x]) return true; return false; };
  // a partir da origem, em ondas por custo (reto 2, diagonal 3)
  const custo = new Int32Array(n * m).fill(-1), de = new Int32Array(n * m).fill(-1), filas = [[ini]]; custo[ini] = 0;
  let alvo = ini, perto = dist(centro(q, ini), b);
  for (let c = 0; c < filas.length; c++) for (const k of filas[c] || []) {
    if (custo[k] !== c) continue;
    const d = dist(centro(q, k), b); if (d < perto) { perto = d; alvo = k; }
    const i = k % n, j = (k - i) / n;
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
      const X = i + dx, Y = j + dy, v = Y * n + X; if ((!dx && !dy) || X < 0 || Y < 0 || X >= n || Y >= m || !livre[v]) continue;
      if (dx && dy && (!livre[j * n + X] || !livre[Y * n + i])) continue;
      const t = c + (dx && dy ? 3 : 2); if (custo[v] >= 0 && custo[v] <= t) continue;
      if ((beira(i, j) || beira(X, Y)) && !reta(centro(q, k), centro(q, v), bate)) continue; // quina fina entre duas células livres
      custo[v] = t; de[v] = k; (filas[t] ||= []).push(v);
    }
  }
  const l = []; for (let k = alvo; k >= 0; k = de[k]) l.push(centro(q, k)); l.reverse();
  if (perto < q.cel * 1.5 && !bate(b) && reta(l.at(-1), b, bate)) l.push({ x: b.x, y: b.y });
  // corta as curvas desnecessárias
  const r = []; let p = a, i = 0;
  while (i < l.length) { let j = l.length - 1; while (j > i && !reta(p, l[j], bate)) j--; r.push(p = l[j]); i = j + 1; }
  return r;
}
/** Lugar livre mais perto de p, entre os que valem. */
export function livrePerto(q, p, vale = () => true) {
  let d = 1e9, r = null;
  for (let k = 0; k < q.livre.length; k++) if (q.livre[k]) { const c = centro(q, k), e = dist(c, p); if (e < d && vale(c)) { d = e; r = c; } }
  return r;
}
