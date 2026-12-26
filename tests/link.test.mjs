import test from 'node:test';
import assert from 'node:assert/strict';
import { codifica, decodifica } from '../js/link.js';
import { migra, novoAndar } from '../js/andares.js';
import { MODELOS, confere } from '../js/projeto.js';

test('a planta vai e volta pelo link', async () => {
  const p = MODELOS.casa3(); p.cfg.precos = { piso: 50 }; p.nome = 'Casa da praia à beira-mar'; p.fundo = { id: 'x', x: 0, y: 0, esc: 1, rot: 0, op: .5 };
  const t = await codifica(p), q = confere(await decodifica(t));
  assert.ok(t.length < 5000, t.length + ' letras');
  assert.equal(q.nome, p.nome); assert.equal(q.andares[0].fundo, undefined); assert.ok(!q.cfg.precos?.piso);
  for (const k of ['paredes', 'aberturas', 'moveis', 'comodos']) assert.equal(q.andares[0][k].length, p[k].length);
  q.andares[0].paredes.forEach((w, i) => assert.deepEqual([w.a, w.b], [p.paredes[i].a, p.paredes[i].b]));
});
test('link estragado dá erro', async () => {
  for (const t of ['', 'abc!', 'AAAA', 'x'.repeat(50)]) await assert.rejects(decodifica(t));
});
test('todos os andares e as escadas vão no link, sem fotos nem preços', async () => {
  const o = migra(MODELOS.casa()), foto = { id: 'f1', x: 0, y: 0, esc: 1, rot: 0, op: .5 }; o.cfg.precos = { piso: 50 };
  o.andares[0].fundo = foto; o.andares[0].escadas.push({ id: 'e1', tipo: 'U', x: 300.04, y: 200, rot: Math.PI / 2, larg: 90, inv: true });
  o.andares.push({ ...novoAndar('Tipo', 280), vezes: 3, fundo: foto, paredes: [{ id: 'w1', a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, esp: 15 }], aberturas: [{ id: 'a1', parede: 'w1', t: 200, tipo: 'janela', larg: 100, alt: 100, peitoril: 100, inv: false, lado: 1 }] });
  const t = await codifica(o), q = confere(await decodifica(t)); assert.equal(o.andares[0].fundo, foto);
  assert.equal(q.andares.length, 2); assert.deepEqual([q.andares[1].nome, q.andares[1].vezes, q.andares[1].peDireito], ['Tipo', 3, 280]);
  assert.deepEqual({ ...q.andares[0].escadas[0], id: 0 }, { id: 0, tipo: 'U', x: 300, y: 200, rot: 1.5708, larg: 90, inv: true });
  assert.equal(q.andares[1].aberturas[0].parede, q.andares[1].paredes[0].id);
  assert.ok(q.andares.every(a => !a.fundo)); assert.deepEqual(q.cfg.precos, {});
});
test('link da versão de um andar só continua abrindo', async () => {
  const q = confere(await decodifica('lZXLjuM2EEV_xajZCgPxoReXmUE22STrYBZlkXKzWxIFSm500uh_D_iwSXnUCbIyILPOvbxVKr3DKwhSwGwmBQJ-09ustpM0p1HPLyecN30xUMCCVkm1gvjzHbQEASUUgCDe4Q1EWcBfIMqPAs7xSU3TM7UuIEj1UcRKklXm5x5rOT2qpgfV4eR55-a4mv3k-qj2qJJnlfzA9e0ZLY-qq4PqcPLx1vv6HwXgWdntajHLvr43JAaygWjKAvT8CmLAcVUFjCiNb-ymFwMCFmM3BPfcXkB0ZQE4biAoKQtYlN6M1aO_UdRocg0WNPzhfxN5xlmNSYW0NxmylyFlEmpzoTIIVfT_CdU3nXovUyWZLpfhQYbwKsps9vqfmTWfZvajgMm8Kp21yJVFSo8rjlC4JpOy9U32v9ZsfuCcUdYWsPjm-zkh7rc3FgR8aQdkKOF-kXNGtto59mhaVh7Nyh3Z3XABwQO3Sti-64aGJ2yfsKsZkEbDTZhKVtcRy74STurg2qcNom09vKV3eCPboesTXCa4xf4lsFmc-AfHhAUqpyEKWn3qWSXshovaVIyiiq9S80BuA5nQmPLXDD30DFVCDwl9USNKpS0GetU0gc75jt4EeBNttylqyWQjMbEviX3GuUcZyTyGTdnDdPCAroPtLiMPiqkykZ8SeVIr8shlMWg3DBm3i3GwwG3qOxe7puVD4urMsXmLOdRhlit6BO1ixJlZ7PpG1gn6nKCvuMYx5t1tLe-o8f1wU-ictnfocB7OQ5btS4Iu-taxOjBJ3f08xHGGeSC39afDNmbkEeft1rSYbbuftSpgqxgDzXrWSNq34JZGbyYjTbY1pjjAJA6CK4sf5j-uaDdzUqcV_eJb9OrbfB9N_Ps6qmcTV-bd9hwziC-b3ywR-QvOT0pbk2i9sjjpfodzq9GbHS7uU-W22TczXmcEwd0a_K6tW4UgWFiLVvoFVkCP-g1B0AKkmtBd0_VUzVJPanYF7tB5NL37i1D3Mk5Xa27w-4Nfr7P0sW5qfHKfQRKa9Pttm38ZmBpUCx8f_wA'));
  assert.equal(q.v, 2); assert.equal(q.nome, 'Kitnet do link antigo'); assert.equal(q.andares.length, 1); assert.equal(q.andares[0].peDireito, 310);
  const p = MODELOS.kitnet(); for (const k of ['paredes', 'aberturas', 'moveis', 'comodos']) assert.equal(q.andares[0][k].length, p[k].length);
});
