import { LOC, f as fr, t as tr } from './i18n.js';
import { evento } from './pagina.js';
import { CFG, PRECOS, achaComodos, calcula, custos, dentro, dist, juntaVizinho, ladoMovel, medidasRetangulo, metaDe, pousa, projeta, semComodo, separa, trechosLivres, areaSinal } from './geo.js';
import { CATS, MOVEIS, novoMovel } from './moveis.js';
import { CLARO, ESCURO, PISOS, caixaDe, desenha, desenhaMovel, m, pontoDe } from './desenho.js';
import { calibra, dadosDe, guarda, imagemDe, leImagem, recupera } from './fundo.js';
import { codifica, decodifica } from './link.js';
import { FRENTES, MUROS, caixaCasa, calculaExterno, fundacao, jardim, novoTerreno, partes, poeRecuos, recuos } from './terreno.js';
import { calculaInstalacoes } from './instalacoes.js';
import { AMBIENTES, acompanha, arruma, atravessa, batem, mobilia } from './mobilia.js';
import { ABERTURAS, COMUNS, MODELOS, confere, novoId } from './projeto.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const svg = i => `<svg><use href="#i-${i}"/></svg>`;
const celular = () => innerWidth <= 820;
const lePonto = t => parseFloat(String(t).replace(',', '.'));
const CHAVE = 'planta.projeto';

const tela = $('#planta'), g = tela.getContext('2d');
let proj, faces, ult, hist = [], fut = [];
let sel = null, ferr = 'sel', aba = 'moveis', cotas = true, tipoAb = { porta: 'porta', janela: 'janela' }, tipoMovel = null;
let vis = { x: 0, y: 0, z: .8 }, op = null, rasc = null, fant = null, abFant = null, alvo = null, digita = '', espaco = false, busca = '';
const ponteiros = new Map();
let somando = false, copiado = [], ultP = null; // seleção de vários móveis
let visita = false; // planta aberta por um link: só é guardada se a pessoa pedir

/* ---------- estado ---------- */
const acha = s => s && (s.k === 'varios' ? (l => l.length ? l : null)(proj.moveis.filter(o => s.ids.includes(o.id))) : s.k === 'fundo' ? proj.fundo : s.k === 'terreno' ? proj.terreno : { parede: proj.paredes, abertura: proj.aberturas, movel: proj.moveis, comodo: proj.comodos }[s.k].find(o => o.id === s.id));

function recalcula() { faces = achaComodos(proj.paredes); }

/** Mantém um registro de nome e piso para cada cômodo fechado. */
function sincroniza() {
  recalcula();
  const usados = new Set();
  for (const c of faces.comodos) {
    let r = metaDe(c, proj.comodos.filter(x => !usados.has(x.id)));
    if (!r) {
      let n = 1; while (proj.comodos.some(x => x.nome === 'Cômodo ' + n)) n++;
      r = { id: novoId(), nome: 'Cômodo ' + n, piso: 'claro', azulejo: false }; proj.comodos.push(r);
    }
    usados.add(r.id); r.x = Math.round(c.centro.x); r.y = Math.round(c.centro.y);
  }
  proj.comodos = proj.comodos.filter(r => usados.has(r.id));
  const vivos = new Set(proj.paredes.map(w => w.id));
  proj.aberturas = proj.aberturas.filter(o => vivos.has(o.parede));
  for (const o of proj.aberturas) { const w = proj.paredes.find(p => p.id === o.parede), c = dist(w.a, w.b); o.t = Math.max(Math.min(o.larg / 2, c / 2), Math.min(c - Math.min(o.larg / 2, c / 2), o.t)); }
}

function grava() {
  sincroniza();
  const n = JSON.stringify(proj);
  if (n !== ult) { hist.push(ult); if (hist.length > 100) hist.shift(); fut = []; ult = n; salva(); }
  atualiza();
}
function salva() { if (visita) return; try { localStorage.setItem(CHAVE, ult); } catch { avisa('Não consegui salvar neste navegador. Use “Salvar arquivo” no menu.'); } }
function restaura(txt) { proj = JSON.parse(txt); recalcula(); if (sel && !acha(sel)) sel = null; }
function volta(de, para) { if (!de.length) return; para.push(ult); ult = de.pop(); cancela(); restaura(ult); salva(); atualiza(); }
function carrega(p, historico = true) {
  cancela();
  if (historico && ult) { hist.push(ult); fut = []; } else { hist = []; fut = []; }
  proj = p; sel = null; sincroniza(); ult = JSON.stringify(proj); salva(); enquadra(); atualiza();
}
function cancela() { op = null; rasc = null; digita = ''; alvo = null; abFant = null; fant = null; }

/* ---------- vista ---------- */
const P = e => { const r = tela.getBoundingClientRect(); return { sx: e.clientX - r.left, sy: e.clientY - r.top }; };
const mundo = (sx, sy) => ({ x: (sx - tela.clientWidth / 2) / vis.z + vis.x, y: (sy - tela.clientHeight / 2) / vis.z + vis.y });
function aproxima(k, sx = tela.clientWidth / 2, sy = tela.clientHeight / 2) {
  const a = mundo(sx, sy); vis.z = Math.max(.08, Math.min(6, vis.z * k)); const b = mundo(sx, sy);
  vis.x += a.x - b.x; vis.y += a.y - b.y; pinta();
}
/** Caixa da planta, contando a imagem de fundo. */
function caixaTudo() {
  const c = caixaDe(proj, faces), f = proj.fundo, i = f && imagemDe(f.id); if (!i) return c;
  const r = Math.abs(Math.cos(f.rot)), s = Math.abs(Math.sin(f.rot)), l = (i.naturalWidth * r + i.naturalHeight * s) * f.esc / 2, a = (i.naturalWidth * s + i.naturalHeight * r) * f.esc / 2;
  return { x0: Math.min(f.x - l, c?.x0 ?? 1e9), x1: Math.max(f.x + l, c?.x1 ?? -1e9), y0: Math.min(f.y - a, c?.y0 ?? 1e9), y1: Math.max(f.y + a, c?.y1 ?? -1e9) };
}
function enquadra() {
  const c = caixaTudo(), l = tela.clientWidth, a = tela.clientHeight;
  if (!c) vis = { x: 0, y: 0, z: celular() ? .5 : .9 };
  else { const b = celular() ? 48 : 70; vis = { x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2, z: Math.max(.08, Math.min(2.2, (l - 2 * b) / (c.x1 - c.x0 || 1), (a - 2 * b) / (c.y1 - c.y0 || 1))) }; }
  pinta();
}

/** O móvel está em cima de outro? Tapete, cadeira e o que fica em altura diferente não contam. */
const emCima = o => o && proj.moveis.find(q => batem(o, q));
/** Nomes dos móveis, sem repetir. */
const nomesDe = l => [...new Set(l.map(o => MOVEIS[o.tipo].n))].join(', ');
const doComodo = c => proj.moveis.filter(o => dentro(o, c.eixo) && !c.furosEixo.some(f => dentro(o, f)));
const foraDoLugar = () => new Set([...proj.moveis.filter(emCima), ...faces.comodos.flatMap(c => doComodo(c).filter(o => atravessa(o, c)))].map(o => o.id));
function arrumaComodo(r) {
  const c = faceDe(r); if (!c) return; const { mudou, sobra } = arruma(c, proj, doComodo(c)); if (sobra.length) proj.moveis = proj.moveis.filter(o => !sobra.includes(o)); grava();
  avisa(sobra.length ? `Não coube e saiu da planta: ${nomesDe(sobra)}. Use Desfazer para voltar.` : mudou.length ? 'Móveis arrumados. Use Desfazer se preferir como estava.' : 'Os móveis já estão no lugar.');
}
/** Depois de mexer numa parede: nos cômodos que mudaram de tamanho, separa o que ficou um em cima do outro ou para fora. */
function arrumaMudados() {
  sincroniza(); const antes = JSON.parse(ult), fa = achaComodos(antes.paredes), era = new Map(), forma = c => JSON.stringify(c.contorno.map(p => [Math.round(p.x), Math.round(p.y)]).sort((a, b) => a[0] - b[0] || a[1] - b[1])), velho = new Map(), sobra = [];
  for (const c of fa.comodos) { const r = metaDe(c, antes.comodos); if (!r) continue; velho.set(r.id, forma(c)); for (const o of antes.moveis) if (dentro(o, c.eixo) && !c.furosEixo.some(f => dentro(o, f))) era.set(o.id, r.id); }
  const vivos = new Set(proj.comodos.map(r => r.id));
  for (const c of faces.comodos) {
    const r = metaDe(c, proj.comodos); if (!r || !velho.has(r.id) || velho.get(r.id) === forma(c)) continue;
    const agora = new Set(doComodo(c)), meus = proj.moveis.filter(o => vivos.has(era.get(o.id)) ? era.get(o.id) === r.id : agora.has(o));
    sobra.push(...arruma(c, proj, meus).sobra);
  }
  if (sobra.length) avisa(`Sem espaço para: ${nomesDe(sobra)}. Use Desfazer, ou Arrumar móveis para tirar o que não cabe.`);
}
let pedido = 0;
const pinta = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; pintaJa(); }); };
function pintaJa() {
  const u = Math.min(2, devicePixelRatio || 1), l = Math.round(tela.clientWidth * u), a = Math.round(tela.clientHeight * u);
  if (!l || !a) return;
  if (tela.width !== l || tela.height !== a) { tela.width = l; tela.height = a; }
  const z = vis.z * u, escuro = document.documentElement.dataset.tema === 'escuro', K = escuro ? ESCURO : CLARO;
  const p = abFant ? { ...proj, aberturas: [...proj.aberturas, abFant] } : proj;
  const { S, texto } = desenha(g, p, faces, { z, ox: l / 2 - vis.x * z, oy: a / 2 - vis.y * z, l, a, u }, { cores: K, grade: true, sel: abFant ? { k: 'abertura', id: 'fantasma' } : sel, bate: foraDoLugar(), cotas, fantasma: fant, fundo: proj.fundo && imagemDe(proj.fundo.id) && { f: proj.fundo, img: imagemDe(proj.fundo.id) } });
  g.save();
  const cor = K.sel;
  if (rasc && rasc.k === 'parede' && rasc.b) {
    const q = S(rasc.a), r = S(rasc.b);
    g.globalAlpha = .75; g.strokeStyle = cor; g.lineWidth = 15 * z; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(r.x, r.y); g.stroke(); g.globalAlpha = 1;
    texto(digita ? digita.replace('.', ',') + ' m' : m(dist(rasc.a, rasc.b)) + ' m', (q.x + r.x) / 2, (q.y + r.y) / 2 - 20 * u, 15, cor, 700, 0, K.papel);
  }
  if (rasc && rasc.k === 'comodo' && rasc.b) {
    const q = S(rasc.a), r = S(rasc.b), L = Math.abs(rasc.b.x - rasc.a.x) - 15, A = Math.abs(rasc.b.y - rasc.a.y) - 15;
    g.strokeStyle = cor; g.lineWidth = 15 * z; g.globalAlpha = .75; g.strokeRect(q.x, q.y, r.x - q.x, r.y - q.y); g.globalAlpha = 1;
    if (L > 0 && A > 0) { texto(`${m(L)} × ${m(A)} m`, (q.x + r.x) / 2, (q.y + r.y) / 2 - 9 * u, 15, cor, 700); texto(m(L * A / 100) + ' m²', (q.x + r.x) / 2, (q.y + r.y) / 2 + 11 * u, 13, cor, 600); }
  }
  if (rasc?.k === 'laco') { const q = S(rasc.a), r = S(rasc.b); g.strokeStyle = g.fillStyle = cor; g.lineWidth = 1.5 * u; g.setLineDash([6 * u, 4 * u]); g.strokeRect(q.x, q.y, r.x - q.x, r.y - q.y); g.setLineDash([]); g.globalAlpha = .1; g.fillRect(q.x, q.y, r.x - q.x, r.y - q.y); g.globalAlpha = 1; }
  if (rasc?.k === 'regua') {
    const q = S(rasc.a), r = rasc.b && S(rasc.b); g.strokeStyle = g.fillStyle = cor; g.lineWidth = 2.5 * u;
    if (r) { g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(r.x, r.y); g.stroke(); }
    for (const k of [q, r]) if (k) { g.beginPath(); g.moveTo(k.x - 9 * u, k.y); g.lineTo(k.x + 9 * u, k.y); g.moveTo(k.x, k.y - 9 * u); g.lineTo(k.x, k.y + 9 * u); g.stroke(); g.beginPath(); g.arc(k.x, k.y, 6 * u, 0, 7); g.stroke(); }
  }
  if (op?.t === 'levaC' && op.andou) {
    g.beginPath(); op.eixo.forEach((k, i) => { const q = S(op.move(k)); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }); g.closePath();
    g.fillStyle = op.cabe ? cor + '1f' : '#d0202066'; g.fill(); g.strokeStyle = op.cabe ? cor : '#d02020'; g.lineWidth = 2.5 * u; g.stroke();
    g.setLineDash([5 * u, 5 * u]); g.lineWidth = u;
    for (const r of op.guias) { g.beginPath(); if (r.x != null) { const q = S({ x: r.x, y: 0 }); g.moveTo(q.x, 0); g.lineTo(q.x, a); } else { const q = S({ x: 0, y: r.y }); g.moveTo(0, q.y); g.lineTo(l, q.y); } g.stroke(); }
    g.setLineDash([]);
  }
  const al = alcaLeva();
  if (al) {
    const q = S(al), r = 15 * u; g.fillStyle = cor; g.strokeStyle = '#fff'; g.lineWidth = 2 * u; g.beginPath(); g.arc(q.x, q.y, r, 0, 7); g.fill(); g.stroke();
    g.lineCap = g.lineJoin = 'round'; g.beginPath();
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = 8 * u, s = 3 * u; g.moveTo(q.x, q.y); g.lineTo(q.x + x * k, q.y + y * k); g.moveTo(q.x + x * (k - s) - y * s, q.y + y * (k - s) - x * s); g.lineTo(q.x + x * k, q.y + y * k); g.lineTo(q.x + x * (k - s) + y * s, q.y + y * (k - s) + x * s); }
    g.stroke();
  }
  const w = sel?.k === 'parede' && acha(sel);
  if (w && cotas) { const q = S({ x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 }); texto(m(dist(w.a, w.b)) + ' m', q.x, q.y, 12.5, cor, 700); }
  if (alvo && (ferr === 'parede' || ferr === 'comodo' || op?.t === 'ponta')) {
    const q = S(alvo); g.strokeStyle = cor; g.lineWidth = 2 * u; g.beginPath(); g.arc(q.x, q.y, (alvo.ima ? 8 : 4) * u, 0, 7); g.stroke();
    for (const r of alvo.guias || []) { const s = S(r); g.setLineDash([4 * u, 4 * u]); g.lineWidth = u; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(q.x, q.y); g.stroke(); g.setLineDash([]); }
  }
  g.restore();
}

/* ---------- encaixe ---------- */
const G = 5, arr = v => Math.round(v / G) * G;
function ima(p, base, fora = []) {
  const tol = 12 / vis.z, ws = proj.paredes.filter(w => !fora.includes(w.id)), pts = ws.flatMap(w => [w.a, w.b]);
  if (rasc?.ini) pts.push(rasc.ini);
  const perto = pts.filter(q => dist(q, p) < tol).sort((a, b) => dist(a, p) - dist(b, p))[0];
  if (perto) return { x: perto.x, y: perto.y, ima: true };
  let q = { x: arr(p.x), y: arr(p.y) }; const guias = []; let lx = false, ly = false;
  if (base) {
    const dx = Math.abs(p.x - base.x), dy = Math.abs(p.y - base.y);
    if (dx < tol || dx < dy * .09) { q.x = base.x; lx = true; } else if (dy < tol || dy < dx * .09) { q.y = base.y; ly = true; }
  }
  const px = !lx && pts.filter(k => Math.abs(k.x - p.x) < tol * .6).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  const py = !ly && pts.filter(k => Math.abs(k.y - p.y) < tol * .6).sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0];
  if (px) { q.x = px.x; guias.push(px); } if (py) { q.y = py.y; guias.push(py); }
  for (const w of ws) { const r = projeta(q, w.a, w.b); if (r.d < tol) return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, ima: true, guias }; }
  return { ...q, guias };
}

function poeParede(a, b) {
  const novas = trechosLivres(a, b, proj.paredes).map(s => ({ id: novoId(), ...s, esp: 15 }));
  proj.paredes.push(...novas); return novas.length;
}
function poeComodo(a, b) {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  if (x1 - x0 < 40 || y1 - y0 < 40) return false;
  const c = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  c.forEach((p, i) => poeParede(p, c[(i + 1) % 4])); return true;
}
/** Cria um cômodo ao lado do que já existe e devolve o centro dele. */
function poeAoLado(l, p) {
  const L = l * 100 + 15, A = p * 100 + 15;
  let x = arr(vis.x - L / 2), y = arr(vis.y - A / 2);
  if (proj.paredes.length) { x = Math.max(...proj.paredes.flatMap(w => [w.a.x, w.b.x])); y = Math.min(...proj.paredes.filter(w => Math.max(w.a.x, w.b.x) > x - 1).flatMap(w => [w.a.y, w.b.y])); }
  poeComodo({ x, y }, { x: x + L, y: y + A }); return { x: x + L / 2, y: y + A / 2 };
}
function comodoPorMedida(l, p) { poeAoLado(l, p); grava(); mostraTudo(); }
/** Enquadra se algo ficou fora da tela. */
function mostraTudo() {
  const b = caixaDe(proj, faces), i = mundo(0, 0), f = mundo(tela.clientWidth, tela.clientHeight);
  if (b.x0 < i.x || b.y0 < i.y || b.x1 > f.x || b.y1 > f.y) enquadra();
}

/* ---------- o que está embaixo do ponteiro ---------- */
function local(o, p) { const c = Math.cos(o.rot), s = Math.sin(o.rot), dx = p.x - o.x, dy = p.y - o.y; return { x: dx * c + dy * s, y: -dx * s + dy * c }; }
function alcaGira(p, f) { const o = sel?.k === 'movel' && acha(sel); if (!o) return false; const q = local(o, p); return Math.hypot(q.x, q.y - o.p / 2 - 26 / vis.z) < f / vis.z; }
/** Alça redonda do cômodo selecionado, acima do nome. */
function alcaLeva() { const r = ferr === 'sel' && sel?.k === 'comodo' && !(op?.andou && op.t === 'levaC') && acha(sel), c = r && faceDe(r); return c && { x: c.centro.x, y: c.centro.y - 42 / vis.z }; }
const naAlca = (p, f) => { const a = alcaLeva(); return !!a && dist(a, p) < f / vis.z; };
function pega(p, toque) {
  const f = (toque ? 14 : 6) / vis.z;
  const mv = [...proj.moveis].sort((a, b) => (b.tipo === 'tapete' ? -1 : b.a) - (a.tipo === 'tapete' ? -1 : a.a));
  const emMovel = (o, d) => { const q = local(o, p); return Math.abs(q.x) <= o.l / 2 + d && Math.abs(q.y) <= o.p / 2 + d; };
  const ja = sel?.k === 'movel' && acha(sel); if (ja && emMovel(ja, 2)) return { ...sel };
  const ab = proj.aberturas.find(o => { const w = proj.paredes.find(k => k.id === o.parede), r = projeta(p, w.a, w.b); return r.d < w.esp / 2 + f && Math.abs(r.t - o.t) < o.larg / 2; });
  if (ab) return { k: 'abertura', id: ab.id };
  const o = mv.find(o => emMovel(o, 0)); if (o) return { k: 'movel', id: o.id };
  const w = proj.paredes.map(w => ({ w, d: projeta(p, w.a, w.b).d - w.esp / 2 })).filter(r => r.d < f).sort((a, b) => a.d - b.d)[0];
  if (w) return { k: 'parede', id: w.w.id };
  const c = faces.comodos.filter(c => dentro(p, c.eixo)).sort((a, b) => a.area - b.area)[0], r = c && metaDe(c, proj.comodos);
  if (r) return { k: 'comodo', id: r.id }; const t = proj.terreno; return t && p.x > t.x0 && p.x < t.x1 && p.y > t.y0 && p.y < t.y1 ? { k: 'terreno' } : null;
}
/** Divisa do terreno selecionado embaixo do ponteiro. */
function divisa(p, f) {
  const t = sel?.k === 'terreno' && proj.terreno; if (!t) return null; f /= vis.z;
  const nx = p.x > t.x0 - f && p.x < t.x1 + f, ny = p.y > t.y0 - f && p.y < t.y1 + f;
  return ny && Math.abs(p.x - t.x0) < f ? 'x0' : ny && Math.abs(p.x - t.x1) < f ? 'x1' : nx && Math.abs(p.y - t.y0) < f ? 'y0' : nx && Math.abs(p.y - t.y1) < f ? 'y1' : null;
}

/* ---------- mover paredes ---------- */
const mesma = (a, b) => dist(a, b) < 1;
/** Prepara o arrasto de uma parede: leva junto a linha toda e o que encosta nela. */
function preparaParede(w) {
  const c = dist(w.a, w.b), u = { x: (w.b.x - w.a.x) / c, y: (w.b.y - w.a.y) / c }, n = { x: -u.y, y: u.x };
  const naLinha = v => [v.a, v.b].every(p => Math.abs((p.x - w.a.x) * n.x + (p.y - w.a.y) * n.y) < 1);
  const grupo = new Set([w]);
  for (let mudou = true; mudou;) { mudou = false; for (const v of proj.paredes) if (!grupo.has(v) && naLinha(v) && [...grupo].some(k => [v.a, v.b].some(p => mesma(p, k.a) || mesma(p, k.b)))) { grupo.add(v); mudou = true; } }
  const pts = [];
  for (const v of proj.paredes) for (const k of ['a', 'b']) if (grupo.has(v) || [...grupo].some(h => projeta(v[k], h.a, h.b).d < 1)) pts.push({ v, k, x: v[k].x, y: v[k].y });
  const mv = proj.moveis.filter(o => [...grupo].some(h => {
    const r = projeta(o, h.a, h.b), cs = Math.cos(o.rot), sn = Math.sin(o.rot);
    const meia = (Math.abs(n.x * cs + n.y * sn) * o.l + Math.abs(-n.x * sn + n.y * cs) * o.p) / 2;
    return Math.abs(r.d - h.esp / 2 - meia) < 8;
  }));
  // a cadeira vai com a escrivaninha, e o espelho com a pia
  for (const o of proj.moveis) if (!mv.includes(o) && mv.some(k => acompanha(o, k))) mv.push(o);
  return { n, pts, mv: mv.map(o => ({ o, x: o.x, y: o.y })), ab: guardaAberturas() };
}
/** Move a parede preparada d cm, com as aberturas e os móveis encostados nela. */
function moveParede({ n, pts, mv, ab }, d) {
  for (const k of pts) k.v[k.k] = { x: k.x + n.x * d, y: k.y + n.y * d };
  for (const k of mv) { k.o.x = k.x + n.x * d; k.o.y = k.y + n.y * d; }
  refazAberturas(ab); recalcula();
}
const guardaAberturas = () => proj.aberturas.map(o => ({ o, ...pontoDe(o, proj.paredes.find(w => w.id === o.parede)) }));
const refazAberturas = l => { for (const q of l) { const w = proj.paredes.find(w => w.id === q.o.parede); q.o.t = projeta(q, w.a, w.b).t; } };
function movePonta(de, para, ids) { for (const w of proj.paredes) for (const k of ['a', 'b']) if (ids ? ids.some(i => i.w === w.id && i.k === k) : mesma(w[k], de)) w[k] = { x: para.x, y: para.y }; }

function encosta(o) {
  if (!MOVEIS[o.tipo].enc) return;
  let melhor = null;
  for (const w of proj.paredes) {
    const r = projeta(o, w.a, w.b); if (r.t <= 1 || r.t >= dist(w.a, w.b) - 1 || r.d < .1) continue;
    const d = r.d - w.esp / 2;
    const meia = Math.min(o.p, o.l) / 2;
    if (d < Math.max(meia, o.p / 2) + 14 && (!melhor || d < melhor.d)) melhor = { d, r, w };
  }
  if (!melhor) return;
  const { r, w } = melhor, nx = (o.x - r.x) / r.d, ny = (o.y - r.y) / r.d;
  o.rot = Math.atan2(-nx, ny); if (Math.abs(o.rot) < 1e-6) o.rot = 0;
  const k = w.esp / 2 + o.p / 2; o.x = r.x + nx * k; o.y = r.y + ny * k;
  // encosta também a lateral na parede ao lado
  const c = Math.cos(o.rot), s = Math.sin(o.rot);
  for (const lado of [-1, 1]) for (const v of proj.paredes) {
    if (v === w) continue;
    const pt = { x: o.x + c * lado * o.l / 2, y: o.y + s * lado * o.l / 2 }, q = projeta(o, v.a, v.b), folga = q.d - v.esp / 2 - o.l / 2;
    if (Math.abs(((q.x - o.x) * c + (q.y - o.y) * s) / (q.d || 1) - lado) < .01 && Math.abs(folga) < 10 && dist(pt, o)) { o.x += c * lado * folga; o.y += s * lado * folga; return; }
  }
}

/* ---------- portas e janelas ---------- */
/** Trecho da parede, entre dois encontros, onde está t. Deixa uma folga para não bater na parede vizinha. */
function trecho(w, t) {
  const c = dist(w.a, w.b), l = [...faces.comodos, ...faces.externos].flatMap(f => f.lados).find(l => l.parede === w.id && t >= l.t0 && t <= l.t1), f = 12;
  return l ? { i: l.t0 + f, f: l.t1 - f } : { i: 0, f: c };
}
function encaixa(w, t, larg) {
  const q = trecho(w, t), c = dist(w.a, w.b), [i, f] = q.f - q.i >= larg ? [q.i, q.f] : [0, c];
  return Math.max(i + larg / 2, Math.min(f - larg / 2, arr(t)));
}
/** Cômodo para onde a porta abre. */
function abrePara(o, lado) {
  const w = proj.paredes.find(p => p.id === o.parede), p = pontoDe(o, w), k = w.esp / 2 + 10, q = { x: p.x - Math.sin(p.ang) * k * lado, y: p.y + Math.cos(p.ang) * k * lado };
  const c = faces.comodos.filter(c => dentro(q, c.eixo)).sort((a, b) => a.area - b.area)[0];
  return c ? metaDe(c, proj.comodos)?.nome || 'Cômodo' : 'lado de fora';
}
/** Desenho pequeno da porta, na mesma posição em que ela aparece na planta. */
function miniPorta(c, o, inv, lado) {
  const w = proj.paredes.find(p => p.id === o.parede), ang = pontoDe(o, w).ang, u = 2, x = c.getContext('2d'); c.width = c.height = 52 * u;
  const cor = getComputedStyle(c).color, L = 26; x.scale(u, u); x.translate(26, 26); x.rotate(ang); x.strokeStyle = x.fillStyle = cor;
  x.lineWidth = 5; x.beginPath(); x.moveTo(-23, 0); x.lineTo(-L / 2, 0); x.moveTo(L / 2, 0); x.lineTo(23, 0); x.stroke();
  const h = inv ? L / 2 : -L / 2; x.lineWidth = 2.4; x.beginPath(); x.moveTo(h, 0); x.lineTo(h, lado * L); x.stroke();
  x.lineWidth = 1.2; x.setLineDash([3, 2.5]); x.beginPath(); x.arc(h, 0, L, lado * Math.PI / 2, inv ? Math.PI : 0, inv ? lado < 0 : lado > 0); x.stroke();
}
function mudaTipo(o, tipo) { const d = ABERTURAS[tipo], w = proj.paredes.find(p => p.id === o.parede); o.tipo = d.tipo; o.alt = d.alt; o.larg = Math.min(d.larg, dist(w.a, w.b)); o.t = encaixa(w, o.t, o.larg); grava(); }

/* ---------- cômodos prontos ---------- */
const GENERICO = new Set(Object.values(AMBIENTES).map(a => a.nome));
function montaComodo(c, k) {
  const a = AMBIENTES[k], r = metaDe(c, proj.comodos);
  proj.moveis = proj.moveis.filter(o => !dentro(o, c.eixo) || c.furosEixo.some(f => dentro(o, f)));
  const base = r.nome.replace(/ \d+$/, '');
  if (base === 'Cômodo' || GENERICO.has(base)) {
    let nome = a.nome; for (let n = 2; proj.comodos.some(x => x !== r && x.nome === nome); n++) nome = a.nome + ' ' + n;
    r.nome = nome;
  }
  r.piso = a.piso; r.azulejo = !!a.azulejo;
  const novos = mobilia(c, proj, k).map(o => ({ id: novoId(), ...o })); proj.moveis.push(...novos); return novos.length;
}
function aplicaModelo(r, k) {
  const c = faceDe(r); if (!c) return;
  if (!montaComodo(c, k)) { restaura(ult); atualiza(); return avisa('O espaço é pequeno demais para os móveis deste modelo. Nada mudou.'); }
  grava(); avisa('Pronto. Use Desfazer se preferir como estava.');
}
function comodoPronto(k) {
  const a = AMBIENTES[k], p = poeAoLado(a.l, a.p); sincroniza();
  const c = faces.comodos.filter(c => dentro(p, c.eixo)).sort((x, y) => x.area - y.area)[0];
  if (!c) { restaura(ult); return avisa('Não consegui encaixar este cômodo aqui.'); }
  const viz = l => faces.comodos.some(o => o !== c && o.lados.includes(l)), l = [...c.lados].filter(l => l.t1 - l.t0 > 110).sort((x, y) => viz(y) - viz(x))[0];
  const tipo = k === 'garagem' ? 'portao' : 'porta', livre = k === 'garagem' ? c.lados.find(q => !viz(q) && q.t1 - q.t0 < 400) || l : l;
  if (livre) {
    const { n, ...d } = ABERTURAS[tipo], w = proj.paredes.find(x => x.id === livre.parede), larg = Math.min(d.larg, livre.t1 - livre.t0 - 26), o = { id: novoId(), parede: w.id, ...d, larg, inv: false, lado: 1, t: livre.t0 + 12 + larg / 2 };
    const q = pontoDe(o, w); if (!dentro({ x: q.x - Math.sin(q.ang) * 20, y: q.y + Math.cos(q.ang) * 20 }, c.eixo)) o.lado = -1;
    proj.aberturas.push(o);
  }
  montaComodo(c, k); sel = { k: 'comodo', id: metaDe(c, proj.comodos).id }; grava(); mostraTudo();
}
const botoesAmbiente = at => Object.entries(AMBIENTES).map(([k, a]) => `<button ${at}="${k}">${a.n}</button>`).join('');

/* ---------- ponteiro ---------- */
function fantasmaAbertura(p) {
  const r = proj.paredes.map(w => ({ w, r: projeta(p, w.a, w.b) })).filter(q => q.r.d < Math.max(q.w.esp, 26 / vis.z)).sort((a, b) => a.r.d - b.r.d)[0];
  if (!r) return null;
  const { n, ...d } = ABERTURAS[tipoAb[ferr]], { w } = r, q = trecho(w, r.r.t), larg = Math.min(d.larg, q.f - q.i); if (larg < 30) return null;
  const t = encaixa(w, r.r.t, larg);
  const lado = ((w.b.x - w.a.x) * (p.y - w.a.y) - (w.b.y - w.a.y) * (p.x - w.a.x)) >= 0 ? 1 : -1;
  return { id: 'fantasma', parede: w.id, ...d, larg, inv: t > (q.i + q.f) / 2, lado, t };
}

tela.addEventListener('pointerdown', e => {
  tela.focus({ preventScroll: true });
  try { tela.setPointerCapture(e.pointerId); } catch {}
  const q = P(e); ponteiros.set(e.pointerId, q);
  if (ponteiros.size === 2) {
    if (op && op.t !== 'pan') restaura(ult);
    if (op?.t === 'arrasta') { sel = null; atualiza(); }
    const [a, b] = [...ponteiros.values()]; rasc = rasc?.k === 'parede' && rasc.fixo ? rasc : null; abFant = null;
    op = { t: 'pinca', d: Math.hypot(a.sx - b.sx, a.sy - b.sy), cx: (a.sx + b.sx) / 2, cy: (a.sy + b.sy) / 2 }; pinta(); return;
  }
  if (ponteiros.size > 2) return;
  const p = mundo(q.sx, q.sy), toque = e.pointerType !== 'mouse', ini = { sx: q.sx, sy: q.sy, p };
  if (e.button === 1 || e.button === 2 || espaco) { op = { t: 'pan', ...ini, v: { ...vis } }; e.preventDefault(); return; }
  if (ferr === 'parede') {
    const a = ima(p, rasc?.a);
    if (!rasc) rasc = { k: 'parede', a: { x: a.x, y: a.y }, b: null, ini: { x: a.x, y: a.y } };
    else rasc.b = { x: a.x, y: a.y };
    op = { t: 'parede', ...ini, nova: !rasc.fixo }; alvo = a; pinta(); return;
  }
  if (ferr === 'regua') { if (!rasc || rasc.pronta) rasc = { k: 'regua', a: p, b: null }; else rasc.b = p; op = { t: 'regua', ...ini, nova: !rasc.b }; pinta(); return; }
  if (ferr === 'comodo') { const a = ima(p); rasc = { k: 'comodo', a, b: null }; op = { t: 'comodo', ...ini }; pinta(); return; }
  if (ferr === 'porta' || ferr === 'janela') { abFant = fantasmaAbertura(p); op = { t: 'abertura', ...ini }; pinta(); return; }
  if (ferr === 'movel') { op = { t: 'poe', ...ini }; return; }

  if (alcaGira(p, toque ? 20 : 12)) { op = { t: 'gira', ...ini }; return; }
  const w = sel?.k === 'parede' && acha(sel);
  if (w) for (const k of ['a', 'b']) if (dist(w[k], p) < (toque ? 22 : 12) / vis.z) {
    const ids = proj.paredes.flatMap(v => ['a', 'b'].filter(j => mesma(v[j], w[k])).map(j => ({ w: v.id, k: j })));
    op = { t: 'ponta', ...ini, ids, base: { ...w[k === 'a' ? 'b' : 'a'] }, ab: guardaAberturas() }; return;
  }
  const s = pega(p, toque), soma = e.shiftKey || somando, alca = naAlca(p, toque ? 24 : 17);
  if (alca || (!e.shiftKey && sel?.k === 'comodo' && s?.k === 'comodo' && s.id === sel.id)) { op = preparaLeva(acha(sel), ini, alca ? sel : s); if (op) return; op = { t: 'pan', ...ini, v: { ...vis } }; return; }
  if (soma && s?.k === 'movel') { op = { t: 'junta', ...ini, id: s.id }; return; }
  if (e.shiftKey && (!s || s.k === 'comodo')) { op = { t: 'laco', ...ini }; return; }
  if (sel?.k === 'varios' && s?.k === 'movel' && sel.ids.includes(s.id)) { op = { t: 'leva', ...ini, id: s.id, l: acha(sel).map(o => ({ o, x: o.x, y: o.y })) }; return; }
  if (sel?.k === 'fundo' && naImagem(p)) { op = { t: 'arrasta', ...ini, o: proj.fundo, ox: proj.fundo.x, oy: proj.fundo.y, par: null, clique: s }; return; }
  const dv = divisa(p, toque ? 20 : 9); if (dv) { op = { t: 'divisa', ...ini, k: dv, v: proj.terreno[dv] }; return; }
  if (!s || s.k === 'comodo' || s.k === 'terreno') { op = { t: 'pan', ...ini, v: { ...vis }, clique: s }; return; }
  sel = s; const o = acha(s);
  op = { t: 'arrasta', ...ini, o, ox: o.x, oy: o.y, par: s.k === 'parede' ? preparaParede(o) : null };
  atualiza();
});

tela.addEventListener('pointermove', e => {
  const q = P(e), p = mundo(q.sx, q.sy); ultP = p;
  if (ponteiros.has(e.pointerId)) ponteiros.set(e.pointerId, q);
  if (op?.t === 'pinca') {
    if (ponteiros.size < 2) return;
    const [a, b] = [...ponteiros.values()], d = Math.hypot(a.sx - b.sx, a.sy - b.sy) || 1, cx = (a.sx + b.sx) / 2, cy = (a.sy + b.sy) / 2;
    vis.x -= (cx - op.cx) / vis.z; vis.y -= (cy - op.cy) / vis.z; aproxima(d / op.d, cx, cy); op.d = d; op.cx = cx; op.cy = cy; return;
  }
  if (op && !op.andou) { if (Math.hypot(q.sx - op.sx, q.sy - op.sy) < (e.pointerType === 'mouse' ? 4 : 9)) return; op.andou = true; }
  if (!op) {
    if (ferr === 'regua') { if (rasc && !rasc.pronta) rasc.b = p; }
    else if (ferr === 'parede') { alvo = ima(p, rasc?.a); if (rasc) rasc.b = { x: alvo.x, y: alvo.y }; }
    else if (ferr === 'comodo') alvo = ima(p);
    else if (ferr === 'porta' || ferr === 'janela') abFant = fantasmaAbertura(p);
    else if (ferr === 'movel' && e.pointerType === 'mouse') { fant = { ...novoMovel(tipoMovel, arr(p.x), arr(p.y)), rot: fant?.rot || 0 }; encosta(fant); }
    else { const s = pega(p); tela.style.cursor = alcaGira(p, 12) ? 'grab' : naAlca(p, 17) || (s?.k === 'comodo' && sel?.k === 'comodo' && s.id === sel.id) ? 'move' : divisa(p, 9) ? (divisa(p, 9)[0] === 'x' ? 'ew-resize' : 'ns-resize') : !s || s.k === 'comodo' || s.k === 'terreno' ? 'default' : 'move'; return; }
    pinta(); return;
  }
  if (op.t === 'pan') { vis.x = op.v.x - (q.sx - op.sx) / vis.z; vis.y = op.v.y - (q.sy - op.sy) / vis.z; }
  else if (op.t === 'parede') { alvo = ima(p, rasc.a); rasc.b = { x: alvo.x, y: alvo.y }; }
  else if (op.t === 'divisa') { const t = proj.terreno, k = op.k[0], v = arr(op.v + p[k] - op.p[k]); t[op.k] = op.k[1] === '0' ? Math.min(v, t[k + 1] - 200) : Math.max(v, t[k + 0] + 200); }
  else if (op.t === 'regua') rasc.b = p;
  else if (op.t === 'laco') rasc = { k: 'laco', a: op.p, b: p };
  else if (op.t === 'leva') for (const k of op.l) { k.o.x = k.x + arr(p.x - op.p.x); k.o.y = k.y + arr(p.y - op.p.y); }
  else if (op.t === 'levaC') levaComodo(op, p.x - op.p.x, p.y - op.p.y, e.altKey);
  else if (op.t === 'comodo') { alvo = ima(p); rasc.b = { x: alvo.x, y: alvo.y }; }
  else if (op.t === 'abertura') abFant = fantasmaAbertura(p);
  else if (op.t === 'gira') { const o = acha(sel), a = Math.atan2(p.x - o.x, p.y - o.y) * -1, r = Math.PI / 12; o.rot = e.shiftKey ? a : Math.round(a / r) * r; }
  else if (op.t === 'ponta') { alvo = ima(p, op.base, op.ids.map(i => i.w)); movePonta(null, alvo, op.ids); refazAberturas(op.ab); recalcula(); }
  else if (op.t === 'arrasta') {
    const { o } = op, dx = p.x - op.p.x, dy = p.y - op.p.y;
    if (sel.k === 'fundo') { o.x = op.ox + dx; o.y = op.oy + dy; }
    else if (sel.k === 'movel') { o.x = arr(op.ox + dx); o.y = arr(op.oy + dy); if (!e.altKey) encosta(o); }
    else if (sel.k === 'abertura') {
      let w = proj.paredes.find(w => w.id === o.parede);
      const r = proj.paredes.map(w => ({ w, r: projeta(p, w.a, w.b) })).filter(k => dist(k.w.a, k.w.b) >= o.larg).sort((a, b) => a.r.d - b.r.d)[0];
      if (r && r.r.d < projeta(p, w.a, w.b).d - 10) { w = r.w; o.parede = w.id; }
      o.t = encaixa(w, projeta(p, w.a, w.b).t, Math.min(o.larg, dist(w.a, w.b)));
    } else {
      const { n } = op.par;
      moveParede(op.par, arr(dx * n.x + dy * n.y));
    }
  }
  pinta();
});

function solta(e) {
  if (!ponteiros.delete(e.pointerId) || !op) return;
  if (op.t === 'pinca') { if (!ponteiros.size) op = null; return; }
  const o = op, q = P(e), p = mundo(q.sx, q.sy); op = null;
  if (e.type === 'pointercancel') { restaura(ult); rasc = null; abFant = null; atualiza(); return; }
  if (o.t === 'pan') { if (!o.andou && e.button === 0 && 'clique' in o) { sel = o.clique; atualiza(); } return; }
  if (o.t === 'parede') {
    if (o.nova && !o.andou) { rasc.fixo = true; mostraDica(); pinta(); return; }
    fechaParede(rasc.b || ima(p, rasc.a)); return;
  }
  if (o.t === 'levaC') {
    if (!o.andou) { atualiza(); return; }
    if (!o.cabe) { restaura(ult); avisa('Não cabe aí: as paredes cruzam outro cômodo.'); atualiza(); return; }
    grava(); mostraTudo(); return;
  }
  if (o.t === 'junta') { if (!o.andou) junta(o.id); return; }
  if (o.t === 'laco') {
    const r = rasc; rasc = null; if (!r) { atualiza(); return; }
    const x0 = Math.min(r.a.x, r.b.x), x1 = Math.max(r.a.x, r.b.x), y0 = Math.min(r.a.y, r.b.y), y1 = Math.max(r.a.y, r.b.y);
    marca(proj.moveis.filter(m => m.x > x0 && m.x < x1 && m.y > y0 && m.y < y1).map(m => m.id)); return;
  }
  if (o.t === 'leva' && !o.andou) { sel = { k: 'movel', id: o.id }; atualiza(); return; }
  if (o.t === 'regua') { if (o.nova && !o.andou) rasc.b = null; else rasc.pronta = dist(rasc.a, rasc.b) * vis.z > 15; if (!rasc.pronta) rasc.b = null; mostraDica(); pinta(); $('#mr')?.focus(); return; }
  if (o.t === 'arrasta' && !o.andou && sel?.k === 'fundo') { sel = o.clique; atualiza(); return; }
  if (o.t === 'comodo') {
    const r = rasc; rasc = null; alvo = null;
    if (r.b && poeComodo(r.a, r.b)) grava(); else { avisa('Arraste na folha para desenhar o cômodo, ou digite as medidas.'); pinta(); } return;
  }
  if (o.t === 'abertura') {
    const f = abFant; abFant = null;
    if (!f) { avisa(proj.paredes.length ? 'Toque em cima de uma parede.' : 'Desenhe um cômodo primeiro.'); pinta(); return; }
    f.id = novoId(); proj.aberturas.push(f); sel = { k: 'abertura', id: f.id }; if (celular()) escolhe('sel', true); grava(); return;
  }
  if (o.t === 'poe') {
    const f = { ...(fant || novoMovel(tipoMovel, arr(p.x), arr(p.y))), id: novoId() }; if (!fant) encosta(f);
    proj.moveis.push(f); sel = { k: 'movel', id: f.id }; if (!e.shiftKey) { fant = null; escolhe('sel', true); } grava(); return;
  }
  if (o.andou) { alvo = null; limpaParedes(); if (o.t === 'ponta' || o.par) arrumaMudados(); grava(); }
}
tela.addEventListener('pointerup', solta); tela.addEventListener('pointercancel', solta);
tela.addEventListener('pointerleave', () => { if (!op && (abFant || fant || alvo)) { abFant = fant = alvo = null; pinta(); } });
tela.addEventListener('contextmenu', e => { e.preventDefault(); if (rasc) { rasc = null; mostraDica(); pinta(); } });
tela.addEventListener('dblclick', () => { if (ferr === 'parede') { rasc = null; mostraDica(); pinta(); } });
tela.addEventListener('wheel', e => { e.preventDefault(); const q = P(e); aproxima(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * (e.ctrlKey ? .008 : .0016)), q.sx, q.sy); }, { passive: false });

const limpaParedes = () => { proj.paredes = proj.paredes.filter(w => dist(w.a, w.b) > 4); };
function fechaParede(b) {
  const { a, ini } = rasc, existia = proj.paredes.some(w => projeta(b, w.a, w.b).d < 1);
  digita = '';
  if (dist(a, b) < 10) { rasc.b = null; pinta(); return; }
  poeParede(a, b);
  rasc = existia || mesma(b, ini) ? null : { k: 'parede', a: { x: b.x, y: b.y }, b: null, ini, fixo: true };
  alvo = null; grava();
}
function paredeDigitada(v) {
  if (!rasc || !(v > 0)) return;
  const { a, b } = rasc, d = b ? dist(a, b) : 0, u = d > 1 ? { x: (b.x - a.x) / d, y: (b.y - a.y) / d } : { x: 1, y: 0 };
  fechaParede({ x: Math.round((a.x + u.x * v * 100) * 10) / 10, y: Math.round((a.y + u.y * v * 100) * 10) / 10 });
}

/* ---------- imagem de fundo ---------- */
function naImagem(p) { const f = proj.fundo, i = f && imagemDe(f.id); if (!i) return false; const q = local(f, p); return Math.abs(q.x) < i.naturalWidth * f.esc / 2 && Math.abs(q.y) < i.naturalHeight * f.esc / 2; }
async function poeFundo(arquivo) {
  let r; try { if (!/^image\//.test(arquivo.type)) throw 0; r = await leImagem(arquivo); } catch { return avisa(/pdf$/i.test(arquivo.type) ? 'Ainda não leio PDF. Tire um print da página da planta e use a imagem.' : 'Não consegui abrir esta imagem.'); }
  const id = novoId(), c = caixaDe(proj, faces), esc = 1200 / Math.max(r.img.naturalWidth, r.img.naturalHeight);
  if (!guarda(id, r.dados, r.img)) avisa('A imagem não coube na memória do navegador. Use “Salvar arquivo” para não perdê-la.');
  proj.fundo = { id, x: c ? (c.x0 + c.x1) / 2 : 0, y: c ? (c.y0 + c.y1) / 2 : 0, esc, rot: 0, op: .6 };
  sel = null; grava(); enquadra(); escolhe('regua');
}
function mede(v) {
  if (!(v >= .1 && v <= 200)) return avisa('Digite a medida em metros, por exemplo 3,50.');
  proj.fundo = calibra(proj.fundo, rasc.a, rasc.b, v * 100); rasc = null; escolhe('sel', true); grava(); enquadra();
  avisa('Escala acertada. Agora desenhe as paredes por cima da imagem.');
}

/* ---------- ações ---------- */
const faceDe = r => faces.comodos.find(c => metaDe(c, proj.comodos) === r);
function apagaComodo(r) {
  const c = faceDe(r); if (!c) return;
  const n = semComodo(proj, faces, c, novoId);
  if (!n.mudou) {
    const j = juntaVizinho(proj, faces, c, novoId), v = j && metaDe(j.viz, proj.comodos); if (!j) return;
    proj.moveis = proj.moveis.filter(o => !dentro(o, c.eixo)); proj.paredes = j.paredes; proj.aberturas = j.aberturas; proj.comodos = proj.comodos.filter(x => x !== r);
    sel = null; painel(false); grava(); return avisa(`Cômodo removido. O espaço passou para: ${v?.nome || 'cômodo ao lado'}.`);
  }
  proj.moveis = proj.moveis.filter(o => !dentro(o, c.eixo) || c.furosEixo.some(f => dentro(o, f)));
  proj.paredes = n.paredes; proj.aberturas = n.aberturas; proj.comodos = proj.comodos.filter(x => x !== r);
  sel = null; painel(false); grava(); avisa('Cômodo apagado. Use Desfazer para voltar.');
}
/** Tudo o que é preciso para mover, girar ou copiar um cômodo inteiro. */
function preparaLeva(r, ini, clique) {
  const c = faceDe(r); if (!c) return null;
  if (c.furosEixo.length) { avisa('Este cômodo tem outro dentro. Mova as paredes dele.'); return null; }
  return { t: 'levaC', ...ini, clique, r, rx: r.x, ry: r.y, eixo: c.eixo, centro: c.centro, guias: [], cabe: true, move: p => p, ...separa(proj, faces, c, novoId), mv: proj.moveis.filter(o => dentro(o, c.eixo)).map(o => ({ o, x: o.x, y: o.y, rot: o.rot })) };
}
/** Aplica o movimento na planta e diz se o cômodo continua inteiro no lugar novo. */
function poeEm(l, move, giro = 0) {
  l.move = move; const q = pousa(l.fica, l.vai, move, novoId); proj.paredes = q.paredes; proj.aberturas = q.aberturas;
  for (const k of l.mv) { Object.assign(k.o, move({ x: k.x, y: k.y })); k.o.rot = k.rot + giro; }
  Object.assign(l.r, move({ x: l.rx, y: l.ry })); recalcula();
  const c = faces.comodos.find(c => dentro(move(l.centro), c.eixo)), a = Math.abs(areaSinal(l.eixo));
  return (l.cabe = !!c && !c.furosEixo.length && Math.abs(Math.abs(areaSinal(c.eixo)) - a) < Math.max(200, a * .004));
}
const pontosDe = ws => ws.flatMap(w => [w.a, w.b]);
function levaComodo(l, dx, dy, livre) {
  const tol = 13 / vis.z, alvos = pontosDe(l.fica.paredes), ima = (k, d) => {
    let m = null; if (!livre) for (const p of l.eixo) for (const q of alvos) { const f = q[k] - p[k] - d; if (Math.abs(f) < tol && (!m || Math.abs(f) < Math.abs(m.f))) m = { f, v: q[k] }; }
    return m ? (l.guias.push({ [k]: m.v }), d + m.f) : arr(d);
  };
  l.guias = []; const x = ima('x', dx), y = ima('y', dy);
  poeEm(l, p => ({ x: p.x + x, y: p.y + y }));
}
function giraComodo(r) {
  const l = preparaLeva(r, {}); if (!l) return;
  const lim = ps => ({ x0: Math.min(...ps.map(p => p.x)), x1: Math.max(...ps.map(p => p.x)), y0: Math.min(...ps.map(p => p.y)), y1: Math.max(...ps.map(p => p.y)) }), a = lim(l.eixo), g = p => ({ x: -p.y, y: p.x }), b = lim(l.eixo.map(g));
  // tenta manter um dos quatro cantos no lugar
  for (const [x, y] of [['x0', 'y0'], ['x1', 'y0'], ['x0', 'y1'], ['x1', 'y1']]) if (poeEm(l, p => { const q = g(p); return { x: q.x + a[x] - b[x], y: q.y + a[y] - b[y] }; }, Math.PI / 2)) { grava(); return mostraTudo(); }
  restaura(ult); atualiza(); avisa('Girado, ele não cabe aqui. Arraste o cômodo para um lugar livre e gire de novo.');
}
function copiaComodo(r) {
  const l = preparaLeva(r, {}); if (!l) return;
  const novo = { ...r, id: novoId() }, base = r.nome.replace(/ \d+$/, ''); let n = 2; while (proj.comodos.some(x => x.nome === `${base} ${n}`)) n++; novo.nome = `${base} ${n}`;
  l.fica = { paredes: proj.paredes, aberturas: proj.aberturas }; l.r = novo; l.mv = l.mv.map(k => ({ ...k, o: { ...k.o, id: novoId() } }));
  l.vai.aberturas = l.vai.aberturas.map(k => ({ ...k, o: { ...k.o, id: novoId() } }));
  const dx = Math.max(...pontosDe(proj.paredes).map(p => p.x)) - Math.min(...l.eixo.map(p => p.x)), topo = Math.min(...pontosDe(proj.paredes).map(p => p.y)) - Math.min(...l.eixo.map(p => p.y));
  proj.comodos.push(novo); proj.moveis.push(...l.mv.map(k => k.o));
  if (!poeEm(l, p => ({ x: p.x + dx, y: p.y + topo })) && !poeEm(l, p => ({ x: p.x + dx + 100, y: p.y + topo }))) { restaura(ult); return avisa('Não consegui copiar este cômodo.'); }
  sel = { k: 'comodo', id: novo.id }; grava(); mostraTudo(); avisa('Cópia pronta. Arraste para o lugar certo.');
}
function medeComodo(r, eixo, nova) {
  const c = faceDe(r), d = medidasRetangulo(c), falta = Math.max(50, Math.min(1e4, nova)) - (eixo === 'x' ? d.larg : d.prof), l = ladoMovel(c, faces.comodos, eixo), w = proj.paredes.find(p => p.id === l.parede), antes = faces.comodos.length;
  const par = preparaParede(w);
  moveParede(par, falta * l.sentido * Math.sign(par.n[eixo]));
  if (faces.comodos.length !== antes) { restaura(ult); avisa('Essa medida passa por cima de outro cômodo.'); atualiza(); return; }
  arrumaMudados(); grava();
  mostraTudo();
}
function criaTerreno() {
  const t = novoTerreno(proj, faces); if (!t) return avisa('Desenhe a casa primeiro.');
  proj.terreno = t; ferr = 'sel'; sel = { k: 'terreno' }; grava(); mostraTudo();
}
/** Ao virar o terreno, o que foi plantado fora do lote ou em cima de um caminho é replantado. */
function refazJardim(t) {
  const q = partes(t, proj, faces), verde = k => k.tipo === 'arvore' || k.tipo === 'arbusto', erra = k => k.x < t.x0 + 30 || k.x > t.x1 - 30 || k.y < t.y0 + 30 || k.y > t.y1 - 30 || q.caminhos.some(c => k.x > c.x0 - 30 && k.x < c.x1 + 30 && k.y > c.y0 - 30 && k.y < c.y1 + 30);
  if (proj.moveis.filter(k => k.tipo === 'arbusto' && erra(k)).length < 3) return; // jardim feito à mão fica como está
  proj.moveis = proj.moveis.filter(k => !verde(k)); proj.moveis.push(...plantas());
}
const plantas = () => jardim(proj.terreno, proj, faces).map(q => { const o = { ...novoMovel(q.tipo, Math.round(q.x), Math.round(q.y)), id: novoId() }; if (q.tipo === 'arvore') o.l = o.p = 230; return o; });
function ajardina() {
  const l = plantas(); if (!l.length) return avisa('Não sobrou espaço livre para plantar.');
  proj.moveis.push(...l); grava(); avisa('Jardim pronto. Use Desfazer se preferir sem.');
}
/** Seleciona uma lista de móveis: nenhum, um ou vários. */
function marca(ids) { sel = !ids.length ? null : ids.length === 1 ? { k: 'movel', id: ids[0] } : { k: 'varios', ids }; atualiza(); }
function junta(id) { const l = sel?.k === 'varios' ? sel.ids : sel?.k === 'movel' ? [sel.id] : []; marca(l.includes(id) ? l.filter(x => x !== id) : [...l, id]); }
const marcados = () => sel?.k === 'varios' ? acha(sel) : sel?.k === 'movel' ? [acha(sel)] : [];
const meio = l => { const xs = l.map(o => o.x), ys = l.map(o => o.y); return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }; };
function copia() { const l = marcados(); if (!l.length) return; copiado = l.map(o => ({ ...o })); avisa(l.length === 1 ? 'Móvel copiado. Ctrl + V cola.' : `${l.length} móveis copiados. Ctrl + V cola.`); }
function cola() {
  if (!copiado.length) return;
  const c = meio(copiado), p = ultP || vis, dx = arr(p.x - c.x), dy = arr(p.y - c.y), n = copiado.map(o => ({ ...o, id: novoId(), x: o.x + dx, y: o.y + dy }));
  proj.moveis.push(...n); escolhe('sel', true); marca(n.map(o => o.id)); grava();
}
function apaga() { const o = acha(sel); if (!o) return; if (sel.k === 'varios') { proj.moveis = proj.moveis.filter(x => !o.includes(x)); sel = null; return grava(); } if (sel.k === 'comodo') return apagaComodo(o); if (sel.k === 'terreno') { delete proj.terreno; sel = null; return grava(); } if (sel.k === 'fundo') { delete proj.fundo; sel = null; return grava(); } const l = { parede: 'paredes', abertura: 'aberturas', movel: 'moveis' }[sel.k]; proj[l] = proj[l].filter(x => x !== o); sel = null; grava(); }
function duplica() {
  const o = acha(sel); if (sel?.k === 'comodo') return copiaComodo(o);
  if (sel?.k === 'varios') { const n = o.map(x => ({ ...x, id: novoId(), x: x.x + 40, y: x.y + 40 })); proj.moveis.push(...n); marca(n.map(x => x.id)); return grava(); }
  if (sel?.k !== 'movel') return; const c = Math.cos(o.rot), s = Math.sin(o.rot), n = { ...o, id: novoId(), x: o.x + c * (o.l + 5), y: o.y + s * (o.l + 5) }; proj.moveis.push(n); sel = { k: 'movel', id: n.id }; grava(); }
function gira(g = 90) {
  if (sel?.k === 'comodo') return giraComodo(acha(sel));
  if (sel?.k === 'varios') {
    const l = acha(sel), c = meio(l), a = g * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
    for (const o of l) { const x = o.x - c.x, y = o.y - c.y; o.x = c.x + x * cs - y * sn; o.y = c.y + x * sn + y * cs; o.rot = (o.rot + a) % (2 * Math.PI); } return grava();
  }
  if (sel?.k === 'abertura') return acha(sel).tipo === 'porta' ? vira() : undefined; const o = ferr === 'movel' ? fant : sel?.k === 'movel' && acha(sel); if (!o) return; o.rot = (o.rot + g * Math.PI / 180) % (2 * Math.PI); if (o === fant) pinta(); else grava(); }
function vira() { const o = acha(sel); if (sel?.k !== 'abertura') return; if (o.inv) o.lado *= -1; o.inv = !o.inv; grava(); }

function escolhe(f, quieto) {
  ferr = f; rasc = null; digita = ''; alvo = null; abFant = null; if (f !== 'movel') fant = null;
  if (f !== 'sel') sel = null;
  $$('#ferr [data-f]').forEach(b => { b.classList.toggle('on', b.dataset.f === f); b.setAttribute('aria-pressed', b.dataset.f === f); });
  tela.style.cursor = f === 'sel' ? 'default' : 'crosshair'; if (!quieto) atualiza(); mostraDica();
}
$$('#ferr [data-f]').forEach(b => b.onclick = () => { painel(false); escolhe(b.dataset.f); });

function mostraDica() {
  const d = $('#dica'), campo = (id, v, t) => `<input id="${id}" inputmode="decimal" value="${v}" aria-label="${t}">`;
  if (ferr === 'regua') {
    d.innerHTML = rasc?.pronta ? `<span>Quanto mede esta linha?</span>${campo('mr', '', 'Medida em metros')}<span>m</span><button id="acerta">Acertar escala</button>` : `<span>${rasc ? 'Agora clique na outra ponta' : 'Clique em uma ponta de uma medida que você conhece, como uma parede'}</span><button id="pula">Agora não</button>`;
    if (rasc?.pronta) { $('#acerta').onclick = () => mede(lePonto($('#mr').value)); $('#mr').onkeydown = e => e.key === 'Enter' && mede(lePonto(e.target.value)); } else $('#pula').onclick = () => escolhe('sel');
    return;
  }
  if (ferr === 'comodo') {
    d.innerHTML = `<span>Arraste${celular() ? '' : ' na folha'} ou digite:</span>${campo('cl', '3,00', 'Largura em metros')}×${campo('cp', '4,00', 'Profundidade em metros')}<span>m</span><button id="cria">Criar</button>`;
    const vai = () => { const l = lePonto($('#cl').value), p = lePonto($('#cp').value); if (l >= .5 && p >= .5 && l <= 100 && p <= 100) comodoPorMedida(l, p); else avisa('Digite medidas entre 0,5 e 100 metros.'); };
    $('#cria').onclick = vai; d.querySelectorAll('input').forEach(i => { i.onkeydown = e => e.key === 'Enter' && vai(); i.onfocus = () => i.select(); });
  } else if (ferr === 'parede') {
    d.innerHTML = rasc ? `<span>Próximo ponto, ou comprimento:</span>${campo('pc', '', 'Comprimento em metros')}<span>m</span><button id="fim">Terminar</button>` : '<span>Toque onde a parede começa, ou arraste</span>';
    if (rasc) { $('#pc').onkeydown = e => { if (e.key === 'Enter') { paredeDigitada(lePonto(e.target.value)); } }; $('#fim').onclick = () => { rasc = null; mostraDica(); pinta(); }; }
  } else if (ferr === 'porta' || ferr === 'janela') {
    const l = Object.entries(ABERTURAS).filter(([, a]) => !!a.peitoril === (ferr === 'janela'));
    d.innerHTML = `<span class="opc">${l.map(([k, a]) => `<button data-ta="${k}" aria-pressed="${k === tipoAb[ferr]}">${a.n}</button>`).join('')}</span><span>Depois clique na parede, do lado para onde ela abre</span>`;
    if (ferr === 'janela') d.lastChild.textContent = 'Depois clique na parede';
    d.querySelectorAll('[data-ta]').forEach(b => b.onclick = () => { tipoAb[ferr] = b.dataset.ta; mostraDica(); });
  } else if (ferr === 'movel') d.innerHTML = `<span>Clique para colocar: <b>${MOVEIS[tipoMovel].n}</b> · <kbd>R</kbd> gira</span>`;
  else if (somando) { d.innerHTML = '<span>Toque nos outros móveis para juntar</span><button id="pronto">Pronto</button>'; $('#pronto').onclick = () => { somando = false; mostraDica(); }; }
  else if (!proj.paredes.length) { d.innerHTML = '<span>Comece desenhando um cômodo</span><button id="comeca">Desenhar</button>'; $('#comeca').onclick = () => escolhe('comodo'); }
  else d.innerHTML = '';
}

/* ---------- painel ---------- */
function painel(abre, soProps) { const p = $('#painel'); p.classList.toggle('aberto', !!abre); p.classList.toggle('so-props', !!soProps); }
$$('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; if (celular()) { sel = null; escolhe('sel', true); painel(true); } atualiza(); });
$('#fechaPainel').onclick = () => painel(false);
tela.addEventListener('pointerdown', () => painel(false));

const num = (r, k, v, u, todo) => `<label${todo ? ' class="todo"' : ''}>${r} (${u})<input data-p="${k}" inputmode="decimal" value="${u === 'm' ? m(v) : String(+(+v).toFixed(1)).replace('.', ',')}"></label>`;
const CORES = [['', 'Igual ao resto da casa'], ['#ffffff', 'Branco'], ['#e8dcc6', 'Areia'], ['#c9d6c3', 'Verde claro'], ['#bcd0de', 'Azul claro'], ['#e3c3b4', 'Rosa queimado'], ['#8f9a8a', 'Verde oliva'], ['#6f7f92', 'Azul acinzentado'], ['#b5654a', 'Terracota']];
function propriedades() {
  const d = $('#props'), o = acha(sel); d.hidden = !o; $('#chips').hidden = !o; if (!o) { d.innerHTML = ''; return; }
  let h = '', chips = [];
  if (sel.k === 'varios') {
    h = `<h3>${o.length} móveis selecionados</h3><p class="nota">Arraste um deles para mover todos. ${celular() ? 'Toque' : 'Shift + clique'} em um móvel para pôr ou tirar da seleção.</p>`;
    chips = [['gira', 'Girar', () => gira()], ['copia', 'Duplicar', duplica], ['lixo', 'Apagar', apaga]];
  } else if (sel.k === 'movel') {
    const q = emCima(o); h = `<h3>${MOVEIS[o.tipo].n}</h3>${q ? `<p class="nota alerta">Está em cima de: ${MOVEIS[q.tipo].n}. Arraste para separar.</p>` : ''}<div class="campos">${num('Largura', 'l', o.l, 'cm')}${num('Profund.', 'p', o.p, 'cm')}${num('Altura', 'a', o.a, 'cm')}${num('Giro', 'graus', ((o.rot * 180 / Math.PI) % 360 + 360) % 360, '°')}<label>Cor<input type="color" data-p="cor" value="${o.cor}"></label></div>`;
    chips = [['gira', 'Girar', () => gira()], ['copia', 'Duplicar', duplica], ['lixo', 'Apagar', apaga]];
    if (celular()) chips.push(['sel', 'Vários', () => { somando = true; mostraDica(); }]);
  } else if (sel.k === 'abertura') {
    h = `<h3>${o.tipo === 'janela' ? 'Janela' : ABERTURAS[o.tipo].n}</h3>`;
    if (o.tipo === 'porta') h += `<div class="rot">Para que lado abre</div><div class="abre" role="radiogroup" aria-label="Para que lado abre">${[[0, 1], [1, 1], [0, -1], [1, -1]].map(([i, l]) => `<button role="radio" data-abre="${i},${l}" aria-checked="${+o.inv === i && o.lado === l}" aria-label="${esc(fr(i ? 'Abre para {0}, dobradiça de um lado' : 'Abre para {0}, dobradiça do outro', tr(abrePara(o, l))))}" title="${esc(fr('Abre para: {0}', tr(abrePara(o, l))))}"><canvas></canvas></button>`).join('')}</div>`;
    if (o.tipo !== 'janela') h += `<div class="rot">Tipo</div><div class="opc" role="radiogroup" aria-label="Tipo">${['porta', 'correr', 'vao', 'portao'].map(k => `<button role="radio" data-tipo="${k}" aria-checked="${k === o.tipo}">${ABERTURAS[k].n}</button>`).join('')}</div>`;
    h += `<div class="rot">Medidas comuns (cm)</div><div class="opc" role="radiogroup" aria-label="Medidas comuns">${COMUNS[o.tipo].map((q, i) => `<button role="radio" data-comum="${i}" aria-checked="${o.larg === q[0] && (!q[1] || (o.alt === q[1] && o.peitoril === q[2]))}">${q[1] ? `${q[0]} × ${q[1]}` : q[0]}</button>`).join('')}</div>
      <div class="campos">${num('Largura', 'larg', o.larg, 'cm')}${num('Altura', 'alt', o.alt, 'cm')}${o.tipo === 'janela' ? num('Peitoril', 'peitoril', o.peitoril, 'cm') : ''}</div>`;
    if (o.tipo === 'porta') chips.push(['vira', 'Virar porta', vira]); chips.push(['lixo', 'Apagar', apaga]);
  } else if (sel.k === 'fundo') {
    h = `<h3>Imagem de fundo</h3><div class="campos"><label class="todo">Transparência<input type="range" min="10" max="100" step="5" data-p="opf" value="${Math.round(o.op * 100)}"></label>${num('Giro', 'graus', o.rot * 180 / Math.PI, '°')}</div><p class="nota">Arraste a imagem para alinhar com a planta. Ela não sai no PDF nem no 3D.</p>`;
    chips = [['regua', 'Acertar escala', () => escolhe('regua')], ['gira', 'Girar', () => { o.rot = (o.rot + Math.PI / 2) % (2 * Math.PI); grava(); }], ['lixo', 'Tirar imagem', apaga]];
  } else if (sel.k === 'terreno') {
    const c = caixaCasa(faces, proj), r = c && recuos(o, c), a = (o.x1 - o.x0) * (o.y1 - o.y0) / 1e4, oc = calcula(proj, faces).construida / a * 100, ch = (k, t) => `<label class="todo marcar"><input type="checkbox" data-p="${k}"${o[k] ? ' checked' : ''}>${t}</label>`;
    h = `<h3>Terreno · ${m(a * 100)} m²</h3><p class="nota">${m(o.x1 - o.x0)} × ${m(o.y1 - o.y0)} m · a casa ocupa ${oc.toLocaleString(LOC, { maximumFractionDigits: 0 })}% do terreno. Arraste uma divisa para mudar o tamanho.</p>
      ${r ? `<div class="rot">Recuos, de quem olha da rua</div><div class="campos">${num('Frente', 'r_frente', r.frente, 'm')}${num('Fundo', 'r_fundo', r.fundo, 'm')}${num('Esquerda', 'r_esq', r.esq, 'm')}${num('Direita', 'r_dir', r.dir, 'm')}</div>` : ''}
      <div class="rot">Onde fica a rua</div><div class="opc" role="radiogroup" aria-label="Onde fica a rua">${FRENTES.map((t, i) => `<button role="radio" data-frente="${i}" aria-checked="${o.frente === i}">${t}</button>`).join('')}</div>
      <div class="rot">Muro</div><div class="opc" role="radiogroup" aria-label="Muro">${MUROS.map(([v, t]) => `<button role="radio" data-muro="${v}" aria-checked="${o.muro === v}">${t}</button>`).join('')}</div>
      <div class="campos">${ch('carro', 'Entrada de carro')}${ch('gente', 'Entrada de pedestre')}</div>`;
    chips = [['movel', 'Plantar jardim', ajardina], ['lixo', 'Remover terreno', apaga]];
  } else if (sel.k === 'parede') {
    h = `<h3>Parede</h3><div class="campos">${num('Comprimento', 'comp', dist(o.a, o.b), 'm')}${num('Espessura', 'esp', o.esp, 'cm')}</div>`;
    chips = [['lixo', 'Apagar', apaga]];
  } else {
    const c = faceDe(o), d = c && medidasRetangulo(c);
    h = `<h3>Cômodo${c ? ` · ${m(c.area / 100)} m²` : ''}</h3><div class="campos"><label class="todo">Nome<input data-p="nome" list="nomes" maxlength="40" value="${esc(o.nome)}"></label>
      ${d ? num('Largura', 'cx', d.larg, 'm') + num('Profund.', 'cy', d.prof, 'm') : '<span class="todo nota">Para mudar o tamanho, arraste uma parede ou clique nela e digite o comprimento.</span>'}
      <div class="todo"><div class="rot">Piso: ${PISOS[o.piso].n}</div><div class="pisos" role="radiogroup" aria-label="Piso">${Object.entries(PISOS).map(([k, p]) => `<button role="radio" data-piso="${k}" aria-checked="${k === o.piso}" aria-label="${p.n}" title="${p.n}" style="background:${p.cor}"></button>`).join('')}</div></div>
      <div class="todo"><div class="rot">Cor das paredes no 3D</div><div class="pisos" role="radiogroup" aria-label="Cor das paredes">${CORES.map(([k, t]) => `<button role="radio" data-corp="${k}" aria-checked="${(o.parede || '') === k}" aria-label="${t}" title="${t}" style="background:${k || proj.cfg.corParede}"></button>`).join('')}<input type="color" data-p="parede" value="${o.parede || proj.cfg.corParede}" title="Outra cor" aria-label="Outra cor"></div></div>
      <div class="todo"><div class="rot">Mobiliar como (troca os móveis do cômodo)</div><div class="opc">${botoesAmbiente('data-mob')}</div></div>
      <label class="todo marcar"><input type="checkbox" data-p="azulejo"${o.azulejo ? ' checked' : ''}>Paredes com revestimento até o teto</label></div>
      <datalist id="nomes">${['Sala', 'Cozinha', 'Quarto', 'Suíte', 'Banheiro', 'Lavabo', 'Corredor', 'Área de serviço', 'Escritório', 'Varanda', 'Garagem', 'Closet', 'Despensa'].map(n => `<option>${n}`).join('')}</datalist>`;
    chips = [['gira', 'Girar', () => gira()], ['copia', 'Duplicar', duplica], ['lixo', 'Remover cômodo', apaga]];
    const erra = c && foraDoLugar(); if (erra && doComodo(c).some(o => erra.has(o.id))) { h = h.replace('</h3>', `</h3><p class="nota alerta">Há móveis um em cima do outro ou atravessando a parede, em vermelho na planta.</p>`); chips.unshift(['movel', 'Arrumar móveis', () => arrumaComodo(o)]); }
  }
  const foco = d.contains(document.activeElement) && document.activeElement.getAttribute('role') === 'radio' ? [...d.querySelectorAll('[role=radio]')].indexOf(document.activeElement) : -1;
  d.innerHTML = h;
  d.querySelectorAll('[data-abre]').forEach(b => { const [i, l] = b.dataset.abre.split(',').map(Number); miniPorta(b.firstChild, o, !!i, l); b.onclick = () => { o.inv = !!i; o.lado = l; grava(); }; });
  d.querySelectorAll('[data-frente]').forEach(b => b.onclick = () => { const c = caixaCasa(faces, proj), r = c && recuos(o, c); o.frente = +b.dataset.frente; if (r) poeRecuos(o, c, r); refazJardim(o); grava(); mostraTudo(); });
  d.querySelectorAll('[data-muro]').forEach(b => b.onclick = () => { o.muro = +b.dataset.muro; grava(); });
  d.querySelectorAll('[data-tipo]').forEach(b => b.onclick = () => mudaTipo(o, b.dataset.tipo));
  d.querySelectorAll('[data-piso]').forEach(b => b.onclick = () => { o.piso = b.dataset.piso; grava(); });
  d.querySelectorAll('[data-corp]').forEach(b => b.onclick = () => { if (b.dataset.corp) o.parede = b.dataset.corp; else delete o.parede; grava(); });
  d.querySelectorAll('[data-mob]').forEach(b => b.onclick = () => aplicaModelo(o, b.dataset.mob));
  d.querySelectorAll('[data-comum]').forEach(b => b.onclick = () => { const q = COMUNS[o.tipo][b.dataset.comum], w = proj.paredes.find(p => p.id === o.parede); o.larg = Math.min(q[0], dist(w.a, w.b)); if (q[1]) { o.alt = q[1]; o.peitoril = q[2]; } o.t = encaixa(w, o.t, o.larg); grava(); });
  d.querySelectorAll('[role=radiogroup]').forEach(g => {
    const l = [...g.querySelectorAll('[role=radio]')], m = l.find(b => b.ariaChecked === 'true') || l[0]; l.forEach(b => { b.tabIndex = b === m ? 0 : -1; });
    g.onkeydown = e => { const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!s) return; e.preventDefault(); e.stopPropagation(); const n = l[(l.indexOf(document.activeElement) + s + l.length) % l.length]; n.focus(); n.click(); };
  });
  if (foco >= 0) d.querySelectorAll('[role=radio]')[foco]?.focus();
  if (celular() && sel.k !== 'varios') chips.unshift(['edita', sel.k === 'comodo' ? 'Editar e mobiliar' : sel.k === 'abertura' || sel.k === 'terreno' ? 'Opções' : 'Medidas', () => painel(true, true)]);
  $('#chips').hidden = !chips.length; $('#chips').innerHTML = chips.map(c => `<button>${svg(c[0])}${c[1]}</button>`).join('');
  $$('#chips button').forEach((b, i) => b.onclick = chips[i][2]);
  d.querySelectorAll('[data-p]').forEach(i => i.onchange = () => mudaProp(o, i.dataset.p, i.type === 'checkbox' ? i.checked : i.value));
}
const LIM = { l: [5, 2000], p: [2, 2000], a: [1, 600], larg: [30, 1000], alt: [30, 500], peitoril: [1, 300], esp: [5, 60] };
function mudaProp(o, k, v) {
  if (k === 'cor' || k === 'parede' || k === 'piso' || k === 'azulejo' || k === 'carro' || k === 'gente') o[k] = v;
  else if (k === 'opf') o.op = v / 100;
  else if (k === 'nome') o.nome = v.trim() || 'Cômodo';
  else {
    const n = lePonto(v);
    if (!Number.isFinite(n)) { avisa('Digite um número.'); propriedades(); return; }
    if (k.startsWith('r_')) { poeRecuos(o, caixaCasa(faces, proj), { [k.slice(2)]: Math.max(0, Math.min(1e4, n * 100)) }); grava(); return mostraTudo(); }
    if (k === 'cx' || k === 'cy') return medeComodo(o, k[1], n * 100);
    if (k === 'graus') o.rot = n * Math.PI / 180;
    else if (k === 'comp') {
      const c = dist(o.a, o.b), nv = Math.max(10, Math.min(1e4, n * 100)), ab = guardaAberturas();
      movePonta({ ...o.b }, { x: o.a.x + (o.b.x - o.a.x) * nv / c, y: o.a.y + (o.b.y - o.a.y) * nv / c }); refazAberturas(ab);
    } else { o[k] = Math.max(LIM[k][0], Math.min(LIM[k][1], n)); if (k === 'larg') { const w = proj.paredes.find(w => w.id === o.parede); o.larg = Math.min(o.larg, dist(w.a, w.b)); } }
  }
  grava();
}

const miniatura = (c, tipo) => {
  const u = 2, x = c.getContext('2d'), o = novoMovel(tipo, 0, 0); c.width = 72 * u; c.height = 54 * u;
  const z = Math.min(64 / o.l, 48 / o.p, .6) * u; x.translate(c.width / 2, c.height / 2); x.scale(z, z); desenhaMovel(x, o, 1.2 * u / z);
};
function abaMoveis() {
  const d = $('#conteudo');
  if (d.dataset.aba === 'moveis') return;
  d.innerHTML = '<input type="search" id="busca" placeholder="Buscar móvel" aria-label="Buscar móvel"><div id="lm"></div>';
  const lista = () => {
    const limpa = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), b = limpa(busca);
    const h = CATS.map((c, i) => { const l = Object.entries(MOVEIS).filter(([, o]) => o.c === i && limpa(o.n).includes(b)); return l.length ? `<details class="grupo" data-g="m:${c}"${b || !recolhidos.has('m:' + c) ? ' open' : ''}><summary>${c}<small>${l.length}</small></summary><div class="grade">${l.map(([k, o]) => `<button data-mv="${k}"><canvas></canvas>${o.n}</button>`).join('')}</div></details>` : ''; }).join('');
    $('#lm').innerHTML = h || '<p class="vazio">Nenhum móvel com esse nome.</p>';
    if (!b) $$('#lm .grupo').forEach(x => x.ontoggle = () => recolhe(x.dataset.g, x.open));
    $$('#lm [data-mv]').forEach(b => {
      miniatura(b.firstChild, b.dataset.mv);
      b.onclick = () => {
        tipoMovel = b.dataset.mv;
        if (matchMedia('(hover: hover)').matches && !celular()) { fant = null; escolhe('movel'); return; }
        const o = { ...novoMovel(tipoMovel, arr(vis.x), arr(vis.y)), id: novoId() }; proj.moveis.push(o); sel = { k: 'movel', id: o.id }; painel(false); escolhe('sel', true); grava();
      };
    });
  };
  $('#busca').value = busca; $('#busca').oninput = e => { busca = e.target.value; lista(); }; lista();
}
function abaComodos() {
  const l = faces.comodos.map(c => ({ c, r: metaDe(c, proj.comodos) }));
  $('#conteudo').innerHTML = `<div class="rot">Adicionar cômodo pronto</div><div class="opc">${botoesAmbiente('data-pronto')}</div><h4>Área externa</h4><button class="linha" id="bTerreno"><i style="background:#a9c98a"></i><b>${proj.terreno ? 'Terreno' : 'Criar terreno com muro e rua'}</b><span>${proj.terreno ? m((proj.terreno.x1 - proj.terreno.x0) * (proj.terreno.y1 - proj.terreno.y0) / 100) + ' m²' : ''}</span></button><h4>Nesta planta</h4>` + (l.length ? l.map(({ c, r }) => `<button class="linha" data-c="${r.id}"><i style="background:${PISOS[r.piso].cor}"></i><b>${esc(r.nome)}</b><span>${m(c.area / 100)} m²</span></button>`).join('') + '<p class="nota">Clique em um cômodo para mudar nome, medidas e piso, ou para mobiliar.</p>'
    : '<p class="vazio">Os cômodos aparecem aqui quando as paredes fecham um espaço.</p>');
  $('#bTerreno').onclick = () => { escolhe('sel', true); if (!proj.terreno) criaTerreno(); else { sel = { k: 'terreno' }; atualiza(); } if (celular() && proj.terreno) painel(true, true); };
  $$('#conteudo [data-pronto]').forEach(b => b.onclick = () => { escolhe('sel', true); painel(false); comodoPronto(b.dataset.pronto); });
  $$('#conteudo [data-c]').forEach(b => b.onclick = () => { escolhe('sel', true); sel = { k: 'comodo', id: b.dataset.c }; atualiza(); if (celular()) painel(true, true); });
}
const reais = v => v.toLocaleString(LOC, { style: 'currency', currency: 'BRL' });
/** Aceita 1.234,56, 1234,56 e 1234.56. */
const leReais = t => { t = String(t).replace(/[^\d.,]/g, ''); return parseFloat(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t); };
const n1 = v => v.toLocaleString(LOC, { maximumFractionDigits: 1 }), n2 = v => v.toLocaleString(LOC, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantidades = () => ({ ...calcula(proj, faces), ...calculaExterno(proj, faces), ...calculaInstalacoes(proj, faces) });
/** Lista de materiais em grupos: [título, [nome, quantidade, detalhe, chave do preço]]. */
function gruposMateriais(r) {
  const c = { ...CFG, ...proj.cfg }, dm = `${c.demaos} ${c.demaos === 1 ? 'demão' : 'demãos'}`;
  return [
    ['Medidas', [
      proj.terreno && ['Terreno', n2((proj.terreno.x1 - proj.terreno.x0) * (proj.terreno.y1 - proj.terreno.y0) / 1e4) + ' m²', `a casa ocupa ${n1(r.construida * 1e6 / ((proj.terreno.x1 - proj.terreno.x0) * (proj.terreno.y1 - proj.terreno.y0)))}%`],
      ['Área construída', n2(r.construida) + ' m²'],
      ['Área interna', n2(r.piso) + ' m²'],
    ]],
    ['Fundação e estrutura da casa', r.estColunas > 0 ? [
      ['Sapatas', r.estColunas, `de 80 × 80 × 30 cm, uma por coluna: ${n2(r.estSapatas)} m³ de concreto`],
      ['Viga baldrame', n2(r.estViga) + ' m³', `${n2(r.estComp)} m de 15 × 30 cm, embaixo de todas as paredes`],
      ['Colunas', r.estColunas, `de 15 × 30 cm, nos encontros de parede e no máximo a cada ${n2(c.casaColuna)} m: ${n2(r.estConcCol)} m³ de concreto`],
      ['Viga do topo', n2(r.estViga) + ' m³', `${n2(r.estComp)} m de 15 × 30 cm, em cima de todas as paredes`],
      ['Cimento da estrutura', `${r.estCimento} ${r.estCimento === 1 ? 'saco' : 'sacos'}`, `de 50 kg, para ${n2(r.estConcreto)} m³ de concreto, com 10% de perda`, 'estCimento'],
      ['Areia da estrutura', n2(r.estAreia) + ' m³', 'para o concreto', 'estAreia'], ['Brita da estrutura', n2(r.estBrita) + ' m³', 'para o concreto', 'estBrita'],
      ['Aço da estrutura', n1(r.estAco) + ' kg', 'barras de 10 mm, estribos de 5 mm e malha de 8 mm nas sapatas', 'estAco'],
      ['Madeira para forma', n2(r.estForma) + ' m²', 'vigas e colunas, sem reaproveitar', 'estForma'],
    ] : []],
    ['Paredes e telhado', [
      ['Blocos', r.blocos.toLocaleString(LOC) + ' un', `${n2(r.areaBlocos)} m² de parede, sem colunas e viga, com 5% de perda`, 'blocos'],
      ['Cimento', `${r.cimento} ${r.cimento === 1 ? 'saco' : 'sacos'}`, 'de 50 kg: assentamento, reboco e contrapiso de 4 cm', 'cimento'],
      ['Areia', n2(r.areia) + ' m³', 'para as mesmas massas', 'areia'],
      r.telhado > 0 && ['Telhas', r.telhas.toLocaleString(LOC) + ' un', `${n2(r.telhado)} m² com o beiral, ${n1(c.telhas)} por m², com 10% de perda`, 'telhas'],
      r.telhado > 0 && ['Madeiramento do telhado', n2(r.telhado) + ' m²', 'estrutura de duas águas', 'madeirame'],
      r.laje > 0 && ['Laje impermeabilizada', n2(r.laje) + ' m²', 'cobertura de casa que não é um retângulo', 'laje'],
    ]],
    ['Acabamento', [
      r.caixas > 0 && ['Piso', n2(r.pisoCompra) + ' m²', `${r.caixas} ${r.caixas === 1 ? 'caixa' : 'caixas'} de ${n2(c.caixa)} m², com ${c.perda}% de perda`, 'piso'],
      r.cola > 0 && ['Argamassa colante', `${r.cola} ${r.cola === 1 ? 'saco' : 'sacos'}`, `de 20 kg, para ${n2(r.colado)} m² de piso e revestimento`, 'cola'],
      r.cola > 0 && ['Rejunte', n1(r.rejunte) + ' kg', 'piso e revestimento', 'rejunte'],
      ['Rodapé', n2(r.rodape) + ' m', `com ${c.perda}% de perda`, 'rodape'],
      r.azulejo > 0 && ['Revestimento de parede', n2(r.azulejoCompra) + ' m²', `com ${c.perda}% de perda`, 'azulejo'],
      ['Tinta interna', n1(r.tinta) + ' L', `${n2(r.pintura)} m² de parede, ${dm}`, 'tinta'],
      ['Tinta do teto', n1(r.tintaTeto) + ' L', `${n2(r.teto)} m², ${dm}`, 'tintaTeto'],
      ['Tinta externa', n1(r.tintaExterna) + ' L', `${n2(r.externa)} m² de parede, ${dm}`, 'tintaExterna'],
      ['Portas', r.portas, '', 'portas'],
      ['Janelas', r.janelas, '', 'janelas'],
    ]],
    ['Elétrica', [
      ['Pontos de luz', r.luzes, 'um a cada 15 m² por cômodo' + (proj.terreno ? ', mais um na fachada' : ''), 'luzes'],
      ['Interruptores', r.interruptores, '', 'interruptores'], ['Tomadas', r.tomadas, 'mínimo da norma para cada cômodo', 'tomadas'],
      ['Caixinhas de parede', r.caixinhas, '4 × 2, para interruptores, tomadas e chuveiros', 'caixinhas'],
      ['Quadro de distribuição', 1, `para ${r.circuitos} circuitos, com DR e DPS`, 'quadroLuz'],
      ['Disjuntores', r.disjuntores, `geral, ${r.cirLuz} de luz, ${r.cirTomada} de tomadas${r.chuveiros ? ` e ${r.chuveiros} de chuveiro` : ''}`, 'disjuntores'],
      ['Fio de 1,5 mm²', n1(r.fio15) + ' m', 'iluminação, 3 fios', 'fio15'], ['Fio de 2,5 mm²', n1(r.fio25) + ' m', 'tomadas, 3 fios', 'fio25'],
      r.fio6 > 0 && ['Fio de 6 mm²', n1(r.fio6) + ' m', 'chuveiros, 3 fios', 'fio6'], r.fio10 > 0 && ['Fio de 10 mm²', n1(r.fio10) + ' m', 'da rua até o quadro, 3 fios', 'fio10'],
      ['Eletroduto', n1(r.eletroduto) + ' m', 'conduíte de 25 mm', 'eletroduto'], r.chuveiros > 0 && ['Chuveiro elétrico', r.chuveiros, '', 'chuveiros'],
    ]],
    ['Hidráulica', r.pontosAgua > 0 ? [
      ["Caixa d'água", r.caixaAgua.toLocaleString(LOC) + ' L', `1 dia de reserva para ${r.pessoas} pessoas`, 'caixaAgua'],
      ['Cano de água de 25 mm', n1(r.cano25) + ' m', 'água fria, com as descidas', 'cano25'], ['Registro de gaveta', r.regGaveta, 'um por cômodo com água', 'regGaveta'], r.regPressao > 0 && ['Registro de pressão', r.regPressao, 'um por chuveiro', 'regPressao'],
      ['Cano de esgoto de 100 mm', n1(r.esgoto100) + ' m', proj.terreno ? 'dos vasos até a rua' : 'dos vasos até fora da casa', 'esgoto100'], r.esgoto50 > 0 && ['Cano de esgoto de 50 mm', n1(r.esgoto50) + ' m', 'pias, box, tanque e máquina', 'esgoto50'],
      r.ventilacao > 0 && ['Cano de ventilação de 50 mm', n1(r.ventilacao) + ' m', 'um por banheiro, até o telhado', 'ventilacao'], r.ralos > 0 && ['Caixa sifonada', r.ralos, 'ralo de banheiro e área de serviço', 'ralos'],
      r.caixaGordura > 0 && ['Caixa de gordura', r.caixaGordura, 'para a pia da cozinha', 'caixaGordura'], ['Caixa de inspeção', r.caixaInspecao, 'uma a cada 15 m de esgoto', 'caixaInspecao'],
      r.vasos > 0 && ['Vaso sanitário', r.vasos, '', 'vasos'], r.cubas > 0 && ['Pias e cubas', r.cubas, 'banheiro e cozinha', 'cubas'], r.tanques > 0 && ['Tanque', r.tanques, '', 'tanques'],
      r.torneiras > 0 && ['Torneiras', r.torneiras, proj.terreno ? 'com a da máquina e uma no jardim' : 'com a da máquina de lavar, se houver', 'torneiras'],
    ] : []],
    ['Muro e área externa', [
      r.muro > 0 && ['Fundação do muro', n2(r.fundacao) + ' m³', `${n2(r.fundComp)} m corridos de ${n2(r.fundLado)} × ${n2(r.fundLado)} m, também sob os portões`],
      r.muro > 0 && ['Colunas do muro', r.colunas, `de 15 × 15 cm, no máximo a cada ${n2(c.muroColuna)} m: ${n2(r.concretoColunas)} m³ de concreto`],
      r.muro > 0 && ['Viga do topo do muro', n2(r.viga) + ' m³', `${n2(r.muro)} m de 0,15 × 0,15 m`],
      r.muro > 0 && ['Cimento do muro', `${r.cimentoMuro} ${r.cimentoMuro === 1 ? 'saco' : 'sacos'}`, 'de 50 kg: fundação, colunas, viga, assentamento e reboco dos dois lados', 'cimentoMuro'],
      r.muro > 0 && ['Areia do muro', n2(r.areiaMuro) + ' m³', 'para o concreto, o assentamento e o reboco', 'areiaMuro'],
      r.muro > 0 && ['Brita do muro', n2(r.britaMuro) + ' m³', 'para o concreto', 'britaMuro'],
      r.muro > 0 && ['Aço do muro', n1(r.acoMuro) + ' kg', 'barras de 10 e 8 mm, com estribos de 5 mm', 'acoMuro'],
      r.muro > 0 && ['Blocos do muro', r.blocosMuro.toLocaleString(LOC) + ' un', `${n2(r.muro)} m de muro com ${n2(r.muroAlt)} m de altura, sem colunas e viga, com 5% de perda`, 'blocosMuro'],
      r.muro > 0 && ['Acabamento do topo do muro', n2(r.capaMuro) + ' m', 'pingadeira ou capa de concreto', 'capaMuro'],
      r.muro > 0 && ['Tinta do muro', n1(r.tintaMuro) + ' L', `${n2(r.muroArea * 2)} m², os dois lados, ${dm}`, 'tintaMuro'],
      r.portaoCarro > 0 && ['Portão de carro', r.portaoCarro, `${n2(r.portaoCarroLarg)} × ${n2(r.muroAlt)} m`, 'portaoCarro'],
      r.portaoGente > 0 && ['Portão de pedestre', r.portaoGente, `${n2(r.portaoGenteLarg)} × ${n2(r.muroAlt)} m`, 'portaoGente'],
      r.calcada > 0 && ['Calçada e caminhos', n2(r.calcada) + ' m²', [[r.calcadaRua, 'na rua'], [r.caminhos, 'nas entradas'], [r.calcadaCasa, 'em volta da casa']].filter(([v]) => v > .005).map(([v, t]) => `${n2(v)} ${t}`).join(', '), 'calcada'],
    ]],
    ['Mão de obra', [
      ['Mão de obra da casa', n2(r.construida) + ' m²', 'pela área construída', 'obra'],
      ['Mão de obra elétrica', `${r.pontosEletrica} pontos`, 'luz, interruptores, tomadas e chuveiros', 'pontosEletrica'], r.pontosAgua > 0 && ['Mão de obra hidráulica', `${r.pontosAgua} ${r.pontosAgua === 1 ? 'ponto' : 'pontos'}`, 'pontos de água, com o esgoto', 'pontosAgua'],
      r.muro > 0 && ['Mão de obra do muro', n2(r.muroArea) + ' m²', 'pela área do muro', 'obraMuro'],
    ]],
  ].map(([t, l]) => [t, l.filter(Boolean)]).filter(([, l]) => l.length);
}
const soma$ = (l, cu) => l.reduce((s, [, , , k]) => s + (cu.itens[k] || 0), 0);
/** Planilha para Excel e Google Planilhas. O custo é uma fórmula: muda sozinho ao trocar o preço. */
function planilha(r, cu) {
  const q = t => { t = String(t); if (/^[=+@-]/.test(t)) t = "'" + t; return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }, nu = v => String(Math.round(v * 1e4) / 1e4).replace('.', ','), pr = proj.cfg.precos || {};
  const t = [[q(proj.nome)], [], ['Grupo', 'Item', 'Quantidade', 'Unidade', 'Preço unitário', 'Custo', 'Detalhe']], contas = [];
  for (const [gr, l] of gruposMateriais(r)) for (const [a, b, s, k] of l) {
    const n = t.length + 1; if (k) { contas.push('F' + n); t.push([gr, a, nu(PRECOS[k][1](r, proj.cfg)), PRECOS[k][0], pr[k] ? nu(pr[k]) : '', `=C${n}*E${n}`, q(s || '')]); }
    else { const [v, ...u] = String(b).split(' '); t.push([gr, a, v.replace(/\./g, ''), u.join(' '), '', '', q(s || '')]); }
  }
  t.push(['', 'Total estimado', '', '', '', '=' + contas.join('+'), '']);
  t.push([], ['Cômodo', '', 'Piso (m²)', '', 'Perímetro (m)', 'Parede (m²)']); for (const c of r.comodos) t.push([q(c.nome), '', nu(c.area), '', nu(c.perimetro), nu(c.parede)]);
  return '\ufeff' + t.map(l => l.join(';')).join('\r\n');
}
// grupos recolhidos da lista de móveis e da de materiais; lembra entre visitas
const recolhidos = new Set((() => { try { return JSON.parse(localStorage.getItem('planta.recolhidos')) || []; } catch { return []; } })());
const recolhe = (k, aberto) => { recolhidos[aberto ? 'delete' : 'add'](k); try { localStorage.setItem('planta.recolhidos', JSON.stringify([...recolhidos])); } catch {} };
function abaMateriais() {
  const d = $('#conteudo');
  if (!faces.comodos.length) { d.innerHTML = '<p class="vazio">Feche um cômodo com paredes para calcular os materiais.</p>'; return; }
  const r = quantidades(), gs = gruposMateriais(r), c = { ...CFG, ...proj.cfg }, pr = c.precos || {}, cu = custos(r, c), cf = (r, k, v) => `<label>${r}<input data-c="${k}" inputmode="decimal" value="${String(v).replace('.', ',')}"></label>`;
  const foco = d.contains(document.activeElement) && document.activeElement.dataset.preco;
  d.innerHTML = `<p class="nota">Digite os preços da sua região para ver o custo. Eles não vão no link de compartilhar.</p>
    ${gs.map(([t, l]) => `<details class="grupo" data-g="${t}"${recolhidos.has(t) ? '' : ' open'}><summary>${t}<b>${soma$(l, cu) ? reais(soma$(l, cu)) : ''}</b></summary><table class="mat">${l.map(([a, b, s, k]) => `<tr><td>${a}${s ? `<small>${s}</small>` : ''}${k ? `<label class="preco">R$<input data-preco="${k}" inputmode="decimal" placeholder="0,00" value="${pr[k] ? n2(pr[k]) : ''}" aria-label="Preço de ${a.toLowerCase()} por ${PRECOS[k][0]}">por ${PRECOS[k][0]}</label>` : ''}</td><td>${b}${cu.itens[k] ? `<b>${reais(cu.itens[k])}</b>` : ''}</td></tr>`).join('')}</table></details>`).join('')}
    ${cu.total ? `<div class="total"><span>Total estimado<small>só dos itens com preço</small></span><b>${reais(cu.total)}</b></div>` : ''}
    <div class="botoes"><button id="copiaLista">${svg('copia')}Copiar</button><button id="planilha">Planilha</button><button id="pdfLista">PDF</button></div>
    <h4>Ajuste do cálculo</h4><div class="campos">${cf('Pé-direito (m)', 'peDireito', c.peDireito / 100)}${cf('Perda (%)', 'perda', c.perda)}${cf('Caixa (m²)', 'caixa', c.caixa)}${cf('Demãos', 'demaos', c.demaos)}${cf('m² por litro', 'rendimento', c.rendimento)}${cf('Blocos/m²', 'blocos', c.blocos)}${cf('Colunas da casa (m)', 'casaColuna', c.casaColuna)}${r.telhado > 0 ? cf('Telhas/m²', 'telhas', c.telhas) : ''}${r.muro > 0 ? cf('Colunas do muro (m)', 'muroColuna', c.muroColuna) + cf('Fund. do muro (cm)', 'muroFund', fundacao(c, proj.terreno.muro)) : ''}<label class="todo">Cor das paredes no 3D<input type="color" data-c="corParede" value="${c.corParede}"></label></div>
    <p class="nota">Elétrica e hidráulica são estimadas pelos cômodos e pelas peças da planta, sem água quente nem ar-condicionado. Conexões, cola e fita não entram. O projeto é de um profissional habilitado.</p>
    <p class="nota">A estrutura da casa${r.muro > 0 ? ' e a do muro usam' : ' usa'} medidas comuns de obra térrea e não ${r.muro > 0 ? 'são' : 'é'} um cálculo estrutural. O solo, os vãos, a laje e a altura podem pedir mais: quem define é um engenheiro.</p>
    <p class="nota">Estimativa para orçamento. Confirme as quantidades com quem vai executar a obra.</p>`;
  d.querySelectorAll('.grupo').forEach(x => x.ontoggle = () => recolhe(x.dataset.g, x.open));
  $('#planilha').onclick = () => { baixa(new Blob([planilha(r, cu)], { type: 'text/csv;charset=utf-8' }), arquivoNome('-materiais.csv')); avisa('Planilha salva. Abra no Excel ou no Google Planilhas.'); };
  if (foco) { const i = d.querySelector(`[data-preco=${foco}]`); i?.focus(); i?.select(); }
  d.querySelectorAll('[data-preco]').forEach(i => {
    i.onkeydown = e => { if (e.key === 'Enter') { const t = [...d.querySelectorAll('[data-preco]')]; (t[t.indexOf(i) + 1] || i).focus(); } };
    // espera o foco ir para o próximo campo antes de redesenhar
    i.onchange = () => { const v = leReais(i.value); setTimeout(() => { proj.cfg = confere({ paredes: [], cfg: { ...proj.cfg, precos: { ...proj.cfg.precos, [i.dataset.preco]: v || 0 } } }).cfg; grava(); }); };
  });
  $('#copiaLista').onclick = async () => {
    const t = `${proj.nome}\n` + gs.map(([t, l]) => [t, l.filter(([, , , k]) => !/^(obra|pontos)/.test(k) || cu.itens[k])]).filter(([, l]) => l.length).map(([t, l]) => `\n${t.toUpperCase()}\n` + l.map(([a, b, s, k]) => `${a}: ${b}${s ? ` (${s})` : ''}${cu.itens[k] ? ` = ${reais(cu.itens[k])}` : ''}`).join('\n')).join('\n') + (cu.total ? `\n\nTotal estimado: ${reais(cu.total)}` : '');
    try { await navigator.clipboard.writeText(t); avisa('Lista copiada.'); } catch { avisa('O navegador não deixou copiar.'); }
  };
  $('#pdfLista').onclick = pdf;
  d.querySelectorAll('[data-c]').forEach(i => i.onchange = () => {
    const k = i.dataset.c, v = k === 'corParede' ? i.value : lePonto(i.value) * (k === 'peDireito' ? 100 : 1);
    proj.cfg = confere({ paredes: [], cfg: { ...proj.cfg, [k]: Number.isNaN(v) ? proj.cfg[k] : v } }).cfg; grava();
  });
}

function atualiza() {
  if (sel && !acha(sel)) sel = null;
  if (!/movel|varios/.test(sel?.k)) somando = false;
  $('#bDesfaz').disabled = !hist.length; $('#bRefaz').disabled = !fut.length;
  if (document.activeElement !== $('#nome')) $('#nome').value = proj.nome;
  $$('#abas [data-aba]').forEach(b => { b.classList.toggle('on', b.dataset.aba === aba); b.setAttribute('aria-selected', b.dataset.aba === aba); });
  propriedades(); ({ moveis: abaMoveis, comodos: abaComodos, materiais: abaMateriais })[aba](); $('#conteudo').dataset.aba = aba;
  mostraDica(); pinta();
}

/* ---------- menu, arquivos e PDF ---------- */
let tAviso;
function avisa(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), 3200); }
const arquivoNome = ext => (proj.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'planta') + ext;
function baixa(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

/** Desenha a planta num canvas novo, com margem para as medidas. */
function folha(z, u, p = proj, f = faces, cts = cotas) {
  const c = caixaDe(p, f), b = 46 * u, k = document.createElement('canvas');
  k.width = Math.ceil((c.x1 - c.x0) * z + 2 * b); k.height = Math.ceil((c.y1 - c.y0) * z + 2 * b);
  desenha(k.getContext('2d'), p, f, { z, u, ox: b - c.x0 * z, oy: b - c.y0 * z, l: k.width, a: k.height }, { cores: { ...CLARO, papel: '#ffffff' }, cotas: cts, exato: true });
  return k;
}
function pdf() {
  if (!proj.paredes.length) return avisa('Desenhe a planta primeiro.');
  const c = caixaDe(proj, faces), L = (c.x1 - c.x0) * 10, A = (c.y1 - c.y0) * 10, dpmm = 9, u = dpmm * .27, marg = 2 * 46 * .27;
  let esc1 = 0, paisagem = false;
  for (const e of [50, 75, 100, 125, 150, 200, 250, 500, 1000]) {
    if (L / e + marg <= 190 && A / e + marg <= 240) { esc1 = e; break; }
    if (L / e + marg <= 277 && A / e + marg <= 155) { esc1 = e; paisagem = true; break; }
  }
  if (!esc1) return avisa('A planta é grande demais para uma folha A4.');
  const k = folha(10 / esc1 * dpmm, u), r = quantidades(), cu = custos(r, proj.cfg), gs = gruposMateriais(r).map(([t, l]) => [t, l.filter(([, , , k]) => !/^(obra|pontos)/.test(k) || cu.itens[k])]).filter(([, l]) => l.length), linhas = r.comodos.length + gs.reduce((s, [, l]) => s + l.length + 1, 0);
  $('#impressao').innerHTML = `<style>@page{size:A4 ${paisagem ? 'landscape' : 'portrait'};margin:10mm}</style>
    <div class="folha"><h1>${esc(proj.nome)}</h1><p>Escala 1:${esc1} · medidas em metros · imprima em tamanho real (100%)</p><img alt="" style="width:${k.width / dpmm}mm;height:${k.height / dpmm}mm" src="${k.toDataURL('image/png')}"></div>
    <div class="folha${linhas > 26 && linhas <= 40 ? ' justa' : ''}"><h1>${linhas > 40 ? 'Cômodos' : 'Cômodos e materiais'}</h1><p>${esc(proj.nome)}</p>
    <table><tr><th>Cômodo</th><th>Piso (m²)</th><th>Perímetro (m)</th><th>Parede (m²)</th></tr>${r.comodos.map(q => `<tr><td>${esc(q.nome)}</td><td>${n2(q.area)}</td><td>${n2(q.perimetro)}</td><td>${n2(q.parede)}</td></tr>`).join('')}</table>
    ${linhas > 40 ? `</div><div class="folha justa"><h1>Materiais estimados</h1><p>${esc(proj.nome)}</p>` : '<h2>Materiais estimados</h2>'}<table>${gs.map(([t, l]) => `<tr class="gr"><th>${t}</th><th></th>${cu.total ? `<th>${soma$(l, cu) ? reais(soma$(l, cu)) : ''}</th>` : ''}</tr>` + l.map(([a, b, s, k]) => `<tr><td>${a}${s ? `<small>${s}</small>` : ''}</td><td>${b}</td>${cu.total ? `<td>${cu.itens[k] ? reais(cu.itens[k]) : ''}</td>` : ''}</tr>`).join('')).join('')}${cu.total ? `<tr><td><b>Total estimado</b></td><td></td><td><b>${reais(cu.total)}</b></td></tr>` : ''}</table>
    <p>Estimativa para orçamento. Não substitui projeto de arquiteto ou engenheiro. Feito em paulomunari.com.br/planta-baixa</p></div>`;
  const img = $('#impressao img'), t = document.title;
  img.decode().catch(() => {}).then(() => { evento('pdf'); document.title = arquivoNome(''); window.print(); document.title = t; });
}

async function compartilha() {
  evento('compartilhar_link');
  if (!proj.paredes.length) return avisa('Desenhe a planta primeiro.');
  if (!window.CompressionStream) return avisa('Este navegador não cria o link. Use “Salvar arquivo” no menu.');
  const url = location.origin + location.pathname + '#p=' + await codifica(proj);
  if (url.length > 30000) return avisa('A planta é grande demais para um link. Use “Salvar arquivo” no menu.');
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: proj.nome, text: 'Veja a planta em 3D: ' + proj.nome, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); avisa('Link copiado. Quem abrir vê a planta em 3D.'); }
  catch { $('#campoLink').value = url; $('#dLink').showModal(); $('#campoLink').select(); }
}
/** Abre a planta que veio no link, sem mexer na que está salva neste navegador. */
async function abreLink() {
  const t = location.hash.match(/^#p=(.+)$/)?.[1]; if (!t) return false;
  try { const p = confere(await decodifica(t)); visita = true; carrega(p, false); escolhe('sel'); $('#visita').hidden = false; if (!localStorage.getItem(CHAVE)) { $('#visita span').textContent = 'Você abriu a planta de um link.'; $('#visitaSai').textContent = 'Fazer a minha'; } pinta(); abre3d(); return true; }
  catch { history.replaceState(null, '', location.pathname); avisa('Este link está incompleto ou não é de uma planta.'); return false; }
}
function fimVisita(fica) {
  visita = false; $('#visita').hidden = true; history.replaceState(null, '', location.pathname);
  if (fica) { let a = null; try { a = localStorage.getItem(CHAVE); } catch {} salva(); if (a) { hist.unshift(a); atualiza(); avisa('Planta guardada. A sua anterior volta com Desfazer.'); } else avisa('Planta guardada neste navegador.'); }
  else location.reload();
}
$('#visitaFica').onclick = () => fimVisita(true); $('#visitaSai').onclick = () => fimVisita(false);
addEventListener('hashchange', () => { if (location.hash.startsWith('#p=')) location.reload(); });

const acoes = {
  link: compartilha,
  novo: () => abreNovo(), abrir: () => $('#arquivo').click(),
  fundo: () => { if (proj.fundo && imagemDe(proj.fundo.id)) { escolhe('sel', true); sel = { k: 'fundo' }; atualiza(); } else $('#imagem').click(); },
  salvar: () => { baixa(new Blob([JSON.stringify(proj.fundo ? { ...proj, imagem: dadosDe(proj.fundo.id) } : proj)], { type: 'application/json' }), arquivoNome('.json')); avisa('Arquivo salvo.'); },
  pdf, png: () => { if (!proj.paredes.length && !proj.moveis.length) return avisa('Desenhe a planta primeiro.'); const c = caixaDe(proj, faces), z = Math.min(3, 3600 / Math.max(c.x1 - c.x0, c.y1 - c.y0)); folha(z, 2).toBlob(b => baixa(b, arquivoNome('.png'))); },
  cotas: () => { cotas = !cotas; $('#mCotas').textContent = cotas ? 'Esconder medidas' : 'Mostrar medidas'; pinta(); },
  tema: () => $('#bTema').click(),
  ajuda: () => $('#dAjuda').showModal(),
};
const menu = a => { $('#menu').hidden = !a; $('#bMenu').setAttribute('aria-expanded', a); };
$('#bMenu').onclick = e => { e.stopPropagation(); menu($('#menu').hidden); };
addEventListener('pointerdown', e => { if (!e.target.closest('#menu, #bMenu')) menu(false); });
$$('#menu [data-m]').forEach(b => b.onclick = () => { menu(false); acoes[b.dataset.m](); });
$('#arquivo').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (/^image\/|pdf$/.test(f.type)) return poeFundo(f);
  try { if (f.size > 12e6) throw 0; const j = JSON.parse(await f.text()), p = confere(j); if (p.fundo) await recupera(p.fundo.id, j.imagem); carrega(p); escolhe('sel'); avisa('Projeto aberto.'); } catch { avisa('Este arquivo não é uma planta salva aqui.'); }
};
$('#imagem').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) poeFundo(f); };
$('#nome').onchange = e => { proj.nome = e.target.value.trim() || 'Minha planta'; e.target.blur(); grava(); };
$('#nome').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('#bDesfaz').onclick = () => volta(hist, fut); $('#bRefaz').onclick = () => volta(fut, hist);
$('#zMais').onclick = () => aproxima(1.25); $('#zMenos').onclick = () => aproxima(.8); $('#zTudo').onclick = enquadra;
$('#bLink').onclick = compartilha;
$('#bTema').onclick = () => { const t = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'; document.documentElement.dataset.tema = t; try { localStorage.setItem('tema', t); } catch {} corTema(); pinta(); };
const corTema = () => { $('meta[name=theme-color]').content = document.documentElement.dataset.tema === 'escuro' ? '#1b2128' : '#ffffff'; };

function abreNovo() {
  for (const b of $$('[data-modelo]')) {
    const c = b.querySelector('canvas'), x = c.getContext('2d'), p = MODELOS[b.dataset.modelo](); x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, 240, 170);
    if (p.paredes.length) { p.moveis = p.moveis.filter(o => MOVEIS[o.tipo].c !== 5); const k = folha(.5, .2, p, achaComodos(p.paredes).comodos.length ? { ...achaComodos(p.paredes), comodos: achaComodos(p.paredes).comodos.map(q => ({ ...q, area: 0 })) } : faces, false), e = Math.min(224 / k.width, 160 / k.height); x.drawImage(k, 120 - k.width * e / 2, 85 - k.height * e / 2, k.width * e, k.height * e); }
    else { x.strokeStyle = '#cfcabd'; x.lineWidth = 2; x.setLineDash([6, 6]); x.strokeRect(60, 35, 120, 100); }
    b.onclick = () => { $('#dNovo').close(); const np = p0(b.dataset.modelo); np.nome = tr(np.nome); carrega(np); escolhe(b.dataset.modelo === 'vazio' ? 'comodo' : 'sel'); };
  }
  $('#dNovo').showModal();
}
const p0 = k => MODELOS[k]();
$('#comFoto').onclick = () => { $('#dNovo').close(); carrega(MODELOS.vazio()); escolhe('sel'); $('#imagem').click(); };
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

/* ---------- 3D ---------- */
let c3 = null, abrindo = false;
async function abre3d() {
  evento('ver_3d');
  if (abrindo || !$('#v3d').hidden) return;
  if (!proj.paredes.length && !proj.moveis.length) return avisa('Desenhe um cômodo primeiro.');
  abrindo = true;
  try {
    if (!c3) { avisa('Preparando o 3D…'); c3 = await import('./cena3d.js'); await new Promise(r => setTimeout(r, 30)); } cancela(); menu(false); painel(false); $('#v3d').hidden = false;
    if (!c3.abre($('#tela3d'), proj, faces, caixaDe(proj.paredes.length ? { ...proj, moveis: [], terreno: null } : proj, faces))) { $('#v3d').hidden = true; avisa('Este navegador não abriu o 3D. Ligue a aceleração de vídeo ou tente em outro navegador.'); return; }
    $('#aviso').classList.remove('on'); listaComodos(); modo3d('maquete'); setTimeout(() => import('./foto.js').then(f => !$('#v3d').hidden && !revelando && f.aquece()).catch(() => {}), 1500);
  } catch (e) { console.error(e); $('#v3d').hidden = true; avisa('Não consegui abrir o 3D. Confira a internet e tente de novo.'); } finally { abrindo = false; }
}
/** Lista para ir direto a um cômodo e nomes sobre a maquete. */
function listaComodos() {
  const l = faces.comodos.map(c => metaDe(c, proj.comodos)).filter(Boolean), b = r => `<button data-ir="${r.id}">${esc(r.nome)}</button>`;
  $('#ir3d').innerHTML = l.map(b).join(''); $('#nomes3d').innerHTML = l.map(b).join(''); $('#ir3d').innerHTML = `<button data-ir="fora">${proj.terreno ? 'Área externa' : 'Fachada'}</button>` + $('#ir3d').innerHTML;
  $$('#v3d [data-ir]').forEach(x => x.onclick = () => modo3d('passeio', x.dataset.ir));
  c3.nomeia($$('#nomes3d [data-ir]').map(el => ({ el, id: el.dataset.ir })));
}
let aqui = null;
function marcaAqui() { const id = c3.ondeEsta() || 'fora'; if (id === aqui) return; aqui = id; $$('#ir3d [data-ir]').forEach(b => { const s = b.dataset.ir === id; b.classList.toggle('on', s); if (s) { b.setAttribute('aria-current', 'true'); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else b.removeAttribute('aria-current'); }); }
$('#tela3d').addEventListener('dblclick', e => { if (c3 && !$('#nomes3d').hidden) { const id = c3.comodoEm(e.clientX, e.clientY); if (id) modo3d('passeio', id); } });
function modo3d(md, comodo) {
  if (md === 'passeio' && !comodo && sel?.k === 'comodo') comodo = sel.id;
  c3.muda(md, comodo); $('#nomes3d').hidden = md !== 'maquete'; aqui = null; $$('#ir3d .on').forEach(b => b.classList.remove('on')); const anda = md === 'passeio', dedo = matchMedia('(pointer: coarse)').matches;
  $('#mMaquete').classList.toggle('on', !anda); $('#mPasseio').classList.toggle('on', anda); $('#bInteiras').hidden = $('#bTelhado').hidden = anda; mapa(anda); $('#joy').hidden = !(anda && dedo);
  $('#dica3d').textContent = anda ? (dedo ? 'Toque no chão para andar até lá · arraste para olhar' : 'Clique no chão para ir até lá, ou use W A S D (Shift corre) · arraste para olhar') : (dedo ? 'Toque no nome para entrar no cômodo · arraste para girar · dois dedos para zoom' : 'Clique no nome para entrar no cômodo · arraste para girar · roda do mouse para zoom');
}
/** Minimapa: a planta é desenhada uma vez e só a seta se mexe. */
function mapa(liga) {
  const k = $('#mapa'); k.hidden = !liga; c3.ouve(null); if (!liga) return;
  const c = caixaDe(proj.paredes.length ? { ...proj, moveis: [] } : proj, faces), max = celular() ? 118 : 210, u = 2, b = 8, z = Math.min((max - 2 * b) / (c.x1 - c.x0 || 1), (max - 2 * b) / (c.y1 - c.y0 || 1));
  const l = (c.x1 - c.x0) * z + 2 * b, a = (c.y1 - c.y0) * z + 2 * b, f = document.createElement('canvas'), x = k.getContext('2d'), ox = b - c.x0 * z, oy = b - c.y0 * z;
  f.width = k.width = Math.ceil(l * u); f.height = k.height = Math.ceil(a * u); k.style.width = l + 'px'; k.style.height = a + 'px';
  desenha(f.getContext('2d'), proj, { ...faces, comodos: faces.comodos.map(q => ({ ...q, area: 0 })) }, { z: z * u, u, ox: ox * u, oy: oy * u, l: f.width, a: f.height }, { cores: CLARO, cotas: false });
  c3.ouve((p, giro) => {
    marcaAqui();
    x.drawImage(f, 0, 0); x.save(); x.translate((p.x * z + ox) * u, (p.y * z + oy) * u); x.rotate(-giro); x.scale(u, u);
    x.fillStyle = 'rgba(226,85,43,.28)'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 26, -Math.PI / 2 - .6, -Math.PI / 2 + .6); x.fill();
    x.fillStyle = '#e2552b'; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, 4.5, 0, 7); x.fill(); x.stroke(); x.restore();
  });
  k.onclick = e => { const r = k.getBoundingClientRect(); c3.leva({ x: (e.clientX - r.left - ox) / z, y: (e.clientY - r.top - oy) / z }); };
}
function sai3d() { if ($('#v3d').hidden) return; c3.fecha(); $('#v3d').hidden = true; pinta(); }
$('#b3d').addEventListener('pointerenter', () => import('./cena3d.js').catch(() => {}), { once: true });
// em computador, prepara o 3D quando a página está parada, para abrir na hora
if (matchMedia('(hover: hover)').matches && !navigator.connection?.saveData) setTimeout(() => (window.requestIdleCallback || setTimeout)(() => import('./cena3d.js').then(m => $('#v3d').hidden && m.prepara($('#tela3d'))).catch(() => {})), 1800);
$('#b3d').onclick = abre3d; $('#sai3d').onclick = sai3d; $('#mMaquete').onclick = () => modo3d('maquete'); $('#mPasseio').onclick = () => modo3d('passeio');
for (const [b, f] of [['#bInteiras', 'alternaParedes'], ['#bTelhado', 'alternaTelhado']]) $(b).onclick = () => { const v = c3[f](); $(b).setAttribute('aria-pressed', v); };
$('#bNoite').onclick = () => { $('#bNoite span').textContent = c3.trocaLuz(); };
/** Foto realista do ângulo que está na tela. Vai ficando limpa aos poucos e dá para salvar a qualquer momento. */
let revelando = null;
/** Rápida: uns 15 segundos. Caprichada: maior e com mais tempo; a rápida fica na tela até a outra alcançar. */
async function tiraFoto(alta) {
  evento('foto_realista', { alta: !!alta });
  if (revelando?.f && !alta) return; const velha = revelando, eu = revelando = { k: document.createElement('canvas') }, k = eu.k, v = $('#v3d'), l = v.clientWidth, a = v.clientHeight, z = Math.min((alta ? 1920 : 1280) / Math.max(l, a), 2), segundos = alta ? 90 : 14; let ini = 0;
  k.width = Math.round(l * z); k.height = Math.round(a * z); $('#vfoto').prepend(k); k.hidden = !!velha; $('#vfoto').hidden = false; $('#maisFoto').hidden = true; $('#salvaFoto').disabled = !velha; $('#txFoto').textContent = 'Preparando a luz…'; $('#barraFoto').style.width = '0'; $('#fechaFoto').focus();
  eu.mostra = () => { if (k.hidden) { k.hidden = false; velha.f?.para(); velha.k.remove(); } $('#salvaFoto').disabled = false; }; eu.velha = velha;
  c3.pausa(true); await new Promise(r => setTimeout(r, 60));
  try {
    const { fotografa } = await import('./foto.js'); if (revelando !== eu) return;
    eu.f = fotografa(k, c3.cenaFoto(k.width / k.height), { segundos, maximo: alta ? 500 : 160, aoProntar: () => { eu.mostra(); $('#txFoto').textContent = 'Foto pronta'; $('#barraFoto').style.width = '100%'; $('#maisFoto').hidden = !!alta; }, aoAndar: (p, n) => {
      ini ||= performance.now(); $('#barraFoto').style.width = p * 100 + '%'; if (n && (!velha || n > 11)) eu.mostra();
      const s = (performance.now() - ini) / 1000 * (1 - p) / p; $('#txFoto').textContent = `Revelando ${Math.floor(p * 100)}%` + (n > 1 ? ` · faltam ${Math.max(1, Math.round(s))} s` : '');
    } });
    await eu.f.fim;
  } catch (e) { console.error(e); if (revelando === eu) { fechaFoto(); avisa('Este aparelho não conseguiu fazer a foto realista. Use Salvar imagem.'); } }
}
function fechaFoto() { if (!revelando) return; for (const q of [revelando, revelando.velha]) { q?.f?.para(); q?.k.remove(); } revelando = null; $('#vfoto').hidden = true; c3.pausa(false); $('#bFoto').focus(); }
$('#bFoto').onclick = () => tiraFoto(); $('#maisFoto').onclick = () => tiraFoto(true); $('#fechaFoto').onclick = fechaFoto; $('#salvaFoto').onclick = () => $('#vfoto canvas:not([hidden])').toBlob(b => baixa(b, arquivoNome('-foto.jpg')), 'image/jpeg', .94);
addEventListener('keydown', e => { if (!revelando) return; e.stopImmediatePropagation(); if (e.key === 'Escape') fechaFoto(); }, true);
$('#foto3d').onclick = () => c3.foto().toBlob(b => baixa(b, arquivoNome('-3d.png')));
{
  const j = $('#joy'), pino = j.firstElementChild; let id = null;
  const mexe = e => { const r = j.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 42, y = (e.clientY - r.top - r.height / 2) / 42; const n = Math.max(1, Math.hypot(x, y)); x /= n; y /= n; pino.style.transform = `translate(${x * 36}px,${y * 36}px)`; c3.joystick(x, y); };
  j.onpointerdown = e => { id = e.pointerId; try { j.setPointerCapture(id); } catch {} mexe(e); }; j.onpointermove = e => { if (e.pointerId === id) mexe(e); };
  j.onpointerup = j.onpointercancel = () => { id = null; pino.style.transform = ''; c3.joystick(0, 0); };
}

/* ---------- teclado ---------- */
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
  const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
  if (!$('#v3d').hidden) { if (k === 'escape' || k === '3') sai3d(); return; }
  if (ctrl) {
    const f = { z: () => e.shiftKey ? volta(fut, hist) : volta(hist, fut), y: () => volta(fut, hist), d: duplica, c: copia, v: cola, x: () => { copia(); if (marcados().length) apaga(); }, a: () => { escolhe('sel', true); marca(proj.moveis.map(o => o.id)); }, s: acoes.salvar, p: pdf }[k];
    if (f) { e.preventDefault(); f(); } return;
  }
  if (rasc?.k === 'parede' && /^[\d.,]$|^backspace$|^enter$/.test(k)) {
    e.preventDefault(); if (k === 'enter') return digita ? paredeDigitada(lePonto(digita)) : undefined;
    digita = k === 'backspace' ? digita.slice(0, -1) : (digita + k).slice(0, 6); pinta(); return;
  }
  if (k === ' ') { if (e.target.tagName !== 'BUTTON') { espaco = true; e.preventDefault(); } return; }
  if (k === 'escape') { if (op && op.t !== 'pan') restaura(ult); const r = rasc; cancela(); if (!r && ferr === 'sel') sel = null; if (!r) escolhe('sel'); else atualiza(); return; }
  if (k.startsWith('arrow') && sel?.k === 'comodo') {
    const l = preparaLeva(acha(sel), {}), d = e.shiftKey ? 1 : 5; e.preventDefault(); if (!l) return;
    const dx = k === 'arrowright' ? d : k === 'arrowleft' ? -d : 0, dy = k === 'arrowdown' ? d : k === 'arrowup' ? -d : 0;
    if (poeEm(l, p => ({ x: p.x + dx, y: p.y + dy }))) grava(); else { restaura(ult); pinta(); } return;
  }
  if (k.startsWith('arrow') && marcados().length) { const d = e.shiftKey ? 1 : 5; for (const o of marcados()) { o.x += k === 'arrowright' ? d : k === 'arrowleft' ? -d : 0; o.y += k === 'arrowdown' ? d : k === 'arrowup' ? -d : 0; } e.preventDefault(); grava(); return; }
  const f = { v: () => escolhe('sel'), c: () => escolhe('comodo'), p: () => escolhe('parede'), o: () => escolhe('porta'), j: () => escolhe('janela'), r: () => gira(e.shiftKey ? -90 : 90), delete: apaga, backspace: apaga, 0: enquadra, 3: abre3d, '+': () => aproxima(1.25), '=': () => aproxima(1.25), '-': () => aproxima(.8) }[k];
  if (f) { e.preventDefault(); f(); }
});
addEventListener('keyup', e => { if (e.key === ' ') espaco = false; });

/* ---------- início ---------- */
new ResizeObserver(pinta).observe($('#area'));
corTema();
let salvo = null;
try { const t = localStorage.getItem(CHAVE); if (t) salvo = confere(JSON.parse(t)); } catch {}
if (salvo?.fundo) await recupera(salvo.fundo.id);
carrega(salvo || (p => (p.nome = tr(p.nome), p))(MODELOS.casa()), false); escolhe('sel');
if (!await abreLink() && !salvo) abreNovo();
else if (salvo && foraDoLugar().size) avisa('Há móveis fora do lugar, em vermelho na planta. Selecione o cômodo e use Arrumar móveis.');
