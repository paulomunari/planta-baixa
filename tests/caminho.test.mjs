import test from 'node:test';
import assert from 'node:assert/strict';
import { achaComodos, dist } from '../js/geo.js';
import { livrePerto, obstaculos, quadricula, rota } from '../js/caminho.js';
import { MODELOS } from '../js/projeto.js';

for (const k of ['casa', 'kitnet', 'casa1', 'casa3', 'estreita', 'loja']) test('dá para andar por toda a casa: ' + k, () => {
  const p = MODELOS[k](), f = achaComodos(p.paredes), bate = obstaculos(p), q = quadricula(p, bate);
  const ini = livrePerto(q, f.comodos.sort((a, b) => b.area - a.area)[0].centro);
  for (const c of f.comodos) {
    const alvo = livrePerto(q, c.centro), r = rota(q, ini, alvo, bate);
    assert.ok(r.length && dist(r.at(-1), alvo) < 40, p.comodos.find(x => dist(x, c.centro) < 200)?.nome);
    let a = ini; for (const b of r) { const n = Math.ceil(dist(a, b) / 10); for (let i = 0; i <= n; i++) assert.ok(!bate({ x: a.x + (b.x - a.x) * i / (n || 1), y: a.y + (b.y - a.y) * i / (n || 1) }), 'atravessou algo'); a = b; }
  }
});
test('móvel barra, tapete não', () => {
  const p = MODELOS.vazio(); p.moveis = [{ tipo: 'sofa3', x: 0, y: 0, l: 200, p: 90, a: 80, rot: 0 }, { tipo: 'tapete', x: 500, y: 0, l: 200, p: 90, a: 1.5, rot: 0 }];
  const b = obstaculos(p); assert.ok(b({ x: 50, y: 20 })); assert.ok(!b({ x: 500, y: 0 })); assert.ok(!b({ x: 0, y: 80 }));
});
