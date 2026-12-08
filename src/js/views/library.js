// Biblioteca: conceitos com explicação e gráfico-exemplo prontos (não gasta IA).
import { h, modal, renderMarkdown, blobUrl, imageViewer, imagesFromPaste, shrinkImage, pickFile, confirmBox, toast } from '../ui.js';
import * as db from '../db.js';
import { CONCEPTS, CATEGORIES, getConcept } from '../library.js';
import { renderChart } from '../chartsvg.js';
import { askMentorAboutConcept } from './mentor.js';

let query = '';
let category = '';

export async function render(root, params = {}) {
  const body = h('div');
  const chips = h('div', { class: 'chips' });
  const drawChips = () => chips.replaceChildren(...['', ...CATEGORIES].map((c) => h('button', {
    class: 'btn small ' + (category === c ? 'primary' : 'ghost'), onclick: () => { category = c; drawChips(); draw(); },
  }, c || 'Todos')));
  const draw = () => {
    const q = query.toLowerCase();
    const list = CONCEPTS.filter((c) => (!category || c.category === category) && (!q || [c.title, c.tags.join(' '), c.text].join(' ').toLowerCase().includes(q)));
    const groups = CATEGORIES.map((cat) => [cat, list.filter((c) => c.category === cat)]).filter(([, l]) => l.length);
    body.replaceChildren(...(groups.length ? groups.map(([cat, l]) => h('section', { class: 'lib-section' },
      h('h2', {}, cat, h('small', { class: 'muted' }, ` · ${l.length}`)),
      h('div', { class: 'study-grid' }, l.map((c) => h('div', { class: 'study', onclick: () => openConcept(c) },
        h('div', { class: 'cover lib-cover', html: c.charts[0] ? renderChart(c.charts[0](), { width: 520, height: 260 }) : '<span class="lib-icon">∑</span>' }),
        h('div', { class: 'info' }, h('b', {}, c.title), h('div', { class: 'tags' }, c.tags.map((t) => h('span', { class: 'tag' }, t))))))))) :
      [h('div', { class: 'empty' }, h('h3', {}, 'Nenhum conceito encontrado'))]));
  };
  root.replaceChildren(
    h('div', { class: 'page-head' },
      h('div', {}, h('h1', {}, 'Biblioteca'), h('div', { class: 'sub' }, `${CONCEPTS.length} conceitos com explicação e exemplo prontos. Funciona sem internet e sem gastar IA.`))),
    h('div', { class: 'filters' }, h('input', { type: 'search', placeholder: 'Buscar conceito (ex.: martelo, OCO, Elliott)...', value: query, style: { minWidth: '300px' }, oninput: (e) => { query = e.target.value; draw(); } }), chips),
    body);
  drawChips();
  draw();
  if (params.c && getConcept(params.c)) openConcept(getConcept(params.c));
}

function openConcept(c) {
  const owner = 'concept:' + c.id;
  const shots = h('div', { class: 'thumbs' });
  const drawShots = async () => {
    const imgs = await db.imagesOf(owner);
    shots.replaceChildren(...imgs.map((i) => h('div', { class: 'thumb' },
      h('img', { src: blobUrl(i.blob), onclick: () => imageViewer(i.blob) }),
      h('button', { class: 'x', title: 'Remover', onclick: async () => {
        if (await confirmBox('Remover print', 'Remover este print da Biblioteca?', 'Remover', true)) { await db.del('images', i.id); drawShots(); }
      } }, '✕'))));
  };
  const add = async (f) => { await db.addImage(owner, await shrinkImage(f), 'biblioteca'); drawShots(); toast('Print guardado neste conceito.', 'ok'); };
  const onPaste = (e) => { const imgs = imagesFromPaste(e); if (imgs.length) { e.preventDefault(); imgs.forEach(add); } };
  document.addEventListener('paste', onPaste);
  drawShots();
  return modal({
    title: c.title,
    wide: true,
    onClose: () => document.removeEventListener('paste', onPaste),
    body: h('div', {},
      c.charts.map((f) => h('div', { class: 'edu-wrap', html: renderChart(f()) })),
      h('div', { class: 'lib-text', html: renderMarkdown(c.text) }),
      h('div', { class: 'lib-shots' },
        h('b', {}, 'Seus prints'),
        h('p', { class: 'hint' }, 'Guarde aqui exemplos reais seus (Ctrl+V ou escolher arquivo). Eles ficam só neste PC e entram no backup.'),
        h('button', { class: 'btn small', onclick: async () => { const f = await pickFile('image/*'); if (f) add(f); } }, '+ Adicionar print'),
        shots)),
    actions: [
      { label: 'Fechar' },
      { label: '✦ Aprofundar com o trader de IA', kind: 'primary', onClick: () => askMentorAboutConcept(c) },
    ],
  });
}
