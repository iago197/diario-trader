// Lado do aluno: o retorno que o mentor devolveu (recado geral e comentários nos itens).
import { h, modal, dateTime } from '../ui.js';
import { getFeedback, markFeedbackSeen, feedbackFor, fromMentor } from '../mentorData.js';

const KIND = { trade: 'Trade', study: 'Estudo', day: 'Sem operar' };

export async function openFeedbackModal() {
  const fb = await getFeedback();
  if (!fb) return;
  await markFeedbackSeen();
  modal({
    title: `Retorno ${fromMentor(fb.mentorName)}`,
    wide: true,
    body: h('div', {},
      h('p', { class: 'muted' }, `Enviado em ${dateTime(new Date(fb.createdAt).getTime())}. Cada comentário também aparece dentro do item.`),
      fb.general ? [h('b', {}, 'Recado geral'), h('div', { class: 'note' }, fb.general)] : null,
      fb.notes.length ? h('table', {}, h('tbody', {}, fb.notes.map((n) => h('tr', {},
        h('td', { style: { whiteSpace: 'nowrap' } }, h('span', { class: 'tag' }, KIND[n.kind] || n.kind), ' ', n.label || ''),
        h('td', { style: { whiteSpace: 'pre-wrap' } }, n.text))))) : null),
    actions: [{ label: 'Fechar' }],
  });
}

// Quadro com o comentário do mentor dentro de um trade, estudo ou dia sem operar
export async function feedbackCallout(kind, refId) {
  const n = await feedbackFor(kind, refId);
  if (!n) return null;
  return h('div', { class: 'callout mentor' }, h('b', {}, `Comentário ${fromMentor(n.mentorName)}`), h('div', { style: { whiteSpace: 'pre-wrap', marginTop: '4px' } }, n.text));
}
