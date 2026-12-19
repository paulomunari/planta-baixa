import test from 'node:test';
import assert from 'node:assert/strict';
import { achaComodos } from '../js/geo.js';
import { MODELOS, confere } from '../js/projeto.js';
import { codifica, decodifica } from '../js/link.js';
import { custos } from '../js/geo.js';
import { calculaExterno, uniao, caixaCasa, jardim, novoTerreno, partes, poeRecuos, recuos } from '../js/terreno.js';

const cruza = (a, b, f = 1) => a.x0 < b.x1 - f && b.x0 < a.x1 - f && a.y0 < b.y1 - f && b.y0 < a.y1 - f;
for (const k of Object.keys(MODELOS).filter(k => k !== 'vazio')) test(`terreno em volta do modelo ${k}, nas quatro frentes`, () => {
  const p = MODELOS[k](), f = achaComodos(p.paredes), c = caixaCasa(f, p), t = novoTerreno(p, f);
  for (let i = 0; i < 4; i++) {
    const r = { frente: 500, fundo: 300, esq: 150, dir: 350 }; t.frente = i; poeRecuos(t, c, r); assert.deepEqual(recuos(t, c), r);
    const q = partes(t, p, f); assert.ok(Math.abs((q.lote.x1 - q.lote.x0) * (q.lote.y1 - q.lote.y0) - q.area) < 1);
    assert.equal(q.portoes.length, 2); const [a, b] = q.portoes; assert.ok(Math.abs(a.s - b.s) >= (a.larg + b.larg) / 2);
    for (const w of [...q.muros, ...q.caminhos]) { assert.ok(w.x0 >= t.x0 - 1 && w.x1 <= t.x1 + 1 && w.y0 >= t.y0 - 1 && w.y1 <= t.y1 + 1); assert.ok(w.x1 > w.x0 && w.y1 > w.y0); }
    for (const w of q.muros) assert.ok(!cruza(w, c)); assert.ok(!cruza(q.calcada, q.lote) && !cruza(q.rua, q.calcada));
    for (const o of jardim(t, p, f)) assert.ok(!cruza({ x0: o.x - o.l / 2, x1: o.x + o.l / 2, y0: o.y - o.p / 2, y1: o.y + o.p / 2 }, c));
  }
});
test('o terreno vai no arquivo e no link', async () => {
  const p = MODELOS.casa3(), f = achaComodos(p.paredes); p.terreno = novoTerreno(p, f);
  assert.deepEqual(confere(JSON.parse(JSON.stringify(p))).terreno, p.terreno); assert.deepEqual(confere(await decodifica(await codifica(p))).terreno, p.terreno);
  assert.equal(confere({ paredes: [], terreno: { x0: 0, x1: 'a' } }).terreno, undefined);
});

test('muro, portões e calçada entram nos materiais', () => {
  const p = MODELOS.casa3(), f = achaComodos(p.paredes), c = caixaCasa(f, p), t = p.terreno = novoTerreno(p, f), perto = (a, b) => assert.ok(Math.abs(a - b) < .01, `${a} != ${b}`), L = (t.x1 - t.x0) / 100, F = (t.y1 - t.y0) / 100;
  const r = calculaExterno(p, f); perto(r.muro, 2 * L + 2 * F - 4 * .15 - 3 - 1); assert.equal(r.blocosMuro, Math.ceil((r.muro - r.colunas * .15) * .85 * 12.5 * 1.05)); perto(r.tintaMuro, r.muro * 2 * 2 / 10);
  assert.deepEqual([r.portaoCarro, r.portaoGente, r.portaoCarroLarg, r.portaoGenteLarg], [1, 1, 3, 1]); perto(r.calcadaRua, L * 2);
  // confere a calçada por amostragem, ponto a ponto
  const q = partes(t, p, f); let n = 0; for (let x = t.x0 + 2.5; x < t.x1; x += 5) for (let y = t.y0 + 2.5; y < t.y1; y += 5) { const casa = x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1, volta = x > c.x0 - 85 && x < c.x1 + 85 && y > c.y0 - 85 && y < c.y1 + 85; if (!casa && (volta || q.caminhos.some(k => x > k.x0 && x < k.x1 && y > k.y0 && y < k.y1))) n++; }
  assert.ok(Math.abs(n * .0025 - r.caminhos - r.calcadaCasa) < .6, `${n * .0025} != ${r.caminhos + r.calcadaCasa}`);
  const cu = custos(r, { precos: { calcada: 80, portaoCarro: 3000, portaoGente: 900 } }); perto(cu.total, Math.round(r.calcada * 8000) / 100 + 3900);
  t.muro = 0; const s = calculaExterno(p, f); assert.deepEqual([s.muro, s.blocosMuro, s.portaoCarro, s.portaoGente], [0, 0, 0, 0]); assert.ok(s.calcada > 0);
  delete p.terreno; assert.deepEqual(calculaExterno(p, f), {}); assert.equal(custos({}, { precos: { calcada: 80 } }).total, 0);
  assert.equal(uniao([{ x0: 0, x1: 10, y0: 0, y1: 10 }, { x0: 5, x1: 15, y0: 0, y1: 10 }]), 150);
  assert.equal(confere({ paredes: [], cfg: { precos: { blocosMuro: 3, calcada: 80 } } }).cfg.precos.calcada, 80);
});

test('estrutura do muro: fundação, colunas, cimento, areia, brita e aço', () => {
  const p = MODELOS.casa3(), f = achaComodos(p.paredes), perto = (a, b) => assert.ok(Math.abs(a - b) < .01, `${a} != ${b}`);
  p.terreno = { x0: -200, y0: -300, x1: 1800, y1: 1300, frente: 0, muro: 100, carro: false, gente: false };
  let r = calculaExterno(p, f); perto(r.fundComp, 71.4); perto(r.fundacao, 71.4 * .09); assert.equal(r.colunas, 8 + 8 + 7 + 7); // 20 e 16 m, uma a cada 2,5 m
  perto(r.concretoColunas, 30 * .0225); perto(r.viga, 71.4 * .0225); const conc = r.fundacao + r.concretoColunas + r.viga; perto(r.britaMuro, conc * .825);
  const bl = (71.4 - 4.5) * .85, kg = (conc * 350 + (bl * .015 + 142.8 * .02) * 230 + 142.8 * .005 * 450) * 1.1; assert.equal(r.cimentoMuro, Math.ceil(kg / 50)); perto(r.areiaMuro, (conc * .55 + (bl * .015 + 142.8 * .025) * 1.15) * 1.1); assert.ok(r.acoMuro > 200 && r.acoMuro < 600);
  const baixo = r; p.terreno.muro = 220; r = calculaExterno(p, f); assert.equal(r.fundLado, .4); for (const k of ['fundacao', 'cimentoMuro', 'areiaMuro', 'britaMuro', 'acoMuro', 'blocosMuro']) assert.ok(r[k] > baixo[k]);
  p.cfg = { ...p.cfg, muroFund: 50, muroColuna: 4 }; r = calculaExterno(p, f); perto(r.fundacao, 71.4 * .25); assert.equal(r.colunas, 5 + 5 + 4 + 4);
  p.terreno.gente = true; assert.ok(calculaExterno(p, f).colunas >= 19); p.terreno.muro = 0; r = calculaExterno(p, f); assert.equal(r.cimentoMuro, undefined); assert.equal(custos(r, { precos: { cimentoMuro: 40 } }).total, 0);
  assert.equal(confere({ paredes: [], cfg: { muroFund: 50, muroColuna: 4 } }).cfg.muroFund, 50); assert.equal(confere({ paredes: [] }).cfg.muroFund, 0);
});
