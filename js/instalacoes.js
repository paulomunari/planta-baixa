// Estimativa de elétrica e hidráulica pelos cômodos e pelas peças da planta. Contas puras, sem DOM. Entrada em cm, saída em m.
import { CFG, dentro, metaDe } from './geo.js';
import { caixaCasa, partes } from './terreno.js';

const PONTOS_AGUA = { vaso: 1, pia: 1, box: 1, bancada: 1, tanque: 1, lava: 1 };
const semAcento = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Uso do cômodo pelas peças e, sem elas, pelo nome. */
export function usoDe(nome, tipos) {
  const n = semAcento(nome);
  if (tipos.includes('vaso') || tipos.includes('box') || /banh|lavabo|\bwc\b/.test(n)) return 'banho';
  if (tipos.includes('tanque') || /servico|lavanderia/.test(n)) return 'servico';
  if (tipos.includes('bancada') || tipos.includes('fogao') || /cozinha|copa/.test(n)) return 'cozinha';
  if (/corredor|circulacao|hall|escada/.test(n)) return 'passagem';
  if (/garagem|varanda|deposito|area externa/.test(n)) return 'apoio';
  return 'seco';
}
const andar = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** Menor rede que liga todos os pontos, andando em ângulo reto. */
export function rede(pts) {
  let s = 0; const falta = pts.slice(1), dist = falta.map(p => andar(p, pts[0]));
  while (falta.length) { let i = 0; dist.forEach((d, k) => { if (d < dist[i]) i = k; }); s += dist[i]; const [p] = falta.splice(i, 1); dist.splice(i, 1); falta.forEach((q, k) => { dist[k] = Math.min(dist[k], andar(p, q)); }); }
  return s;
}

/**
 * Pontos, fios, canos e peças de um andar, sem a caixa-d'água. As tomadas seguem o mínimo da NBR 5410 para casas.
 * luz: por aqui entra a luz da rua (com o ponto da fachada); agua: por aqui entra a água e sai o esgoto.
 * Sem agua, o esgoto do andar vai até o tubo de queda, no meio da área molhada.
 */
export function instalacoesAndar(proj, faces, { luz: entraLuz = true, agua: entraAgua = true } = {}) {
  if (!faces.comodos.length) return { r: {}, quartos: 0, molhado: false, banhos: 0 };
  const pd = (proj.cfg?.peDireito || CFG.peDireito) / 100, casa = caixaCasa(faces, proj), meio = { x: (casa.x0 + casa.x1) / 2, y: (casa.y0 + casa.y1) / 2 }, t = proj.terreno, k = 1.1;
  const cs = faces.comodos.map(c => {
    const nome = metaDe(c, proj.comodos)?.nome, ms = proj.moveis.filter(o => dentro(o, c.contorno)), uso = usoDe(nome, ms.map(o => o.tipo));
    let agua = ms.filter(o => PONTOS_AGUA[o.tipo]).map(o => ({ tipo: o.tipo, x: o.x, y: o.y }));
    // cômodo molhado ainda vazio: conta as peças de costume
    if (!agua.length) agua = ({ banho: /lavabo/.test(semAcento(nome)) ? ['vaso', 'pia'] : ['vaso', 'pia', 'box'], cozinha: ['bancada'], servico: ['tanque', 'lava'] }[uso] || []).map(tipo => ({ tipo, ...c.centro }));
    const per = c.contorno.reduce((s, p, i) => { const q = c.contorno[(i + 1) % c.contorno.length]; return s + Math.hypot(p.x - q.x, p.y - q.y); }, 0) / 100;
    return { nome, uso, agua, area: c.area / 1e4, per, centro: c.centro };
  });
  const r = {}, total = f => cs.reduce((s, c) => s + f(c), 0), pecas = cs.flatMap(c => c.agua), conta = (...ts) => pecas.filter(p => ts.includes(p.tipo)).length;

  /* ---------- elétrica ---------- */
  const luzes = c => Math.max(1, Math.ceil(c.area / 15 - 1e-9));
  const tomadas = c => c.uso === 'cozinha' || c.uso === 'servico' ? Math.max(2, Math.ceil(c.per / 3.5 - 1e-9)) : c.uso === 'seco' && c.area > 6 ? Math.ceil(c.per / 5 - 1e-9) : 1;
  const molhada = c => c.uso === 'cozinha' || c.uso === 'servico', fora = t && entraLuz ? 1 : 0, jardim = t && entraAgua ? 1 : 0;
  r.luzes = total(luzes) + fora; r.interruptores = cs.length + fora; r.tomadas = total(tomadas); r.chuveiros = conta('box');
  const tmMolhadas = total(c => molhada(c) ? tomadas(c) : 0);
  r.cirLuz = Math.ceil(r.luzes / 10); r.cirTomada = Math.ceil((r.tomadas - tmMolhadas) / 10) + Math.ceil(tmMolhadas / 5); r.circuitos = r.cirLuz + r.cirTomada + r.chuveiros;
  r.disjuntores = r.circuitos + 1; r.pontosEletrica = r.luzes + r.interruptores + r.tomadas + r.chuveiros; r.caixinhas = r.interruptores + r.tomadas + r.chuveiros;
  // quadro no cômodo mais central; um tronco pelo teto passa por todos os cômodos e desce em cada ponto
  const quadro = [...cs].sort((a, b) => andar(a.centro, meio) - andar(b.centro, meio))[0].centro, tronco = rede([quadro, ...cs.map(c => c.centro)]) / 100;
  const lado = c => Math.sqrt(c.area) / 2, luz = tronco + total(c => lado(c) * luzes(c) + pd - 1.1) + fora * 4, tom = tronco + total(c => tomadas(c) * (lado(c) + pd - .3));
  const chuv = pecas.filter(p => p.tipo === 'box').reduce((s, p) => s + andar(p, quadro) / 100 + (pd - 1.3) + (pd - 2.2), 0);
  r.fio15 = luz * 3 * k; r.fio25 = tom * 3 * k; r.fio6 = chuv * 3 * k;
  const lote = t && partes(t, proj, faces), rua = lote && lote.p(lote.L / 2, 0), entrada = rua && entraLuz ? andar(rua, quadro) / 100 + pd : 0;
  r.fio10 = entrada * 3 * k; r.eletroduto = (luz + tom - tronco + chuv + entrada) * k;

  /* ---------- hidráulica ---------- */
  const molhados = cs.filter(c => c.agua.length), banhos = cs.filter(c => c.uso === 'banho'), quartos = cs.filter(c => c.uso === 'seco' && /quarto|suite|dormitorio/.test(semAcento(c.nome))).length;
  if (!molhados.length) return { r, quartos, molhado: false, banhos: 0 };
  r.vasos = conta('vaso'); r.cubas = conta('pia', 'bancada'); r.tanques = conta('tanque'); r.torneiras = r.cubas + r.tanques + conta('lava') + jardim; r.pontosAgua = pecas.length + jardim;
  // água fria: caixa d'água sobre a área molhada, tronco pelo teto e uma descida em cada peça
  const m = { x: molhados.reduce((s, c) => s + c.centro.x, 0) / molhados.length, y: molhados.reduce((s, c) => s + c.centro.y, 0) / molhados.length };
  const desce = { box: pd - 2.1 + 1, vaso: pd - .2, pia: pd - .6, bancada: pd - 1.1, tanque: pd - 1.1, lava: pd - .9 };
  const aguaM = rede([m, ...molhados.map(c => c.centro)]) / 100 + molhados.reduce((s, c) => s + rede([c.centro, ...c.agua]) / 100, 0) + pecas.reduce((s, p) => s + desce[p.tipo], 0) + (rua && entraAgua ? andar(rua, m) / 100 + pd + 1 : 0);
  r.cano25 = aguaM * k; r.regGaveta = molhados.length; r.regPressao = conta('box');
  // esgoto: sai para a rua; sem terreno, até a parede mais perto
  const saida = !entraAgua ? m : rua || [{ x: m.x, y: casa.y0 }, { x: m.x, y: casa.y1 }, { x: casa.x0, y: m.y }, { x: casa.x1, y: m.y }].sort((a, b) => andar(a, m) - andar(b, m))[0];
  const vs = pecas.filter(p => p.tipo === 'vaso'), grosso = [saida, ...(vs.length ? vs : [m])];
  r.esgoto100 = rede(grosso) / 100 * k; r.esgoto50 = pecas.filter(p => p.tipo !== 'vaso').reduce((s, p) => s + Math.min(...grosso.map(g => andar(p, g))) / 100 + .5, 0) * k;
  r.ralos = banhos.length + cs.filter(c => c.uso === 'servico').length; r.caixaGordura = conta('bancada') ? 1 : 0; r.caixaInspecao = entraAgua ? Math.max(1, Math.ceil(r.esgoto100 / 15)) : 0; r.ventilacao = vs.length ? banhos.length * (pd + 1) * k : 0;
  return { r, quartos, molhado: true, banhos: vs.length ? banhos.length : 0 };
}
/** Caixa-d'água para 1 dia de uso, com 2 pessoas por quarto e 150 L por pessoa. */
export function reserva(quartos) {
  const pessoas = 2 * Math.max(1, quartos), precisa = pessoas * 150;
  return { pessoas, caixaAgua: [500, 1000, 1500, 2000, 3000, 5000].find(v => v >= precisa) || Math.ceil(precisa / 5000) * 5000 };
}
/** Elétrica e hidráulica de uma planta de um andar só. */
export function calculaInstalacoes(proj, faces) { const { r, quartos, molhado } = instalacoesAndar(proj, faces); return molhado ? { ...r, ...reserva(quartos) } : r; }
