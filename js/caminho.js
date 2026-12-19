// Colisão e caminho para andar pela casa. Sem DOM. Medidas em cm.
import { dist, projeta } from './geo.js';
import { MOVEIS } from './moveis.js';

const CORPO = 20, FOLGA = 14, CEL = 15;
const MIOLO = { arvore: .2, guardasol: .35 }; // copa e guarda-sol não barram, só o meio

/** Prepara os obstáculos uma vez e devolve a função que diz se um ponto está ocupado. */
export function obstaculos(proj, muros = []) {
  const ws = proj.paredes.map(w => ({ w, r: w.esp / 2 + CORPO, vaos: proj.aberturas.filter(o => o.parede === w.id && !o.peitoril && o.tipo !== 'portao') }));
  const ms = proj.moveis.filter(o => o.a >= 25 && !(MOVEIS[o.tipo].y > 100)).map(o => {
    const k = MIOLO[o.tipo] || 1; return { x: o.x, y: o.y, c: Math.cos(o.rot), s: Math.sin(o.rot), l: o.l * k / 2 + FOLGA, p: o.p * k / 2 + FOLGA };
  });
  const parede = p => ws.some(({ w, r, vaos }) => { const q = projeta(p, w.a, w.b); return q.d <= r && !vaos.some(o => Math.abs(q.t - o.t) < o.larg / 2 - 12); });
  const movel = p => ms.some(o => { const dx = p.x - o.x, dy = p.y - o.y; return Math.abs(dx * o.c + dy * o.s) < o.l && Math.abs(-dx * o.s + dy * o.c) < o.p; });
  const muro = p => muros.some(m => p.x > m.x0 - CORPO && p.x < m.x1 + CORPO && p.y > m.y0 - CORPO && p.y < m.y1 + CORPO);
  return p => movel(p) || parede(p) || muro(p);
}

/** Quadriculado dos lugares por onde dá para passar, calculado uma vez ao abrir o 3D. */
export function quadricula(proj, bate, margem = 250, mais = []) {
  const pts = [...mais, ...proj.paredes.flatMap(w => [w.a, w.b]), ...proj.moveis]; if (!pts.length) pts.push({ x: 0, y: 0 });
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y), x0 = Math.min(...xs) - margem, y0 = Math.min(...ys) - margem;
  const cel = Math.max(CEL, (Math.max(...xs) - x0 + margem) / 260, (Math.max(...ys) - y0 + margem) / 260);
  const n = Math.ceil((Math.max(...xs) + margem - x0) / cel), m = Math.ceil((Math.max(...ys) + margem - y0) / cel), livre = new Uint8Array(n * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) livre[j * n + i] = bate({ x: x0 + (i + .5) * cel, y: y0 + (j + .5) * cel }) ? 0 : 1;
  return { x0, y0, n, m, cel, livre };
}
const centro = (q, k) => ({ x: q.x0 + (k % q.n + .5) * q.cel, y: q.y0 + (Math.floor(k / q.n) + .5) * q.cel });
function celula(q, p) { const i = Math.floor((p.x - q.x0) / q.cel), j = Math.floor((p.y - q.y0) / q.cel); return i < 0 || j < 0 || i >= q.n || j >= q.m ? -1 : j * q.n + i; }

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
/** Lugar livre mais perto de p. */
export function livrePerto(q, p) {
  let d = 1e9, r = null;
  for (let k = 0; k < q.livre.length; k++) if (q.livre[k]) { const c = centro(q, k), e = dist(c, p); if (e < d) { d = e; r = c; } }
  return r;
}
