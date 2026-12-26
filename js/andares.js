// Andares da obra: formato salvo, vista de um andar e pilha de pavimentos. Sem DOM. Medidas em cm.
import { CFG } from './geo.js';

export const LAJE = 15, MAX_PAVIMENTOS = 20;
const DESENHO = ['paredes', 'aberturas', 'moveis', 'comodos', 'escadas', 'fundo'];
let cont = 0;
const novoId = () => 'n' + Date.now().toString(36) + (cont++).toString(36);

export const novoAndar = (nome = 'Térreo', peDireito = CFG.peDireito) => ({ id: novoId(), nome, peDireito, vezes: 1, paredes: [], aberturas: [], moveis: [], comodos: [], escadas: [] });

/** Planta antiga, de um andar só, vira uma obra com o térreo. A obra nova passa igual. */
export function migra(o) {
  if (!o || Array.isArray(o.andares)) return o;
  const { v, paredes = [], aberturas = [], moveis = [], comodos = [], escadas = [], fundo, cfg = {}, ...resto } = o, { peDireito = CFG.peDireito, ...c } = cfg;
  return { v: 2, ...resto, cfg: c, andares: [{ ...novoAndar('Térreo', peDireito), paredes, aberturas, moveis, comodos, escadas, ...(fundo && { fundo }) }] };
}

/** Um andar visto como a planta de antes: o desenho vem do andar; nome, terreno e preços, da obra. */
export function vista(obra, i) {
  const a = obra.andares[i], v = {}, liga = (alvo, k, dono, pad) => Object.defineProperty(alvo, k, { enumerable: true, configurable: true, get: () => dono[k] ?? pad, set: x => { if (x === undefined) delete dono[k]; else dono[k] = x; } });
  for (const k of DESENHO) liga(v, k, a);
  for (const k of ['nome', 'terreno']) liga(v, k, obra);
  let de = null, cfg = null;
  Object.defineProperty(v, 'cfg', { enumerable: true, configurable: true, set: x => { const { peDireito, ...c } = x; if (peDireito) a.peDireito = peDireito; obra.cfg = c; },
    get() {
      if (de !== obra.cfg) { de = obra.cfg; cfg = {}; for (const k of new Set([...Object.keys(CFG), 'corParede', 'precos', ...Object.keys(de)])) if (k !== 'peDireito') liga(cfg, k, de, CFG[k]); liga(cfg, 'peDireito', a); }
      return cfg;
    } });
  return v;
}

/** Pavimentos de baixo para cima, com os andares repetidos já contados. */
export function pavimentos(obra) {
  const l = []; let base = 0;
  obra.andares.forEach((a, i) => { for (let rep = 0; rep < (a.vezes || 1); rep++) { l.push({ i, rep, n: l.length, base, peDireito: a.peDireito }); base += a.peDireito + LAJE; } });
  return l;
}
