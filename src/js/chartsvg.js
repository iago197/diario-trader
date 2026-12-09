// Desenha gráficos didáticos de candles com marcações (zonas, linhas, setas, rótulos).
// Usado pela Biblioteca (exemplos prontos) e pelos exemplos que o trader de IA monta em JSON.

const COLORS = {
  pos: 'var(--pos)', neg: 'var(--neg)', accent: 'var(--accent)', warn: 'var(--warn)', muted: 'var(--muted)',
  verde: 'var(--pos)', vermelho: 'var(--neg)', roxo: 'var(--accent)', amarelo: 'var(--warn)', cinza: 'var(--muted)',
};
const col = (c) => COLORS[c] || COLORS.accent;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Candle a partir de abertura/fechamento e pavios: [o, h, l, c]
export function C(o, c, up = 0.5, down = 0.5) {
  return [o, Math.max(o, c) + up, Math.min(o, c) - down, c];
}

// Gera candles percorrendo pontos de preço (pernas). Retorna candles e o índice do candle que fecha em cada ponto.
export function legs(points, perLeg = 3, wick = 0.6, extra = {}) {
  const candles = [];
  const at = [0];
  let prev = points[0];
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1], b = points[k];
    const n = Array.isArray(perLeg) ? perLeg[k - 1] : perLeg;
    for (let j = 1; j <= n; j++) {
      const i = candles.length;
      const jitter = ((i * 37) % 7 - 3) * 0.12 * Math.abs(b - a) / n;
      const c = j === n ? b : a + ((b - a) * j) / n + jitter;
      const w = wick * (0.6 + ((i * 53) % 5) / 6);
      candles.push(C(prev, c, w, w * 0.9));
      prev = c;
    }
    at.push(candles.length - 1);
  }
  // pavios extras em pontos específicos (ex.: SC, Spring, UTAD)
  for (const [k, v] of Object.entries(extra)) {
    const i = at[+k];
    if (candles[i]) {
      if (v.down) candles[i][2] -= v.down;
      if (v.up) candles[i][1] += v.up;
    }
  }
  return { candles, at };
}

export function mirror(ex, K) {
  const m = (p) => K - p;
  return {
    ...ex,
    candles: ex.candles.map((k) => (k ? [m(k[0]), m(k[2]), m(k[1]), m(k[3])] : k)),
    marks: ex.marks.map((mk) => {
      const r = { ...mk };
      if ('price' in r) r.price = m(r.price);
      if ('top' in r) { r.top = m(mk.bottom); r.bottom = m(mk.top); }
      if (r.at) r.at = [r.at[0], m(r.at[1])];
      if (r.from && Array.isArray(r.from)) r.from = [r.from[0], m(r.from[1])];
      if (r.to && Array.isArray(r.to)) r.to = [r.to[0], m(r.to[1])];
      if (r.values) r.values = r.values.map((v) => (v == null ? v : m(v)));
      if (r.pos) r.pos = r.pos === 'above' ? 'below' : r.pos === 'below' ? 'above' : r.pos;
      if (r.color === 'pos') r.color = 'neg'; else if (r.color === 'neg') r.color = 'pos';
      return r;
    }),
  };
}

// Valida e normaliza um exemplo vindo da IA (para não quebrar a tela com dados estranhos).
export function sanitizeExample(raw) {
  if (!raw || !Array.isArray(raw.candles)) return null;
  const candles = raw.candles.slice(0, 80).map((k) => (Array.isArray(k) ? k.slice(0, 4).map(Number) : null))
    .filter((k) => k && k.length === 4 && k.every(isFinite))
    .map(([o, h, l, c]) => [o, Math.max(h, o, c), Math.min(l, o, c), c]);
  if (candles.length < 3) return null;
  const marks = Array.isArray(raw.marks) ? raw.marks.slice(0, 20) : [];
  return { title: String(raw.title || '').slice(0, 80), candles, marks };
}

export function renderChart(ex, { width = 720, height = 340 } = {}) {
  if (ex.svg) return ex.svg; // ilustração pronta (só da Biblioteca; a IA nunca envia SVG)
  const { candles, marks = [] } = ex;
  const n = candles.length;
  const vol = marks.find((m) => m.type === 'volume');
  // margem direita do tamanho do maior rótulo que fica à direita (não corta texto)
  const rightLabels = marks.filter((m) => (m.type === 'line' || m.type === 'zone') && (m.to === 'end' || m.to == null) && m.label || (m.type === 'trend' || m.type === 'series') && m.label).map((m) => String(m.label));
  const rightW = Math.max(0, ...rightLabels.map((l) => l.length * 7 + 16));
  const P = { l: 14, r: Math.min(230, Math.max(120, rightW)), t: (ex.title ? 34 : 16) + (marks.some((m) => m.type === 'band') ? 22 : 0), b: 18 + (vol ? height * 0.2 : 0) };
  const prices = candles.filter(Boolean).flatMap((k) => [k[1], k[2]]);
  for (const mk of marks) {
    if (mk.type === 'series') prices.push(...(mk.values || []).filter((v) => v != null));
    if (mk.type === 'trend') prices.push(+mk.from[1], +mk.to[1]);
    if (mk.type === 'profile') prices.push(...(mk.bins || []).map((b) => +b.price));
  }
  for (const mk of marks) {
    if ('price' in mk) prices.push(+mk.price);
    if ('top' in mk) prices.push(+mk.top, +mk.bottom);
    if (mk.at) prices.push(+mk.at[1]);
  }
  let lo = Math.min(...prices.filter(isFinite)), hi = Math.max(...prices.filter(isFinite));
  const pad = (hi - lo) * 0.1 || 1;
  lo -= pad; hi += pad;
  const cw = (width - P.l - P.r) / n;
  const X = (i) => P.l + (Math.max(0, Math.min(n - 1, i)) + 0.5) * cw;
  const XE = (i) => (i === 'end' || i == null ? width - P.r : X(i));
  const Y = (p) => P.t + (1 - (p - lo) / (hi - lo)) * (height - P.t - P.b);
  const out = [];
  // Rótulos: desenhados por último (nada passa por cima), com contorno da cor do fundo
  // e afastados uns dos outros quando se encostam.
  const labels = [];
  const L = (x, y, text, o = {}) => labels.push({ x, y, text: String(text), size: o.size || 12, weight: o.weight || '', anchor: o.anchor || 'start', fill: o.fill || 'var(--text)', alts: o.alts || [[0, 14], [0, -14], [0, 28], [0, -28]], fixed: !!o.fixed });
  const freeY = (y) => y; // compatibilidade: a separação agora é feita no fim
  out.push(`<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" class="edu-chart" role="img" aria-label="${esc(ex.title || 'Exemplo de gráfico')}">`);
  out.push(`<rect x="0" y="0" width="${width}" height="${height}" rx="10" fill="var(--panel-2)"/>`);
  if (ex.title) out.push(`<text x="${P.l + 4}" y="22" font-size="14" font-weight="600" fill="var(--text)">${esc(ex.title)}</text>`);
  // zonas atrás dos candles
  for (const mk of marks.filter((m) => m.type === 'zone')) {
    const x1 = X(mk.from ?? 0) - cw / 2, x2 = mk.to === 'end' || mk.to == null ? width - P.r : X(mk.to) + cw / 2;
    const y1 = Y(Math.max(mk.top, mk.bottom)), y2 = Y(Math.min(mk.top, mk.bottom));
    out.push(`<rect x="${x1}" y="${y1}" width="${Math.max(2, x2 - x1)}" height="${Math.max(2, y2 - y1)}" fill="${col(mk.color)}" fill-opacity="0.16" stroke="${col(mk.color)}" stroke-opacity="0.7" stroke-dasharray="4 3"/>`);
    if (mk.label) {
      if (mk.to === 'end' || mk.to == null) L(x2 + 6, (y1 + y2) / 2 + 4, mk.label, { weight: 600, fill: col(mk.color) });
      else L(x1 + 3, y1 - 5, mk.label, { weight: 600, fill: col(mk.color), alts: [[0, 18], [0, -14]] });
    }
  }
  // perfil de volume (barras horizontais à direita da área dos candles)
  for (const mk of marks.filter((m) => m.type === 'profile')) {
    const bins = mk.bins || [];
    const vmax = Math.max(...bins.map((b) => b.vol), 1);
    const maxW = (width - P.l - P.r) * (mk.widthFrac || 0.28);
    const step = bins.length > 1 ? Math.abs(Y(bins[0].price) - Y(bins[1].price)) : 8;
    const right = width - P.r;
    const poc = bins.reduce((a, b) => (b.vol > a.vol ? b : a), bins[0] || { vol: 0 });
    for (const b of bins) {
      const w = (b.vol / vmax) * maxW;
      const inVA = mk.vah != null && b.price <= mk.vah && b.price >= mk.val;
      out.push(`<rect x="${right - w}" y="${Y(b.price) - step / 2 + 1}" width="${w}" height="${Math.max(2, step - 2)}" fill="${b === poc ? 'var(--warn)' : inVA ? 'var(--accent)' : 'var(--muted)'}" fill-opacity="${b === poc ? 0.75 : inVA ? 0.4 : 0.25}"/>`);
    }
  }
  // candles
  const bw = Math.max(2, Math.min(ex.bodyMax || 14, cw * 0.62));
  // volume em barras na faixa de baixo
  if (vol && Array.isArray(vol.values)) {
    const vmax = Math.max(...vol.values.filter(isFinite), 1);
    const base = height - 14, vh = height * 0.2 - 10;
    vol.values.forEach((v, i) => {
      if (!isFinite(v) || !candles[i]) return;
      const hgt = (v / vmax) * vh;
      const up = candles[i][3] >= candles[i][0];
      out.push(`<rect x="${X(i) - bw / 2}" y="${base - hgt}" width="${bw}" height="${hgt}" fill="${up ? 'var(--pos)' : 'var(--neg)'}" fill-opacity="0.45"/>`);
    });
    L(P.l + 4, base - vh + 2, 'Volume', { size: 11, fill: 'var(--muted)' });
  }
  candles.forEach((k, i) => {
    if (!k) return;
    const [o, h, l, c] = k;
    const up = c >= o;
    const color = up ? 'var(--pos)' : 'var(--neg)';
    out.push(`<line x1="${X(i)}" x2="${X(i)}" y1="${Y(h)}" y2="${Y(l)}" stroke="${color}" stroke-width="1.3"/>`);
    const yTop = Y(Math.max(o, c)), yBot = Y(Math.min(o, c));
    out.push(`<rect x="${X(i) - bw / 2}" y="${yTop}" width="${bw}" height="${Math.max(1.2, yBot - yTop)}" fill="${color}" rx="1"/>`);
  });
  // linhas, setas, pontos e rótulos por cima
  for (const mk of marks) {
    if (mk.type === 'line') {
      const x1 = X(mk.from ?? 0), x2 = XE(mk.to), y = Y(mk.price);
      out.push(`<line x1="${x1}" x2="${x2}" y1="${y}" y2="${y}" stroke="${col(mk.color)}" stroke-width="1.6" ${mk.dash === false ? '' : 'stroke-dasharray="6 4"'}/>`);
      if (mk.label) {
        if (mk.to === 'end' || mk.to == null) L(x2 + 6, y + 4, mk.label, { weight: 600, fill: col(mk.color) });
        else L(x2 + 4, y - 6, mk.label, { size: 11.5, weight: 600, anchor: 'end', fill: col(mk.color), alts: [[0, 19], [-40, -6], [-40, 19], [0, -20]] });
      }
    } else if (mk.type === 'arrow' && Array.isArray(mk.from) && Array.isArray(mk.to)) {
      const [x1, y1, x2, y2] = [X(mk.from[0]), Y(mk.from[1]), X(mk.to[0]), Y(mk.to[1])];
      const ang = Math.atan2(y2 - y1, x2 - x1), s = 8;
      const c = col(mk.color);
      out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="2"/>`);
      out.push(`<path d="M${x2},${y2} L${x2 - s * Math.cos(ang - 0.45)},${y2 - s * Math.sin(ang - 0.45)} L${x2 - s * Math.cos(ang + 0.45)},${y2 - s * Math.sin(ang + 0.45)} Z" fill="${c}"/>`);
      if (mk.label) L((x1 + x2) / 2 + 6, (y1 + y2) / 2, mk.label, { fill: c });
    } else if (mk.type === 'dot' && mk.at) {
      const x = X(mk.at[0]), y = Y(mk.at[1]);
      const below = mk.pos === 'below';
      out.push(`<circle cx="${x}" cy="${y}" r="3.5" fill="${col(mk.color)}"/>`);
      if (mk.text) L(x, below ? y + 17 : y - 8, mk.text, { size: 11.5, weight: 700, anchor: 'middle', fill: col(mk.color), alts: below ? [[0, 12], [18, 4], [-18, 4]] : [[0, -12], [18, -4], [-18, -4]], fixed: true });
    } else if (mk.type === 'trend' && Array.isArray(mk.from) && Array.isArray(mk.to)) {
      const [x1, y1, x2, y2] = [X(mk.from[0]), Y(mk.from[1]), X(mk.to[0]), Y(mk.to[1])];
      out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col(mk.color)}" stroke-width="1.8" ${mk.dash ? 'stroke-dasharray="6 4"' : ''}/>`);
      if (mk.label) L(x2 + 6, y2 + 4, mk.label, { weight: 600, fill: col(mk.color) });
    } else if (mk.type === 'series' && Array.isArray(mk.values)) {
      const pts = mk.values.map((v, i) => (v == null || !isFinite(v) ? null : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`));
      let d = '', pen = false;
      pts.forEach((p) => { if (!p) { pen = false; return; } d += (pen ? 'L' : 'M') + p; pen = true; });
      out.push(`<path d="${d}" fill="none" stroke="${col(mk.color)}" stroke-width="2"/>`);
      const lastI = mk.values.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).pop();
      if (mk.label && lastI != null) L(width - P.r + 6, Y(mk.values[lastI]) + 4, mk.label, { weight: 600, fill: col(mk.color) });
    } else if (mk.type === 'label' && mk.at && (mk.pos === 'right' || mk.pos === 'left')) {
      const x = X(mk.at[0]) + (mk.pos === 'right' ? bw / 2 + 10 : -bw / 2 - 10), y = Y(mk.at[1]);
      out.push(`<line x1="${mk.pos === 'right' ? X(mk.at[0]) + bw / 2 + 2 : X(mk.at[0]) - bw / 2 - 2}" x2="${mk.pos === 'right' ? x - 3 : x + 3}" y1="${y}" y2="${y}" stroke="${col(mk.color || 'muted')}" stroke-width="1"/>`);
      L(x, y + 4, mk.text, { size: 12.5, anchor: mk.pos === 'right' ? 'start' : 'end', fill: col(mk.color || 'muted') });
    } else if (mk.type === 'label' && mk.at) {
      const x = X(mk.at[0]), y = Y(mk.at[1]);
      L(x, mk.pos === 'below' ? y + 16 : y - 8, mk.text, { anchor: 'middle', fill: col(mk.color || 'muted'), alts: mk.pos === 'below' ? [[0, 14], [0, 28]] : [[0, -14], [0, -28]] });
    } else if (mk.type === 'note' && Array.isArray(mk.lines)) {
      const lines = mk.lines.slice(0, 6).map(String);
      const w = Math.max(...lines.map((l) => l.length)) * 6.6 + 24, hgt = lines.length * 18 + 14;
      const x0 = P.l + 8, y0 = P.t + 4;
      out.push(`<rect x="${x0}" y="${y0}" width="${w}" height="${hgt}" rx="8" fill="var(--panel)" stroke="var(--line)" fill-opacity="0.95"/>`);
      lines.forEach((l, k) => out.push(`<text x="${x0 + 12}" y="${y0 + 22 + k * 18}" font-size="12" ${k === lines.length - 2 ? 'font-weight="700"' : ''} fill="var(--text)">${esc(l)}</text>`));
    } else if (mk.type === 'band' && mk.text) {
      // rótulo de fase no topo, entre dois índices
      const x1 = X(mk.from) - cw / 2, x2 = X(mk.to) + cw / 2;
      out.push(`<line x1="${x1 + 2}" x2="${x2 - 2}" y1="${P.t - 4}" y2="${P.t - 4}" stroke="var(--muted)" stroke-width="1"/>`);
      out.push(`<text x="${(x1 + x2) / 2}" y="${P.t - 8}" font-size="11" text-anchor="middle" fill="var(--muted)">${esc(mk.text)}</text>`);
    }
  }
  const reserved = ex.title ? [{ x1: P.l, x2: P.l + 8 + ex.title.length * 8.2, y1: 6, y2: 28 }] : [];
  out.push(placeLabels(labels, width, height, reserved));
  out.push('</svg>');
  return out.join('');
}

// Coloca os rótulos sem um encostar no outro: tenta a posição pedida e, se bater, as alternativas.
function placeLabels(labels, width, height, reserved = []) {
  const boxes = [...reserved];
  const boxOf = (lb, x, y) => {
    const w = lb.text.length * lb.size * (lb.weight ? 0.6 : 0.55);
    let x1 = lb.anchor === 'middle' ? x - w / 2 : lb.anchor === 'end' ? x - w : x;
    x1 = Math.max(4, Math.min(width - 4 - w, x1)); // não sai do quadro
    const ax = lb.anchor === 'middle' ? x1 + w / 2 : lb.anchor === 'end' ? x1 + w : x1;
    return { x1: x1 - 2, x2: x1 + w + 2, y1: y - lb.size, y2: y + 3, ax };
  };
  const hit = (b) => boxes.some((o) => b.x1 < o.x2 && b.x2 > o.x1 && b.y1 < o.y2 && b.y2 > o.y1);
  // pontos (topos, fundos, letras) primeiro: são os mais presos ao lugar
  const order = [...labels].sort((a, b) => (b.fixed ? 1 : 0) - (a.fixed ? 1 : 0));
  const parts = [];
  for (const lb of order) {
    let pos = null;
    for (const [dx, dy] of [[0, 0], ...lb.alts]) {
      const y = Math.max(lb.size + 2, Math.min(height - 4, lb.y + dy));
      const b = boxOf(lb, lb.x + dx, y);
      if (!hit(b)) { pos = { b, y }; break; }
    }
    if (!pos) { const b = boxOf(lb, lb.x, lb.y); pos = { b, y: lb.y }; }
    boxes.push(pos.b);
    parts.push(`<text class="lbl" x="${pos.b.ax.toFixed(1)}" y="${pos.y.toFixed(1)}" font-size="${lb.size}" ${lb.weight ? `font-weight="${lb.weight}"` : ''} text-anchor="${lb.anchor}" fill="${lb.fill}">${esc(lb.text)}</text>`);
  }
  return parts.join('');
}
