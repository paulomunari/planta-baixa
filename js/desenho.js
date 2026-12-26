import { LOC, t as tr } from './i18n.js';
// Desenho da planta em 2D. Usado na tela, nas imagens e no PDF.
import { brutas, dist, metaDe } from './geo.js';
import { caixaCasa, partes, recuos } from './terreno.js';
import { MOVEIS, formas } from './moveis.js';
import { LAJE } from './andares.js';
import { contorno, degraus, medidas, subida, vao } from './escada.js';

export const m = (cm, casas = 2) => (cm / 100).toLocaleString(LOC, { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const PISOS = {
  madeira: { n: 'Madeira', cor: '#ead2b0' }, claro: { n: 'Porcelanato claro', cor: '#eceae4' }, cinza: { n: 'Porcelanato cinza', cor: '#d3d6d8' },
  ceramica: { n: 'Cerâmica', cor: '#d9e6ea' }, cimento: { n: 'Cimento queimado', cor: '#c9c7c2' }, barro: { n: 'Lajota', cor: '#dfae8f' },
  madeiraesc: { n: 'Madeira escura', cor: '#b98f6c' }, marmore: { n: 'Mármore', cor: '#f1f0ee' }, carpete: { n: 'Carpete', cor: '#cdc5d0' }, grama: { n: 'Grama', cor: '#c3dba9' },
};
export const CLARO = { papel: '#fbfaf6', grade: '#efece4', grade2: '#dfdbcf', parede: '#2b3440', linha: '#2b3440', vao: '#ffffff', texto: '#2b3440', sub: '#5f6872', halo: 'rgba(255,255,255,.85)', fora: '#5f6872', sel: '#e2552b' };
export const ESCURO = { papel: '#171c22', grade: '#1f262e', grade2: '#2b343e', parede: '#8b97a4', linha: '#2b3440', vao: '#e6e8e8', texto: '#1f262e', sub: '#4d5763', halo: 'rgba(255,255,255,.75)', fora: '#aeb7c1', sel: '#ff7a4d' };
const TRACO = 'rgba(43,52,64,.55)';

export const pontoDe = (o, w) => {
  const c = dist(w.a, w.b) || 1;
  return { x: w.a.x + (w.b.x - w.a.x) * o.t / c, y: w.a.y + (w.b.y - w.a.y) * o.t / c, ang: Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) };
};

function caminho(g, pts) { pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); }
const clareia = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = s => Math.round(((n >> s) & 255) * (1 - k) + 255 * k); return `rgb(${f(16)},${f(8)},${f(0)})`; };

const escurece = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = s => Math.round(((n >> s) & 255) * (1 - k)); return `rgb(${f(16)},${f(8)},${f(0)})`; };
/** Sorteio repetível: o mesmo número dá sempre o mesmo desenho. */
export const sorteio = s => { let a = s * 7919; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const al = sorteio;

/** Sombra macia em volta do que for pintado dentro de f. */
function comSombra(g, f, b = 7) { g.save(); const t = g.getTransform(); g.shadowColor = 'rgba(25,30,38,.42)'; g.shadowBlur = b * Math.hypot(t.a, t.b); f(); g.restore(); }
function folhagem(g, l, p, cor, n, sorte) {
  comSombra(g, () => { g.fillStyle = escurece(cor, .38); g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = .46 + .035 * Math.sin(a * 7) + .02 * Math.sin(a * 13); g.lineTo(Math.cos(a) * l * r, Math.sin(a) * p * r); } g.fill(); }, 16);
  for (let i = 0; i < n; i++) {
    const k = i / n, a = sorte() * 6.283, d = Math.sqrt(sorte()) * (.48 - k * .16), x = (Math.cos(a) * d - k * .035) * l, y = (Math.sin(a) * d - k * .035) * p, r = l * (.035 + sorte() * .03);
    g.fillStyle = k < .4 ? escurece(cor, .3 - k * .5 + sorte() * .1) : clareia(cor, (k - .4) * .5 + sorte() * .08); g.beginPath(); g.ellipse(x, y, r, r * .55, a + sorte(), 0, 7); g.fill();
  }
}
/** Vistas de cima próprias, para o que não fica bom só com formas simples. */
const VISTAS = {
  carro(g, { l, p, cor }, lw) {
    const m = l / 2, h = p / 2, corpo = () => {
      g.beginPath(); g.moveTo(-m * .62, -h); g.bezierCurveTo(-m * .95, -h, -m * .97, -h * .93, -m * .98, -h * .78); g.lineTo(-m, -h * .2); g.lineTo(-m * .97, h * .6); g.bezierCurveTo(-m * .94, h * .9, -m * .75, h, -m * .4, h);
      g.lineTo(m * .4, h); g.bezierCurveTo(m * .75, h, m * .94, h * .9, m * .97, h * .6); g.lineTo(m, -h * .2); g.lineTo(m * .98, -h * .78); g.bezierCurveTo(m * .97, -h * .93, m * .95, -h, m * .62, -h); g.closePath();
    };
    g.fillStyle = cor; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * m * 1.04, h * .23, m * .1, h * .025, s * .3, 0, 7); g.fill(); }
    comSombra(g, () => { corpo(); g.fillStyle = cor; g.fill(); }, 14);
    const q = g.createLinearGradient(-m, 0, m, 0); q.addColorStop(0, 'rgba(0,0,0,.34)'); q.addColorStop(.2, 'rgba(255,255,255,.12)'); q.addColorStop(.5, 'rgba(255,255,255,.22)'); q.addColorStop(.8, 'rgba(255,255,255,.06)'); q.addColorStop(1, 'rgba(0,0,0,.34)');
    corpo(); g.fillStyle = q; g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = lw; g.stroke();
    const vidro = (...k) => { g.beginPath(); k.forEach(([x, y], i) => i ? g.lineTo(x * m, y * h) : g.moveTo(x * m, y * h)); g.closePath(); g.fillStyle = '#26303a'; g.fill(); };
    g.lineJoin = 'round'; vidro([-.76, .42], [-.4, .48], [.4, .48], [.76, .42], [.62, .12], [-.62, .12]); vidro([-.6, -.68], [-.72, -.86], [-.3, -.9], [.3, -.9], [.72, -.86], [.6, -.68]);
    for (const s of [-1, 1]) { vidro([s * .84, .36], [s * .69, .1], [s * .69, -.3], [s * .86, -.3]); vidro([s * .86, -.34], [s * .69, -.34], [s * .68, -.64], [s * .84, -.76]); }
    const b = g.createLinearGradient(-m * .6, 0, m * .6, 0); b.addColorStop(0, 'rgba(255,255,255,0)'); b.addColorStop(.35, 'rgba(255,255,255,.32)'); b.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = b; g.fillRect(-m * .6, -h * .64, m * 1.2, h * .72);
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * m * .55, h * .56); g.quadraticCurveTo(s * m * .5, h * .8, s * m * .42, h * .94); } g.moveTo(-m * .82, h * .5); g.quadraticCurveTo(0, h * .62, m * .82, h * .5); g.stroke();
    for (const s of [-1, 1]) { g.fillStyle = '#f4f8fb'; g.beginPath(); g.ellipse(s * m * .74, h * .91, m * .17, h * .035, -s * .5, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#b3202a'; g.beginPath(); g.ellipse(s * m * .76, -h * .955, m * .16, h * .022, s * .3, 0, 7); g.fill(); }
  },
  arbusto(g, { l, p, cor }) { folhagem(g, l, p, cor, 110, al(29)); },
  arvore(g, { l, p, cor }) { folhagem(g, l, p, cor, 420, al(17)); },
  planta(g, { l, p, cor }, lw) {
    const s = al(9), n = 15; comSombra(g, () => { g.fillStyle = cor; g.beginPath(); g.ellipse(0, 0, l * .32, p * .32, 0, 0, 7); g.fill(); }); g.fillStyle = '#4a3a2e'; g.beginPath(); g.ellipse(0, 0, l * .27, p * .27, 0, 0, 7); g.fill();
    for (let i = 0; i < n; i++) {
      const c = l * (.5 - i / n * .2) * (.88 + s() * .16), w = c * .24; g.save(); g.rotate(i * 2.4 + s() * .3); g.fillStyle = i % 3 ? `hsl(${108 + s() * 22},${32 + s() * 12}%,${30 + i * 1.6}%)` : '#6d9f58';
      g.beginPath(); g.moveTo(c * .08, 0); g.bezierCurveTo(c * .35, -w, c * .75, -w, c, 0); g.bezierCurveTo(c * .75, w, c * .35, w, c * .08, 0); g.fill(); g.strokeStyle = 'rgba(20,45,20,.4)'; g.lineWidth = lw * .8; g.stroke(); g.strokeStyle = 'rgba(230,245,210,.55)'; g.beginPath(); g.moveTo(c * .1, 0); g.lineTo(c * .93, 0); g.stroke(); g.restore();
    }
  },
  vaso(g, { l, p, cor }, lw) {
    const q = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); }; g.strokeStyle = TRACO; g.lineWidth = lw;
    comSombra(g, () => { g.fillStyle = cor; q(0, p * .13, l / 2, p * .36); g.fill(); g.beginPath(); g.roundRect(-l / 2, -p / 2, l, 19, 4); g.fill(); });
    q(0, p * .13, l / 2, p * .36); g.stroke(); q(0, p * .15, l * .37, p * .28); g.fillStyle = '#f1f3f4'; g.fill(); g.stroke(); q(0, p * .18, l * .24, p * .18); g.fillStyle = '#dbe6ea'; g.fill(); g.stroke();
    g.beginPath(); g.roundRect(-l / 2, -p / 2, l, 19, 4); g.fillStyle = cor; g.fill(); g.stroke(); q(0, -p / 2 + 9.5, 3, 3); g.fillStyle = '#c3c8cd'; g.fill(); g.stroke();
  },
  piscina(g, { l, p, cor }, lw) {
    comSombra(g, () => { g.fillStyle = '#e4ded2'; g.beginPath(); g.roundRect(-l / 2, -p / 2, l, p, 8); g.fill(); }); const L = l - 50, A = p - 50, q = g.createLinearGradient(0, -A / 2, 0, A / 2); q.addColorStop(0, clareia(cor, .4)); q.addColorStop(1, cor);
    g.beginPath(); g.roundRect(-L / 2, -A / 2, L, A, 6); g.fillStyle = q; g.fill(); g.strokeStyle = 'rgba(40,90,110,.6)'; g.lineWidth = lw * 1.5; g.stroke(); g.clip();
    const s = al(5); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.6; for (let i = 0; i < L * A / 2600; i++) { const x = (s() - .5) * L, y = (s() - .5) * A, r = 8 + s() * 16; g.beginPath(); g.arc(x, y, r, s() * 6, s() * 6 + 1.3); g.stroke(); }
  },
};

/** Vista de cima de um móvel, na origem. */
export function desenhaMovel(g, o, lw) {
  g.save(); if (VISTAS[o.tipo]) { VISTAS[o.tipo](g, o, lw); g.restore(); return; }
  const mt = MOVEIS[o.tipo].mt, fs = formas(o).filter(f => !f.vidro).map(f => ({ f, topo: f.y + (f.f === 'e' ? f.r : f.a) })).sort((a, b) => a.topo - b.topo);
  const traca = f => { g.beginPath(); if (f.f === 'b') g.roundRect(f.x - f.l / 2, f.z - f.p / 2, f.l, f.p, Math.min(f.r * 1.4, f.l / 2, f.p / 2)); else g.arc(f.x, f.z, Math.max(f.r, f.r2 || 0), 0, 7); };
  comSombra(g, () => { g.fillStyle = '#777'; for (const { f } of fs) if (f.f !== 'b' || f.l * f.p > o.l * o.p * .03) { traca(f); g.fill(); } }, o.a < 5 ? 3 : 7);
  g.lineWidth = lw; g.strokeStyle = TRACO; g.lineJoin = 'round';
  for (const { f } of fs) {
    const L = f.f === 'b' ? f.l : 2 * Math.max(f.r, f.r2 || 0), A = f.f === 'b' ? f.p : L, x = f.x - L / 2, y = f.z - A / 2; traca(f);
    g.fillStyle = clareia(f.cor, .3); g.fill();
    if (L > 12 && A > 12) {
      const q = g.createLinearGradient(x, y, x + L * .5, y + A); q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(.5, 'rgba(255,255,255,.04)'); q.addColorStop(1, 'rgba(0,0,0,.13)'); g.fillStyle = q; g.fill();
      if (mt === 'madeira' && f.cor === o.cor && L * A > 900) { // veio da madeira
        g.save(); g.clip(); const s = al(Math.round(L + A) + 3), deita = L >= A; g.strokeStyle = 'rgba(80,45,15,.2)'; g.lineWidth = .7; g.beginPath();
        for (let k = 3; k < (deita ? A : L); k += 4 + s() * 5) { const v = s() * 5 - 2.5; if (deita) { g.moveTo(x, y + k); g.bezierCurveTo(x + L * .3, y + k + v, x + L * .7, y + k - v, x + L, y + k); } else { g.moveTo(x + k, y); g.bezierCurveTo(x + k + v, y + A * .3, x + k - v, y + A * .7, x + k, y + A); } } g.stroke(); g.restore();
      } else if (mt === 'tecido' && f.r >= 4 && L > 30 && A > 30) { g.save(); g.beginPath(); g.roundRect(x + 3, y + 3, L - 6, A - 6, f.r); g.strokeStyle = 'rgba(255,255,255,.4)'; g.setLineDash([3, 2.5]); g.lineWidth = .7; g.stroke(); g.restore(); }
    }
    traca(f); g.stroke();
  }
  g.restore();
}

/** Textura suave do piso: [lado em cm, pintura numa folha de 256]. */
const TRAMAS = {
  madeira: [160, (g, s) => ripas(g, s, '110,70,25')], madeiraesc: [160, (g, s) => ripas(g, s, '60,30,8')],
  claro: [80, g => juntas(g, 1, 'rgba(120,110,95,.34)')], cinza: [80, g => juntas(g, 1, 'rgba(70,80,90,.34)')], ceramica: [90, g => juntas(g, 2, 'rgba(70,110,125,.3)')], barro: [80, g => juntas(g, 2, 'rgba(255,240,225,.75)')],
  marmore: [120, (g, s) => { for (let i = 0; i < 7; i++) { g.strokeStyle = `rgba(110,115,125,${.1 + s() * .16})`; g.lineWidth = .8 + s() * 2; g.beginPath(); let x = s() * 256, y = 0; g.moveTo(x, y); while (y < 256) { x += (s() - .42) * 40; y += 18 + s() * 16; g.lineTo(x, y); } g.stroke(); } juntas(g, 1, 'rgba(110,110,115,.3)'); }],
  cimento: [400, (g, s) => { for (let i = 0; i < 60; i++) { const r = 14 + s() * 30, x = r + s() * (256 - 2 * r), y = r + s() * (256 - 2 * r), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, s() > .5 ? 'rgba(255,255,255,.13)' : 'rgba(60,60,60,.08)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }],
  carpete: [90, (g, s) => { for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${s() > .5 ? '255,255,255' : '60,40,70'},${s() * .16})`; g.fillRect(s() * 256, s() * 256, 2, 2); } }],
  grama: [200, (g, s) => { for (let i = 0; i < 1600; i++) { const x = s() * 256, y = s() * 256; g.strokeStyle = `rgba(${s() > .5 ? '70,110,40' : '235,245,200'},.32)`; g.lineWidth = .9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s() * 3 - 1.5, y - 2 - s() * 4); g.stroke(); } }],
};
function juntas(g, n, cor) { g.strokeStyle = cor; g.lineWidth = 1.6; for (let i = 0; i < n; i++) { const k = i * 256 / n + .8; g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); } }
function ripas(g, s, cor) {
  for (let i = 0; i < 8; i++) {
    const y = i * 32, c = (i * 97) % 256; for (const x of [c, c - 256]) { g.fillStyle = `rgba(${cor},${.02 + (i * 37 % 7) / 7 * .12})`; g.fillRect(x, y, 128, 32); }
    g.strokeStyle = `rgba(${cor},.1)`; g.lineWidth = .8; for (let k = 6; k < 30; k += 7) { const v = s() * 3; g.beginPath(); g.moveTo(0, y + k); g.bezierCurveTo(80, y + k + v, 170, y + k - v, 256, y + k); g.stroke(); }
    g.strokeStyle = `rgba(${cor},.34)`; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y + .5); g.lineTo(256, y + .5); for (const x of [c, (c + 128) % 256]) { g.moveTo(x + .5, y); g.lineTo(x + .5, y + 32); } g.stroke();
  }
}
const tramas = new Map();
function trama(g, tipo) {
  if (!tramas.has(tipo)) { const c = document.createElement('canvas'), [lado, f] = TRAMAS[tipo]; c.width = c.height = 256; f(c.getContext('2d'), al(23)); const p = g.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().scale(lado / 256)); tramas.set(tipo, p); }
  return tramas.get(tipo);
}

// Móveis e textos viram imagens prontas, reaproveitadas enquanto o zoom não muda muito.
const figuras = new Map(), LIMITE = 6e7; let pixels = 0;
function figura(ch, l, a, pinta) {
  let c = figuras.get(ch);
  if (c) return c;
  c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(l)); c.height = Math.max(1, Math.ceil(a));
  pixels += c.width * c.height;
  if (pixels > LIMITE) { figuras.clear(); pixels = c.width * c.height; }
  pinta(c.getContext('2d')); figuras.set(ch, c); return c;
}
function carimbaMovel(g, o, z, px) {
  const zf = 2 ** (Math.ceil(Math.log2(z) * 2) / 2), b = 14, L = (o.l + 2 * b) * zf, A = (o.p + 2 * b) * zf;
  if (L * A > 4e6) return desenhaMovel(g, o, Math.max(.6, px));
  const c = figura(`${o.tipo}|${o.l}|${o.p}|${o.a}|${o.cor}|${zf}`, L, A, x => { x.scale(zf, zf); x.translate(o.l / 2 + b, o.p / 2 + b); desenhaMovel(x, o, Math.max(.6, px)); });
  g.drawImage(c, -o.l / 2 - b, -o.p / 2 - b, c.width / zf, c.height / zf);
}

/* ---------- andares: nomes, cópias e vãos (sem DOM) ---------- */
/** Do piso deste andar ao piso do de cima. Aceita um andar da obra ou a vista dele. */
export const alturaDe = a => (a.peDireito ?? a.cfg?.peDireito ?? 270) + LAJE;
const nomeAuto = (n, vezes) => !n ? 'Térreo' : vezes > 1 ? 'Andar tipo' : n + 'º andar';
const ehAuto = a => !a.nome?.trim() || /^(?:Térreo|\d+º andar)$/.test(a.nome) || a.vezes > 1 && /^(Andar tipo|Tipo)$/.test(a.nome);
/** Como mostrar cada andar: nome, se ele é automático (e pode ser traduzido), número do pavimento e, no andar repetido, a faixa. */
export function rotulos(obra) {
  let n = 0;
  return obra.andares.map(a => { const v = a.vezes || 1, auto = ehAuto(a), r = { nome: auto ? nomeAuto(n, v) : a.nome, auto, n, faixa: v > 1 ? `${n}º ao ${n + v - 1}º` : '' }; n += v; return r; });
}
/** Depois de mexer na lista de andares: o térreo não se repete, e os nomes automáticos acompanham a posição. */
export function acertaAndares(obra) {
  const t = obra.andares[0]; if (t.vezes > 1) { if (ehAuto(t)) t.nome = ''; t.vezes = 1; }
  rotulos(obra).forEach((r, i) => { obra.andares[i].nome = r.nome; });
}
/** Cópia de um andar com ids novos. O elevador fica de fora, porque ele já atravessa os andares de cima, e a foto de fundo também. */
export function copiaAndar(a, novoId, vale = () => true) {
  const { fundo, ...c } = JSON.parse(JSON.stringify(a)), ids = new Map(c.paredes.map(w => [w.id, novoId()])), novo = o => ({ ...o, id: novoId() });
  return { ...c, id: novoId(), nome: '', vezes: 1, paredes: c.paredes.map(w => ({ ...w, id: ids.get(w.id) })), aberturas: c.aberturas.filter(o => ids.has(o.parede)).map(o => ({ ...novo(o), parede: ids.get(o.parede) })),
    moveis: c.moveis.filter(vale).map(novo), comodos: c.comodos.map(novo), escadas: (c.escadas || []).filter(e => e.tipo !== 'elevador').map(novo) };
}
/** Só as paredes de fora, sem portas nem janelas. Se nada está fechado, vão todas. */
export function paredesExternas(paredes, faces, novoId) {
  const fora = faces.externos.filter(x => !x.interno); if (!fora.length) return paredes.map(w => ({ ...w, id: novoId(), a: { ...w.a }, b: { ...w.b } }));
  const l = [];
  for (const k of fora.flatMap(x => x.lados).sort((a, b) => a.parede === b.parede ? a.t0 - b.t0 : a.parede < b.parede ? -1 : 1)) {
    const u = l.at(-1); if (u?.parede === k.parede && k.t0 - u.t1 <= 1) u.t1 = Math.max(u.t1, k.t1); else l.push({ parede: k.parede, t0: k.t0, t1: k.t1 });
  }
  return l.map(k => {
    const w = paredes.find(p => p.id === k.parede), c = dist(w.a, w.b) || 1, em = t => t < 1 ? { ...w.a } : t > c - 1 ? { ...w.b } : { x: w.a.x + (w.b.x - w.a.x) * t / c, y: w.a.y + (w.b.y - w.a.y) * t / c };
    return { ...w, id: novoId(), a: em(k.t0), b: em(k.t1) };
  });
}
/** Vãos no piso do andar i: das escadas do andar de baixo e dos elevadores de todos os de baixo. */
export const vaosEm = (obra, i) => vaosDe(obra.andares.slice(0, i), i - 1);
/** Vãos que estes andares abrem para cima: todos os elevadores e as escadas do andar `chega`. */
const vaosDe = (andares, chega) => andares.flatMap((a, j) => (a.escadas || []).filter(e => e.tipo === 'elevador' || j === chega).map(e => ({ e, alt: alturaDe(a), pts: vao(e, alturaDe(a)) })));
/** Vãos no piso do pavimento n (de pavimentos). No andar repetido, da segunda vez em diante, a escada que chega é a do próprio andar. */
export const vaosNo = (obra, pavs, n) => { const p = pavs[n], de = pavs[n - 1]; return p.rep ? vaosDe(obra.andares.slice(0, p.i + 1), de.i) : vaosEm(obra, p.i); };
/** Chão que a escada ocupa. No L, o canto que sobra fica livre. */
export const pegada = (e, alt) => e.tipo === 'L' ? vao(e, alt) : contorno(e, alt);
/** O mesmo chão, ou o vão no piso de cima, em retângulos { x, y, l, p, rot }, para ver o que bate nele. */
export function placas(e, alt, soVao) {
  const pts = (soVao ? vao : pegada)(e, alt), q = e.inv ? [...pts].reverse() : pts;
  const ret = (a, b, c) => ({ x: (a.x + c.x) / 2, y: (a.y + c.y) / 2, l: dist(a, b), p: dist(b, c), rot: Math.atan2(b.y - a.y, b.x - a.x) });
  if (q.length === 4) return [ret(q[0], q[1], q[2])];
  return [ret(q[0], q[1], q[2]), ret(q[5], q[4], q[3])];
}

/** Lugar livre que a porta do elevador pede, no lado de baixo da caixa (gira com ele). */
export const frenteElevador = e => { const r = e.rot || 0; return { x: e.x - Math.sin(r) * 118, y: e.y + Math.cos(r) * 118, l: 90, p: 70, rot: r }; };

/** Escada ou elevador vistos de cima, em coordenadas da planta. */
export function desenhaEscada(g, e, alt, px) {
  g.save(); g.lineJoin = 'round'; g.lineCap = 'butt'; const fina = Math.max(.8, px);
  if (e.tipo === 'elevador') {
    const { l, p } = medidas(e, alt), a = l / 2, b = p / 2; g.translate(e.x, e.y); g.rotate(e.rot);
    comSombra(g, () => { g.fillStyle = '#c3cad0'; g.fillRect(-a, -b, l, p); }); g.strokeStyle = TRACO; g.lineWidth = fina * 1.4; g.strokeRect(-a, -b, l, p);
    g.fillStyle = '#eef1f3'; g.fillRect(-a + 12, -b + 12, l - 24, p - 24); g.lineWidth = fina; g.strokeRect(-a + 12, -b + 12, l - 24, p - 24);
    g.beginPath(); g.moveTo(-a + 12, -b + 12); g.lineTo(a - 12, b - 12); g.moveTo(a - 12, -b + 12); g.lineTo(-a + 12, b - 12); g.stroke();
    // porta no lado de baixo, como o pé das escadas: vão claro na caixa, duas folhas e a seta de entrada
    g.fillStyle = '#ffffff'; g.fillRect(-46, b - 12, 92, 13); g.fillStyle = '#2b3440'; g.fillRect(-46, b - 7, 45, 5); g.fillRect(1, b - 7, 45, 5);
    g.beginPath(); g.moveTo(0, b - 26); g.lineTo(-13, b - 15); g.lineTo(13, b - 15); g.closePath(); g.fill(); g.restore(); return;
  }
  const ds = degraus(e, alt), n = ds.length, linha = subida(e, alt).slice(0, -1);
  comSombra(g, () => { g.beginPath(); caminho(g, pegada(e, alt)); g.fillStyle = '#d9cfbd'; g.fill(); });
  ds.forEach((d, i) => { g.save(); g.translate(d.x, d.y); g.rotate(d.rot); g.fillStyle = clareia('#c4b190', .3 + .5 * i / n); g.fillRect(-d.l / 2, -d.p / 2, d.l, d.p); g.strokeStyle = TRACO; g.lineWidth = fina; g.strokeRect(-d.l / 2, -d.p / 2, d.l, d.p); g.restore(); });
  g.beginPath(); caminho(g, pegada(e, alt)); g.strokeStyle = 'rgba(43,52,64,.8)'; g.lineWidth = fina * 1.4; g.stroke();
  // seta de subida: bolinha no pé, ponta na chegada
  const cor = '#2b3440', a = linha.at(-2), b = linha.at(-1), t = Math.atan2(b.y - a.y, b.x - a.x), k = Math.max(9, 7 * px); g.strokeStyle = g.fillStyle = cor; g.lineWidth = Math.max(1.6, 1.3 * px);
  g.beginPath(); linha.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.stroke();
  g.beginPath(); g.arc(linha[0].x, linha[0].y, Math.max(3.5, 2.6 * px), 0, 7); g.fill();
  g.beginPath(); g.moveTo(b.x, b.y); for (const s of [-1, 1]) g.lineTo(b.x - Math.cos(t + s * .5) * k * 1.6, b.y - Math.sin(t + s * .5) * k * 1.6); g.closePath(); g.fill();
  g.restore();
}
/** Vão no piso, tracejado e com X. */
function desenhaVao(g, v, K, px) {
  g.save(); g.beginPath(); caminho(g, v.pts); g.fillStyle = K.papel; g.globalAlpha = .82; g.fill(); g.globalAlpha = 1;
  g.strokeStyle = K.fora; g.lineWidth = Math.max(1.2, 1.3 * px); g.setLineDash([9 * px, 5 * px]); g.stroke(); g.lineWidth = Math.max(.7, .8 * px); g.beginPath();
  for (const r of placas(v.e, v.alt, true)) { const c = Math.cos(r.rot), s = Math.sin(r.rot), em = (i, j) => [r.x + i * r.l / 2 * c - j * r.p / 2 * s, r.y + i * r.l / 2 * s + j * r.p / 2 * c]; for (const i of [1, -1]) { g.moveTo(...em(-i, -1)); g.lineTo(...em(i, 1)); } }
  g.stroke(); g.restore();
}
/** Andar de baixo em cinza: só paredes e aberturas. */
function desenhaGuia(g, a, px) {
  const cor = 'rgba(112,124,138,.4)', porEsp = new Map(); g.save(); g.lineCap = 'butt';
  for (const { w, a: ini, b: fim } of pontas(a.paredes)) {
    const c = dist(w.a, w.b) || 1, u = { x: (w.b.x - w.a.x) / c, y: (w.b.y - w.a.y) / c }, l = porEsp.get(w.esp) || porEsp.set(w.esp, []).get(w.esp); let t = -ini;
    for (const o of a.aberturas.filter(o => o.parede === w.id).sort((x, y) => x.t - y.t)) { l.push([w, u, t, o.t - o.larg / 2]); t = o.t + o.larg / 2; } l.push([w, u, t, c + fim]);
  }
  // um traço só por espessura: onde as paredes se cruzam, o cinza não escurece
  g.strokeStyle = cor; for (const [esp, l] of porEsp) { g.lineWidth = esp; g.beginPath(); for (const [w, u, i, f] of l) if (f > i) { g.moveTo(w.a.x + u.x * i, w.a.y + u.y * i); g.lineTo(w.a.x + u.x * f, w.a.y + u.y * f); } g.stroke(); }
  g.lineWidth = Math.max(1, px);
  for (const o of a.aberturas) {
    const w = a.paredes.find(p => p.id === o.parede); if (!w) continue; const p = pontoDe(o, w), e = w.esp / 2, l = o.larg / 2; g.save(); g.translate(p.x, p.y); g.rotate(p.ang); g.beginPath();
    if (o.peitoril) g.rect(-l, -e, 2 * l, 2 * e);
    else if (o.tipo === 'porta') { const h = o.inv ? l : -l, q = o.lado < 0 ? -1 : 1; g.moveTo(h, q * e); g.lineTo(h, q * (e + o.larg)); g.arc(h, q * e, o.larg, q * Math.PI / 2, o.inv ? Math.PI : 0, o.inv ? q < 0 : q > 0); }
    else { g.moveTo(-l, -e); g.lineTo(l, -e); g.moveTo(-l, e); g.lineTo(l, e); } g.stroke(); g.restore();
  }
  g.restore();
}

/** Quanto cada ponta de parede avança para fechar o canto; cantos tortos ganham um disco. */
export function pontas(paredes) {
  return paredes.map(w => {
    const c = dist(w.a, w.b) || 1, ux = (w.b.x - w.a.x) / c, uy = (w.b.y - w.a.y) / c, e = { w, a: 0, b: 0, discos: [] };
    for (const k of ['a', 'b']) {
      const viz = paredes.filter(v => v !== w && (dist(v.a, w[k]) < 1 || dist(v.b, w[k]) < 1))
        .map(v => ({ esp: v.esp, cos: Math.abs(((v.b.x - v.a.x) * ux + (v.b.y - v.a.y) * uy) / (dist(v.a, v.b) || 1)) }));
      const reto = viz.filter(v => v.cos < .02);
      if (reto.length) e[k] = Math.max(...reto.map(v => v.esp)) / 2;
      if (viz.some(v => v.cos >= .02 && v.cos < .999)) e.discos.push(w[k]);
    }
    return e;
  });
}

/** terreo: { proj, faces } do térreo, quando a planta é de um andar de cima. As entradas do terreno dependem dele. */
export function caixaDe(proj, faces, terreo) {
  const pts = [...faces.externos.flatMap(x => x.contorno), ...proj.paredes.flatMap(w => [w.a, w.b])];
  for (const o of proj.moveis) {
    const c = Math.abs(Math.cos(o.rot)), s = Math.abs(Math.sin(o.rot)), dx = (o.l * c + o.p * s) / 2, dy = (o.l * s + o.p * c) / 2;
    pts.push({ x: o.x - dx, y: o.y - dy }, { x: o.x + dx, y: o.y + dy });
  }
  for (const e of proj.escadas || []) pts.push(...contorno(e, alturaDe(proj)));
  if (proj.terreno) { const { lote: a, faixa: b, calcada: c } = partes(proj.terreno, terreo?.proj || proj, terreo?.faces || faces); for (const r of [a, c]) pts.push({ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y1 }); const f = proj.terreno.frente, q = { x: (a.x0 + a.x1) / 2, y: (a.y0 + a.y1) / 2 }; pts.push([{ x: q.x, y: b.y1 }, { x: b.x0 - 90, y: q.y }, { x: q.x, y: b.y0 - 90 }, { x: b.x1, y: q.y }][f]); }
  if (!pts.length) return null;
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

const pisos = new WeakMap();
/** Área de piso de um cômodo, em m², sem os vãos de vaosEm: a mesma conta da lista de materiais. Só é refeita quando as paredes ou os vãos mudam. */
export function areaPiso(c, proj, faces, vaos = []) {
  if (!vaos.length) return c.area / 1e4;
  // elevadores no mesmo lugar, em andares diferentes, são um só
  const l = vaos.filter((v, i) => v.e.tipo !== 'elevador' || !vaos.slice(0, i).some(o => o.e.tipo === 'elevador' && dist(o.e, v.e) < 80)).map(v => v.pts), ch = JSON.stringify(l);
  let r = pisos.get(faces); if (r?.ch !== ch) pisos.set(faces, r = { ch, l: brutas(proj, faces, { vaos: l }).comodos });
  return r.l[faces.comodos.indexOf(c)].area;
}

/** Quebra o nome em duas linhas ou diminui a letra para não invadir o cômodo ao lado. */
const nomes = new Map();
function cabeNome(g, nome, larg, tam) {
  const ch = `${nome}|${Math.round(larg)}|${tam}`;
  if (nomes.has(ch)) return nomes.get(ch);
  if (nomes.size > 500) nomes.clear();
  g.save(); g.font = '650 100px Inter, system-ui, "Segoe UI", sans-serif';
  const mede = t => g.measureText(t).width / 100, ps = nome.split(' '); let r = [nome];
  if (mede(nome) * tam > larg && ps.length > 1) {
    const op = ps.slice(1).map((_, i) => [ps.slice(0, i + 1).join(' '), ps.slice(i + 1).join(' ')]);
    r = op.sort((a, b) => Math.max(...a.map(mede)) - Math.max(...b.map(mede)))[0];
  }
  tam = Math.max(7.5, Math.min(tam, larg / Math.max(...r.map(mede))));
  r = r.map(l => { while (l.length > 2 && mede(l) * tam > larg + 4) l = l.replace(/.…?$/, '…'); return l; });
  g.restore(); nomes.set(ch, [r, tam]); return [r, tam];
}

const caixote = (g, r) => g.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
function desenhaLote(g, q, t, K, px, zu, fd, marcado, longe) {
  const enche = (r, cor, tipo) => { g.beginPath(); caixote(g, r); g.fillStyle = cor; g.globalAlpha = fd ? .3 : 1; g.fill(); g.globalAlpha = 1; if (tipo && !fd && zu > .12) { g.fillStyle = trama(g, tipo); g.fill(); } };
  enche(q.faixa, '#8d9196'); enche(q.calcada, '#d6d3cc', 'cinza'); enche(q.lote, '#bcd5a0', 'grama');
  for (const c of q.caminhos) { enche(c, '#d9d2c5', 'barro'); }
  // faixa tracejada da rua
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 9; g.setLineDash([120, 90]); const a = q.p(-380, -400), b = q.p(q.L + 380, -400); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
  g.globalAlpha = longe ? .4 : 1; g.fillStyle = '#6d7681'; for (const r of q.muros) { g.beginPath(); caixote(g, r); g.fill(); }
  for (const p of t.muro ? q.portoes : []) {
    g.strokeStyle = K.linha; g.lineWidth = 4; g.beginPath(); g.moveTo(p.a.x, p.a.y);
    if (p.tipo === 'carro') g.lineTo(p.b.x, p.b.y); else g.lineTo(p.a.x + p.n.x * p.larg, p.a.y + p.n.y * p.larg); g.stroke();
  }
  g.beginPath(); caixote(g, q.lote); g.strokeStyle = marcado ? K.sel : '#59636f'; g.lineWidth = (marcado ? 3 : 1.2) * px; g.setLineDash(t.muro && !marcado ? [] : [10 * px, 5 * px]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
}

/**
 * Andares: op.vaos (de vaosEm) são os vãos no piso; op.guia, o andar de baixo em cinza; op.terreo, { proj, faces } do térreo para o terreno sair claro, só como guia.
 * op.nomes false: sem o número de degraus, para miniaturas.
 * v = { z: pixels por cm, ox, oy: posição da origem, l, a: tamanho da área, u: escala da interface }
 */
export function desenha(g, proj, faces, v, op = {}) {
  const K = op.cores || CLARO, u = v.u || 1, z = v.z, px = u / z, sel = op.sel;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  // fora da tela não precisa desenhar
  const naTela = (x, y, r) => { const X = x * z + v.ox, Y = y * z + v.oy, q = r * z; return X + q > 0 && Y + q > 0 && X - q < v.l && Y - q < v.a; };
  g.fillStyle = K.papel; g.fillRect(0, 0, v.l, v.a);
  const fd = op.fundo;
  if (fd) {
    const { f, img } = fd, L = img.naturalWidth * f.esc, A = img.naturalHeight * f.esc;
    g.save(); g.translate(f.x * z + v.ox, f.y * z + v.oy); g.scale(z, z); g.rotate(f.rot); g.globalAlpha = f.op; g.drawImage(img, -L / 2, -A / 2, L, A); g.globalAlpha = 1;
    if (sel?.k === 'fundo') { g.strokeStyle = K.sel; g.lineWidth = 2 * px; g.setLineDash([8 * px, 5 * px]); g.strokeRect(-L / 2, -A / 2, L, A); }
    g.restore();
  }
  if (op.grade) {
    const passo = z / u > .9 ? 10 : z / u > .3 ? 50 : 100;
    for (const [p, cor] of [[passo, K.grade], [passo === 10 ? 100 : 500, K.grade2]]) {
      g.fillStyle = cor; const e = Math.max(1, Math.round(u));
      for (let x = Math.ceil(-v.ox / z / p) * p; x * z + v.ox < v.l; x += p) g.fillRect(Math.round(x * z + v.ox), 0, e, v.a);
      for (let y = Math.ceil(-v.oy / z / p) * p; y * z + v.oy < v.a; y += p) g.fillRect(0, Math.round(y * z + v.oy), v.l, e);
    }
  }
  g.translate(v.ox, v.oy); g.scale(z, z);

  const longe = op.terreo, chao = proj.terreno && partes(proj.terreno, longe?.proj || proj, longe?.faces || faces), lote = longe ? null : chao, alt = alturaDe(proj);
  if (chao) desenhaLote(g, chao, proj.terreno, K, px, z / u, fd || longe, sel?.k === 'terreno', longe);
  if (lote && !fd) for (const x of faces.externos.filter(x => !x.interno)) { g.save(); g.beginPath(); caminho(g, x.contorno); g.shadowColor = 'rgba(25,30,38,.5)'; g.shadowBlur = 22 * z; g.shadowOffsetX = 5 * z; g.shadowOffsetY = 7 * z; g.fillStyle = '#cfcac0'; g.fill(); g.restore(); }
  for (const c of faces.comodos) {
    const meta = metaDe(c, proj.comodos);
    g.beginPath(); caminho(g, c.eixo); c.furosEixo.forEach(f => caminho(g, f));
    g.fillStyle = (PISOS[meta?.piso] || PISOS.claro).cor; g.globalAlpha = fd ? .35 : 1; g.fill('evenodd'); g.globalAlpha = 1;
    if (!fd && z / u > .22 && TRAMAS[meta?.piso || 'claro']) { g.fillStyle = trama(g, meta?.piso || 'claro'); g.fill('evenodd'); } // com imagem de fundo, o piso deixa ver a foto
    if (sel?.k === 'comodo' && meta && meta.id === sel.id) { g.fillStyle = K.sel + '2e'; g.fill('evenodd'); }
  }

  for (const v of op.vaos || []) if (v.e.tipo === 'elevador') { g.globalAlpha = .75; desenhaEscada(g, v.e, v.alt, px); g.globalAlpha = 1; } else desenhaVao(g, v, K, px);
  if (op.guia) desenhaGuia(g, op.guia, px);

  /** Tracejado do que está selecionado, com a alça de girar. */
  const moldura = (l, p, alca) => {
    g.strokeStyle = K.sel; g.lineWidth = 2 * px; g.setLineDash([6 * px, 4 * px]); g.strokeRect(-l / 2 - 4 * px, -p / 2 - 4 * px, l + 8 * px, p + 8 * px); g.setLineDash([]); if (!alca) return;
    g.beginPath(); g.moveTo(0, p / 2 + 4 * px); g.lineTo(0, p / 2 + 26 * px); g.stroke();
    g.beginPath(); g.arc(0, p / 2 + 26 * px, 7 * px, 0, 7); g.fillStyle = K.sel; g.fill();
  };
  const escada = e => {
    desenhaEscada(g, e, alt, px);
    if (op.bate?.has(e.id)) { g.beginPath(); caminho(g, pegada(e, alt)); g.fillStyle = 'rgba(208,32,32,.3)'; g.fill(); }
    if (sel?.k === 'escada' && sel.id === e.id) { const { l, p } = medidas(e, alt); g.save(); g.translate(e.x, e.y); g.rotate(e.rot); moldura(l, p, true); g.restore(); }
  };
  const movel = o => {
    if (!naTela(o.x, o.y, (o.l + o.p) / 2 + 40 * px)) return;
    g.save(); g.translate(o.x, o.y); g.rotate(o.rot);
    if (op.exato) desenhaMovel(g, o, Math.max(.6, px)); else carimbaMovel(g, o, z, px);
    if (sel?.k === 'varios' && sel.ids.includes(o.id)) moldura(o.l, o.p);
    if (op.bate?.has(o.id)) { g.fillStyle = 'rgba(208,32,32,.3)'; g.fillRect(-o.l / 2, -o.p / 2, o.l, o.p); }
    if (sel?.k === 'movel' && sel.id === o.id) moldura(o.l, o.p, true);
    g.restore();
  };
  const nivel = o => o.tipo === 'tapete' ? -1 : o.a;
  const mv = [...proj.moveis].sort((a, b) => nivel(a) - nivel(b));
  mv.filter(o => nivel(o) < 0).forEach(movel); (proj.escadas || []).forEach(escada); mv.filter(o => nivel(o) >= 0).forEach(movel);
  if (op.fantasma) { g.globalAlpha = .6; (MOVEIS[op.fantasma.tipo] ? movel : escada)(op.fantasma); g.globalAlpha = 1; }

  const pts = pontas(proj.paredes);
  if (!fd) { g.strokeStyle = 'rgba(25,30,38,.09)'; g.lineCap = 'square'; for (const k of [12, 6]) { g.beginPath(); for (const { w } of pts) { g.moveTo(w.a.x, w.a.y); g.lineTo(w.b.x, w.b.y); } g.lineWidth = 15 + k; g.stroke(); } }
  for (const { w, a, b, discos } of pts) {
    const c = dist(w.a, w.b) || 1, ux = (w.b.x - w.a.x) / c, uy = (w.b.y - w.a.y) / c;
    g.strokeStyle = g.fillStyle = sel?.k === 'parede' && sel.id === w.id ? K.sel : K.parede;
    g.lineWidth = w.esp; g.lineCap = 'butt'; g.beginPath();
    g.moveTo(w.a.x - ux * a, w.a.y - uy * a); g.lineTo(w.b.x + ux * b, w.b.y + uy * b); g.stroke();
    for (const p of discos) { g.beginPath(); g.arc(p.x, p.y, w.esp / 2, 0, 7); g.fill(); }
  }

  for (const o of proj.aberturas) {
    const w = proj.paredes.find(p => p.id === o.parede); if (!w) continue;
    const p = pontoDe(o, w), e = w.esp, l = o.larg, marcada = sel?.k === 'abertura' && sel.id === o.id, cor = op.bate?.has(o.id) ? '#d02020' : marcada ? K.sel : K.linha;
    g.save(); g.translate(p.x, p.y); g.rotate(p.ang);
    g.fillStyle = K.vao; g.fillRect(-l / 2, -e / 2 - .4, l, e + .8);
    g.strokeStyle = g.fillStyle = cor; g.lineWidth = Math.max(1.4, px * 1.2); g.lineCap = 'butt';
    const li = (...q) => { g.beginPath(); for (let i = 0; i < q.length; i += 4) { g.moveTo(q[i], q[i + 1]); g.lineTo(q[i + 2], q[i + 3]); } g.stroke(); };
    if (op.bate?.has(o.id)) { g.save(); g.fillStyle = 'rgba(208,32,32,.55)'; g.fillRect(-l / 2, -e / 2 - 3, l, e + 6); g.restore(); }
    li(-l / 2, -e / 2, -l / 2, e / 2, l / 2, -e / 2, l / 2, e / 2);
    if (o.peitoril) {
      g.strokeStyle = marcada ? K.sel : '#3d6c86';
      li(-l / 2, -e / 2, l / 2, -e / 2, -l / 2, e / 2, l / 2, e / 2, -l / 2, 0, l / 2, 0);
    } else if (o.tipo === 'porta') {
      const h = o.inv ? l / 2 : -l / 2, q = o.lado < 0 ? -1 : 1, y = q * e / 2;
      g.fillRect(h - (o.inv ? 4 : 0), q > 0 ? y : y - l, 4, l);
      g.lineWidth = Math.max(.8, px); g.setLineDash([5, 4]); g.beginPath();
      g.arc(h, y, l, q * Math.PI / 2, o.inv ? Math.PI : 0, o.inv ? q < 0 : q > 0); g.stroke();
    } else if (o.tipo === 'correr' || o.tipo === 'portao') {
      g.fillRect(-l / 2, -4, l * .53, 3.5); g.fillRect(l / 2 - l * .53, .5, l * .53, 3.5);
    } else {
      g.setLineDash([5, 5]); g.lineWidth = Math.max(.8, px); li(-l / 2, -e / 2, l / 2, -e / 2, -l / 2, e / 2, l / 2, e / 2);
    }
    g.restore();
  }

  g.setTransform(1, 0, 0, 1, 0, 0);
  const S = p => ({ x: p.x * z + v.ox, y: p.y * z + v.oy });
  const texto = (t, x, y, tam, cor, peso = 500, ang = 0, halo = K.halo, pronto = false) => {
    if (x < -200 * u || y < -200 * u || x > v.l + 200 * u || y > v.a + 200 * u) return;
    if (!pronto) t = tr(t);
    const fonte = `${peso} ${tam * u}px Inter, system-ui, "Segoe UI", sans-serif`, b = 4 * u, A = Math.ceil(tam * u * 1.5 + 2 * b);
    const pinta = q => {
      q.font = fonte; q.textAlign = 'center'; q.textBaseline = 'middle';
      q.lineWidth = 3.5 * u; q.strokeStyle = halo; q.lineJoin = 'round'; q.strokeText(t, 0, 0); q.fillStyle = cor; q.fillText(t, 0, 0);
    };
    g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(ang);
    if (op.exato) pinta(g);
    else {
      const ch = `t${t}|${fonte}|${cor}|${halo}`;
      let c = figuras.get(ch);
      if (!c) { g.font = fonte; const L = 2 * Math.ceil(g.measureText(t).width / 2 + b); c = figura(ch, L, 2 * Math.ceil(A / 2), q => { q.translate(q.canvas.width / 2, q.canvas.height / 2); pinta(q); }); }
      g.drawImage(c, -c.width / 2, -c.height / 2);
    }
    g.restore();
  };
  const legivel = a => a > Math.PI / 2 + .01 ? a - Math.PI : a <= -Math.PI / 2 + .01 ? a + Math.PI : a;

  /** Tamanho da letra para o nome de uma palavra só que não cabe deitado, mas cabe em pé. */
  const emPe = c => {
    const nome = tr(metaDe(c, proj.comodos)?.nome || 'Cômodo'), q = Math.sqrt(Math.max(0, c.area)) * z / u; if (q < 34 || z / u < .3 || nome.includes(' ')) return 0; // de muito longe, fica como está
    const lado = k => { const l = c.contorno.map(p => p[k]); return (Math.max(...l) - Math.min(...l)) * z / u - 6; }, t = q < 80 ? 10.5 : 13.5;
    if (!cabeNome(g, nome, lado('x'), t)[0][0].endsWith('…')) return 0;
    const [[n], tam] = cabeNome(g, nome, lado('y'), t); return n === nome && lado('x') > tam * 2 + 2 ? tam : 0;
  };
  if (op.cotas !== false) for (const c of faces.comodos) {
    const pts = c.contorno, vistos = new Set();
    const pe = emPe(c);
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length], d = dist(a, b), ang = Math.atan2(b.y - a.y, b.x - a.x);
      const ch = Math.round(d) + '|' + Math.round(((ang + Math.PI * 2) % Math.PI) * 50);
      if (d * z < 46 * u || (pts.length === 4 && vistos.has(ch))) return;
      const p = S({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), k = 11 * u, n = S(c.centro), X = p.x - Math.sin(ang) * k, Y = p.y + Math.cos(ang) * k;
      if (Math.abs(X - n.x) < (pe ? 24 : 48) * u && Math.abs(Y - n.y) < (pe ? 48 : 24) * u) return; // não cobre o nome do cômodo
      vistos.add(ch);
      texto(m(d), X, Y, 10.5, K.sub, 500, legivel(ang));
    });
  }

  for (const c of faces.comodos) {
    const meta = metaDe(c, proj.comodos), p = S(c.centro), larg = Math.sqrt(Math.max(0, c.area)) * z / u;
    if (larg < 34) continue;
    const t = larg < 80 ? 10.5 : 13.5, area = m(areaPiso(c, proj, faces, op.vaos) * 100) + ' m²', pe = emPe(c);
    if (pe) { const k = (pe / 2 + 1) * u; texto(tr(meta?.nome || 'Cômodo'), p.x - k, p.y, pe, K.texto, 650, -Math.PI / 2, K.halo, true); texto(area, p.x + k, p.y, Math.min(pe, t - 1.5), K.sub, 500, -Math.PI / 2); continue; }
    const xs = c.contorno.map(q => q.x), [linhas, tam] = cabeNome(g, tr(meta?.nome || 'Cômodo'), (Math.max(...xs) - Math.min(...xs)) * z / u - 6, t), alto = tam + 2;
    linhas.forEach((l, i) => texto(l, p.x, p.y + (8 - (linhas.length - i) * alto) * u, tam, K.texto, 650, 0, K.halo, true)); // o nome já veio traduzido
    texto(area, p.x, p.y + 8 * u, Math.min(tam, t - 1.5), K.sub, 500);
  }

  // número de degraus, no primeiro lance (no U, entre os dois)
  if (op.nomes !== false) for (const e of [...(proj.escadas || []), ...(op.fantasma && !MOVEIS[op.fantasma.tipo] ? [op.fantasma] : [])]) {
    const { n, l } = medidas(e, alt), cabe = (e.tipo === 'U' ? l : e.larg) * z / u; if (!n || cabe < 22) continue;
    const ds = degraus(e, alt), q = S(e.tipo === 'U' ? e : ds[Math.floor((e.tipo === 'L' ? ds.findIndex(d => d.patamar) : n) / 2)]); texto(cabe > 66 ? n + ' degraus' : String(n), q.x, q.y, 11, CLARO.texto, 650);
  }

  // recuos, área do terreno e nome da rua
  if (lote) {
    const r = recuos(proj.terreno, caixaCasa(faces, proj) || lote.lote), c = caixaCasa(faces, proj), t = proj.terreno;
    if (op.cotas !== false && c) {
      const mx = (c.x0 + c.x1) / 2, my = (c.y0 + c.y1) / 2, ls = { y1: [{ x: mx, y: c.y1 }, { x: mx, y: t.y1 }], x0: [{ x: t.x0, y: my }, { x: c.x0, y: my }], y0: [{ x: mx, y: t.y0 }, { x: mx, y: c.y0 }], x1: [{ x: c.x1, y: my }, { x: t.x1, y: my }] };
      for (const k in ls) {
        const [a, b] = ls[k].map(S), v = Math.abs(a.x - b.x) + Math.abs(a.y - b.y); if (v < 26 * u || (ls[k][1].x - ls[k][0].x) + (ls[k][1].y - ls[k][0].y) < 0) continue;
        g.strokeStyle = '#3c4a3a'; g.lineWidth = u; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); for (const q of [a, b]) { g.moveTo(q.x - 4 * u, q.y + 4 * u); g.lineTo(q.x + 4 * u, q.y - 4 * u); } g.stroke();
        texto(m((v / z)) + ' m', (a.x + b.x) / 2, (a.y + b.y) / 2, 11, '#2f3b2e', 600, a.x === b.x && v > 50 * u ? -Math.PI / 2 : 0);
      }
    }
    const p = S(lote.p(lote.L / 2, -312)); if (z / u > .12) texto('RUA', p.x, p.y, 11, '#ffffff', 700, t.frente % 2 ? -Math.PI / 2 : 0, 'rgba(60,66,72,.6)');
  }

  // medidas totais por fora
  if (op.cotas !== false) for (const x of lote ? [{ contorno: [{ x: lote.lote.x0, y: lote.lote.y0 }, { x: lote.lote.x1, y: lote.lote.y1 }] }] : faces.externos.filter(f => !f.interno)) {
    const xs = x.contorno.map(p => p.x), ys = x.contorno.map(p => p.y), rua = f => lote && proj.terreno.frente === f ? 430 * z : 0, o = 24 * u + rua(2), ox = 24 * u + rua(1);
    const a = S({ x: Math.min(...xs), y: Math.min(...ys) }), b = S({ x: Math.max(...xs), y: Math.max(...ys) });
    g.strokeStyle = K.fora; g.lineWidth = u; g.beginPath();
    g.moveTo(a.x, a.y - o); g.lineTo(b.x, a.y - o); g.moveTo(a.x - ox, a.y); g.lineTo(a.x - ox, b.y);
    for (const [X, Y] of [[a.x, a.y - o], [b.x, a.y - o], [a.x - ox, a.y], [a.x - ox, b.y]]) { g.moveTo(X - 4 * u, Y + 4 * u); g.lineTo(X + 4 * u, Y - 4 * u); }
    g.stroke();
    texto(m((b.x - a.x) / z) + ' m', (a.x + b.x) / 2, a.y - o, 12, K.fora, 600, 0, K.papel);
    texto(m((b.y - a.y) / z) + ' m', a.x - ox, (a.y + b.y) / 2, 12, K.fora, 600, -Math.PI / 2, K.papel);
  }

  const w = sel?.k === 'parede' && proj.paredes.find(p => p.id === sel.id);
  if (w) for (const p of [w.a, w.b]) {
    const q = S(p); g.beginPath(); g.arc(q.x, q.y, 8 * u, 0, 7);
    g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3 * u; g.strokeStyle = K.sel; g.stroke();
  }
  g.restore();
  return { S, texto };
}
