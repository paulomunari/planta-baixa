import test from 'node:test';
import assert from 'node:assert/strict';
import { achaComodos, areaSinal, dentro, juntaVizinho, metaDe, pousa, separa } from '../js/geo.js';
import { MODELOS } from '../js/projeto.js';

let n = 0; const id = () => 'n' + n++;
const pega = (p, nome) => { const f = achaComodos(p.paredes), r = p.comodos.find(c => c.nome === nome); return { f, c: f.comodos.find(c => metaDe(c, p.comodos) === r) }; };

test('mover e voltar ao lugar devolve a mesma planta', () => {
  for (const k of ['kitnet', 'casa1', 'casa', 'casa3', 'estreita', 'loja']) {
    const p = MODELOS[k]();
    for (const r of p.comodos) {
      const { f, c } = pega(p, r.nome); if (!c || c.furosEixo.length) continue;
      const s = separa(p, f, c, id), q = pousa(s.fica, s.vai, x => ({ ...x }), id), g = achaComodos(q.paredes);
      assert.equal(g.comodos.length, f.comodos.length, k + ' ' + r.nome);
      assert.ok(Math.abs(g.comodos.reduce((t, x) => t + x.area, 0) - f.comodos.reduce((t, x) => t + x.area, 0)) < 2000, k + ' ' + r.nome);
      assert.equal(q.aberturas.length, p.aberturas.length, 'portas e janelas: ' + k + ' ' + r.nome);
    }
  }
});
test('mover para longe leva paredes, portas e deixa o resto inteiro', () => {
  const p = MODELOS.casa3(), { f, c } = pega(p, 'Quarto 1'), s = separa(p, f, c, id), q = pousa(s.fica, s.vai, x => ({ x: x.x + 3000, y: x.y }), id), g = achaComodos(q.paredes);
  const novo = g.comodos.find(x => dentro({ x: c.centro.x + 3000, y: c.centro.y }, x.eixo));
  assert.ok(novo && Math.abs(areaSinal(novo.eixo) - areaSinal(c.eixo)) < 1);
  assert.equal(novo.lados.reduce((t, l) => t + q.aberturas.filter(o => o.parede === l.parede).length, 0), 2);
  assert.equal(g.comodos.length, f.comodos.length);
});
test('paredes iguais não ficam duplicadas ao encostar', () => {
  const p = MODELOS.casa3(), { f, c } = pega(p, 'Banheiro'), s = separa(p, f, c, id), L = Math.max(...p.paredes.flatMap(w => [w.a.x, w.b.x])) - Math.min(...c.eixo.map(x => x.x));
  const q = pousa(s.fica, s.vai, x => ({ x: x.x + L, y: x.y }), id), g = achaComodos(q.paredes);
  assert.ok(g.comodos.length >= f.comodos.length);
});
test('cômodo cercado é juntado ao vizinho', () => {
  const ret = (x0, y0, x1, y1) => [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]];
  const w = [...ret(0, 0, 900, 900), [300, 0, 300, 900], [600, 0, 600, 900], [300, 300, 600, 300], [300, 600, 600, 600]].map(([a, b, c, d], i) => ({ id: 'w' + i, a: { x: a, y: b }, b: { x: c, y: d }, esp: 15 }));
  const f = achaComodos(w), c = f.comodos.find(c => dentro({ x: 450, y: 450 }, c.eixo)), r = juntaVizinho({ paredes: w, aberturas: [] }, f, c, id);
  assert.equal(achaComodos(r.paredes).comodos.length, f.comodos.length - 1);
});
