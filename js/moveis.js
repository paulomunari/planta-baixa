// Catálogo de móveis. Cada um é montado com formas simples, usadas tanto na planta quanto no 3D.
// Origem no centro do móvel, no chão; a parte de trás fica em z negativo. Medidas em cm.
const B = (x, y, z, l, a, p, cor, r = 1.5) => ({ f: 'b', x, y, z, l, a, p, cor, r });
const C = (x, y, z, r, a, cor, r2 = r) => ({ f: 'c', x, y, z, r, a, cor, r2 });
const E = (x, y, z, r, cor, k = 1) => ({ f: 'e', x, y, z, r, cor, k });
const BRANCO = '#f4f4f1', INOX = '#b9bec4', PRETO = '#23262b', MAD = '#a9784f', MADC = '#c99f74', LOUCA = '#fbfbfa', VERDE = '#4f8a4b', LENCOL = '#f3efe7', VIDRO = '#a9c7d6';
const CANTOS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

const pes = (l, p, a, cor, e = 4, f = 3) => CANTOS.map(([i, j]) => B(i * (l / 2 - f - e / 2), 0, j * (p / 2 - f - e / 2), e, a, e, cor, .5));
const sofa = n => (l, p, a, c) => {
  const bl = (l - 32) / n;
  const r = [B(0, 8, 0, l, 22, p, c, 4), B(0, 28, -p / 2 + 11, l, a - 28, 22, c, 7), B(-l / 2 + 8, 28, 0, 16, 30, p, c, 6), B(l / 2 - 8, 28, 0, 16, 30, p, c, 6)];
  for (let i = 0; i < n; i++) r.push(B(-l / 2 + 16 + bl * (i + .5), 29, 10, bl - 2, 15, p - 24, c, 5));
  return r;
};
const cama = n => (l, p, a, c) => {
  const lt = l / n;
  const r = [B(0, 0, -p / 2 + 4, l, a, 8, MAD, 2), B(0, 5, 4, l, 22, p - 8, MAD, 2), B(0, 25, 5, l - 6, 22, p - 14, LENCOL, 6), B(0, 31, p * .16, l - 2, 19, p * .62, c, 6)];
  for (let i = 0; i < n; i++) r.push({ ...B(-l / 2 + lt * (i + .5), 45, -p / 2 + 32, lt * .8, 17, 44, '#ffffff', 7), fofo: 1 });
  return r;
};
/** Tom mais escuro (k < 0) ou mais claro da mesma cor. */
const tom = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = s => { const v = (n >> s) & 255; return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0'); }; return '#' + f(16) + f(8) + f(0); };
const armario = (n, alca = 'v') => (l, p, a, c) => {
  const lt = l / n, r = [B(0, 0, -2, l - 1, 7, p - 8, '#4a443d', .4), B(0, 6, -1.5, l - 2, a - 7, p - 4, tom(c, -.42), .4), B(-l / 2 + .9, 6, -1, 1.8, a - 6, p - 2, c, .3), B(l / 2 - .9, 6, -1, 1.8, a - 6, p - 2, c, .3), B(0, a - 2, -.5, l, 2, p - 1, c, .3)];
  for (let i = 0; i < n; i++) {
    const x = -l / 2 + lt * (i + .5), s = i % 2 ? -1 : 1;
    r.push(B(x, 8, p / 2 - 1, lt - 1.4, a - 11, 2, c, .5));
    if (alca === 'v' && a > 120) for (const [y, h] of [[16, a * .34 - 14], [a * .34 + 8, a * .66 - 22]]) r.push({ ...B(x, y, p / 2, lt - 15, h, .9, tom(c, .12), .3), igual: 1 }); // almofadas das portas
    r.push(alca === 'v' ? B(x + s * (lt / 2 - 6), a * .42, p / 2 + .6, 1.6, 22, 1.6, INOX, .4) : B(x, alca === 'h' ? a - 12 : 6, p / 2 + .6, lt * .4, 1.6, 1.6, INOX, .4));
  }
  return r;
};
const cadeira = (l, p, a, c) => [...pes(l, p, 44, MAD, 3.5, 1), B(0, 43, 1, l, 5, p - 2, c, 2.5), B(0, 52, -p / 2 + 3, l - 2, a - 52, 4, c, 2)];
const mesa = (l, p, a, c) => [...pes(l, p, a - 4, c, 6, 3), B(0, a - 4, 0, l, 4, p, c, 1.5)];
const jantar = porLado => (l, p, a, c) => {
  const tp = p - 70, r = mesa(l, tp, a, c), k = cadeira(42, 44, 88, '#d8d2c6');
  for (let i = 0; i < porLado; i++) {
    const x = -l / 2 + l / porLado * (i + .5);
    for (const s of [1, -1]) r.push(...k.map(o => ({ ...o, x: x + o.x * s, z: -s * (tp / 2 + 12) + o.z * s })));
  }
  return r;
};

export const CATS = ['Sala', 'Quarto', 'Cozinha', 'Banheiro', 'Serviço', 'Área externa'];

// n: nome, c: categoria, l: largura, p: profundidade, a: altura, enc: encosta na parede, y: altura do chão
export const MOVEIS = {
  sofa2: { mt: 'tecido', n: 'Sofá 2 lugares', c: 0, l: 160, p: 88, a: 82, cor: '#7d8f9c', enc: 1, d: sofa(2) },
  sofa3: { mt: 'tecido', n: 'Sofá 3 lugares', c: 0, l: 215, p: 92, a: 82, cor: '#7d8f9c', enc: 1, d: sofa(3) },
  sofal: { mt: 'tecido', n: 'Sofá de canto', c: 0, l: 260, p: 180, a: 82, cor: '#8b8378', enc: 1, d: (l, p, a, c) => {
    const q = (l - 106) / 2;
    return [B(0, 8, -p / 2 + 45, l, 22, 90, c, 4), B(l / 2 - 45, 8, 0, 90, 22, p, c, 4), B(0, 28, -p / 2 + 11, l, a - 28, 22, c, 7), B(l / 2 - 11, 28, 0, 22, a - 28, p, c, 7), B(-l / 2 + 8, 28, -p / 2 + 45, 16, 30, 90, c, 6),
      B(-l / 2 + 16 + q / 2, 29, -p / 2 + 56, q - 2, 15, 66, c, 5), B(-l / 2 + 16 + q * 1.5, 29, -p / 2 + 56, q - 2, 15, 66, c, 5), B(l / 2 - 56, 29, 11, 66, 15, p - 24, c, 5)];
  } },
  poltrona: { mt: 'tecido', n: 'Poltrona', c: 0, l: 82, p: 82, a: 84, cor: '#c27b4f', enc: 1, d: sofa(1) },
  rack: { mt: 'madeira', n: 'Rack com TV', c: 0, l: 180, p: 42, a: 125, cor: MADC, enc: 1, d: (l, p, a, c) => [B(0, 10, 0, l, 40, p, c), B(-l / 4, 14, p / 2, l / 2 - 3, 32, 1.5, BRANCO, .5), B(l / 4, 14, p / 2, l / 2 - 3, 32, 1.5, BRANCO, .5), B(0, 50, -4, 40, 3, 18, PRETO, 1), B(0, 55, -4, Math.min(l - 20, 145), a - 55, 5, PRETO, 1)] },
  centro: { mt: 'madeira', n: 'Mesa de centro', c: 0, l: 100, p: 60, a: 38, cor: MADC, d: mesa },
  tapete: { mt: 'tecido', n: 'Tapete', c: 0, l: 240, p: 170, a: 1.5, cor: '#cfc3ae', d: (l, p, a, c) => [B(0, 0, 0, l, a, p, c, .5), B(0, .4, 0, l - 24, a, p - 24, '#e3dac9', .5)] },
  estante: { mt: 'madeira', n: 'Estante', c: 0, l: 90, p: 30, a: 190, cor: MADC, enc: 1, d: (l, p, a, c) => {
    const r = [B(0, 0, -p / 2 + 1, l, a, 2, c, .5), B(-l / 2 + 1.5, 0, 0, 3, a, p, c, .5), B(l / 2 - 1.5, 0, 0, 3, a, p, c, .5)], cores = ['#b5533c', '#3f6f7f', '#d9a441', '#64725a', '#e7e0d2'];
    for (let i = 0; i <= 5; i++) {
      const y = i * (a - 3) / 5;
      r.push(B(0, y, 0, l, 3, p, c, .5));
      if (i < 5) for (let j = 0; j < 5; j++) r.push(B(-l / 2 + 9 + j * 6 + (i % 2) * (l * .4), y + 3, -2, 5, 20 + (i * 7 + j * 5) % 9, 18, cores[(i + j) % 5], .4));
    }
    return r;
  } },
  planta: { n: 'Planta', c: 0, l: 50, p: 50, a: 120, cor: '#d7d2c8', d: (l, p, a, c) => [C(0, 0, 0, l * .24, a * .28, c, l * .32), C(0, a * .28, 0, 1.6, a * .35, '#6b4d33'), E(0, a * .72, 0, l * .42, VERDE, 1.25), E(l * .2, a * .56, l * .12, l * .3, '#5f9a57'), E(-l * .2, a * .6, -l * .1, l * .3, '#447a42')] },
  luminaria: { n: 'Luminária de piso', c: 0, l: 40, p: 40, a: 160, cor: '#efe4c8', d: (l, p, a, c) => [C(0, 0, 0, l * .35, 3, PRETO), C(0, 3, 0, 1.3, a - 35, PRETO), C(0, a - 34, 0, l / 2, 34, c, l * .32)] },

  casal: { mt: 'tecido', n: 'Cama de casal', c: 1, l: 144, p: 200, a: 100, cor: '#8fa3ad', enc: 1, d: cama(2) },
  queen: { mt: 'tecido', n: 'Cama queen', c: 1, l: 164, p: 210, a: 105, cor: '#a3907c', enc: 1, d: cama(2) },
  solteiro: { mt: 'tecido', n: 'Cama de solteiro', c: 1, l: 94, p: 200, a: 90, cor: '#7f9db0', enc: 1, d: cama(1) },
  berco: { mt: 'madeira', n: 'Berço', c: 1, l: 130, p: 70, a: 95, cor: BRANCO, enc: 1, d: (l, p, a, c) => {
    const r = [...pes(l, p, a, c, 4, 0), B(0, 35, 0, l - 4, 12, p - 4, LENCOL, 3), B(0, a - 4, -p / 2 + 2, l, 4, 3, c), B(0, a - 4, p / 2 - 2, l, 4, 3, c), B(-l / 2 + 2, a - 4, 0, 3, 4, p, c), B(l / 2 - 2, a - 4, 0, 3, 4, p, c)];
    for (let x = -l / 2 + 12; x < l / 2 - 8; x += 11) r.push(B(x, 30, -p / 2 + 2, 1.5, a - 32, 1.5, c, .3), B(x, 30, p / 2 - 2, 1.5, a - 32, 1.5, c, .3));
    return r;
  } },
  criado: { mt: 'madeira', n: 'Criado-mudo', c: 1, l: 45, p: 40, a: 50, cor: MADC, enc: 1, d: (l, p, a, c) => [B(0, 4, 0, l, a - 4, p, c), B(0, 7, p / 2, l - 4, a / 2 - 7, 1.5, c, .5), B(0, a / 2 + 2, p / 2, l - 4, a / 2 - 6, 1.5, c, .5), E(0, a * .27, p / 2 + 1.5, 1.5, INOX), E(0, a * .73, p / 2 + 1.5, 1.5, INOX)] },
  roupa: { mt: 'madeira', n: 'Guarda-roupa', c: 1, l: 200, p: 58, a: 225, cor: '#d2b08a', enc: 1, d: armario(4) },
  comoda: { mt: 'madeira', n: 'Cômoda', c: 1, l: 110, p: 45, a: 85, cor: MADC, enc: 1, d: (l, p, a, c) => {
    const r = [B(0, 0, 0, l, a, p, c)], h = (a - 6) / 4;
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) r.push(B(s * l / 4, 4 + i * h, p / 2, l / 2 - 3, h - 2, 1.5, c, .5), B(s * l / 4, 4 + i * h + h / 2 - 1, p / 2 + 1.2, 12, 1.5, 1.5, INOX, .3));
    return r;
  } },
  escrivaninha: { mt: 'madeira', n: 'Escrivaninha', c: 1, l: 120, p: 60, a: 75, cor: MADC, enc: 1, d: (l, p, a, c) => [...mesa(l, p, a, c), B(0, a, -p / 4, 18, 2, 14, PRETO), B(0, a + 2, -p / 4, 3, 12, 2, PRETO, .5), B(0, a + 10, -p / 4 + 2, 54, 32, 2.5, PRETO, 1), B(0, a, p / 6, 40, 1.5, 13, '#3a3f46', .5), B(0, a + 1.5, p / 6 + 1, 37, .5, 9, '#5d646c', .2), B(27, a, p / 6 + 1, 6, 2.2, 10, '#3a3f46', 1)] },
  cadesc: { mt: 'tecido', n: 'Cadeira de escritório', c: 1, l: 60, p: 60, a: 105, cor: '#3a3f47', d: (l, p, a, c) => [B(0, 4, 0, l * .9, 4, 5, PRETO), B(0, 4, 0, 5, 4, p * .9, PRETO), C(0, 6, 0, 2.5, 36, INOX), B(0, 42, 2, l * .8, 9, p * .8, c, 4), B(0, 54, -p / 2 + 8, l * .72, a - 54, 7, c, 3)] },

  bancada: { n: 'Pia com gabinete', c: 2, l: 150, p: 60, a: 90, cor: '#dfe3e0', enc: 1, d: (l, p, a, c) => [...armario(Math.max(2, Math.round(l / 50)), 'h')(l, p - 2, a - 4, c), B(0, a - 4, 0, l, 4, p, '#6d6a66', 1), B(0, a - .6, 2, 50, 1, 36, INOX, .5), B(0, a, 2, 42, .6, 29, '#7f858b', .3), C(0, a, -p / 2 + 8, 1.5, 24, INOX), B(0, a + 22, -p / 2 + 15, 2.5, 2.5, 16, INOX, 1)] },
  balcao: { n: 'Balcão', c: 2, l: 120, p: 60, a: 90, cor: '#dfe3e0', enc: 1, d: (l, p, a, c) => [...armario(Math.max(1, Math.round(l / 50)), 'h')(l, p - 2, a - 4, c), B(0, a - 4, 0, l, 4, p, '#6d6a66', 1)] },
  aereo: { n: 'Armário aéreo', c: 2, l: 120, p: 35, a: 65, y: 150, cor: '#dfe3e0', enc: 1, d: armario(3, 'b') },
  fogao: { mt: 'verniz', n: 'Fogão', c: 2, l: 60, p: 62, a: 92, cor: INOX, enc: 1, d: (l, p, a, c) => [B(0, 3, 0, l, a - 5, p, c), B(0, 16, p / 2, l - 8, 44, 1.5, PRETO, .6), B(0, 64, p / 2 + 2, l - 14, 2, 2.5, BRANCO, .8), B(0, a - 2, 0, l - 2, 2, p - 4, PRETO, .6), ...CANTOS.map(([i, j]) => C(i * l * .24, a, j * p * .22, 8, 1.5, '#555b61')), ...[-2, -1, 0, 1, 2].map(i => B(i * 9, 76, p / 2 + 1, 4, 4, 2.5, PRETO, .8))] },
  geladeira: { mt: 'verniz', n: 'Geladeira', c: 2, l: 70, p: 72, a: 180, cor: '#d3d7da', enc: 1, d: (l, p, a, c) => [B(0, 2, -2, l, a - 2, p - 6, c, 2), B(0, 5, p / 2 - 3, l - 1, a * .62, 5, c, 2), B(0, a * .62 + 7, p / 2 - 3, l - 1, a * .38 - 8, 5, c, 2), B(-l / 2 + 8, a * .4, p / 2 + 1, 2, 32, 3, '#83898e', .8), B(-l / 2 + 8, a * .68, p / 2 + 1, 2, 26, 3, '#83898e', .8)] },
  mesa4: { mt: 'madeira', n: 'Mesa 4 cadeiras', c: 2, l: 120, p: 150, a: 76, cor: MAD, d: jantar(2) },
  mesa6: { mt: 'madeira', n: 'Mesa 6 cadeiras', c: 2, l: 170, p: 160, a: 76, cor: MAD, d: jantar(3) },
  cadeira: { mt: 'tecido', n: 'Cadeira', c: 2, l: 44, p: 46, a: 88, cor: '#d8d2c6', d: cadeira },
  banqueta: { mt: 'madeira', n: 'Banqueta', c: 2, l: 38, p: 38, a: 72, cor: MADC, d: (l, p, a, c) => [...pes(l, p, a - 4, PRETO, 2.5, 3), C(0, a - 4, 0, l / 2, 4, c)] },

  vaso: { n: 'Vaso sanitário', c: 3, l: 38, p: 66, a: 78, cor: LOUCA, enc: 1, d: (l, p, a, c) => [B(0, 0, 6, l * .6, 36, p * .55, c, 5), B(0, 34, p * .13, l, 7, p * .7, c, 6), B(0, 41, p * .13, l - 4, 2.5, p * .64, '#ececea', 1), B(0, 34, -p / 2 + 9, l, a - 34, 18, c, 3), C(0, a, -p / 2 + 9, 2.5, 1, INOX)] },
  pia: { mt: 'madeira', n: 'Gabinete com cuba', c: 3, l: 80, p: 46, a: 86, cor: MADC, enc: 1, d: (l, p, a, c) => [B(0, 28, -1, l, a - 32, p - 3, c), B(-l / 4, 31, p / 2 - 2, l / 2 - 2, a - 38, 1.5, c, .4), B(l / 4, 31, p / 2 - 2, l / 2 - 2, a - 38, 1.5, c, .4), B(0, a - 4, 0, l, 4, p, BRANCO, 1), C(0, a, 2, 14, 10, LOUCA, 18), C(0, a + 9.6, 2, 15, .8, '#d5dcdf'), C(0, a, -p / 2 + 6, 1.2, 20, INOX), B(0, a + 18, -p / 2 + 11, 2, 2, 12, INOX, .8)] },
  box: { n: 'Box de chuveiro', c: 3, l: 90, p: 90, a: 190, cor: VIDRO, enc: 1, d: (l, p, a, c) => [B(0, 0, 0, l, 3, p, '#e8eaea', .8), C(0, 3, 0, 4, .5, INOX), { ...B(0, 3, p / 2 - 1, l, a, 1, c, .3), vidro: 1 }, B(0, a + 2, p / 2 - 1, l, 3, 2.5, INOX, .5), B(0, a + 12, -p / 2 + 14, 2, 2, 28, INOX, .5), C(0, a + 8, -p / 2 + 28, 11, 3, INOX)] },
  banheira: { mt: 'verniz', n: 'Banheira', c: 3, l: 170, p: 78, a: 56, cor: LOUCA, enc: 1, d: (l, p, a, c) => [B(0, 0, 0, l, a, p, c, 6), B(0, a - .5, 0, l - 18, 1, p - 18, '#b9d8e2', .4)] },
  espelho: { n: 'Espelho', c: 3, l: 70, p: 3, a: 80, y: 110, cor: '#c9dbe3', enc: 1, d: (l, p, a, c) => [B(0, 0, -.5, l, a, p - 1, INOX, .5), { ...B(0, 2, p / 2 - .5, l - 4, a - 4, .6, c, .2), espelho: 1 }] },

  tanque: { mt: 'verniz', n: 'Tanque', c: 4, l: 60, p: 52, a: 90, cor: LOUCA, enc: 1, d: (l, p, a, c) => [B(0, 0, -4, 18, a - 32, 18, c, 3), B(0, a - 34, 0, l, 34, p, c, 4), B(0, a - .4, 2, l - 12, .8, p - 16, '#cfd6d8', .3), C(0, a, -p / 2 + 4, 1.4, 16, INOX)] },
  lava: { mt: 'verniz', n: 'Máquina de lavar', c: 4, l: 62, p: 64, a: 100, cor: '#f0f1f1', enc: 1, d: (l, p, a, c) => [B(0, 2, 0, l, a - 12, p, c, 3), B(0, a - 12, -p / 2 + 8, l, 12, 16, c, 2), B(0, a - 10.5, 7, l - 10, 1, p - 22, '#8fa0ab', .4)] },
  armserv: { n: 'Armário alto', c: 4, l: 80, p: 45, a: 200, cor: BRANCO, enc: 1, d: armario(2) },

  carro: { n: 'Carro', c: 5, l: 180, p: 430, a: 148, cor: '#b23a32', d: (l, p, a, c) => [B(0, 24, 0, l, a * .38, p, c, 14), B(0, a * .5, -p * .05, l * .86, a * .46, p * .5, '#39444d', 14), B(0, a * .9, -p * .05, l * .78, a * .09, p * .38, c, 5), ...CANTOS.map(([i, j]) => B(i * (l / 2 - 10), 0, j * p * .31, 21, 62, 62, PRETO, 10)), B(-l * .34, 50, p / 2 - 1, 34, 12, 4, '#fff6d8', 1.5), B(l * .34, 50, p / 2 - 1, 34, 12, 4, '#fff6d8', 1.5)] },
  arvore: { n: 'Árvore', c: 5, l: 260, p: 260, a: 380, cor: '#5b9150', d: (l, p, a, c) => [C(0, 0, 0, l * .05, a * .5, '#79583c', l * .035), E(0, a * .68, 0, l * .38, c, 1.1), E(l * .2, a * .56, l * .1, l * .27, '#6aa25c'), E(-l * .2, a * .6, -l * .12, l * .28, '#4c8045'), E(-l * .05, a * .58, l * .22, l * .24, c)] },
  arbusto: { n: 'Arbusto', c: 5, l: 80, p: 80, a: 75, cor: '#5f9152', d: (l, p, a, c) => [E(0, a * .5, 0, l / 2, c, a / l)] },
  churras: { n: 'Churrasqueira', c: 5, l: 90, p: 65, a: 230, cor: '#a5583e', enc: 1, d: (l, p, a, c) => [B(0, 0, 0, l, 85, p, c, 1), B(0, 85, 0, l + 4, 4, p + 4, '#6d6a66', 1), B(0, 89, -p / 2 + 5, l, 55, 10, c, .6), B(-l / 2 + 5, 89, 0, 10, 55, p, c, .6), B(l / 2 - 5, 89, 0, 10, 55, p, c, .6), B(0, 144, 0, l, 12, p, c, .6), B(0, 156, -p * .12, l * .5, a - 156, p * .55, c, .6), B(0, 100, 4, l - 20, 1.5, p - 16, INOX, .4)] },
  piscina: { n: 'Piscina', c: 5, l: 300, p: 500, a: 12, cor: '#58b6d1', d: (l, p, a, c) => [B(0, 0, 0, l, a, p, '#ded8cc', 3), B(0, a - .5, 0, l - 50, 1.5, p - 50, c, .5)] },
  guardasol: { n: 'Mesa com guarda-sol', c: 5, l: 240, p: 240, a: 235, cor: '#e0a23c', d: (l, p, a, c) => [C(0, 0, 0, 22, 5, '#777777'), C(0, 5, 0, 2.2, a - 10, INOX), C(0, 70, 0, 48, 3, BRANCO), C(0, a - 50, 0, l / 2, 45, c, 4)] },
};

/** Móvel novo do tipo pedido. */
export const novoMovel = (tipo, x, y) => { const m = MOVEIS[tipo]; return { tipo, x, y, rot: 0, l: m.l, p: m.p, a: m.a, cor: m.cor }; };
export const formas = o => MOVEIS[o.tipo].d(o.l, o.p, o.a, o.cor);
