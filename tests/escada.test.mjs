import test from 'node:test';
import assert from 'node:assert/strict';
import { LAJE } from '../js/andares.js';
import { areaSinal, dentro, dist, projeta } from '../js/geo.js';
import { CHEGADA, ESCADAS, LIVRE, contorno, degraus, medidas, novaEscada, subida, vao } from '../js/escada.js';

const perto = (a, b, m, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} e ${b}`);
const DEGRAUS = ['reta', 'L', 'U'], ALTURAS = [];
for (let a = 215; a <= 615; a += 12.5) ALTURAS.push(a);
ALTURAS.push(285, 295);
/** Roda f para todas as combinações de tipo, altura, giro, espelho e largura. */
function todas(tipos, f) {
  for (const tipo of tipos) for (const h of ALTURAS) for (const rot of [0, Math.PI / 2, Math.PI, -Math.PI / 2, .7]) for (const inv of [false, true]) for (const larg of [70, 90, 150]) {
    const e = { ...novaEscada(tipo, 320, -150), rot, inv, larg }; f(e, h, `${tipo} h${h} rot${rot} inv${inv} larg${larg}`);
  }
}
const naBorda = (p, pts, tol = 1e-6) => pts.some((a, i) => projeta(p, a, pts[(i + 1) % pts.length]).d <= tol);
const cabe = (p, pts) => dentro(p, pts) || naBorda(p, pts);
const cantos = d => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const x = i * d.l / 2, y = j * d.p / 2, c = Math.cos(d.rot), s = Math.sin(d.rot); return { x: d.x + x * c - y * s, y: d.y + x * s + y * c }; });
/** Pontos do caminho a cada poucos centímetros. */
const passos = l => l.slice(1).flatMap((q, i) => { const p = l[i]; return Array.from({ length: 11 }, (_, k) => ({ x: p.x + (q.x - p.x) * k / 10, y: p.y + (q.y - p.y) * k / 10, z: p.z + (q.z - p.z) * k / 10 })); });
const cruza = (a, b, c, d) => { const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); return o(a, b, c) * o(a, b, d) <= 0 && o(c, d, a) * o(c, d, b) <= 0; };

test('medidas seguem a regra do conforto', () => todas(DEGRAUS, (e, h, m) => {
  const r = medidas(e, h);
  assert.ok(Number.isInteger(r.n) && r.espelho >= 16 && r.espelho <= 18.5, m); perto(2 * r.espelho + r.piso, 63, m); perto(r.n * r.espelho, h, m);
}));
test('degraus somam a altura, cabem na caixa e não se sobrepõem', () => todas(DEGRAUS, (e, h, m) => {
  const r = medidas(e, h), ds = degraus(e, h), cx = contorno(e, h);
  assert.equal(ds.length, r.n - 1, m); assert.equal(ds.filter(d => d.patamar).length, e.tipo === 'reta' ? 0 : 1, m);
  let z = 0; for (const t of [...ds.map(d => d.topo), h]) { perto(t - z, r.espelho, m); z = t; }
  for (const d of ds) for (const c of cantos(d)) assert.ok(cabe(c, cx), m);
  ds.forEach((d, i) => ds.forEach((o, j) => { if (i !== j) assert.ok(!dentro(d, cantos(o)), m); }));
  const area = ds.reduce((s, d) => s + d.l * d.p, 0); assert.ok(area <= r.l * r.p + 1e-6, m);
  if (e.tipo === 'reta') perto(area, r.l * r.p, m, 1e-3);
}));
test('patamar é quadrado no L e tem a largura dos dois lances no U', () => {
  const [l, u] = ['L', 'U'].map(t => degraus(novaEscada(t, 0, 0), 285).find(d => d.patamar));
  assert.equal(l.l, l.p); assert.equal(l.l, 90); assert.equal(u.p, 90); assert.ok(u.l > 180 && u.l < 200);
});
test('caminho é contínuo, só sobe e chega ao piso de cima', () => todas(DEGRAUS, (e, h, m) => {
  const s = subida(e, h), ds = degraus(e, h), cx = contorno(e, h), v = vao(e, h), r = medidas(e, h), fim = s.at(-1), borda = s.at(-2);
  assert.equal(s[0].z, 0, m); assert.equal(fim.z, h, m); assert.equal(borda.z, h, m);
  for (let i = 1; i < s.length; i++) {
    const d = dist(s[i - 1], s[i]), dz = s[i].z - s[i - 1].z;
    assert.ok(d > 1e-3 && d <= Math.max(r.piso, e.larg + 10) + 1e-6, `${m} passo ${d}`); assert.ok(dz >= -1e-9 && dz <= r.espelho + 1e-6, `${m} subida ${dz}`);
  }
  perto(dist(s[0], ds[0]), r.piso / 2, m); assert.ok(naBorda(borda, cx) && naBorda(borda, v), m); perto(dist(borda, fim), CHEGADA, m);
  assert.ok(!dentro(fim, cx) && !dentro(fim, v), m);
  // longe das quinas, a altura do caminho fica a no máximo um espelho do degrau pisado
  for (const p of passos(s.slice(0, -1))) { const d = ds.find(d => dentro(p, cantos(d))); if (d) assert.ok(Math.abs(p.z - d.topo) <= r.espelho + 1e-6, m); }
  for (const p of passos(s.slice(0, -1))) assert.ok(cabe(p, cx), m);
}));
test('vão dá a altura livre a quem sobe', () => todas(DEGRAUS, (e, h, m) => {
  const v = vao(e, h), cx = contorno(e, h), livre = z => h - LAJE - z;
  for (const p of v) assert.ok(cabe(p, cx), m);
  for (const p of passos(subida(e, h).slice(0, -1))) if (!cabe(p, v)) assert.ok(livre(p.z) >= LIVRE - 1e-6, `${m} caminho ${livre(p.z)}`);
  for (const d of degraus(e, h)) if (cantos(d).some(c => !cabe(c, v))) assert.ok(livre(d.topo) >= LIVRE - 1e-6, `${m} degrau ${livre(d.topo)}`);
}));
test('vão da escada reta não abre um degrau a mais', () => todas(['reta'], (e, h, m) => {
  const r = medidas(e, h), aberto = areaSinal(vao(e, h)) / r.l, coberto = r.p - aberto, k = (h - LAJE - LIVRE) / r.espelho;
  assert.ok(coberto >= -1e-6 && coberto > (k - 1) * r.piso - 1e-6, m);
}));
test('vão e contorno são polígonos simples, no mesmo sentido', () => todas(Object.keys(ESCADAS), (e, h, m) => {
  for (const v of [vao(e, h), contorno(e, h)]) {
    assert.ok(v.length >= 4 && areaSinal(v) > 1, m);
    for (let i = 0; i < v.length; i++) {
      assert.ok(dist(v[i], v[(i + 1) % v.length]) > 1, m);
      for (let j = i + 2; j < v.length; j++) if ((j + 1) % v.length !== i) assert.ok(!cruza(v[i], v[i + 1], v[j], v[(j + 1) % v.length]), m);
    }
  }
}));
test('posição, giro e espelho valem para tudo', () => todas(DEGRAUS, (e, h, m) => {
  const b = { ...e, x: 0, y: 0, rot: 0, inv: false }, c = Math.cos(e.rot), s = Math.sin(e.rot), leva = p => { const x = e.inv ? -p.x : p.x; return { x: e.x + x * c - p.y * s, y: e.y + x * s + p.y * c }; };
  for (const f of [degraus, subida]) { const o = f(b, h), r = f(e, h); assert.equal(o.length, r.length); o.forEach((p, i) => { perto(dist(leva(p), r[i]), 0, m); perto(p.topo ?? p.z, r[i].topo ?? r[i].z, m); }); }
  for (const f of [vao, contorno]) { const o = f(b, h).map(leva), r = f(e, h); assert.equal(o.length, r.length); for (const p of o) assert.ok(r.some(q => dist(p, q) < 1e-6), m); }
  // cada degrau aponta para onde se sobe
  const ds = degraus(e, h); for (let i = 1; i < ds.length; i++) if (!ds[i].patamar && !ds[i - 1].patamar) { const p = medidas(e, h).piso; perto(ds[i].x - ds[i - 1].x, Math.sin(ds[i].rot) * p, m); perto(ds[i].y - ds[i - 1].y, -Math.cos(ds[i].rot) * p, m); }
}));
test('sentido padrão: sobe para cima na folha, L sai à direita, U volta para baixo', () => {
  const s = t => subida(novaEscada(t, 0, 0), 285);
  for (const t of DEGRAUS) assert.ok(s(t)[1].y < s(t)[0].y);
  assert.ok(s('reta').at(-1).y < 0); assert.ok(s('L').at(-1).x > 0 && s('L').at(-1).y < 0); assert.ok(s('U').at(-1).x > 0 && s('U').at(-1).y > 0);
});
test('elevador é uma caixa de 160 com o vão igual', () => todas(['elevador'], (e, h, m) => {
  const r = medidas(e, h); assert.deepEqual([r.l, r.p, r.n], [160, 160, 0], m); perto(areaSinal(vao(e, h)), 25600, m, 1e-3);
  assert.deepEqual(vao(e, h), contorno(e, h)); assert.deepEqual(degraus(e, h), []); assert.deepEqual(subida(e, h), []);
}));
test('escada nova usa os padrões e não traz id', () => {
  assert.deepEqual(novaEscada('L', 10, 20), { tipo: 'L', x: 10, y: 20, rot: 0, larg: ESCADAS.L.larg, inv: false });
  for (const t of Object.values(ESCADAS)) assert.ok(t.n && t.larg > 0);
});
