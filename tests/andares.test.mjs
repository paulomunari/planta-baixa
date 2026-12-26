import test from 'node:test';
import assert from 'node:assert/strict';
import { LAJE, migra, novoAndar, pavimentos, vista } from '../js/andares.js';

const antiga = () => ({ v: 1, nome: 'Casa', paredes: [{ id: 'a' }], aberturas: [], moveis: [], comodos: [], cfg: { peDireito: 300, perda: 5, precos: {} } });

test('planta antiga vira obra com o térreo', () => {
  const o = migra(antiga());
  assert.equal(o.v, 2); assert.equal(o.paredes, undefined); assert.equal(o.cfg.peDireito, undefined);
  assert.equal(o.andares.length, 1); assert.equal(o.andares[0].peDireito, 300); assert.equal(o.andares[0].paredes[0].id, 'a');
  assert.equal(migra(o), o);
});
test('a vista lê e grava no andar e na obra', () => {
  const o = migra(antiga()); o.andares.push(novoAndar('1º andar', 260)); const v = vista(o, 1);
  v.paredes = [1]; v.cfg.peDireito = 280; v.cfg.perda = 7; v.nome = 'Outra';
  assert.deepEqual(o.andares[1].paredes, [1]); assert.equal(o.andares[1].peDireito, 280); assert.equal(o.andares[0].peDireito, 300);
  assert.equal(o.cfg.perda, 7); assert.equal(o.cfg.peDireito, undefined); assert.equal(o.nome, 'Outra');
  assert.equal({ ...v.cfg }.peDireito, 280); assert.equal(vista(o, 0).cfg.peDireito, 300);
  v.terreno = { x0: 1 }; v.terreno = undefined; assert.equal('terreno' in o, false);
});
test('pavimentos repetidos empilham com a laje', () => {
  const o = { andares: [novoAndar('Térreo', 300), { ...novoAndar('Tipo', 260), vezes: 3 }] }, p = pavimentos(o);
  assert.deepEqual(p.map(x => [x.i, x.rep, x.n, x.base]), [[0, 0, 0, 0], [1, 0, 1, 300 + LAJE], [1, 1, 2, 575 + LAJE], [1, 2, 3, 850 + LAJE]]);
});
test('configuração que falta usa o padrão', () => { const v = vista({ cfg: {}, andares: [novoAndar()] }, 0); assert.equal({ ...v.cfg }.perda, 10); });
