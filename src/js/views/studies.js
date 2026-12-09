// Caderno de estudos: prints marcados, anotações e etiquetas.
import { h, modal, field, select, money, fmt, signClass, dateTime, toast, confirmBox, blobUrl, imageViewer, imagesFromPaste, shrinkImage, pickFile, dateOnly, toLocalInput, fromLocalInput } from '../ui.js';
import { studies, saveStudy, deleteStudy, tradesOfStudy, deleteTrade, enrichedTrades } from '../store.js';
import { stats } from '../calc.js';
import { askMentorAboutStudy, askMentorAboutReplay } from './mentor.js';
import { openTradeForm } from './tradeForm.js';
import * as db from '../db.js';
import { feedbackCallout } from './feedback.js';

const state = { tag: '', text: '' };

export async function render(root) {
  const list = await studies();
  const tags = [...new Set(list.flatMap((s) => s.tags || []))].sort();
  const head = h('div', { class: 'page-head' },
    h('div', {}, h('h1', {}, 'Estudos'), h('div', { class: 'sub' }, 'Seu caderno de marcações, conceitos e replays')),
    h('button', { class: 'btn primary', onclick: () => openStudyForm(null, () => render(root)) }, '+ Novo estudo'));
  const filters = h('div', { class: 'filters' },
    h('input', { type: 'search', placeholder: 'Buscar por título, ativo ou anotação...', value: state.text, style: { minWidth: '260px' }, oninput: (e) => { state.text = e.target.value; draw(); } }),
    h('div', { class: 'chips' },
      h('button', { class: 'btn small' + (state.tag ? ' ghost' : ' primary'), onclick: () => { state.tag = ''; render(root); } }, 'Todas'),
      tags.map((t) => h('button', { class: 'btn small' + (state.tag === t ? ' primary' : ' ghost'), onclick: () => { state.tag = t; render(root); } }, t))));
  const grid = h('div', { class: 'study-grid' });
  root.replaceChildren(head, filters, grid);

  const allTrades = await enrichedTrades();
  async function draw() {
    const q = state.text.toLowerCase();
    const shown = list.filter((s) => (!state.tag || (s.tags || []).includes(state.tag)) &&
      (!q || [s.title, s.asset, s.notes].join(' ').toLowerCase().includes(q)));
    if (!shown.length) {
      grid.replaceChildren(h('div', { class: 'empty', style: { gridColumn: '1 / -1' } },
        h('h3', {}, list.length ? 'Nada encontrado' : 'Nenhum estudo ainda'),
        h('p', {}, 'Cole um print marcado (Order Block, fases de Wyckoff, FVG...) e anote o que você viu.')));
      return;
    }
    const cards = [];
    for (const s of shown) {
      const imgs = await db.imagesOf(s.id);
      cards.push(h('div', { class: 'study', onclick: () => openStudyDetail(s, () => render(root)) },
        h('div', { class: 'cover' }, imgs[0] ? h('img', { src: blobUrl(imgs[0].blob), alt: '' }) : 'sem print'),
        h('div', { class: 'info' },
          h('b', {}, s.title || 'Sem título'),
          h('div', { class: 'muted' }, [s.asset, dateOnly(s.date || s.createdAt), imgs.length ? `${imgs.length} print${imgs.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')),
          replayLine(s, allTrades.filter((t) => t.studyId === s.id)),
          h('div', { class: 'tags' }, (s.tags || []).map((t) => h('span', { class: 'tag' }, t))))));
    }
    grid.replaceChildren(...cards);
  }
  draw();
}

export async function openStudyForm(existing, onSaved = () => {}) {
  const s = existing ? { ...existing } : { title: '', asset: await db.getSetting('lastAsset', ''), date: Date.now(), tags: [], notes: '', studyType: '', hadTrade: '' };
  const kept = existing ? await db.imagesOf(existing.id) : [];
  const removed = new Set();
  const added = [];
  const form = h('form', { onsubmit: (e) => e.preventDefault() },
    h('div', { class: 'form-grid' },
      h('div', { class: 'span-2' }, field('Título', h('input', { name: 'title', value: s.title, placeholder: 'Ex.: OB de demanda após captura de liquidez no WIN' }))),
      field('Ativo', h('input', { name: 'asset', value: s.asset || '' })),
      field('Data', h('input', { name: 'date', type: 'datetime-local', value: toLocalInput(s.date || s.createdAt) })),
      field('Tipo de estudo', select('studyType', STUDY_TYPES, s.studyType || '')),
      h('div', { class: 'replay-only' }, field('Teve entrada?', select('hadTrade', [['', '—'], ['sim', 'Sim, entrei'], ['nao', 'Não entrei']], s.hadTrade || ''))),
      h('div', { class: 'span-2 replay-only no-trade-only' }, field('Por que não entrou', h('input', { name: 'noTradeReason', value: s.noTradeReason || '', placeholder: 'Ex.: preço não chegou na zona; sem confirmação do setup...' }))),
      h('div', { class: 'span-4 replay-only yes-trade-only' }, h('p', { class: 'hint', style: { margin: 0 } }, 'Depois de salvar, registre cada entrada (preço, stop, saída). Elas entram nos números de "Estudos/backtest" do Início.')),
      h('div', { class: 'span-4' }, field('Etiquetas (separadas por vírgula)', h('input', { name: 'tags', value: (s.tags || []).join(', '), placeholder: 'SMC, Order Block, Wyckoff, Replay' }))),
      h('div', { class: 'span-4' }, field('Anotações', h('textarea', { name: 'notes', style: { minHeight: '120px' } }, s.notes || '')))),
    h('div', { style: { marginTop: '14px' } },
      h('b', {}, 'Prints'),
      h('div', { class: 'drop', style: { marginTop: '8px' }, onclick: async () => { const f = await pickFile('image/*'); if (f) add(f); } }, 'Cole com Ctrl+V ou clique para escolher'),
      h('div', { class: 'thumbs', id: 'sthumbs' })));

  // mostra os campos de replay só quando fazem sentido
  function syncReplay() {
    const el = form.elements;
    const isReplay = !!el.studyType.value && el.studyType.value !== 'marcacao';
    form.querySelectorAll('.replay-only').forEach((n) => { n.style.display = isReplay ? '' : 'none'; });
    if (isReplay) {
      form.querySelectorAll('.no-trade-only').forEach((n) => { n.style.display = el.hadTrade.value === 'nao' ? '' : 'none'; });
      form.querySelectorAll('.yes-trade-only').forEach((n) => { n.style.display = el.hadTrade.value === 'sim' ? '' : 'none'; });
    }
  }
  form.addEventListener('change', syncReplay);
  syncReplay();

  function drawThumbs() {
    const items = [
      ...kept.filter((i) => !removed.has(i.id)).map((i) => ({ blob: i.blob, rm: () => { removed.add(i.id); drawThumbs(); } })),
      ...added.map((b, idx) => ({ blob: b, rm: () => { added.splice(idx, 1); drawThumbs(); } })),
    ];
    form.querySelector('#sthumbs').replaceChildren(...items.map((it) => h('div', { class: 'thumb' },
      h('img', { src: blobUrl(it.blob), onclick: () => imageViewer(it.blob) }),
      h('button', { type: 'button', class: 'x', onclick: it.rm }, '✕'))));
  }
  async function add(file) { added.push(await shrinkImage(file)); drawThumbs(); }
  drawThumbs();
  const onPaste = (e) => { const imgs = imagesFromPaste(e); if (imgs.length) { e.preventDefault(); imgs.forEach(add); } };
  document.addEventListener('paste', onPaste);

  modal({
    title: existing ? 'Editar estudo' : 'Novo estudo',
    body: form, wide: true,
    onClose: () => document.removeEventListener('paste', onPaste),
    actions: [
      { label: 'Cancelar' },
      { label: 'Salvar estudo', kind: 'primary', onClick: async () => {
        const el = form.elements;
        if (!el.title.value.trim() && !added.length && !kept.length) { toast('Dê um título ou cole um print.', 'err'); return false; }
        const saved = await saveStudy({
          ...s,
          title: el.title.value.trim(),
          asset: el.asset.value.trim().toUpperCase(),
          date: fromLocalInput(el.date.value) || Date.now(),
          tags: el.tags.value.split(',').map((t) => t.trim()).filter(Boolean),
          notes: el.notes.value,
          studyType: el.studyType.value,
          hadTrade: el.studyType.value && el.studyType.value !== 'marcacao' ? el.hadTrade.value : '',
          noTradeReason: el.hadTrade.value === 'nao' ? el.noTradeReason.value.trim() : '',
        });
        for (const id of removed) await db.del('images', id);
        for (const b of added) await db.addImage(saved.id, b, 'estudo');
        toast('Estudo salvo.', 'ok');
        onSaved(saved);
        // replay com entrada e nenhuma registrada ainda: já abre a primeira
        if (saved.hadTrade === 'sim' && !(await tradesOfStudy(saved.id)).length) {
          setTimeout(() => addEntry(saved, () => onSaved(saved)), 0);
        }
        return true;
      } },
    ],
  });
}

const STUDY_TYPES = [['', 'Marcação / conceito'], ['replay', 'Replay'], ['backtest', 'Backtest']];
const typeLabel = (v) => (STUDY_TYPES.find(([k]) => k === v) || STUDY_TYPES[0])[1];
const isReplay = (s) => s.studyType === 'replay' || s.studyType === 'backtest';

function replayLine(s, entries) {
  if (!isReplay(s)) return null;
  const closed = entries.filter((t) => !t.open);
  const total = closed.reduce((a, t) => a + (t.netBRL || 0), 0);
  return h('div', { class: 'muted', style: { fontSize: '12.5px' } }, typeLabel(s.studyType), ' · ',
    s.hadTrade === 'nao' ? 'sem entrada' : entries.length ? [`${entries.length} entrada${entries.length > 1 ? 's' : ''} · `, h('span', { class: signClass(total) }, money(total))] : 'entradas a registrar');
}

// Registra uma entrada do replay como trade de estudo ligado a este estudo
function addEntry(s, onDone) {
  openTradeForm(null, onDone, { kind: 'estudo', studyId: s.id, entryAt: s.date || Date.now(), ...(s.asset ? { assetCode: s.asset } : {}) });
}

async function openStudyDetail(s, onChange) {
  const imgs = await db.imagesOf(s.id);
  const entries = isReplay(s) ? await tradesOfStudy(s.id) : [];
  const fbBox = await feedbackCallout('study', s.id);
  const reopen = () => { m.close(); onChange(); openStudyDetail(s, onChange); };
  let entriesBox = null;
  if (isReplay(s)) {
    const st = stats(entries.filter((t) => !t.open).map((t) => ({ net: t.netBRL, r: t.r, date: t.entryAt })));
    entriesBox = h('div', { class: 'panel', style: { margin: '0 0 12px', padding: '12px 14px' } },
      h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '8px' } },
        h('b', {}, `${typeLabel(s.studyType)}: `, s.hadTrade === 'nao' ? 'não entrei' : `${entries.length} entrada${entries.length === 1 ? '' : 's'}`),
        h('button', { class: 'btn small', onclick: () => addEntry(s, reopen) }, '+ Registrar entrada')),
      s.hadTrade === 'nao' && s.noTradeReason ? h('div', { class: 'note' }, h('b', {}, 'Por que não entrei: '), s.noTradeReason) : null,
      entries.length ? [
        h('div', { class: 'row', style: { gap: '18px', marginBottom: '8px', flexWrap: 'wrap' } },
          h('span', {}, 'Resultado: ', h('b', { class: signClass(st.total) }, money(st.total))),
          h('span', {}, 'Acerto: ', h('b', {}, st.winRate != null ? fmt(st.winRate * 100, 0) + '%' : '—')),
          h('span', {}, 'R médio: ', h('b', { class: signClass(st.avgR) }, st.avgR != null ? fmt(st.avgR, 2) + 'R' : '—'))),
        h('table', {}, h('tbody', {}, entries.map((t) => h('tr', { class: 'click', onclick: () => openTradeForm(t, reopen) },
          h('td', {}, dateTime(t.entryAt)),
          h('td', {}, h('span', { class: 'tag ' + (t.side === 'V' ? 'v' : 'c') }, t.side === 'V' ? 'Venda' : 'Compra'), ' ', t.assetCode),
          h('td', {}, t.setup || h('span', { class: 'muted' }, 'sem setup')),
          h('td', { class: 'num ' + signClass(t.net) }, t.open ? 'aberto' : money(t.net, t.currency)),
          h('td', { class: 'num ' + signClass(t.r) }, t.r != null ? fmt(t.r, 2) + 'R' : '—')))))] :
        s.hadTrade !== 'nao' ? h('p', { class: 'muted', style: { margin: 0 } }, 'Nenhuma entrada registrada ainda.') : null);
  }
  const m = modal({
    title: s.title || 'Estudo',
    wide: true,
    body: h('div', {},
      h('div', { class: 'row', style: { marginBottom: '12px' } },
        h('span', { class: 'muted' }, [s.asset, dateOnly(s.date || s.createdAt)].filter(Boolean).join(' · ')),
        (s.tags || []).map((t) => h('span', { class: 'tag' }, t))),
      fbBox,
      entriesBox,
      s.notes ? h('div', { class: 'note' }, s.notes) : null,
      h('div', { class: 'big-shots' }, imgs.map((i) => h('img', { src: blobUrl(i.blob), onclick: () => imageViewer(i.blob) })))),
    actions: [
      { label: 'Excluir', kind: 'danger', onClick: async () => {
        const extra = entries.length ? ` As ${entries.length} entrada(s) registradas nele também serão excluídas.` : '';
        if (!(await confirmBox('Excluir estudo', 'Excluir este estudo e os prints?' + extra + ' Não dá para desfazer.', 'Excluir', true))) return false;
        for (const t of entries) await deleteTrade(t.id);
        await deleteStudy(s.id); toast('Estudo excluído.'); onChange(); return true;
      } },
      { label: 'Editar', onClick: () => { setTimeout(() => openStudyForm(s, onChange), 0); } },
      { label: '✦ Perguntar ao Pavio', kind: 'primary', onClick: () => { if (isReplay(s)) askMentorAboutReplay(s, entries, imgs); else askMentorAboutStudy(s, imgs); } },
    ],
  });
  return m;
}
