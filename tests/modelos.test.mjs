import test from 'node:test';
import assert from 'node:assert/strict';
import { achaComodos, areaComum, areaSinal, dentro, dist, projeta } from '../js/geo.js';
import { atravessa, batem, cruza } from '../js/mobilia.js';
import { LAJE, migra, pavimentos, vista } from '../js/andares.js';
import { medidas, vao } from '../js/escada.js';
import { calculaObra } from '../js/materiais.js';
import { ligacoes, livrePerto, obstaculos, pontaEscada, quadricula, rota } from '../js/caminho.js';
import { MODELOS, OBRAS, confere, modelo } from '../js/projeto.js';

const COMODOS = { vazio: 0, casa: 6, kitnet: 2, casa1: 4, casa3: 9, estreita: 5, loja: 3 };
for (const [k, cria] of Object.entries(MODELOS)) test('modelo ' + k, () => {
  const p = cria(), f = achaComodos(p.paredes);
  assert.equal(f.comodos.length, COMODOS[k]);
  for (const c of p.comodos) assert.ok(f.comodos.some(x => dentro(c, x.eixo)), c.nome);
  for (const o of p.aberturas) { const w = p.paredes.find(w => w.id === o.parede), c = dist(w.a, w.b); assert.ok(o.t - o.larg / 2 >= 5 && o.t + o.larg / 2 <= c - 5, `${o.tipo} fora da parede`); }
  const duros = p.moveis.filter(o => !['tapete', 'espelho', 'cadesc', 'aereo'].includes(o.tipo));
  if (!['casa', 'kitnet'].includes(k)) duros.forEach((a, i) => duros.slice(i + 1).forEach(b => assert.ok(!cruza(a, b), `${a.tipo} em cima de ${b.tipo}`)));
  const o = JSON.parse(JSON.stringify(migra(p)));
  assert.deepEqual(confere(o), o);
});

/* ---------- modelos com mais de um andar ---------- */
const APTO = ['Quarto do casal', 'Quarto', 'Banheiro', 'Circulação', 'Cozinha', 'Área de serviço', 'Sala'];
const ANDARES = {
  sobrado: [['Sala', 'Escritório', 'Circulação', 'Lavabo', 'Cozinha', 'Área de serviço'], ['Quarto 1', 'Quarto 2', 'Circulação', 'Banheiro', 'Suíte', 'Banheiro da suíte']],
  predio: [['Hall de entrada', 'Salão de festas', 'Banheiro 1', 'Banheiro 2', 'Copa', 'Garagem', 'Depósito'], ['Hall', 'Medidores', ...APTO, ...APTO]],
};
const copia = o => JSON.parse(JSON.stringify(o));
/** Abertura na planta: centro, direção da parede (u) e o lado para onde a porta abre (n). */
const lugar = (a, o) => { const w = a.paredes.find(w => w.id === o.parede), c = dist(w.a, w.b), u = { x: (w.b.x - w.a.x) / c, y: (w.b.y - w.a.y) / c }; return { w, c, u, n: { x: -u.y * o.lado, y: u.x * o.lado }, x: w.a.x + u.x * o.t, y: w.a.y + u.y * o.t }; };
/** Quadrado que a folha da porta percorre ao abrir. */
const folha = (a, o) => { const q = lugar(a, o), k = q.w.esp / 2 + o.larg / 2; return { x: q.x + q.n.x * k, y: q.y + q.n.y * k, l: o.larg, p: o.larg, rot: Math.atan2(q.u.y, q.u.x) }; };
const caixa = (e, h) => { const { l, p } = medidas(e, h); return { x: e.x, y: e.y, l, p, rot: e.rot }; };
/** O que ocupa o chão do andar i: escadas que saem dele, elevador e vãos do andar de baixo. */
const ocupado = (o, i) => o.andares.flatMap((a, k) => a.escadas.filter(e => k === i || e.tipo === 'elevador' && k < i || k === i - 1).map(e => caixa(e, a.peDireito + LAJE)));

test('modelo(k) abre qualquer um como obra', () => {
  for (const k of [...Object.keys(MODELOS), ...Object.keys(OBRAS)]) { const o = modelo(k); assert.equal(o.v, 2, k); assert.ok(o.andares.length); }
  assert.deepEqual(Object.keys(OBRAS).filter(k => k in MODELOS), []);
});
for (const k of Object.keys(OBRAS)) {
  const o = modelo(k), faces = o.andares.map(a => achaComodos(a.paredes)), pavs = pavimentos(o), face = (i, c) => faces[i].comodos.find(f => dentro(c, f.eixo));
  test(k + ': cômodos esperados, fechados, com nome e medida', () => {
    o.andares.forEach((a, i) => {
      assert.deepEqual(a.comodos.map(c => c.nome).sort(), [...ANDARES[k][i]].sort());
      assert.equal(faces[i].comodos.length, a.comodos.length); assert.equal(new Set(a.comodos.map(c => face(i, c))).size, a.comodos.length);
      for (const c of a.comodos) {
        const f = face(i, c).contorno, xs = f.map(p => p.x), ys = f.map(p => p.y), menor = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
        const min = /Banheiro|Lavabo/.test(c.nome) ? 120 : /Quarto|Suíte|Sala$/.test(c.nome) ? 260 : /Circulação|Hall/.test(c.nome) ? 90 : 0;
        assert.ok(menor >= min, `${c.nome}: ${menor}`);
      }
    });
    if (k === 'predio') assert.deepEqual([pavs.length, o.andares[1].vezes], [5, 4]);
  });
  test(k + ': paredes externas iguais nos andares', () => {
    const ct = faces.map(f => { assert.equal(f.externos.length, 1); return f.externos[0].contorno; });
    for (const c of ct) assert.ok(Math.abs(areaComum(c, ct[0]) - Math.abs(areaSinal(c))) < 1 && Math.abs(areaSinal(c) - areaSinal(ct[0])) < 1);
  });
  test(k + ': escada na medida, vão e escada livres de paredes, móveis e portas', () => {
    const ligs = ligacoes(pavs, o.andares.map((_, j) => vista(o, j)), faces);
    o.andares.forEach((a, i) => {
      const chao = ocupado(o, i);
      for (const e of a.escadas) if (e.tipo !== 'elevador') { assert.ok(e.larg >= (k === 'predio' ? 120 : 90)); const { n } = pavs.find(q => q.i === i), p = pontaEscada(ligs[n].sobe[0], true), j = pavs[n + 1].i, c = o.andares[j].comodos.find(c => dentro(p, face(j, c).contorno)); assert.match(c?.nome || '', /Circulação|Hall/); }
      if (i) for (const e of o.andares[i - 1].escadas) for (const p of vao(e, o.andares[i - 1].peDireito + LAJE)) assert.ok(dentro(p, faces[i].externos[0].eixo.slice().reverse()));
      for (const b of chao) {
        for (const w of a.paredes) assert.ok(!cruza({ ...b, l: b.l - 2, p: b.p - 2 }, { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2, l: dist(w.a, w.b) + w.esp, p: w.esp, rot: Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) }), a.nome + ': parede na escada');
        for (const m of a.moveis) assert.ok(!cruza(b, m), `${a.nome}: ${m.tipo} na escada`);
        for (const p of a.aberturas) if (p.tipo === 'porta') assert.ok(!cruza(b, folha(a, p)), a.nome + ': porta na escada');
      }
    });
  });
  test(k + ': móveis dentro do cômodo, separados e fora do giro das portas', () => {
    o.andares.forEach((a, i) => {
      for (const m of a.moveis) { const f = faces[i].comodos.find(f => dentro(m, f.contorno)); assert.ok(f && !atravessa(m, f), `${a.nome}: ${m.tipo} fora do cômodo`); }
      a.moveis.forEach((m, j) => a.moveis.slice(j + 1).forEach(q => assert.ok(!batem(m, q), `${a.nome}: ${m.tipo} em cima de ${q.tipo}`)));
      const portas = a.aberturas.filter(p => p.tipo === 'porta').map(p => folha(a, p));
      for (const p of portas) for (const m of a.moveis) assert.ok(m.tipo === 'tapete' || !cruza(p, m), `${a.nome}: ${m.tipo} na porta`);
      portas.forEach((p, j) => portas.slice(j + 1).forEach(q => assert.ok(!cruza(p, q), a.nome + ': duas portas se batem')));
      for (const c of a.comodos) if (!/Circulação|Hall$|Medidores/.test(c.nome)) assert.ok(a.moveis.some(m => dentro(m, face(i, c).contorno)), c.nome + ' sem móveis');
      for (const c of a.comodos) if (/Banheiro|Lavabo/.test(c.nome)) for (const t of ['vaso', 'pia', ...(k === 'predio' && !i || c.nome === 'Lavabo' ? [] : ['box'])]) assert.ok(a.moveis.some(m => m.tipo === t && dentro(m, face(i, c).contorno)), `${c.nome} sem ${t}`);
    });
  });
  test(k + ': aberturas dentro da parede, sem outra parede no meio, e janelas para fora', () => {
    o.andares.forEach((a, i) => {
      const fora = faces[i].externos[0].eixo, naBorda = p => fora.some((q, j) => projeta(p, q, fora[(j + 1) % fora.length]).d < 1);
      for (const b of a.aberturas) {
        const q = lugar(a, b); assert.ok(b.t - b.larg / 2 >= 5 && b.t + b.larg / 2 <= q.c - 5, `${a.nome}: ${b.tipo} fora da parede`);
        for (const w of a.paredes) if (w !== q.w) for (const p of [w.a, w.b]) { const r = projeta(p, q.w.a, q.w.b); assert.ok(r.d > 1 || Math.abs(r.t - b.t) >= (b.larg + w.esp) / 2 - .01, `${a.nome}: ${b.tipo} no encontro de paredes`); }
        for (const d of a.aberturas) if (d !== b && d.parede === b.parede) assert.ok(Math.abs(d.t - b.t) >= (d.larg + b.larg) / 2, 'aberturas sobrepostas');
        if (b.tipo === 'janela') assert.ok(naBorda(q), a.nome + ': janela em parede interna');
      }
      for (const c of a.comodos) if (/Quarto|Suíte|Sala|Salão|Escritório|Cozinha|Copa|Banheiro|Lavabo/.test(c.nome)) {
        const f = face(i, c).eixo; assert.ok(a.aberturas.some(b => b.tipo === 'janela' && f.some((p, j) => projeta(lugar(a, b), p, f[(j + 1) % f.length]).d < 1)), c.nome + ' sem janela');
      }
    });
  });
  test(k + ': da entrada se chega a todos os cômodos, subindo pela escada', () => {
    const projs = o.andares.map((_, i) => vista(o, i)), ligs = ligacoes(pavs, projs, faces), entrada = o.andares[0].aberturas.map(b => lugar(o.andares[0], b)).filter((q, j) => ['porta', 'correr'].includes(o.andares[0].aberturas[j].tipo) && q.y === 850)[0];
    let de = { x: entrada.x, y: entrada.y + 80 };
    for (const p of pavs) {
      if (p.n > 1 && p.n < pavs.length - 1) continue; // os do meio repetem o primeiro andar tipo
      const a = projs[p.i], lig = ligs[p.n], bate = obstaculos(a, [], lig), q = quadricula(a, bate), chega = (b, m) => { const r = rota(q, de, b, bate); assert.ok(r.length && dist(r.at(-1), b) < 30, `pavimento ${p.n}: não chega a ${m}`); };
      if (p.n) { const s = pontaEscada(ligs[p.n - 1].sobe[0], true); de = livrePerto(q, s); assert.ok(dist(de, s) < 30, 'chegada da escada tomada'); }
      for (const c of a.comodos) {
        const f = face(p.i, c).contorno, xs = f.map(p => p.x), ys = f.map(p => p.y), l = [];
        for (let x = Math.min(...xs); x < Math.max(...xs); x += 10) for (let y = Math.min(...ys); y < Math.max(...ys); y += 10) if (dentro({ x, y }, f) && !bate({ x, y })) l.push({ x, y });
        assert.ok(l.length, c.nome + ' sem lugar livre'); chega(l.sort((m, n) => dist(m, c) - dist(n, c))[0], c.nome);
      }
      for (const s of lig.sobe) chega(pontaEscada(s, false), 'escada'); for (const e of lig.elevadores) chega(e.porta, 'elevador');
      assert.equal(lig.sobe.length, p.n < pavs.length - 1 ? 1 : 0); assert.equal(lig.elevadores.length, k === 'predio' ? 1 : 0);
    }
  });
  test(k + ': arquivo sem perda e materiais sem erro de conta', () => {
    const j = copia(o); assert.deepEqual(confere(j), j);
    const ruim = [], olha = (v, c) => { if (typeof v === 'number') { if (!Number.isFinite(v) || v < 0) ruim.push(c); } else if (v && typeof v === 'object') for (const [n, x] of Object.entries(v)) olha(x, c + '.' + n); }, r = calculaObra(o, faces);
    olha(r, 'r'); assert.deepEqual(ruim, []);
    assert.equal(r.predio, k === 'predio'); assert.equal(r.total.escadas, pavs.length - 1); assert.equal(r.total.elevadores || 0, k === 'predio' ? 1 : 0);
  });
}
