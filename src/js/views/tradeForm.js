// Janela de registro/edição de trade. Regra de ouro: os campos essenciais primeiro, o resto em "Mais detalhes".
import { h, modal, field, select, toast, toLocalInput, fromLocalInput, money, fmt, signClass, imagesFromPaste, shrinkImage, blobUrl, imageViewer, pickFile } from '../ui.js';
import { loadCatalog, assetOrDefault, MARKETS, WYCKOFF_PHASES, TRENDS, SESSIONS, EMOTIONS, NO_ERROR, saveErrorTags } from '../assets.js';
import { tradeResult } from '../calc.js';
import { saveTrade, enrichedTrades, enrich, usdRate } from '../store.js';
import { getPlan, todayStatus, checkTrade, positionSize } from '../plan.js';
import { openNoTradeForm } from './noTrade.js';
import * as db from '../db.js';

export async function openTradeForm(existing = null, onSaved = () => {}, preset = {}) {
  const catalog = await loadCatalog();
  const lastAsset = await db.getSetting('lastAsset', 'WIN');
  const plan = await getPlan();
  const rate = await usdRate();
  const allTrades = await enrichedTrades();
  const status = plan.active ? todayStatus(allTrades, plan) : null;
  const t = existing ? { ...existing } : {
    kind: 'real', side: 'C', assetCode: lastAsset, setup: '',
    entryAt: Date.now(), qty: 1, rating: 0, followedPlan: '', respectedStop: '',
    ...preset,
  };
  let modalRef = null;
  // Etiquetas de erro: várias podem ser marcadas; "Operado sem erro" exclui as outras
  let errors = [...(t.errors || [])];
  const errorChips = h('div', { class: 'chips err-chips' });
  const newTag = h('input', { placeholder: 'Nova etiqueta', style: { width: '170px' } });
  function drawErrors() {
    const tags = [NO_ERROR, ...catalog.errorTags, ...errors.filter((e) => e !== NO_ERROR && !catalog.errorTags.includes(e))];
    errorChips.replaceChildren(...tags.map((tag) => h('button', {
      type: 'button',
      class: 'tagchip' + (errors.includes(tag) ? ' on' : '') + (tag === NO_ERROR ? ' ok' : ''),
      onclick: () => {
        if (tag === NO_ERROR) errors = errors.includes(NO_ERROR) ? [] : [NO_ERROR];
        else errors = errors.includes(tag) ? errors.filter((e) => e !== tag) : [...errors.filter((e) => e !== NO_ERROR), tag];
        drawErrors();
      },
    }, tag === NO_ERROR ? '✓ ' + tag : tag)));
  }
  const addTag = async () => {
    const v = newTag.value.trim();
    if (!v) return;
    if (!catalog.errorTags.includes(v) && v !== NO_ERROR) await saveErrorTags([...catalog.errorTags, v]);
    errors = [...errors.filter((e) => e !== NO_ERROR && e !== v), v];
    newTag.value = '';
    drawErrors();
  };
  newTag.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } });
  const errorBox = h('div', { class: 'err-box' },
    h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '6px' } },
      h('b', {}, 'Erros na operação'), h('span', { class: 'hint' }, 'marque todos que aconteceram, ou "Operado sem erro"')),
    errorChips,
    h('div', { class: 'row', style: { marginTop: '8px' } }, newTag, h('button', { type: 'button', class: 'btn small', onclick: addTag }, '+ Adicionar etiqueta')));
  drawErrors();
  let side = t.side || 'C';
  let kind = t.kind || 'real';
  let rating = t.rating || 0;

  // imagens existentes e novas
  const keptImages = existing ? await db.imagesOf(existing.id) : [];
  const removed = new Set();
  const added = []; // { blob, moment }

  const inp = (name, type = 'text', value = '', extra = {}) =>
    h('input', { name, type, value: value ?? '', autocomplete: 'off', ...extra });

  const assetList = h('datalist', { id: 'asset-list' }, catalog.assets.map((a) => h('option', { value: a.code }, a.name)));
  // Setup: lista para escolher (vem vazia), com opção de criar um novo
  const setupOptions = [...catalog.setups];
  if (t.setup && !setupOptions.includes(t.setup)) setupOptions.unshift(t.setup);
  const setupNew = h('input', { name: 'setupNew', type: 'text', placeholder: 'Nome do novo setup', autocomplete: 'off', style: { display: 'none', marginTop: '6px' } });
  const setupSel = h('select', { name: 'setupSel', onchange: () => {
    const isNew = setupSel.value === '__novo';
    setupNew.style.display = isNew ? '' : 'none';
    if (isNew) setupNew.focus();
  } },
  h('option', { value: '', selected: !t.setup }, 'Selecione o setup...'),
  setupOptions.map((o) => h('option', { value: o, selected: o === t.setup }, o)),
  h('option', { value: '__novo' }, '+ Novo setup...'));
  const setupBox = h('div', {}, setupSel, setupNew);

  const kindSeg = h('div', { class: 'seg' },
    h('button', { type: 'button', class: kind === 'real' ? 'on' : '', onclick: () => setKind('real') }, 'Trade real'),
    h('button', { type: 'button', class: kind === 'estudo' ? 'on' : '', onclick: () => setKind('estudo') }, 'Estudo / backtest'));
  function setKind(k) {
    kind = k;
    kindSeg.children[0].className = k === 'real' ? 'on' : '';
    kindSeg.children[1].className = k === 'estudo' ? 'on' : '';
  }

  const sideBox = h('div', { class: 'side-toggle' },
    h('button', { type: 'button', class: 'c' + (side === 'C' ? ' on' : ''), onclick: () => setSide('C') }, 'Compra'),
    h('button', { type: 'button', class: 'v' + (side === 'V' ? ' on' : ''), onclick: () => setSide('V') }, 'Venda'));
  function setSide(s) {
    side = s;
    sideBox.children[0].className = 'c' + (s === 'C' ? ' on' : '');
    sideBox.children[1].className = 'v' + (s === 'V' ? ' on' : '');
    updatePreview();
  }

  const starBox = h('div', { class: 'stars' });
  function drawStars() {
    starBox.replaceChildren(...[1, 2, 3, 4, 5].map((n) => h('button', {
      type: 'button', class: n <= rating ? 'on' : '', title: `Execução nota ${n}`,
      onclick: () => { rating = rating === n ? 0 : n; drawStars(); },
    }, '★')));
  }
  drawStars();

  const form = h('form', { class: 'trade-form', onsubmit: (e) => e.preventDefault() },
    assetList,
    !existing && status && status.level !== 'ok' ? h('div', { class: 'callout ' + (status.level === 'stop' ? 'danger' : ''), style: { marginTop: 0 } },
      h('b', {}, 'Plano de trading: '), status.message, ` Resultado de hoje: ${money(status.result)} · ${status.count} trade(s).`) : null,
    h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '14px' } },
      h('div', { class: 'row' }, kindSeg,
        !existing ? h('button', { type: 'button', class: 'btn small ghost', title: 'Registrar o dia sem entradas, com o porquê', onclick: () => { modalRef?.close(); openNoTradeForm(null, onSaved); } }, 'Não operei hoje') : null),
      h('span', { class: 'hint' }, 'Dica: Ctrl+V cola o print direto aqui')),
    plan.active && plan.rules.trim() ? h('details', { class: 'more', open: !existing, style: { marginTop: 0, borderTop: 'none', paddingTop: 0, marginBottom: '12px' } },
      h('summary', {}, 'Checklist do meu plano'),
      h('div', { class: 'checks', id: 'rules-box' }, plan.rules.split('\n').map((r) => r.trim()).filter(Boolean).map((r, i) =>
        h('label', { style: { display: 'flex' } }, h('input', { type: 'checkbox', name: 'rule', value: i, checked: existing?.checklist?.items?.includes(i) }), r)))) : null,
    h('div', { class: 'form-grid' },
      field('Ativo', inp('assetCode', 'text', t.assetCode, { list: 'asset-list', required: true, placeholder: 'WIN, WDO, ES, EURUSD...' })),
      field('Lado', sideBox),
      field('Quantidade', inp('qty', 'number', t.qty, { step: 'any', min: '0' }), 'Contratos, lotes ou moedas'),
      field('Mercado', select('market', [['', 'Automático'], ...MARKETS], t.market || '')),
      field('Entrada (data e hora)', inp('entryAt', 'datetime-local', toLocalInput(t.entryAt))),
      field('Preço de entrada', inp('entryPrice', 'number', t.entryPrice, { step: 'any' })),
      field('Stop planejado', inp('stop', 'number', t.stop, { step: 'any' }), 'Usado para calcular o R'),
      field('Alvo planejado', inp('target', 'number', t.target, { step: 'any' })),
      field('Saída (data e hora)', inp('exitAt', 'datetime-local', toLocalInput(t.exitAt))),
      field('Preço de saída', inp('exitPrice', 'number', t.exitPrice, { step: 'any' }), 'Deixe vazio se o trade ainda está aberto'),
      field('Custos (corretagem + taxas)', inp('costs', 'number', t.costs, { step: 'any', min: '0' })),
      field('Setup', setupBox),
    ),
    h('div', { class: 'preview', id: 'preview' }),
    errorBox,
    h('details', { class: 'more', open: !!existing },
      h('summary', {}, 'Mais detalhes: contexto, emoções e plano'),
      h('div', { class: 'form-grid' },
        field('Tendência no tempo maior', select('trend', TRENDS, t.trend)),
        field('Fase de Wyckoff', select('wyckoff', WYCKOFF_PHASES, t.wyckoff)),
        field('Sessão', select('session', SESSIONS, t.session)),
        field('Tempo gráfico', inp('timeframe', 'text', t.timeframe, { placeholder: '1 min, 5 min, 60 min...' })),
        field('Emoção antes', select('emotionBefore', EMOTIONS, t.emotionBefore)),
        field('Emoção depois', select('emotionAfter', EMOTIONS, t.emotionAfter)),
        field('Seguiu o plano?', select('followedPlan', [['', '—'], ['sim', 'Sim'], ['nao', 'Não']], t.followedPlan)),
        field('Respeitou o stop?', select('respectedStop', [['', '—'], ['sim', 'Sim'], ['nao', 'Não']], t.respectedStop)),
        field('Nota da execução', starBox),
        h('div', { class: 'span-3', style: { gridColumn: 'span 3' } },
          field('Notícia ou evento no dia', inp('news', 'text', t.news, { placeholder: 'Payroll, Copom, CPI...' }))),
        h('div', { class: 'span-4' }, field('Por que entrei (motivo e contexto)', h('textarea', { name: 'notes' }, t.notes || ''))),
        h('div', { class: 'span-4' }, field('O que aprendi / o que repetir ou evitar', h('textarea', { name: 'lesson' }, t.lesson || ''))),
      ),
    ),
    h('div', { style: { marginTop: '16px' } },
      h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '8px' } },
        h('b', {}, 'Prints'),
        h('label', { class: 'hint' }, 'Próximo print é do momento: ',
          select('shotMoment', [['antes', 'Antes / entrada'], ['depois', 'Depois / saída']], existing ? 'depois' : 'antes'))),
      h('div', { class: 'drop', id: 'drop', onclick: async () => {
        const f = await pickFile('image/*');
        if (f) addImage(f);
      } }, 'Cole com Ctrl+V, arraste a imagem aqui ou clique para escolher'),
      h('div', { class: 'thumbs', id: 'thumbs' }),
    ),
  );

  const val = (name) => form.elements[name]?.value ?? '';

  function current() {
    return {
      ...t,
      kind, side, rating,
      assetCode: val('assetCode').trim().toUpperCase(),
      market: val('market'),
      qty: val('qty') === '' ? '' : Number(val('qty')),
      entryAt: fromLocalInput(val('entryAt')) || Date.now(),
      entryPrice: val('entryPrice') === '' ? '' : Number(val('entryPrice')),
      stop: val('stop') === '' ? '' : Number(val('stop')),
      target: val('target') === '' ? '' : Number(val('target')),
      exitAt: fromLocalInput(val('exitAt')),
      exitPrice: val('exitPrice') === '' ? '' : Number(val('exitPrice')),
      costs: val('costs') === '' ? 0 : Number(val('costs')),
      setup: (val('setupSel') === '__novo' ? val('setupNew') : val('setupSel')).trim(),
      trend: val('trend'), wyckoff: val('wyckoff'), session: val('session'), timeframe: val('timeframe').trim(),
      emotionBefore: val('emotionBefore'), emotionAfter: val('emotionAfter'),
      followedPlan: val('followedPlan'), respectedStop: val('respectedStop'), errors,
      news: val('news').trim(), notes: val('notes'), lesson: val('lesson'),
      checklist: form.querySelector('#rules-box') ? { items: [...form.querySelectorAll('input[name=rule]:checked')].map((i) => Number(i.value)), total: form.querySelectorAll('input[name=rule]').length } : t.checklist,
    };
  }

  function updatePreview() {
    const c = current();
    const asset = assetOrDefault(catalog, c.assetCode);
    // valor manual do Profit só vale se os preços não mudaram
    if (existing && existing.grossOverride != null && (c.entryPrice !== existing.entryPrice || c.exitPrice !== existing.exitPrice || c.qty !== existing.qty || c.side !== existing.side)) {
      c.grossOverride = null;
    }
    const r = tradeResult(c, asset);
    const box = form.querySelector('#preview');
    const known = catalog.assets.some((a) => a.code === asset.code);
    box.replaceChildren(
      h('div', {}, h('span', {}, 'Ativo'), h('b', {}, asset.code), h('small', { class: 'muted' }, known ? ` · ${fmt(asset.pointValue, 5)} ${asset.currency}/ponto` : ' · não cadastrado (1 ponto = 1,00)')),
      h('div', {}, h('span', {}, 'Pontos'), h('b', { class: signClass(r.points) }, r.open ? 'aberto' : fmt(r.points, 5))),
      h('div', {}, h('span', {}, 'Resultado líquido'), h('b', { class: signClass(r.net) }, r.open ? '—' : money(r.net, asset.currency))),
      h('div', {}, h('span', {}, 'Risco planejado'), h('b', {}, r.risk ? money(r.risk, asset.currency) : '—')),
      h('div', {}, h('span', {}, 'Resultado em R'), h('b', { class: signClass(r.r) }, r.r != null ? fmt(r.r, 2) + 'R' : '—')),
      sizeCell(c, asset, r),
    );
  }

  // Calculadora integrada: quantidade pelo risco do plano
  function sizeCell(c, asset, r) {
    if (!plan.riskPerTrade || c.stop === '' || c.entryPrice === '') return h('div', {}, h('span', {}, 'Quantidade pelo risco'), h('b', { class: 'muted' }, 'preencha o stop'));
    const ps = positionSize({ riskBRL: plan.riskPerTrade, entry: c.entryPrice, stop: c.stop, pointValue: asset.pointValue, currency: asset.currency, usdRate: rate, fractional: ['Forex', 'Cripto'].includes(asset.market) });
    if (!ps) return h('div');
    const riskBRL = r.risk != null ? (asset.currency === 'USD' ? r.risk * rate : r.risk) : null;
    const over = plan.active && riskBRL != null && riskBRL > plan.riskPerTrade * 1.05;
    return h('div', {},
      h('span', {}, `Quantidade p/ risco de ${money(plan.riskPerTrade)}`),
      h('b', { class: over ? 'neg' : '' }, fmt(ps.qty, 2)),
      ps.qty > 0 && Number(c.qty) !== ps.qty ? h('button', { type: 'button', class: 'btn small', style: { marginLeft: '8px', padding: '2px 8px' }, onclick: () => { form.elements.qty.value = ps.qty; updatePreview(); } }, 'Usar') : null,
      ps.qty === 0 ? h('small', { class: 'neg', style: { display: 'block' } }, 'stop largo demais: nem 1 contrato cabe no risco') : null,
      over ? h('small', { class: 'neg', style: { display: 'block' } }, 'risco acima do plano') : null);
  }
  form.addEventListener('input', updatePreview);
  form.addEventListener('change', updatePreview);
  updatePreview();

  function drawThumbs() {
    const box = form.querySelector('#thumbs');
    const items = [
      ...keptImages.filter((i) => !removed.has(i.id)).map((i) => ({ blob: i.blob, moment: i.moment, remove: () => { removed.add(i.id); drawThumbs(); } })),
      ...added.map((a, idx) => ({ blob: a.blob, moment: a.moment, remove: () => { added.splice(idx, 1); drawThumbs(); } })),
    ];
    box.replaceChildren(...items.map((it) => h('div', { class: 'thumb' },
      h('img', { src: blobUrl(it.blob), onclick: () => imageViewer(it.blob) }),
      h('span', { class: 'm' }, it.moment === 'depois' ? 'depois' : 'antes'),
      h('button', { type: 'button', class: 'x', title: 'Remover', onclick: it.remove }, '✕'))));
  }

  async function addImage(file) {
    const blob = await shrinkImage(file);
    const moment = form.elements.shotMoment.value;
    added.push({ blob, moment });
    if (moment === 'antes') form.elements.shotMoment.value = 'depois';
    drawThumbs();
  }
  drawThumbs();

  const onPaste = (e) => {
    const imgs = imagesFromPaste(e);
    if (imgs.length) { e.preventDefault(); imgs.forEach(addImage); }
  };
  document.addEventListener('paste', onPaste);
  const drop = form.querySelector('#drop');
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault(); drop.classList.remove('over');
    [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')).forEach(addImage);
  });

  async function save() {
    const c = current();
    if (!c.assetCode) { toast('Informe o ativo.', 'err'); return false; }
    if (!c.qty || c.qty <= 0) { toast('Informe a quantidade.', 'err'); return false; }
    if (c.entryPrice === '' || !isFinite(c.entryPrice)) { toast('Informe o preço de entrada.', 'err'); return false; }
    if (existing && existing.grossOverride != null && (c.entryPrice !== existing.entryPrice || c.exitPrice !== existing.exitPrice || c.qty !== existing.qty || c.side !== existing.side)) {
      c.grossOverride = null; // preços mudaram: passa a calcular pelo valor do ponto
    }
    if (c.exitPrice !== '' && !c.exitAt) c.exitAt = c.entryAt;
    let saved = await saveTrade(c);
    const violations = checkTrade(enrich(saved, catalog, rate), plan, allTrades, rate);
    if (violations.length || (saved.violations && saved.violations.length)) {
      // fora do plano é sempre "não seguiu o plano", mesmo que o campo diga outra coisa
      saved = await saveTrade({ ...saved, violations, followedPlan: violations.length ? 'nao' : saved.followedPlan });
    }
    if (violations.length) toast('Fora do plano: ' + violations.join('; ') + '. Registrado como "Não seguiu o plano".', 'err');
    for (const id of removed) await db.del('images', id);
    for (const a of added) await db.addImage(saved.id, a.blob, a.moment);
    await db.setSetting('lastAsset', saved.assetCode);
    toast(existing ? 'Trade atualizado.' : 'Trade registrado.', 'ok');
    onSaved(saved);
    return true;
  }

  modalRef = modal({
    title: existing ? `Editar trade · ${existing.assetCode}` : 'Novo trade',
    body: form,
    wide: true,
    actions: [
      { label: 'Cancelar' },
      { label: existing ? 'Salvar alterações' : 'Registrar trade', kind: 'primary', onClick: save },
    ],
    onClose: () => document.removeEventListener('paste', onPaste),
  });
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save().then((ok) => ok && document.querySelector('.overlay:last-of-type .icon-btn')?.click()); }
  });
}
