import test from 'node:test';
import assert from 'node:assert/strict';
import { achaComodos, dentro } from '../js/geo.js';
import { AMBIENTES, cruza, mobilia } from '../js/mobilia.js';

const caixa = (l, a) => [[0, 0, l, 0], [l, 0, l, a], [l, a, 0, a], [0, a, 0, 0]].map(([x, y, z, w], i) => ({ id: 'w' + i, a: { x, y }, b: { x: z, y: w }, esp: 15 }));
const porta = (parede, t, lado) => ({ parede, t, tipo: 'porta', larg: 80, alt: 210, peitoril: 0, inv: false, lado });

for (const [k, a] of Object.entries(AMBIENTES)) for (const parede of [0, 1, 2, 3]) test(`${a.n}, porta na parede ${parede}`, () => {
  const L = a.l * 100 + 15, A = a.p * 100 + 15, paredes = caixa(L, A), f = achaComodos(paredes).comodos[0];
  const r = mobilia(f, { paredes, aberturas: [porta('w' + parede, 60, 1)] }, k), duros = r.filter(o => !['tapete', 'espelho'].includes(o.tipo));
  assert.ok(r.length >= Math.min(3, a.itens.length), `só ${r.map(o => o.tipo)}`);
  for (const o of r) assert.ok(dentro(o, f.contorno) && [o.x, o.y, o.rot].every(Number.isFinite), o.tipo);
  duros.forEach((x, i) => duros.slice(i + 1).forEach(y => assert.ok(!cruza(x, y), x.tipo + ' em cima de ' + y.tipo)));
});
test('espaço minúsculo não quebra', () => { const paredes = caixa(65, 65); assert.ok(Array.isArray(mobilia(achaComodos(paredes).comodos[0], { paredes, aberturas: [] }, 'casal'))); });
test('nos modelos prontos nenhum móvel atravessa outro', async () => {
  const { MODELOS } = await import('../js/projeto.js'), { MOVEIS } = await import('../js/moveis.js'), y = o => MOVEIS[o.tipo].y || 0;
  for (const k in MODELOS) {
    const m = MODELOS[k]().moveis.filter(o => o.tipo !== 'tapete');
    m.forEach((a, i) => m.slice(i + 1).forEach(b => assert.ok(y(a) >= y(b) + b.a || y(b) >= y(a) + a.a || !cruza({ ...a, l: a.l - 3, p: a.p - 3 }, b), `${k}: ${a.tipo} em cima de ${b.tipo}`)));
  }
  assert.ok(MODELOS.casa3().moveis.filter(o => o.tipo === 'cadesc').length === 2);
});
test('cômodo que encolhe: os móveis se arrumam sem um em cima do outro', async () => {
  const { acompanha, arruma, batem } = await import('../js/mobilia.js');
  for (const k in AMBIENTES) for (const corte of [0, 40, 80]) {
    const a = AMBIENTES[k], L = a.l * 100 + 15, A = a.p * 100 + 15, ab = [porta('w3', 60, 1)], p0 = caixa(L, A), ms = mobilia(achaComodos(p0).comodos[0], { paredes: p0, aberturas: ab }, k).map((o, i) => ({ ...o, id: 'm' + i }));
    const p1 = caixa(L - corte, A), f = achaComodos(p1).comodos[0], antes = JSON.stringify(ms); for (const o of ms) if (corte && o.x > L / 2) o.x -= corte;
    const cad = ms.find(o => o.tipo === 'cadesc'), mesa = ms.find(o => o.tipo === 'escrivaninha'), r = arruma(f, { paredes: p1, aberturas: ab }, ms), ok = ms.filter(o => !r.sobra.includes(o));
    if (!corte) { assert.equal(r.mudou.length + r.sobra.length, 0, k + ' não devia mexer'); assert.equal(JSON.stringify(ms), antes); }
    ok.forEach((x, i) => { if (x.tipo !== 'tapete') assert.ok(dentro(x, f.contorno), k + ' ' + x.tipo); ok.slice(i + 1).forEach(y => assert.ok(!batem(x, y), `${k} -${corte}: ${x.tipo} em cima de ${y.tipo}`)); });
    if (k === 'escritorio') assert.ok(acompanha(cad, mesa), 'a cadeira fica com a mesa');
  }
});
