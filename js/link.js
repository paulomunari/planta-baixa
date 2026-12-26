import { migra } from './andares.js';

// Planta inteira dentro do link, comprimida. Fica depois do #, então não é enviada a nenhum servidor.
const MAX = 3e6;
const passa = async (bytes, fluxo, max = Infinity) => {
  const l = new Blob([bytes]).stream().pipeThrough(fluxo).getReader(), partes = []; let n = 0;
  for (;;) {
    const { done, value } = await l.read(); if (done) break;
    n += value.length; if (n > max) { l.cancel().catch(() => {}); throw new Error('grande demais'); } partes.push(value);
  }
  return new Uint8Array(await new Blob(partes).arrayBuffer());
};

/** Tira o que não interessa a quem recebe (preços e fotos de fundo) e encurta os números e os ids. */
export function enxuga(p) {
  const q = migra(JSON.parse(JSON.stringify(p))), ids = new Map();
  const id = v => { if (!ids.has(v)) ids.set(v, ids.size.toString(36)); return ids.get(v); }, r = v => Math.round(v * 10) / 10;
  for (const a of q.andares) {
    delete a.fundo; a.id = id(a.id);
    for (const w of a.paredes) { w.id = id(w.id); for (const k of [w.a, w.b]) { k.x = r(k.x); k.y = r(k.y); } }
    for (const o of a.aberturas) { o.id = id(o.id); o.parede = id(o.parede); o.t = r(o.t); }
    for (const o of [...a.moveis, ...a.escadas]) { o.id = id(o.id); o.x = r(o.x); o.y = r(o.y); o.rot = Math.round(o.rot * 1e4) / 1e4; }
    for (const o of a.comodos) o.id = id(o.id);
  }
  if (q.terreno) for (const k of ['x0', 'y0', 'x1', 'y1']) q.terreno[k] = r(q.terreno[k]);
  if (q.cfg) delete q.cfg.precos;
  return q;
}
export async function codifica(p) {
  const b = await passa(new TextEncoder().encode(JSON.stringify(enxuga(p))), new CompressionStream('deflate-raw'));
  let s = ''; for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function decodifica(t) {
  if (!/^[\w-]{4,400000}$/.test(t)) throw new Error('link inválido');
  const s = atob(t.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(await passa(Uint8Array.from(s, c => c.charCodeAt(0)), new DecompressionStream('deflate-raw'), MAX)));
}
