// Partes da página fora da ferramenta: idioma, aviso de cookies, sugestão de idioma e modo offline.
import { LANG, urlIdioma } from './i18n.js';

const $ = s => document.querySelector(s);

// Seletor de idioma: mantém a planta do link (#p=...)
const idiomas = [...document.querySelectorAll('.idiomas a')];
const marcaIdioma = () => idiomas.forEach(a => { a.setAttribute('aria-checked', a.dataset.lang === LANG); a.href = urlIdioma(a.dataset.lang); });
marcaIdioma(); addEventListener('hashchange', marcaIdioma);
idiomas.forEach((a, i) => a.addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (d) { e.preventDefault(); idiomas[(i + d + idiomas.length) % idiomas.length].focus(); }
}));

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
$('#abreCookies')?.addEventListener('click', e => { e.preventDefault(); e.target.closest('dialog')?.close(); lgpd.hidden = false; });
let escolheu = null; try { escolheu = localStorage.getItem('consentimento'); } catch (e) {}
if (!escolheu) lgpd.hidden = false;

/** Evento do Analytics (só sai se a pessoa aceitou). */
export function evento(nome, dados = {}) { try { if (window.gtag) gtag('event', nome, dados); } catch (e) {} }

// Modo offline: o service worker guarda os arquivos; avisa quando há versão nova
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost' && 'serviceWorker' in navigator && new URLSearchParams(location.search).has('sw')) {
  const tinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => {});
  let mostrou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinha || mostrou) return; mostrou = true;
    const d = document.createElement('div'); d.id = 'versaoNova'; d.setAttribute('role', 'status');
    d.innerHTML = '<span>Há uma versão nova do app.</span><button class="forte">Atualizar</button>';
    d.querySelector('button').addEventListener('click', () => location.reload());
    document.body.append(d);
  });
}
