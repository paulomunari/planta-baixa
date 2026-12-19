// Idiomas: o texto em português é a chave. en.json e es.json trazem a tradução de cada frase,
// com {n} no lugar dos números. O endereço principal abre sempre em português; ?lang=en|es troca.
export const IDIOMAS = ['pt', 'en', 'es'];
export const LANG = (() => { const l = new URLSearchParams(globalThis.location?.search ?? '').get('lang'); return IDIOMAS.includes(l) ? l : 'pt'; })();
export const LOC = { pt: 'pt-BR', en: 'en-US', es: 'es-419' }[LANG];

let D = {};
const falta = new Set();
const depura = new URLSearchParams(globalThis.location?.search ?? '').has('i18n');
if (LANG !== 'pt' && globalThis.document) {
  try { D = await (await fetch(`i18n/${LANG}.json`)).json(); } catch (e) { D = {}; }
}
if (depura) window.__falta = falta;

const NUM = /\d+(?:[.,]\d+)*/g;
const LETRA = /[A-Za-zÀ-ú]{2}/;

/** Traduz uma frase. Mantém os espaços das pontas e os números do texto original. */
export function t(s) {
  if (LANG === 'pt' || s == null) return s;
  s = String(s);
  const n = s.replace(/\s+/g, ' ').trim();
  if (!n || !LETRA.test(n)) return s;
  let v = D[n];
  if (v == null) {
    const nums = [];
    const k = n.replace(NUM, x => (nums.push(x), '{n}'));
    v = D[k];
    if (v == null) { if (depura) falta.add(k); return s; }
    let i = 0; v = v.replace(/\{n\}/g, () => nums[i++] ?? '');
  }
  const ini = s.match(/^\s*/)[0], fim = s.match(/\s*$/)[0];
  return ini + v + fim;
}

/** Endereço desta página em outro idioma (mantém o # com a planta). */
export function urlIdioma(l) {
  const u = new URL(location.href);
  if (l === 'pt') u.searchParams.delete('lang'); else u.searchParams.set('lang', l);
  return u.pathname + u.search + u.hash;
}

// Tradução automática da página: textos e atributos, inclusive o que o app desenhar depois.
const ATRS = ['title', 'aria-label', 'placeholder', 'alt'];
const pula = el => el.closest('script,style,[translate="no"]');
function textoNo(no) {
  const p = no.parentElement;
  if (!p || pula(p)) return;
  const v = t(no.nodeValue);
  if (v !== no.nodeValue) no.nodeValue = v;
}
function elemento(el) {
  if (el.nodeType !== 1 || pula(el)) return;
  for (const a of ATRS) { const o = el.getAttribute(a); if (o) { const v = t(o); if (v !== o) el.setAttribute(a, v); } }
}
function arvore(raiz) {
  if (raiz.nodeType === 3) return textoNo(raiz);
  if (raiz.nodeType !== 1) return;
  elemento(raiz);
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let no = w.nextNode(); no; no = w.nextNode()) no.nodeType === 3 ? textoNo(no) : elemento(no);
}

if (LANG !== 'pt' && globalThis.document) {
  document.documentElement.lang = LANG === 'en' ? 'en' : 'es';
  arvore(document.body);
  new MutationObserver(lista => {
    for (const r of lista) {
      if (r.type === 'characterData') textoNo(r.target);
      else if (r.type === 'attributes') elemento(r.target);
      else r.addedNodes.forEach(arvore);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRS });
  const al = window.alert, cf = window.confirm, pr = window.prompt;
  window.alert = m => al(t(m)); window.confirm = m => cf(t(m)); window.prompt = (m, d) => pr(t(m), d);
}

/** Frase com partes variáveis que não são números: f('Abre para {0}', nome). */
export function f(modelo, ...a) {
  const v = LANG === 'pt' ? modelo : (D[modelo] ?? modelo);
  return v.replace(/\{(\d)\}/g, (_, i) => a[i] ?? '');
}
