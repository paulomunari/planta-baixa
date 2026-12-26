import test from 'node:test';
import assert from 'node:assert/strict';
import { LAJE, novoAndar, pavimentos, vista } from '../js/andares.js';
import { achaComodos, areaSinal, dentro, dist } from '../js/geo.js';
import { cruzaEscada, escadaNoPe, escadaTocada, ligacoes, livrePerto, noTrajeto, obstaculos, pontaEscada, quadricula, recua, rota, temSaida, trajeto, trechos } from '../js/caminho.js';
import { recorta, triangulos } from '../js/malhas.js';
import { MODELOS, modelo } from '../js/projeto.js';

let q = 0;
const caixa = (x, y, l, a) => [[x, y, x + l, y], [x + l, y, x + l, y + a], [x + l, y + a, x, y + a], [x, y + a, x, y]].map(([a1, b1, a2, b2]) => ({ id: 'w' + q++, a: { x: a1, y: b1 }, b: { x: a2, y: b2 }, esp: 15 }));
const andar = (paredes, escadas = [], vezes = 1) => ({ ...novoAndar('A'), paredes, escadas, vezes });
const esc = (tipo, x, y, rot = 0, inv = false) => ({ id: 'e' + q++, tipo, x, y, rot, inv, larg: 90 });
function monta(...andares) {
  const obra = { v: 2, nome: 't', cfg: {}, andares }, pavs = pavimentos(obra), projs = andares.map((_, i) => vista(obra, i)), faces = andares.map(a => achaComodos(a.paredes));
  return ligacoes(pavs, projs, faces).map((lig, n) => ({ lig, p: projs[pavs[n].i], bate: obstaculos(projs[pavs[n].i], [], lig) }));
}
const passos = r => r.slice(1).flatMap((b, i) => { const a = r[i], n = Math.ceil(dist(a, b) / 3); return Array.from({ length: n + 1 }, (_, k) => ({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n })); });

for (const tipo of ['reta', 'L', 'U']) for (const rot of [0, Math.PI / 2, Math.PI, .7]) for (const inv of [false, true]) test(`sobe e desce andando: ${tipo} ${rot.toFixed(1)} ${inv}`, () => {
  const e = esc(tipo, 500, 500, rot, inv), [t, c] = monta(andar(caixa(0, 0, 1000, 1000), [e]), andar(caixa(0, 0, 1000, 1000))), k = t.lig.sobe[0];
  for (const [de, descendo] of [[t, false], [c, true]]) {
    const pe = pontaEscada(k, descendo), quad = quadricula(de.p, de.bate); assert.ok(!de.bate(pe), 'ponta barrada');
    // de cada canto da sala dá para chegar à escada sem atravessar o corpo dela nem o vão
    for (const ini of [[60, 60], [940, 60], [940, 940], [60, 940]].map(([x, y]) => ({ x, y }))) { const r = rota(quad, ini, pe, de.bate); assert.ok(dist(r.at(-1), pe) < 1, 'não chegou'); for (const p of passos([ini, ...r])) assert.ok(!de.bate(p)); }
    assert.equal(escadaNoPe(de.lig, pe, pe.dx, pe.dy)?.descendo, descendo); assert.equal(escadaNoPe(de.lig, pe, -pe.dx, -pe.dy), null);
    const l = trajeto(k, pe, descendo), altura = 270 + LAJE; let z = descendo ? altura : 0; assert.equal(l[0].z, z);
    for (let s = 0; s <= l.at(-1).s + 5; s += 3) { const p = noTrajeto(l, s); assert.ok(Math.abs(p.z - z) < 5, 'salto na altura dos olhos'); assert.ok(descendo ? p.z <= z + 1e-9 : p.z >= z - 1e-9); z = p.z; }
    assert.equal(z, descendo ? 0 : altura);
  }
  assert.ok(!c.bate(pontaEscada(k, true))); // a chegada fica livre em cima
});
test('o vão barra em cima, e a escada barra embaixo', () => {
  const [t, c] = monta(andar(caixa(0, 0, 1000, 1000), [esc('U', 500, 500)]), andar(caixa(0, 0, 1000, 1000)));
  assert.ok(t.bate({ x: 500, y: 450 }) && c.bate({ x: 500, y: 450 })); assert.ok(!t.bate({ x: 200, y: 500 }) && !c.bate({ x: 200, y: 500 }));
  assert.equal(c.lig.sobe.length, 0); assert.equal(c.lig.tetoVaos.length, 0); assert.equal(t.lig.vaos.length, 0);
});
test('a escada do último pavimento não conta', () => {
  const [t] = monta(andar(caixa(0, 0, 1000, 1000), [esc('reta', 500, 500), esc('elevador', 200, 200)]));
  assert.deepEqual([t.lig.sobe, t.lig.elevadores, t.lig.vaos], [[], [], []]); assert.ok(!t.bate({ x: 500, y: 500 }));
});
test('ninguém anda no ar: só na laje do andar e na cobertura do de baixo', () => {
  const p = caixa(0, 0, 500, 700), [, c] = monta(andar(caixa(0, 0, 1000, 700)), { ...andar(p), aberturas: [{ id: 'o', parede: p[1].id, t: 350, tipo: 'porta', larg: 90, alt: 210, peitoril: 0 }, { id: 'o2', parede: p[3].id, t: 350, tipo: 'porta', larg: 90, alt: 210, peitoril: 0 }] });
  assert.equal(c.lig.terracos.length, 1);
  for (let x = 400; x < 960; x += 5) assert.ok(!c.bate({ x, y: 350 }), 'porta para a laje ' + x);
  assert.ok(c.bate({ x: 1000, y: 350 }) && c.bate({ x: 1100, y: 350 }) && c.bate({ x: -8, y: 350 }) && c.bate({ x: -80, y: 350 }));
});
test('cobertura: sobra pequena não ganha laje e construção solta fica com o próprio telhado', () => {
  const [t] = monta(andar([...caixa(0, 0, 1000, 700), ...caixa(1300, 0, 300, 300)]), andar(caixa(0, 0, 980, 700)));
  assert.equal(t.lig.descobertos.length, 0); assert.equal(t.lig.soltos.length, 1); assert.ok(Math.min(...t.lig.soltos[0].map(p => p.x)) > 1200);
});
test('prédio: elevador é um só, para em todos e a porta fica livre', () => {
  const l = monta(andar(caixa(0, 0, 1000, 1000), [esc('elevador', 300, 300), esc('U', 700, 400)]), andar(caixa(0, 0, 1000, 1000), [esc('elevador', 330, 300), esc('U', 700, 400)], 19));
  assert.equal(l.length, 20);
  for (const [n, p] of l.entries()) { assert.equal(p.lig.elevadores.length, 1); assert.equal(p.lig.vaos.length, n ? 2 : 0); assert.equal(p.lig.tetoVaos.length, n < 19 ? 2 : 0); assert.ok(p.bate({ x: 300, y: 300 })); assert.ok(!p.bate(p.lig.elevadores[0].porta)); }
  const quad = quadricula(l[7].p, l[7].bate); assert.ok(dist(livrePerto(quad, { x: 300, y: 300 }), { x: 300, y: 300 }) > 90);
});
test('recorta tira do piso exatamente a área do vão, mesmo na borda ou para fora dela', () => {
  const area = l => l.reduce((s, p) => s + Math.abs(areaSinal(p)), 0), piso = [[0, 0], [600, 0], [600, 400], [300, 400], [300, 700], [0, 700]].map(([x, y]) => ({ x, y })), total = Math.abs(areaSinal(piso));
  const ret = (x, y, l, a) => [{ x, y }, { x: x + l, y }, { x: x + l, y: y + a }, { x, y: y + a }];
  const ele = [[100, 100], [250, 100], [250, 160], [160, 160], [160, 300], [100, 300]].map(([x, y]) => ({ x, y }));
  for (const [v, tira] of [[ret(50, 50, 100, 100), 10000], [ret(0, 0, 100, 100), 10000], [ret(-50, 50, 100, 100), 5000], [ret(900, 0, 50, 50), 0], [ele, 150 * 60 + 60 * 140], [[...ele].reverse(), 150 * 60 + 60 * 140]]) {
    const r = recorta(triangulos(piso), [v]); assert.ok(Math.abs(area(r) - (total - tira)) < 1, `${area(r)} e ${total - tira}`);
    for (const p of r) { const c = { x: p.reduce((s, k) => s + k.x, 0) / p.length, y: p.reduce((s, k) => s + k.y, 0) / p.length }; assert.ok(!dentro(c, v)); }
  }
});
test('trechos acha o ponto exato em que a condição muda', () => {
  const r = trechos([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }], p => p.y < 1 && p.x > 33.3);
  assert.ok(Math.abs(r[0].a.x - 33.3) < .1 && r[0].b.x === 100); assert.deepEqual([r[0].n.x + 0, r[0].n.y + 0], [0, -1]);
});
test('modelo do prédio: a porta do elevador dá para o hall, livre em todos os pavimentos', () => {
  const o = modelo('predio'), projs = o.andares.map((_, i) => vista(o, i)), faces = projs.map(p => achaComodos(p.paredes)), pavs = pavimentos(o), ligs = ligacoes(pavs, projs, faces);
  for (const { n, i } of pavs) {
    const [e] = ligs[n].elevadores, c = e.vao.reduce((s, p) => ({ x: s.x + p.x / 4, y: s.y + p.y / 4 }), { x: 0, y: 0 }), d = dist(c, e.porta), bate = obstaculos(projs[i], [], ligs[n]);
    // da porta até 60 cm depois de onde a pessoa para, sem nada no caminho
    for (let k = 104; k <= d + 60; k += 4) assert.ok(!bate({ x: c.x + (e.porta.x - c.x) / d * k, y: c.y + (e.porta.y - c.y) / d * k }), `pavimento ${n}, a ${k} cm`);
    const f = faces[i].comodos.find(f => dentro(e.porta, f.contorno)); assert.match(projs[i].comodos.find(m => dentro(m, f.eixo)).nome, /^Hall/);
  }
});
test('de longe da casa também se chega à porta', () => {
  const p = MODELOS.casa(), bate = obstaculos(p), longe = { x: 285, y: 1870 }, sala = { x: 330, y: 600 };
  assert.equal(rota(quadricula(p, bate), longe, sala, bate).length, 0); const r = rota(quadricula(p, bate, 250, [longe]), longe, sala, bate);
  assert.ok(dist(r.at(-1), sala) < 30); for (const k of passos([longe, ...r])) assert.ok(!bate(k));
});
/** Raio dos olhos em a até b, com a distância entre os dois. */
const raio = (a, b) => { const t = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); return [a, { x: (b.x - a.x) / t, y: (b.y - a.y) / t, z: (b.z - a.z) / t }, t]; };
const toca = (lig, a, b, alvo = {}) => { const [o, d, t] = raio(a, b), r = escadaTocada(lig, o, d, { t, n: lig.n, ...alvo }, 270); return r && [r.k.e.id, r.descendo]; };
test('toque na escada: degraus, corrimão, vãos e o lance do pavimento de cima', () => {
  const sala = () => caixa(0, 0, 1000, 1000), a = esc('U', 500, 500), b = esc('U', 500, 500), [t, c, u] = monta(andar(sala(), [a]), andar(sala(), [b]), andar(sala()));
  const k = t.lig.sobe[0], pe = pontaEscada(k, false), olho = { x: pe.x - pe.dx * 70, y: pe.y - pe.dy * 70, z: 160 }, em = (i, z) => ({ x: k.pts[i].x, y: k.pts[i].y, z: k.pts[i].z + z });
  assert.deepEqual(toca(t.lig, olho, em(3, 0), { e: a }), [a.id, false]);
  assert.deepEqual(toca(t.lig, olho, em(3, 0), { e: b, n: 1 }), [a.id, false]); // o lance de cima leva pela escada daqui
  assert.deepEqual(toca(t.lig, olho, { x: 500, y: 8, z: 200 }), [a.id, false]); // parede atrás dos degraus
  assert.equal(toca(t.lig, olho, { x: 8, y: 500, z: 150 }), null); assert.equal(toca(t.lig, olho, { x: 900, y: 900, z: 0 }), null);
  const chega = pontaEscada(k, true), alto = { x: chega.x - chega.dx * 30, y: chega.y - chega.dy * 30, z: 160 };
  assert.deepEqual(toca(c.lig, alto, em(5, -285), { e: a, n: 0 }), [a.id, true]); assert.deepEqual(toca(c.lig, alto, em(5, 0), { e: b }), [b.id, false]);
  assert.deepEqual(toca(c.lig, alto, em(9, -285), { e: a, guarda: true }), [a.id, true]);
  assert.deepEqual(toca(u.lig, alto, em(5, -285 * 2), { e: a, n: 0 }), [b.id, true]);
});
test('o outro piso visto pelo vão chama a escada, e debaixo dela o chão continua livre', () => {
  const [t, c] = monta(andar(caixa(0, 0, 1000, 1000), [esc('reta', 500, 500)]), andar(caixa(0, 0, 1000, 1000))), k = t.lig.sobe[0], id = k.e.id;
  const v = { x: 500, y: 450 }; assert.ok(dentro(v, k.vao));
  assert.deepEqual(toca(c.lig, { x: 500, y: 250, z: 160 }, { x: 500, y: 900, z: -285 }), [id, true]);
  assert.deepEqual(toca(t.lig, { x: 380, y: 450, z: 160 }, { x: 620, y: 450, z: 400 }, { n: 1 }), [id, false]);
  const alto = k.pts.at(-3), [o, d, n] = raio({ x: alto.x - 200, y: alto.y, z: 60 }, { x: alto.x + 200, y: alto.y, z: 0 }); assert.equal(cruzaEscada(k, o, d, n), false);
});
test('toque em parede ou vidro para na frente, do lado de quem olha', () => {
  const [t] = monta(andar([...caixa(0, 0, 1000, 600), { id: 'meio', a: { x: 500, y: 0 }, b: { x: 500, y: 600 }, esp: 15 }]));
  for (const x of [492.5, 500, 507.5]) { const p = recua({ x, y: 300 }, { x: 200, y: 200 }, t.bate); assert.ok(p.x < 475 && p.x > 440 && !t.bate(p)); }
  const p = recua({ x: 300, y: 300 }, { x: 200, y: 300 }, t.bate); assert.equal(p.x, 275); // vidro de uma porta, que não barra
  assert.deepEqual(recua({ x: 210, y: 300 }, { x: 200, y: 300 }, t.bate), { x: 200, y: 300 }); // já está em frente
});
test('ninguém é posto num bolsão sem saída entre os móveis', () => {
  const movel = (x, y, l, p) => ({ id: 'm' + q++, tipo: 'sofa3', x, y, l, p, a: 80, rot: 0 });
  const [t] = monta({ ...andar(caixa(0, 0, 600, 600)), moveis: [movel(65, 150, 110, 30), movel(150, 80, 30, 150)] }), quad = quadricula(t.p, t.bate), preso = { x: 60, y: 60 };
  assert.ok(!t.bate(preso) && !temSaida(quad, preso)); assert.ok(temSaida(quad, { x: 400, y: 400 }));
  const p = livrePerto(quad, preso, c => c.x > 0 && c.y > 0), r = rota(quad, p, { x: 500, y: 500 }, t.bate); assert.ok(dist(r.at(-1), { x: 500, y: 500 }) < 1);
});
test('modelos: de qualquer lugar onde a pessoa é posta dá para andar', () => {
  for (const nome of ['sobrado', 'predio']) {
    const vistos = new Set();
    for (const { p, bate, lig } of monta(...modelo(nome).andares)) {
      const ch = [p.nome, p.paredes[0].id, lig.sobe.length, lig.desce.length].join(); if (vistos.has(ch)) continue; vistos.add(ch); // andar repetido é igual
      const quad = quadricula(p, bate), { x0, y0, n, livre, cel } = quad, em = k => ({ x: x0 + (k % n + .5) * cel, y: y0 + (Math.floor(k / n) + .5) * cel }), regiao = new Int32Array(livre.length).fill(-1), area = [];
      // uma inundação só, passando pelo meio de cada par de células, diz o tamanho do lugar em que cada ponto está
      for (let k = 0; k < livre.length; k++) if (livre[k] && regiao[k] < 0) {
        const l = [k]; regiao[k] = area.length;
        for (const c of l) for (const v of [c % n ? c - 1 : -1, (c + 1) % n ? c + 1 : -1, c - n, c + n]) if (livre[v] && regiao[v] < 0) { const a = em(c), b = em(v); if (!bate({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })) { regiao[v] = regiao[k]; l.push(v); } }
        area.push(l.length * cel * cel);
      }
      for (const c of p.moveis) { const a = livrePerto(quad, c), k = Math.floor((a.y - y0) / cel) * n + Math.floor((a.x - x0) / cel); assert.ok(area[regiao[k]] >= 15000, `${nome} ${Math.round(c.x)},${Math.round(c.y)}`); }
    }
    assert.ok(vistos.size > 1);
  }
});
