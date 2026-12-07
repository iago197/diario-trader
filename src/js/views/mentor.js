// Trader de IA: conversas guardadas no PC, com análise didática de prints.
import { h, toast, blobUrl, imageViewer, imagesFromPaste, shrinkImage, pickFile, renderMarkdown, confirmBox, money, fmt, dateTime } from '../ui.js';
import { ask, friendlyError, getKey } from '../ai.js';
import { enrichedTrades } from '../store.js';
import { stats, groupBy } from '../calc.js';
import * as db from '../db.js';

let currentId = null;
let pending = null; // conversa iniciada a partir de um trade ou estudo

const SUGGESTIONS = [
  'O que é um Order Block e o que o torna válido?',
  'Quais são as fases de um esquema de acumulação de Wyckoff?',
  'Qual a diferença entre BOS e CHoCH?',
  'Como identificar um Fair Value Gap de qualidade?',
  'Como calcular o tamanho da posição pelo risco?',
  'Como lidar com a vontade de recuperar uma perda?',
];

export async function render(root) {
  const chats = (await db.getAll('chats')).sort((a, b) => b.updatedAt - a.updatedAt);
  if (pending) {
    const p = pending; pending = null;
    const chat = await newChat(p.title);
    currentId = chat.id;
    await draw(root, await db.getAll('chats'));
    await send(root, p.text, p.images);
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
    msgs.append(h('div', { class: 'empty' },
      h('h3', {}, 'Trader Mentor'),
      h('p', {}, 'Tire dúvidas de Wyckoff, SMC, análise técnica, gestão de risco e psicologia, ou cole um print com a sua marcação para uma análise didática.'),
      hasKey ? h('div', { class: 'suggestions' }, SUGGESTIONS.map((s) => h('button', { onclick: () => send(root, s, []) }, s)))
        : h('div', { class: 'callout' }, 'Para conversar, cole a sua chave gratuita do Google AI Studio em ', h('a', { href: '#/config' }, 'Configurações'), '. Leva 1 minuto.')));
  } else {
    for (const m of chat.messages) msgs.append(await bubble(m));
  }

  const attached = [];
  const thumbs = h('div', { class: 'thumbs' });
  const drawThumbs = () => thumbs.replaceChildren(...attached.map((b, i) => h('div', { class: 'thumb', style: { width: '110px', height: '70px' } },
    h('img', { src: blobUrl(b), onclick: () => imageViewer(b) }),
    h('button', { class: 'x', onclick: () => { attached.splice(i, 1); drawThumbs(); } }, '✕'))));
  const addImg = async (f) => { attached.push(await shrinkImage(f, 1600)); drawThumbs(); };

  const ta = h('textarea', { placeholder: 'Pergunte algo ou cole um print (Ctrl+V)... Enter envia, Shift+Enter quebra a linha', rows: 2 });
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
      h('button', { class: 'btn primary', id: 'send-btn', onclick: go, disabled: !hasKey }, 'Enviar')));

  root.replaceChildren(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Trader de IA'), h('div', { class: 'sub' }, 'Mentor didático de Wyckoff, SMC e análise técnica'))),
    h('div', { class: 'chat-layout' }, list, h('div', { class: 'chat' }, msgs, composer)));
  msgs.scrollTop = msgs.scrollHeight;
  if (hasKey) ta.focus();
}

async function bubble(m) {
  const imgs = [];
  for (const id of m.imageIds || []) {
    const img = await db.get('images', id);
    if (img) imgs.push(h('img', { src: blobUrl(img.blob), onclick: () => imageViewer(img.blob) }));
  }
  if (m.role === 'model') return h('div', { class: 'msg model', html: renderMarkdown(m.text) });
  return h('div', { class: 'msg user' }, imgs, m.display || m.text);
}

async function send(root, text, images) {
  if (!(await getKey())) { toast('Cole sua chave da IA em Configurações.', 'err'); location.hash = '#/config'; return; }
  let chat = currentId ? await db.get('chats', currentId) : null;
  if (!chat) { chat = await newChat(); currentId = chat.id; }
  const imageIds = [];
  for (const b of images) imageIds.push((await db.addImage(chat.id, b, 'chat')).id);
  const userMsg = { role: 'user', text: text.text || text, display: text.display, imageIds, at: Date.now() };
  chat.messages.push(userMsg);
  if (chat.title === 'Nova conversa') chat.title = (userMsg.display || userMsg.text).slice(0, 48);
  chat.updatedAt = Date.now();
  await db.put('chats', chat);
  await draw(root, await db.getAll('chats'));

  const box = document.getElementById('msgs');
  const thinking = h('div', { class: 'msg model thinking' }, 'O trader está analisando...');
  box?.append(thinking);
  if (box) box.scrollTop = box.scrollHeight;
  const btn = document.getElementById('send-btn');
  if (btn) btn.disabled = true;

  try {
    // histórico: últimas 12 mensagens, imagens só das 4 mais recentes que tiverem imagem
    const recent = chat.messages.slice(-12);
    const withImgIdx = recent.map((m, i) => (m.imageIds?.length ? i : -1)).filter((i) => i >= 0).slice(-4);
    const payload = [];
    for (let i = 0; i < recent.length; i++) {
      const m = recent[i];
      const blobs = [];
      if (withImgIdx.includes(i)) for (const id of m.imageIds) { const img = await db.get('images', id); if (img) blobs.push(img.blob); }
      payload.push({ role: m.role, text: m.text, images: blobs });
    }
    const { text: answer } = await ask(payload, await studentContext());
    chat.messages.push({ role: 'model', text: answer, at: Date.now() });
  } catch (e) {
    const msg = e.code === 'nokey' ? 'Cole sua chave da IA em Configurações.' : friendlyError(e);
    chat.messages.push({ role: 'model', text: '⚠️ ' + msg, at: Date.now(), error: true });
  }
  chat.updatedAt = Date.now();
  await db.put('chats', chat);
  if (location.hash.startsWith('#/mentor')) await draw(root, await db.getAll('chats'));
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
