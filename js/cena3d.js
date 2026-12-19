// Visão 3D: maquete (gira em volta) e passeio em primeira pessoa.
import * as T from '../vendor/three.min.js';
import { areaSinal, dist, dentro, metaDe } from './geo.js';
import { livrePerto, obstaculos, quadricula, rota } from './caminho.js';
import { formas, MOVEIS } from './moveis.js';
import { PISOS, pontas, pontoDe, sorteio } from './desenho.js';
import { novoTerreno, partes } from './terreno.js';
import { TIPOS } from './foto.js';
import { MALHAS, almofada, imagemFolhas } from './malhas.js';

let rd, cena, cam, orb, grupo, sol, teto, proj, faces, quadro = 0, ant = 0, redesenha = 0;
let ativo = false, modo = 'maquete', inteiras = false, paredes3 = [];
let pos = { x: 0, y: 0 }, giro = 0, inclina = 0, base = { x: 0, y: 0, r: 5 };
let lote = null, parada = false, ceu, chao, rotulos = [], noite = false, comTelhado = false, telhado, hemi, lampadas = [], marca, bate = () => false, quad = null, passos = [], vel = { x: 0, y: 0 }, olhando = false, aoMover = null;
const teclas = new Set(), joy = { x: 0, y: 0 }, texs = new Map(), geos = new Map(), cores = new Map();
let mats = null, pisos = new Map(), visiveis = '', escala = 1, nitido = true, soma = 0, conta = 0, antes = 0, fixa = false, ultima = '';

// A cena é juntada em poucas malhas: a cor vai em cada vértice e só muda o tipo de material.
const classes = () => mats ||= {
  fosco: new T.MeshLambertMaterial({ vertexColors: true }),
  metal: new T.MeshStandardMaterial({ vertexColors: true, metalness: .7, roughness: .3 }),
  verniz: new T.MeshStandardMaterial({ vertexColors: true, metalness: .08, roughness: .24 }),
  madeira: new T.MeshLambertMaterial({ vertexColors: true, map: fina('madeira') }),
  tecido: new T.MeshLambertMaterial({ vertexColors: true, map: fina('tecido') }),
  folha: new T.MeshLambertMaterial({ vertexColors: true, map: fina('folha'), alphaTest: .5, side: T.DoubleSide }),
  espelho: new T.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .04 }),
  vidro: new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .28, roughness: .05, metalness: .1, depthWrite: false }),
  teto: new T.MeshLambertMaterial({ color: '#fdfdfb', side: T.DoubleSide, emissive: '#55534e' }),
  laje: new T.MeshLambertMaterial({ color: '#bdb8ae', side: T.DoubleSide }),
  luz: new T.MeshBasicMaterial({ vertexColors: true }),
};
const mat = (cor, classe = 'fosco') => ({ cor, classe });
const COM_UV = new Set(['madeira', 'tecido', 'folha']);
/** Texturas claras que só dão o grão: a cor vem do vértice. */
function fina(tipo) {
  let c, n = 256;
  if (tipo === 'folha') c = imagemFolhas();
  else {
    c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); const al = sorteio(13);
    g.fillStyle = '#ececec'; g.fillRect(0, 0, n, n);
    if (tipo === 'madeira') for (let i = 0; i < 190; i++) { const y = al() * n, v = al() > .45 ? '40,20,5' : '255,255,255', d = al() * 6 - 3; g.strokeStyle = `rgba(${v},${.02 + al() * .075})`; g.lineWidth = .6 + al() * 2.4; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(85, y + d, 170, y - d, n, y); g.stroke(); }
    else for (let x = 0; x < n; x += 4) for (let y = 0; y < n; y += 4) { const v = ((x + y) / 4 % 2 ? 222 : 246) + al() * 14 - 7; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 4); }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (tipo !== 'folha') t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
const inox = () => mat('#b9bec4', 'metal'), vidro = () => mat('#bcd9e6', 'vidro');
const BRILHO = { claro: .32, cinza: .34, marmore: .2 };
function matPiso(tipo) {
  if (!pisos.has(tipo)) pisos.set(tipo, BRILHO[tipo] ? new T.MeshStandardMaterial({ map: textura(tipo), roughness: BRILHO[tipo], metalness: 0, envMapIntensity: .8 }) : new T.MeshLambertMaterial({ map: textura(tipo), side: T.DoubleSide }));
  if (BRILHO[tipo]) pisos.get(tipo).side = T.DoubleSide;
  return pisos.get(tipo);
}
const geo = (ch, cria) => { if (!geos.has(ch)) { if (geos.size > 600) { for (const g of geos.values()) g.dispose(); geos.clear(); } geos.set(ch, cria()); } return geos.get(ch); };
const cubo = () => geo('cubo', () => new T.BoxGeometry(1, 1, 1));

/** Acrescenta uma forma ao balde. base = { x, y, z, rot }: lugar do móvel ou da parede. */
function junta(balde, base, g, m, x, y, z, ex = 1, ey = 1, ez = 1, veio = 1) {
  if (!balde[m.classe]) balde[m.classe] = { p: [], n: [], c: [], i: [], u: [] };
  const b = balde[m.classe], P = g.attributes.position.array, N = g.attributes.normal.array, ini = b.p.length / 3, cs = Math.cos(base.rot), sn = Math.sin(base.rot);
  const K = m.cor ? null : g.attributes.color.array, U = COM_UV.has(m.classe), uv = m.classe === 'folha' && g.attributes.uv.array, esc = m.classe === 'madeira' ? 90 : 26;
  if (m.cor && !cores.has(m.cor)) cores.set(m.cor, new T.Color(m.cor));
  const { r, g: v, b: a } = m.cor ? cores.get(m.cor) : {};
  for (let i = 0; i < P.length; i += 3) {
    const X = P[i] * ex + x, Z = P[i + 2] * ez + z;
    b.p.push(base.x + X * cs - Z * sn, base.y + P[i + 1] * ey + y, base.z + X * sn + Z * cs);
    b.n.push(N[i] * cs - N[i + 2] * sn, N[i + 1], N[i] * sn + N[i + 2] * cs); if (K) b.c.push(K[i], K[i + 1], K[i + 2]); else { const nx = N[i] * cs - N[i + 2] * sn, f = m.classe === 'luz' ? 1 : (1 - .13 * nx * nx) * (N[i + 1] < -.5 ? .72 : 1); b.c.push(r * f, v * f, a * f); } // cada face com um tom, para os cantos aparecerem
    if (uv) b.u.push(uv[i / 3 * 2], uv[i / 3 * 2 + 1]);
    else if (U) { // projeta pelo lado para onde a face olha, com o veio no sentido do comprimento
      const q = [X, P[i + 1] * ey + y, Z], ax = Math.abs(N[i]), ay = Math.abs(N[i + 1]), az = Math.abs(N[i + 2]), d = ax > ay && ax > az ? 0 : ay > az ? 1 : 2, e = d === 0 ? [1, 2] : d === 1 ? [0, 2] : [0, 1], k = e[1] === veio ? [e[1], e[0]] : e;
      b.u.push(q[k[0]] / esc * .5, q[k[1]] / esc + (d + 1) * .37);
    }
  }
  if (g.index) for (const i of g.index.array) b.i.push(ini + i); else for (let i = 0; i < P.length / 3; i++) b.i.push(ini + i);
}
function fechaBalde(balde, pai) {
  for (const [k, b] of Object.entries(balde)) {
    const g = new T.BufferGeometry(); g.setIndex(b.i);
    for (const [n, v] of [['position', b.p], ['normal', b.n], ['color', b.c]]) g.setAttribute(n, new T.Float32BufferAttribute(v, 3));
    if (COM_UV.has(k)) g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
    const o = new T.Mesh(g, classes()[k]); o.castShadow = k !== 'vidro' && k !== 'luz'; o.receiveShadow = /fosco|madeira|tecido|verniz/.test(k); pai.add(o);
  }
}

function textura(tipo) {
  if (texs.has(tipo)) return texs.get(tipo);
  const c = document.createElement('canvas'), n = c.width = c.height = 512, g = c.getContext('2d');
  const al = sorteio(7); let lado = 60;
  const ruido = (q, a, b) => { for (let i = 0; i < q; i++) { g.fillStyle = `rgba(${al() > .5 ? '255,255,255' : '0,0,0'},${a * al()})`; g.fillRect(al() * n, al() * n, b, b); } };
  const fundo = cor => { g.fillStyle = cor; g.fillRect(0, 0, n, n); };
  if (tipo === 'madeira' || tipo === 'madeiraesc') {
    const esc = tipo === 'madeiraesc'; lado = 160; fundo(esc ? '#3d2718' : '#8d6440');
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
      const x = (j * 256 + (i * 97) % 256) % n, y = i * 64, luz = esc ? 23 + al() * 8 : 47 + al() * 11;
      for (const d of [0, -n]) {
        g.fillStyle = `hsl(${27 + i % 3 * 2},38%,${luz}%)`; g.fillRect(x + d, y, 255, 63);
        g.strokeStyle = 'rgba(60,30,10,.13)';
        for (let k = 0; k < 5; k++) { const yy = y + 7 + k * 12; g.beginPath(); g.moveTo(x + d, yy); g.bezierCurveTo(x + d + 80, yy + 5, x + d + 170, yy - 5, x + d + 255, yy); g.stroke(); }
      }
    }
  } else if (tipo === 'marmore') {
    lado = 120; fundo('#eeedeb');
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = `rgba(120,122,130,${.08 + al() * .16})`; g.lineWidth = 1 + al() * 4; g.beginPath(); let x = al() * n, y = 0; g.moveTo(x, y);
      while (y < n) { x += (al() - .42) * 70; y += 30 + al() * 30; g.lineTo(x, y); } g.stroke();
    }
    g.strokeStyle = '#d3d1cd'; g.lineWidth = 4; g.strokeRect(0, 0, n, n);
  } else if (tipo === 'carpete') { lado = 120; fundo('#a79eac'); ruido(22000, .14, 3); }
  else if (tipo === 'telha') {
    lado = 100; fundo('#b1603f');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const q = g.createLinearGradient(i * 128, 0, i * 128 + 128, 0); q.addColorStop(0, 'rgba(60,20,8,.5)'); q.addColorStop(.35, 'rgba(255,190,150,.22)'); q.addColorStop(1, 'rgba(60,20,8,.28)');
      g.fillStyle = `rgba(${al() > .5 ? '255,210,170' : '60,20,10'},${al() * .12})`; g.fillRect(i * 128, j * 128, 128, 128); g.fillStyle = q; g.fillRect(i * 128, j * 128, 128, 128); g.fillStyle = 'rgba(40,12,4,.45)'; g.fillRect(i * 128, j * 128, 128, 9);
    }
  } else if (tipo === 'grama') {
    lado = 420; fundo('#78875a');
    for (let i = 0; i < 15000; i++) { const x = al() * n, y = al() * n, k = al(); g.strokeStyle = `hsla(${74 + k * 24},${20 + k * 12}%,${26 + al() * 26}%,.5)`; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + al() * 5 - 2.5, y - 3 - al() * 5); g.stroke(); }
  }
  else if (tipo === 'asfalto') { lado = 260; fundo('#62656a'); ruido(26000, .2, 2); }
  else if (tipo === 'cimento') {
    lado = 400; fundo('#b3b0aa');
    for (let i = 0; i < 90; i++) {
      const r = 30 + al() * 70, x = r + al() * (n - 2 * r), y = r + al() * (n - 2 * r), q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgba(${al() > .5 ? '255,255,255' : '70,70,70'},.07)`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  } else {
    const [cor, div, rejunte] = { claro: ['#e9e6df', 1, '#cbc7be'], cinza: ['#a9adb0', 1, '#8d9194'], ceramica: ['#dfe9ec', 2, '#b5c4c9'], calcada: ['#c3c1bb', 2, '#a6a49e'], externo: ['#cbc4b6', 2, '#aea697'], barro: ['#c07a58', 2, '#e0c6b4'] }[tipo];
    fundo(cor); ruido(1500, .035, 5); g.strokeStyle = rejunte; g.lineWidth = 6;
    for (let i = 0; i < div; i++) for (let j = 0; j < div; j++) g.strokeRect(i * n / div, j * n / div, n / div, n / div);
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / lado, 1 / lado); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  texs.set(tipo, t); return t;
}

const FEITIO = { '#a9784f': 'madeira', '#c99f74': 'madeira', '#fbfbfa': 'verniz', '#6d6a66': 'verniz', '#23262b': 'verniz' };
function movel(o, balde) {
  const M = MOVEIS[o.tipo], base = { x: o.x, y: M.y || 0, z: o.y, rot: o.rot };
  if (MALHAS[o.tipo]) { for (const q of MALHAS[o.tipo](o)) { junta(balde, base, q.g, q, 0, 0, 0); q.g.dispose(); } return; }
  for (const f of formas(o)) forma(f, balde, base, f.cor === o.cor || f.igual ? M.mt || 'fosco' : FEITIO[f.cor] || (M.mt === 'tecido' ? 'tecido' : 'fosco'));
}
function forma(f, balde, base, classe) {
  const m = mat(f.cor, f.vidro ? 'vidro' : f.espelho ? 'espelho' : f.cor === '#b9bec4' ? 'metal' : classe), veio = f.f !== 'b' ? 1 : f.l >= f.a && f.l >= f.p ? 0 : f.a >= f.p ? 1 : 2;
  if (f.fofo) return junta(balde, base, geo('fofo', almofada), m, f.x, f.y + f.a / 2, f.z, f.l, f.a, f.p);
  if (f.f === 'b') {
    const r = Math.min(f.r, f.l / 2.01, f.a / 2.01, f.p / 2.01);
    // só arredonda o que aparece: peça pequena ou raio mínimo vira caixa simples
    if (r > 1.2 && f.l > 8 && f.p > 8) junta(balde, base, geo(`r${f.l}|${f.a}|${f.p}|${r}`, () => new T.RoundedBoxGeometry(f.l, f.a, f.p, r > 3 ? 3 : 1, r)), m, f.x, f.y + f.a / 2, f.z, 1, 1, 1, veio);
    else junta(balde, base, cubo(), m, f.x, f.y + f.a / 2, f.z, f.l, f.a, f.p, veio);
  } else if (f.f === 'c') { const n = Math.max(f.r, f.r2) > 12 ? 28 : 10; junta(balde, base, geo(`c${f.r2 / f.r}|${n}`, () => new T.CylinderGeometry(f.r2 / f.r, 1, 1, n)), m, f.x, f.y + f.a / 2, f.z, f.r, f.a, f.r); }
  else { const n = f.r > 10 ? 20 : 8; junta(balde, base, geo('e' + n, () => new T.SphereGeometry(1, n, Math.round(n * .65))), m, f.x, f.y, f.z, f.r, f.r * f.k, f.r); }
}

function superficie(c, m, y, pai) {
  const s = new T.Shape(), liga = (k, pts) => pts.forEach((p, i) => i ? k.lineTo(p.x, p.y) : k.moveTo(p.x, p.y));
  liga(s, c.eixo);
  for (const f of c.furosEixo) { const h = new T.Path(); liga(h, f); s.holes.push(h); }
  const o = new T.Mesh(new T.ShapeGeometry(s), m);
  o.position.y = y; o.rotation.x = Math.PI / 2; o.receiveShadow = true; (pai || grupo).add(o); return o;
}

function parede({ w, a, b, discos }, pd, balde, pintura = [], fora = 0) {
  const c = dist(w.a, w.b), base = { x: w.a.x, y: 0, z: w.a.y, rot: Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) };
  const cor = mat(proj.cfg.corParede || '#f3efe8'), branco = mat('#fbfbfa'), caixilho = mat('#3d434a');
  const cx = (X, Y, Z, L, A, P, m) => junta(balde, base, cubo(), m, X, Y, Z, L, A, P);
  const bloco = (x0, x1, y0, y1) => { if (x1 - x0 > .1 && y1 - y0 > .1) cx((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, w.esp, cor); };
  const vid = (...q) => cx(...q, vidro());
  let x = -a;
  for (const o of proj.aberturas.filter(o => o.parede === w.id).sort((p, q) => p.t - q.t)) {
    const i = Math.max(x, o.t - o.larg / 2), f = Math.min(c + b, o.t + o.larg / 2), topo = Math.min(pd, o.peitoril + o.alt), l = f - i, e = w.esp, h = topo - o.peitoril;
    if (l < 5 || h < 5) continue;
    bloco(x, i, 0, pd); bloco(i, f, 0, o.peitoril); bloco(i, f, topo, pd); x = f;
    const k = (i + f) / 2, y = o.peitoril + h / 2;
    const aro = (m, p) => { cx(i + 2, y, 0, 4, h, p, m); cx(f - 2, y, 0, 4, h, p, m); cx(k, topo - 2, 0, l - 8, 4, p, m); };
    if (o.peitoril) {
      aro(branco, e + 2); cx(k, o.peitoril + 1.5, 0, l + 8, 3, e + 10, mat('#d9d5cc'));
      // duas folhas de correr, com caixilho escuro
      for (const [s, z] of [[-1, -2], [1, 2]]) { const L = (l - 8) / 2 + 2, X = k + s * (L / 2 - 1), H = h - 7, Y = y - .5; for (const q of [-1, 1]) { cx(X + q * (L / 2 - 1.5), Y, z, 3, H, 3, caixilho); cx(X, Y + q * (H / 2 - 1.5), z, L, 3, 3, caixilho); } vid(X, Y, z, L - 5, H - 5, .8); }
      if (fora) { const z = fora * (e / 2 + .8); for (const q of [-1, 1]) cx(k + q * (l / 2 + 3.5), y, z, 7, h + 14, 1.8, branco); cx(k, topo + 3.5, z, l + 14, 7, 1.8, branco); }
    } else if (o.tipo === 'porta') {
      const q = o.lado < 0 ? -1 : 1, hx = o.inv ? f - 6 : i + 6;
      aro(mat('#efeae1'), e + 3);
      cx(hx, (h - 5) / 2, q * (e / 2 + l / 2 - 2), 4, h - 5, l - 8, mat('#b98d62', 'madeira'));
      cx(hx, 100, q * (e / 2 + l - 14), 13, 2, 2, inox());
    } else if (o.tipo === 'correr') {
      const al = mat('#3a3f45'), L = l * .53;
      aro(al, e * .7);
      // a segunda folha fica quase toda recolhida, deixando a passagem aberta
      for (const [X, Z] of [[i + L / 2, -3], [i + L / 2 + l * .08, 3]]) {
        vid(X, y, Z, L - 8, h - 10, 1);
        for (const d of [-1, 1]) cx(X + d * (L / 2 - 2), y, Z, 4, h - 4, 4, al);
        cx(X, 3, Z, L - 8, 6, 4, al);
      }
    } else if (o.tipo === 'portao') for (let Y = 8; Y < topo - 4; Y += 15) cx(k, Y, 0, l, 13.6, 5, mat('#8a9096'));
  }
  bloco(x, c + b, 0, pd);
  const capaRodape = q => {
    let X = q.t0; const tira = (x0, x1) => { if (x1 - x0 > 1) cx((x0 + x1) / 2, 3.5, q.s * (w.esp / 2 + .7), x1 - x0, 7, 1.4, branco); };
    for (const o of proj.aberturas.filter(o => o.parede === w.id && o.peitoril < 7).sort((p, r) => p.t - r.t)) { const i = o.t - o.larg / 2, f = o.t + o.larg / 2; if (f < q.t0 || i > q.t1) continue; tira(X, i); X = f; }
    tira(X, q.t1);
  };
  if (fora) { // barrado na fachada
    let X = -a; const tira = (x0, x1) => { if (x1 - x0 > 1) cx((x0 + x1) / 2, 17, fora * (w.esp / 2 + .6), x1 - x0, 40, 1.4, mat('#a39a8d')); };
    for (const o of proj.aberturas.filter(o => o.parede === w.id && o.peitoril < 37).sort((p, r) => p.t - r.t)) { tira(X, o.t - o.larg / 2); X = o.t + o.larg / 2; } tira(X, c + b);
  }
  // pintura ou revestimento do cômodo: uma camada fina do lado de dentro
  for (const q of pintura) {
    if (q.rodape) { capaRodape(q); continue; }
    const capa = (x0, x1, y0, y1) => { if (x1 - x0 > .1 && y1 - y0 > .1) cx((x0 + x1) / 2, (y0 + y1) / 2, q.s * (w.esp / 2 + .3), x1 - x0, y1 - y0, .8, mat(q.cor)); };
    let X = q.t0;
    for (const o of proj.aberturas.filter(o => o.parede === w.id).sort((p, r) => p.t - r.t)) {
      const i = Math.max(X, o.t - o.larg / 2), f = Math.min(q.t1, o.t + o.larg / 2); if (f - i < 1) continue;
      capa(X, i, 0, pd); capa(i, f, 0, o.peitoril); capa(i, f, Math.min(pd, o.peitoril + o.alt), pd); X = f;
    }
    capa(X, q.t1, 0, pd);
  }
  for (const p of discos) junta(balde, { x: p.x, y: 0, z: p.y, rot: 0 }, geo('c1|20', () => new T.CylinderGeometry(1, 1, 1, 20)), cor, 0, pd / 2, 0, w.esp / 2, pd, w.esp / 2);
}

/** Cor das paredes de cada cômodo, separada por parede e lado. */
function pinturas() {
  const r = new Map();
  for (const c of faces.comodos) {
    const k = metaDe(c, proj.comodos), cor = k?.parede || (k?.azulejo && '#dfe9ec'), rodape = !k?.azulejo && k?.piso !== 'grama'; if (!cor && !rodape) continue;
    for (const l of [...c.lados, ...c.ladosFuros]) {
      const w = proj.paredes.find(p => p.id === l.parede), d = dist(w.a, w.b), t = (l.t0 + l.t1) / 2 / d, n = { x: -(w.b.y - w.a.y) / d, y: (w.b.x - w.a.x) / d };
      for (const s of [1, -1]) {
        const p = { x: w.a.x + (w.b.x - w.a.x) * t + n.x * s * (w.esp / 2 + 4), y: w.a.y + (w.b.y - w.a.y) * t + n.y * s * (w.esp / 2 + 4) };
        if (!dentro(p, c.eixo) || c.furosEixo.some(f => dentro(p, f))) continue;
        if (!r.has(w.id)) r.set(w.id, []); if (cor) r.get(w.id).push({ t0: l.t0, t1: l.t1, s, cor }); if (rodape) r.get(w.id).push({ t0: l.t0, t1: l.t1, s, rodape });
      }
    }
  }
  return r;
}

/** Sombra suave embaixo dos móveis e no pé das paredes, pintada uma vez numa imagem só. */
function contato(b) {
  const L = b.x1 - b.x0, A = b.y1 - b.y0, k = Math.min(1.6, 1400 / Math.max(L, A)), c = document.createElement('canvas'), g = c.getContext('2d'), longe = 5000;
  c.width = Math.max(1, Math.ceil(L * k)); c.height = Math.max(1, Math.ceil(A * k));
  g.beginPath(); for (const q of faces.comodos) { q.eixo.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p.x - b.x0) * k, (p.y - b.y0) * k)); g.closePath(); } g.clip();
  g.shadowOffsetX = longe; g.strokeStyle = g.fillStyle = '#000'; g.lineCap = 'round';
  const X = x => (x - b.x0) * k - longe, Y = y => (y - b.y0) * k;
  g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = 34 * k;
  for (const w of proj.paredes) { g.lineWidth = w.esp * k; g.beginPath(); g.moveTo(X(w.a.x), Y(w.a.y)); g.lineTo(X(w.b.x), Y(w.b.y)); g.stroke(); }
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 16 * k;
  for (const o of proj.moveis) if (o.a > 8 && !MOVEIS[o.tipo].y) { g.save(); g.translate(X(o.x), Y(o.y)); g.rotate(o.rot); g.fillRect(-o.l / 2 * k, -o.p / 2 * k, o.l * k, o.p * k); g.restore(); }
  const tx = new T.CanvasTexture(c), m = new T.Mesh(new T.PlaneGeometry(L, A), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, fog: false }));
  m.rotation.x = -Math.PI / 2; m.position.set((b.x0 + b.x1) / 2, .6, (b.y0 + b.y1) / 2); m.userData.solta = () => { tx.dispose(); m.material.dispose(); }; grupo.add(m);
}

/** Duas águas quando o contorno é um retângulo; laje com platibanda nos outros casos. */
function cobre(pd, balde) {
  for (const x of faces.externos.filter(x => !x.interno)) {
    const xs = x.contorno.map(p => p.x), ys = x.contorno.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cor = proj.cfg.corParede || '#f3efe8';
    if (Math.abs(areaSinal(x.contorno)) < (x1 - x0) * (y1 - y0) * .985) {
      superficie({ eixo: x.contorno, furosEixo: [] }, classes().laje, pd + 2, telhado);
      x.contorno.forEach((p, i) => { const q = x.contorno[(i + 1) % x.contorno.length], d = dist(p, q); junta(balde, { x: p.x, y: 0, z: p.y, rot: Math.atan2(q.y - p.y, q.x - p.x) }, cubo(), mat(cor), d / 2, pd + 25, 0, d + 12, 50, 12); });
      continue;
    }
    const deita = x1 - x0 < y1 - y0, meio = (deita ? x1 - x0 : y1 - y0) / 2, comp = (deita ? y1 - y0 : x1 - x0) / 2, e = 50, h = meio * .32, cai = e * .32;
    const p = [], uv = [], ponto = (a, y, b) => deita ? [(x0 + x1) / 2 + b, y, (y0 + y1) / 2 + a] : [(x0 + x1) / 2 + a, y, (y0 + y1) / 2 + b];
    const tri = (...v) => v.forEach(q => { p.push(...ponto(q[0], q[1], q[2])); uv.push(q[0], q[3]); }), larg = Math.hypot(meio + e, h + cai), c = comp + e;
    for (const s of [1, -1]) { const A = [-c, pd + 8 - cai, s * (meio + e), larg], B = [c, pd + 8 - cai, s * (meio + e), larg], C = [c, pd + 8 + h, 0, 0], D = [-c, pd + 8 + h, 0, 0]; tri(A, B, C, A, C, D); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const m = new T.Mesh(g, matPiso('telha')); m.castShadow = true; telhado.add(m);
    // forro e testeira do beiral: dão espessura ao telhado e fecham o encontro com a parede
    const b = [], bc = [], kb = new T.Color('#f1ece2'), quad4 = (...v) => [0, 1, 2, 0, 2, 3].forEach(i => { b.push(...ponto(...v[i])); bc.push(kb.r, kb.g, kb.b); });
    for (const s of [1, -1]) {
      const A = [-c, pd + 8 - cai, s * (meio + e)], B = [c, pd + 8 - cai, s * (meio + e)], C = [c, pd + 8 + h, 0], D = [-c, pd + 8 + h, 0], g = ([x, y, z]) => [x, y - 14, z];
      quad4(g(A), g(B), g(C), g(D)); quad4(A, B, g(B), g(A)); quad4(B, C, g(C), g(B)); quad4(D, A, g(A), g(D));
    }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(b, 3)); bg.setAttribute('color', new T.Float32BufferAttribute(bc, 3)); bg.computeVertexNormals();
    classes().oitao ||= new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); const bm = new T.Mesh(bg, classes().oitao); bm.castShadow = true; telhado.add(bm);
    // oitões
    const q = [], cr = []; const k = new T.Color(cor);
    for (const s of [1, -1]) for (const v of [[s * (comp - .5), pd - 1, -meio], [s * (comp - .5), pd - 1, meio], [s * (comp - .5), pd + h + 4, 0]]) { q.push(...ponto(...v)); cr.push(k.r, k.g, k.b); }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(q, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cr, 3)); o.computeVertexNormals();
    classes().oitao ||= new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); telhado.add(new T.Mesh(o, classes().oitao));
  }
}

/** Terreno: gramado, caminhos, muro, portões, calçada e rua. */
function externo(q, t, balde) {
  const plano = (r, tipo, y) => superficie({ eixo: [{ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y0 }, { x: r.x1, y: r.y1 }, { x: r.x0, y: r.y1 }], furosEixo: [] }, matPiso(tipo), y);
  const caixote = (r, y0, y1, m) => junta(balde, { x: 0, y: 0, z: 0, rot: 0 }, cubo(), m, (r.x0 + r.x1) / 2, (y0 + y1) / 2, (r.y0 + r.y1) / 2, r.x1 - r.x0, y1 - y0, r.y1 - r.y0);
  const longe = 6000, rua = [-200, -900], guia = mat('#c9c7c1'), terra = mat('#7c7355');
  plano(q.lote, 'grama', -2.6); caixote(q.lote, -18, -2.9, terra);
  for (const c of q.caminhos) { plano(c, 'externo', -1); caixote(c, -2.9, -1.2, guia); }
  for (const [a, b] of [[-200, 0], [-1100, -900]]) { const r = q.ret(-longe, q.L + longe, a, b); plano(r, 'calcada', -2.5); caixote(r, -18, -2.8, guia); }
  for (const d of [rua[0] - 12, rua[1]]) caixote(q.ret(-longe, q.L + longe, d, d + 12), -18, -2, guia);
  plano(q.ret(-longe, q.L + longe, rua[1], rua[0]), 'asfalto', -13);
  for (let s = -3000; s < q.L + 3000; s += 420) caixote(q.ret(s, s + 200, -556, -544), -13, -12.6, mat('#e9e7df'));
  if (!t.muro) return;
  const cor = mat(proj.cfg.corParede || '#f3efe8'), capa = mat('#b9b3a8'), ferro = mat('#33383e');
  for (const r of q.muros) { caixote(r, -3, t.muro, cor); caixote({ x0: r.x0 - 1.5, x1: r.x1 + 1.5, y0: r.y0 - 1.5, y1: r.y1 + 1.5 }, t.muro, t.muro + 4, capa); }
  for (const g of q.portoes) { // ripado de metal; o de pedestre fica aberto
    const d = g.tipo === 'carro' ? { x: (g.b.x - g.a.x) / g.larg, y: (g.b.y - g.a.y) / g.larg } : g.n, b = { x: g.a.x, y: 0, z: g.a.y, rot: Math.atan2(d.y, d.x) }, n = Math.round(g.larg / 11), A = t.muro - 4;
    for (const y of [5, A - 2]) junta(balde, b, cubo(), ferro, g.larg / 2, y, 0, g.larg, 4, 5);
    for (let i = 0; i <= n; i++) junta(balde, b, cubo(), ferro, Math.min(g.larg - 2, Math.max(2, i * g.larg / n)), A / 2 + 1, 0, 6, A - 4, 2.4);
  }
}

// de onde vem o sol (x, altura, z), as cores na tela e as da foto realista
const LUZES = [
  { nome: 'Tarde', sol: [-.9, 1.7, .7], cor: '#fff1d8', forca: 2.5, ceu: '#ffffff', neblina: '#a9bb8a', hemi: '#ffffff', foto: ['#fff0da', 7, [1.1, 1.1, 1.1]] },
  { nome: 'Manhã', sol: [1.25, 1.15, .75], cor: '#ffe9c4', forca: 2.4, ceu: '#fffaf0', neblina: '#b3bf93', hemi: '#fdfaf2', foto: ['#ffe6bd', 6.4, [1.15, 1.1, 1.02]] },
  { nome: 'Pôr do sol', sol: [-1.5, .5, .85], cor: '#ffa45c', forca: 2.9, ceu: '#ffcfa6', neblina: '#c2a479', hemi: '#ffe3cb', foto: ['#ff9448', 6, [1.1, .74, .56]] },
  { nome: 'Noite', noite: true, sol: [-.9, 1.7, .7], cor: '#9db8ff', forca: .3, ceu: '#1b2740', neblina: '#151d2c', hemi: '#8fa6d8', foto: ['#b4c4f0', .3] },
];
let luz = 0;
function poeSol() { const [x, y, z] = LUZES[luz].sol; sol.position.set(base.x + base.r * x, base.r * y + (y > 1 ? 3 : 1), base.y + base.r * z); sol.target.position.set(base.x, 0, base.y); sol.updateMatrixWorld(); sol.target.updateMatrixWorld(); }

/** Dia ou noite. À noite, até seis luzes ficam nos cômodos mais perto. */
function ilumina() {
  const k = LUZES[luz]; ceu.material.color.set(k.ceu); cena.fog.color.set(k.neblina); cena.environmentIntensity = noite ? .1 : .34;
  hemi.intensity = noite ? .42 : modo === 'passeio' ? 2.05 : 1.6; hemi.color.set(k.hemi); hemi.groundColor.set(noite ? '#4a4238' : '#bfb196');
  sol.intensity = k.forca; sol.color.set(k.cor);
  classes().teto.emissive.set(noite ? '#15130f' : '#55534e');
  chao.material.color.set(noite ? '#7d8f95' : '#ffffff');
  for (const l of lampadas) l.visible = noite;
  if (noite) poeLampadas(); redesenha = 2;
}
function poeLampadas() {
  const p = modo === 'passeio' ? pos : null, cs = [...faces.comodos].sort((a, b) => p ? dist(a.centro, p) - dist(b.centro, p) : b.area - a.area);
  lampadas.forEach((l, i) => { const c = cs[i]; l.intensity = c ? 2.5 + Math.min(9, c.area / 1e4 * .32) : 0; if (c) l.position.set(c.centro.x / 100, proj.cfg.peDireito / 100 - .35, c.centro.y / 100); });
}

/** Sala clara com janelas, pintada numa imagem: é o que aparece refletido no metal, na louça e no carro. */
function reflexo() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 256;
  const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#f4f5f6'); q.addColorStop(.42, '#c9cccf'); q.addColorStop(.52, '#8b8780'); q.addColorStop(1, '#5d574e'); g.fillStyle = q; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#ffffff'; for (const [x, l] of [[30, 70], [165, 46], [280, 84], [430, 40]]) g.fillRect(x, 62, l, 52); g.fillRect(0, 0, 512, 22);
  g.fillStyle = 'rgba(60,60,64,.4)'; for (const x of [120, 240, 390]) g.fillRect(x, 70, 22, 66);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.mapping = T.EquirectangularReflectionMapping; return t;
}
function pintaCeu() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 512; const al = sorteio(77);
  const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#5f9bd0'); q.addColorStop(.3, '#93bfe2'); q.addColorStop(.47, '#d3e4ef'); q.addColorStop(.5, '#dbe7ee'); q.addColorStop(1, '#dbe7ee'); g.fillStyle = q; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 16; i++) { const X = 110 + al() * 800, Y = 95 + al() * 115, t = .5 + al(); for (let j = 0; j < 22; j++) { const r = (12 + al() * 24) * t, x = X + (al() - .5) * 150 * t, y = Y + (al() - .5) * 22 * t, k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(255,255,255,.2)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
  // fileiras de árvores ao longe
  for (const [alto, cor, n] of [[17, '#b4c6b7', 150], [12, '#95ad8e', 170], [7, '#86a072', 190]]) { g.fillStyle = cor; for (let i = 0; i < n; i++) { const r = alto * (.35 + al() * .5), x = i / n * 1024; for (const d of [-1024, 0, 1024]) { g.beginPath(); g.ellipse(x + d, 257 - r * .6, r, r, 0, 0, 7); g.fill(); } } g.fillRect(0, 253, 1024, 8); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

function inicia(tela) {
  rd = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
  rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap; rd.shadowMap.autoUpdate = false;
  rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = .98;
  cena = new T.Scene(); cena.fog = new T.Fog('#b7c79b', 40, 185);
  cena.environment = new T.PMREMGenerator(rd).fromEquirectangular(reflexo()).texture; cena.environmentIntensity = .34;
  hemi = new T.HemisphereLight('#ffffff', '#bfb196', 1.5); cena.add(hemi);
  for (let i = 0; i < 6; i++) { const l = new T.PointLight('#ffd6a0', 10, 7, 1.5); l.visible = false; lampadas.push(l); cena.add(l); }
  marca = new T.Mesh(new T.RingGeometry(.13, .19, 28), new T.MeshBasicMaterial({ color: '#ff7a4d', transparent: true, opacity: .9, depthWrite: false })); marca.rotation.x = -Math.PI / 2; marca.visible = false; cena.add(marca);
  sol = new T.DirectionalLight('#fff1d8', 2.5); sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03; cena.add(sol, sol.target);
  chao = new T.Mesh(new T.CircleGeometry(200, 48), new T.MeshLambertMaterial({ map: textura('grama').clone() })); chao.material.map.repeat.set(95, 95);
  ceu = new T.Mesh(new T.SphereGeometry(190, 32, 16), new T.MeshBasicMaterial({ map: pintaCeu(), side: T.BackSide, fog: false, depthWrite: false, toneMapped: false })); ceu.renderOrder = 2; chao.renderOrder = 1; // por último: o que a casa já cobre não é pintado de novo
  cena.add(ceu);
  chao.rotation.x = -Math.PI / 2; chao.position.y = -.03; chao.receiveShadow = true; cena.add(chao);
  cam = new T.PerspectiveCamera(50, 1, .05, 400); cam.rotation.order = 'YXZ';
  orb = new T.OrbitControls(cam, tela); orb.enableDamping = true; orb.dampingFactor = .09; orb.maxPolarAngle = Math.PI / 2 - .04; orb.minDistance = 1.5; orb.maxDistance = 70;

  let d = null;
  tela.addEventListener('pointerdown', e => { if (modo === 'passeio' && !d) d = { x: e.clientX, y: e.clientY, id: e.pointerId, ix: e.clientX, iy: e.clientY, t: performance.now() }; });
  addEventListener('pointermove', e => {
    if (!d || d.id !== e.pointerId) return;
    if (!d.andou && Math.hypot(e.clientX - d.ix, e.clientY - d.iy) < 7) return; d.andou = olhando = true;
    giro += (e.clientX - d.x) * .005; inclina = Math.max(-1.2, Math.min(1.2, inclina + (e.clientY - d.y) * .005)); d.x = e.clientX; d.y = e.clientY;
  });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => {
    if (!d || d.id !== e.pointerId) return;
    if (ev === 'pointerup' && !d.andou && performance.now() - d.t < 500 && ativo && modo === 'passeio') clicaChao(e.clientX, e.clientY);
    d = null; olhando = false;
  });
  addEventListener('keydown', e => {
    if (!ativo || modo !== 'passeio' || e.ctrlKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(); if (/^([wasdqe]|shift|arrow\w+)$/.test(k)) { teclas.add(k); e.preventDefault(); }
  });
  addEventListener('keyup', e => teclas.delete(e.key.toLowerCase()));
  addEventListener('blur', () => teclas.clear());
  new ResizeObserver(() => ativo && ajusta()).observe(tela.parentElement);
}

function ajusta() {
  const p = rd.domElement.parentElement, l = p.clientWidth, a = p.clientHeight; if (!l || !a) return;
  rd.setPixelRatio(Math.min(devicePixelRatio, 1.5) * (nitido ? 1 : escala)); rd.setSize(l, a, false);
  cam.aspect = l / a; cam.updateProjectionMatrix(); redesenha = 2;
}
/** Em placa de vídeo fraca, baixa a resolução só enquanto a imagem se mexe. Se baixar não ajudar, volta ao normal. */
function ritmo(mexendo, dt) {
  if (!mexendo) { if (!nitido) { nitido = true; ajusta(); } soma = conta = 0; return; }
  if (nitido && escala < 1) { nitido = false; ajusta(); }
  if (fixa || document.hidden || dt <= 0 || dt > .2) return;
  soma += dt * 1000; if (++conta < 24) return;
  const media = soma / conta; soma = conta = 0;
  if (media < 21) return;
  if (antes && media > antes * .88) { escala = 1; fixa = true; nitido = true; ajusta(); return; }
  if (escala <= .5) { fixa = true; return; }
  antes = media; escala = Math.max(.5, escala * .75); nitido = false; ajusta();
}

/** Deixa a placa de vídeo pronta antes do primeiro clique, sem travar a página. */
export async function prepara(tela) {
  if (rd) return; try { inicia(tela); } catch { rd = null; return; }
  const b = {}, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); g.setAttribute('color', new T.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
  const t = new T.Group(); for (const m of [...Object.values(classes()), matPiso('claro'), matPiso('madeira')]) { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; t.add(o); await new Promise(r => setTimeout(r, 12)); if (ativo) return; }
  cena.add(t); await rd.compileAsync(cena, cam).catch(() => {}); cena.remove(t); g.dispose();
}

/** Monta a cena. Devolve false se o navegador não tem WebGL. */
export function abre(tela, p, f, caixa) {
  if (!rd) try { inicia(tela); } catch (e) { console.warn(e); rd = null; return false; }
  proj = p; faces = f;
  if (grupo) { grupo.traverse(o => { o.geometry?.dispose(); o.userData.solta?.(); }); cena.remove(grupo); }
  paredes3 = []; visiveis = ultima = ''; escala = 1; antes = soma = conta = 0; fixa = false; nitido = true;
  grupo = new T.Group(); grupo.scale.setScalar(.01); cena.add(grupo);
  teto = new T.Group(); telhado = new T.Group(); grupo.add(teto, telhado);
  const pd = proj.cfg.peDireito, comum = {}, tetos = {}, cobertura = {}, pint = pinturas();
  for (const c of faces.comodos) {
    const t = metaDe(c, proj.comodos)?.piso;
    superficie(c, matPiso(PISOS[t] ? t : 'claro'), 0);
    superficie(c, classes().teto, pd, teto).castShadow = true; // no passeio, o sol só entra pelas janelas
    junta(tetos, { x: c.centro.x, y: 0, z: c.centro.y, rot: 0 }, geo('c1|20', () => new T.CylinderGeometry(1, 1, 1, 20)), mat('#fff3d9', 'luz'), 0, pd - 3, 0, 16, 5, 16);
  }
  for (const x of faces.externos.filter(x => !x.interno)) {
    superficie({ eixo: x.contorno, furosEixo: [] }, classes().laje, -1);
    x.contorno.forEach((p, i) => { const q = x.contorno[(i + 1) % x.contorno.length], d = dist(p, q); junta(comum, { x: p.x, y: 0, z: p.y, rot: Math.atan2(q.y - p.y, q.x - p.x) }, cubo(), mat('#b9b5ad'), d / 2, -2.4, 0, d + 170, 1.2, 170); }); // calçada
  }
  for (const q of pontas(proj.paredes)) {
    const { w } = q, c = dist(w.a, w.b); if (c < 1) continue;
    // parede externa fica separada, porque some quando está na frente da câmera
    const n = { x: -(w.b.y - w.a.y) / c, y: (w.b.x - w.a.x) / c }, k = w.esp / 2 + 8;
    const temComodo = s => [.2, .5, .8].some(t => {
      const pt = { x: w.a.x + (w.b.x - w.a.x) * t + n.x * k * s, y: w.a.y + (w.b.y - w.a.y) * t + n.y * k * s };
      return faces.comodos.some(r => dentro(pt, r.eixo));
    });
    const i = temComodo(1), j = temComodo(-1);
    if (i === j) { parede(q, pd, comum, pint.get(w.id)); continue; }
    const g = new T.Group(), balde = {}; parede(q, pd, balde, pint.get(w.id), i ? -1 : 1); fechaBalde(balde, g); grupo.add(g);
    paredes3.push({ g, w, fora: i ? { x: -n.x, y: -n.y } : n });
  }
  for (const o of proj.moveis) movel(o, comum);
  lote = proj.terreno ? partes(proj.terreno, proj, faces) : null; if (lote) externo(lote, proj.terreno, comum); chao.position.y = lote ? -.16 : -.03;
  fechaBalde(comum, grupo); fechaBalde(tetos, teto); cobre(pd, cobertura); fechaBalde(cobertura, telhado);
  const cx = caixa || { x0: 0, y0: 0, x1: 500, y1: 500 }; if (faces.comodos.length) contato(cx);
  bate = obstaculos(proj, lote ? [...lote.muros, ...(proj.terreno.muro ? lote.portoes.filter(g => g.tipo === 'carro').map(g => ({ x0: Math.min(g.a.x, g.b.x), x1: Math.max(g.a.x, g.b.x), y0: Math.min(g.a.y, g.b.y), y1: Math.max(g.a.y, g.b.y) })) : [])] : []); quad = null; passos = []; vel = { x: 0, y: 0 };
  grupo.updateMatrixWorld(true); grupo.traverse(o => { o.matrixAutoUpdate = false; });
  const b = cx;
  base = { x: (b.x0 + b.x1) / 200, y: (b.y0 + b.y1) / 200, r: Math.max(2.5, Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 200) };
  if (lote) { const q = lote.lote; base.r = Math.max(base.r, Math.max(...[[q.x0, q.y0], [q.x1, q.y0], [q.x0, q.y1], [q.x1, q.y1]].map(([x, y]) => Math.hypot(x / 100 - base.x, y / 100 - base.y))) * .86); }
  poeSol();
  const s = sol.shadow.camera, e = base.r * (lote ? 1.25 : 1.35);
  s.left = s.bottom = -e; s.right = s.top = e; s.near = .1; s.far = base.r * 5 + 10; s.updateProjectionMatrix();
  ativo = true; ajusta(); muda(modo); ant = performance.now(); cancelAnimationFrame(quadro); anima(ant);
  return true;
}

export function fecha() { ativo = false; teclas.clear(); cancelAnimationFrame(quadro); }

const quartos = () => faces.comodos.filter(c => metaDe(c, proj.comodos));
const faceId = id => quartos().find(c => metaDe(c, proj.comodos).id === id);
/** Entrada da casa: o maior cômodo com porta para fora. */
function entrada() {
  const l = [...faces.comodos].sort((a, b) => b.area - a.area);
  return l.find(c => c.lados.some(q => !faces.comodos.some(o => o !== c && o.lados.includes(q)) && proj.aberturas.some(o => o.parede === q.parede && o.tipo !== 'portao' && !o.peitoril && o.t > q.t0 && o.t < q.t1))) || l[0];
}
/** md: maquete ou passeio. No passeio, comodo é o id de onde começar. */
export function muda(md, comodo) {
  modo = md; passos = []; marca.visible = false; vel = { x: 0, y: 0 }; teto.visible = md === 'passeio'; orb.enabled = md === 'maquete'; joy.x = joy.y = 0; redesenha = 2;
  if (md === 'maquete') {
    const k = base.r * (lote ? 2.05 : 2.4) / Math.min(1, cam.aspect);
    cam.fov = 45; orb.target.set(base.x, .4, base.y); cam.position.set(base.x + k * .38, k * .8, base.y + k * .64);
  } else {
    const r = comodo === 'fora' ? null : faceId(comodo) || entrada(), meio = { x: base.x * 100, y: base.y * 100 };
    cam.fov = cam.aspect < 1 ? 85 : 70; inclina = -.08;
    pos = r ? livre(r) : { x: meio.x, y: meio.y + base.r * 100 };
    const alvo = r ? longe(pos, r) : meio;
    const f = !r && (lote || (faces.comodos.length && partes(novoTerreno(proj, faces), proj, faces)));
    if (f?.casa) { // de frente para a casa, um pouco de lado; com muro alto, já do lado de dentro
      const alto = lote && proj.terreno.muro > 150, s = f.casa.s0 + (f.casa.s1 - f.casa.s0) * .32, q = f.p(alto ? f.portoes.find(g => g.tipo === 'gente')?.s ?? s : s, alto ? 45 : -Math.max(300, (cam.aspect < 1 ? 1550 : 1150) - f.casa.d0)); pos = bate(q) ? livrePerto(malhaChao(), q) || q : q;
    }
    giro = Math.atan2(pos.x - alvo.x, pos.y - alvo.y);
  }
  ilumina();
  cam.updateProjectionMatrix();
}

const longe = (p, r) => r.contorno.reduce((m, q) => dist(p, q) > dist(p, m) ? q : m, r.contorno[0]);
function livre(r) {
  const xs = r.contorno.map(p => p.x), ys = r.contorno.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const folhas = proj.aberturas.filter(o => o.tipo === 'porta').map(o => ({ ...pontoDe(o, proj.paredes.find(w => w.id === o.parede)), r: o.larg + 45 })); // não começa atrás de uma porta
  let m = r.centro, f = -1;
  for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) {
    const p = { x: x0 + (x1 - x0) * i / 14, y: y0 + (y1 - y0) * j / 14 };
    if (!dentro(p, r.contorno) || bate(p) || folhas.some(o => dist(o, p) < o.r)) continue;
    const d = dist(p, longe(p, r)); if (d > f) { f = d; m = p; }
  }
  return m;
}
const malhaChao = () => quad ||= quadricula(proj, bate, 250, lote ? [{ x: lote.lote.x0, y: lote.lote.y0 }, { x: lote.lote.x1, y: lote.lote.y1 }] : []);
/** Anda até o lugar clicado, desviando de paredes e móveis. */
function vaiAte(p) {
  passos = rota(malhaChao(), pos, p, bate); const f = passos.at(-1);
  marca.visible = !!f; if (f) marca.position.set(f.x / 100, .03, f.y / 100); redesenha = 2;
}
function clicaChao(x, y) {
  const r = rd.domElement.getBoundingClientRect(), raio = new T.Raycaster();
  raio.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), cam);
  const q = raio.intersectObject(grupo, true).find(h => h.object.visible && !h.object.userData.solta);
  if (q && q.distance < 40) vaiAte({ x: q.point.x * 100, y: q.point.z * 100 });
}
/** Cômodo embaixo de um ponto da tela, na maquete. */
export function comodoEm(x, y) {
  const r = rd.domElement.getBoundingClientRect(), raio = new T.Raycaster(); raio.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), cam);
  const { origin: o, direction: d } = raio.ray; if (d.y > -.01) return null; const t = -o.y / d.y, p = { x: (o.x + d.x * t) * 100, y: (o.z + d.z * t) * 100 }, c = faces.comodos.find(c => dentro(p, c.contorno));
  return c ? metaDe(c, proj.comodos)?.id : null;
}
/** Cômodo em que a pessoa está no passeio. */
export const ondeEsta = () => { const c = faces.comodos.find(c => dentro(pos, c.eixo)); return c ? metaDe(c, proj.comodos)?.id : null; };
/** Nomes que flutuam sobre os cômodos da maquete: [{ el, id }]. */
export function nomeia(l) { rotulos = l.map(q => ({ ...q, c: faceId(q.id) })).filter(q => q.c); redesenha = 2; }
function poeRotulos() {
  const p = rd.domElement.parentElement, v = new T.Vector3(), L = p.clientWidth, A = p.clientHeight, postos = [];
  for (const { el, c } of rotulos) {
    v.set(c.centro.x / 100, .5, c.centro.y / 100).project(cam); const x = (v.x + 1) / 2 * L, y = (1 - v.y) / 2 * A, fora = comTelhado || deLado() || v.z > 1 || x < 0 || y < 50 || x > L || y > A - 30, l = el.offsetWidth || 70;
    const bate = fora || postos.some(q => Math.abs(q.x - x) < (q.l + l) / 2 + 3 && Math.abs(q.y - y) < 27); el.style.visibility = bate ? 'hidden' : ''; if (bate) continue;
    postos.push({ x, y, l }); el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
  }
}
/** Leva direto para um ponto da planta (minimapa). */
export function leva(p) { const l = livrePerto(malhaChao(), p); if (l) { pos = l; passos = []; marca.visible = false; redesenha = 2; } }

function anima(t) {
  if (!ativo || parada) return;
  quadro = requestAnimationFrame(anima);
  const real = (t - ant) / 1000, dt = Math.max(0, Math.min(.05, real)); ant = t;
  let mexendo;
  if (modo === 'maquete') mexendo = orb.update();
  else {
    const k = (...l) => l.some(x => teclas.has(x)) ? 1 : 0;
    giro += (k('q', 'arrowleft') - k('e', 'arrowright')) * 1.9 * dt;
    const fr = k('w', 'arrowup') - k('s', 'arrowdown') - joy.y, ld = k('d') - k('a') + joy.x, n = Math.hypot(fr, ld);
    let alvoX = 0, alvoY = 0;
    if (n > .05) {
      const v = (k('shift') ? 380 : 210) / Math.max(1, n); passos = []; marca.visible = false;
      alvoX = (-Math.sin(giro) * fr + Math.cos(giro) * ld) * v; alvoY = (-Math.cos(giro) * fr - Math.sin(giro) * ld) * v;
    } else if (passos.length) {
      const p = passos[0], d = dist(p, pos);
      if (d < 8) { passos.shift(); if (!passos.length) marca.visible = false; }
      else {
        const v = Math.min(250, 60 + d * 3 + (passos.length > 1 ? 200 : 0)); alvoX = (p.x - pos.x) / d * v; alvoY = (p.y - pos.y) / d * v;
        if (!olhando && d > 25) { let g = Math.atan2(-alvoX, -alvoY) - giro; g = Math.atan2(Math.sin(g), Math.cos(g)); giro += g * Math.min(1, dt * 4); }
      }
    }
    // acelera e freia aos poucos, e desliza quando encosta
    const f = Math.min(1, dt * 11); vel.x += (alvoX - vel.x) * f; vel.y += (alvoY - vel.y) * f;
    if (!alvoX && !alvoY && Math.hypot(vel.x, vel.y) < 3) vel.x = vel.y = 0;
    if (vel.x || vel.y) {
      const dx = vel.x * dt, dy = vel.y * dt, preso = bate(pos), x0 = pos.x, y0 = pos.y;
      if (preso || !bate({ x: pos.x + dx, y: pos.y })) pos.x += dx; else vel.x = 0;
      if (preso || !bate({ x: pos.x, y: pos.y + dy })) pos.y += dy; else vel.y = 0;
      if (passos.length && Math.hypot(pos.x - x0, pos.y - y0) < Math.hypot(dx, dy) * .1) { passos = []; marca.visible = false; }
    }
    const agora = [pos.x, pos.y, giro, inclina].join(); mexendo = agora !== ultima; ultima = agora;
    cam.position.set(pos.x / 100, 1.6, pos.y / 100); cam.rotation.set(inclina, giro, 0);
    if (mexendo) { if (noite) poeLampadas(); aoMover?.(pos, giro); }
  }
  ritmo(mexendo, real);
  if (!mexendo && !redesenha) return; // parado: não gasta vídeo nem bateria
  redesenha = Math.max(0, redesenha - 1);
  pintaCena();
}

const deLado = () => inteiras ? false : cam.position.y - 1.2 < Math.hypot(cam.position.x - base.x, cam.position.z - base.y) * .36;
function pintaCena() {
  telhado.visible = comTelhado || modo === 'passeio'; let v = modo[0] + comTelhado;
  // de lado, a casa aparece fechada; de cima, some a parede que está na frente
  const lateral = deLado();
  for (const q of paredes3) {
    q.g.visible = lateral || modo === 'passeio' || inteiras || comTelhado || q.fora.x * (cam.position.x - q.w.a.x / 100) + q.fora.y * (cam.position.z - q.w.a.y / 100) < 0;
    v += q.g.visible ? 1 : 0;
  }
  // as sombras só mudam quando alguma parede aparece ou some
  if (v !== visiveis) { rd.shadowMap.needsUpdate = true; visiveis = v; }
  rd.render(cena, cam); if (modo === 'maquete') poeRotulos();
}

/** Para de desenhar enquanto a foto usa a placa de vídeo. */
export function pausa(v) { if (parada === v) return; parada = v; teclas.clear(); if (!v && ativo) { ant = performance.now(); redesenha = 2; quadro = requestAnimationFrame(anima); } }

const linear = (c, k = 1) => { const q = new T.Color(c); return [q.r * k, q.g * k, q.b * k]; };
/** Junta o que aparece na tela em triângulos soltos, com a câmera e as luzes, para a foto realista. */
export function cenaFoto(aspecto) {
  pintaCena(); const c = classes(), nomeDe = new Map(Object.entries(c).map(([k, m]) => [m, k])), camadas = [], tabela = new Map(), malhas = [];
  const camada = m => { const im = m.map?.image; if (!im) return -1; if (!tabela.has(im)) { tabela.set(im, camadas.length); camadas.push(im); } return tabela.get(im); };
  const grama = camada({ map: textura('grama') }), anda = o => { if (!o.visible || o.userData.solta) return; if (o.isMesh) malhas.push(o); o.children.forEach(anda); };
  grupo.updateMatrixWorld(true); anda(grupo); let n = 0; for (const o of malhas) n += (o.geometry.index || o.geometry.attributes.position).count / 3;
  const pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), uv = new Float32Array(n * 6), cor = new Float32Array(n * 3), tipo = new Uint8Array(n), cam3 = new Int16Array(n); let t = 0;
  for (const o of malhas) {
    const g = o.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv?.array, K = g.attributes.color?.array, I = g.index?.array, e = o.matrixWorld.elements, m = o.material, cl = nomeDe.get(m), tp = TIPOS[cl] ?? (cl ? 0 : m.isMeshStandardMaterial ? TIPOS.piso : 0), cd = camada(m), rp = m.map?.repeat, q = (I || { length: P.length / 3 }).length;
    for (let i = 0; i < q; i += 3, t++) {
      tipo[t] = tp; cam3[t] = cd;
      for (let j = 0; j < 3; j++) {
        const v = I ? I[i + j] : i + j, a = v * 3, x = P[a], y = P[a + 1], z = P[a + 2], d = t * 9 + j * 3, nx = N[a], ny = N[a + 1], nz = N[a + 2];
        for (let k = 0; k < 3; k++) { pos[d + k] = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]; nor[d + k] = (e[k] * nx + e[4 + k] * ny + e[8 + k] * nz) * 100; cor[t * 3 + k] += (K ? K[a + k] : m.color.toArray()[k]) / 3; }
        if (cd >= 0 && U) { uv[t * 6 + j * 2] = U[v * 2] * rp.x; uv[t * 6 + j * 2 + 1] = U[v * 2 + 1] * rp.y; }
      }
    }
  }
  const f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), lado = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), cima = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), h = Math.tan(cam.fov * Math.PI / 360);
  const dentroCasa = modo === 'passeio' && faces.comodos.some(q => dentro(pos2(), q.eixo)), pd = proj.cfg.peDireito / 100, luzes = [], vaos = [];
  if (noite || teto.visible) for (const q of faces.comodos) luzes.push([q.centro.x / 100, pd - .1, q.centro.y / 100, (noite ? 3 : .85) + Math.min(noite ? 8 : 2.2, q.area / 1e4 * (noite ? .4 : .11))]);
  if (teto.visible) for (const { w, fora } of paredes3) for (const o of proj.aberturas) if (o.parede === w.id && o.tipo !== 'portao') { const k = pontoDe(o, w), d = dist(w.a, w.b), r = o.larg / 200 - .03, alt = Math.min(o.alt, proj.cfg.peDireito - o.peitoril) / 100; vaos.push({ c: [k.x / 100, o.peitoril / 100 + alt / 2, k.y / 100], u: [(w.b.x - w.a.x) / d * r, 0, (w.b.y - w.a.y) / d * r], n: [fora.x, 0, fora.y], area: r * 2 * alt }); }
  vaos.sort((a, b) => Math.hypot(a.c[0] - cam.position.x, a.c[2] - cam.position.z) - Math.hypot(b.c[0] - cam.position.x, b.c[2] - cam.position.z)); luzes.sort((a, b) => Math.hypot(a[0] - cam.position.x, a[2] - cam.position.z) - Math.hypot(b[0] - cam.position.x, b[2] - cam.position.z));
  const pts = faces.externos.filter(x => !x.interno).flatMap(x => x.contorno), xs = pts.map(p => p.x / 100), ys = pts.map(p => p.y / 100), s = new T.Vector3().subVectors(sol.position, sol.target.position).normalize();
  return { pos, nor, uv, cor, tipo, camada: cam3, camadas, grama, ceu: ceu.material.map.image, olho: cam.position.toArray(), dir: f.toArray(), lado: lado.multiplyScalar(h * aspecto).toArray(), cima: cima.multiplyScalar(h).toArray(),
    sol: s.toArray(), solCor: linear(LUZES[luz].foto[0], LUZES[luz].foto[1]), ceuCor: noite ? linear('#3d4354', 1.1) : LUZES[luz].foto[2], neblina: noite ? linear('#151d2c', .6) : linear(LUZES[luz].neblina, 1.1), chao: chao.position.y,
    casa: pts.length ? [[Math.min(...xs), -.05, Math.min(...ys)], [Math.max(...xs), pd + .01, Math.max(...ys)]] : [[0, 0, 0], [0, 0, 0]], luzes, luzCor: linear(noite ? '#ffdcae' : '#fff1de'), brilhoLuz: noite ? 9 : 4, vaos,
    alvoLuz: noite ? .13 : dentroCasa ? .4 : .34, branco: dentroCasa && !noite ? .55 : 0, expMin: .45, expMax: noite ? 3.2 : dentroCasa ? 6 : 1.15 };
}
const pos2 = () => ({ ...pos });
export const joystick = (x, y) => { joy.x = x; joy.y = y; };
export const alternaParedes = () => { redesenha = 2; return (inteiras = !inteiras); };
/** Passa para a próxima luz e devolve o nome dela. */
export const trocaLuz = () => { luz = (luz + 1) % LUZES.length; noite = LUZES[luz].noite; poeSol(); ilumina(); rd.shadowMap.needsUpdate = true; return LUZES[luz].nome; };
export const alternaTelhado = () => { redesenha = 2; return (comTelhado = !comTelhado); };
export const ouve = f => { aoMover = f; f?.(pos, giro); };
export const foto = () => { if (!nitido) { nitido = true; ajusta(); } pintaCena(); return rd.domElement; };
export const estado = () => ({ modo, pos: { ...pos }, giro, triangulos: rd?.info.render.triangles, chamadas: rd?.info.render.calls, escala, nitido, passos: passos.length });
