// Dia sem operar: registrar por que ficou de fora, o que esperava e o que o preço fez.
// Ficar sem entrar também é operar.
import { h, modal, field, select, toast, confirmBox, blobUrl, imageViewer, imagesFromPaste, shrinkImage, pickFile } from '../ui.js';
import { saveNoTradeDay, deleteNoTradeDay } from '../store.js';
import { EMOTIONS } from '../assets.js';
import { askMentorAboutNoTrade } from './mentor.js';
import * as db from '../db.js';
import { feedbackCallout } from './feedback.js';

export const DECISIONS = [
  ['', '—'],
  ['certo', 'Ficar de fora foi correto'],
  ['perdi', 'Perdi uma oportunidade válida'],
  ['incerto', 'Ainda não sei'],
];
export const decisionLabel = (v) => (DECISIONS.find(([k]) => k === v) || [, '—'])[1];

export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const dayLabel = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
};

export async function openNoTradeForm(existing = null, onSaved = () => {}) {
  const d = existing ? { ...existing } : { date: todayKey(), assets: await db.getSetting('lastAsset', ''), reason: '', expected: '', happened: '', decision: '', emotion: '', lesson: '' };
  const kept = existing ? await db.imagesOf(existing.id) : [];
  const removed = new Set();
  const added = []; // { blob, moment }
  const ta = (name, value, ph) => h('textarea', { name, placeholder: ph }, value || '');
  const thumbs = h('div', { class: 'thumbs' });

  const form = h('form', { onsubmit: (e) => e.preventDefault() },
    h('div', { class: 'callout info', style: { marginTop: 0 } }, 'Ficar de fora também é operar. Registrar o porquê mostra se você está sendo seletivo ou perdendo boas oportunidades.'),
    h('div', { class: 'form-grid' },
      field('Dia', h('input', { name: 'date', type: 'date', value: d.date, required: true })),
      field('Ativo(s) que acompanhou', h('input', { name: 'assets', value: d.assets || '', placeholder: 'WIN, WDO, EURUSD...' })),
      field('Ficar de fora foi...', select('decision', DECISIONS, d.decision)),
      field('Como estava', select('emotion', EMOTIONS, d.emotion)),
      h('div', { class: 'span-4' }, field('Por que não entrei', ta('reason', d.reason, 'Ex.: o preço não chegou na minha zona; notícia de 3 estrelas às 10h30; mercado lateral sem setup do plano...'))),
      h('div', { class: 'span-4' }, field('O que eu esperava que o preço fizesse', ta('expected', d.expected, 'Ex.: esperava um reteste do Order Block em 120.000 para comprar.'))),
      h('div', { class: 'span-4' }, field('O que o preço fez', ta('happened', d.happened, 'Ex.: não voltou na zona e subiu direto; ou voltou e rompeu para baixo.'))),
      h('div', { class: 'span-4' }, field('O que aprendi', ta('lesson', d.lesson, 'O que manter, o que ajustar no plano.')))),
    h('div', { style: { marginTop: '14px' } },
      h('b', {}, 'Print com a sua marcação'),
      h('div', { class: 'drop', style: { marginTop: '8px' }, onclick: async () => { const f = await pickFile('image/*'); if (f) add(f); } }, 'Cole com Ctrl+V ou clique para escolher'),
      thumbs));

  function drawThumbs() {
    const items = [
      ...kept.filter((i) => !removed.has(i.id)).map((i) => ({ blob: i.blob, rm: () => { removed.add(i.id); drawThumbs(); } })),
      ...added.map((a, idx) => ({ blob: a.blob, rm: () => { added.splice(idx, 1); drawThumbs(); } })),
    ];
    thumbs.replaceChildren(...items.map((it) => h('div', { class: 'thumb' },
      h('img', { src: blobUrl(it.blob), onclick: () => imageViewer(it.blob) }),
      h('button', { type: 'button', class: 'x', title: 'Remover', onclick: it.rm }, '✕'))));
  }
  async function add(file) { added.push({ blob: await shrinkImage(file), moment: 'marcacao' }); drawThumbs(); }
  drawThumbs();
  const onPaste = (e) => { const imgs = imagesFromPaste(e); if (imgs.length) { e.preventDefault(); imgs.forEach(add); } };
  document.addEventListener('paste', onPaste);

  modal({
    title: existing ? 'Editar dia sem operar' : 'Dia sem operar',
    body: form,
    wide: true,
    onClose: () => document.removeEventListener('paste', onPaste),
    actions: [
      { label: 'Cancelar' },
      { label: 'Salvar dia', kind: 'primary', onClick: async () => {
        const el = form.elements;
        if (!el.date.value) { toast('Informe o dia.', 'err'); return false; }
        if (!el.reason.value.trim()) { toast('Conte por que não entrou.', 'err'); return false; }
        const saved = await saveNoTradeDay({
          ...d,
          date: el.date.value,
          assets: el.assets.value.trim().toUpperCase(),
          decision: el.decision.value,
          emotion: el.emotion.value,
          reason: el.reason.value.trim(),
          expected: el.expected.value.trim(),
          happened: el.happened.value.trim(),
          lesson: el.lesson.value.trim(),
        });
        for (const id of removed) await db.del('images', id);
        for (const a of added) await db.addImage(saved.id, a.blob, a.moment);
        toast('Dia sem operar registrado.', 'ok');
        onSaved(saved);
        return true;
      } },
    ],
  });
}

export async function openNoTradeDetail(d, onChange = () => {}) {
  const imgs = await db.imagesOf(d.id);
  const fbBox = await feedbackCallout('day', d.id);
  const block = (title, text) => (text ? [h('b', {}, title), h('div', { class: 'note' }, text)] : null);
  modal({
    title: `Sem operar · ${dayLabel(d.date)}`,
    wide: true,
    body: h('div', {},
      h('div', { class: 'row', style: { marginBottom: '12px', flexWrap: 'wrap' } },
        d.assets ? h('span', { class: 'tag' }, d.assets) : null,
        d.decision ? h('span', { class: 'tag' + (d.decision === 'certo' ? ' c' : d.decision === 'perdi' ? ' v' : '') }, decisionLabel(d.decision)) : null,
        d.emotion ? h('span', { class: 'tag' }, d.emotion) : null),
      fbBox,
      block('Por que não entrei', d.reason),
      block('O que eu esperava que o preço fizesse', d.expected),
      block('O que o preço fez', d.happened),
      block('O que aprendi', d.lesson),
      imgs.length ? h('div', { class: 'big-shots' }, h('b', { style: { display: 'block', margin: '8px 0' } }, 'Print'), imgs.map((i) => h('img', { src: blobUrl(i.blob), onclick: () => imageViewer(i.blob) }))) : h('p', { class: 'muted' }, 'Sem print.')),
    actions: [
      { label: 'Excluir', kind: 'danger', onClick: async () => {
        if (!(await confirmBox('Excluir dia', 'Excluir este registro e os prints? Não dá para desfazer.', 'Excluir', true))) return false;
        await deleteNoTradeDay(d.id); toast('Registro excluído.'); onChange(); return true;
      } },
      { label: 'Editar', onClick: () => { setTimeout(() => openNoTradeForm(d, onChange), 0); } },
      { label: '✦ Perguntar ao Pavio', kind: 'primary', onClick: () => askMentorAboutNoTrade(d, imgs) },
    ],
  });
}
