import test from 'node:test';
import assert from 'node:assert/strict';
import { codifica, decodifica } from '../js/link.js';
import { MODELOS, confere } from '../js/projeto.js';

test('a planta vai e volta pelo link', async () => {
  const p = MODELOS.casa3(); p.cfg.precos = { piso: 50 }; p.nome = 'Casa da praia à beira-mar'; p.fundo = { id: 'x', x: 0, y: 0, esc: 1, rot: 0, op: .5 };
  const t = await codifica(p), q = confere(await decodifica(t));
  assert.ok(t.length < 5000, t.length + ' letras');
  assert.equal(q.nome, p.nome); assert.equal(q.fundo, undefined); assert.ok(!q.cfg.precos?.piso);
  for (const k of ['paredes', 'aberturas', 'moveis', 'comodos']) assert.equal(q[k].length, p[k].length);
  q.paredes.forEach((w, i) => assert.deepEqual([w.a, w.b], [p.paredes[i].a, p.paredes[i].b]));
});
test('link estragado dá erro', async () => {
  for (const t of ['', 'abc!', 'AAAA', 'x'.repeat(50)]) await assert.rejects(decodifica(t));
});
