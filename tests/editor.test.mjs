import test from 'node:test';
import assert from 'node:assert/strict';
import { novoAndar, pavimentos, vista } from '../js/andares.js';
import { calculaObra } from '../js/materiais.js';
import { acertaAndares, areaPiso, copiaAndar, paredesExternas, pegada, placas, rotulos, vaosEm, vaosNo } from '../js/desenho.js';
import { novaEscada } from '../js/escada.js';
import { achaComodos, areaComum, areaSinal, dist } from '../js/geo.js';
import { MODELOS, confere, modelo, novoId } from '../js/projeto.js';

const andar = (nome, vezes = 1) => ({ ...novoAndar(nome), vezes }), obra = (...andares) => ({ v: 2, nome: 'x', cfg: {}, andares });
const nomes = o => rotulos(o).map(r => r.nome + (r.faixa ? ' ' + r.faixa : ''));

test('nomes automáticos acompanham a posição, e os da pessoa ficam', () => {
  const o = obra(andar('Térreo'), andar(''), andar('Cobertura')); acertaAndares(o); assert.deepEqual(nomes(o), ['Térreo', '1º andar', 'Cobertura']);
  o.andares.splice(1, 0, andar('', 8)); acertaAndares(o); assert.deepEqual(nomes(o), ['Térreo', 'Andar tipo 1º ao 8º', '9º andar', 'Cobertura']);
  o.andares.reverse(); acertaAndares(o); assert.deepEqual(nomes(o), ['Cobertura', '1º andar', 'Andar tipo 2º ao 9º', '10º andar']);
  assert.deepEqual(rotulos(o).map(r => r.auto), [false, true, true, true]); assert.deepEqual(rotulos(o).map(r => r.n), [0, 1, 2, 10]);
});
test('o andar repetido que vira térreo deixa de se repetir', () => {
  const o = obra(andar('Tipo', 5), andar('Tipo')); acertaAndares(o); assert.equal(o.andares[0].vezes, 1); assert.deepEqual(nomes(o), ['Térreo', 'Tipo']);
});
test('a cópia tem ids novos, portas nas paredes novas e fica sem elevador e sem foto', () => {
  const a = confere(MODELOS.casa()).andares[0]; a.escadas = [{ id: 'e1', ...novaEscada('U', 100, 100) }, { id: 'e2', ...novaEscada('elevador', 300, 100) }]; a.fundo = { id: 'foto' }; a.vezes = 3;
  const antes = JSON.stringify(a), c = copiaAndar(a, novoId, o => o.tipo !== 'carro'), ids = x => ['paredes', 'aberturas', 'moveis', 'comodos', 'escadas'].flatMap(k => x[k].map(q => q.id)), todos = [...ids(a), ...ids(c), a.id, c.id];
  assert.equal(JSON.stringify(a), antes); assert.equal(new Set(todos).size, todos.length); assert.deepEqual(c.escadas.map(e => e.tipo), ['U']); assert.equal(c.fundo, undefined); assert.equal(c.vezes, 1);
  assert.equal(c.moveis.length, a.moveis.length - 1);
  c.aberturas.forEach((o, i) => { const w = c.paredes.findIndex(p => p.id === o.parede); assert.equal(a.paredes[w].id, a.aberturas[i].parede); });
});
test('paredes externas: só o contorno, em todos os modelos', () => {
  for (const k of Object.keys(MODELOS).filter(k => k !== 'vazio')) {
    const { paredes } = MODELOS[k](), f = achaComodos(paredes), n = paredesExternas(paredes, f, novoId), g = achaComodos(n);
    assert.equal(g.comodos.length, 1, k); assert.ok(Math.abs(Math.abs(areaSinal(g.externos[0].contorno)) - Math.abs(areaSinal(f.externos[0].contorno))) < 1, k); assert.ok(n.every(w => !paredes.some(p => p.id === w.id)));
  }
  // parede que entra na casa: só o trecho de fora é copiado
  const w = (id, x1, y1, x2, y2) => ({ id, a: { x: x1, y: y1 }, b: { x: x2, y: y2 }, esp: 15 }), l = [w('a', 0, 0, 800, 0), w('b', 800, 0, 800, 300), w('c', 800, 300, 0, 300), w('d', 0, 600, 0, 0), w('e', 0, 600, 400, 600), w('f', 400, 600, 400, 0)];
  const n = paredesExternas(l, achaComodos(l), novoId); assert.equal(achaComodos(n).comodos.length, 1); assert.equal(Math.round(n.reduce((s, p) => s + dist(p.a, p.b), 0)), 2800);
  assert.equal(paredesExternas([l[0]], achaComodos([l[0]]), novoId).length, 1);
});
test('vãos: a escada abre um andar acima, e o elevador, todos', () => {
  const o = obra(andar('Térreo'), andar(''), andar('')); o.andares[0].escadas = [novaEscada('U', 0, 0), novaEscada('elevador', 500, 0)]; o.andares[1].escadas = [novaEscada('reta', 0, 0)];
  assert.deepEqual([0, 1, 2].map(i => vaosEm(o, i).map(v => v.e.tipo)), [[], ['U', 'elevador'], ['elevador', 'reta']]);
});
test('placas cobrem o mesmo chão da escada, girada ou espelhada', () => {
  for (const tipo of ['reta', 'L', 'U', 'elevador']) for (const inv of [false, true]) for (const rot of [0, .7]) {
    const e = { ...novaEscada(tipo, 50, 80), inv, rot }, pts = pegada(e, 285), area = Math.abs(areaSinal(pts)), rs = placas(e, 285).map(r => { const c = Math.cos(r.rot), s = Math.sin(r.rot); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: r.x + i * r.l / 2 * c - j * r.p / 2 * s, y: r.y + i * r.l / 2 * s + j * r.p / 2 * c })); });
    assert.ok(Math.abs(rs.reduce((s, r) => s + areaComum(r, pts), 0) - area) < 1, tipo + inv + rot); assert.ok(Math.abs(rs.reduce((s, r) => s + Math.abs(areaSinal(r)), 0) - area) < 1);
  }
});
test('vãos por pavimento: no andar repetido, chega a escada dele mesmo', () => {
  const o = obra(andar('Térreo'), andar('', 3), andar('')); o.andares[0].escadas = [novaEscada('U', 0, 0), novaEscada('elevador', 500, 0)]; o.andares[1].escadas = [novaEscada('reta', 0, 0)];
  const ps = pavimentos(o); assert.deepEqual(ps.map(p => vaosNo(o, ps, p.n).map(v => v.e.tipo)), [[], ['U', 'elevador'], ['elevador', 'reta'], ['elevador', 'reta'], ['elevador', 'reta']]);
});
test('a área do cômodo na planta é a da lista de materiais, também com o elevador repetido em dois andares', () => {
  const p = modelo('predio'); p.andares.push(copiaAndar(p.andares[1], novoId)); // o andar copiado traz outro elevador no mesmo lugar
  for (const o of [modelo('sobrado'), modelo('casa'), p]) {
    const q = calculaObra(o);
    o.andares.forEach((a, i) => { const f = achaComodos(a.paredes), v = vaosEm(o, i); f.comodos.forEach((c, j) => assert.ok(Math.abs(areaPiso(c, vista(o, i), f, v) - q.andares[i].r.comodos[j].area) < 1e-9)); });
  }
});
