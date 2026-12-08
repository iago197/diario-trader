// Biblioteca: conceitos com explicação e gráfico-exemplo prontos (não gasta IA).
import { h, modal, renderMarkdown } from '../ui.js';
import { CONCEPTS, getConcept } from '../library.js';
import { renderChart } from '../chartsvg.js';
import { askMentorAboutConcept } from './mentor.js';

let query = '';

export async function render(root, params = {}) {
  const grid = h('div', { class: 'study-grid' });
  const draw = () => {
    const q = query.toLowerCase();
    const list = CONCEPTS.filter((c) => !q || [c.title, c.tags.join(' '), c.text].join(' ').toLowerCase().includes(q));
    grid.replaceChildren(...list.map((c) => h('div', { class: 'study', onclick: () => openConcept(c) },
      h('div', { class: 'cover lib-cover', html: c.charts[0] ? renderChart(c.charts[0](), { width: 520, height: 260 }) : '<span class="lib-icon">∑</span>' }),
      h('div', { class: 'info' }, h('b', {}, c.title), h('div', { class: 'tags' }, c.tags.map((t) => h('span', { class: 'tag' }, t)))))));
  };
  root.replaceChildren(
    h('div', { class: 'page-head' },
      h('div', {}, h('h1', {}, 'Biblioteca'), h('div', { class: 'sub' }, 'Conceitos com explicação e exemplo prontos. Funciona sem internet e sem gastar IA.'))),
    h('div', { class: 'filters' }, h('input', { type: 'search', placeholder: 'Buscar conceito...', value: query, style: { minWidth: '260px' }, oninput: (e) => { query = e.target.value; draw(); } })),
    grid);
  draw();
  if (params.c && getConcept(params.c)) openConcept(getConcept(params.c));
}

function openConcept(c) {
  const m = modal({
    title: c.title,
    wide: true,
    body: h('div', {},
      c.charts.map((f) => h('div', { class: 'edu-wrap', html: renderChart(f()) })),
      h('div', { class: 'lib-text', html: renderMarkdown(c.text) })),
    actions: [
      { label: 'Fechar' },
      { label: '✦ Aprofundar com o trader de IA', kind: 'primary', onClick: () => askMentorAboutConcept(c) },
    ],
  });
  return m;
}
