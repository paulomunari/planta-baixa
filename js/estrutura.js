// Estrutura usual de casa: sapatas, vigas baldrame, colunas e vigas do topo. Contas puras, sem DOM. Entrada em cm, saída em m.
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const SAPATA = { lado: .8, alt: .3 }, VIGA = { larg: .15, alt: .3 };

/** Pontos de encontro das paredes e os trechos retos entre eles. Emenda no meio de uma reta não conta como encontro. */
export function malha(paredes) {
  const ws = paredes.filter(w => d(w.a, w.b) > 4), pts = [], segs = [];
  const acha = p => { let q = pts.find(k => d(k, p) < 20); if (!q) pts.push(q = { x: p.x, y: p.y, dirs: [] }); return q; };
  for (const w of ws) {
    const c = d(w.a, w.b), u = { x: (w.b.x - w.a.x) / c, y: (w.b.y - w.a.y) / c }, ts = [0, c];
    for (const v of ws) {
      if (v === w) continue;
      for (const p of [v.a, v.b]) { const t = (p.x - w.a.x) * u.x + (p.y - w.a.y) * u.y; if (t > 1 && t < c - 1 && Math.abs((p.x - w.a.x) * u.y - (p.y - w.a.y) * u.x) < 2) ts.push(t); }
      const r = { x: v.b.x - v.a.x, y: v.b.y - v.a.y }, det = u.x * r.y - u.y * r.x; if (Math.abs(det) < 1e-6) continue;
      const t = ((v.a.x - w.a.x) * r.y - (v.a.y - w.a.y) * r.x) / det, s = ((v.a.x - w.a.x) * u.y - (v.a.y - w.a.y) * u.x) / det;
      if (t > 1 && t < c - 1 && s > 0 && s < 1) ts.push(t);
    }
    const ns = ts.sort((a, b) => a - b).map(t => acha({ x: w.a.x + u.x * t, y: w.a.y + u.y * t }));
    ns.forEach((b, i) => { const a = ns[i - 1]; if (!a || a === b || segs.some(s => s.a === a && s.b === b || s.a === b && s.b === a)) return; segs.push({ a, b, c: d(a, b) }); });
  }
  for (const s of segs) { const k = Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x); s.a.dirs.push({ s, k }); s.b.dirs.push({ s, k: k + Math.PI }); }
  for (const p of [...pts]) {
    if (p.dirs.length !== 2 || Math.cos(p.dirs[0].k - p.dirs[1].k) > -.999) continue;
    const [m, n] = p.dirs.map(q => q.s), a = m.a === p ? m.b : m.a, b = n.a === p ? n.b : n.a; if (a === b) continue;
    const novo = { a, b, c: m.c + n.c };
    for (const [q, velho] of [[a, m], [b, n]]) q.dirs.find(k => k.s === velho).s = novo;
    segs.splice(segs.indexOf(m), 1); segs.splice(segs.indexOf(n), 1); segs.push(novo); pts.splice(pts.indexOf(p), 1);
  }
  return { pts, segs };
}

/** Sacos de 50 kg para o concreto da estrutura, com 10% de perda. */
export const cimentoEstrutura = conc => Math.ceil(conc * 350 * 1.1 / 50 - 1e-9) + 0;

/**
 * Colunas de 15 × 30 cm nos encontros de parede e no máximo a cada `cada` m, com uma sapata de 80 × 80 × 30 cm em cada uma;
 * viga de 15 × 30 cm embaixo (baldrame) e em cima de todas as paredes. Concreto 1:2:3, tudo com 10% de perda.
 * Aço: 4 barras de 10 mm em vigas e colunas, estribos de 5 mm e malha de 8 mm nas sapatas.
 * No andar de cima (terreo = false) não há sapata nem baldrame, só colunas e a viga do topo.
 */
export function estruturaCasa(paredes, pd, cada, terreo = true) {
  const { pts, segs } = malha(paredes), k = 1.1, sec = VIGA.larg * VIGA.alt, comp = segs.reduce((s, g) => s + g.c, 0) / 100;
  const colunas = pts.length + segs.reduce((s, g) => s + Math.max(0, Math.ceil(g.c / 100 / cada - 1e-9) - 1), 0);
  const nv = terreo ? 2 : 1, altCol = Math.max(0, pd - VIGA.alt) + (terreo ? .5 : 0); // no térreo, desce 50 cm até a sapata
  const sapatas = terreo ? colunas * SAPATA.lado ** 2 * SAPATA.alt : 0, concCol = colunas * sec * altCol, viga = comp * sec, conc = sapatas + concCol + nv * viga;
  const barra = .617, estribo = .78 * .154, acoViga = comp * (4 * barra * 1.1 + estribo / .15), acoCol = colunas * ((altCol + .6) * 4 * barra + Math.ceil(altCol / .15) * estribo), acoSap = terreo ? colunas * 12 * SAPATA.lado * .395 : 0;
  return {
    estColunas: colunas, estComp: comp, estSapatas: sapatas, estConcCol: concCol, estViga: viga, estConcreto: conc,
    estCimento: cimentoEstrutura(conc), estAreia: conc * .55 * k, estBrita: conc * .75 * k, estAco: (nv * acoViga + acoCol + acoSap) * k,
    estForma: (comp * VIGA.alt * (2 * nv) + colunas * .9 * altCol) * k,
    // o que colunas e viga do topo ocupam na parede, e não leva bloco
    estParede: comp * VIGA.alt + colunas * .3 * Math.max(0, pd - VIGA.alt),
  };
}
