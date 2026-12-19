import test from 'node:test';
import assert from 'node:assert/strict';
import { achaComodos, calcula } from '../js/geo.js';
import { estruturaCasa, malha } from '../js/estrutura.js';
import { MODELOS } from '../js/projeto.js';

const P = (...l) => l.map(([x, y, z, w], i) => ({ id: 'w' + i, a: { x, y }, b: { x: z, y: w }, esp: 15 })), perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
const casa = [[0, 0, 800, 0], [800, 0, 800, 600], [800, 600, 0, 600], [0, 600, 0, 0]];
test('encontros de parede: cantos, T, cruz e emenda reta', () => {
  assert.deepEqual([malha(P(...casa)).pts.length, malha(P(...casa)).segs.length], [4, 4]);
  assert.equal(malha(P(...casa, [400, 0, 400, 600])).pts.length, 6);
  assert.equal(malha(P(...casa, [400, 0, 400, 600], [0, 300, 800, 300])).pts.length, 9);
  const e = malha(P([0, 0, 300, 0], [300, 0, 800, 0], ...casa.slice(1))); assert.equal(e.pts.length, 4); assert.ok(e.segs.some(s => s.c === 800));
});
test('sapatas, colunas, vigas, cimento e aço de uma casa de 8 × 6 m', () => {
  const r = estruturaCasa(P(...casa), 2.7, 4); // 4 cantos, mais uma no meio de cada parede
  assert.equal(r.estColunas, 8); assert.equal(r.estComp, 28); perto(r.estSapatas, 8 * .192); perto(r.estConcCol, 8 * .045 * 2.9); perto(r.estViga, 1.26);
  const conc = 8 * .192 + 8 * .1305 + 2.52; perto(r.estConcreto, conc); assert.equal(r.estCimento, Math.ceil(conc * 385 / 50)); perto(r.estAreia, conc * .605); perto(r.estBrita, conc * .825);
  perto(r.estParede, 28 * .3 + 8 * .3 * 2.4); assert.ok(r.estAco / conc > 60 && r.estAco / conc < 130, 'aço por m³: ' + r.estAco / conc);
  assert.ok(estruturaCasa(P(...casa), 2.7, 3).estColunas > 8);
});
test('modelos: estrutura entra na conta e sai da área de blocos', () => {
  for (const k in MODELOS) { const p = MODELOS[k](), r = calcula(p, achaComodos(p.paredes)); if (!p.paredes.length) continue; assert.ok(r.estColunas >= 4 && r.areaBlocos > 0 && r.areaBlocos < r.alvenaria, k); for (const [c, v] of Object.entries(r)) if (typeof v === 'number') assert.ok(Number.isFinite(v) && v >= 0, k + ' ' + c); }
});
test('modelos prontos: nada fora do lugar e contas sem nomes repetidos', async () => {
  const { atravessa, batem } = await import('../js/mobilia.js'), { dentro } = await import('../js/geo.js'), { calculaExterno, novoTerreno } = await import('../js/terreno.js'), { calculaInstalacoes } = await import('../js/instalacoes.js');
  for (const k in MODELOS) {
    const p = MODELOS[k](), f = achaComodos(p.paredes); if (!p.paredes.length) continue;
    p.moveis.forEach((a, i) => p.moveis.slice(i + 1).forEach(b => assert.ok(!batem(a, b), `${k}: ${a.tipo} e ${b.tipo}`)));
    for (const c of f.comodos) for (const o of p.moveis) if (dentro(o, c.eixo)) assert.ok(!atravessa(o, c), `${k}: ${o.tipo}`);
    p.terreno = novoTerreno(p, f); const n = [calcula(p, f), calculaExterno(p, f), calculaInstalacoes(p, f)].flatMap(Object.keys); assert.equal(new Set(n).size, n.length, k);
  }
});
