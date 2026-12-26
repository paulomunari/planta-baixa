import test from 'node:test';
import assert from 'node:assert/strict';
import { arvoreAosPoucos, arvoreCaixas } from '../js/foto.js';

test('a árvore de caixas acha o mesmo triângulo que a busca um por um', () => {
  let s = 5; const al = () => (s = s * 16807 % 2147483647) / 2147483647, n = 900, pos = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) { const c = [al() * 10, al() * 10, al() * 10]; for (let k = 0; k < 9; k++) pos[i * 9 + k] = c[k % 3] + al() * .8; }
  const { nos, ordem } = arvoreCaixas(pos); assert.deepEqual([...ordem].sort((a, b) => a - b), [...Array(n).keys()]);
  const tri = (i, o, d) => {
    const p = k => [pos[i * 9 + k * 3], pos[i * 9 + k * 3 + 1], pos[i * 9 + k * 3 + 2]], m = (a, b) => a.map((v, k) => v - b[k]), x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], e = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const a = m(p(1), p(0)), b = m(p(2), p(0)), h = x(d, b), k = 1 / e(a, h), q = m(o, p(0)), u = e(q, h) * k, c = x(q, a), v = e(d, c) * k, t = e(b, c) * k; return u >= 0 && v >= 0 && u + v <= 1 && t > 1e-4 ? t : 1e9;
  };
  for (let r = 0; r < 200; r++) {
    const o = [al() * 10, al() * 10, -3], d = [al() - .5, al() - .5, 1]; let cru = 1e9, arv = 1e9; for (let i = 0; i < n; i++) cru = Math.min(cru, tri(i, o, d));
    const pilha = [0]; while (pilha.length) {
      const no = pilha.pop(); if (no < 0) { const q = -no & 15, ini = -no >> 4; for (let i = ini; i < ini + q; i++) arv = Math.min(arv, tri(ordem[i], o, d)); continue; }
      for (const f of [0, 8]) { let a = 0, b = 1e9; for (let k = 0; k < 3; k++) { const i = 1 / (d[k] || 1e-9), p = (nos[no * 16 + f + k] - o[k]) * i, q = (nos[no * 16 + f + 4 + k] - o[k]) * i; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } if (a <= b) pilha.push(nos[no * 16 + f + 3]); }
    }
    assert.ok(Math.abs(cru - arv) < 1e-4);
  }
});
test('montada aos poucos, a árvore é a mesma e devolve o controle no meio', () => {
  let s = 9; const al = () => (s = s * 16807 % 2147483647) / 2147483647, pos = Float32Array.from({ length: 9 * 20000 }, () => al() * 20), g = arvoreAosPoucos(pos); let voltas = 0, r;
  while (!(r = g.next()).done) voltas++;
  assert.ok(voltas > 3); assert.deepEqual(r.value, arvoreCaixas(pos));
});
