// Plano de trading e revisão semanal guiada.
import { h, toast, field, money, fmt, signClass, dateOnly, modal, select } from '../ui.js';
import { getPlan, savePlan, todayStatus, weekRange, positionSize } from '../plan.js';
import { enrichedTrades, usdRate } from '../store.js';
import { loadCatalog, assetOrDefault } from '../assets.js';
import { stats, groupBy } from '../calc.js';
import { askMentorAboutReview } from './mentor.js';
import * as db from '../db.js';

let tab = 'plano';
let weekRef = Date.now();

export async function render(root, params = {}) {
  if (params.tab) tab = params.tab;
  const tabs = h('div', { class: 'seg' },
    [['plano', 'Meu plano'], ['revisao', 'Revisão semanal']].map(([k, l]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; render(root); } }, l)));
  const head = h('div', { class: 'page-head' },
    h('div', {}, h('h1', {}, 'Plano e revisão'), h('div', { class: 'sub' }, 'As regras que você combinou consigo e a revisão de cada semana')),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => openCalculator() }, '🧮 Calculadora de posição'), tabs));
  const body = h('div', { class: 'settings-section' });
  root.replaceChildren(head, body);
  if (tab === 'plano') await planView(body, () => render(root));
  else await reviewView(body, () => render(root));
}

async function planView(body, refresh) {
  const p = await getPlan();
  const catalog = await loadCatalog();
  const trades = await enrichedTrades();
  const st = todayStatus(trades, p);
  const num = (name, value, extra = {}) => h('input', { name, type: 'number', step: 'any', min: '0', value, ...extra });
  const form = h('form', { onsubmit: (e) => e.preventDefault() },
    h('div', { class: 'form-grid' },
      field('Risco por trade (R$)', num('riskPerTrade', p.riskPerTrade), 'Usado na calculadora e no alerta de risco'),
      field('Perda máxima do dia (R$)', num('maxDailyLoss', p.maxDailyLoss), 'Ao atingir, o app avisa para parar'),
      field('Meta do dia (R$, opcional)', num('dailyTarget', p.dailyTarget), '0 = sem meta'),
      field('Máximo de trades por dia', num('maxTradesPerDay', p.maxTradesPerDay, { step: '1' })),
      field('Horário: início', h('input', { name: 'startTime', type: 'time', value: p.startTime })),
      field('Horário: fim', h('input', { name: 'endTime', type: 'time', value: p.endTime })),
      h('div', { class: 'span-2' }, field('Ativos permitidos (vírgula; vazio = todos)', h('input', { name: 'assets', value: p.assets, placeholder: 'WIN, WDO' }))),
      h('div', { class: 'span-4' }, h('label', { class: 'row' }, h('input', { type: 'checkbox', name: 'requireStop', checked: p.requireStop }), 'Todo trade precisa ter stop definido')),
      h('div', { class: 'span-4' }, h('span', { class: 'label hint' }, 'Setups permitidos (nenhum marcado = todos)'),
        h('div', { class: 'checks', style: { marginTop: '6px' } }, catalog.setups.map((s) => h('label', {}, h('input', { type: 'checkbox', name: 'setup', value: s, checked: p.setups.includes(s) }), s)))),
      h('div', { class: 'span-4' }, field('Minhas regras (uma por linha, aparecem como checklist)', h('textarea', { name: 'rules', style: { minHeight: '110px' } }, p.rules))),
    ));

  const statusBox = p.active ? h('div', { class: 'panel' },
    h('h3', {}, 'Hoje'),
    h('div', { class: 'plan-status' },
      h('div', {}, h('div', { class: 'hint' }, 'Resultado do dia'), h('b', { class: signClass(st.result), style: { fontSize: '20px' } }, money(st.result))),
      p.maxDailyLoss ? h('div', {}, h('div', { class: 'hint' }, `Perda usada de ${money(p.maxDailyLoss)}`), meter(Math.max(0, -st.result) / p.maxDailyLoss, 'var(--neg)')) : null,
      p.maxTradesPerDay ? h('div', {}, h('div', { class: 'hint' }, `Trades: ${st.count} de ${p.maxTradesPerDay}`), meter(st.count / p.maxTradesPerDay, 'var(--accent)')) : null,
      h('div', { class: 'callout ' + (st.level === 'stop' ? 'danger' : st.level === 'warn' ? '' : 'ok'), style: { margin: 0 } }, st.message))) : null;

  body.replaceChildren(...[
    h('div', { class: 'panel' },
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('h3', { style: { margin: 0 } }, 'Plano de trading'),
        h('label', { class: 'row' }, h('input', { type: 'checkbox', id: 'plan-active', checked: p.active }), h('b', {}, 'Plano ativo (checar cada trade)'))),
      h('p', { class: 'muted' }, 'Com o plano ativo, o app avisa quando um trade quebra uma regra, marca o trade como "fora do plano" e mostra quando é hora de parar no dia.'),
      form,
      h('div', { class: 'row', style: { marginTop: '14px' } }, h('button', { class: 'btn primary', onclick: async () => {
        const el = form.elements;
        const np = {
          active: document.getElementById('plan-active').checked,
          riskPerTrade: Number(el.riskPerTrade.value) || 0,
          maxDailyLoss: Number(el.maxDailyLoss.value) || 0,
          dailyTarget: Number(el.dailyTarget.value) || 0,
          maxTradesPerDay: Number(el.maxTradesPerDay.value) || 0,
          startTime: el.startTime.value, endTime: el.endTime.value,
          requireStop: el.requireStop.checked,
          assets: el.assets.value,
          setups: [...form.querySelectorAll('input[name=setup]:checked')].map((i) => i.value),
          rules: el.rules.value,
        };
        await savePlan(np);
        toast('Plano salvo.', 'ok');
        refresh();
      } }, 'Salvar plano'))),
    statusBox].filter(Boolean));
}

function meter(frac, color) {
  return h('div', { class: 'meter' }, h('div', { style: { width: `${Math.min(100, Math.max(0, frac * 100))}%`, background: color } }));
}

async function reviewView(body, refresh) {
  const { start, end, key } = weekRange(weekRef);
  const trades = (await enrichedTrades()).filter((t) => (t.kind || 'real') === 'real' && !t.open && t.entryAt >= start && t.entryAt < end);
  const rows = trades.map((t) => ({ ...t, net: t.netBRL, date: t.entryAt }));
  const s = stats(rows);
  const bySetup = groupBy(rows, (t) => t.setup || 'Sem setup').sort((a, b) => b.total - a.total);
  const viol = rows.filter((t) => t.violations?.length);
  const planned = rows.filter((t) => t.followedPlan);
  const inPlan = planned.filter((t) => t.followedPlan === 'sim');
  const emo = groupBy(rows.filter((t) => t.emotionBefore), (t) => t.emotionBefore).sort((a, b) => b.n - a.n)[0];
  const saved = (await db.getSetting('review:' + key, null)) || {};
  const summary = [
    `${s.n} trades · resultado ${money(s.total)}`,
    `acerto ${s.winRate != null ? fmt(s.winRate * 100, 0) + '%' : '—'} · payoff ${s.payoff != null ? fmt(s.payoff, 2) : '—'}`,
    bySetup.length ? `melhor setup: ${bySetup[0].key} (${money(bySetup[0].total)})` : null,
    bySetup.length > 1 ? `pior setup: ${bySetup[bySetup.length - 1].key} (${money(bySetup[bySetup.length - 1].total)})` : null,
    planned.length ? `dentro do plano: ${fmt((inPlan.length / planned.length) * 100, 0)}%` : null,
    viol.length ? `${viol.length} trade(s) quebraram regras do plano` : null,
    emo ? `emoção mais comum antes de entrar: ${emo.key}` : null,
  ].filter(Boolean);

  const q = (name, label, ph) => h('div', { class: 'review-q' }, field(label, h('textarea', { name, placeholder: ph }, saved[name] || '')));
  let rating = saved.rating || 0;
  const stars = h('div', { class: 'stars' });
  const drawStars = () => stars.replaceChildren(...[1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', class: n <= rating ? 'on' : '', onclick: () => { rating = n; drawStars(); } }, '★')));
  drawStars();
  const form = h('form', { onsubmit: (e) => e.preventDefault() },
    q('worked', '1. O que funcionou nesta semana?', 'Ex.: esperei o reteste do OB antes de entrar'),
    q('repeat', '2. O que vou repetir na próxima semana?', 'Ex.: só operar depois da primeira hora'),
    q('cut', '3. O que vou cortar?', 'Ex.: entrar em dia de notícia de 3 estrelas'),
    q('focus', 'Foco da próxima semana (uma frase)', 'Ex.: respeitar o limite de 3 trades por dia'),
    field('Nota da semana (disciplina, não resultado)', stars));

  const saveReview = async () => {
    const el = form.elements;
    const data = { worked: el.worked.value, repeat: el.repeat.value, cut: el.cut.value, focus: el.focus.value, rating, summary, savedAt: Date.now() };
    await db.setSetting('review:' + key, data);
    return data;
  };
  const past = (await db.getAll('settings')).filter((x) => x.key.startsWith('review:')).sort((a, b) => b.key.localeCompare(a.key)).slice(0, 12);

  body.replaceChildren(...[
    h('div', { class: 'panel' },
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('button', { class: 'btn small', onclick: () => { weekRef -= 7 * 864e5; refresh(); } }, '‹ Semana anterior'),
        h('h3', { style: { margin: 0 } }, `Semana de ${dateOnly(start)} a ${dateOnly(end - 1)}`),
        h('button', { class: 'btn small', onclick: () => { weekRef += 7 * 864e5; refresh(); }, disabled: end > Date.now() }, 'Próxima semana ›')),
      h('ul', { style: { lineHeight: 1.8, marginTop: '12px' } }, summary.map((l) => h('li', {}, l))),
      !rows.length ? h('p', { class: 'muted' }, 'Nenhum trade real fechado nesta semana.') : null),
    h('div', { class: 'panel' }, h('h3', {}, 'Revisão guiada'), form,
      h('div', { class: 'row', style: { marginTop: '14px' } },
        h('button', { class: 'btn primary', onclick: async () => { await saveReview(); toast('Revisão salva.', 'ok'); refresh(); } }, 'Salvar revisão'),
        h('button', { class: 'btn', onclick: async () => { const d = await saveReview(); askMentorAboutReview(d, `${dateOnly(start)} a ${dateOnly(end - 1)}`); } }, '✦ Pedir comentário ao trader de IA'))),
    past.length ? h('div', { class: 'panel' }, h('h3', {}, 'Revisões anteriores'),
      h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'Semana'), h('th', {}, 'Nota'), h('th', {}, 'Foco'))),
        h('tbody', {}, past.map((r) => h('tr', { class: 'click', onclick: () => { weekRef = new Date(r.key.slice(7) + 'T12:00:00').getTime(); refresh(); } },
          h('td', {}, dateOnly(new Date(r.key.slice(7) + 'T12:00:00').getTime())),
          h('td', {}, '★'.repeat(r.value.rating || 0) || '—'),
          h('td', {}, r.value.focus || '—'))))))) : null,
  ].filter(Boolean));
}

export async function openCalculator() {
  const catalog = await loadCatalog();
  const p = await getPlan();
  const rate = await usdRate();
  const out = h('div', { class: 'preview' });
  const f = h('form', { class: 'form-grid', onsubmit: (e) => e.preventDefault() },
    field('Ativo', h('input', { name: 'asset', value: await db.getSetting('lastAsset', 'WIN'), list: 'calc-assets' })),
    h('datalist', { id: 'calc-assets' }, catalog.assets.map((a) => h('option', { value: a.code }, a.name))),
    field('Lado', select('side', [['C', 'Compra'], ['V', 'Venda']], 'C')),
    field('Entrada', h('input', { name: 'entry', type: 'number', step: 'any' })),
    field('Stop', h('input', { name: 'stop', type: 'number', step: 'any' })),
    field('Risco (R$)', h('input', { name: 'risk', type: 'number', step: 'any', value: p.riskPerTrade || 100 })));
  const calc = () => {
    const el = f.elements;
    const a = assetOrDefault(catalog, el.asset.value);
    const ps = positionSize({ riskBRL: Number(el.risk.value), entry: el.entry.value, stop: el.stop.value, pointValue: a.pointValue, currency: a.currency, usdRate: rate, fractional: ['Forex', 'Cripto'].includes(a.market) });
    if (!ps) { out.replaceChildren(h('div', { class: 'muted' }, 'Preencha entrada, stop e risco.')); return; }
    const dir = el.side.value === 'V' ? -1 : 1;
    const e = Number(el.entry.value);
    const dist = ps.dist;
    const realRisk = ps.qty * ps.perUnit;
    out.replaceChildren(
      h('div', {}, h('span', {}, 'Distância do stop'), h('b', {}, `${fmt(dist, 5)} pontos`)),
      h('div', {}, h('span', {}, 'Risco por unidade'), h('b', {}, money(ps.perUnit))),
      h('div', {}, h('span', {}, 'Quantidade'), h('b', { style: { fontSize: '20px' } }, fmt(ps.qty, 2))),
      h('div', {}, h('span', {}, 'Risco real'), h('b', {}, money(realRisk))),
      h('div', {}, h('span', {}, 'Alvo 1R / 2R / 3R'), h('b', {}, [1, 2, 3].map((k) => fmt(e + dir * dist * k, 5)).join(' · '))));
  };
  f.addEventListener('input', calc);
  f.addEventListener('change', calc);
  calc();
  modal({ title: 'Calculadora de posição', wide: true, body: h('div', {}, f, out,
    h('p', { class: 'hint', style: { marginTop: '10px' } }, `Quantidade = risco ÷ (distância do stop × valor do ponto). Operações em dólar usam US$ 1 = R$ ${fmt(rate, 2)}.`)) });
}
