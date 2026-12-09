// Início: os números que mostram onde o aluno ganha e onde perde.
import { h, money, fmt, signClass } from '../ui.js';
import { enrichedTrades, filterTrades, periodRange, noTradeDays } from '../store.js';
import { openNoTradeDetail } from './noTrade.js';
import { getFeedback, fromMentor } from '../mentorData.js';
import { openFeedbackModal } from './feedback.js';
import { stats, groupBy } from '../calc.js';
import { openTradeForm } from './tradeForm.js';
import * as db from '../db.js';
import { getPlan, todayStatus, weekRange } from '../plan.js';

const state = { period: 'month', kind: 'real', calMonth: null };

export async function render(root) {
  const all = await enrichedTrades();
  const hasKey = !!(await db.getSetting('geminiKey', ''));

  const periodSeg = seg([['month', 'Este mês'], ['30d', '30 dias'], ['90d', '90 dias'], ['year', 'Ano'], ['all', 'Tudo']], state.period, (v) => { state.period = v; render(root); });
  const kindSeg = seg([['real', 'Reais'], ['estudo', 'Estudos/backtest']], state.kind, (v) => { state.kind = v; render(root); });

  const head = h('div', { class: 'page-head' },
    h('div', {}, h('h1', {}, 'Início'), h('div', { class: 'sub' }, saudacao())),
    h('div', { class: 'row' }, kindSeg, periodSeg));

  if (!all.length) {
    root.replaceChildren(head, welcome(hasKey, () => render(root)));
    return;
  }

  const plan = await getPlan();
  const st = plan.active ? todayStatus(all, plan) : null;
  const dow = new Date().getDay(), hr = new Date().getHours();
  const reviewDue = (dow === 5 && hr >= 17) || dow === 6 || dow === 0;
  const reviewDone = reviewDue && !!(await db.getSetting('review:' + weekRange(Date.now() - (dow === 0 ? 864e5 : 0)).key, null));
  const fb = await getFeedback();
  const banners = [
    fb && !fb.seen ? h('div', { class: 'callout mentor' }, h('b', {}, `Novo retorno ${fromMentor(fb.mentorName)}: `), `${fb.general ? 'recado geral e ' : ''}${fb.notes.length} comentário(s). `, h('a', { href: '#', onclick: (e) => { e.preventDefault(); openFeedbackModal().then(() => render(root)); } }, 'Ver agora')) : null,
    st ? h('div', { class: 'callout ' + (st.level === 'stop' ? 'danger' : st.level === 'warn' ? '' : 'ok') },
      h('b', {}, 'Hoje: '), `${money(st.result)} em ${st.count} trade(s). ${st.message} `, h('a', { href: '#/plano' }, 'Ver plano')) : null,
    reviewDue && !reviewDone ? h('div', { class: 'callout info' }, h('b', {}, 'Revisão semanal: '), 'reserve 10 minutos para revisar a semana. ', h('a', { href: '#/plano?tab=revisao' }, 'Fazer agora')) : null,
  ].filter(Boolean);
  const list = filterTrades(all, { kind: state.kind, ...periodRange(state.period) }).filter((t) => !t.open);
  const rows = list.map((t) => ({ ...t, net: t.netBRL, date: t.exitAt || t.entryAt }));
  const s = stats(rows);
  const planned = rows.filter((t) => t.followedPlan);
  const inPlan = planned.filter((t) => t.followedPlan === 'sim');
  const outPlan = planned.filter((t) => t.followedPlan === 'nao');
  const days = state.kind === 'real' ? await noTradeDays() : [];
  const { from: pFrom } = periodRange(state.period);
  const daysInPeriod = days.filter((d) => !pFrom || new Date(d.date + 'T12:00').getTime() >= new Date(pFrom).setHours(0, 0, 0, 0));

  const cards = h('div', { class: 'cards' },
    card('Resultado', money(s.total), `${s.n} trades fechados`, signClass(s.total)),
    card('Taxa de acerto', s.winRate != null ? fmt(s.winRate * 100, 1) + '%' : '—', `${s.wins} ganhos · ${s.losses} perdas`),
    card('Payoff', s.payoff != null ? fmt(s.payoff, 2) : '—', `ganho médio ${money(s.avgWin)} · perda média ${money(s.avgLoss)}`),
    card('Expectativa por trade', money(s.expectancy), 'quanto cada trade rende, em média', signClass(s.expectancy)),
    card('Fator de lucro', s.profitFactor != null ? fmt(s.profitFactor, 2) : '—', 'ganhos ÷ perdas brutas'),
    card('Drawdown máximo', money(s.maxDD), 'maior queda desde um topo', s.maxDD ? 'neg' : ''),
    card('R médio', s.avgR != null ? fmt(s.avgR, 2) + 'R' : '—', 'só trades com stop', signClass(s.avgR)),
    card('Dentro do plano', planned.length ? fmt((inPlan.length / planned.length) * 100, 0) + '%' : '—', planned.length ? `fora do plano: ${money(sumNet(outPlan))}` : 'preencha "Seguiu o plano?"'),
    state.kind === 'real' ? card('Dias sem operar', daysInPeriod.length, daysInPeriod.length ? `${daysInPeriod.filter((d) => d.decision === 'certo').length} de fora com acerto · ${daysInPeriod.filter((d) => d.decision === 'perdi').length} oportunidade(s) perdida(s)` : 'registre em Trades → Dia sem operar') : null,
  );

  const setupGroups = groupBy(rows, (t) => t.setup || 'Sem setup').sort((a, b) => b.total - a.total);
  const assetGroups = groupBy(rows, (t) => t.assetBase).sort((a, b) => b.total - a.total);
  const hourGroups = groupBy(rows, (t) => String(new Date(t.entryAt).getHours()).padStart(2, '0') + 'h').sort((a, b) => a.key.localeCompare(b.key));
  const dows = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const dowGroups = groupBy(rows, (t) => new Date(t.entryAt).getDay()).sort((a, b) => a.key - b.key).map((g) => ({ ...g, key: dows[g.key] }));
  const calRows = all.filter((t) => !t.open && (t.kind || 'real') === state.kind).map((t) => ({ ...t, net: t.netBRL, date: t.exitAt || t.entryAt }));
  const emoGroups = groupBy(rows.filter((t) => t.emotionBefore), (t) => t.emotionBefore).sort((a, b) => b.total - a.total);

  // Erros: frequência e custo de cada etiqueta, e o resultado dos trades sem erro x com erro
  const tagged = rows.filter((t) => t.errors?.length);
  const clean = tagged.filter((t) => t.errors.includes('Operado sem erro'));
  const withErr = tagged.filter((t) => !t.errors.includes('Operado sem erro'));
  const errGroups = groupBy(withErr.flatMap((t) => t.errors.map((e) => ({ ...t, ek: e }))), (x) => x.ek).sort((a, b) => b.n - a.n);
  const avg = (list) => (list.length ? list.reduce((a, t) => a + (t.net || 0), 0) / list.length : null);
  const errPanel = h('div', { class: 'panel' }, h('h3', {}, 'Erros mais comuns'),
    errGroups.length ? barList(errGroups, (k) => { location.hash = '#/trades?error=' + encodeURIComponent(k); })
      : h('p', { class: 'muted' }, tagged.length ? 'Nenhum erro marcado no período. 👏' : 'Marque os erros (ou "Operado sem erro") no registro do trade para ver aqui o que mais se repete.'));
  const cleanPanel = h('div', { class: 'panel' }, h('h3', {}, 'Sem erro x com erro'),
    tagged.length ? h('div', { class: 'kv', style: { gridTemplateColumns: 'repeat(2, 1fr)' } },
      h('div', {}, h('span', {}, 'Operados sem erro'), h('b', { class: 'pos' }, `${clean.length} de ${tagged.length} (${fmt((clean.length / tagged.length) * 100, 0)}%)`)),
      h('div', {}, h('span', {}, 'Com algum erro'), h('b', { class: withErr.length ? 'neg' : '' }, String(withErr.length))),
      h('div', {}, h('span', {}, 'Média por trade sem erro'), h('b', { class: signClass(avg(clean)) }, avg(clean) != null ? money(avg(clean)) : '—')),
      h('div', {}, h('span', {}, 'Média por trade com erro'), h('b', { class: signClass(avg(withErr)) }, avg(withErr) != null ? money(avg(withErr)) : '—')))
      : h('p', { class: 'muted' }, 'Sem trades etiquetados no período.'));

  root.replaceChildren(head, ...banners, cards,
    h('div', { class: 'panel chart' }, h('h3', {}, 'Curva de capital (R$)'), equityChart(s.curve)),
    h('div', { class: 'grid-2' },
      h('div', { class: 'panel' }, h('h3', {}, 'Resultado por setup'), barList(setupGroups, (k) => { location.hash = '#/trades?setup=' + encodeURIComponent(k === 'Sem setup' ? '' : k); })),
      h('div', { class: 'panel' }, h('h3', {}, 'Resultado por ativo'), barList(assetGroups))),
    h('div', { class: 'grid-2' }, errPanel, cleanPanel),
    h('div', { class: 'grid-2' },
      h('div', { class: 'panel' }, h('h3', {}, 'Por horário de entrada'), barList(hourGroups)),
      h('div', { class: 'panel' }, h('h3', {}, 'Por dia da semana'), barList(dowGroups))),
    h('div', { class: 'grid-2' },
      h('div', { class: 'panel' }, h('h3', {}, 'Calendário'), calendar(calRows, () => render(root), days)),
      h('div', { class: 'panel' }, h('h3', {}, 'Emoção antes da entrada'),
        emoGroups.length ? barList(emoGroups) : h('p', { class: 'muted' }, 'Preencha a emoção nos trades (em "Mais detalhes") para ver como ela afeta o resultado.'))),
  );
}

function sumNet(list) {
  return list.reduce((s, t) => s + (t.net || 0), 0);
}

function saudacao() {
  const hr = new Date().getHours();
  return (hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite') + '. Valores em R$; operações em dólar são convertidas pela cotação de Configurações.';
}

function seg(options, value, onPick) {
  return h('div', { class: 'seg' }, options.map(([v, l]) => h('button', { class: v === value ? 'on' : '', onclick: () => onPick(v) }, l)));
}

function card(k, v, s, cls = '') {
  return h('div', { class: 'card' }, h('div', { class: 'k' }, k), h('div', { class: 'v ' + cls }, v), s ? h('div', { class: 's' }, s) : null);
}

function welcome(hasKey, refresh) {
  return h('div', { class: 'panel', style: { maxWidth: '760px' } },
    h('h3', {}, 'Bem-vindo ao seu diário de trades'),
    h('p', { class: 'muted' }, 'Um diário só ensina se você registrar o porquê de cada entrada. Comece por aqui:'),
    h('ol', { class: 'steps' },
      h('li', {}, h('b', {}, 'Registre um trade'), ' com o botão "+ Novo trade" (ou Ctrl+N). Cole o print com Ctrl+V.'),
      h('li', {}, h('b', {}, 'Já opera no Profit?'), ' Importe o histórico em ', h('a', { href: '#/config' }, 'Configurações → Importar do Profit'), '.'),
      h('li', {}, h('b', {}, 'Ative o Pavio IA'), hasKey ? ' (já ativado ✓)' : [' colando sua chave gratuita do Google em ', h('a', { href: '#/config' }, 'Configurações'), '.']),
      h('li', {}, h('b', {}, 'Crie um estudo'), ' em Estudos com seus prints marcados e peça a opinião do Pavio.')),
    h('div', { class: 'row', style: { marginTop: '14px' } },
      h('button', { class: 'btn primary', onclick: () => openTradeForm(null, refresh) }, '+ Registrar o primeiro trade')));
}

function equityChart(curve) {
  if (curve.length < 2) return h('p', { class: 'muted' }, 'Registre pelo menos 2 trades fechados no período para ver a curva.');
  const W = 1000, H = 240, P = { l: 84, r: 16, t: 14, b: 26 };
  const pts = [{ date: curve[0].date, equity: 0 }, ...curve];
  const ys = pts.map((p) => p.equity);
  let min = Math.min(0, ...ys), max = Math.max(0, ...ys);
  if (min === max) max = min + 1;
  const pad = (max - min) * 0.08; min -= pad; max += pad;
  const X = (i) => P.l + (i / (pts.length - 1)) * (W - P.l - P.r);
  const Y = (v) => P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.equity).toFixed(1)}`).join('');
  const area = `${line}L${X(pts.length - 1)},${Y(0)}L${X(0)},${Y(0)}Z`;
  const last = ys[ys.length - 1];
  const color = last >= 0 ? 'var(--pos)' : 'var(--neg)';
  const ticks = [max - pad, (max + min) / 2, min + pad];
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `
    ${ticks.map((v) => `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="${P.l - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="var(--muted)">R$ ${fmt(v, 0)}</text>`).join('')}
    <line x1="${P.l}" x2="${W - P.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--muted)" stroke-width="1"/>
    <path d="${area}" fill="${color}" opacity="0.10"/>
    <path d="${line}" fill="none" stroke="${color}" stroke-width="2"/>
    <text x="${P.l}" y="${H - 6}" font-size="12" fill="var(--muted)">${new Date(pts[0].date).toLocaleDateString('pt-BR')}</text>
    <text x="${W - P.r}" y="${H - 6}" font-size="12" fill="var(--muted)" text-anchor="end">${new Date(pts[pts.length - 1].date).toLocaleDateString('pt-BR')}</text>`;
  return svg;
}

export function barList(groups, onClick) {
  if (!groups.length) return h('p', { class: 'muted' }, 'Sem dados no período.');
  const maxAbs = Math.max(...groups.map((g) => Math.abs(g.total)), 1);
  return h('div', { class: 'bar-list' }, groups.slice(0, 14).map((g) => {
    const w = (Math.abs(g.total) / maxAbs) * 50;
    const fill = h('div', { class: 'fill', style: {
      left: g.total >= 0 ? '50%' : `${50 - w}%`, width: `${w}%`, background: g.total >= 0 ? 'var(--pos)' : 'var(--neg)',
    } });
    return h('div', { class: 'bar-row', style: onClick ? { cursor: 'pointer' } : {}, title: `${g.n} trades · acerto ${g.winRate != null ? fmt(g.winRate * 100, 0) + '%' : '—'} · payoff ${g.payoff != null ? fmt(g.payoff, 2) : '—'}`, onclick: onClick ? () => onClick(g.key) : null },
      h('span', { class: 'name' }, g.key, h('small', { class: 'muted' }, ` · ${g.n}`)),
      h('div', { class: 'track' }, h('div', { style: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: '1px', background: 'var(--line)' } }), fill),
      h('span', { class: 'num ' + signClass(g.total), style: { textAlign: 'right' } }, money(g.total)));
  }));
}

function calendar(rows, refresh, skipDays = []) {
  const ref = state.calMonth ? new Date(state.calMonth) : new Date(Math.max(...rows.map((r) => r.date), Date.now()));
  const y = ref.getFullYear(), m = ref.getMonth();
  const byDay = new Map();
  rows.forEach((r) => {
    const d = new Date(r.date);
    if (d.getFullYear() === y && d.getMonth() === m) byDay.set(d.getDate(), (byDay.get(d.getDate()) || 0) + r.net);
  });
  const skips = new Map();
  skipDays.forEach((d) => { const [yy, mm, dd] = d.date.split('-').map(Number); if (yy === y && mm - 1 === m) skips.set(dd, d); });
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const total = [...byDay.values()].reduce((a, b) => a + b, 0);
  const nav = (delta) => { state.calMonth = new Date(y, m + delta, 1).getTime(); refresh(); };
  return h('div', {},
    h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '10px' } },
      h('button', { class: 'btn small', onclick: () => nav(-1) }, '‹'),
      h('b', {}, ref.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), ' · ', h('span', { class: signClass(total) }, money(total))),
      h('button', { class: 'btn small', onclick: () => nav(1) }, '›')),
    h('div', { class: 'calendar' },
      ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => h('div', { class: 'dow' }, d)),
      Array.from({ length: first }, () => h('div', { class: 'day blank' })),
      Array.from({ length: days }, (_, i) => {
        const v = byDay.get(i + 1);
        const sk = v == null ? skips.get(i + 1) : null;
        if (sk) return h('div', { class: 'day skip', style: { cursor: 'pointer' }, title: sk.reason, onclick: () => openNoTradeDetail(sk, refresh) },
          h('div', { class: 'd' }, i + 1), h('div', { class: 'nt' }, 'Não configurou operação'));
        return h('div', { class: 'day' + (v > 0 ? ' win' : v < 0 ? ' loss' : '') },
          h('div', { class: 'd' }, i + 1), v != null ? h('div', { class: signClass(v) }, fmt(v, 0)) : null);
      })));
}
