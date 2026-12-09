// Lista de trades com filtros e painel de detalhe.
import { h, money, fmt, signClass, dateTime, confirmBox, toast, blobUrl, imageViewer, select } from '../ui.js';
import { enrichedTrades, filterTrades, deleteTrade, periodRange, usdRate, noTradeDays } from '../store.js';
import { openNoTradeForm, openNoTradeDetail, decisionLabel, dayLabel } from './noTrade.js';
import { stats } from '../calc.js';
import { MARKETS, NO_ERROR, loadCatalog } from '../assets.js';
import { openTradeForm } from './tradeForm.js';
import { askMentorAboutTrade } from './mentor.js';
import * as db from '../db.js';
import { feedbackCallout } from './feedback.js';

const state = { kind: 'all', market: '', asset: '', setup: '', result: '', plan: '', error: '', period: 'all', text: '' };

export async function render(root, params = {}) {
  if (params.setup !== undefined) state.setup = params.setup;
  if (params.error !== undefined) state.error = params.error;
  const all = await enrichedTrades();
  const days = await noTradeDays();
  const catalog = await loadCatalog();
  const assets = [...new Set(all.map((t) => t.assetBase))].sort();
  const setups = [...new Set(all.map((t) => t.setup).filter(Boolean))].sort();

  const head = h('div', { class: 'page-head' },
    h('div', {}, h('h1', {}, 'Trades'), h('div', { class: 'sub' }, `${all.length} ${all.length === 1 ? 'registro' : 'registros'} no total`)),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => exportCSV() }, 'Exportar CSV'),
      h('button', { class: 'btn', onclick: () => openNoTradeForm(null, () => render(root)) }, 'Dia sem operar'),
      h('button', { class: 'btn primary', onclick: () => openTradeForm(null, () => render(root)) }, '+ Novo trade')));

  const onF = (key) => (e) => { state[key] = e.target.value; draw(); };
  const filters = h('div', { class: 'filters' },
    h('input', { type: 'search', placeholder: 'Buscar ativo, setup, anotação...', value: state.text, oninput: onF('text'), style: { minWidth: '220px' } }),
    labeled(select('period', [['all', 'Todo o período'], ['today', 'Hoje'], ['week', 'Esta semana'], ['month', 'Este mês'], ['30d', 'Últimos 30 dias'], ['90d', 'Últimos 90 dias'], ['year', 'Este ano']], state.period), onF('period')),
    labeled(select('kind', [['all', 'Reais e estudos'], ['real', 'Só reais'], ['estudo', 'Só estudos/backtest'], ['semop', 'Só dias sem operar']], state.kind), onF('kind')),
    labeled(select('market', [['', 'Todos os mercados'], ...MARKETS], state.market), onF('market')),
    labeled(select('asset', [['', 'Todos os ativos'], ...assets], state.asset), onF('asset')),
    labeled(select('setup', [['', 'Todos os setups'], ...setups], state.setup), onF('setup')),
    labeled(select('result', [['', 'Ganhos e perdas'], ['win', 'Só ganhos'], ['loss', 'Só perdas']], state.result), onF('result')),
    labeled(select('plan', [['', 'Plano: todos'], ['yes', 'Dentro do plano'], ['no', 'Fora do plano']], state.plan), onF('plan')),
    labeled(select('error', [['', 'Erros: todos'], ['__any', 'Com algum erro'], ['Operado sem erro', 'Operado sem erro'], ['__none', 'Sem etiqueta'], ...catalog.errorTags.map((e) => [e, e])], state.error), onF('error')),
    h('button', { class: 'btn ghost small', onclick: () => { Object.assign(state, { kind: 'all', market: '', asset: '', setup: '', result: '', plan: '', error: '', period: 'all', text: '' }); render(root); } }, 'Limpar filtros'));

  const summary = h('div', { class: 'cards' });
  const tableBox = h('div', { class: 'table-wrap' });
  const daysBox = h('div');
  root.replaceChildren(head, filters, summary, tableBox, daysBox);

  let visible = [];
  function draw() {
    visible = state.kind === 'semop' ? [] : filterTrades(all, { ...state, ...periodRange(state.period) });
    const days = drawDays();
    if (state.kind === 'semop') {
      summary.replaceChildren(card('Dias sem operar', days, 'no período e na busca escolhidos'));
      tableBox.replaceChildren(days ? '' : h('div', { class: 'empty' }, h('h3', {}, 'Nenhum dia sem operar'), h('p', {}, 'Registre pelo botão "Dia sem operar".')));
      tableBox.style.display = days ? 'none' : '';
      return;
    }
    tableBox.style.display = '';
    const s = stats(visible.filter((t) => !t.open).map((t) => ({ net: t.netBRL, r: t.r, date: t.entryAt })));
    summary.replaceChildren(
      card('Trades', s.n, `${s.wins} ganhos · ${s.losses} perdas`),
      card('Resultado', money(s.total), 'em R$ (USD convertido)', signClass(s.total)),
      card('Taxa de acerto', s.winRate != null ? fmt(s.winRate * 100, 1) + '%' : '—'),
      card('Payoff', s.payoff != null ? fmt(s.payoff, 2) : '—', 'ganho médio ÷ perda média'),
    );
    if (!visible.length) {
      tableBox.replaceChildren(h('div', { class: 'empty' },
        h('h3', {}, all.length ? 'Nenhum trade com esses filtros' : 'Nenhum trade registrado ainda'),
        h('p', {}, all.length ? 'Mude ou limpe os filtros.' : 'Registre o primeiro trade ou importe o histórico do Profit em Configurações.')));
      return;
    }
    tableBox.replaceChildren(h('table', {},
      h('thead', {}, h('tr', {},
        ['Data', 'Ativo', 'Lado', 'Qtd', 'Entrada', 'Saída', 'Pontos', 'Resultado', 'R', 'Setup', 'Plano', ''].map((c, i) =>
          h('th', { class: [3, 4, 5, 6, 7, 8].includes(i) ? 'num' : '' }, c)))),
      h('tbody', {}, visible.slice(0, 1500).map((t) => h('tr', { class: 'click', onclick: () => openDetail(t, () => render(root)) },
        h('td', {}, dateTime(t.entryAt)),
        h('td', {}, h('b', {}, t.assetCode), t.kind === 'estudo' ? h('span', { class: 'tag study', style: { marginLeft: '6px' } }, 'estudo') : null),
        h('td', {}, h('span', { class: 'tag ' + (t.side === 'V' ? 'v' : 'c') }, t.side === 'V' ? 'Venda' : 'Compra')),
        h('td', { class: 'num' }, fmt(t.qty, 4)),
        h('td', { class: 'num' }, fmt(t.entryPrice, 5)),
        h('td', { class: 'num' }, t.open ? h('span', { class: 'muted' }, 'aberto') : fmt(t.exitPrice, 5)),
        h('td', { class: 'num ' + signClass(t.points) }, t.open ? '—' : fmt(t.points, 5)),
        h('td', { class: 'num ' + signClass(t.net) }, t.open ? '—' : money(t.net, t.currency)),
        h('td', { class: 'num ' + signClass(t.r) }, t.r != null ? fmt(t.r, 2) : '—'),
        h('td', {}, t.setup || h('span', { class: 'muted' }, '—')),
        h('td', {}, t.violations?.length ? h('span', { class: 'neg', title: t.violations.join('\n') }, '⚠ ' + t.violations.length) : t.followedPlan === 'sim' ? '✓' : t.followedPlan === 'nao' ? h('span', { class: 'neg' }, '✗') : ''),
        h('td', {}, t.source === 'profit' ? h('span', { class: 'tag', title: 'Importado do Profit' }, 'Profit') : ''),
      ))),
    ));
  }

  // Dias sem operar (só entram com filtros que fazem sentido para eles: período, busca e ativo)
  function drawDays() {
    const { from, to } = periodRange(state.period);
    const q = state.text.toLowerCase();
    const shown = state.kind === 'estudo' || state.result || state.setup || state.plan || state.error || state.market ? [] : days.filter((d) => {
      const [y, m, dd] = d.date.split('-').map(Number);
      const ms = new Date(y, m - 1, dd).getTime();
      if (from && ms < new Date(from).setHours(0, 0, 0, 0)) return false;
      if (to && ms > to) return false;
      if (state.asset && !String(d.assets || '').includes(state.asset)) return false;
      if (q && ![d.assets, d.reason, d.expected, d.happened, d.lesson].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
    if (!shown.length) { daysBox.replaceChildren(); return 0; }
    daysBox.replaceChildren(
      h('h3', { style: { margin: '22px 0 10px' } }, 'Dias sem operar', h('small', { class: 'muted' }, ` · ${shown.length}`)),
      h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Dia', 'Ativos', 'Por que não entrei', 'Ficar de fora foi'].map((c) => h('th', {}, c)))),
        h('tbody', {}, shown.map((d) => h('tr', { class: 'click', onclick: () => openNoTradeDetail(d, () => render(root)) },
          h('td', {}, dayLabel(d.date)),
          h('td', {}, d.assets || h('span', { class: 'muted' }, '—')),
          h('td', { class: 'clip' }, d.reason),
          h('td', {}, d.decision ? h('span', { class: d.decision === 'certo' ? 'pos' : d.decision === 'perdi' ? 'neg' : 'muted' }, decisionLabel(d.decision)) : '—')))))));
    return shown.length;
  }

  function exportCSV() {
    const cols = ['Data entrada', 'Data saída', 'Tipo', 'Ativo', 'Lado', 'Quantidade', 'Entrada', 'Saída', 'Stop', 'Alvo', 'Pontos', 'Resultado', 'Moeda', 'R', 'Setup', 'Tendência', 'Wyckoff', 'Sessão', 'Emoção antes', 'Emoção depois', 'Seguiu plano', 'Nota', 'Motivo', 'Aprendizado'];
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const n = (v) => (v == null || v === '' || !isFinite(v) ? '' : String(v).replace('.', ','));
    const lines = [cols.join(';'), ...visible.map((t) => [
      dateTime(t.entryAt), dateTime(t.exitAt), t.kind, t.assetCode, t.side, n(t.qty), n(t.entryPrice), n(t.exitPrice), n(t.stop), n(t.target), n(t.points), n(t.net), t.currency, n(t.r),
      q(t.setup), t.trend || '', t.wyckoff || '', t.session || '', t.emotionBefore || '', t.emotionAfter || '', t.followedPlan || '', t.rating || '', q(t.notes), q(t.lesson),
    ].join(';'))];
    import('../ui.js').then(({ saveFile }) => saveFile(`trades-${new Date().toISOString().slice(0, 10)}.csv`, new TextEncoder().encode('﻿' + lines.join('\r\n')), 'CSV', 'csv'))
      .then((p) => p && toast('CSV exportado.', 'ok'));
  }

  draw();
}

function labeled(sel, onchange) {
  sel.addEventListener('change', onchange);
  return sel;
}

function card(k, v, s, cls = '') {
  return h('div', { class: 'card' }, h('div', { class: 'k' }, k), h('div', { class: 'v ' + cls }, v), s ? h('div', { class: 's' }, s) : null);
}

export async function openDetail(t, onChange = () => {}) {
  document.querySelector('.drawer')?.remove();
  const imgs = await db.imagesOf(t.id);
  const rate = await usdRate();
  const fbBox = await feedbackCallout('trade', t.id);
  const close = () => { drawer.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.overlay')) close(); };
  document.addEventListener('keydown', onKey);
  const yesNo = (v) => (v === 'sim' ? 'Sim' : v === 'nao' ? 'Não' : '—');

  const drawer = h('aside', { class: 'drawer' },
    h('header', {},
      h('div', {},
        h('h2', {}, `${t.assetCode} · ${t.side === 'V' ? 'Venda' : 'Compra'}`),
        h('div', { class: 'muted' }, dateTime(t.entryAt), t.kind === 'estudo' ? ' · estudo/backtest' : '', t.source === 'profit' ? ' · importado do Profit' : '')),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: () => { close(); askMentorAboutTrade(t, imgs); } }, '✦ Pedir revisão ao Pavio'),
        h('button', { class: 'btn small', onclick: () => { close(); openTradeForm(t, onChange); } }, 'Editar'),
        h('button', { class: 'btn small danger', onclick: async () => {
          if (await confirmBox('Excluir trade', 'Excluir este trade e os prints dele? Não dá para desfazer.', 'Excluir', true)) {
            await deleteTrade(t.id); toast('Trade excluído.'); close(); onChange();
          }
        } }, 'Excluir'),
        h('button', { class: 'icon-btn', onclick: close, title: 'Fechar' }, '✕'))),
    h('div', { class: 'body' },
      h('div', { class: 'kv' },
        kv('Resultado', t.open ? 'aberto' : money(t.net, t.currency), signClass(t.net)),
        kv('Em R$', t.currency === 'USD' && !t.open ? money(t.netBRL) + ` (US$ 1 = R$ ${fmt(rate, 2)})` : t.open ? '—' : money(t.netBRL)),
        kv('Resultado em R', t.r != null ? fmt(t.r, 2) + 'R' : '—', signClass(t.r)),
        kv('Pontos', t.open ? '—' : fmt(t.points, 5), signClass(t.points)),
        kv('Quantidade', fmt(t.qty, 4)),
        kv('Custos', money(Number(t.costs) || 0, t.currency)),
        kv('Entrada', fmt(t.entryPrice, 5)),
        kv('Saída', t.open ? '—' : fmt(t.exitPrice, 5)),
        kv('Saída em', dateTime(t.exitAt)),
        kv('Stop', t.stop !== '' && t.stop != null ? fmt(t.stop, 5) : '—'),
        kv('Alvo', t.target !== '' && t.target != null ? fmt(t.target, 5) : '—'),
        kv('Risco', t.risk ? money(t.risk, t.currency) : '—'),
        kv('Setup', t.setup || '—'),
        kv('Tendência maior', t.trend || '—'),
        kv('Fase de Wyckoff', t.wyckoff || '—'),
        kv('Sessão', t.session || '—'),
        kv('Tempo gráfico', t.timeframe || '—'),
        kv('Notícia', t.news || '—'),
        kv('Emoção antes / depois', `${t.emotionBefore || '—'} / ${t.emotionAfter || '—'}`),
        kv('Seguiu o plano', yesNo(t.followedPlan)),
        kv('Respeitou o stop', yesNo(t.respectedStop)),
        kv('Nota da execução', t.rating ? '★'.repeat(t.rating) : '—'),
        t.averaged ? kv('Preço médio', 'Sim (várias execuções)') : null,
      ),
      t.errors?.length ? h('div', { style: { marginBottom: '12px' } }, h('div', { class: 'muted', style: { fontSize: '11.5px', marginBottom: '4px' } }, 'Erros na operação'), t.errors.map((e) => h('span', { class: 'errtag' + (e === NO_ERROR ? ' ok' : '') }, e === NO_ERROR ? '✓ ' + e : e))) : null,
      fbBox,
      t.violations?.length ? h('div', { class: 'callout danger' }, h('b', {}, 'Fora do plano'), h('ul', { style: { margin: '6px 0 0', paddingLeft: '18px' } }, t.violations.map((v) => h('li', {}, v)))) : null,
      t.notes ? [h('b', {}, 'Por que entrei'), h('div', { class: 'note' }, t.notes)] : null,
      t.lesson ? [h('b', {}, 'O que aprendi'), h('div', { class: 'note' }, t.lesson)] : null,
      imgs.length ? h('div', { class: 'big-shots' }, h('b', { style: { display: 'block', margin: '8px 0' } }, 'Prints'),
        imgs.map((i) => [h('div', { class: 'muted', style: { fontSize: '12px', marginBottom: '4px' } }, i.moment === 'depois' ? 'Depois / saída' : 'Antes / entrada'),
          h('img', { src: blobUrl(i.blob), onclick: () => imageViewer(i.blob) })])) : h('p', { class: 'muted' }, 'Sem prints. Edite o trade e cole com Ctrl+V.'),
    ));
  document.body.append(drawer);
}

function kv(k, v, cls = '') {
  return h('div', {}, h('span', {}, k), h('b', { class: cls }, v));
}
