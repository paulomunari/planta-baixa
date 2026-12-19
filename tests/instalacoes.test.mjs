import test from 'node:test';
import assert from 'node:assert/strict';
import { PRECOS, achaComodos, custos } from '../js/geo.js';
import { MODELOS } from '../js/projeto.js';
import { MOVEIS } from '../js/moveis.js';
import { novoTerreno } from '../js/terreno.js';
import { calculaInstalacoes, rede, usoDe } from '../js/instalacoes.js';

test('rede mínima em ângulo reto', () => { assert.equal(rede([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 }, { x: 20, y: 0 }]), 25); assert.equal(rede([{ x: 1, y: 1 }]), 0); });
test('uso do cômodo pelas peças e pelo nome', () => {
  assert.deepEqual([usoDe('Suíte', []), usoDe('Banheiro da suíte', []), usoDe('Área de serviço', []), usoDe('X', ['vaso']), usoDe('Cozinha', []), usoDe('Corredor', []), usoDe('Garagem', [])], ['seco', 'banho', 'servico', 'banho', 'cozinha', 'passagem', 'apoio']);
  for (const k of ['vaso', 'pia', 'box', 'bancada', 'tanque', 'lava', 'fogao']) assert.ok(MOVEIS[k], k);
});
test('casa de 3 quartos: pontos, circuitos e peças', () => {
  const p = MODELOS.casa3(), f = achaComodos(p.paredes), r = calculaInstalacoes(p, f);
  // sala de 18,43 m² leva 2 luzes e a suíte de 15,51 m², também; os outros 7 cômodos, 1
  assert.equal(r.luzes, 11); assert.equal(r.interruptores, 9);
  // sala 17,4/5=4; suíte 15,8/5=4; quartos 12,6/5=3+3; cozinha 13/3,5=4; serviço 10,8/3,5=4; banheiros e corredor 1 cada
  assert.equal(r.tomadas, 25); assert.equal(r.chuveiros, 2); assert.deepEqual([r.cirLuz, r.cirTomada, r.circuitos, r.disjuntores], [2, 4, 8, 9]);
  assert.deepEqual([r.vasos, r.cubas, r.tanques, r.caixaAgua, r.regPressao, r.ralos, r.caixaGordura], [2, 3, 1, 1000, 2, 3, 1]); assert.equal(r.fio10, 0);
  p.terreno = novoTerreno(p, f); const t = calculaInstalacoes(p, f); assert.ok(t.fio10 > 0 && t.esgoto100 > r.esgoto100 && t.cano25 > r.cano25); assert.equal(t.luzes, 12); assert.equal(t.torneiras, r.torneiras + 1);
});
test('todos os modelos dão números válidos, com ou sem móveis', () => {
  for (const k in MODELOS) for (const vazio of [0, 1]) {
    const p = MODELOS[k](); if (vazio) p.moveis = []; const r = calculaInstalacoes(p, achaComodos(p.paredes));
    for (const [c, v] of Object.entries(r)) assert.ok(Number.isFinite(v) && v >= 0, `${k}: ${c} = ${v}`);
    if (k === 'casa3' && vazio) assert.deepEqual([r.vasos, r.chuveiros, r.cubas, r.tanques], [2, 2, 3, 1]);
  }
  assert.equal(custos({ tomadas: 25, circuitos: 8, caixaAgua: 1000 }, { precos: { tomadas: 10, quadroLuz: 200, caixaAgua: 400 } }).total, 850); assert.equal(PRECOS.fio6[0], 'm');
});
