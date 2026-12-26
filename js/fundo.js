// Imagem de fundo: foto ou print de uma planta, usada como guia para desenhar por cima.
// A imagem fica fora da obra (que é copiada a cada Desfazer); cada andar só guarda o id, a posição e a escala da sua.
// No navegador, cada imagem tem a sua chave. A chave antiga guardava uma só: é lida, mas nunca alterada.
import { dist } from './geo.js';

const ANTIGA = 'planta.fundo', PRE = 'planta.fundo.', imagens = new Map(), naoCoube = new Set();

const abreImagem = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('imagem inválida')); i.src = src; });

/** Lê o arquivo, reduz para caber no navegador e devolve { dados, img }. */
export async function leImagem(arquivo, max = 1800) {
  const url = URL.createObjectURL(arquivo);
  try {
    const i = await abreImagem(url), k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
    const dados = c.toDataURL('image/jpeg', .8);
    return { dados, img: await abreImagem(dados) };
  } finally { URL.revokeObjectURL(url); }
}

export const imagemDe = id => imagens.get(id)?.img;
export const dadosDe = id => imagens.get(id)?.dados;

const antiga = () => { try { return JSON.parse(localStorage.getItem(ANTIGA) || 'null'); } catch { return null; } };

/** Apaga do navegador as imagens que nenhum andar usa mais, porque o espaço é dividido com o resto do site. Na memória elas ficam, para o Desfazer. */
export function limpaFundos(emUso) {
  let foi = false;
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(PRE) && !emUso(k.slice(PRE.length))) { localStorage.removeItem(k); foi = true; } } catch {}
  if (foi) naoCoube.clear();
}
/** Garante no navegador uma imagem que está na memória. Devolve false se não coube; as outras ficam como estão. */
export function garante(id) {
  const i = imagens.get(id); if (!i) return false;
  try { if (localStorage.getItem(PRE + id) !== null) return true; } catch { return false; }
  if (!naoCoube.has(id)) try { localStorage.setItem(PRE + id, i.dados); return true; } catch { naoCoube.add(id); }
  return antiga()?.id === id;
}
/** Guarda a imagem na memória e no navegador. Devolve false se não coube no navegador. */
export function guarda(id, dados, img) { imagens.set(id, { dados, img }); return garante(id); }
/** Carrega a imagem de um andar: da memória, do arquivo aberto ou do navegador. */
export async function recupera(id, dados) {
  if (imagens.has(id)) return true;
  try {
    if (!dados) { dados = localStorage.getItem(PRE + id); if (!dados) { const s = antiga(); if (s?.id !== id) return false; dados = s.dados; } }
    if (typeof dados !== 'string' || !/^data:image\/jpeg;base64,[\w+/=]+$/.test(dados)) return false;
    guarda(id, dados, await abreImagem(dados)); return true;
  } catch { return false; }
}

/** Muda a escala para que a distância entre a e b passe a ser cm, sem tirar o ponto a do lugar. */
export function calibra(f, a, b, cm) {
  const k = cm / dist(a, b);
  return { ...f, x: a.x + (f.x - a.x) * k, y: a.y + (f.y - a.y) * k, esc: f.esc * k };
}
