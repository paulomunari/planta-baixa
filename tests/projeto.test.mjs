import test from 'node:test';
import assert from 'node:assert/strict';
import { novoAndar, vista } from '../js/andares.js';
import { achaComodos, calcula } from '../js/geo.js';
import { MODELOS, confere, confereCfg } from '../js/projeto.js';

const copia = o => JSON.parse(JSON.stringify(o));
const parede = (id, x = 0) => ({ id, a: { x, y: 0 }, b: { x: x + 400, y: 0 }, esp: 15 });
const obra = (...andares) => ({ v: 2, nome: 'Prédio', cfg: {}, andares });

test('planta antiga vira obra de um andar, sem perder nada', () => {
  const p = MODELOS.casa(); p.cfg.peDireito = 300; p.cfg.precos = { piso: 50 }; p.fundo = { id: 'foto', x: 1, y: 2, esc: 1, rot: 0, op: .6 };
  p.terreno = { x0: -500, y0: -500, x1: 1500, y1: 1500, frente: 2, muro: 200, carro: true, gente: false };
  const o = confere(copia(p)), a = o.andares[0];
  assert.deepEqual([o.v, o.andares.length, a.nome, a.vezes, a.peDireito], [2, 1, 'Térreo', 1, 300]); assert.deepEqual(a.escadas, []);
  for (const k of ['paredes', 'aberturas', 'moveis', 'comodos', 'fundo']) assert.deepEqual(a[k], p[k]);
  assert.deepEqual(o.terreno, p.terreno); assert.equal(o.nome, p.nome);
  const { peDireito, ...cfg } = p.cfg; assert.deepEqual(o.cfg, cfg); assert.equal(o.paredes, undefined);
  assert.deepEqual(confere(copia(o)), o);
});
test('os materiais não mudam ao virar obra', () => {
  for (const [k, cria] of Object.entries(MODELOS)) { const p = cria(), v = vista(confere(copia(p)), 0); assert.deepEqual(calcula(v, achaComodos(v.paredes)), calcula(p, achaComodos(p.paredes)), k); }
});
test('o que não é planta dá erro', () => {
  for (const o of [null, 5, 'x', {}, { andares: [] }, { andares: [null, 3] }, { andares: {} }]) assert.throws(() => confere(o));
});
test('ids únicos na obra inteira, e a abertura segue a parede dela', () => {
  const andar = x => ({ id: 'a', paredes: [parede('w', x)], aberturas: [{ id: 'o', parede: 'w', t: 200, tipo: 'porta' }], moveis: [{ id: 'm', tipo: 'vaso', x: 0, y: 0 }], comodos: [{ id: 'c', x: 0, y: 0 }], escadas: [{ id: 'e', tipo: 'reta', x: 0, y: 0 }] });
  const o = confere(obra(andar(0), andar(900))), ids = o.andares.flatMap(a => [a.id, ...['paredes', 'aberturas', 'moveis', 'comodos', 'escadas'].flatMap(k => a[k].map(q => q.id))]);
  assert.equal(ids.length, 12); assert.equal(new Set(ids).size, 12);
  for (const a of o.andares) assert.equal(a.aberturas[0].parede, a.paredes[0].id);
  assert.equal(o.andares[1].paredes[0].a.x, 900);
  // abertura presa à parede de outro andar sai
  assert.equal(confere(obra({ paredes: [parede('w')] }, { paredes: [], aberturas: [{ id: 'o', parede: 'w', t: 200, tipo: 'porta' }] })).andares[1].aberturas.length, 0);
});
test('no máximo 20 pavimentos, e o térreo não se repete', () => {
  const vezes = (...l) => confere(obra(...l.map(v => ({ ...novoAndar(), vezes: v })))).andares.map(a => a.vezes);
  assert.deepEqual(vezes(9, 3), [1, 3]); assert.deepEqual(vezes(1, 50), [1, 19]); assert.deepEqual(vezes(1, 15, 10, 2), [1, 15, 4]);
  assert.deepEqual(vezes(1, 2.4, -3, 'x'), [1, 2, 1, 1]); assert.equal(vezes(...Array(30).fill(1)).length, 20);
});
test('limites do andar', () => {
  const [a, b, c] = confere(obra({ peDireito: 50, nome: 'x'.repeat(90) }, { peDireito: 9000 }, { peDireito: 'x', nome: 'Cobertura' })).andares;
  assert.deepEqual([a.peDireito, b.peDireito, c.peDireito], [200, 600, 270]); assert.equal(a.nome.length, 40); assert.equal(b.nome, '1º andar'); assert.equal(c.nome, 'Cobertura');
  for (const k of ['paredes', 'aberturas', 'moveis', 'comodos', 'escadas']) assert.deepEqual(a[k], []);
});
test('escadas conferidas', () => {
  const l = confere(obra({ escadas: [{ id: 'a', tipo: 'reta', x: 1e9, y: -1e9, rot: 1e9, larg: 5, inv: 1 }, { tipo: 'elevador', larg: 900 }, { tipo: 'L', larg: 'x' }, { tipo: 'U' }, { tipo: 'caracol' }, null] })).andares[0].escadas;
  assert.deepEqual(l.map(e => [e.tipo, e.larg, e.inv]), [['reta', 60, true], ['elevador', 300, false], ['L', 90, false], ['U', 90, false]]);
  assert.deepEqual(l[0], { id: 'a', tipo: 'reta', x: 1e5, y: -1e5, rot: 100, larg: 60, inv: true });
});
test('ajuste dos materiais volta para a obra e para o andar', () => {
  const o = confere(MODELOS.casa()), v = vista(o, 0);
  v.cfg = confereCfg({ ...v.cfg, perda: 90, peDireito: 320 });
  assert.equal(o.cfg.perda, 50); assert.equal(o.andares[0].peDireito, 320); assert.equal('peDireito' in o.cfg, false);
});
