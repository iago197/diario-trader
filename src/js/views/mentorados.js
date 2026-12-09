// Painel do mentor: comparativo dos alunos e a visão de cada um (números, trades, estudos, dias sem operar e retorno).
import { h, modal, money, fmt, signClass, dateTime, dateOnly, toast, confirmBox, blobUrl, imageViewer, pickFile, saveFile } from '../ui.js';
import { stats, groupBy } from '../calc.js';
import { readBackup } from '../backup.js';
import { periodRange } from '../store.js';
import { isMentor, students, getStudent, saveStudent, deleteStudent, importStudent, studentTrades, studentImages, setNote, setGeneral, buildFeedback } from '../mentorData.js';
import { askMentorAboutStudent } from './mentor.js';
import { barList } from './dashboard.js';
import { decisionLabel, dayLabel } from './noTrade.js';

const state = { period: '30d', tab: 'numeros', kind: 'real' };
const PERIODS = [['30d', '30 dias'], ['90d', '90 dias'], ['year', 'Ano'], ['all', 'Tudo']];

export async function render(root, params = {}) {
  if (!(await isMentor())) {
    root.replaceChildren(h('div', { class: 'empty' }, h('h3', {}, 'Painel do mentor desativado'), h('p', {}, 'Ative o modo mentor em Configurações → Mentoria, com o seu código de ativação.')));
    return;
  }
  if (params.id) return detail(root, params.id);
  return list(root);
}

// ---------- utilidades ----------

const seg = (options, value, onPick) => h('div', { class: 'seg' }, options.map(([v, l]) => h('button', { class: v === value ? 'on' : '', onclick: () => onPick(v) }, l)));
const card = (k, v, s, cls = '') => h('div', { class: 'card' }, h('div', { class: 'k' }, k), h('div', { class: 'v ' + cls }, v), s ? h('div', { class: 's' }, s) : null);
const inPeriod = (ms) => { const { from } = periodRange(state.period); return !from || ms >= from; };
const dayMs = (key) => new Date(key + 'T12:00').getTime();

// Agrupa as quebras de plano por tipo (o texto traz valores que mudam de trade para trade)
function violationKind(v) {
  const t = String(v).toLowerCase();
  if (t.includes('sem stop')) return 'Trade sem stop';
  if (t.includes('risco')) return 'Risco acima do limite';
  if (t.includes('horário')) return 'Fora do horário';
  if (t.includes('ativo')) return 'Ativo fora do plano';
  if (t.includes('setup')) return 'Setup fora do plano';
  if (t.includes('perda máxima')) return 'Depois da perda máxima do dia';
  if (t.includes('limite')) return 'Passou do limite de trades';
  return v;
}

function summary(stu) {
  const all = studentTrades(stu).filter((t) => !t.open && (t.kind || 'real') === 'real' && inPeriod(t.entryAt));
  const rows = all.map((t) => ({ ...t, net: t.netBRL, date: t.exitAt || t.entryAt }));
  const s = stats(rows);
  const planned = rows.filter((t) => t.followedPlan);
  const inPlan = planned.filter((t) => t.followedPlan === 'sim').length;
  const broken = rows.filter((t) => t.violations?.length);
  const days = (stu.days || []).filter((d) => inPeriod(dayMs(d.date)));
  const last = studentTrades(stu)[0];
  const tagged = rows.filter((t) => t.errors?.length);
  const clean = tagged.filter((t) => t.errors.includes('Operado sem erro'));
  const errGroups = groupBy(tagged.filter((t) => !t.errors.includes('Operado sem erro')).flatMap((t) => t.errors.map((e) => ({ ...t, ek: e }))), (x) => x.ek).sort((a, b) => b.n - a.n);
  return { rows, s, planned: planned.length, inPlan, broken, days, last, tagged, clean, errGroups };
}

function commentBox(stu, kind, refId, label, onSaved = () => {}) {
  const note = stu.notes?.[`${kind}:${refId}`];
  const ta = h('textarea', { placeholder: 'Seu comentário para o aluno sobre este item...', style: { minHeight: '90px', width: '100%' } }, note?.text || '');
  const info = h('span', { class: 'hint' }, note ? `Salvo em ${dateTime(note.at)}` : '');
  return h('div', { class: 'mentor-note' },
    h('b', {}, 'Comentário do mentor'),
    ta,
    h('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '6px' } }, info,
      h('button', { class: 'btn small primary', onclick: async () => {
        const s = await setNote(stu.id, kind, refId, ta.value, label);
        Object.assign(stu, s);
        info.textContent = ta.value.trim() ? `Salvo em ${dateTime(Date.now())}` : 'Comentário removido';
        toast('Comentário salvo. Ele vai no próximo arquivo de retorno.', 'ok');
        onSaved();
      } }, 'Salvar comentário')));
}

async function shots(stu, ownerId, labelFn) {
  const imgs = await studentImages(stu.id, ownerId);
  if (!imgs.length) return h('p', { class: 'muted' }, 'Sem prints.');
  return h('div', { class: 'big-shots' }, imgs.map((i) => [
    labelFn ? h('div', { class: 'muted', style: { fontSize: '12px', marginBottom: '4px' } }, labelFn(i)) : null,
    h('img', { src: blobUrl(i.blob), onclick: () => imageViewer(i.blob) })]));
}

async function removeStudent(stu, after) {
  const ok = await confirmBox('Apagar aluno',
    `Apagar ${stu.name} do painel? Os trades, estudos, dias sem operar e prints dele, e os seus comentários, saem deste computador. O Papyrus do aluno não é afetado. Não dá para desfazer.`,
    'Apagar aluno', true);
  if (!ok) return;
  await deleteStudent(stu.id);
  toast(`${stu.name} foi apagado do painel.`);
  after();
}

// ---------- lista e comparativo ----------

async function importFlow(onDone, expectId = null) {
  const file = await pickFile('.zip,application/zip');
  if (!file) return;
  let bk;
  try { bk = await readBackup(file); } catch (e) { toast(e.message || String(e), 'err'); return; }
  const set = bk.data.settings || [];
  const hasName = set.find((s) => s.key === 'userName')?.value;
  const iid = set.find((s) => s.key === 'installId')?.value;
  if (expectId && iid && iid !== expectId) {
    if (!(await confirmBox('Outro aluno?', 'Este backup parece ser de outra pessoa. Importar mesmo assim como um aluno separado?', 'Importar'))) return;
  }
  const finish = async (name) => {
    const r = await importStudent(bk, name);
    toast(r.isUpdate ? `Dados de ${r.student.name} atualizados (backup de ${dateTime(r.student.exportedAt)}).` : `${r.student.name} adicionado aos mentorados.`, 'ok');
    onDone(r.student);
  };
  if (hasName || (expectId && iid === expectId)) return finish('');
  const input = h('input', { placeholder: 'Nome do aluno', style: { width: '100%' } });
  modal({
    title: 'Nome do aluno',
    body: h('div', {}, h('p', { class: 'muted' }, 'Este backup não traz o nome do aluno. Como ele deve aparecer no painel?'), input),
    actions: [{ label: 'Cancelar' }, { label: 'Importar', kind: 'primary', onClick: async () => { if (!input.value.trim()) { toast('Digite o nome.', 'err'); return false; } await finish(input.value.trim()); return true; } }],
  });
}

async function list(root) {
  const all = await students();
  const head = h('div', { class: 'page-head' },
    h('div', {}, h('h1', {}, 'Mentorados'), h('div', { class: 'sub' }, 'O aluno envia o backup (.zip); você importa aqui, comenta e devolve o arquivo de retorno')),
    h('div', { class: 'row' }, seg(PERIODS, state.period, (v) => { state.period = v; list(root); }),
      h('button', { class: 'btn primary', onclick: () => importFlow(() => list(root)) }, '+ Importar backup do aluno')));
  if (!all.length) {
    root.replaceChildren(head, h('div', { class: 'empty' }, h('h3', {}, 'Nenhum aluno ainda'),
      h('p', {}, 'Peça ao aluno: Configurações → Backup → "Fazer backup agora", e que ele envie o arquivo .zip para você.')));
    return;
  }
  const rows = all.map((stu) => ({ stu, ...summary(stu) }));
  const pct = (a, b) => (b ? fmt((a / b) * 100, 0) + '%' : '—');
  root.replaceChildren(head,
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Aluno', 'Trades', 'Resultado', 'Acerto', 'Payoff', 'R médio', 'Dentro do plano', 'Sem erro', 'Fora do plano', 'Dias sem operar', 'Último trade', 'Backup de', ''].map((c, i) => h('th', { class: i >= 1 && i <= 9 ? 'num' : '' }, c)))),
      h('tbody', {}, rows.map((r) => h('tr', { class: 'click', onclick: () => { location.hash = '#/mentorados?id=' + encodeURIComponent(r.stu.id); } },
        h('td', {}, h('b', {}, r.stu.name)),
        h('td', { class: 'num' }, r.s.n),
        h('td', { class: 'num ' + signClass(r.s.total) }, money(r.s.total)),
        h('td', { class: 'num' }, r.s.winRate != null ? fmt(r.s.winRate * 100, 0) + '%' : '—'),
        h('td', { class: 'num' }, r.s.payoff != null ? fmt(r.s.payoff, 2) : '—'),
        h('td', { class: 'num ' + signClass(r.s.avgR) }, r.s.avgR != null ? fmt(r.s.avgR, 2) + 'R' : '—'),
        h('td', { class: 'num' }, pct(r.inPlan, r.planned)),
        h('td', { class: 'num', title: r.errGroups[0] ? `Erro mais comum: ${r.errGroups[0].key}` : '' }, pct(r.clean.length, r.tagged.length)),
        h('td', { class: 'num ' + (r.broken.length ? 'neg' : '') }, r.broken.length),
        h('td', { class: 'num' }, r.days.length),
        h('td', {}, r.last ? dateOnly(r.last.entryAt) : '—'),
        h('td', { class: 'muted' }, dateTime(r.stu.exportedAt)),
        h('td', {}, h('button', { class: 'icon-btn', title: `Apagar ${r.stu.name}`, onclick: (e) => { e.stopPropagation(); removeStudent(r.stu, () => list(root)); } }, '🗑'))))))),
    h('p', { class: 'hint', style: { marginTop: '10px' } }, 'Só trades reais no período escolhido. Clique num aluno para ver os detalhes.'));
}

// ---------- visão do aluno ----------

async function detail(root, id) {
  const stu = await getStudent(id);
  if (!stu) { location.hash = '#/mentorados'; return; }
  const refresh = () => detail(root, id);
  const nNotes = Object.keys(stu.notes || {}).length + (stu.general ? 1 : 0);
  const head = h('div', { class: 'page-head' },
    h('div', {},
      h('a', { href: '#/mentorados', class: 'hint' }, '← Mentorados'),
      h('h1', {}, stu.name, h('button', { class: 'icon-btn', title: 'Renomear', style: { marginLeft: '6px' }, onclick: () => rename(stu, refresh) }, '✎')),
      h('div', { class: 'sub' }, `Backup de ${dateTime(stu.exportedAt)} · importado em ${dateTime(stu.importedAt)}`)),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => importFlow(refresh, stu.installId) }, 'Atualizar com novo backup'),
      h('button', { class: 'btn', onclick: () => askMentorAboutStudent(stu.name, studentText(stu)) }, '✦ Analisar com o Pavio'),
      h('button', { class: 'btn primary', onclick: () => exportFeedback(stu) }, `Exportar retorno${nNotes ? ` (${nNotes})` : ''}`),
      h('button', { class: 'btn danger', title: 'Apagar este aluno do painel', onclick: () => removeStudent(stu, () => { location.hash = '#/mentorados'; }) }, 'Apagar aluno')));
  const tabs = seg([['numeros', 'Números'], ['trades', 'Trades'], ['estudos', 'Estudos'], ['dias', 'Dias sem operar'], ['retorno', 'Retorno']], state.tab, (v) => { state.tab = v; refresh(); });
  const body = h('div', { style: { marginTop: '14px' } });
  root.replaceChildren(head, tabs, body);
  if (state.tab === 'numeros') body.replaceChildren(numbersTab(stu, refresh));
  else if (state.tab === 'trades') body.replaceChildren(tradesTab(stu, refresh));
  else if (state.tab === 'estudos') body.replaceChildren(studiesTab(stu, refresh));
  else if (state.tab === 'dias') body.replaceChildren(daysTab(stu, refresh));
  else body.replaceChildren(feedbackTab(stu, refresh, root));
}

function rename(stu, refresh) {
  const input = h('input', { value: stu.name, style: { width: '100%' } });
  modal({ title: 'Renomear aluno', body: input, actions: [{ label: 'Cancelar' }, { label: 'Salvar', kind: 'primary', onClick: async () => { stu.name = input.value.trim() || stu.name; await saveStudent(stu); refresh(); return true; } }] });
}

function numbersTab(stu, refresh) {
  const sm = summary(stu);
  const { s } = sm;
  const vio = groupBy(sm.broken.flatMap((t) => t.violations.map((v) => ({ ...t, vk: violationKind(v) }))), (x) => x.vk).sort((a, b) => b.n - a.n);
  const setups = groupBy(sm.rows, (t) => t.setup || 'Sem setup').sort((a, b) => b.total - a.total);
  const emo = groupBy(sm.rows.filter((t) => t.emotionBefore), (t) => t.emotionBefore).sort((a, b) => b.total - a.total);
  const plan = stu.settings?.plan;
  const reviews = Object.entries(stu.settings?.reviews || {}).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 4);
  const outTotal = sm.rows.filter((t) => t.followedPlan === 'nao').reduce((a, t) => a + (t.net || 0), 0);
  return h('div', {},
    h('div', { class: 'row', style: { marginBottom: '12px' } }, seg(PERIODS, state.period, (v) => { state.period = v; refresh(); }), h('span', { class: 'hint' }, 'só trades reais')),
    h('div', { class: 'cards' },
      card('Resultado', money(s.total), `${s.n} trades fechados`, signClass(s.total)),
      card('Taxa de acerto', s.winRate != null ? fmt(s.winRate * 100, 1) + '%' : '—', `${s.wins} ganhos · ${s.losses} perdas`),
      card('Payoff', s.payoff != null ? fmt(s.payoff, 2) : '—', `ganho médio ${money(s.avgWin)} · perda média ${money(s.avgLoss)}`),
      card('Expectativa por trade', money(s.expectancy), '', signClass(s.expectancy)),
      card('Drawdown máximo', money(s.maxDD), '', s.maxDD ? 'neg' : ''),
      card('R médio', s.avgR != null ? fmt(s.avgR, 2) + 'R' : '—', 'só trades com stop', signClass(s.avgR)),
      card('Dentro do plano', sm.planned ? fmt((sm.inPlan / sm.planned) * 100, 0) + '%' : '—', sm.planned ? `fora do plano: ${money(outTotal)}` : 'aluno não preenche'),
      card('Dias sem operar', sm.days.length, `${sm.days.filter((d) => d.decision === 'certo').length} de fora com acerto · ${sm.days.filter((d) => d.decision === 'perdi').length} oportunidade(s) perdida(s)`)),
    h('div', { class: 'grid-2' },
      h('div', { class: 'panel' }, h('h3', {}, 'Quebras de plano mais comuns'),
        vio.length ? h('table', {}, h('tbody', {}, vio.map((g) => h('tr', {}, h('td', {}, g.key), h('td', { class: 'num' }, `${g.n}×`), h('td', { class: 'num ' + signClass(g.total) }, money(g.total)))))) : h('p', { class: 'muted' }, 'Nenhuma quebra registrada no período.')),
      h('div', { class: 'panel' }, h('h3', {}, 'Resultado por setup'), barList(setups))),
    h('div', { class: 'grid-2' },
      h('div', { class: 'panel' }, h('h3', {}, 'Erros mais comuns'),
        sm.errGroups.length ? barList(sm.errGroups) : h('p', { class: 'muted' }, sm.tagged.length ? 'Nenhum erro marcado no período.' : 'O aluno ainda não marca os erros nos trades.')),
      h('div', { class: 'panel' }, h('h3', {}, 'Sem erro x com erro'),
        sm.tagged.length ? h('div', { class: 'kv', style: { gridTemplateColumns: 'repeat(2, 1fr)' } },
          h('div', {}, h('span', {}, 'Operados sem erro'), h('b', { class: 'pos' }, `${sm.clean.length} de ${sm.tagged.length} (${fmt((sm.clean.length / sm.tagged.length) * 100, 0)}%)`)),
          h('div', {}, h('span', {}, 'Resultado sem erro'), h('b', { class: signClass(sm.clean.reduce((a, t) => a + (t.net || 0), 0)) }, money(sm.clean.reduce((a, t) => a + (t.net || 0), 0)))),
          h('div', {}, h('span', {}, 'Com algum erro'), h('b', {}, String(sm.tagged.length - sm.clean.length))),
          h('div', {}, h('span', {}, 'Resultado com erro'), h('b', { class: signClass(sm.tagged.filter((t) => !sm.clean.includes(t)).reduce((a, t) => a + (t.net || 0), 0)) }, money(sm.tagged.filter((t) => !sm.clean.includes(t)).reduce((a, t) => a + (t.net || 0), 0)))))
          : h('p', { class: 'muted' }, 'Sem trades etiquetados no período.'))),
    h('div', { class: 'grid-2' },
      h('div', { class: 'panel' }, h('h3', {}, 'Plano do aluno'),
        plan ? h('div', { class: 'kv', style: { gridTemplateColumns: 'repeat(2, 1fr)' } },
          h('div', {}, h('span', {}, 'Plano ativo'), h('b', {}, plan.active ? 'Sim' : 'Não')),
          h('div', {}, h('span', {}, 'Risco por trade'), h('b', {}, money(plan.riskPerTrade || 0))),
          h('div', {}, h('span', {}, 'Perda máxima do dia'), h('b', {}, money(plan.maxDailyLoss || 0))),
          h('div', {}, h('span', {}, 'Limite de trades'), h('b', {}, plan.maxTradesPerDay || '—')),
          h('div', {}, h('span', {}, 'Horário'), h('b', {}, `${plan.startTime || '—'} às ${plan.endTime || '—'}`)),
          h('div', {}, h('span', {}, 'Setups do plano'), h('b', {}, (plan.setups || []).join(', ') || '—'))) : h('p', { class: 'muted' }, 'O aluno ainda não preencheu o plano.'),
        plan?.rules ? h('div', { class: 'note' }, plan.rules) : null),
      h('div', { class: 'panel' }, h('h3', {}, 'Emoção antes da entrada'), emo.length ? barList(emo) : h('p', { class: 'muted' }, 'O aluno não preenche a emoção.'))),
    h('div', { class: 'panel' }, h('h3', {}, 'Últimas revisões semanais'),
      reviews.length ? reviews.map(([wk, r]) => h('div', { class: 'note' },
        h('b', {}, `Semana de ${wk.split('-').reverse().join('/')}`), r.rating ? ` · disciplina ${r.rating}/5` : '',
        r.worked ? h('div', {}, 'Funcionou: ', r.worked) : null,
        r.cut ? h('div', {}, 'Vai cortar: ', r.cut) : null,
        r.focus ? h('div', {}, 'Foco: ', r.focus) : null)) : h('p', { class: 'muted' }, 'Nenhuma revisão semanal.')));
}

function tradesTab(stu, refresh) {
  const all = studentTrades(stu).filter((t) => (state.kind === 'all' || (t.kind || 'real') === state.kind) && inPeriod(t.entryAt));
  return h('div', {},
    h('div', { class: 'row', style: { marginBottom: '12px' } },
      seg(PERIODS, state.period, (v) => { state.period = v; refresh(); }),
      seg([['real', 'Reais'], ['estudo', 'Estudos'], ['all', 'Todos']], state.kind, (v) => { state.kind = v; refresh(); })),
    all.length ? h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Data', 'Ativo', 'Lado', 'Resultado', 'R', 'Setup', 'Plano', ''].map((c, i) => h('th', { class: i === 3 || i === 4 ? 'num' : '' }, c)))),
      h('tbody', {}, all.map((t) => h('tr', { class: 'click', onclick: () => tradeModal(stu, t, refresh) },
        h('td', {}, dateTime(t.entryAt)),
        h('td', {}, h('b', {}, t.assetCode), t.kind === 'estudo' ? h('span', { class: 'tag study', style: { marginLeft: '6px' } }, 'estudo') : null),
        h('td', {}, h('span', { class: 'tag ' + (t.side === 'V' ? 'v' : 'c') }, t.side === 'V' ? 'Venda' : 'Compra')),
        h('td', { class: 'num ' + signClass(t.net) }, t.open ? 'aberto' : money(t.net, t.currency)),
        h('td', { class: 'num ' + signClass(t.r) }, t.r != null ? fmt(t.r, 2) : '—'),
        h('td', {}, t.setup || h('span', { class: 'muted' }, '—')),
        h('td', {}, t.violations?.length ? h('span', { class: 'neg', title: t.violations.join('\n') }, '⚠ ' + t.violations.length) : t.followedPlan === 'sim' ? '✓' : t.followedPlan === 'nao' ? h('span', { class: 'neg' }, '✗') : ''),
        h('td', {}, stu.notes?.[`trade:${t.id}`] ? h('span', { class: 'tag', title: 'Você comentou' }, '💬') : '')))))) : h('p', { class: 'muted' }, 'Nenhum trade no período.'));
}

async function tradeModal(stu, t, refresh) {
  const kv = (k, v, cls = '') => h('div', {}, h('span', {}, k), h('b', { class: cls }, v));
  const yesNo = (v) => (v === 'sim' ? 'Sim' : v === 'nao' ? 'Não' : '—');
  modal({
    title: `${stu.name} · ${t.assetCode} ${t.side === 'V' ? 'Venda' : 'Compra'} · ${dateTime(t.entryAt)}`,
    wide: true,
    onClose: refresh,
    body: h('div', {},
      h('div', { class: 'kv' },
        kv('Resultado', t.open ? 'aberto' : money(t.net, t.currency), signClass(t.net)),
        kv('Resultado em R', t.r != null ? fmt(t.r, 2) + 'R' : '—', signClass(t.r)),
        kv('Pontos', t.open ? '—' : fmt(t.points, 5), signClass(t.points)),
        kv('Entrada', fmt(t.entryPrice, 5)), kv('Stop', t.stop !== '' && t.stop != null ? fmt(t.stop, 5) : '—'), kv('Saída', t.open ? '—' : fmt(t.exitPrice, 5)),
        kv('Quantidade', fmt(t.qty, 4)), kv('Setup', t.setup || '—'), kv('Tendência maior', t.trend || '—'),
        kv('Fase de Wyckoff', t.wyckoff || '—'), kv('Emoção antes / depois', `${t.emotionBefore || '—'} / ${t.emotionAfter || '—'}`), kv('Seguiu o plano', yesNo(t.followedPlan)),
        kv('Erros', (t.errors || []).join(', ') || '—'),
        kv('Respeitou o stop', yesNo(t.respectedStop)), kv('Nota da execução', t.rating ? '★'.repeat(t.rating) : '—'), kv('Notícia', t.news || '—')),
      t.violations?.length ? h('div', { class: 'callout danger' }, h('b', {}, 'Fora do plano'), h('ul', { style: { margin: '6px 0 0', paddingLeft: '18px' } }, t.violations.map((v) => h('li', {}, v)))) : null,
      t.notes ? [h('b', {}, 'Por que entrou'), h('div', { class: 'note' }, t.notes)] : null,
      t.lesson ? [h('b', {}, 'O que aprendeu'), h('div', { class: 'note' }, t.lesson)] : null,
      await shots(stu, t.id, (i) => (i.moment === 'depois' ? 'Depois / saída' : 'Antes / entrada')),
      commentBox(stu, 'trade', t.id, `${t.assetCode} ${dateTime(t.entryAt)}`)),
    actions: [{ label: 'Fechar' }],
  });
}

function studiesTab(stu, refresh) {
  const list = [...(stu.studies || [])].sort((a, b) => (b.date || b.createdAt) - (a.date || a.createdAt));
  if (!list.length) return h('p', { class: 'muted' }, 'O aluno não tem estudos.');
  const typeLabel = (v) => ({ replay: 'Replay', backtest: 'Backtest' }[v] || 'Marcação');
  const trades = studentTrades(stu);
  return h('div', { class: 'study-grid' }, list.map((s) => {
    const entries = trades.filter((t) => t.studyId === s.id);
    const total = entries.filter((t) => !t.open).reduce((a, t) => a + (t.netBRL || 0), 0);
    return h('div', { class: 'study', onclick: () => studyModal(stu, s, entries, refresh) },
      h('div', { class: 'info' },
        h('b', {}, s.title || 'Sem título'),
        h('div', { class: 'muted' }, [typeLabel(s.studyType), s.asset, dateOnly(s.date || s.createdAt)].filter(Boolean).join(' · ')),
        s.studyType ? h('div', { class: 'muted', style: { fontSize: '12.5px' } }, s.hadTrade === 'nao' ? 'sem entrada' : entries.length ? [`${entries.length} entrada(s) · `, h('span', { class: signClass(total) }, money(total))] : '') : null,
        stu.notes?.[`study:${s.id}`] ? h('span', { class: 'tag' }, '💬 comentado') : null,
        h('div', { class: 'tags' }, (s.tags || []).map((t) => h('span', { class: 'tag' }, t)))));
  }));
}

async function studyModal(stu, s, entries, refresh) {
  modal({
    title: `${stu.name} · ${s.title || 'Estudo'}`,
    wide: true,
    onClose: refresh,
    body: h('div', {},
      h('div', { class: 'muted', style: { marginBottom: '10px' } }, [s.asset, dateOnly(s.date || s.createdAt), ...(s.tags || [])].filter(Boolean).join(' · ')),
      s.hadTrade === 'nao' && s.noTradeReason ? h('div', { class: 'note' }, h('b', {}, 'Por que não entrou: '), s.noTradeReason) : null,
      entries.length ? h('table', { style: { marginBottom: '12px' } }, h('tbody', {}, entries.map((t) => h('tr', {},
        h('td', {}, dateTime(t.entryAt)), h('td', {}, `${t.side === 'V' ? 'Venda' : 'Compra'} ${t.assetCode}`), h('td', {}, t.setup || '—'),
        h('td', { class: 'num ' + signClass(t.net) }, t.open ? 'aberto' : money(t.net, t.currency)),
        h('td', { class: 'num ' + signClass(t.r) }, t.r != null ? fmt(t.r, 2) + 'R' : '—'))))) : null,
      s.notes ? h('div', { class: 'note' }, s.notes) : null,
      await shots(stu, s.id),
      commentBox(stu, 'study', s.id, s.title || 'Estudo')),
    actions: [{ label: 'Fechar' }],
  });
}

function daysTab(stu, refresh) {
  const list = (stu.days || []).filter((d) => inPeriod(dayMs(d.date))).sort((a, b) => b.date.localeCompare(a.date));
  return h('div', {},
    h('div', { class: 'row', style: { marginBottom: '12px' } }, seg(PERIODS, state.period, (v) => { state.period = v; refresh(); })),
    list.length ? h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Dia', 'Ativos', 'Por que não entrou', 'Ficar de fora foi', ''].map((c) => h('th', {}, c)))),
      h('tbody', {}, list.map((d) => h('tr', { class: 'click', onclick: () => dayModal(stu, d, refresh) },
        h('td', {}, dayLabel(d.date)), h('td', {}, d.assets || '—'), h('td', { class: 'clip' }, d.reason),
        h('td', {}, d.decision ? decisionLabel(d.decision) : '—'),
        h('td', {}, stu.notes?.[`day:${d.id}`] ? h('span', { class: 'tag' }, '💬') : '')))))) : h('p', { class: 'muted' }, 'Nenhum dia sem operar no período.'));
}

async function dayModal(stu, d, refresh) {
  const block = (t, x) => (x ? [h('b', {}, t), h('div', { class: 'note' }, x)] : null);
  modal({
    title: `${stu.name} · sem operar · ${dayLabel(d.date)}`,
    wide: true,
    onClose: refresh,
    body: h('div', {},
      h('div', { class: 'row', style: { marginBottom: '10px' } }, d.assets ? h('span', { class: 'tag' }, d.assets) : null, d.decision ? h('span', { class: 'tag' }, decisionLabel(d.decision)) : null, d.emotion ? h('span', { class: 'tag' }, d.emotion) : null),
      block('Por que não entrou', d.reason), block('O que esperava', d.expected), block('O que o preço fez', d.happened), block('O que aprendeu', d.lesson),
      await shots(stu, d.id),
      commentBox(stu, 'day', d.id, `Sem operar ${dayLabel(d.date)}`)),
    actions: [{ label: 'Fechar' }],
  });
}

function feedbackTab(stu, refresh, root) {
  const ta = h('textarea', { placeholder: 'Recado geral para o aluno: o que está indo bem, o que corrigir, o foco das próximas semanas...', style: { minHeight: '120px', width: '100%' } }, stu.general || '');
  const notes = Object.entries(stu.notes || {}).sort((a, b) => b[1].at - a[1].at);
  const kindLabel = { trade: 'Trade', study: 'Estudo', day: 'Sem operar' };
  return h('div', {},
    h('div', { class: 'panel' }, h('h3', {}, 'Recado geral'), ta,
      h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn primary', onclick: async () => { const s = await setGeneral(stu.id, ta.value); Object.assign(stu, s); toast('Recado salvo.', 'ok'); } }, 'Salvar recado'))),
    h('div', { class: 'panel' }, h('h3', {}, `Comentários nos itens (${notes.length})`),
      notes.length ? h('table', {}, h('tbody', {}, notes.map(([key, n]) => h('tr', {},
        h('td', {}, h('span', { class: 'tag' }, kindLabel[n.kind] || n.kind), ' ', n.label || ''),
        h('td', { class: 'clip' }, n.text),
        h('td', { class: 'muted' }, dateTime(n.at)),
        h('td', {}, h('button', { class: 'icon-btn', title: 'Apagar comentário', onclick: async () => { await setNote(stu.id, n.kind, n.refId, ''); refresh(); } }, '✕'))))))
        : h('p', { class: 'muted' }, 'Comente nos trades, estudos e dias sem operar do aluno; os comentários aparecem aqui.')),
    h('div', { class: 'callout info' }, 'Para devolver: clique em ', h('b', {}, 'Exportar retorno'), ' e envie o arquivo .json ao aluno. Ele importa em Configurações → Mentoria → "Importar retorno do mentor" e vê seus comentários em cada item. Seu nome no retorno vem de Configurações → Preferências.'),
    h('div', { class: 'row', style: { marginTop: '14px' } },
      h('button', { class: 'btn danger', onclick: () => removeStudent(stu, () => { location.hash = '#/mentorados'; }) }, 'Apagar aluno')));
}

async function exportFeedback(stu) {
  const fb = await buildFeedback(stu);
  if (!fb.general && !fb.notes.length) { toast('Ainda não há comentários para devolver.', 'err'); return; }
  const slug = stu.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'aluno';
  const path = await saveFile(`retorno-mentor-${slug}-${new Date().toISOString().slice(0, 10)}.json`, new TextEncoder().encode(JSON.stringify(fb, null, 1)), 'Retorno do mentor', 'json');
  if (path) toast('Retorno salvo. Envie o arquivo ao aluno.', 'ok');
}

// Resumo em texto para o Pavio analisar o aluno
function studentText(stu) {
  const prev = state.period;
  state.period = '90d';
  const sm = summary(stu);
  state.period = prev;
  const { s } = sm;
  const vio = groupBy(sm.broken.flatMap((t) => t.violations.map((v) => ({ ...t, vk: violationKind(v) }))), (x) => x.vk).sort((a, b) => b.n - a.n);
  const setups = groupBy(sm.rows, (t) => t.setup || 'Sem setup').sort((a, b) => b.n - a.n).slice(0, 6);
  const emo = groupBy(sm.rows.filter((t) => t.emotionBefore), (t) => t.emotionBefore).sort((a, b) => b.n - a.n).slice(0, 5);
  const lines = [
    `Últimos 90 dias: ${s.n} trades reais, resultado ${money(s.total)}, acerto ${s.winRate != null ? fmt(s.winRate * 100, 0) + '%' : '—'}, payoff ${s.payoff != null ? fmt(s.payoff, 2) : '—'}, R médio ${s.avgR != null ? fmt(s.avgR, 2) : '—'}, drawdown máximo ${money(s.maxDD)}, maior sequência de perdas ${s.maxLossStreak}.`,
    `Dentro do plano: ${sm.planned ? fmt((sm.inPlan / sm.planned) * 100, 0) + '%' : 'não preenchido'}. Quebras de plano: ${vio.map((g) => `${g.key} (${g.n}x, ${money(g.total)})`).join('; ') || 'nenhuma'}.`,
    `Setups: ${setups.map((g) => `${g.key} (${g.n} trades, ${money(g.total)})`).join('; ') || '—'}.`,
    `Erros marcados: ${sm.errGroups.map((g) => `${g.key} (${g.n}x, ${money(g.total)})`).join('; ') || 'nenhum'}; operados sem erro: ${sm.clean.length} de ${sm.tagged.length} etiquetados.`,
    `Emoção antes da entrada: ${emo.map((g) => `${g.key} (${g.n} trades, ${money(g.total)})`).join('; ') || 'não preenchida'}.`,
    `Dias sem operar: ${sm.days.length} (${sm.days.filter((d) => d.decision === 'certo').length} avaliados como acerto, ${sm.days.filter((d) => d.decision === 'perdi').length} como oportunidade perdida).`,
    `Estudos: ${(stu.studies || []).length} no total.`,
  ];
  return lines.join('\n');
}
