import test from 'node:test';
import assert from 'node:assert/strict';
import { LAJE } from '../js/andares.js';
import { novaEscada } from '../js/escada.js';
import { achaComodos, dentro, dist } from '../js/geo.js';
import { acertaJanelas, atrapalha, faixasEscada, faixasNo, livraJanela, mobilia, tapada } from '../js/mobilia.js';
import { novoMovel } from '../js/moveis.js';
import { ABERTURAS, MODELOS, OBRAS, modelo } from '../js/projeto.js';

const parede = { id: 'w', a: { x: 0, y: 0 }, b: { x: 600, y: 0 }, esp: 15 }, abre = (tipo, t, o) => ({ id: 'o', parede: 'w', t, inv: false, lado: 1, ...ABERTURAS[tipo], ...o });
const U = { ...novaEscada('U', 300, 163.5), larg: 120 }, h = 270 + LAJE; // patamar encostado na parede de cima

test('nenhum modelo tem escada na frente de porta ou janela', () => {
  for (const k of [...Object.keys(MODELOS), ...Object.keys(OBRAS)]) { const o = modelo(k); o.andares.forEach((a, i) => { for (const b of a.aberturas) { const w = a.paredes.find(w => w.id === b.parede);
    for (const [n, q] of o.andares.entries()) for (const e of q.escadas) if (n === i || n < i && e.tipo === 'elevador') assert.ok(!tapada(b, faixasEscada(b, w, e, q.peDireito + LAJE)), `${k}, ${a.nome}: ${b.tipo}`); } }); }
});
test('nenhum modelo tem móvel tampando janela, na passagem ou no giro da porta', () => {
  for (const k of [...Object.keys(MODELOS), ...Object.keys(OBRAS)]) for (const a of modelo(k).andares) for (const b of a.aberturas) for (const m of a.moveis) assert.equal(atrapalha(m, b, a.paredes.find(w => w.id === b.parede)), null, `${k}, ${a.nome}: ${m.tipo} e ${b.tipo}`);
});
test('a janela no patamar é cortada, e a altura ajustada escapa dele', () => {
  const j = abre('janela', 300), f = faixasEscada(j, parede, U, h); assert.ok(f.length && tapada(j, f));
  const n = livraJanela(j, f, 270); assert.ok(n && !tapada({ ...j, ...n }, f) && n.peitoril + n.alt <= 260);
  for (const [, y1] of f) assert.ok(n.peitoril + n.alt <= y1 || n.peitoril >= y1 + 90);
  assert.ok(tapada(abre('porta', 300), faixasEscada(abre('porta', 300), parede, U, h)));
  assert.deepEqual(faixasEscada(abre('janela', 80), parede, U, h), []);
});
test('vale girada e espelhada', () => {
  for (const rot of [.5, Math.PI / 2, 2.4]) for (const inv of [false, true]) { const g = p => ({ x: p.x * Math.cos(rot) - p.y * Math.sin(rot), y: p.x * Math.sin(rot) + p.y * Math.cos(rot) }), w = { ...parede, a: g(parede.a), b: g(parede.b) };
    assert.ok(tapada(abre('janela', 300), faixasEscada(abre('janela', 300), w, { ...U, ...g(U), rot, inv }, h))); }
});
test('o elevador fecha a parede dos fundos, mas não a da porta dele', () => {
  const e = novaEscada('elevador', 300, 88), j = abre('janela', 300), f = faixasEscada(j, parede, e, h); assert.ok(tapada(j, f)); assert.equal(livraJanela(j, f, 270), null);
  assert.deepEqual(faixasEscada(abre('porta', 300), parede, { ...e, rot: Math.PI }, h), []);
});
test('móvel na porta, na janela e fora delas', () => {
  const m = (t, x, y) => novoMovel(t, x, y);
  assert.equal(atrapalha(m('roupa', 300, 37), abre('janela', 300), parede), 'janela'); assert.equal(atrapalha(m('comoda', 300, 30), abre('janela', 300), parede), null);
  assert.equal(atrapalha(m('criado', 300, 60), abre('porta', 300), parede), 'porta'); assert.equal(atrapalha(m('criado', 300, -60), abre('porta', 300), parede), null);
  assert.equal(atrapalha(m('tapete', 300, 60), abre('porta', 300), parede), null); assert.equal(atrapalha(m('criado', 500, 60), abre('porta', 300), parede), null);
});
test('o fogão escolhe um lugar fora da janela', () => {
  const p = MODELOS.casa3(), f = achaComodos(p.paredes), c = f.comodos.find(c => dentro({ x: 670, y: 630 }, c.eixo)), fogao = mobilia(c, p, 'cozinha').find(o => o.tipo === 'fogao'); assert.ok(fogao);
  for (const o of p.aberturas.filter(o => o.peitoril)) { const w = p.paredes.find(w => w.id === o.parede), k = o.t / dist(w.a, w.b); assert.ok(Math.hypot(w.a.x + (w.b.x - w.a.x) * k - fogao.x, w.a.y + (w.b.y - w.a.y) * k - fogao.y) > o.larg / 2 + 20); }
});
test('planta salva com a janela no meio do patamar é corrigida em todos os andares, e só uma vez', () => {
  const o = modelo('predio'); let postas = 0;
  o.andares.forEach((a, i) => { for (const b of a.aberturas) if (b.tipo === 'janela' && b.alt === 85) { Object.assign(b, { alt: 110, peitoril: 100 }); if (tapada(b, faixasNo(o, i, b))) postas++; } });
  assert.ok(postas); assert.equal(o.andares.reduce((s, _, i) => s + acertaJanelas(o, i), 0), postas);
  o.andares.forEach((a, i) => { for (const b of a.aberturas) assert.ok(!tapada(b, faixasNo(o, i, b))); assert.equal(acertaJanelas(o, i), 0); });
});
