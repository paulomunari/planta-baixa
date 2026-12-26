// Mobilia um cômodo a partir de um modelo, respeitando paredes, portas e janelas. Sem DOM.
import { areaSinal, dentro, dist, projeta } from './geo.js';
import { LAJE } from './andares.js';
import { degraus, medidas, subida } from './escada.js';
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

/** O segmento passa por dentro da caixa de meia largura l e meia profundidade p, centrada na origem? Encostar na borda não conta. */
function corta(a, b, l, p) {
  let t0 = 0, t1 = 1;
  for (const [o, d, m] of [[a.x, b.x - a.x, l], [a.y, b.y - a.y, p]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(o) >= m) return false; continue; }
    const q = (-m - o) / d, r = (m - o) / d; t0 = Math.max(t0, Math.min(q, r)); t1 = Math.min(t1, Math.max(q, r));
  }
  return t1 - t0 > 1e-9;
}
/** O retângulo girado, com `folga` cm a mais de cada lado, pisa no polígono? Serve para polígono côncavo e em qualquer ângulo. */
export function pisa(o, pts, folga = 0) {
  const c = Math.cos(o.rot), s = Math.sin(o.rot), l = o.l / 2 + folga, p = o.p / 2 + folga;
  const q = pts.map(k => ({ x: (k.x - o.x) * c + (k.y - o.y) * s, y: (k.y - o.y) * c - (k.x - o.x) * s }));
  return q.some((a, i) => corta(a, q[(i + 1) % q.length], l, p)) || dentro({ x: 0, y: 0 }, q);
}
const lado = (a, b, c = dist(a, b)) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, l: c, p: .01, rot: Math.atan2(b.y - a.y, b.x - a.x) });
/** Só os obstáculos que entram no cômodo, com um círculo em volta para descartar rápido o que está longe. */
const noComodo = (lista, ct) => lista.filter(pts => pts.length > 2 && (pts.some(p => dentro(p, ct)) || ct.some((a, i) => pisa(lado(a, ct[(i + 1) % ct.length]), pts)))).map(pts => {
  const x = pts.reduce((t, p) => t + p.x, 0) / pts.length, y = pts.reduce((t, p) => t + p.y, 0) / pts.length;
  return { pts, x, y, r: Math.max(...pts.map(p => Math.hypot(p.x - x, p.y - y))) };
});
/** Móvel novo guarda 1 cm do obstáculo; o que já estava encostado, sem pisar nele, pode ficar. */
const FOLGA = 1, ENCOSTA = -.5;
const pisaAlgum = (o, obs, folga) => obs.some(k => Math.hypot(o.x - k.x, o.y - k.y) < k.r + Math.hypot(o.l, o.p) / 2 + 2 && pisa(o, k.pts, folga));
/** Posições ao longo de um lado do cômodo que deixam o móvel rente a um obstáculo. */
const rentes = (l, larg, obs) => obs.flatMap(k => k.pts.flatMap(p => { const s = (p.x - l.a.x) * l.u.x + (p.y - l.a.y) * l.u.y, d = larg / 2 + FOLGA + .1; return [s - d, s + d]; })).filter(s => s >= larg / 2 && s <= l.c - larg / 2);

/**
 * Área livre para entrar na escada ('pe') ou sair dela no piso de cima ('topo'), e na frente da porta do elevador: polígono de `prof` cm.
 * Só pelo contorno não dá para saber de que lado fica o pé. Quem chama mobilia() ou arruma() passa esta área como mais um obstáculo:
 *   no andar de onde a escada sai: [contorno(e, alt), livreEscada(e, alt)]; no de cima: [vao(e, alt), livreEscada(e, alt, 'topo')].
 */
export function livreEscada(e, altura, ponta = 'pe', prof = 80) {
  const c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0); let a, u, larg;
  if (e.tipo === 'elevador') { const m = medidas(e, altura); u = { x: -s, y: c }; a = { x: e.x + u.x * m.p / 2, y: e.y + u.y * m.p / 2 }; larg = m.l; }
  else {
    const l = subida(e, altura), [de, para] = ponta === 'topo' ? [l.at(-2), l.at(-1)] : [l[1], l[0]], d = Math.hypot(para.x - de.x, para.y - de.y);
    u = { x: (para.x - de.x) / d, y: (para.y - de.y) / d }; a = ponta === 'topo' ? de : para; larg = degraus(e, altura)[0].l;
  }
  return cantos({ x: a.x + u.x * prof / 2, y: a.y + u.y * prof / 2, l: larg, p: prof, rot: Math.atan2(-u.x, u.y) });
}

/** Retângulo de uma abertura na planta, com `d` cm a mais de cada lado da parede. */
const naParede = (o, w, d) => { const c = dist(w.a, w.b) || 1, k = o.t / c; return { x: w.a.x + (w.b.x - w.a.x) * k, y: w.a.y + (w.b.y - w.a.y) * k, l: o.larg, p: w.esp + 2 * d, rot: Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) }; };
/**
 * Alturas [de, até] em que a escada passa na frente de uma abertura, contadas do piso do andar de onde ela sai. Vazio quando não passa.
 * O elevador ocupa a parede inteira, menos do lado da porta dele.
 */
export function faixasEscada(o, w, e, altura) {
  const r = naParede(o, w, 20), m = medidas(e, altura); if (Math.hypot(r.x - e.x, r.y - e.y) > (Math.hypot(r.l, r.p) + Math.hypot(m.l, m.p)) / 2) return [];
  if (e.tipo === 'elevador') {
    const frente = (r.y - e.y) * Math.cos(e.rot || 0) - (r.x - e.x) * Math.sin(e.rot || 0);
    return frente < m.p / 2 && cruza(r, { x: e.x, y: e.y, l: m.l, p: m.p, rot: e.rot || 0 }) ? [[0, Infinity]] : [];
  }
  const ds = degraus(e, altura), esp = altura / (ds.length + 1);
  return ds.filter(d => cruza(r, d)).map(d => [Math.max(0, d.topo - esp - 14), d.topo]); // a mesma espessura do desenho em 3D
}
/** A escada corta a abertura? */
export const tapada = (o, faixas) => faixas.some(([y0, y1]) => y0 < o.peitoril + o.alt && y1 > o.peitoril);
/** Altura e peitoril mais parecidos com os da janela que escapam da escada, ou null. Acima de um degrau, sobra peitoril de 90 cm. */
export function livraJanela(o, faixas, peDireito) {
  const serve = (p, alt) => p + alt <= peDireito - 10 && faixas.every(([y0, y1]) => y0 >= p + alt || y1 + 90 <= p);
  for (const alt of [o.alt, 100, 85, 60, 40]) {
    if (alt > o.alt) continue;
    const l = []; for (let p = 10; p + alt <= peDireito - 10; p += 5) if (serve(p, alt)) l.push(p);
    if (l.length) return { alt, peitoril: l.sort((a, b) => Math.abs(a - o.peitoril) - Math.abs(b - o.peitoril))[0] };
  }
  return null;
}
/** Alturas em que as escadas do andar i, e os elevadores que chegam nele, passam na frente de uma abertura. */
export function faixasNo(obra, i, o) {
  const w = obra.andares[i].paredes.find(p => p.id === o.parede); if (!w) return [];
  return obra.andares.slice(0, i + 1).flatMap((a, j) => (a.escadas || []).filter(e => j === i || e.tipo === 'elevador').flatMap(e => faixasEscada(o, w, e, a.peDireito + LAJE)));
}
/** Muda a altura das janelas do andar i que uma escada corta, para não haver degrau nem patamar no meio do vidro. Devolve quantas mudou. */
export function acertaJanelas(obra, i) {
  let n = 0;
  for (const o of obra.andares[i].aberturas) {
    if (o.tipo !== 'janela') continue; const f = faixasNo(obra, i, o); if (!tapada(o, f)) continue;
    const q = livraJanela(o, f, obra.andares[i].peDireito); if (q) { Object.assign(o, q); n++; }
  }
  return n;
}
/** O móvel atrapalha uma abertura? 'porta': fica no giro da folha ou na passagem. 'janela': tampa o vidro. O box pode ter a janela dentro dele. */
export function atrapalha(m, o, w) {
  const y = MOVEIS[m.tipo].y || 0, q = { ...m, l: Math.max(1, m.l - 4), p: Math.max(1, m.p - 4) }; if (m.tipo === 'tapete' || o.tipo === 'portao') return null;
  if (o.peitoril) return m.tipo !== 'box' && y + m.a > o.peitoril + 2 && y < o.peitoril + o.alt && cruza(naParede(o, w, 10), q) ? 'janela' : null;
  if (y >= o.alt) return null;
  if (cruza(naParede(o, w, 30), q)) return 'porta';
  if (o.tipo !== 'porta') return null;
  const r = naParede(o, w, 0), s = o.lado < 0 ? -1 : 1, k = (w.esp + o.larg) / 2;
  return cruza({ x: r.x - Math.sin(r.rot) * s * k, y: r.y + Math.cos(r.rot) * s * k, l: o.larg, p: o.larg, rot: r.rot }, q) ? 'porta' : null;
}

const ladosDe = ct => ct.map((a, i) => {
  const b = ct[(i + 1) % ct.length], c = dist(a, b), u = { x: (b.x - a.x) / c, y: (b.y - a.y) / c };
  return { a, c, u, n: { x: -u.y, y: u.x }, rot: Math.atan2(u.y, u.x) };
});
/** Lados do cômodo e o espaço que portas e janelas pedem livre. */
function vaos(face, proj) {
  const ct = face.contorno, lados = ladosDe(ct);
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
 * obstaculos: polígonos [{ x, y }...] em que nada pode ficar, nem tapete (ver livreEscada). Com eles, se faltar parede, o móvel pode
 * encostar na lateral do obstáculo ou ficar solto, e o que estava bem pode sair do lugar para caber mais um.
 */
export function arruma(face, proj, moveis, obstaculos = []) {
  const obs = noComodo(obstaculos, face.contorno), { ct, lados, portas, janelas } = vaos(face, proj), donos = moveis.filter(o => o.tipo === 'escrivaninha' || o.tipo === 'pia'), dono = new Map();
  for (const o of moveis) { const k = donos.find(q => acompanha(o, q)); if (k) dono.set(o, k); }
  const grupos = moveis.filter(o => (o.tipo !== 'tapete' || pisaAlgum(o, obs, ENCOSTA)) && !dono.has(o)).map(o => ({ o, junto: moveis.filter(q => dono.get(q) === o) }));
  const cabe = o => cantos(o, 1.5).every(p => dentro(p, ct) && !face.furos.some(f => dentro(p, f))) && !ct.some(p => dentro(p, cantos(o, 1.5)));
  const choca = (a, b) => !convive(a, b) && alturas(a, b) && cruza({ ...a, l: a.l - 2, p: a.p - 2 }, b);
  const leva = (g, n) => { const t = n.rot - g.o.rot, c = Math.cos(t), s = Math.sin(t); return [n, ...g.junto.map(q => ({ ...q, x: n.x + (q.x - g.o.x) * c - (q.y - g.o.y) * s, y: n.y + (q.x - g.o.x) * s + (q.y - g.o.y) * c, rot: q.rot + t }))]; };
  const fundos = obs.flatMap(k => ladosDe(areaSinal(k.pts) > 0 ? [...k.pts].reverse() : k.pts));
  const naCaixa = (o, rots, poe) => {
    const xs = ct.map(p => p.x), ys = ct.map(p => p.y), m = Math.min(o.l, o.p) / 2;
    for (let x = Math.min(...xs) + m; x < Math.max(...xs); x += 10) for (let y = Math.min(...ys) + m; y < Math.max(...ys); y += 10) for (const r of rots) poe(x, y, r);
  };
  // posições possíveis de um móvel, das mais perto para as mais longe; o que não depende dos outros móveis é conferido uma vez só
  const listas = new Map(), opcoes = g => {
    if (listas.has(g)) return listas.get(g);
    const { o } = g, lista = faz => { let r; return () => {
      if (r) return r; r = [];
      faz((x, y, rot) => { const n = { ...o, x, y, rot: Math.abs(rot) < 1e-6 ? 0 : rot }; r.push({ g, n, nota: dist(n, o) + (Math.cos(rot - o.rot) > .99 ? 0 : 60) }); });
      return r.sort((a, b) => a.nota - b.nota);
    }; };
    const r = [lista(poe => {
      if (!MOVEIS[o.tipo].enc) return naCaixa(o, [o.rot, o.rot + Math.PI / 2], poe);
      for (const l of lados) {
        const pos = new Set([o.l / 2, l.c - o.l / 2, ...rentes(l, o.l, obs)]); for (let s = o.l / 2; s < l.c - o.l / 2; s += 5) pos.add(s);
        if (l.c >= o.l) for (const s of pos) poe(l.a.x + l.u.x * s + l.n.x * o.p / 2, l.a.y + l.u.y * s + l.n.y * o.p / 2, l.rot);
      }
    })];
    if (obs.length && MOVEIS[o.tipo].enc && !base(o)) r.push( // sem parede que sirva: nas costas do obstáculo e, por último, solto no cômodo
      lista(poe => { const k = o.p / 2 + FOLGA + .1; for (const l of fundos) for (let s = o.l / 2; s <= l.c - o.l / 2; s += 5) poe(l.a.x + l.u.x * s + l.n.x * k, l.a.y + l.u.y * s + l.n.y * k, l.rot); }),
      lista(poe => naCaixa(o, [0, 1, 2, 3].map(k => o.rot + k * Math.PI / 2), poe)));
    listas.set(g, r); return r;
  };
  const vale = k => k.ok ??= (k.ps = leva(k.g, k.n)).every(cabe) && !k.ps.some(p => pisaAlgum(p, obs, FOLGA))
    && (k.n.tipo === 'tapete' || !k.ps.some(p => portas.some(q => cruza(p, q)) || janelas.some(j => base(p) + p.a > j.peitoril + 2 && base(p) < j.topo && cruza(p, j))));
  const tenta = (ordem, solta) => {
    const postos = [], lugar = new Map(), sobra = [], livre = ps => ps.every(p => !postos.some(q => choca(p, q) || obs.length && choca(q, p)));
    const estaBem = g => { const ps = [g.o, ...g.junto], ok = ps.every(p => cabe(p) && !pisaAlgum(p, obs, ENCOSTA)) && livre(ps); if (ok) postos.push(...ps); return ok; };
    const serve = (k, frente) => vale(k) && livre(k.ps) && (!frente || !postos.some(q => cruza(diante(k.n, 35), q)));
    const parado = solta ? ordem : ordem.filter(g => !estaBem(g));
    for (const g of parado) {
      if (solta && estaBem(g)) continue;
      const bom = opcoes(g).reduce((b, faz) => { if (b) return b; const cand = faz(); return cand.find(k => serve(k, true)) || cand.find(k => serve(k, false)); }, null);
      if (bom) { const { ps } = bom; if (g.o.tipo !== 'tapete') postos.push(...ps); lugar.set(g, ps); } else sobra.push(g);
    }
    return { lugar, sobra };
  };
  // primeiro os maiores; se algo não couber, tenta de novo começando por ele
  const area = g => g.o.l * g.o.p + g.junto.length * 4000; let ordem = grupos.sort((a, b) => area(b) - area(a)), melhor = tenta(ordem);
  for (let i = 0; i < 4 && melhor.sobra.length; i++) { ordem = [...melhor.sobra, ...ordem.filter(g => !melhor.sobra.includes(g))]; const r = tenta(ordem); if (r.sobra.length < melhor.sobra.length) melhor = r; else break; }
  if (obs.length && melhor.sobra.length) { // última chance: o que não coube escolhe primeiro, e os outros também podem sair do lugar
    const pecas = r => r.sobra.reduce((t, g) => t + 1 + g.junto.length, 0), troca = r => { if (pecas(r) < pecas(melhor)) melhor = r; };
    for (const sobra of [melhor.sobra, []]) troca(tenta([...sobra, ...grupos.filter(g => !sobra.includes(g))], true));
    // e, se a mesa só não cabe por causa da cadeira, cada uma procura o seu lugar
    const sos = g => g.junto.filter(q => q.tipo === 'cadesc');
    if (melhor.sobra.some(g => sos(g).length)) troca(tenta(grupos.flatMap(g => melhor.sobra.includes(g) ? [{ o: g.o, junto: g.junto.filter(q => q.tipo !== 'cadesc') }, ...sos(g).map(o => ({ o, junto: [] }))] : [g]), true));
  }
  for (const [g, ps] of melhor.lugar) [g.o, ...g.junto].forEach((o, i) => Object.assign(o, { x: ps[i].x, y: ps[i].y, rot: ps[i].rot }));
  return { mudou: [...melhor.lugar.keys()].map(g => g.o), sobra: melhor.sobra.flatMap(g => obs.length ? [g.o, ...g.junto] : [g.o]) };
}

/**
 * face: cômodo de achaComodos; proj: projeto. Devolve os móveis que couberam.
 * obstaculos: polígonos [{ x, y }...] em que nada pode ficar, nem tapete (ver livreEscada).
 */
export function mobilia(face, proj, modelo, obstaculos = []) {
  const obs = noComodo(obstaculos, face.contorno), vs = vaos(face, proj), itens = AMBIENTES[modelo].itens;
  const soltos = new Map(); let melhor = distribui(face, vs, itens, obs, soltos);
  // com obstáculo e móvel faltando, experimenta o móvel principal em cada parede e só troca se couber bem mais
  if (obs.length && itens[0].onde !== 'livre') for (let i = 0; i < vs.lados.length && melhor.postos.length < itens.length; i++) {
    const r = distribui(face, vs, itens, obs, soltos, i); if (r.nota > melhor.nota + .4) melhor = r;
  }
  return melhor.postos.map(p => p.o);
}
/** Uma distribuição dos móveis. soltos: posições no meio do cômodo já conferidas, para não repetir a cada parede. parede: índice do lado obrigatório para o primeiro móvel. nota: o que coube, com mais peso para os primeiros da lista. */
function distribui(face, { ct, lados, portas, janelas }, itens, obs, soltos, parede) {
  const postos = [], ref = {}; let nota = 0;
  const cabe = (o, frente, solto, aperto, folga = 0) => {
    const q = cantos(o, .5);
    if (q.some(p => !dentro(p, ct) || face.furos.some(f => dentro(p, f))) || ct.some(p => dentro(p, q))) return false;
    if (obs.length && (pisaAlgum(o, obs, FOLGA) || frente && pisaAlgum(diante(o, frente), obs, 0))) return false;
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

  for (const [ordem, it] of itens.entries()) {
    const r = it.ref && ref[it.ref]; if (it.ref && !r) continue;
    for (const op of it.t) {
      const [tipo, larg] = Array.isArray(op) ? op : [op], cand = [];
      const novo = (x, y, rot) => ({ ...novoMovel(tipo, x, y), rot: Math.abs(rot) < 1e-6 ? 0 : rot, ...(larg ? { l: larg } : {}) });
      const poe = (o, nota) => cand.push({ o, nota: nota - (/^(pia|fogao)$/.test(tipo) && janelas.some(j => cruza(o, j)) ? 200 : 0) }); // a pia fica fora da janela, para caber o espelho, e o fogão, para o vento não apagar a chama
      const m = novo(0, 0, 0);
      if (tipo === 'box' && larg) m.p = larg;
      if (it.onde === 'acima') { const d = dir(r), k = (m.p - r.p) / 2, o = { ...m, x: r.x + d.x * k, y: r.y + d.y * k, rot: r.rot }; if (pisaAlgum(o, obs, FOLGA)) continue; if (!janelas.some(j => cruza(o, j))) { postos.push({ o, solto: 1 }); nota += 1 / (1 + ordem * .15); } break; }
      if (it.onde === 'diante') { const d = dir(r), k = r.p / 2 + it.vao + m.p / 2; poe({ ...m, x: r.x + d.x * k, y: r.y + d.y * k, rot: tipo === 'cadesc' ? r.rot + Math.PI : r.rot }, 0);
        // com obstáculo, também desliza para os lados, sem sair da frente do móvel
        if (obs.length) for (let q = 10; q <= Math.min(80, r.l / 2 - (tipo === 'cadesc' ? m.l / 2 : 0)); q += 10) for (const z of [-q, q]) poe({ ...m, x: r.x + d.x * k + d.y * z, y: r.y + d.y * k - d.x * z, rot: tipo === 'cadesc' ? r.rot + Math.PI : r.rot }, -q);
      }
      else if (it.onde === 'lado') {
        const c = Math.cos(r.rot), s = Math.sin(r.rot), k = (r.l + m.l) / 2 + 3, v = (m.p - r.p) / 2;
        for (const q of [-1, 1]) poe({ ...m, x: r.x + c * q * k - s * v, y: r.y + s * q * k + c * v, rot: r.rot }, -q);
      } else if (it.onde === 'livre') {
        const xs = ct.map(p => p.x), ys = ct.map(p => p.y), chave = tipo + larg, ja = soltos.get(chave);
        if (ja) cand.push(...ja); else for (let x = Math.min(...xs); x <= Math.max(...xs); x += 10) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 10) for (const rot of [0, Math.PI / 2]) {
          const o = { ...m, x, y, rot };
          if (!dentro(o, ct) || obs.length && (pisaAlgum(o, obs, FOLGA) || cantos(o, .5).some(p => !dentro(p, ct)) || !it.aperto && portas.some(p => cruza(o, p)))) continue;
          poe(o, -dist(o, face.centro));
        }
        if (obs.length && !ja) soltos.set(chave, [...cand]);
      } else for (const l of lados) {
        if (l.c < m.l || !ordem && parede !== undefined && l !== lados[parede]) continue;
        const pos = new Set([m.l / 2, l.c - m.l / 2, l.c / 2, ...rentes(l, m.l, obs)]);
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
      postos.push({ o: bom.o, solto: it.solto, z: it.frente ? diante(bom.o, it.frente) : null }); nota += 1 / (1 + ordem * .15);
      if (it.id) ref[it.id] = bom.o;
      break;
    }
  }
  return { postos, nota };
}
