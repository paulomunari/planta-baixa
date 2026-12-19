// Partes da página fora da ferramenta: idioma, aviso de cookies, sugestão de idioma e modo offline.
import { LANG, urlIdioma } from './i18n.js';

const $ = s => document.querySelector(s);
const URL_APP = 'https://paulomunari.com.br/planta-baixa/';

const CAB = {
  en: {
    title: 'Free online floor plan maker with 3D | Arqo',
    desc: 'Draw your house floor plan, see it in 3D, walk through the rooms and estimate building materials and cost: flooring, paint, blocks, foundation, electrical and plumbing. Free, no sign-up, on desktop or phone.',
    og: 'Arqo: draw your house floor plan and see it in 3D, free',
    alt: 'Floor plan of a 3-bedroom house and the same house in 3D, in Arqo',
    loc: 'en_US',
  },
  es: {
    title: 'Planos de casa online gratis con 3D | Arqo',
    desc: 'Dibuja el plano de tu casa, mírala en 3D, recorre los ambientes y calcula materiales y costo de obra: piso, pintura, bloques, cimientos, electricidad y plomería. Gratis, sin registro, en la computadora o el celular.',
    og: 'Arqo: dibuja el plano de tu casa y mírala en 3D, gratis',
    alt: 'Plano de una casa de 3 dormitorios y la misma casa en 3D, en Arqo',
    loc: 'es_LA',
  },
};

// Cabeçalho da página no idioma escolhido
if (CAB[LANG]) {
  const c = CAB[LANG], meta = (sel, v) => { const e = document.querySelector(sel); if (e) e.setAttribute('content', v); };
  document.title = c.title;
  meta('meta[name="description"]', c.desc);
  meta('meta[property="og:title"]', c.og); meta('meta[name="twitter:title"]', c.og);
  meta('meta[property="og:description"]', c.desc); meta('meta[name="twitter:description"]', c.desc);
  meta('meta[property="og:image:alt"]', c.alt);
  meta('meta[property="og:url"]', `${URL_APP}?lang=${LANG}`);
  meta('meta[property="og:locale"]', c.loc);
  const can = $('link[rel="canonical"]'); if (can) can.href = `${URL_APP}?lang=${LANG}`;
}

// Seletor de idioma: mantém a planta do link (#p=...)
const idiomas = [...document.querySelectorAll('.idiomas a')];
const marcaIdioma = () => idiomas.forEach(a => { a.setAttribute('aria-checked', a.dataset.lang === LANG); a.href = urlIdioma(a.dataset.lang); });
marcaIdioma(); addEventListener('hashchange', marcaIdioma);
idiomas.forEach((a, i) => a.addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (d) { e.preventDefault(); idiomas[(i + d + idiomas.length) % idiomas.length].focus(); }
}));
document.querySelectorAll('[data-termos]').forEach(a => { if (LANG !== 'pt') a.href = `termos.html?lang=${LANG}`; });

// Sugestão discreta de idioma (nunca redireciona)
try {
  const nav = (navigator.language || '').slice(0, 2), quer = nav === 'en' ? 'en' : nav === 'es' ? 'es' : nav === 'pt' ? 'pt' : null;
  if (quer && quer !== LANG && !localStorage.getItem('planta.idiomaVisto')) {
    const TX = { en: ['This tool is also in English.', 'Use English'], es: ['Esta herramienta también está en español.', 'Usar español'], pt: ['Esta ferramenta também está em português.', 'Usar português'] }[quer];
    const s = $('#sugereIdioma');
    s.querySelector('span').textContent = TX[0];
    const a = s.querySelector('a'); a.textContent = TX[1]; a.href = urlIdioma(quer);
    const visto = () => { try { localStorage.setItem('planta.idiomaVisto', '1'); } catch (e) {} };
    a.addEventListener('click', visto);
    s.querySelector('button').addEventListener('click', () => { visto(); s.hidden = true; });
    s.hidden = false;
    setTimeout(() => { s.hidden = true; }, 12000);
  }
} catch (e) {}

// Aviso de cookies (LGPD): só na primeira visita; o link "cookies" reabre
const lgpd = $('#avisoLgpd');
const consentir = v => {
  try { localStorage.setItem('consentimento', v); } catch (e) {}
  if (window.gtag) gtag('consent', 'update', { analytics_storage: v === 'sim' ? 'granted' : 'denied' });
  lgpd.hidden = true;
};
$('#lgpdSim').addEventListener('click', () => consentir('sim'));
$('#lgpdNao').addEventListener('click', () => consentir('nao'));
$('#abreCookies')?.addEventListener('click', e => { e.preventDefault(); lgpd.hidden = false; });
let escolheu = null; try { escolheu = localStorage.getItem('consentimento'); } catch (e) {}
if (!escolheu) lgpd.hidden = false;

/** Evento do Analytics (só sai se a pessoa aceitou). */
export function evento(nome, dados = {}) { try { if (window.gtag) gtag('event', nome, dados); } catch (e) {} }

// Modo offline: o service worker guarda os arquivos; avisa quando há versão nova
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost' && 'serviceWorker' in navigator && new URLSearchParams(location.search).has('sw')) {
  const tinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  let mostrou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinha || mostrou) return; mostrou = true;
    const d = document.createElement('div'); d.id = 'versaoNova'; d.setAttribute('role', 'status');
    d.innerHTML = '<span>Há uma versão nova do app.</span><button class="forte">Atualizar</button>';
    d.querySelector('button').addEventListener('click', () => location.reload());
    document.body.append(d);
  });
}
