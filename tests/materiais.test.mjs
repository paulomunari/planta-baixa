import test from 'node:test';
import assert from 'node:assert/strict';
import { CFG, achaComodos, areaComum, areaSinal, calcula, custos, telhado } from '../js/geo.js';
import { calculaExterno, novoTerreno } from '../js/terreno.js';
import { calculaInstalacoes } from '../js/instalacoes.js';
import { MODELOS } from '../js/projeto.js';
import { LAJE, migra, novoAndar } from '../js/andares.js';
import { medidas, vao } from '../js/escada.js';
import { calculaObra, concretoEscada } from '../js/materiais.js';

const perto = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-6, `${m} ${a} ≠ ${b}`);
let id = 0;
/** Cômodo com l × p cm por dentro e paredes de 15 cm; por fora, 30 cm a mais em cada medida. */
const caixa = (l, p, x = 0, y = 0) => { const L = x + l + 15, P = y + p + 15; return [[x, y, L, y], [L, y, L, P], [L, P, x, P], [x, P, x, y]].map(([a, b, c, d]) => ({ id: 'w' + id++, a: { x: a, y: b }, b: { x: c, y: d }, esp: 15 })); };
const andar = (paredes, o = {}) => ({ ...novoAndar('Andar', 270), paredes, ...o }), obra = (...andares) => ({ v: 2, nome: 'Obra', cfg: {}, andares });
const banho = () => [{ id: 'b' + id++, x: 200, y: 150, nome: 'Banheiro', piso: 'claro', azulejo: true }], escada = (tipo, x, y, o) => ({ id: 'e' + id++, tipo, x, y, rot: 0, larg: 90, inv: false, ...o });
const igual = (a, b, onde = '') => { assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort()); for (const k in a) if (typeof a[k] === 'number') perto(a[k], b[k], onde + k); };

test('área em comum entre polígonos, também côncavos e em qualquer sentido', () => {
  const q = (x0, y0, x1, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  perto(areaComum(q(0, 0, 10, 10), q(5, 5, 20, 20)), 25); perto(areaComum(q(0, 0, 10, 10), q(2, 2, 4, 4).reverse()), 4); perto(areaComum(q(0, 0, 10, 10), q(20, 0, 30, 10)), 0);
  const l = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]].map(([x, y]) => ({ x, y })); perto(areaComum(l, l), 64); perto(areaComum(l, q(2, 2, 10, 10)), 2 * 8 + 2 * 6);
});
test('um pavimento só: igual à conta da planta, em todos os modelos', () => {
  for (const k in MODELOS) for (const lote of [0, 1]) {
    const p = MODELOS[k](), f = achaComodos(p.paredes); if (lote && p.paredes.length) p.terreno = novoTerreno(p, f);
    const o = calculaObra(migra(p));
    assert.deepEqual(o.total, { ...calcula(p, f), ...calculaExterno(p, f), ...calculaInstalacoes(p, f) }, k); assert.equal(o.estimada, true); assert.equal(o.predio, false);
  }
});
test('escada no único pavimento não abre vão nem é contada', () => {
  const w = caixa(400, 300), r = calculaObra(obra(andar(w, { escadas: [escada('reta', 100, 150), escada('elevador', 300, 150)] }))).total;
  assert.deepEqual(r, calculaObra(obra(andar(w))).total); assert.equal('escadas' in r || 'elevadores' in r || 'lajePiso' in r, false);
});
test('sobrado com dois andares iguais de 4 × 3 m', () => {
  const o = calculaObra(obra(andar(caixa(400, 300)), andar(caixa(400, 300)))), r = o.total;
  assert.deepEqual([o.predio, o.estimada, o.andares.length], [false, true, 2]);
  perto(r.piso, 24); perto(r.teto, 24); perto(r.construida, 2 * 4.3 * 3.3); perto(r.lajePiso, 4.3 * 3.3); perto(r.pintura, 2 * 14 * 2.7); perto(r.externa, 2 * 15.2 * 2.7); perto(r.rodape, 28 * 1.1);
  // telhado só em cima
  perto(r.telhado, telhado([{ x: 0, y: 0 }, { x: 430, y: 0 }, { x: 430, y: 330 }, { x: 0, y: 330 }]).aguas); assert.equal(r.laje, 0); assert.equal(o.andares[0].r.telhado, 0);
  // cada andar pede 3,3 sacos de argamassa: 7 no total, e não 4 + 4
  assert.equal(o.andares[0].r.cola, 4); assert.equal(r.cola, 7);
  // 14,6 m de parede e 6 colunas por andar; sapatas e baldrame só embaixo
  assert.deepEqual([r.estColunas, r.estBases], [12, 6]); perto(r.estComp, 29.2); perto(r.estSapatas, 6 * .192); perto(r.estViga, 29.2 * .045); perto(r.estBaldrame, 14.6 * .045); perto(r.estCompBaldrame, 14.6);
  const conc = 6 * .192 + 6 * .045 * (2.9 + 2.4) + 3 * 14.6 * .045; perto(r.estConcreto, conc); assert.equal(r.estCimento, Math.ceil(conc * 385 / 50));
  perto(r.areaBlocos, 2 * (14.6 * 2.7 - 14.6 * .3 - 6 * .3 * 2.4)); assert.equal(r.blocos, Math.ceil(r.areaBlocos * 12.5 * 1.05)); assert.equal(r.comodos.length, 2);
  // um quadro por andar; o de cima é ligado por 2,85 m de subida
  assert.equal(r.quadros, 2); assert.equal(r.disjuntores, r.circuitos + 2); perto(r.fio10, 2.85 * 3 * 1.1); perto(r.eletroduto, o.andares[0].r.eletroduto + o.andares[1].r.eletroduto + 2.85 * 1.1);
  assert.equal('escadas' in r || 'elevadores' in r || 'escadaConcreto' in r, false);
});
test('cada andar usa a sua altura', () => {
  const r = calculaObra(obra(andar(caixa(400, 300), { peDireito: 300 }), andar(caixa(400, 300), { peDireito: 250 }))).total; perto(r.pintura, 14 * 5.5); perto(r.fio10, 3.15 * 3.3);
});
test('escada e elevador: vão, piso, contrapiso e concreto', () => {
  // sala de 8 × 6 m, com a escada inteira dentro dela
  const e = escada('reta', 200, 300), sala = o => andar(caixa(800, 600), o), sem = calculaObra(obra(sala(), sala())).total, d = calculaObra(obra(sala({ escadas: [e] }), sala())), t = d.total;
  const m = medidas(e, 270 + LAJE), furo = Math.abs(areaSinal(vao(e, 285))) / 1e4; assert.equal(t.escadas, 1); assert.ok(m.p < 600 && furo > 1 && furo < 5);
  perto(sem.piso, 96); perto(t.piso, 96 - furo); perto(t.teto, 96); perto(t.lajePiso, 8.3 * 6.3 - furo); perto(d.andares[0].r.piso, 48); perto(d.andares[1].r.piso, 48 - furo); perto(t.areia, sem.areia - furo * .044 * 1.1);
  const degrau = .9 * m.piso / 100 * (.12 * Math.hypot(m.piso, m.espelho) / m.piso + m.espelho / 200); perto(concretoEscada(e, 285), (m.n - 1) * degrau); perto(t.escadaConcreto, (m.n - 1) * degrau * 1.1);
  const c = custos(t, { ...CFG, precos: { lajePiso: 100, escadaConcreto: 1000 } }); perto(c.itens.lajePiso, Math.round(t.lajePiso * 1e4) / 100); perto(c.itens.escadaConcreto, Math.round(t.escadaConcreto * 1e5) / 100);
  // elevador posto no térreo atravessa os outros três; repetido nos andares de cima, no mesmo lugar, é o mesmo
  const el = () => [escada('elevador', 600, 200)], n = [0, 1, 2, 3].map(() => andar(caixa(800, 400))); n[0].escadas = el(); const a = calculaObra(obra(...n)).total;
  assert.equal(a.elevadores, 1); assert.equal('escadas' in a, false); perto(a.piso, 4 * 32 - 3 * 2.56); perto(a.lajePiso, 3 * (8.3 * 4.3 - 2.56));
  n[2].escadas = el(); igual(calculaObra(obra(...n)).total, a);
});
test('andar tipo × 5 é igual a cinco andares desenhados um a um', () => {
  const feito = () => andar([...caixa(800, 400), ...caixa(400, 300, 815, 0).slice(0, 3)], { comodos: banho(), escadas: [escada('U', 1000, 160), escada('elevador', 600, 200)] }), terreo = () => andar(caixa(1215, 400), { escadas: [escada('U', 1000, 160)], peDireito: 300 });
  const t = { x0: -300, y0: -300, x1: 1600, y1: 1200, frente: 0, muro: 220, carro: true, gente: true };
  const a = calculaObra({ ...obra(terreo(), { ...feito(), vezes: 5 }), terreno: t }), b = calculaObra({ ...obra(terreo(), ...[1, 2, 3, 4, 5].map(feito)), terreno: t });
  igual(a.total, b.total); assert.deepEqual([a.predio, a.estimada], [true, false]); assert.equal(a.total.escadas, 5); assert.equal(a.total.elevadores, 1); assert.equal(a.andares[1].vezes, 5); assert.equal(a.andares.length, 2);
  // prédio: nada da estrutura da casa; a do muro continua; os blocos descontam colunas e vigas
  for (const r of [a.total, ...a.andares.map(x => x.r)]) assert.deepEqual(Object.keys(r).filter(k => /^est[A-Z]|^escadaConcreto/.test(k)), []);
  assert.ok(a.total.acoMuro > 0 && a.total.cimentoMuro > 0 && a.total.areaBlocos < a.total.alvenaria); assert.equal(a.total.muro, calculaObra({ ...obra(terreo()), terreno: t }).total.muro);
  for (const [k, v] of Object.entries(a.total)) if (typeof v === 'number') assert.ok(Number.isFinite(v) && v >= 0, k);
});
test('cobertura só na parte sem pavimento em cima', () => {
  const r = calculaObra(obra(andar(caixa(800, 300)), andar(caixa(400, 300)))).total; perto(r.laje, 4 * 3.3); perto(r.lajePiso, 4.3 * 3.3);
  // sobra de menos de 5% não conta
  assert.equal(calculaObra(obra(andar(caixa(410, 300)), andar(caixa(400, 300)))).total.laje, 0);
  // construção solta no térreo, sem nada em cima, fica com o próprio telhado
  const s = calculaObra(obra(andar([...caixa(400, 300), ...caixa(400, 300, 1000)]), andar(caixa(400, 300)))).total, um = calculaObra(obra(andar(caixa(400, 300)))).total; perto(s.telhado, 2 * um.telhado); assert.equal(s.laje, 0);
});
test('hidráulica: por andar, com uma prumada e uma só entrada', () => {
  const w = () => andar(caixa(400, 300), { comodos: banho() }), um = calculaObra(obra(w())).total, o = calculaObra(obra(w(), w())), r = o.total;
  assert.deepEqual([r.vasos, r.chuveiros, r.regGaveta, r.caixaAgua, r.pessoas, um.pessoas], [2, 2, 2, 500, 2, 2]); assert.equal(r.caixaInspecao, um.caixaInspecao);
  perto(r.cano25, 2 * um.cano25 + 2.85 * 1.1); perto(r.esgoto100, um.esgoto100 + 2.85 * 1.1); perto(r.ventilacao, 2 * um.ventilacao);
  // loja embaixo, banheiro em cima: o esgoto ainda sai uma vez e desce 2,85 m
  const l = calculaObra(obra(andar(caixa(400, 300)), w())).total; perto(l.esgoto100, um.esgoto100 + 2.85 * 1.1); perto(l.cano25, um.cano25); assert.equal(l.caixaInspecao, 1);
});
test('andar ainda vazio não quebra a conta', () => {
  const r = calculaObra(obra(andar(caixa(400, 300)), andar([]))).total, um = calculaObra(obra(andar(caixa(400, 300)))).total; perto(r.telhado, um.telhado); perto(r.piso, 12); assert.equal('lajePiso' in r, false);
  const v = calculaObra(obra(andar([]), andar([]))).total; for (const [k, x] of Object.entries(v)) if (typeof x === 'number') assert.ok(Number.isFinite(x), k);
});
