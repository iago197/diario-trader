// Trader de IA: conversas guardadas no PC, com análise didática de prints.
import { h, toast, blobUrl, imageViewer, imagesFromPaste, shrinkImage, pickFile, renderMarkdown, confirmBox, money, fmt, dateTime } from '../ui.js';
import { ask, friendlyError, getKey } from '../ai.js';
import { enrichedTrades, noTradeDays } from '../store.js';
import { stats, groupBy } from '../calc.js';
import * as db from '../db.js';
import { matchConcept, getConcept } from '../library.js';
import { renderChart, sanitizeExample } from '../chartsvg.js';
import { parseAnswer, drawAnnotations, sanitizeMarks } from '../annotate.js';
import { saveStudy } from '../store.js';
import { pavioSVG, MENTOR_NAME } from '../brand.js';
import { getPlan, todayStatus } from '../plan.js';

let currentId = null;
let pending = null; // conversa iniciada a partir de um trade ou estudo

const TIPS = [
  'Registre o porquê da entrada, não só o resultado. É isso que ensina.',
  'Um Order Block sem deslocamento é só mais um candle.',
  'Topos iguais não são resistência: são liquidez esperando para ser capturada.',
  'Stop é o preço de estar errado. Respeite-o e siga em frente.',
  'Menos trades, mais critério. O mercado paga paciência.',
  'Acerto baixo funciona quando o payoff compensa. Olhe a expectativa.',
  'Wyckoff é contexto: primeiro a fase, depois o gatilho.',
  'Dia de notícia de 3 estrelas? Confira o horário antes de abrir o gráfico.',
];

function typeInto(el, text, done) {
  clearInterval(el._t);
  el.textContent = '';
  const caret = h('span', { class: 'caret' });
  const span = h('span');
  el.append(span, caret);
  let i = 0;
  el._t = setInterval(() => {
    span.textContent = text.slice(0, ++i);
    if (i >= text.length) { clearInterval(el._t); setTimeout(() => caret.remove(), 600); done && done(); }
  }, 18);
}

async function greeting(hasKey) {
  const hr = new Date().getHours();
  const hi = hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
  let extra = 'Pode perguntar sobre um conceito, pedir a revisão de um trade ou colar um print para eu marcar o gráfico.';
  try {
    const trades = await enrichedTrades();
    const plan = await getPlan();
    const st = plan.active ? todayStatus(trades, plan) : null;
    if (st && st.lossHit) extra = 'Você já bateu a perda máxima de hoje. Que tal revisarmos os trades em vez de operar?';
    else if (st && st.count) extra = `Vi que você tem ${st.count} trade(s) hoje. Quer que eu revise algum? É só abrir o trade e clicar em "Pedir revisão ao Pavio".`;
    else if (!trades.length) extra = 'Você ainda não registrou trades. Posso explicar qualquer conceito da Biblioteca enquanto isso.';
  } catch { /* segue com a saudação padrão */ }
  if (!hasKey) extra += ' Para análises livres, ative minha chave em Configurações.';
  return `${hi}! Eu sou o Pavio. Como posso ajudar hoje? ${extra}`;
}

const SUGGESTIONS = [
  'O que é um Order Block e o que o torna válido?',
  'Quais são as fases de um esquema de acumulação de Wyckoff?',
  'Qual a diferença entre BOS e CHoCH?',
  'Como identificar um Fair Value Gap de qualidade?',
  'Como calcular o tamanho da posição pelo risco?',
  'Como funciona uma captura de liquidez?',
  'Como lidar com a vontade de recuperar uma perda?',
];

export async function render(root) {
  const chats = (await db.getAll('chats')).sort((a, b) => b.updatedAt - a.updatedAt);
  if (pending) {
    const p = pending; pending = null;
    const chat = await newChat(p.title);
    currentId = chat.id;
    await draw(root, await db.getAll('chats'));
    await send(root, p.text, p.images, p.opts || {});
    return;
  }
  if (!currentId || !chats.some((c) => c.id === currentId)) currentId = chats[0]?.id || null;
  await draw(root, chats);
}

async function newChat(title = 'Nova conversa') {
  const chat = { id: db.uid(), title, messages: [], createdAt: Date.now(), updatedAt: Date.now() };
  await db.put('chats', chat);
  return chat;
}

async function draw(root, chats) {
  chats = chats.sort((a, b) => b.updatedAt - a.updatedAt);
  const hasKey = !!(await getKey());
  const chat = chats.find((c) => c.id === currentId) || null;

  const list = h('div', { class: 'chat-list' },
    h('button', { class: 'btn primary', style: { width: '100%', marginBottom: '8px' }, onclick: async () => { currentId = (await newChat()).id; render(root); } }, '+ Nova conversa'),
    chats.map((c) => h('div', { class: 'item' + (c.id === currentId ? ' on' : ''), onclick: () => { currentId = c.id; render(root); }, title: c.title },
      h('span', {}, c.title),
      h('button', { class: 'icon-btn', title: 'Apagar conversa', onclick: async (e) => {
        e.stopPropagation();
        if (await confirmBox('Apagar conversa', 'Apagar esta conversa?', 'Apagar', true)) {
          await db.deleteImagesOf(c.id); await db.del('chats', c.id);
          if (currentId === c.id) currentId = null;
          render(root);
        }
      } }, '✕'))));

  const msgs = h('div', { class: 'msgs', id: 'msgs' });
  if (!chat || !chat.messages.length) {
    const speech = h('div', { class: 'speech' });
    const mascot = h('div', { class: 'mascot', title: 'Clique no Pavio para uma dica', html: pavioSVG(110, 'hello') });
    mascot.addEventListener('click', () => {
      const svg = mascot.querySelector('svg');
      svg.classList.remove('hello', 'happy'); void svg.getBoundingClientRect(); svg.classList.add('happy');
      typeInto(speech, TIPS[Math.floor(Math.random() * TIPS.length)]);
    });
    const chips = h('div', { class: 'suggestions' });
    msgs.append(h('div', { class: 'pavio-hello' }, mascot, speech, chips,
      hasKey ? null : h('div', { class: 'callout', style: { marginTop: '6px' } }, 'As perguntas da Biblioteca funcionam sem chave. Para análises de print e perguntas livres, cole a sua chave gratuita do Google AI Studio em ', h('a', { href: '#/config' }, 'Configurações'), '.')));
    greeting(hasKey).then((text) => typeInto(speech, text, () => {
      chips.replaceChildren(...SUGGESTIONS.map((q, i) => h('button', { style: { animationDelay: `${i * 70}ms` }, onclick: () => send(root, q, []) }, q)));
    }));
  } else {
    for (const m of chat.messages) msgs.append(withAvatar(m, await bubble(root, m)));
  }

  const attached = [];
  const thumbs = h('div', { class: 'thumbs' });
  const drawThumbs = () => thumbs.replaceChildren(...attached.map((b, i) => h('div', { class: 'thumb', style: { width: '110px', height: '70px' } },
    h('img', { src: blobUrl(b), onclick: () => imageViewer(b) }),
    h('button', { class: 'x', onclick: () => { attached.splice(i, 1); drawThumbs(); } }, '✕'))));
  const addImg = async (f) => { attached.push(await shrinkImage(f, 1600)); drawThumbs(); };

  const ta = h('textarea', { placeholder: 'Pergunte algo ou cole um print (Ctrl+V) para o Pavio marcar o gráfico... Enter envia', rows: 2 });
  const go = () => {
    const text = ta.value.trim();
    if (!text && !attached.length) return;
    send(root, text || 'Analise este print de forma didática: o que está correto na marcação, o que falta e o que devo estudar.', [...attached]);
  };
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
  ta.addEventListener('paste', (e) => { const imgs = imagesFromPaste(e); if (imgs.length) { e.preventDefault(); imgs.forEach(addImg); } });
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 180) + 'px'; });

  const composer = h('div', { class: 'composer' }, thumbs, ta,
    h('div', { class: 'row' },
      h('div', { class: 'row', style: { flex: '1', minWidth: '0', flexWrap: 'nowrap' } },
        h('button', { class: 'btn small', onclick: async () => { const f = await pickFile('image/*'); if (f) addImg(f); } }, '📎 Anexar print'),
        h('span', { class: 'disclaimer' }, 'Conteúdo educacional. Não é recomendação de investimento. Não envie prints com saldo ou dados da conta.')),
      h('button', { class: 'btn primary', id: 'send-btn', onclick: go }, 'Enviar')));

  root.replaceChildren(
    h('div', { class: 'page-head' }, h('div', { class: 'mentor-head', html: pavioSVG(40, 'idle') + `<div><h1 style="margin:0">${MENTOR_NAME}</h1><div class="sub">Seu mentor de IA: Wyckoff, SMC e análise técnica</div></div>` })),
    h('div', { class: 'chat-layout' }, list, h('div', { class: 'chat' }, msgs, composer)));
  // mostra o começo da última resposta (respostas com gráfico são longas)
  const last = msgs.lastElementChild;
  msgs.scrollTop = last && last.classList.contains('model') ? Math.max(0, last.offsetTop - msgs.offsetTop - 12) : msgs.scrollHeight;
  ta.focus();
}

function withAvatar(m, el) {
  if (m.role === 'user') return el;
  return h('div', { class: 'msg-row model' }, h('div', { class: 'avatar', html: pavioSVG(m.thinking ? 46 : 34, m.thinking ? 'thinking' : '') }), el);
}

async function bubble(root, m) {
  if (m.role === 'library') {
    const c = getConcept(m.conceptId);
    if (!c) return h('div', { class: 'msg model' }, m.text || '');
    return h('div', { class: 'msg model lib' },
      h('div', { class: 'lib-badge' }, '📚 Biblioteca · resposta pronta, sem usar IA'),
      h('div', { html: renderMarkdown(c.text) }),
      c.charts.map((f) => h('div', { class: 'edu-wrap', html: renderChart(f()) })),
      h('div', { class: 'row', style: { marginTop: '10px' } },
        h('button', { class: 'btn small', onclick: () => send(root, { text: `Aprofunde a explicação sobre ${c.title} com exemplos práticos de como eu aplico isso no day trade, e mostre um exemplo diferente do da biblioteca.`, display: `Aprofundar: ${c.title}` }, [], { forceAI: true }) }, '✦ Aprofundar com o Pavio'),
        h('a', { class: 'btn small ghost', href: '#/biblioteca?c=' + c.id }, 'Abrir na Biblioteca')));
  }
  const imgs = [];
  for (const id of m.imageIds || []) {
    const img = await db.get('images', id);
    if (img) imgs.push(img);
  }
  if (m.role !== 'model') {
    return h('div', { class: 'msg user' }, imgs.map((i) => h('img', { src: blobUrl(i.blob), onclick: () => imageViewer(i.blob) })), m.display || m.text);
  }
  const p = parseAnswer(m.text);
  const parts = [h('div', { html: renderMarkdown(p.clean) })];
  for (const id of [...new Set(p.concepts)]) {
    const c = getConcept(id);
    if (c) c.charts.forEach((f) => parts.push(h('div', { class: 'edu-wrap', html: renderChart(f()) })));
  }
  for (const raw of p.examples) {
    const ex = sanitizeExample(raw);
    if (ex) parts.push(h('div', { class: 'edu-wrap', html: renderChart(ex) }));
  }
  if (imgs.length) {
    parts.push(h('div', { class: 'annotated' },
      imgs.map((i) => h('img', { src: blobUrl(i.blob), onclick: () => imageViewer(i.blob), title: 'Clique para ampliar' })),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: async () => {
          const st = await saveStudy({ title: 'Análise do trader de IA', asset: '', date: Date.now(), tags: ['Análise da IA'], notes: p.clean });
          for (const i of imgs) await db.addImage(st.id, i.blob, 'estudo');
          toast('Salvo em Estudos.', 'ok');
        } }, 'Salvar nos estudos'),
        h('span', { class: 'disclaimer' }, 'Marcações aproximadas, só para estudo.'))));
  }
  return h('div', { class: 'msg model' }, parts);
}

async function send(root, text, images, { forceAI = false } = {}) {
  const plain = typeof text === 'string' ? text : text.text;
  let chat = currentId ? await db.get('chats', currentId) : null;
  if (!chat) { chat = await newChat(); currentId = chat.id; }

  // 1) Pergunta conceitual que a Biblioteca responde: resposta pronta, sem gastar IA.
  const concept = !forceAI && !images.length ? matchConcept(plain) : null;
  if (!concept && !(await getKey())) { toast('Esta pergunta precisa do trader de IA. Cole sua chave em Configurações.', 'err'); location.hash = '#/config'; return; }

  const imageIds = [];
  for (const b of images) imageIds.push((await db.addImage(chat.id, b, 'chat')).id);
  const userMsg = { role: 'user', text: plain, display: text.display, imageIds, at: Date.now() };
  chat.messages.push(userMsg);
  if (chat.title === 'Nova conversa') chat.title = (userMsg.display || userMsg.text).slice(0, 48);
  chat.updatedAt = Date.now();

  if (concept) {
    chat.messages.push({ role: 'library', conceptId: concept.id, text: concept.text, at: Date.now() });
    await db.put('chats', chat);
    await draw(root, await db.getAll('chats'));
    return;
  }
  await db.put('chats', chat);
  await draw(root, await db.getAll('chats'));

  const box = document.getElementById('msgs');
  const thinking = withAvatar({ role: 'model', thinking: true }, h('div', { class: 'msg model thinking' }, images.length ? `${MENTOR_NAME} está analisando o print e marcando o gráfico...` : `${MENTOR_NAME} está pensando...`));
  box?.append(thinking);
  if (box) box.scrollTop = box.scrollHeight;
  const btn = document.getElementById('send-btn');
  if (btn) btn.disabled = true;

  try {
    // histórico: últimas 12 mensagens, imagens só das 4 mais recentes que tiverem imagem
    const recent = chat.messages.slice(-12);
    const withImgIdx = recent.map((m, i) => (m.role === 'user' && m.imageIds?.length ? i : -1)).filter((i) => i >= 0).slice(-4);
    const payload = [];
    for (let i = 0; i < recent.length; i++) {
      const m = recent[i];
      if (m.role === 'library') { payload.push({ role: 'model', text: m.text, images: [] }); continue; }
      const blobs = [];
      if (withImgIdx.includes(i)) for (const id of m.imageIds) { const img = await db.get('images', id); if (img) blobs.push(img.blob); }
      const t = m.role === 'model' ? parseAnswer(m.text).clean : m.text;
      payload.push({ role: m.role, text: t, images: blobs });
    }
    const { text: answer } = await ask(payload, await studentContext());
    const modelMsg = { role: 'model', text: answer, at: Date.now(), imageIds: [] };
    // 2) Marcações no print: desenha por cima da imagem enviada e guarda o resultado.
    const parsed = parseAnswer(answer);
    if (parsed.marks && userMsg.imageIds.length) {
      try {
        const marks = sanitizeMarks(parsed.marks);
        const srcId = userMsg.imageIds[Math.min(marks.imagem, userMsg.imageIds.length) - 1];
        const src = await db.get('images', srcId);
        if (src && marks.itens.length) {
          const drawn = await drawAnnotations(src.blob, marks);
          if (drawn) modelMsg.imageIds.push((await db.addImage(chat.id, drawn, 'marcado')).id);
        }
      } catch (err) { console.warn('marcações', err); }
    }
    chat.messages.push(modelMsg);
  } catch (e) {
    const msg = e.code === 'nokey' ? 'Cole sua chave da IA em Configurações.' : friendlyError(e);
    chat.messages.push({ role: 'model', text: '⚠️ ' + msg, at: Date.now(), error: true });
  }
  chat.updatedAt = Date.now();
  await db.put('chats', chat);
  if (location.hash.startsWith('#/mentor')) {
    await draw(root, await db.getAll('chats'));
    document.querySelector('#msgs .msg-row.model:last-of-type .pavio')?.classList.add('happy');
  }
}

// Resumo curto das estatísticas do aluno para respostas mais personalizadas.
async function studentContext() {
  try {
    const trades = (await enrichedTrades()).filter((t) => !t.open && (t.kind || 'real') === 'real' && t.entryAt > Date.now() - 90 * 864e5);
    if (trades.length < 5) return '';
    const rows = trades.map((t) => ({ ...t, net: t.netBRL, date: t.entryAt }));
    const s = stats(rows);
    const bySetup = groupBy(rows.filter((t) => t.setup), (t) => t.setup).filter((g) => g.n >= 3).sort((a, b) => b.total - a.total);
    const parts = [`Últimos 90 dias: ${s.n} trades reais, acerto ${fmt((s.winRate || 0) * 100, 0)}%, payoff ${fmt(s.payoff, 2)}, resultado ${money(s.total)}.`];
    try {
      const days = (await noTradeDays()).filter((d) => new Date(d.date + 'T12:00').getTime() > Date.now() - 90 * 864e5);
      if (days.length) parts.push(`Dias registrados sem operar: ${days.length} (${days.filter((d) => d.decision === 'certo').length} avaliados como acerto, ${days.filter((d) => d.decision === 'perdi').length} como oportunidade perdida).`);
    } catch { /* sem dias */ }
    {
      const tagged = rows.filter((t) => t.errors?.length);
      const errs = groupBy(tagged.filter((t) => !t.errors.includes('Operado sem erro')).flatMap((t) => t.errors.map((e) => ({ ...t, ek: e }))), (x) => x.ek).sort((a, b) => b.n - a.n);
      if (tagged.length) parts.push(`Erros marcados: ${errs.slice(0, 5).map((g) => `${g.key} (${g.n}x, ${money(g.total)})`).join('; ') || 'nenhum'}; operados sem erro: ${tagged.filter((t) => t.errors.includes('Operado sem erro')).length} de ${tagged.length}.`);
    }
    if (bySetup.length) parts.push('Setups: ' + bySetup.slice(0, 5).map((g) => `${g.key} (${g.n} trades, ${money(g.total)})`).join('; ') + '.');
    return parts.join(' ') + ' Use isso só se for útil para a pergunta.';
  } catch {
    return '';
  }
}

function describeTrade(t) {
  const yn = (v) => (v === 'sim' ? 'sim' : v === 'nao' ? 'não' : 'não informado');
  return [
    `Ativo: ${t.assetCode} (${t.market}) · ${t.side === 'V' ? 'venda' : 'compra'} · quantidade ${fmt(t.qty, 4)}`,
    `Entrada: ${fmt(t.entryPrice, 5)} em ${dateTime(t.entryAt)} · Saída: ${t.open ? 'aberto' : fmt(t.exitPrice, 5) + ' em ' + dateTime(t.exitAt)}`,
    `Stop: ${t.stop || 'não informado'} · Alvo: ${t.target || 'não informado'} · Resultado: ${t.open ? '—' : money(t.net, t.currency)}${t.r != null ? ` (${fmt(t.r, 2)}R)` : ''}`,
    `Setup: ${t.setup || 'não informado'} · Tendência maior: ${t.trend || '—'} · Fase de Wyckoff: ${t.wyckoff || '—'} · Sessão: ${t.session || '—'} · Tempo gráfico: ${t.timeframe || '—'}`,
    `Emoção antes/depois: ${t.emotionBefore || '—'}/${t.emotionAfter || '—'} · Seguiu o plano: ${yn(t.followedPlan)} · Respeitou o stop: ${yn(t.respectedStop)}`,
    t.errors?.length ? `Erros marcados pelo aluno: ${t.errors.join(', ')}` : '',
    t.notes ? `Motivo da entrada: ${t.notes}` : '',
    t.lesson ? `O que o aluno aprendeu: ${t.lesson}` : '',
  ].filter(Boolean).join('\n');
}

export function askMentorAboutTrade(t, imgs = []) {
  pending = {
    title: `Revisão: ${t.assetCode} ${new Date(t.entryAt).toLocaleDateString('pt-BR')}`,
    text: {
      text: 'Faça uma revisão didática deste trade que registrei no meu diário. Avalie o contexto, a execução, a gestão de risco e a disciplina, com base nos dados e nos prints. Diga o que fiz bem, o que posso melhorar e o que estudar. Não dê sinal de entrada.\n\n' + describeTrade(t),
      display: `Revisão do trade ${t.assetCode} de ${dateTime(t.entryAt)}`,
    },
    images: imgs.slice(0, 4).map((i) => i.blob),
  };
  location.hash = '#/mentor';
}

export function askMentorAboutStudy(s, imgs = []) {
  pending = {
    title: `Estudo: ${(s.title || s.asset || 'sem título').slice(0, 40)}`,
    text: {
      text: `Analise de forma didática este estudo do meu caderno. Comente as marcações dos prints (o que está correto, o que falta conferir) e as minhas anotações.\n\nTítulo: ${s.title || '—'}\nAtivo: ${s.asset || '—'}\nEtiquetas: ${(s.tags || []).join(', ') || '—'}\nAnotações: ${s.notes || '—'}`,
      display: `Análise do estudo "${s.title || s.asset || 'sem título'}"`,
    },
    images: imgs.slice(0, 4).map((i) => i.blob),
  };
  location.hash = '#/mentor';
}

export function askMentorAboutNoTrade(d, imgs = []) {
  const dec = { certo: 'acho que ficar de fora foi correto', perdi: 'acho que perdi uma oportunidade válida', incerto: 'ainda não sei se ficar de fora foi certo' }[d.decision] || '—';
  pending = {
    title: `Sem operar: ${d.date.split('-').reverse().join('/')}`,
    text: {
      text: `Hoje fiquei de fora do mercado e registrei no meu diário. Avalie de forma didática se a decisão de não entrar foi coerente com o que eu esperava e com o que o preço fez (veja o print com a minha marcação). Diga se estou sendo seletivo do jeito certo ou deixando passar oportunidades do meu próprio plano, e o que observar da próxima vez. Não dê sinal de entrada.\n\nDia: ${d.date.split('-').reverse().join('/')}\nAtivos: ${d.assets || '—'}\nPor que não entrei: ${d.reason || '—'}\nO que eu esperava: ${d.expected || '—'}\nO que o preço fez: ${d.happened || '—'}\nMinha avaliação: ${dec}\nComo eu estava: ${d.emotion || '—'}\nO que aprendi: ${d.lesson || '—'}`,
      display: `Revisão do dia sem operar (${d.date.split('-').reverse().join('/')})`,
    },
    images: imgs.slice(0, 4).map((i) => i.blob),
    opts: { forceAI: true },
  };
  location.hash = '#/mentor';
}

export function askMentorAboutReplay(s, entries = [], imgs = []) {
  const lines = entries.map((t, i) => `${i + 1}. ${t.side === 'V' ? 'Venda' : 'Compra'} ${t.assetCode} entrada ${t.entryPrice} stop ${t.stop || '—'} saída ${t.exitPrice ?? 'aberto'} → ${t.r != null ? t.r.toFixed(2) + 'R' : '—'} (${t.setup || 'sem setup'})`).join('\n');
  pending = {
    title: `Replay: ${(s.title || s.asset || 'sem título').slice(0, 40)}`,
    text: {
      text: `Analise de forma didática este ${s.studyType === 'backtest' ? 'backtest' : 'replay'} do meu caderno. Comente as marcações, as decisões e as entradas (ou a decisão de não entrar). Não dê sinal de entrada.\n\nTítulo: ${s.title || '—'}\nAtivo: ${s.asset || '—'}\nTeve entrada: ${s.hadTrade === 'sim' ? 'sim' : s.hadTrade === 'nao' ? 'não' : '—'}\n${s.hadTrade === 'nao' ? 'Por que não entrei: ' + (s.noTradeReason || '—') + '\n' : ''}Entradas:\n${lines || '—'}\nAnotações: ${s.notes || '—'}`,
      display: `Análise do replay "${s.title || s.asset || 'sem título'}"`,
    },
    images: imgs.slice(0, 4).map((i) => i.blob),
    opts: { forceAI: true },
  };
  location.hash = '#/mentor';
}

export function askMentorAboutStudent(name, text) {
  pending = {
    title: `Mentorado: ${name}`.slice(0, 50),
    text: {
      text: `Sou o mentor e estou acompanhando o aluno ${name}. Abaixo está o resumo do diário dele. Faça uma análise didática para eu usar na mentoria: pontos fortes, os 2 ou 3 problemas mais importantes (disciplina, gestão de risco, setups, emoções), o que perguntar a ele na próxima aula e 1 ou 2 exercícios práticos. Não dê sinal de entrada.\n\n${text}`,
      display: `Análise do mentorado ${name}`,
    },
    images: [],
    opts: { forceAI: true },
  };
  location.hash = '#/mentor';
}

export function askMentorAboutConcept(c) {
  pending = {
    title: `Conceito: ${c.title}`,
    text: { text: `Aprofunde a explicação sobre ${c.title} com exemplos práticos de aplicação no day trade (B3, Forex, cripto ou futuros americanos), e mostre um exemplo diferente do da biblioteca.`, display: `Aprofundar: ${c.title}` },
    images: [],
    opts: { forceAI: true },
  };
  location.hash = '#/mentor';
}

export function askMentorAboutReview(d, label) {
  pending = {
    title: `Revisão da semana ${label}`,
    text: {
      text: `Comente de forma didática a minha revisão semanal (${label}). Diga o que está bom, o que preocupa e sugira 1 ou 2 focos práticos para a próxima semana. Não dê sinal de entrada.\n\nResumo da semana: ${d.summary.join('; ')}\nO que funcionou: ${d.worked || '—'}\nO que vou repetir: ${d.repeat || '—'}\nO que vou cortar: ${d.cut || '—'}\nFoco da próxima semana: ${d.focus || '—'}\nNota de disciplina: ${d.rating || '—'}/5`,
      display: `Comentário sobre a revisão da semana ${label}`,
    },
    images: [],
    opts: { forceAI: true },
  };
  location.hash = '#/mentor';
}
