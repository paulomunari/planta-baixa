import test from 'node:test';
import assert from 'node:assert/strict';
import { achaComodos, dentro } from '../js/geo.js';
import { AMBIENTES, cruza, mobilia } from '../js/mobilia.js';

const caixa = (l, a) => [[0, 0, l, 0], [l, 0, l, a], [l, a, 0, a], [0, a, 0, 0]].map(([x, y, z, w], i) => ({ id: 'w' + i, a: { x, y }, b: { x: z, y: w }, esp: 15 }));
const porta = (parede, t, lado) => ({ parede, t, tipo: 'porta', larg: 80, alt: 210, peitoril: 0, inv: false, lado });

for (const [k, a] of Object.entries(AMBIENTES)) for (const parede of [0, 1, 2, 3]) test(`${a.n}, porta na parede ${parede}`, () => {
  const L = a.l * 100 + 15, A = a.p * 100 + 15, paredes = caixa(L, A), f = achaComodos(paredes).comodos[0];
  const r = mobilia(f, { paredes, aberturas: [porta('w' + parede, 60, 1)] }, k), duros = r.filter(o => !['tapete', 'espelho'].includes(o.tipo));
  assert.ok(r.length >= Math.min(3, a.itens.length), `só ${r.map(o => o.tipo)}`);
  for (const o of r) assert.ok(dentro(o, f.contorno) && [o.x, o.y, o.rot].every(Number.isFinite), o.tipo);
  duros.forEach((x, i) => duros.slice(i + 1).forEach(y => assert.ok(!cruza(x, y), x.tipo + ' em cima de ' + y.tipo)));
});
test('espaço minúsculo não quebra', () => { const paredes = caixa(65, 65); assert.ok(Array.isArray(mobilia(achaComodos(paredes).comodos[0], { paredes, aberturas: [] }, 'casal'))); });
test('nos modelos prontos nenhum móvel atravessa outro', async () => {
  const { MODELOS } = await import('../js/projeto.js'), { MOVEIS } = await import('../js/moveis.js'), y = o => MOVEIS[o.tipo].y || 0;
  for (const k in MODELOS) {
    const m = MODELOS[k]().moveis.filter(o => o.tipo !== 'tapete');
    m.forEach((a, i) => m.slice(i + 1).forEach(b => assert.ok(y(a) >= y(b) + b.a || y(b) >= y(a) + a.a || !cruza({ ...a, l: a.l - 3, p: a.p - 3 }, b), `${k}: ${a.tipo} em cima de ${b.tipo}`)));
  }
  assert.ok(MODELOS.casa3().moveis.filter(o => o.tipo === 'cadesc').length === 2);
});
test('cômodo que encolhe: os móveis se arrumam sem um em cima do outro', async () => {
  const { acompanha, arruma, batem } = await import('../js/mobilia.js');
  for (const k in AMBIENTES) for (const corte of [0, 40, 80]) {
    const a = AMBIENTES[k], L = a.l * 100 + 15, A = a.p * 100 + 15, ab = [porta('w3', 60, 1)], p0 = caixa(L, A), ms = mobilia(achaComodos(p0).comodos[0], { paredes: p0, aberturas: ab }, k).map((o, i) => ({ ...o, id: 'm' + i }));
    const p1 = caixa(L - corte, A), f = achaComodos(p1).comodos[0], antes = JSON.stringify(ms); for (const o of ms) if (corte && o.x > L / 2) o.x -= corte;
    const cad = ms.find(o => o.tipo === 'cadesc'), mesa = ms.find(o => o.tipo === 'escrivaninha'), r = arruma(f, { paredes: p1, aberturas: ab }, ms), ok = ms.filter(o => !r.sobra.includes(o));
    if (!corte) { assert.equal(r.mudou.length + r.sobra.length, 0, k + ' não devia mexer'); assert.equal(JSON.stringify(ms), antes); }
    ok.forEach((x, i) => { if (x.tipo !== 'tapete') assert.ok(dentro(x, f.contorno), k + ' ' + x.tipo); ok.slice(i + 1).forEach(y => assert.ok(!batem(x, y), `${k} -${corte}: ${x.tipo} em cima de ${y.tipo}`)); });
    if (k === 'escritorio') assert.ok(acompanha(cad, mesa), 'a cadeira fica com a mesa');
  }
});

// Obstáculos: escadas, vãos e a área livre no pé da escada
const ALT = 295, copia = x => JSON.parse(JSON.stringify(x));
const { contorno, novaEscada, subida, vao } = await import('../js/escada.js');
const { arruma, batem, livreEscada, pisa } = await import('../js/mobilia.js');
const comodo = (l, a, aberturas = [porta('w0', 60, 1)]) => { const paredes = caixa(l + 15, a + 15); return { f: achaComodos(paredes).comodos[0], proj: { paredes, aberturas } }; };
const escada = (tipo, x, y, o) => ({ ...novaEscada(tipo, x, y), ...o });
const movel = (id, tipo, x, y, l, p, o) => ({ id, tipo, x, y, rot: 0, l, p, a: 80, ...o });
const livreDe = (ms, obs, nome) => { for (const o of ms) assert.ok(!obs.some(k => pisa(o, k)), `${nome}: ${o.tipo} em cima da escada`); };
/** Prova independente de pisa(): nenhum ponto de uma malha de 4 cm dentro do móvel cai no polígono. */
const malhaLivre = (o, pts) => { const c = Math.cos(o.rot), s = Math.sin(o.rot); for (let i = -o.l / 2 + 1; i < o.l / 2; i += 4) for (let j = -o.p / 2 + 1; j < o.p / 2; j += 4) if (dentro({ x: o.x + i * c - j * s, y: o.y + i * s + j * c }, pts)) return false; return true; };

test('pisa: móvel que atravessa a escada sem ter canto dentro dela, polígono côncavo e móvel só encostado', () => {
  const quadro = [{ x: 100, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 300 }, { x: 100, y: 300 }];
  assert.ok(pisa({ x: 150, y: 150, l: 300, p: 40, rot: 0 }, quadro)); assert.ok(pisa({ x: 150, y: 150, l: 20, p: 20, rot: 1 }, quadro)); assert.ok(pisa({ x: 150, y: 150, l: 900, p: 900, rot: 1 }, quadro));
  assert.ok(!pisa({ x: 50, y: 150, l: 100, p: 40, rot: 0 }, quadro)); assert.ok(pisa({ x: 50, y: 150, l: 100, p: 40, rot: 0 }, quadro, 1));
  for (const rot of [0, .4, 1.7, 3]) for (const inv of [false, true]) { // o canto vazio do L está livre, os dois lances não
    const e = escada('L', 300, 300, { rot, inv }), v = vao(e, ALT), k = inv ? -1 : 1, em = (x, y) => ({ x: 300 + x * k * Math.cos(rot) - y * Math.sin(rot), y: 300 + x * k * Math.sin(rot) + y * Math.cos(rot), l: 60, p: 60, rot });
    assert.equal(v.length, 6); assert.ok(!pisa(em(55, 55), v)); assert.ok(pisa(em(-60, 60), v)); assert.ok(pisa(em(60, -60), v));
  }
});
test('obstáculo vazio ou fora do cômodo não muda nada', () => {
  for (const k in AMBIENTES) {
    const { f, proj } = comodo(420, 380), longe = contorno(escada('U', 1500, 200), ALT), a = mobilia(f, proj, k);
    assert.deepEqual(mobilia(f, proj, k, []), a); assert.deepEqual(mobilia(f, proj, k, [longe]), a);
    const m = a.map((o, i) => ({ ...o, id: 'm' + i, x: o.x + i * 9 })), n = copia(m), r = arruma(f, proj, m), s = arruma(f, proj, n, [longe]); assert.deepEqual(n, m); assert.deepEqual(s, r);
  }
});
test('com escada de qualquer tipo e ângulo, nada fica em cima dela nem no pé', () => {
  for (const tipo of ['reta', 'L', 'U', 'elevador']) for (const rot of [0, Math.PI / 2, .6, 4]) for (const k in AMBIENTES) {
    const { f, proj } = comodo(560, 480), e = escada(tipo, 330, 270, { rot, inv: rot > 1 }), obs = [tipo === 'L' ? vao(e, ALT) : contorno(e, ALT), livreEscada(e, ALT)], nome = `${k} ${tipo} ${rot}`;
    const r = mobilia(f, proj, k, obs); livreDe(r, obs, nome); for (const o of r) assert.ok(obs.every(p => malhaLivre(o, p)), nome);
    const ms = mobilia(f, proj, k).map((o, i) => ({ ...o, id: 'm' + i })), s = arruma(f, proj, ms, obs), ok = ms.filter(o => !s.sobra.includes(o));
    for (const o of ok) assert.ok(!obs.some(p => pisa(o, p, -.6)) && obs.every(p => malhaLivre(o, p)), `${nome}: ${o.tipo} depois de arrumar`);
    ok.forEach((x, i) => { assert.ok(dentro(x, f.contorno)); ok.slice(i + 1).forEach(y => assert.ok(!batem(x, y), `${nome}: ${x.tipo} em cima de ${y.tipo}`)); });
    const de = copia(ms); assert.equal(arruma(f, proj, ok, obs).mudou.length, 0, nome + ': arrumar de novo não mexe'); assert.deepEqual(copia(ms), de);
  }
});
test('sala de 5 x 4 m com escada em U no canto continua mobiliada, com o pé livre', () => {
  const { f, proj } = comodo(500, 400), base = escada('U', 0, 0), c0 = contorno(base, ALT), lx = Math.max(...c0.map(p => p.x)), ly = Math.max(...c0.map(p => p.y));
  const e = { ...base, x: 507.5 - lx, y: 7.5 + ly }, obs = [contorno(e, ALT), livreEscada(e, ALT)], r = mobilia(f, proj, 'sala', obs); livreDe(r, obs, 'sala');
  for (const t of [/sofa/, /rack/, /tapete/, /centro/]) assert.ok(r.some(o => t.test(o.tipo)), `faltou ${t}: ${r.map(o => o.tipo)}`);
  const pe = subida(e, ALT)[0]; assert.ok(r.every(o => Math.hypot(o.x - pe.x, o.y - pe.y) > 45));
  // o rack atravessa a escada de lado a lado, sem nenhum canto dentro dela; o tapete também sai
  const rack = movel('r', 'rack', e.x, 120, 230, 42, { a: 125 }), tapete = movel('t', 'tapete', 330, 200, 200, 140, { a: 1.5 }), cad = movel('p', 'poltrona', 60, 350, 82, 82, { rot: Math.PI }), antes = copia(cad);
  const x = [rack, tapete, cad]; assert.ok(pisa(rack, obs[0]) && pisa(tapete, obs[0])); const s = arruma(f, proj, x, obs);
  assert.deepEqual(s.sobra, []); assert.deepEqual(new Set(s.mudou), new Set([rack, tapete])); livreDe(x, obs, 'arruma'); assert.deepEqual(cad, antes);
});
test('livreEscada: fica fora da caixa, no pé ou na chegada', () => {
  for (const tipo of ['reta', 'L', 'U']) for (const rot of [0, 1.1]) for (const inv of [false, true]) {
    const e = escada(tipo, 300, 200, { rot, inv }), l = subida(e, ALT), pe = livreEscada(e, ALT), topo = livreEscada(e, ALT, 'topo'), centro = p => ({ x: (p[0].x + p[2].x) / 2, y: (p[0].y + p[2].y) / 2 });
    assert.ok(dentro(l.at(-1), topo)); for (const [p, a] of [[pe, l[0]], [topo, l.at(-2)]]) { assert.ok(!dentro(centro(p), contorno(e, ALT))); assert.ok(Math.abs(Math.hypot(centro(p).x - a.x, centro(p).y - a.y) - 40) < .01); }
  }
});
test('só sobra o que não cabe: cômodo tomado pela escada', () => {
  const { f, proj } = comodo(250, 250, []), obs = [f.contorno], o = movel('a', 'sofa3', 100, 100, 215, 92), antes = copia(o);
  assert.deepEqual(mobilia(f, proj, 'sala', obs), []); assert.deepEqual(arruma(f, proj, [o], obs), { mudou: [], sobra: [o] }); assert.deepEqual(copia(o), antes);
});
