// Modo offline: busca primeiro na internet e usa a cópia guardada só sem conexão ou se a rede passar de 3 s.
// Aumente VERSAO a cada publicação.
const VERSAO = 'arqo-7';
const ARQUIVOS = [
  './', 'index.html', 'en/', 'es/', 'termos.html', 'css/app.css', 'logo.svg', 'favicon.ico', 'site.webmanifest',
  'favicon-48.png', 'img/icone-96.png', 'img/icone-192.png', 'img/icone-512.png', 'img/apple-touch-icon.png',
  'i18n/en.json', 'i18n/es.json',
  'js/andares.js', 'js/app.js', 'js/caminho.js', 'js/cena3d.js', 'js/desenho.js', 'js/escada.js', 'js/estrutura.js', 'js/foto.js', 'js/fundo.js',
  'js/geo.js', 'js/i18n.js', 'js/instalacoes.js', 'js/link.js', 'js/malhas.js', 'js/materiais.js', 'js/mobilia.js', 'js/moveis.js',
  'js/pagina.js', 'js/projeto.js', 'js/terreno.js',
  'vendor/three.min.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const rede = fetch(r, { cache: 'no-cache' }).then(res => {
      if (res.ok && res.type === 'basic') cache.put(r, res.clone());
      return res;
    });
    const guardada = () => cache.match(r, { ignoreSearch: true });
    try {
      return await Promise.race([rede, new Promise((_, no) => setTimeout(() => no(new Error('lenta')), 3000))]);
    } catch (err) {
      const c = await guardada();
      if (c) return c;
      return rede.catch(async () => (r.mode === 'navigate' && await cache.match('index.html')) || Response.error());
    }
  })());
});
