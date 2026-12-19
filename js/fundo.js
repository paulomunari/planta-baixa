// Imagem de fundo: foto ou print de uma planta, usada como guia para desenhar por cima.
// A imagem fica fora do projeto (que é copiado a cada Desfazer); o projeto só guarda o id, a posição e a escala.
import { dist } from './geo.js';

const CHAVE = 'planta.fundo', imagens = new Map();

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

/** Guarda a imagem na memória e no navegador. Devolve false se não coube no navegador. */
export function guarda(id, dados, img) {
  imagens.set(id, { dados, img });
  try { localStorage.setItem(CHAVE, JSON.stringify({ id, dados })); return true; } catch { try { localStorage.removeItem(CHAVE); } catch {} return false; }
}
/** Carrega a imagem de um projeto: da memória, do arquivo aberto ou do navegador. */
export async function recupera(id, dados) {
  if (imagens.has(id)) return true;
  try {
    if (!dados) { const s = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (s?.id !== id) return false; dados = s.dados; }
    if (!/^data:image\/jpeg;base64,[\w+/=]+$/.test(dados)) return false;
    guarda(id, dados, await abreImagem(dados)); return true;
  } catch { return false; }
}

/** Muda a escala para que a distância entre a e b passe a ser cm, sem tirar o ponto a do lugar. */
export function calibra(f, a, b, cm) {
  const k = cm / dist(a, b);
  return { ...f, x: a.x + (f.x - a.x) * k, y: a.y + (f.y - a.y) * k, esc: f.esc * k };
}
