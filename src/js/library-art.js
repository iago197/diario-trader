// Ilustrações (SVG) dos passo a passos da Biblioteca. Desenhos didáticos, não são prints de sites.
import { C } from './chartsvg.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const svgOpen = (w, h, label) => `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" class="edu-chart" role="img" aria-label="${esc(label)}"><rect width="${w}" height="${h}" rx="10" fill="var(--panel-2)"/>`;
const t = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 12.5}" ${o.bold ? 'font-weight="600"' : ''} ${o.anchor ? `text-anchor="${o.anchor}"` : ''} fill="${o.fill || 'var(--text)'}">${esc(s)}</text>`;
const badge = (x, y, n) => `<circle cx="${x}" cy="${y}" r="10" fill="var(--accent)"/><text x="${x}" y="${y + 4}" font-size="11.5" font-weight="700" text-anchor="middle" fill="#fff">${n}</text>`;
const stars = (x, y, n) => [0, 1, 2].map((i) => `<text x="${x + i * 13}" y="${y}" font-size="13" fill="${i < n ? 'var(--warn)' : 'var(--line)'}">★</text>`).join('');

// Calendário econômico: tela genérica com os passos numerados (valores fictícios).
export function calendarioIlustracao() {
  const W = 760, H = 446;
  const out = [svgOpen(W, H, 'Ilustração de um calendário econômico com filtros e importância por estrelas')];
  out.push(t(20, 28, 'Calendário econômico (ilustração, valores fictícios)', { bold: true, size: 14 }));
  // barra de filtros
  out.push(`<rect x="20" y="44" width="720" height="58" rx="8" fill="var(--panel)" stroke="var(--line)"/>`);
  out.push(`<rect x="32" y="56" width="118" height="34" rx="6" fill="var(--accent-soft)" stroke="var(--accent)"/>` + t(91, 77, 'Mostrar filtros', { anchor: 'middle', bold: true }));
  out.push(badge(32, 54, 1));
  const chip = (x, w, label, value, n) => `<rect x="${x}" y="56" width="${w}" height="34" rx="6" fill="var(--bg)" stroke="var(--line)"/>` + t(x + 10, 70, label, { size: 10.5, fill: 'var(--muted)' }) + t(x + 10, 84, value, { size: 12, bold: true }) + badge(x, 54, n);
  out.push(chip(164, 150, 'País', 'Brasil, Estados Unidos', 2));
  out.push(`<rect x="328" y="56" width="120" height="34" rx="6" fill="var(--bg)" stroke="var(--line)"/>` + t(338, 70, 'Importância', { size: 10.5, fill: 'var(--muted)' }) + stars(338, 86, 3) + badge(328, 54, 3));
  out.push(chip(462, 160, 'Fuso horário', '(GMT-3) Brasília', 4));
  out.push(`<rect x="636" y="56" width="92" height="34" rx="6" fill="var(--accent)"/>` + t(682, 77, 'Aplicar', { anchor: 'middle', bold: true, fill: '#fff' }));
  // abas de data
  const tabs = ['Ontem', 'Hoje', 'Amanhã', 'Esta semana', 'Próxima semana'];
  let x = 20;
  tabs.forEach((tab) => {
    const w = tab.length * 7.4 + 22;
    const on = tab === 'Hoje';
    out.push(`<rect x="${x}" y="114" width="${w}" height="28" rx="6" fill="${on ? 'var(--accent-soft)' : 'transparent'}" stroke="${on ? 'var(--accent)' : 'var(--line)'}"/>` + t(x + w / 2, 132, tab, { anchor: 'middle', bold: on }));
    if (on) out.push(badge(x, 112, 5));
    x += w + 8;
  });
  // tabela
  const cols = [['Hora', 30], ['Moe.', 92], ['Imp.', 148], ['Evento', 214], ['Atual', 520], ['Previsão', 590], ['Prévio', 670]];
  out.push(`<rect x="20" y="154" width="720" height="30" fill="var(--panel)"/>`);
  cols.forEach(([c, cx]) => out.push(t(cx, 174, c, { bold: true, size: 12, fill: 'var(--muted)' })));
  out.push(badge(148, 156, 6));
  out.push(badge(520, 156, 7));
  const rows = [
    ['09:00', 'BRL', 1, 'Índice de confiança do consumidor', '', '91,0', '90,4'],
    ['09:00', 'BRL', 3, 'Inflação ao consumidor (mensal)', '', '0,40%', '0,35%'],
    ['10:30', 'USD', 3, 'Relatório de emprego (payroll)', '', '180 mil', '165 mil'],
    ['10:30', 'USD', 2, 'Pedidos de auxílio-desemprego', '', '220 mil', '218 mil'],
    ['12:00', 'USD', 1, 'Estoques de petróleo', '', '-1,2 mi', '0,8 mi'],
  ];
  rows.forEach((r, i) => {
    const y = 184 + i * 40;
    if (r[2] === 3) out.push(`<rect x="20" y="${y}" width="720" height="40" fill="var(--warn)" fill-opacity="0.12"/>`);
    out.push(`<line x1="20" x2="740" y1="${y + 40}" y2="${y + 40}" stroke="var(--line)"/>`);
    out.push(t(30, y + 25, r[0]) + t(92, y + 25, r[1]) + stars(148, y + 26, r[2]) + t(214, y + 25, r[3], { bold: r[2] === 3 }));
    out.push(t(520, y + 25, r[4] || '—', { fill: 'var(--muted)' }) + t(590, y + 25, r[5]) + t(670, y + 25, r[6], { fill: 'var(--muted)' }));
  });
  out.push(t(20, 404, '3 estrelas (faixa amarela) = alta volatilidade esperada.', { size: 11.5, fill: 'var(--muted)' }));
  out.push(t(20, 424, 'O "Atual" aparece na hora da divulgação: verde = acima da previsão, vermelho = abaixo.', { size: 11.5, fill: 'var(--muted)' }));
  out.push('</svg>');
  return { svg: out.join('') };
}

// Gestão de risco: entrada, stop, alvo e o cálculo da quantidade.
export function riscoIlustracao() {
  const candles = [C(119900, 119960, 30, 25), C(119960, 119880, 30, 30), C(119880, 119940, 25, 40), C(119940, 120000, 30, 20),
    C(120000, 119980, 25, 30), C(119980, 120060, 30, 20), C(120060, 120130, 40, 20), C(120130, 120220, 40, 30), C(120220, 120180, 30, 40),
    C(120180, 120280, 40, 30), C(120280, 120310, 30, 40)];
  return {
    title: 'Gestão de risco: do stop até a quantidade (WIN)',
    candles,
    marks: [
      { type: 'line', price: 120000, from: 3, to: 'end', color: 'accent', label: 'Entrada 120.000', dash: false },
      { type: 'line', price: 119850, from: 3, to: 'end', color: 'neg', label: 'Stop 119.850' },
      { type: 'line', price: 120300, from: 3, to: 'end', color: 'pos', label: 'Alvo 120.300 (2R)' },
      { type: 'note', lines: ['Risco por trade: R$ 100', 'Stop: 150 pontos × R$ 0,20 = R$ 30 por contrato', 'Quantidade = 100 ÷ 30 = 3,3 → 3 contratos', 'Risco real: 3 × R$ 30 = R$ 90'] },
    ],
  };
}

// Estatística: 10 trades com 40% de acerto e payoff 2 ainda dão lucro.
export function estatisticaIlustracao() {
  const W = 760, H = 330;
  const seq = [-1, 2, -1, -1, 2, -1, 2, -1, -1, 2];
  const out = [svgOpen(W, H, '10 trades com 40% de acerto e payoff 2')];
  out.push(t(20, 28, '10 trades: 4 ganhos de +2R e 6 perdas de −1R', { bold: true, size: 14 }));
  const base = 170, unit = 45, bw = 34, x0 = 40;
  out.push(`<line x1="30" x2="${x0 + seq.length * 52}" y1="${base}" y2="${base}" stroke="var(--muted)"/>`);
  let acc = 0;
  const pts = [];
  seq.forEach((r, i) => {
    const x = x0 + i * 52;
    const hgt = Math.abs(r) * unit;
    out.push(`<rect x="${x}" y="${r > 0 ? base - hgt : base}" width="${bw}" height="${hgt}" rx="3" fill="${r > 0 ? 'var(--pos)' : 'var(--neg)'}" fill-opacity="0.8"/>`);
    out.push(t(x + bw / 2, r > 0 ? base - hgt - 6 : base + hgt + 15, (r > 0 ? '+' : '−') + Math.abs(r) + 'R', { anchor: 'middle', size: 11.5, fill: r > 0 ? 'var(--pos)' : 'var(--neg)' }));
    acc += r;
    pts.push([x + bw / 2, acc]);
  });
  const bx = 580;
  out.push(`<rect x="${bx}" y="54" width="160" height="210" rx="8" fill="var(--panel)" stroke="var(--line)"/>`);
  const kv = [['Taxa de acerto', '40%'], ['Payoff', '2,0'], ['Resultado', '+2R'], ['Expectativa', '+0,2R / trade']];
  kv.forEach(([k, v], i) => { out.push(t(bx + 14, 82 + i * 46, k, { size: 11.5, fill: 'var(--muted)' }) + t(bx + 14, 100 + i * 46, v, { bold: true, size: 15, fill: i >= 2 ? 'var(--pos)' : 'var(--text)' })); });
  out.push(t(20, 300, 'Expectativa = 0,4 × 2R − 0,6 × 1R = +0,2R por trade. Acerto baixo funciona quando o payoff compensa.', { size: 12, fill: 'var(--muted)' }));
  out.push('</svg>');
  return { svg: out.join('') };
}
