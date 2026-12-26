// Formas detalhadas do 3D: carro, árvore, vaso de planta e louças. Medidas em cm, frente em z positivo.
import * as T from '../vendor/three.min.js';

import { sorteio } from './desenho.js';

const pot = (v, e) => Math.sign(v) * Math.abs(v) ** e;
/** Anel arredondado (superelipse). e alto deixa mais quadrado; afina estreita a parte de cima. */
const anel = (cx, cy, z, mx, my, e = 2.5, n = 20, afina = 0) => Array.from({ length: n }, (_, i) => {
  const a = i / n * Math.PI * 2, y = pot(Math.sin(a), 2 / e);
  return [cx + pot(Math.cos(a), 2 / e) * mx * (1 - afina * (y + 1) / 2), cy + y * my, z];
});
const deitado = (cx, y, cz, mx, mz, e = 2, n = 24) => anel(cx, cz, 0, mx, mz, e, n).map(([x, z]) => [x, y, z]);

/** Superfície que passa por todos os anéis, fechada nas pontas. */
function pele(aneis, tampas = true) {
  const p = [], ix = [], n = aneis[0].length;
  aneis.forEach(a => a.forEach(q => p.push(...q)));
  for (let i = 0; i < aneis.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, b, a + n, b, b + n, a + n);
  }
  if (tampas) for (const [k, s] of [[0, 1], [aneis.length - 1, -1]]) {
    const ini = p.length / 3, c = [0, 1, 2].map(d => aneis[k].reduce((t, q) => t + q[d], 0) / n);
    p.push(...c); aneis[k].forEach(q => p.push(...q));
    for (let j = 0; j < n; j++) { const a = ini + 1 + j, b = ini + 1 + (j + 1) % n; s > 0 ? ix.push(ini, b, a) : ix.push(ini, a, b); }
  }
  let v = 0; // volume negativo quer dizer que as faces estão viradas para dentro
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3]; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); }
  if (v < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  const g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
/** Curva suave pelos pontos [t, ...valores]. */
function curva(pts, t) {
  let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
  const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)], u = Math.max(0, Math.min(1, (t - b[0]) / (c[0] - b[0]))), h = c[0] - b[0];
  return b.slice(1).map((v, k) => {
    const j = k + 1, m0 = (c[j] - a[j]) / (c[0] - a[0] || 1) * h, m1 = (d[j] - b[j]) / (d[0] - b[0] || 1) * h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[j] + (u3 - u2) * m1;
  });
}
const passos = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const caixa = (x, y, z, l, a, p) => new T.BoxGeometry(l, a, p).translate(x, y, z);
const roda = (x, y, z, r, larg, n = 24) => new T.CylinderGeometry(r, r, larg, n).rotateZ(Math.PI / 2).translate(x, y, z);
const oval = (x, y, z, a, b, c) => new T.SphereGeometry(1, 14, 10).scale(a, b, c).translate(x, y, z);

// Carro: [posição, base, linha da cintura, largura] e [posição, teto, largura do vidro]
const LATARIA = [[-.5, 40, 74, .8], [-.485, 30, 92, .9], [-.45, 24, 99, .965], [-.36, 20, 100, 1], [-.1, 19, 97, 1], [.12, 19, 95, 1], [.24, 20, 93, 1], [.34, 21, 90, .99], [.43, 23, 85, .955], [.48, 26, 78, .89], [.5, 34, 68, .8]];
const CABINE = [[-.475, 96, .8], [-.44, 113, .82], [-.37, 134, .84], [-.26, 145, .85], [-.1, 148, .85], [.02, 144, .85], [.1, 130, .86], [.18, 110, .86], [.24, 93, .82]];
function carro({ l, p, a, cor }) {
  const k = a / 148, r = [], m = l / 2, poe = (g, cor, classe = 'fosco') => r.push({ g, cor, classe });
  const corpo = (t, f = 1) => { const [b, c, w] = curva(LATARIA, t); return anel(0, (b + c) / 2 * k, t * p, w * m * f, (c - b) / 2 * k * f, 4.2, 32); };
  poe(pele(passos(-.5, .5, 44).map(t => corpo(t))), cor, 'verniz');
  const cab = (t, f = 1, base = 88) => { const [c, w] = curva(CABINE, t), b = Math.min(base, c - 4); return anel(0, (b + c * f) / 2 * k, t * p, w * m, (c * f - b) / 2 * k, 4.5, 28, .2); };
  poe(pele(passos(-.475, .24, 30).map(t => cab(t))), '#1a2128', 'verniz');
  // teto e colunas na cor do carro
  poe(pele(passos(-.35, .045, 16).map(t => { const [c, w] = curva(CABINE, t); return anel(0, (c - 3) * k, t * p, w * m * .815, 4.2 * k, 3, 20); })), cor, 'verniz');
  for (const s of [-1, 1]) {
    for (const [t0, t1, e] of [[.035, .235, 5], [-.345, -.465, 9]]) poe(pele(passos(0, 1, 5).map(u => { const t = t0 + (t1 - t0) * u, [c, w] = curva(CABINE, t); return anel(s * w * m * (.79 + .1 * u), (c - 2.5) * k, t * p, e * .55, 3.4 * k, 2.5, 10); })), cor, 'verniz');
    const [, , wx] = curva(LATARIA, 0);
    poe(oval(s * (wx * m + 6), 101 * k, p * .125, 9, 6.5, 5), cor, 'verniz'); // retrovisor
    for (const t of [-.06, .09]) poe(caixa(s * (wx * m + .3), 82 * k, p * (t - .065), 1.6, 2.6, 17), '#c3c8cd', 'metal');
    poe(new T.SphereGeometry(1, 18, 12).scale(m * .22, 5 * k, 13).rotateY(s * .42).translate(s * m * .66, 71 * k, p * .468), '#e8f0f6', 'verniz'); // farol
    poe(new T.SphereGeometry(1, 18, 12).scale(m * .22, 5.5 * k, 8).rotateY(-s * .35).translate(s * m * .68, 80 * k, -p * .477), '#a5121a', 'verniz');
    poe(caixa(s * m * .965, 25 * k, 0, 6, 8 * k, p * .4), '#22262b');
    for (const t of [-.305, .31]) {
      const z = t * p, x = s * (m - 11), R = 32.5 * k;
      const arco = new T.CircleGeometry(38 * k, 24, 0, Math.PI).rotateY(s * Math.PI / 2).translate(s * (m + .25), 31 * k, z); poe(arco, '#0e1013');
      poe(roda(x - s * 1.5, R, z, R, 23), '#17191c'); poe(roda(x + s * 1.2, R, z, R * .7, 22), '#2a2e33', 'metal');
      for (let i = 0; i < 5; i++) poe(new T.BoxGeometry(2, R * 1.32, R * .17).rotateX(i * Math.PI / 5).translate(x + s * 12.6, R, z), '#d4d8dc', 'metal');
      poe(roda(x + s * 12.9, R, z, R * .17, 3, 12), '#8d949b', 'metal');
    }
  }
  for (const t of [-.2, .015, .2]) poe(pele([-.0011, .0011].map(d => corpo(t + d, 1.0035)), false), '#15181b'); // frestas das portas
  poe(caixa(0, 52 * k, p * .4985, m * 1.05, 13 * k, 4), '#15181c'); poe(caixa(0, 33 * k, p * .488, m * 1.35, 9 * k, 8), '#1d2126');
  poe(caixa(0, 36 * k, -p * .488, m * 1.35, 12 * k, 8), '#1d2126');
  for (const s of [-1, 1]) poe(caixa(0, (s > 0 ? 42 : 62) * k, s * p * .506, 40, 12, 1), '#e9ebec');
  return r;
}

/** Cartão com folhas: quad virado para fora da copa, para a luz parecer macia. */
function copa(quantas, sorte, ponto, tam, cor) {
  const p = [], n = [], uv = [], c = [], ix = [], K = new T.Color(cor), e = new T.Euler(), v = new T.Vector3();
  for (let i = 0; i < quantas; i++) {
    const q = ponto(sorte), t = tam * (.7 + sorte() * .65), ini = p.length / 3, luz = q.luz * (.8 + sorte() * .4), amarelo = sorte() * .16;
    e.set(sorte() * 6.3, sorte() * 6.3, sorte() * 6.3);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(x * t / 2, y * t / 2, 0).applyEuler(e); p.push(q.x + v.x, q.y + v.y, q.z + v.z); n.push(...q.n);
      uv.push((x + 1) / 4, (y + 1) / 2); c.push(Math.min(1, K.r * luz * (1 + amarelo * 2)), Math.min(1, K.g * luz * (1 + amarelo)), K.b * luz);
    }
    ix.push(ini, ini + 1, ini + 2, ini, ini + 2, ini + 3);
  }
  const g = new T.BufferGeometry(); g.setIndex(ix);
  for (const [k, d, q] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2], ['color', c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(d, q)); return g;
}
function galho(de, ate, r0, r1, torto = 0) {
  const d = new T.Vector3(...ate).sub(new T.Vector3(...de)), u = new T.Vector3(1, 0, 0).cross(d).normalize(), w = d.clone().cross(u).normalize();
  return pele(passos(0, 1, 6).map(t => Array.from({ length: 9 }, (_, i) => {
    const a = i / 9 * Math.PI * 2, r = (r0 + (r1 - r0) * t) * (1 + (i % 3 === 0 ? .12 : 0)), s = Math.sin(t * Math.PI) * torto;
    return ['x', 'y', 'z'].map((k, j) => de[j] + d[k] * t + (u[k] * Math.cos(a) + w[k] * Math.sin(a)) * r + (j === 0 ? s : 0));
  })));
}
function arvore({ l, p, a, cor, x = 0, y = 0 }) {
  const s = sorteio(Math.abs(Math.round(x * 7 + y * 13)) % 9973 + 11), R = l * .5, Q = p * .5, cy = a * .65, H = a * .35, r = [], bola = [];
  const casca = '#6b5442', topo = [l * .02, a * .42, 0]; r.push({ g: galho([0, -2, 0], topo, l * .052, l * .034, l * .025), cor: casca, classe: 'madeira' });
  for (let i = 0; i < 6; i++) { const g = i / 6 * 6.28 + s(), f = .32 + s() * .24; r.push({ g: galho(topo, [Math.cos(g) * R * f * 1.2, a * (.58 + s() * .16), Math.sin(g) * Q * f * 1.2], l * .024, l * .007, l * .02), cor: casca, classe: 'madeira' }); }
  for (let i = 0; i < 15; i++) { const g = i * 2.4, h = 1 - 2 * (i + .5) / 15, f = Math.sqrt(1 - h * h) * .62; bola.push([Math.cos(g) * f, h * .62, Math.sin(g) * f, .34 + s() * .1]); }
  const ponto = s => {
    const b = bola[Math.floor(s() * bola.length)], g = s() * 6.283, h = s() * 2 - 1, f = Math.sqrt(1 - h * h), d = b[3] * (.55 + .45 * Math.sqrt(s()));
    const X = b[0] + Math.cos(g) * f * d, Y = b[1] + h * d, Z = b[2] + Math.sin(g) * f * d, m = Math.hypot(X, Y, Z) || 1;
    const n = [X / m + Math.cos(g) * f * .5, Y / m + h * .5 + .35, Z / m + Math.sin(g) * f * .5], q = Math.hypot(...n);
    return { x: X * R, y: cy + Y * H, z: Z * Q, n: n.map(v => v / q), luz: .62 + .5 * Math.min(1, m) * (.72 + .28 * (Y + 1) / 2) + (Y > 0 ? .12 : 0) };
  };
  r.push({ g: copa(Math.round(Math.min(950, 260 + l * 1.5)), s, ponto, l * .2, cor), cor: null, classe: 'folha' });
  return r;
}

function arbusto({ l, p, a, cor, x = 0, y = 0 }) {
  const s = sorteio(Math.abs(Math.round(x * 5 + y * 11)) % 9973 + 3), ponto = s => {
    const g = s() * 6.283, h = s(), f = Math.sqrt(1 - h * h), d = .62 + .38 * Math.sqrt(s()), X = Math.cos(g) * f, Z = Math.sin(g) * f, m = Math.hypot(X, h + .35, Z);
    return { x: X * d * l * .44, y: 6 + h * d * a * .86, z: Z * d * p * .44, n: [X / m, (h + .35) / m, Z / m], luz: .5 + .55 * h * d + .15 * d };
  };
  return [{ g: copa(150, s, ponto, l * .34, cor), cor: null, classe: 'folha' }];
}

/** Vaso com folhas largas e arqueadas. */
function planta({ l, p, a, cor, x = 0, y = 0 }) {
  const s = sorteio(Math.abs(Math.round(x * 3 + y * 5)) % 9973 + 5), h = a * .27, R = l * .3, r = [];
  r.push({ g: pele([[0, .72], [.04, .78], [.5, .93], [.9, 1], [.91, 1.07], [1, 1.07], [1, .95], [.9, .93]].map(([t, f]) => deitado(0, t * h, 0, R * f, R * f * p / l)), true), cor, classe: 'fosco' });
  r.push({ g: new T.CylinderGeometry(R * .94, R * .94, 2, 20).translate(0, h * .9, 0), cor: '#43342a', classe: 'fosco' });
  const P = [], N = [], uv = [], c = [], ix = [], V = new T.Vector3(), n = 17;
  for (let i = 0; i < n; i++) {
    const g = i * 2.4 + s() * .4, alt = h + (a - h) * (.42 + .55 * (1 - i / n)) * (.9 + s() * .1), sai = l * (.2 + .27 * i / n + s() * .05), comp = l * (.42 + s() * .16), larg = comp * .34, cs = Math.cos(g), sn = Math.sin(g), luz = .75 + s() * .5, ini = P.length / 3;
    r.push({ g: galho([cs * 2, h * .9, sn * 2], [cs * (sai - comp * .4), alt, sn * (sai - comp * .4)], .9, .5), cor: '#4d6b35', classe: 'fosco' });
    for (let j = 0; j <= 6; j++) {
      const t = j / 6, d = sai - comp * .4 + comp * t, Y = alt + comp * (.28 * Math.sin(t * 2.2) - .42 * t * t), w = larg * Math.sin(Math.PI * Math.min(.98, .06 + t * .94)) ** .75;
      for (const k of [-1, 0, 1]) {
        P.push(cs * d - sn * w * k, Y + Math.abs(k) * w * .22, sn * d + cs * w * k); V.set(-sn * k * -.35 + cs * t * .4, 1, cs * k * -.35 + sn * t * .4).normalize(); N.push(V.x, V.y, V.z);
        uv.push(.75 + k * .2, .03 + t * .94); c.push(.17 * luz, .36 * luz, .12 * luz);
      }
      if (j) { const q = ini + j * 3; for (const k of [0, 1]) ix.push(q - 3 + k, q + k, q - 2 + k, q + k, q + 1 + k, q - 2 + k); }
    }
  }
  const g = new T.BufferGeometry(); g.setIndex(ix);
  for (const [k, d, q] of [['position', P, 3], ['normal', N, 3], ['uv', uv, 2], ['color', c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(d, q));
  r.push({ g, cor: null, classe: 'folha' }); return r;
}

function vaso({ l, p, a, cor }) {
  const z0 = p * .13, mx = l / 2, mz = p * .355, r = [], poe = (g, c = cor, classe = 'verniz') => r.push({ g, cor: c, classe });
  poe(pele([[0, .62, .7, -4], [3, .6, .68, -4], [16, .56, .66, -3], [27, .8, .84, -1], [35, .97, .98, 0], [38, 1, 1, 0], [40, .98, .985, 0]].map(([y, x, z, d]) => deitado(0, y, z0 + d, mx * x, mz * z, 2.25))));
  poe(pele([[40.3, .97, .97], [42.5, 1, 1], [45, .985, .985], [46, .9, .92]].map(([y, x, z]) => deitado(0, y, z0, mx * x, mz * z, 2.25))), '#f2f2f0');
  const tz = -p / 2 + 9; poe(new T.RoundedBoxGeometry(l * .56, 36, p * .42, 3, 5).translate(0, 18, -p * .26)); poe(new T.RoundedBoxGeometry(l * .98, a - 36, 17, 3, 3.5).translate(0, (a + 34) / 2 - 2, tz)); poe(new T.RoundedBoxGeometry(l, 4, 18.5, 3, 1.8).translate(0, a - 2, tz));
  poe(new T.CylinderGeometry(2.6, 2.6, 1.4, 16).translate(0, a + .5, tz), '#b9bec4', 'metal'); return r;
}
/** Cuba oval de apoio, vazada. */
const cuba = (x, y, z, mx, mz, h) => pele([[0, .55], [.12, .72], [.6, .95], [1, 1], [1, .93], [.6, .86], [.2, .6], [.16, .1]].map(([t, f]) => deitado(x, y + t * h, z, mx * f, mz * f, 2.2)));

/** Cadeira de escritório: base de cinco pés com rodinhas, assento e encosto curvos, braços. */
function cadesc({ l, p, a, cor }) {
  const r = [], poe = (g, c = '#23262b', classe = 'fosco') => r.push({ g, cor: c, classe }), w = l * .4, h = 45;
  for (let i = 0; i < 5; i++) {
    const g = i * Math.PI * .4 + .3, x = Math.sin(g) * w * .98, z = Math.cos(g) * p * .39;
    poe(galho([0, 11, 0], [x, 7.5, z], 3, 1.7)); poe(roda(0, 0, 0, 3.2, 4.5, 12).rotateY(g + .6).translate(x, 3.2, z));
  }
  poe(new T.CylinderGeometry(2.6, 3.4, 12, 14).translate(0, 14, 0)); poe(new T.CylinderGeometry(1.7, 1.7, h - 20, 12).translate(0, (h + 20) / 2 - 3, 0), '#b9bec4', 'metal');
  poe(new T.BoxGeometry(w, 3, p * .36).translate(0, h - 4, 0));
  poe(pele([[h - 3, .9], [h - 1, .98], [h + 3, 1], [h + 5.5, .95], [h + 6.6, .8]].map(([y, f]) => deitado(0, y, 2, w * f, p * .4 * f, 3.6, 28).map(([x, Y, z]) => [x, Y - Math.max(0, z / p - .22) * 14, z]))), cor, 'tecido');
  const enc = t => { const y = h + 14 + (a - h - 14) * t, rec = -p * .38 - 5 * t * t + 3 * Math.sin(t * 3), m = w * (.82 + .16 * Math.sin(t * 2.6 + .3)) * (t > .9 ? 1 - (t - .9) * 2.2 : 1); return anel(0, 0, 0, m, 2.6, 2.6, 24).map(([x, d]) => [x, y, rec + d + (x / w) ** 2 * 5]); };
  poe(pele(passos(0, 1, 14).map(enc)), cor, 'tecido'); poe(galho([0, h - 4, -p * .16], [0, h + 24, -p * .42], 3, 2.2, 0));
  for (const s of [-1, 1]) { poe(galho([s * w * .8, h - 3, 0], [s * (w + 3), h + 17, -1], 1.6, 1.4)); poe(new T.RoundedBoxGeometry(6, 3, p * .42, 2, 1.3).translate(s * (w + 3), h + 18, 1)); }
  return r;
}
export const MALHAS = { carro, arvore, arbusto, planta, vaso, cadesc };
export { cuba };

/** Almofada: quadrada, cheia no meio e fina na borda. Cabe num cubo de lado 1. */
export function almofada() {
  const n = 12, p = [], ix = [];
  for (const s of [1, -1]) {
    const ini = p.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const x = Math.sin((i / n - .5) * Math.PI), z = Math.sin((j / n - .5) * Math.PI), q = (1 - x ** 4) * (1 - z ** 4), puxa = 1 - .07 * (1 - x * x) * z ** 4, puxb = 1 - .07 * (1 - z * z) * x ** 4;
      p.push(x / 2 * puxb, s * .5 * q ** .42, z / 2 * puxa);
      if (i && j) { const a = ini + i * (n + 1) + j, b = a - 1, c = a - n - 1, d = c - 1; s > 0 ? ix.push(d, b, a, d, a, c) : ix.push(d, a, b, d, c, a); }
    }
  }
  const g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

/** Desenho das folhas: metade com um ramo cheio, metade com uma folha larga. */
export function imagemFolhas() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), s = sorteio(31); c.width = 512; c.height = 256;
  for (let i = 0; i < 120; i++) {
    const a = s() * 6.28, d = Math.sqrt(s()) * 98, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, t = 15 + s() * 13, v = Math.round(150 + i * .75 + s() * 20);
    g.save(); g.translate(x, y); g.rotate(a + (s() - .5) * 2); g.fillStyle = `rgb(${v},${v},${Math.round(v * .86)})`;
    g.beginPath(); g.moveTo(-t, 0); g.quadraticCurveTo(0, -t * .75, t, 0); g.quadraticCurveTo(0, t * .75, -t, 0); g.fill();
    g.strokeStyle = 'rgba(60,70,40,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-t, 0); g.lineTo(t, 0); g.stroke(); g.restore();
  }
  g.fillStyle = '#e6e6da'; g.fillRect(256, 0, 256, 256); g.strokeStyle = 'rgba(255,255,235,.95)'; g.lineWidth = 7; g.beginPath(); g.moveTo(384, 0); g.lineTo(384, 256); g.stroke();
  g.lineWidth = 2.5; g.strokeStyle = 'rgba(120,130,90,.5)'; for (let y = -60; y < 300; y += 24) for (const k of [-1, 1]) { g.beginPath(); g.moveTo(384, y); g.quadraticCurveTo(384 + k * 70, y - 12, 384 + k * 128, y - 56); g.stroke(); }
  return c;
}

/** Triângulos [{x,y}, ...] de um polígono, com furos. */
export function triangulos(pts, furos = []) {
  const s = new T.Shape(), liga = (k, l) => l.forEach((p, i) => i ? k.lineTo(p.x, p.y) : k.moveTo(p.x, p.y)); liga(s, pts);
  for (const f of furos) { const h = new T.Path(); liga(h, f); s.holes.push(h); }
  const g = new T.ShapeGeometry(s), P = g.attributes.position.array, I = g.index.array, r = [];
  for (let i = 0; i < I.length; i += 3) r.push([0, 1, 2].map(k => ({ x: P[I[i + k] * 3], y: P[I[i + k] * 3 + 1] })));
  g.dispose(); return r;
}
const areaDe = l => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2;
/** Tira de cada polígono convexo a parte coberta pelos furos (polígonos quaisquer). Continua certo quando o furo encosta na borda ou passa dela. */
export function recorta(pecas, furos) {
  for (const f of furos) for (const t of triangulos(f)) {
    if (areaDe(t) < 0) t.reverse();
    pecas = pecas.flatMap(peca => {
      let resto = peca; const fora = [];
      for (let i = 0; i < 3 && resto; i++) {
        const a = t[i], b = t[(i + 1) % 3], c = Math.hypot(b.x - a.x, b.y - a.y) || 1, d = resto.map(p => ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / c), l = [[], []];
        resto.forEach((p, j) => { const k = (j + 1) % resto.length, q = resto[k]; if (d[j] >= -1e-6) l[0].push(p); if (d[j] <= 1e-6) l[1].push(p); if (d[j] > 1e-6 && d[k] < -1e-6 || d[j] < -1e-6 && d[k] > 1e-6) { const u = d[j] / (d[j] - d[k]), m = { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u }; l[0].push(m); l[1].push(m); } });
        if (l[1].length > 2 && Math.abs(areaDe(l[1])) > .01) fora.push(l[1]);
        resto = l[0].length > 2 && Math.abs(areaDe(l[0])) > .01 ? l[0] : null;
      }
      return resto ? fora : [peca];
    });
  }
  return pecas;
}
