// Foto realista: segue o caminho da luz na placa de vídeo, ponto por ponto, e vai somando até a imagem ficar limpa.
// Não usa biblioteca. Recebe os triângulos prontos de cena3d.js. Medidas em metros.

const LARG = 2048; // largura das texturas que guardam os dados
/** Classes de material, na ordem usada pelo shader. */
export const TIPOS = { fosco: 0, verniz: 1, metal: 2, espelho: 3, vidro: 4, folha: 5, luz: 6, piso: 7 };

/** Acima disso a foto demora demais para começar. O limite técnico é 2^20: o índice do triângulo vai num float de 24 bits, junto com a quantidade. */
export const MAX_TRIANGULOS = 600000;

/** Árvore de caixas, para achar depressa onde cada raio bate. Devolve os nós e a ordem dos triângulos. */
export function arvoreCaixas(pos) { const g = arvoreAosPoucos(pos); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** A mesma árvore em partes: devolve o controle a cada bloco de trabalho, para a página não travar com um prédio. */
export function* arvoreAosPoucos(pos) {
  const n = pos.length / 9, ordem = new Uint32Array(n), cen = new Float32Array(n * 3), mn = new Float32Array(n * 3), mx = new Float32Array(n * 3), nos = [];
  for (let i = 0; i < n; i++) {
    ordem[i] = i;
    for (let k = 0; k < 3; k++) { const a = pos[i * 9 + k], b = pos[i * 9 + 3 + k], c = pos[i * 9 + 6 + k]; mn[i * 3 + k] = Math.min(a, b, c); mx[i * 3 + k] = Math.max(a, b, c); cen[i * 3 + k] = (mn[i * 3 + k] + mx[i * 3 + k]) / 2; }
  }
  const N = 14, conta = new Int32Array(N), cx = new Float32Array(N * 6), area = (x, y, z) => x * y + y * z + z * x;
  const pilha = n ? [[0, n, 0, -1]] : []; let feito = 0;
  while (pilha.length) {
    const [ini, fim, fundo, pai] = pilha.pop(), eu = nos.length / 8; if (pai >= 0) nos[pai * 8 + 3] = eu;
    if ((feito += fim - ini) > 30000) { feito = 0; yield; }
    const a = [1e30, 1e30, 1e30], b = [-1e30, -1e30, -1e30], ca = [1e30, 1e30, 1e30], cb = [-1e30, -1e30, -1e30], q = fim - ini;
    for (let i = ini; i < fim; i++) for (let k = 0, t = ordem[i] * 3; k < 3; k++, t++) { a[k] = Math.min(a[k], mn[t]); b[k] = Math.max(b[k], mx[t]); ca[k] = Math.min(ca[k], cen[t]); cb[k] = Math.max(cb[k], cen[t]); }
    nos.push(a[0], a[1], a[2], ini, b[0], b[1], b[2], q); if (q <= 3 || fundo > 36) continue;
    let melhor = q * area(b[0] - a[0], b[1] - a[1], b[2] - a[2]), eixo = -1, corte = 0;
    for (let k = 0; k < 3; k++) {
      const larg = cb[k] - ca[k]; if (larg < 1e-6) continue;
      conta.fill(0); for (let i = 0; i < N; i++) { cx.fill(1e30, i * 6, i * 6 + 3); cx.fill(-1e30, i * 6 + 3, i * 6 + 6); }
      for (let i = ini; i < fim; i++) { const t = ordem[i] * 3, c = Math.min(N - 1, (cen[t + k] - ca[k]) / larg * N | 0); conta[c]++; for (let j = 0; j < 3; j++) { cx[c * 6 + j] = Math.min(cx[c * 6 + j], mn[t + j]); cx[c * 6 + 3 + j] = Math.max(cx[c * 6 + 3 + j], mx[t + j]); } }
      const dir = new Float32Array(N); let l = [1e30, 1e30, 1e30], h = [-1e30, -1e30, -1e30], s = 0;
      const soma = c => { s += conta[c]; for (let j = 0; j < 3; j++) { l[j] = Math.min(l[j], cx[c * 6 + j]); h[j] = Math.max(h[j], cx[c * 6 + 3 + j]); } return s ? s * area(h[0] - l[0], h[1] - l[1], h[2] - l[2]) : 0; };
      for (let c = N - 1; c > 0; c--) dir[c] = soma(c);
      l = [1e30, 1e30, 1e30]; h = [-1e30, -1e30, -1e30]; s = 0;
      for (let c = 0; c < N - 1; c++) { const v = soma(c); if (s && s < q && v + dir[c + 1] < melhor) { melhor = v + dir[c + 1]; eixo = k; corte = c; } }
    }
    let m = ini;
    if (eixo >= 0) { const larg = cb[eixo] - ca[eixo]; for (let i = ini; i < fim; i++) if (Math.min(N - 1, (cen[ordem[i] * 3 + eixo] - ca[eixo]) / larg * N | 0) <= corte) { const t = ordem[i]; ordem[i] = ordem[m]; ordem[m++] = t; } }
    else { if (q <= 8) continue; m = (ini + fim) >> 1; }
    nos[eu * 8 + 7] = 0; pilha.push([m, fim, fundo + 1, eu], [ini, m, fundo + 1, -1]); // o da esquerda vem logo depois do pai
  }
  // cada nó passa a guardar as caixas dos dois filhos: metade das leituras. Folha vira -(início * 16 + quantidade)
  const q = nos.length / 8, novo = new Int32Array(q); let m = 0; for (let i = 0; i < q; i++) if (!nos[i * 8 + 7]) novo[i] = m++;
  const r = new Float32Array(Math.max(1, m) * 16), ref = i => nos[i * 8 + 7] ? -(nos[i * 8 + 3] * 16 + nos[i * 8 + 7]) : novo[i];
  const poe = (d, i) => { for (let k = 0; k < 3; k++) { r[d + k] = nos[i * 8 + k]; r[d + 4 + k] = nos[i * 8 + 4 + k]; } r[d + 3] = ref(i); };
  for (let i = 0; i < q; i++) if (!nos[i * 8 + 7]) { poe(novo[i] * 16, i + 1); poe(novo[i] * 16 + 8, nos[i * 8 + 3]); }
  if (!m) { poe(0, 0); r.fill(1e9, 8, 11); r.fill(1e9, 12, 15); }
  return { nos: r, ordem };
}

const CABECA = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
`;
const VERTICE = `#version 300 es
void main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

const RAIOS = CABECA + `
uniform sampler2D uNos, uTri, uAtr, uCeu; uniform sampler2DArray uTex;
uniform vec3 uOlho, uDir, uLado, uCima, uSol, uSolCor, uCeuCor, uNeblina, uCasa0, uCasa1; uniform vec2 uTam;
uniform float uChao, uPixel, uBrilhoLuz; uniform int uAmostra, uGrama, uNLuz, uNVao;
uniform vec4 uLuz[10]; uniform vec3 uLuzCor; uniform vec3 uVaoC[10], uVaoU[10]; uniform vec4 uVaoN[10];
layout(location=0) out vec4 sCor; layout(location=1) out vec4 sGuia; layout(location=2) out vec4 sTinta;
const float PI = 3.14159265;
uint sem;
float al(){ sem = sem * 747796405u + 2891336453u; uint w = ((sem >> ((sem >> 28u) + 4u)) ^ sem) * 277803737u; return float((w >> 22u) ^ w) / 4294967296.; }
vec4 le(sampler2D t, int i){ return texelFetch(t, ivec2(i & 2047, i >> 11), 0); }

float caixa(vec3 a, vec3 b, vec3 o, vec3 inv, float tm){ vec3 p = (a - o) * inv, q = (b - o) * inv, l = min(p, q), h = max(p, q); float n = max(max(l.x, l.y), max(l.z, 0.)), f = min(min(h.x, h.y), min(h.z, tm)); return n <= f ? n : 1e30; }
/** Triângulo mais perto. Em sombra, para no primeiro e ignora vidro. */
int bate(vec3 o, vec3 d, inout float tm, bool sombra, out vec2 bar){
  d += vec3(lessThan(abs(d), vec3(1e-7))) * 2e-7; vec3 inv = 1. / d; int pilha[40]; int n = 0, no = 0, r = -1; bar = vec2(0);
  for (int passo = 0; passo < 900; passo++) {
    if (no < 0) {
      int q = (-no) & 15, ini = (-no) >> 4;
      for (int i = ini; i < ini + q; i++) {
        vec4 p = le(uTri, i * 3); int classe = int(p.w); if (sombra && (classe == 4 || classe == 6)) continue;
        vec3 e = le(uTri, i * 3 + 1).xyz, f = le(uTri, i * 3 + 2).xyz, h = cross(d, f); float det = dot(e, h); if (abs(det) < 1e-12) continue;
        float k = 1. / det; vec3 s = o - p.xyz; float u = dot(s, h) * k; if (u < 0. || u > 1.) continue;
        vec3 c = cross(s, e); float v = dot(d, c) * k; if (v < 0. || u + v > 1.) continue;
        float t = dot(f, c) * k; if (t < 2e-4 || t >= tm) continue;
        if (classe == 5) { vec4 A = le(uAtr, i * 5), B = le(uAtr, i * 5 + 1), C = le(uAtr, i * 5 + 2), D = le(uAtr, i * 5 + 3); vec2 w = vec2(A.w, B.w) * (1. - u - v) + vec2(C.w, D.x) * u + D.yz * v; if (textureLod(uTex, vec3(w, D.w), 1.).a < .5) continue; }
        tm = t; r = i; bar = vec2(u, v); if (sombra) return r;
      }
    } else {
      vec4 a = le(uNos, no * 4), c = le(uNos, no * 4 + 2); int e = int(a.w), f = int(c.w); float x = caixa(a.xyz, le(uNos, no * 4 + 1).xyz, o, inv, tm), y = caixa(c.xyz, le(uNos, no * 4 + 3).xyz, o, inv, tm);
      if (x < 1e29 && y < 1e29) { if (x > y) { int t = e; e = f; f = t; } if (n < 40) pilha[n++] = f; no = e; continue; }
      if (x < 1e29) { no = e; continue; } if (y < 1e29) { no = f; continue; }
    }
    if (n == 0) break; no = pilha[--n];
  }
  return r;
}
bool livre(vec3 o, vec3 d, float tm){ vec2 b; return bate(o, d, tm, true, b) < 0; }
vec3 ceu(vec3 d){ return textureLod(uCeu, vec2(fract(atan(d.z, -d.x) / (2. * PI)), acos(clamp(d.y, -1., 1.)) / PI), 0.).rgb * uCeuCor; }
mat3 base(vec3 n){ float s = n.z < 0. ? -1. : 1., a = -1. / (s + n.z), b = n.x * n.y * a; return mat3(vec3(1. + s * n.x * n.x * a, s * b, -s * n.x), vec3(b, s + n.y * n.y * a, -n.y), n); }
vec3 cosseno(vec3 n){ float r = al(), f = 2. * PI * al(); return normalize(base(n) * vec3(cos(f) * sqrt(r), sin(f) * sqrt(r), sqrt(1. - r))); }
vec3 reflete(vec3 d, vec3 n, float rug){ float a = rug * rug, r = al(), f = 2. * PI * al(), c = sqrt((1. - r) / (1. + (a * a - 1.) * r)), s = sqrt(max(0., 1. - c * c)); vec3 h = base(n) * vec3(cos(f) * s, sin(f) * s, c), k = reflect(d, h); return dot(k, n) > 0. ? k : reflect(d, n); }
// janelas e portas de fora: por onde a luz do céu entra
bool naCasa(vec3 p){ return all(greaterThan(p, uCasa0)) && all(lessThan(p, uCasa1)); }
float pesoVao(int i, vec3 p, vec3 n){ vec3 k = uVaoC[i] - p; float d2 = dot(k, k), c = dot(k, uVaoN[i].xyz); return c <= 0. ? 0. : uVaoN[i].w * (c / sqrt(d2) + .05) * (max(0., dot(k, n) / sqrt(d2)) + .15) / (d2 + .4); }
float pdfVao(vec3 p, vec3 n, vec3 d){
  if (uNVao == 0 || !naCasa(p)) return 0.; float s = 0., r = 0.;
  for (int i = 0; i < uNVao; i++) { float w = pesoVao(i, p, n); s += w; float c = dot(d, uVaoN[i].xyz); if (w <= 0. || c < 1e-4) continue; float t = dot(uVaoC[i] - p, uVaoN[i].xyz) / c; vec3 q = p + d * t - uVaoC[i]; float meia = length(uVaoU[i]); if (abs(dot(q, uVaoU[i])) > meia * meia || abs(q.y) > uVaoN[i].w / (4. * meia)) continue; r += w * t * t / (c * uVaoN[i].w); }
  return s > 0. ? r / s : 0.;
}

vec3 caminho(vec3 o, vec3 d, out vec4 guia, out vec3 tinta){
  vec3 L = vec3(0), T = vec3(1), po = o, pn = vec3(0, 1, 0); bool direto = true, marcado = false; float pdf = 0., longe = 0.; int saltos = 0; guia = vec4(0, 0, 0, 1e3); tinta = vec3(1);
  for (int k = 0; k < 12; k++) {
    float t = 1e5; vec2 b; int i = bate(o, d, t, false, b); bool chao = false; if (d.y < -1e-5) { float g = (uChao - o.y) / d.y; if (g > 1e-4 && g < t) { t = g; chao = true; } }
    if (i < 0 && !chao) { float w = 1.; if (!direto) { float q = pdfVao(po, pn, d); w = pdf / (pdf + q); } vec3 c = T * ceu(d) * w; L += saltos > 0 ? min(c, vec3(6)) : c * (direto ? pow(c, vec3(.35)) * 1.75 : vec3(1)); break; }
    longe += t; vec3 p = o + d * t, n, ng, cor; int classe = 0;
    if (chao) { ng = n = vec3(0, 1, 0); float f = smoothstep(35., 150., longe); cor = textureLod(uTex, vec3(p.xz / 4.2, uGrama), max(0., log2(122. * longe * uPixel))).rgb; L += T * uNeblina * f; T *= 1. - f; }
    else {
      vec4 q = le(uTri, i * 3), A = le(uAtr, i * 5), B = le(uAtr, i * 5 + 1), C = le(uAtr, i * 5 + 2), D = le(uAtr, i * 5 + 3), E = le(uAtr, i * 5 + 4); classe = int(q.w);
      ng = normalize(cross(le(uTri, i * 3 + 1).xyz, le(uTri, i * 3 + 2).xyz)); if (dot(ng, d) > 0.) ng = -ng; float w = 1. - b.x - b.y; n = normalize(A.xyz * w + B.xyz * b.x + C.xyz * b.y); cor = E.rgb;
      if (D.w >= 0.) cor *= textureLod(uTex, vec3(vec2(A.w, B.w) * w + vec2(C.w, D.x) * b.x + D.yz * b.y, D.w), classe == 5 ? 1. : max(0., log2(E.w * longe * uPixel))).rgb;
      if (classe == 5) ng = n; else { if (dot(n, ng) < 0.) n = -n; if (dot(n, d) > -.02) n = ng; }
    }
    if (classe == 6) { if (direto) L += T * cor * uBrilhoLuz; break; }
    float c1 = clamp(-dot(d, n), 0., 1.), fr = pow(1. - c1, 5.);
    if (classe == 4) { if (al() < min(.9, .07 + .85 * fr)) { d = reflect(d, ng); o = p + ng * 1e-3; direto = true; } else { T *= vec3(.94, .965, .97); o = p - ng * 1e-3; } continue; }
    if (classe == 3 || classe == 2) { if (classe == 2 && !marcado) { marcado = true; guia = vec4(n, longe); } T *= classe == 3 ? vec3(.9) : cor; d = classe == 3 ? reflect(d, n) : reflete(d, n, .33); o = p + ng * 1e-3; direto = true; if (++saltos > 5) break; continue; }
    if (!marcado) { marcado = true; guia = vec4(n, longe); tinta = max(cor, vec3(classe == 1 ? .18 : .03)); }
    if (classe == 1 || classe == 7) { float F = classe == 1 ? .045 + .8 * fr : .035 + .45 * fr; if (al() < F) { d = reflete(d, n, classe == 1 ? .2 : .3); if (dot(d, ng) <= 0.) d = reflect(d, ng); o = p + ng * 1e-3; direto = true; if (++saltos > 5) break; continue; } }
    // superfície fosca: luz do sol, das lâmpadas e do céu pelas janelas
    vec3 q = p + ng * 1.5e-3, soma = vec3(0);
    bool resto = saltos > 0; float qual = al(), peso = resto && uNLuz > 0 && uNVao > 0 ? 2. : 1.; bool soVao = peso > 1. && qual < .5, soLuz = peso > 1. && !soVao;
    if (!resto || al() < .5) { float r = sqrt(al()) * .011, f = 2. * PI * al(); vec3 s = normalize(uSol + base(uSol) * vec3(cos(f) * r, sin(f) * r, 0.)); float c = dot(n, s); if (c > 0. && dot(ng, s) > 0. && livre(q, s, 1e5)) soma += uSolCor * c / PI * (resto ? 2. : 1.); }
    if (uNLuz > 0 && !soVao) {
      float s = 0., w[10]; for (int j = 0; j < uNLuz; j++) { vec3 v = uLuz[j].xyz - p; float g = dot(v, v) + .3; w[j] = uLuz[j].w / (g * g); s += w[j]; }
      float r = al() * s; int j = 0; for (; j < uNLuz - 1; j++) { r -= w[j]; if (r < 0.) break; }
      float f = 2. * PI * al(), h = sqrt(al()) * .17; vec3 v = uLuz[j].xyz + vec3(cos(f) * h, 0, sin(f) * h) - q; float g = length(v); v /= g; float c = dot(n, v) * smoothstep(-.02, .5, v.y) * (.55 + .75 * max(v.y, 0.));
      if (c > 0. && dot(ng, v) > 0. && livre(q, v, g - .01)) soma += min(uLuzCor * uLuz[j].w * c / (PI * max(g * g, .02)) * s / w[j], vec3(12)) * peso;
    }
    if (uNVao > 0 && !soLuz && naCasa(q)) {
      float s = 0., w[10]; for (int j = 0; j < uNVao; j++) { w[j] = pesoVao(j, q, n); s += w[j]; }
      if (s > 0.) {
        float r = al() * s; int j = 0; for (; j < uNVao - 1; j++) { r -= w[j]; if (r < 0.) break; }
        if (w[j] > 0.) { float meia = length(uVaoU[j]); vec3 v = uVaoC[j] + uVaoU[j] * (al() * 2. - 1.) + vec3(0, (al() * 2. - 1.) * uVaoN[j].w / (4. * meia), 0) - q; v = normalize(v); float c = dot(n, v); if (c > 0. && v.y > 0. && dot(ng, v) > 0.) { float pv = pdfVao(q, n, v); if (pv > 0. && livre(q, v, 1e5)) soma += min(ceu(v) * c / PI / (pv + c / PI), vec3(8)) * peso; } }
      }
    }
    soma *= T * cor; L += saltos > 0 ? min(soma, vec3(6)) : soma;
    T *= cor; if (++saltos > 4) break; if (saltos > 1) { float r = clamp(max(T.x, max(T.y, T.z)) * 1.4, .08, 1.); if (al() > r) break; T /= r; }
    d = cosseno(n); if (dot(d, ng) < 0.) d = reflect(d, ng); pdf = max(1e-4, dot(d, n)) / PI; po = q; pn = n; o = q; direto = false;
  }
  return L;
}
void main(){
  uvec2 px = uvec2(gl_FragCoord.xy); sem = px.x * 1973u + px.y * 9277u + uint(uAmostra) * 26699u + 1u; al(); sem ^= px.y * 7919u; al();
  vec2 j = vec2(al() + al(), al() + al()) - .5, v = (vec2(px) + j) / uTam * 2. - 1.; vec4 g; vec3 a, c = caminho(uOlho, normalize(uDir + uLado * v.x + uCima * v.y), g, a);
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0); sCor = vec4(c, 1); sGuia = g; sTinta = vec4(a, 1);
}`;

// Tira os pontinhos soltos: fica com o valor do meio entre os nove vizinhos, já sem a cor do material.
const PONTOS = CABECA + `
uniform sampler2D uA, uTinta; uniform float uN; out vec4 s;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), lim = textureSize(uA, 0) - 1; vec4 v[9];
  for (int i = 0; i < 9; i++) { ivec2 q = clamp(p + ivec2(i % 3 - 1, i / 3 - 1), ivec2(0), lim); vec3 c = texelFetch(uA, q, 0).rgb / max(texelFetch(uTinta, q, 0).rgb, .02 * uN); v[i] = vec4(c, dot(c, vec3(.3, .6, .1))); }
  vec4 eu = v[4]; for (int i = 0; i < 6; i++) for (int j = 0; j < 8 - i; j++) if (v[j].w > v[j + 1].w) { vec4 t = v[j]; v[j] = v[j + 1]; v[j + 1] = t; }
  float a = v[2].w, b = v[6].w; s = eu.w < a * .97 || eu.w > b * 1.03 ? v[4] : eu;
}`;

// Alisa o chiado sem borrar as quinas: compara direção, distância e claridade dos vizinhos.
const ALISA = CABECA + `
uniform sampler2D uA, uGuia; uniform int uPasso; uniform float uN, uSigma; out vec4 s;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), lim = textureSize(uA, 0) - 1;
  vec4 g = texelFetch(uGuia, p, 0) / uN; float lg = length(g.xyz); vec3 c = texelFetch(uA, p, 0).rgb, S = vec3(0); float W = 0., l = dot(c, vec3(.3, .6, .1));
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    ivec2 q = clamp(p + ivec2(x, y) * uPasso, ivec2(0), lim); vec4 h = texelFetch(uGuia, q, 0) / uN; vec3 k = texelFetch(uA, q, 0).rgb;
    float w = (x == 0 ? .375 : abs(x) == 1 ? .25 : .0625) * (y == 0 ? .375 : abs(y) == 1 ? .25 : .0625), m = dot(k, vec3(.3, .6, .1));
    float lh = length(h.xyz); w *= lg + lh < .4 ? 1. : pow(max(0., dot(g.xyz, h.xyz) / max(lg * lh, .02)), 24.) * exp(-abs(g.w - h.w) / (.02 * g.w * float(uPasso) + .02) - abs(m - l) / (uSigma * (l + m + .02)));
    if (x == 0 && y == 0) w = .14; S += k * w; W += w;
  }
  s = vec4(S / W, 1);
}`;
const REVELA = CABECA + `
uniform sampler2D uA, uTinta; uniform float uN, uLuzFoto; uniform vec3 uBranco; out vec4 s;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec3 c = texelFetch(uA, p, 0).rgb * max(texelFetch(uTinta, p, 0).rgb / uN, .02) * uLuzFoto * uBranco / .6;
  c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081);
  c = clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); s = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)), 1);
}`;
const MEDE = CABECA + `
uniform sampler2D uA; uniform float uN; out vec4 s;
void main(){ ivec2 t = textureSize(uA, 0), p = ivec2(gl_FragCoord.xy * vec2(t) / 64.); vec4 r = vec4(0); for (int i = 0; i < 16; i++) { vec3 c = texelFetch(uA, clamp(p + ivec2(i % 4, i / 4) * t / 256, ivec2(0), t - 1), 0).rgb / uN; c = min(c, vec3(4)); r += vec4(c, log(dot(c, vec3(.2126, .7152, .0722)) + .004)); } s = r / 16.; }`;

let quente = false;
/** Compila os programas em segundo plano: o navegador guarda o resultado e a primeira foto não espera. */
export function aquece() {
  if (quente) return; quente = true; const gl = document.createElement('canvas').getContext('webgl2'), par = gl?.getExtension('KHR_parallel_shader_compile'); if (!par) return;
  const ps = [RAIOS, ALISA, REVELA, MEDE, PONTOS].map(fs => { const p = gl.createProgram(); for (const [t, c] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, c); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); return p; });
  const olha = () => {
    if (!ps.every(p => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) return setTimeout(olha, 250);
    // parte da preparação só acontece ao desenhar: pinta um pontinho em três saídas, como na foto
    if (gl.getExtension('EXT_color_buffer_float')) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer()); const n = [0, 1, 2].map(i => { gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 1, 1); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0); return gl.COLOR_ATTACHMENT0 + i; });
      gl.bindTexture(gl.TEXTURE_2D, null); gl.drawBuffers(n); gl.bindVertexArray(gl.createVertexArray()); gl.useProgram(ps[0]); ['uNos', 'uTri', 'uAtr', 'uCeu', 'uTex'].forEach((k, i) => gl.uniform1i(gl.getUniformLocation(ps[0], k), i)); gl.viewport(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush();
    }
    setTimeout(() => gl.getExtension('WEBGL_lose_context')?.loseContext(), 20000);
  }; olha();
}
const respira = (ms = 0) => new Promise(r => setTimeout(r, ms));
/** Começa a foto no canvas. aoAndar(0 a 1) avisa o progresso. Devolve { para, fim }. */
export function fotografa(tela, cena, { segundos = 14, minimo = 5, maximo = 220, aoAndar = () => {}, aoProntar = () => {} } = {}) {
  let parado = false, acorda = null; const gl = tela.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  const solta = () => { parado = true; acorda?.(); };
  const fim = (async () => {
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('sem suporte');
    const soma32 = gl.getExtension('EXT_float_blend'), par = gl.getExtension('KHR_parallel_shader_compile'), L = tela.width, A = tela.height;
    const faz = fs => { const p = gl.createProgram(); for (const [t, c] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, c); gl.compileShader(s); gl.attachShader(p, s); p['s' + t] = s; } gl.linkProgram(p); return p; };
    const progs = [RAIOS, ALISA, REVELA, MEDE, PONTOS].map(faz);
    const arv = arvoreAosPoucos(cena.pos); let parte = arv.next(), t0 = performance.now();
    while (!parte.done) { if (performance.now() - t0 > 30) { await respira(); if (parado) return false; t0 = performance.now(); } parte = arv.next(); }
    const { nos, ordem } = parte.value, n = ordem.length; await respira();
    const tri = new Float32Array(n * 12), atr = new Float32Array(n * 20);
    for (let i = 0; i < n; i++) {
      const o = ordem[i], p = cena.pos, a = o * 9, b = i * 12, c = i * 20, N = cena.nor, u = o * 6;
      for (let k = 0; k < 3; k++) { tri[b + k] = p[a + k]; tri[b + 4 + k] = p[a + 3 + k] - p[a + k]; tri[b + 8 + k] = p[a + 6 + k] - p[a + k]; atr[c + k] = N[a + k]; atr[c + 4 + k] = N[a + 3 + k]; atr[c + 8 + k] = N[a + 6 + k]; atr[c + 16 + k] = cena.cor[o * 3 + k]; }
      tri[b + 3] = cena.tipo[o]; const U = cena.uv; atr[c + 3] = U[u]; atr[c + 7] = U[u + 1]; atr[c + 11] = U[u + 2]; atr[c + 12] = U[u + 3]; atr[c + 13] = U[u + 4]; atr[c + 14] = U[u + 5]; atr[c + 15] = cena.camada[o];
      // quantos pontos da imagem cabem em um metro: decide a nitidez de longe
      const ex = tri[b + 4], ey = tri[b + 5], ez = tri[b + 6], fx = tri[b + 8], fy = tri[b + 9], fz = tri[b + 10], am = Math.hypot(ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx), au = Math.abs((U[u + 2] - U[u]) * (U[u + 5] - U[u + 1]) - (U[u + 4] - U[u]) * (U[u + 3] - U[u + 1]));
      atr[c + 19] = am > 1e-12 ? 512 * Math.sqrt(au / am) : 0;
    }
    const tex = (alvo, cfg) => { const t = gl.createTexture(); gl.bindTexture(alvo, t); for (const [k, v] of cfg) gl.texParameteri(alvo, k, v); return t; }, PONTO = [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]];
    const dados = v => { const t = tex(gl.TEXTURE_2D, PONTO), h = Math.max(1, Math.ceil(v.length / 4 / LARG)), c = new Float32Array(LARG * h * 4); c.set(v); if (h > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error('cena grande'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, LARG, h, 0, gl.RGBA, gl.FLOAT, c); return t; };
    const tNos = dados(nos), tTri = dados(tri), tAtr = dados(atr);
    const tCeu = tex(gl.TEXTURE_2D, [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, cena.ceu);
    const tTex = tex(gl.TEXTURE_2D_ARRAY, [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.SRGB8_ALPHA8, 512, 512, cena.camadas.length); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    cena.camadas.forEach((im, i) => { const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(im, 0, 0, 512, 512); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); });
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    const alvo = (q, l, a, f) => { const t = Array.from({ length: q }, () => { const x = tex(gl.TEXTURE_2D, PONTO); gl.texStorage2D(gl.TEXTURE_2D, 1, f, l, a); return x; }), b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { t, b, l, a }; };
    const acum = alvo(3, L, A, soma32 ? gl.RGBA32F : gl.RGBA16F), liso = [alvo(1, L, A, gl.RGBA16F), alvo(1, L, A, gl.RGBA16F), alvo(1, L, A, gl.RGBA16F)], mini = alvo(1, 64, 64, gl.RGBA32F);
    gl.bindFramebuffer(gl.FRAMEBUFFER, acum.b); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindVertexArray(gl.createVertexArray());
    // compila sem travar a página
    while (par && !parado && progs.some(p => !gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) await respira(40);
    if (parado) return false;
    for (const p of progs) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) || gl.getProgramInfoLog(p) || 'shader');
    const [pR, pA, pV, pM, pP] = progs, lugar = (p, k) => (p[k] ??= gl.getUniformLocation(p, k)), liga = (p, o) => { let u = 0; for (const [k, v, alvo] of o) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(alvo || gl.TEXTURE_2D, v); gl.uniform1i(lugar(p, k), u++); } };
    const pinta = f => { gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.b : null); gl.viewport(0, 0, f ? f.l : L, f ? f.a : A); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    gl.useProgram(pR); const c = cena; for (const [k, v] of Object.entries({ uOlho: c.olho, uDir: c.dir, uLado: c.lado, uCima: c.cima, uSol: c.sol, uSolCor: c.solCor, uCeuCor: c.ceuCor, uNeblina: c.neblina, uCasa0: c.casa[0], uCasa1: c.casa[1], uLuzCor: c.luzCor })) gl.uniform3fv(lugar(pR, k), v);
    gl.uniform2f(lugar(pR, 'uTam'), L, A); gl.uniform1f(lugar(pR, 'uChao'), c.chao); gl.uniform1f(lugar(pR, 'uPixel'), 2 * Math.hypot(...c.cima) / A); gl.uniform1f(lugar(pR, 'uBrilhoLuz'), c.brilhoLuz); gl.uniform1i(lugar(pR, 'uGrama'), c.grama);
    const luz = c.luzes.slice(0, 10), vao = c.vaos.slice(0, 10); gl.uniform1i(lugar(pR, 'uNLuz'), luz.length); gl.uniform1i(lugar(pR, 'uNVao'), vao.length);
    if (luz.length) gl.uniform4fv(lugar(pR, 'uLuz'), luz.flat()); if (vao.length) { gl.uniform3fv(lugar(pR, 'uVaoC'), vao.flatMap(v => v.c)); gl.uniform3fv(lugar(pR, 'uVaoU'), vao.flatMap(v => v.u)); gl.uniform4fv(lugar(pR, 'uVaoN'), vao.flatMap(v => [...v.n, v.area])); }
    const ponto = new Float32Array(4), campo = new Float32Array(64 * 64 * 4);
    const revela = N => {
      gl.useProgram(pM); liga(pM, [['uA', acum.t[0]]]); gl.uniform1f(lugar(pM, 'uN'), N); pinta(mini); gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.FLOAT, campo);
      let s = 0; const tom = [0, 0, 0]; for (let i = 0; i < campo.length; i += 4) { s += campo[i + 3]; for (let k = 0; k < 3; k++) tom[k] += campo[i + k]; } const claro = .2126 * tom[0] + .7152 * tom[1] + .0722 * tom[2] + 1e-6, branco = tom.map(v => (claro / (v + 1e-6)) ** c.branco); const media = Math.exp(s / 4096), foto = Math.max(c.expMin, Math.min(c.expMax, c.alvoLuz / media));
      gl.useProgram(pP); liga(pP, [['uA', acum.t[0]], ['uTinta', acum.t[2]]]); gl.uniform1f(lugar(pP, 'uN'), N); pinta(liso[2]); let de = liso[2].t[0]; gl.useProgram(pA); gl.uniform1f(lugar(pA, 'uN'), N); const q = [1, 2, 4, 8, 16].slice(0, N > 120 ? 4 : 5);
      q.forEach((p, i) => { gl.useProgram(pA); liga(pA, [['uA', de], ['uGuia', acum.t[1]]]); gl.uniform1i(lugar(pA, 'uPasso'), p); gl.uniform1f(lugar(pA, 'uSigma'), Math.max(.035, 1.7 / Math.sqrt(N)) / (1 + i * .35)); pinta(liso[i % 2]); de = liso[i % 2].t[0]; });
      gl.useProgram(pV); liga(pV, [['uA', de], ['uTinta', acum.t[2]]]); gl.uniform1f(lugar(pV, 'uN'), N); gl.uniform1f(lugar(pV, 'uLuzFoto'), foto); gl.uniform3fv(lugar(pV, 'uBranco'), branco); pinta(null);
    };
    // desenha em faixas curtas, para a página continuar respondendo em qualquer placa
    let faixa = Math.max(4, A >> 5), ultima = 0, N = 0, andou;
    const ini = performance.now();
    for (; !parado; N++) {
      // o tempo manda: para quando ele acaba, tenha a placa feito muitas ou poucas passadas
      const passou = () => (performance.now() - ini) / segundos / 1000, parte = n => Math.max(n / maximo, Math.min(passou(), n / minimo)); andou = parte;
      if (parte(N) >= 1) { revela(N); aoProntar(); await new Promise(r => { acorda = r; }); acorda = null; if (parado) break; }
      for (let y = 0; y < A && !parado;) {
        const t = performance.now(), h = Math.min(faixa, A - y); gl.useProgram(pR); liga(pR, [['uNos', tNos], ['uTri', tTri], ['uAtr', tAtr], ['uCeu', tCeu], ['uTex', tTex, gl.TEXTURE_2D_ARRAY]]); gl.uniform1i(lugar(pR, 'uAmostra'), N);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y, L, h); pinta(acum); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
        gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, y, 1, 1, gl.RGBA, gl.FLOAT, ponto); if (gl.isContextLost()) throw new Error('vídeo reiniciou');
        const ms = performance.now() - t; if (h === faixa) faixa = Math.max(2, Math.min(A, Math.round(faixa * Math.max(.4, Math.min(1.6, 80 / Math.max(ms, 1)))))); y += h; aoAndar(Math.min(.99, andou(N + y / A)), N); await respira();
      }
      if (!parado && (N < 3 || performance.now() - ultima > 1500)) { revela(N + 1); ultima = performance.now(); }
    }
    return !parado;
  })().finally(() => { if (gl && parado) gl.getExtension('WEBGL_lose_context')?.loseContext(); });
  return { para: solta, fim };
}
