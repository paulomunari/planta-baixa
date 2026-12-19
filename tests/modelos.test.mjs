import test from 'node:test';
import assert from 'node:assert/strict';
import { achaComodos, dentro, dist } from '../js/geo.js';
import { cruza } from '../js/mobilia.js';
import { MODELOS, confere } from '../js/projeto.js';

const COMODOS = { vazio: 0, casa: 6, kitnet: 2, casa1: 4, casa3: 9, estreita: 5, loja: 3 };
for (const [k, cria] of Object.entries(MODELOS)) test('modelo ' + k, () => {
  const p = cria(), f = achaComodos(p.paredes);
  assert.equal(f.comodos.length, COMODOS[k]);
  for (const c of p.comodos) assert.ok(f.comodos.some(x => dentro(c, x.eixo)), c.nome);
  for (const o of p.aberturas) { const w = p.paredes.find(w => w.id === o.parede), c = dist(w.a, w.b); assert.ok(o.t - o.larg / 2 >= 5 && o.t + o.larg / 2 <= c - 5, `${o.tipo} fora da parede`); }
  const duros = p.moveis.filter(o => !['tapete', 'espelho', 'cadesc', 'aereo'].includes(o.tipo));
  if (!['casa', 'kitnet'].includes(k)) duros.forEach((a, i) => duros.slice(i + 1).forEach(b => assert.ok(!cruza(a, b), `${a.tipo} em cima de ${b.tipo}`)));
  assert.deepEqual(confere(JSON.parse(JSON.stringify(p))), JSON.parse(JSON.stringify(p)));
});
