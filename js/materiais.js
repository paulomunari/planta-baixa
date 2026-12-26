// Materiais da obra inteira, somando os pavimentos. Contas puras, sem DOM. Entrada em cm, saída em m.
import { CFG, achaComodos, areaComum, areaSinal, brutas, fecha } from './geo.js';
import { cimentoEstrutura } from './estrutura.js';
import { calculaExterno } from './terreno.js';
import { instalacoesAndar, reserva } from './instalacoes.js';
import { LAJE, pavimentos, vista } from './andares.js';
import { degraus, medidas, vao } from './escada.js';

const PERDA = 1.1, GARGANTA = 12; // espessura da laje inclinada da escada, em cm
/** Soma em a cada número de b, inclusive os de dentro de est. */
const junta = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === 'number') a[k] = (a[k] || 0) + v; else if (k === 'est') a.est = junta(a.est || {}, v); return a; };
const contornos = f => f.externos.filter(x => !x.interno).map(x => x.contorno);

/** Concreto de uma escada, em m³, sem perda: laje inclinada de 12 cm mais o triângulo de cada degrau. O patamar é uma laje reta de 12 cm. */
export function concretoEscada(e, altura) {
  const m = medidas(e, altura), inclina = Math.hypot(m.piso, m.espelho) / m.piso;
  return degraus(e, altura).reduce((s, d) => s + d.l * d.p * (d.patamar ? GARGANTA : GARGANTA * inclina + m.espelho / 2), 0) / 1e6;
}

/**
 * Quantidades da obra: { total, andares: [{ i, nome, vezes, r }], predio, estimada }.
 * total tem as chaves de calcula, calculaExterno e calculaInstalacoes. As embalagens fechadas são arredondadas só nele.
 * r é a primeira repetição do andar, sem o que é da obra toda (terreno, caixa-d'água, prumadas e elevadores).
 * Com 3 ou mais pavimentos (predio), a estrutura é de um engenheiro: não há sapata, coluna, viga, aço nem concreto na conta,
 * mas o espaço de colunas e vigas continua fora da área de blocos.
 * Chaves que só aparecem quando existem: lajePiso (m²), escadas, escadaConcreto (m³, só até 2 pavimentos), elevadores, quadros,
 * e, no sobrado, estBases (sapatas), estBaldrame (m³) e estCompBaldrame (m); lá, estColunas, estComp e estViga somam os dois andares.
 */
export function calculaObra(obra, faces = obra.andares.map(a => achaComodos(a.paredes))) {
  const pavs = pavimentos(obra), ultimo = pavs.length - 1, varios = ultimo > 0, predio = pavs.length > 2;
  // cópia para leitura; o que faltar nos ajustes usa o padrão
  const projs = obra.andares.map((_, i) => { const v = { ...vista(obra, i) }; return { ...v, cfg: { ...CFG, ...Object.fromEntries(Object.entries(v.cfg).filter(([, x]) => x !== undefined)) } }; });
  const escadasDe = i => projs[i].escadas || [], altura = p => p.peDireito + LAJE;

  // o elevador sobe do primeiro pavimento do andar em que está; outro no mesmo lugar, mais acima, é o mesmo
  const elevadores = [];
  for (const p of pavs) if (!p.rep && p.n < ultimo) for (const e of escadasDe(p.i)) if (e.tipo === 'elevador' && !elevadores.some(o => Math.hypot(o.e.x - e.x, o.e.y - e.y) < 80)) elevadores.push({ e, n: p.n, vao: vao(e, altura(p)) });

  /* ---------- construção ---------- */
  const prontos = new Map(); // repetições iguais são calculadas uma vez
  const construcao = p => {
    const de = pavs[p.n - 1], sobre = pavs[p.n + 1], els = elevadores.filter(o => o.n < p.n), ch = [p.i, p.n > 0, de?.i, sobre?.i, els.length].join();
    if (prontos.has(ch)) return prontos.get(ch);
    const vaos = [...(de ? escadasDe(de.i).filter(e => e.tipo !== 'elevador').map(e => vao(e, altura(de))) : []), ...els.map(o => o.vao)];
    const b = brutas(projs[p.i], faces[p.i], { vaos, acima: sobre ? contornos(faces[sobre.i]) : [], terreo: !p.n }), x = {};
    if (predio) b.est = {};
    if (de) x.lajePiso = contornos(faces[p.i]).reduce((s, c) => s + Math.max(0, Math.abs(areaSinal(c)) - vaos.reduce((t, v) => t + areaComum(v, c), 0)), 0) / 1e4;
    if (sobre) { const l = escadasDe(p.i).filter(e => e.tipo !== 'elevador'); x.escadas = l.length; if (!predio) x.escadaConcreto = l.reduce((s, e) => s + concretoEscada(e, altura(p)), 0) * PERDA; }
    const r = { b, x }; prontos.set(ch, r); return r;
  };

  /* ---------- elétrica e hidráulica ---------- */
  const molha = projs.map((p, i) => instalacoesAndar(p, faces[i]).molhado), usados = pavs.filter(p => faces[p.i].comodos.length), molhados = usados.filter(p => molha[p.i]);
  const luz0 = usados[0], agua0 = molhados[0], feitas = new Map();
  const instala = p => { const op = { luz: p === luz0, agua: p === agua0 }, ch = [p.i, op.luz, op.agua].join(); if (!feitas.has(ch)) feitas.set(ch, instalacoesAndar(projs[p.i], faces[p.i], op)); return feitas.get(ch); };

  const soma = {}, extra = {}, inst = {}; let quartos = 0;
  for (const p of pavs) { const { b, x } = construcao(p), l = instala(p); junta(soma, b); junta(extra, x); junta(inst, l.r); quartos += l.quartos; }
  if (varios && usados.length) {
    const fim = usados.at(-1), topo = fim.base + fim.peDireito, m = cm => cm / 100 * PERDA;
    // um quadro por pavimento, cada um com a sua subida desde o de baixo
    for (const p of usados) { const h = m(p.base - luz0.base); inst.fio10 += h * 3; inst.eletroduto += h; }
    if (agua0) {
      // água: sobe da rua até a caixa, em cima do último pavimento, e desce por uma coluna; esgoto: um tubo de queda até o chão
      inst.cano25 += m(topo - agua0.base - agua0.peDireito) + (obra.terreno ? m(topo - agua0.peDireito) : 0); inst.esgoto100 += m(molhados.at(-1).base);
      const v = molhados.filter(p => instala(p).banhos).at(-1); if (v) inst.ventilacao += m(topo - v.base - v.peDireito);
    }
  }
  if (agua0) Object.assign(inst, reserva(quartos), { caixaGordura: Math.min(1, inst.caixaGordura) });
  if (usados.length > 1) inst.quadros = usados.length;

  /* ---------- total ---------- */
  const cheios = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v > 0));
  const comodos = obra.andares.flatMap((a, i) => { const l = construcao(pavs.find(p => p.i === i)).b.comodos; return varios ? l.map(c => ({ ...c, andar: a.nome, vezes: a.vezes || 1 })) : l; });
  const est = soma.est || {};
  if (est.estConcreto) est.estCimento = cimentoEstrutura(est.estConcreto);
  if (varios && est.estColunas) { const t = construcao(pavs[0]).b.est; Object.assign(est, { estBases: t.estColunas || 0, estBaldrame: t.estViga || 0, estCompBaldrame: t.estComp || 0 }); }
  const total = { ...fecha({ ...soma, est, comodos }, projs[0].cfg), ...calculaExterno(projs[0], faces[0]), ...inst, ...cheios({ ...extra, elevadores: elevadores.length }) };
  const andares = obra.andares.map((a, i) => { const p = pavs.find(q => q.i === i), { b, x } = construcao(p); return { i, nome: a.nome, vezes: a.vezes || 1, r: { ...fecha(b, projs[i].cfg), ...instala(p).r, ...cheios(x) } }; });
  return { total, andares, predio, estimada: !predio };
}
