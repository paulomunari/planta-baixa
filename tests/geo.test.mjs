import test from 'node:test';
import assert from 'node:assert/strict';
import { telhado, achaComodos, calcula, custos, ladoMovel, medidasRetangulo, semComodo, trechosLivres, projeta } from '../js/geo.js';

let id = 0;
const p = (x1, y1, x2, y2, esp = 20) => ({ id: ++id, a: { x: x1, y: y1 }, b: { x: x2, y: y2 }, esp });
const caixa = (x, y, l, a, e) => [p(x, y, x + l, y, e), p(x + l, y, x + l, y + a, e), p(x + l, y + a, x, y + a, e), p(x, y + a, x, y, e)];
const perto = (a, b, t = .01) => assert.ok(Math.abs(a - b) < t, `${a} != ${b}`);

test('sala simples: área interna desconta as paredes', () => {
  const r = achaComodos(caixa(0, 0, 420, 320));
  assert.equal(r.comodos.length, 1);
  perto(r.comodos[0].area, 400 * 300);
  perto(r.externos[0].area, 440 * 340);
});
test('parede no meio, sem cortar as outras, divide em dois', () => {
  const r = achaComodos([...caixa(0, 0, 820, 320), p(410, 0, 410, 320)]);
  assert.equal(r.comodos.length, 2);
  for (const c of r.comodos) perto(c.area, 390 * 300);
});
test('paredes cruzadas fazem quatro cômodos', () => {
  assert.equal(achaComodos([...caixa(0, 0, 600, 600), p(300, 0, 300, 600), p(0, 300, 600, 300)]).comodos.length, 4);
});
test('ponta solta não fecha nem atrapalha', () => {
  const r = achaComodos([...caixa(0, 0, 420, 320), p(200, 0, 200, 100)]);
  assert.equal(r.comodos.length, 1);
  perto(r.comodos[0].area, 120000);
  assert.equal(achaComodos([p(0, 0, 100, 0), p(100, 0, 100, 100)]).comodos.length, 0);
});
test('cômodo em L', () => {
  const r = achaComodos([p(0, 0, 600, 0), p(600, 0, 600, 300), p(600, 300, 300, 300), p(300, 300, 300, 600), p(300, 600, 0, 600), p(0, 600, 0, 0)]);
  perto(r.comodos[0].area, 580 * 280 + 280 * 300);
});
test('bloco solto dentro desconta a área', () => {
  const r = achaComodos([...caixa(0, 0, 1020, 1020), ...caixa(400, 400, 200, 200)]);
  perto(Math.max(...r.comodos.map(c => c.area)), 1000 * 1000 - 220 * 220);
});
test('espessuras diferentes', () => {
  const w = caixa(0, 0, 420, 320); w[0].esp = 10;
  perto(achaComodos(w).comodos[0].area, 400 * 305);
});
test('trecho coberto não é duplicado', () => {
  const t = trechosLivres({ x: 0, y: 0 }, { x: 500, y: 0 }, [p(100, 0, 300, 0)]);
  assert.deepEqual(t.map(s => [s.a.x, s.b.x]), [[0, 100], [300, 500]]);
  assert.equal(trechosLivres({ x: 0, y: 0 }, { x: 100, y: 0 }, [p(0, 0, 300, 0)]).length, 0);
});
test('projeção limitada ao segmento', () => assert.equal(projeta({ x: 900, y: 5 }, { x: 0, y: 0 }, { x: 100, y: 0 }).t, 100));
test('materiais de uma sala 4 x 3 com porta e janela', () => {
  const paredes = caixa(0, 0, 420, 320);
  const r = calcula({
    paredes, comodos: [{ x: 200, y: 150, nome: 'Sala' }], cfg: { peDireito: 270 },
    aberturas: [{ parede: paredes[0].id, t: 200, tipo: 'porta', larg: 80, alt: 210, peitoril: 0 }, { parede: paredes[1].id, t: 150, tipo: 'janela', larg: 120, alt: 100, peitoril: 110 }],
  });
  perto(r.piso, 12); perto(r.pisoCompra, 13.2); assert.equal(r.caixas, 7);
  perto(r.pintura, 14 * 2.7 - 1.68 - 1.2);
  perto(r.rodape, (14 - .8) * 1.1);
  perto(r.tinta, r.pintura * .2);
  perto(r.externa, (4.4 + 3.4) * 2 * 2.7 - 2.88);
  assert.equal(r.portas, 1); assert.equal(r.janelas, 1); assert.equal(r.comodos[0].nome, 'Sala');
});
test('azulejo troca pintura por revestimento', () => {
  const r = calcula({ paredes: caixa(0, 0, 220, 220), aberturas: [], comodos: [{ x: 100, y: 100, nome: 'Banheiro', azulejo: true }], cfg: {} });
  assert.equal(r.pintura, 0); perto(r.azulejo, 8 * 2.7); assert.equal(r.rodape, 0);
});

test('apagar um cômodo preserva o vizinho e as aberturas dele', () => {
  const paredes = [...caixa(0, 0, 820, 320), p(410, 0, 410, 320)], faces = achaComodos(paredes);
  const proj = { paredes, aberturas: [{ id: 'fica', parede: paredes[0].id, t: 600 }, { id: 'sai', parede: paredes[0].id, t: 200 }, { id: 'meio', parede: paredes[4].id, t: 100 }] };
  const esq = faces.comodos.find(c => c.centro.x < 410), r = semComodo(proj, faces, esq, () => 'n' + ++id), f = achaComodos(r.paredes);
  assert.equal(f.comodos.length, 1);
  perto(f.comodos[0].area, 390 * 300);
  assert.deepEqual(r.aberturas.map(o => o.id).sort(), ['fica', 'meio']);
  perto(r.aberturas.find(o => o.id === 'fica').t, 190);
});
test('medidas do retângulo e parede sem vizinho', () => {
  const paredes = [...caixa(0, 0, 820, 320), p(410, 0, 410, 320)], f = achaComodos(paredes), esq = f.comodos.find(c => c.centro.x < 410);
  const m = medidasRetangulo(esq); perto(m.larg, 390); perto(m.prof, 300);
  assert.equal(ladoMovel(esq, f.comodos, 'x').sentido, -1);
  assert.equal(ladoMovel(f.comodos.find(c => c !== esq), f.comodos, 'x').sentido, 1);
});
test('custo soma só o que tem preço e cobra o piso por caixa fechada', () => {
  const cfg = { caixa: 2, perda: 10, demaos: 2, rendimento: 10, peDireito: 270, blocos: 12.5, precos: { piso: 50, blocos: 2, rodape: 0 } };
  const r = calcula({ paredes: caixa(0, 0, 420, 320), aberturas: [], comodos: [], cfg }), c = custos(r, cfg);
  assert.equal(c.itens.piso, r.caixas * 2 * 50); assert.equal(c.itens.rodape, undefined);
  perto(c.total, c.itens.piso + r.blocos * 2);
});

test('telhado, cimento, areia e argamassa da casa', () => {
  const t = telhado([{ x: 0, y: 0 }, { x: 800, y: 0 }, { x: 800, y: 600 }, { x: 0, y: 600 }]); perto(t.aguas, 2 * Math.hypot(3.5, 3.5 * .32) * 9); assert.equal(t.laje, 0);
  const l = telhado([{ x: 0, y: 0 }, { x: 800, y: 0 }, { x: 800, y: 300 }, { x: 400, y: 300 }, { x: 400, y: 600 }, { x: 0, y: 600 }]); perto(l.laje, 36); assert.equal(l.aguas, 0);
  const casa = piso => calcula({ paredes: caixa(0, 0, 420, 320), aberturas: [], comodos: [{ x: 200, y: 150, nome: 'Sala', piso }], cfg: {} }), r = casa('claro');
  const faces = r.pintura + r.externa, massa = r.areaBlocos * .015 + faces * .02; assert.equal(r.cimento, Math.ceil((massa * 230 + faces * 2.25 + r.piso * 12) * 1.1 / 50));
  perto(r.areia, ((massa + faces * .005) * 1.15 + r.piso * .044) * 1.1); assert.equal(r.cola, Math.ceil(r.piso * 5 * 1.1 / 20)); perto(r.rejunte, r.piso * .33); assert.equal(r.telhas, Math.ceil(r.telhado * 16 * 1.1));
  const m = casa('madeira'); assert.equal(m.cola, 0); assert.equal(m.caixas, r.caixas); const g = casa('grama'); assert.deepEqual([g.caixas, g.cola, g.rodape], [0, 0, 0]); assert.equal(casa('cimento').caixas, 0);
});
