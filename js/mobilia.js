// Mobilia um cômodo a partir de um modelo, respeitando paredes, portas e janelas. Sem DOM.
import { dentro, dist, projeta } from './geo.js';
import { MOVEIS, novoMovel } from './moveis.js';

// t: opções em ordem de preferência (tipo ou [tipo, largura]); onde: como escolher o lugar; ref: móvel de referência;
// frente: espaço livre na frente, em cm
export const AMBIENTES = {
  casal: { n: 'Quarto de casal', nome: 'Quarto', piso: 'madeira', l: 3.6, p: 3.2, itens: [
    { t: ['casal', ['casal', 138], 'solteiro'], onde: 'centro', id: 'cama', frente: 45 }, { t: ['criado', ['criado', 35]], onde: 'lado', ref: 'cama' }, { t: ['criado', ['criado', 35]], onde: 'lado', ref: 'cama' },
    { t: [['roupa', 240], 'roupa', ['roupa', 160], ['roupa', 120], ['roupa', 90]], onde: 'canto', frente: 55 }, { t: ['comoda', ['comoda', 80]], onde: 'canto', frente: 50 }] },
  solteiro: { n: 'Quarto de solteiro', nome: 'Quarto', piso: 'madeira', l: 2.8, p: 3, itens: [
    { t: ['solteiro'], onde: 'canto', id: 'cama' }, { t: ['criado', ['criado', 35]], onde: 'lado', ref: 'cama' },
    { t: [['roupa', 160], ['roupa', 120], ['roupa', 90]], onde: 'canto', frente: 50 }, { t: ['escrivaninha', ['escrivaninha', 90]], onde: 'canto', id: 'mesa', frente: 60 }, { t: ['cadesc'], onde: 'diante', ref: 'mesa', vao: 4 }] },
  sala: { n: 'Sala', nome: 'Sala', piso: 'madeira', l: 4, p: 3.5, itens: [
    { t: ['sofa3', 'sofa2', 'poltrona'], onde: 'centro', id: 'sofa', frente: 40 }, { t: ['rack', ['rack', 140], ['rack', 110]], onde: 'oposto', ref: 'sofa', frente: 40 },
    { t: ['tapete', ['tapete', 180]], onde: 'diante', ref: 'sofa', vao: 8, solto: 1 }, { t: [['centro', 90], ['centro', 60]], onde: 'diante', ref: 'sofa', vao: 45 },
    { t: ['poltrona'], onde: 'canto', frente: 30 }, { t: ['planta'], onde: 'canto' }] },
  cozinha: { n: 'Cozinha', nome: 'Cozinha', piso: 'claro', l: 3.5, p: 3, itens: [
    { t: ['geladeira'], onde: 'canto', id: 'gel', frente: 60 }, { t: [['bancada', 180], 'bancada', ['bancada', 120]], onde: 'junto', ref: 'gel', id: 'pia', frente: 60 },
    { t: ['fogao'], onde: 'junto', ref: 'pia', id: 'fogao', frente: 60 }, { t: ['balcao', ['balcao', 80], ['balcao', 50]], onde: 'junto', ref: 'fogao', frente: 60 }, { t: ['mesa6', 'mesa4', ['mesa4', 90]], onde: 'livre' }] },
  banheiro: { n: 'Banheiro', nome: 'Banheiro', piso: 'ceramica', azulejo: true, l: 1.5, p: 2.5, itens: [
    { t: ['box', ['box', 80], ['box', 70]], onde: 'canto' }, { t: [['pia', 80], ['pia', 60], ['pia', 45]], onde: 'parede', id: 'pia', frente: 45 },
    { t: ['vaso'], onde: 'junto', ref: 'pia', frente: 40 }, { t: [['espelho', 60], ['espelho', 45]], onde: 'acima', ref: 'pia' }] },
  servico: { n: 'Área de serviço', nome: 'Área de serviço', piso: 'ceramica', l: 2, p: 1.6, itens: [
    { t: ['lava'], onde: 'canto', id: 'lava', frente: 50 }, { t: ['tanque'], onde: 'junto', ref: 'lava', id: 'tanque', frente: 50 }, { t: ['armserv', ['armserv', 50]], onde: 'junto', ref: 'tanque', frente: 45 }] },
  escritorio: { n: 'Escritório', nome: 'Escritório', piso: 'madeira', l: 2.8, p: 2.6, itens: [
    { t: [['escrivaninha', 140], 'escrivaninha', ['escrivaninha', 90]], onde: 'centro', id: 'mesa', frente: 70 }, { t: ['cadesc'], onde: 'diante', ref: 'mesa', vao: 4 },
    { t: ['estante'], onde: 'canto', id: 'est', frente: 45 }, { t: ['estante'], onde: 'junto', ref: 'est', frente: 45 }, { t: ['poltrona'], onde: 'canto' }, { t: ['planta'], onde: 'canto' }] },
  garagem: { n: 'Garagem', nome: 'Garagem', piso: 'cimento', l: 3, p: 5.5, itens: [{ t: ['carro'], onde: 'livre', aperto: 1 }] },
};

const cantos = (o, f = 0) => {
  const c = Math.cos(o.rot), s = Math.sin(o.rot), l = o.l / 2 - f, p = o.p / 2 - f;
  return [[-l, -p], [l, -p], [l, p], [-l, p]].map(([x, y]) => ({ x: o.x + x * c - y * s, y: o.y + x * s + y * c }));
};
/** Dois retângulos girados se sobrepõem? */
export function cruza(a, b) {
  const A = cantos(a, .5), B = cantos(b, .5);
  for (const r of [a.rot, a.rot + Math.PI / 2, b.rot, b.rot + Math.PI / 2]) {
    const x = Math.cos(r), y = Math.sin(r), p = A.map(q => q.x * x + q.y * y), q = B.map(k => k.x * x + k.y * y);
    if (Math.max(...p) <= Math.min(...q) || Math.max(...q) <= Math.min(...p)) return false;
  }
  return true;
}
const dir = o => ({ x: -Math.sin(o.rot), y: Math.cos(o.rot) });
/** Retângulo na frente de um móvel (ou porta). */
const diante = (o, prof, larg = o.l) => { const d = dir(o), k = (o.p + prof) / 2; return { x: o.x + d.x * k, y: o.y + d.y * k, l: larg, p: prof, rot: o.rot }; };

/** Lados do cômodo e o espaço que portas e janelas pedem livre. */
function vaos(face, proj) {
  const ct = face.contorno, lados = ct.map((a, i) => {
    const b = ct[(i + 1) % ct.length], c = dist(a, b), u = { x: (b.x - a.x) / c, y: (b.y - a.y) / c };
    return { a, c, u, n: { x: -u.y, y: u.x }, rot: Math.atan2(u.y, u.x) };
  });
  const portas = [], janelas = [];
  for (const o of proj.aberturas) {
    const w = proj.paredes.find(p => p.id === o.parede);
    if (!w || ![...face.lados, ...face.ladosFuros].some(l => l.parede === o.parede && o.t >= l.t0 && o.t < l.t1)) continue;
    const c = dist(w.a, w.b), p = { x: w.a.x + (w.b.x - w.a.x) * o.t / c, y: w.a.y + (w.b.y - w.a.y) * o.t / c };
    const l = lados.filter(k => Math.abs(k.u.x * (w.b.y - w.a.y) - k.u.y * (w.b.x - w.a.x)) < c * .02)
      .map(k => ({ k, r: projeta(p, k.a, { x: k.a.x + k.u.x * k.c, y: k.a.y + k.u.y * k.c }) })).sort((x, y) => x.r.d - y.r.d)[0];
    if (!l) continue;
    const y = { x: -(w.b.y - w.a.y) / c, y: (w.b.x - w.a.x) / c }, abre = (l.k.n.x * y.x + l.k.n.y * y.y) * (o.lado < 0 ? -1 : 1) > 0;
    const vao = { x: l.r.x, y: l.r.y, l: o.larg, p: 0, rot: l.k.rot };
    if (o.peitoril) janelas.push({ ...diante(vao, 40), peitoril: o.peitoril, topo: o.peitoril + o.alt });
    else portas.push(diante(vao, o.tipo === 'porta' && abre ? o.larg + 4 : 60, o.larg + 6));
  }
  return { ct, lados, portas, janelas };
}

const CADEIRA = /^(cadeira|cadesc|banqueta)$/, MESA = /^(mesa|escrivaninha|balcao|bancada|guardasol|cadeira|cadesc|banqueta)/, base = o => MOVEIS[o.tipo].y || 0;
const alturas = (a, b) => base(a) < base(b) + b.a && base(b) < base(a) + a.a;
/** Podem dividir o espaço: tapete com tudo, e cadeira com mesa ou outra cadeira. */
const convive = (a, b) => a.tipo === 'tapete' || b.tipo === 'tapete' || CADEIRA.test(a.tipo) && MESA.test(b.tipo) || CADEIRA.test(b.tipo) && MESA.test(a.tipo);
/** Um móvel está em cima do outro? O que fica em altura diferente não conta. */
export const batem = (a, b) => a.id !== b.id && !convive(a, b) && Math.hypot(a.x - b.x, a.y - b.y) < (Math.hypot(a.l, a.p) + Math.hypot(b.l, b.p)) / 2 && alturas(a, b) && cruza({ ...a, l: a.l - 2, p: a.p - 2 }, b);
/** O móvel atravessa a parede do cômodo? */
export const atravessa = (o, face) => o.tipo !== 'tapete' && cantos({ ...o, l: Math.max(1, o.l - 8), p: Math.max(1, o.p - 8) }).some(p => !dentro(p, face.contorno));
/** A cadeira é desta escrivaninha, ou o espelho é desta pia? */
export function acompanha(o, dono) {
  if (!(o.tipo === 'cadesc' && dono.tipo === 'escrivaninha' || o.tipo === 'espelho' && dono.tipo === 'pia')) return false;
  const c = Math.cos(dono.rot), s = Math.sin(dono.rot), x = o.x - dono.x, y = o.y - dono.y, v = -x * s + y * c;
  return Math.abs(x * c + y * s) < dono.l / 2 && Math.abs(v) < dono.p / 2 + 60;
}

/**
 * Separa os móveis de um cômodo que ficaram um em cima do outro ou fora dele. O que está bem fica onde está.
 * Muda os próprios objetos. Devolve o que mudou de lugar e o que não coube (esse não sai do lugar).
 */
export function arruma(face, proj, moveis) {
  const { ct, lados, portas, janelas } = vaos(face, proj), donos = moveis.filter(o => o.tipo === 'escrivaninha' || o.tipo === 'pia'), dono = new Map();
  for (const o of moveis) { const k = donos.find(q => acompanha(o, q)); if (k) dono.set(o, k); }
  const grupos = moveis.filter(o => o.tipo !== 'tapete' && !dono.has(o)).map(o => ({ o, junto: moveis.filter(q => dono.get(q) === o) }));
  const cabe = o => cantos(o, 1.5).every(p => dentro(p, ct) && !face.furos.some(f => dentro(p, f))) && !ct.some(p => dentro(p, cantos(o, 1.5)));
  const choca = (a, b) => !convive(a, b) && alturas(a, b) && cruza({ ...a, l: a.l - 2, p: a.p - 2 }, b);
  const leva = (g, n) => { const t = n.rot - g.o.rot, c = Math.cos(t), s = Math.sin(t); return [n, ...g.junto.map(q => ({ ...q, x: n.x + (q.x - g.o.x) * c - (q.y - g.o.y) * s, y: n.y + (q.x - g.o.x) * s + (q.y - g.o.y) * c, rot: q.rot + t }))]; };
  const tenta = ordem => {
    const postos = [], lugar = new Map(), sobra = [], livre = ps => ps.every(p => !postos.some(q => choca(p, q)));
    const parado = ordem.filter(g => { const ps = [g.o, ...g.junto], ok = ps.every(cabe) && livre(ps); if (ok) postos.push(...ps); return !ok; });
    for (const g of parado) {
      const { o } = g, cand = [], poe = (x, y, rot) => { const n = { ...o, x, y, rot: Math.abs(rot) < 1e-6 ? 0 : rot }; cand.push({ n, nota: dist(n, o) + (Math.cos(rot - o.rot) > .99 ? 0 : 60) }); };
      if (MOVEIS[o.tipo].enc) for (const l of lados) {
        const pos = new Set([o.l / 2, l.c - o.l / 2]); for (let s = o.l / 2; s < l.c - o.l / 2; s += 5) pos.add(s);
        if (l.c >= o.l) for (const s of pos) poe(l.a.x + l.u.x * s + l.n.x * o.p / 2, l.a.y + l.u.y * s + l.n.y * o.p / 2, l.rot);
      } else {
        const xs = ct.map(p => p.x), ys = ct.map(p => p.y), m = Math.min(o.l, o.p) / 2;
        for (let x = Math.min(...xs) + m; x < Math.max(...xs); x += 10) for (let y = Math.min(...ys) + m; y < Math.max(...ys); y += 10) for (const r of [0, Math.PI / 2]) poe(x, y, o.rot + r);
      }
      cand.sort((a, b) => a.nota - b.nota);
      const serve = (n, frente) => {
        const ps = leva(g, n); if (!ps.every(cabe) || !livre(ps)) return false;
        if (ps.some(p => portas.some(q => cruza(p, q)) || janelas.some(j => base(p) + p.a > j.peitoril + 2 && base(p) < j.topo && cruza(p, j)))) return false;
        return !frente || !postos.some(q => cruza(diante(n, 35), q));
      };
      const bom = cand.find(k => serve(k.n, true)) || cand.find(k => serve(k.n, false));
      if (bom) { const ps = leva(g, bom.n); postos.push(...ps); lugar.set(g, ps); } else sobra.push(g);
    }
    return { lugar, sobra };
  };
  // primeiro os maiores; se algo não couber, tenta de novo começando por ele
  const area = g => g.o.l * g.o.p + g.junto.length * 4000; let ordem = grupos.sort((a, b) => area(b) - area(a)), melhor = tenta(ordem);
  for (let i = 0; i < 4 && melhor.sobra.length; i++) { ordem = [...melhor.sobra, ...ordem.filter(g => !melhor.sobra.includes(g))]; const r = tenta(ordem); if (r.sobra.length < melhor.sobra.length) melhor = r; else break; }
  for (const [g, ps] of melhor.lugar) [g.o, ...g.junto].forEach((o, i) => Object.assign(o, { x: ps[i].x, y: ps[i].y, rot: ps[i].rot }));
  return { mudou: [...melhor.lugar.keys()].map(g => g.o), sobra: melhor.sobra.map(g => g.o) };
}

/**
 * face: cômodo de achaComodos; proj: projeto. Devolve os móveis que couberam.
 */
export function mobilia(face, proj, modelo) {
  const { ct, lados, portas, janelas } = vaos(face, proj);

  const postos = [], ref = {};
  const cabe = (o, frente, solto, aperto, folga = 0) => {
    const q = cantos(o, .5);
    if (q.some(p => !dentro(p, ct) || face.furos.some(f => dentro(p, f))) || ct.some(p => dentro(p, q))) return false;
    if (o.tipo === 'cadesc' && postos.some(p => !p.solto && cruza(o, p.o))) return false;
    if (solto) return !portas.some(p => o.tipo !== 'tapete' && cruza(o, p));
    const y = MOVEIS[o.tipo].y || 0;
    if (!aperto && portas.some(p => cruza(o, p))) return false;
    if (janelas.some(j => y + o.a > j.peitoril + 2 && y < j.topo && cruza(o, j))) return false;
    const z = frente ? diante(o, frente) : null;
    const h = folga ? { ...o, l: o.l + 2 * folga, p: o.p + 2 * folga } : o;
    return !postos.some(p => !p.solto && (cruza(h, p.o) || (p.z && cruza(o, p.z)) || (z && cruza(z, p.o)))) && (!z || cantos(z, 1).every(p => dentro(p, ct)));
  };
  const longe = o => portas.length ? Math.min(...portas.map(p => dist(p, o))) : 0;

  for (const it of AMBIENTES[modelo].itens) {
    const r = it.ref && ref[it.ref]; if (it.ref && !r) continue;
    for (const op of it.t) {
      const [tipo, larg] = Array.isArray(op) ? op : [op], cand = [];
      const novo = (x, y, rot) => ({ ...novoMovel(tipo, x, y), rot: Math.abs(rot) < 1e-6 ? 0 : rot, ...(larg ? { l: larg } : {}) });
      const poe = (o, nota) => cand.push({ o, nota: nota - (tipo === 'pia' && janelas.some(j => cruza(o, j)) ? 200 : 0) }); // a pia fica fora da janela, para caber o espelho
      const m = novo(0, 0, 0);
      if (tipo === 'box' && larg) m.p = larg;
      if (it.onde === 'acima') { const d = dir(r), k = (m.p - r.p) / 2, o = { ...m, x: r.x + d.x * k, y: r.y + d.y * k, rot: r.rot }; if (!janelas.some(j => cruza(o, j))) postos.push({ o, solto: 1 }); break; }
      if (it.onde === 'diante') { const d = dir(r), k = r.p / 2 + it.vao + m.p / 2; poe({ ...m, x: r.x + d.x * k, y: r.y + d.y * k, rot: tipo === 'cadesc' ? r.rot + Math.PI : r.rot }, 0); }
      else if (it.onde === 'lado') {
        const c = Math.cos(r.rot), s = Math.sin(r.rot), k = (r.l + m.l) / 2 + 3, v = (m.p - r.p) / 2;
        for (const q of [-1, 1]) poe({ ...m, x: r.x + c * q * k - s * v, y: r.y + s * q * k + c * v, rot: r.rot }, -q);
      } else if (it.onde === 'livre') {
        const xs = ct.map(p => p.x), ys = ct.map(p => p.y);
        for (let x = Math.min(...xs); x <= Math.max(...xs); x += 10) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 10) for (const rot of [0, Math.PI / 2]) {
          const o = { ...m, x, y, rot };
          if (!dentro(o, ct)) continue;
          poe(o, -dist(o, face.centro));
        }
      } else for (const l of lados) {
        if (l.c < m.l) continue;
        const pos = new Set([m.l / 2, l.c - m.l / 2, l.c / 2]);
        for (let s = m.l / 2; s < l.c - m.l / 2; s += 5) pos.add(s);
        if (r) for (const q of [-1, 1]) pos.add((r.x - l.a.x) * l.u.x + (r.y - l.a.y) * l.u.y + q * (r.l + m.l) / 2);
        for (const s of pos) {
          if (s < m.l / 2 - .01 || s > l.c - m.l / 2 + .01) continue;
          const o = { ...m, x: l.a.x + l.u.x * s + l.n.x * m.p / 2, y: l.a.y + l.u.y * s + l.n.y * m.p / 2, rot: Math.abs(l.rot) < 1e-6 ? 0 : l.rot };
          const canto = Math.min(s - m.l / 2, l.c - m.l / 2 - s), d = longe(o);
          if (it.onde === 'centro') poe(o, d * .4 - Math.abs(s - l.c / 2));
          else if (it.onde === 'junto') poe(o, (Math.cos(o.rot - r.rot) > .9 ? 80 : 0) - dist(o, r) + Math.min(d, 100) * .1);
          else if (it.onde === 'oposto') { if (Math.cos(o.rot - r.rot) < -.7) poe(o, -Math.abs((o.x - r.x) * Math.cos(r.rot) + (o.y - r.y) * Math.sin(r.rot))); }
          else poe(o, d * .3 - canto * (it.onde === 'canto' ? 1 : .3));
        }
      }
      // móvel no meio do cômodo deixa passagem dos lados (ou encosta de vez na parede)
      const passa = o => it.onde !== 'livre' || it.aperto || !postos.some(p => !p.solto && cruza({ ...o, l: o.l + 90, p: o.p + 90 }, p.o)) && !portas.some(p => cruza({ ...o, l: o.l + 50, p: o.p + 50 }, p));
      const bom = cand.sort((a, b) => b.nota - a.nota).find(k => cabe(k.o, it.frente, it.solto || tipo === 'cadesc', it.aperto, /canto|centro|parede/.test(it.onde) ? 8 : 0) && passa(k.o));
      if (!bom) continue;
      postos.push({ o: bom.o, solto: it.solto, z: it.frente ? diante(bom.o, it.frente) : null });
      if (it.id) ref[it.id] = bom.o;
      break;
    }
  }
  return postos.map(p => p.o);
}
