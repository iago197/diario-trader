// Cálculos de resultado e estatísticas. Sem dependência de tela, para poder testar.

export function direction(side) {
  return side === 'V' ? -1 : 1;
}

// Resultado de um trade fechado, na moeda do ativo.
export function tradeResult(t, asset) {
  const qty = num(t.qty);
  const entry = num(t.entryPrice);
  const exit = num(t.exitPrice);
  const pv = num(asset?.pointValue ?? 1);
  if (!qty || !isFinite(entry) || !isFinite(exit) || t.exitPrice === '' || t.exitPrice == null) {
    return { points: null, gross: null, net: null, r: null, risk: null, open: true };
  }
  const points = (exit - entry) * direction(t.side);
  const gross = t.grossOverride != null && t.grossOverride !== '' ? num(t.grossOverride) : points * qty * pv;
  const net = gross - num(t.costs || 0);
  const stop = t.stop === '' || t.stop == null ? null : num(t.stop);
  const risk = stop != null && isFinite(stop) && stop !== entry ? Math.abs(entry - stop) * qty * pv : null;
  const r = risk ? net / risk : null;
  return { points, gross, net, r, risk, open: false };
}

// Converte para reais usando a cotação configurada.
export function toBRL(value, currency, usdRate) {
  if (value == null) return null;
  return currency === 'USD' ? value * usdRate : value;
}

export function stats(rows) {
  // rows: [{ net (R$), r, date (ms) }] já fechados, em ordem cronológica
  const closed = rows.filter((x) => x.net != null);
  const n = closed.length;
  const wins = closed.filter((x) => x.net > 0);
  const losses = closed.filter((x) => x.net < 0);
  const sum = (a) => a.reduce((s, x) => s + x.net, 0);
  const total = sum(closed);
  const grossWin = sum(wins);
  const grossLoss = Math.abs(sum(losses));
  const avgWin = wins.length ? grossWin / wins.length : 0;
  const avgLoss = losses.length ? grossLoss / losses.length : 0;
  const decided = wins.length + losses.length;
  const winRate = decided ? wins.length / decided : null;
  const payoff = avgLoss ? avgWin / avgLoss : null;
  const expectancy = n ? total / n : null;
  const profitFactor = grossLoss ? grossWin / grossLoss : null;
  const rList = closed.filter((x) => x.r != null);
  const avgR = rList.length ? rList.reduce((s, x) => s + x.r, 0) / rList.length : null;

  let peak = 0, equity = 0, maxDD = 0;
  const curve = [];
  let streakW = 0, streakL = 0, maxW = 0, maxL = 0;
  for (const x of [...closed].sort((a, b) => a.date - b.date)) {
    equity += x.net;
    peak = Math.max(peak, equity);
    maxDD = Math.max(maxDD, peak - equity);
    curve.push({ date: x.date, equity });
    if (x.net > 0) { streakW++; streakL = 0; } else if (x.net < 0) { streakL++; streakW = 0; }
    maxW = Math.max(maxW, streakW); maxL = Math.max(maxL, streakL);
  }
  return { n, wins: wins.length, losses: losses.length, total, grossWin, grossLoss, avgWin, avgLoss, winRate, payoff, expectancy, profitFactor, avgR, maxDD, curve, maxWinStreak: maxW, maxLossStreak: maxL };
}

export function groupBy(rows, keyFn) {
  const map = new Map();
  for (const r of rows) {
    const k = keyFn(r) || '—';
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  }
  return [...map.entries()].map(([key, list]) => ({ key, ...stats(list) }));
}

export function num(v) {
  if (typeof v === 'number') return v;
  if (v == null || v === '') return NaN;
  return parseFloat(String(v).replace(',', '.'));
}

// "1.234,56" -> 1234.56 (formato brasileiro do Profit)
export function parseBR(s) {
  if (s == null) return NaN;
  const t = String(s).trim();
  if (!t || t === '-') return NaN;
  return parseFloat(t.replace(/\./g, '').replace(',', '.'));
}

// "22/01/2026 09:24:26" -> timestamp local
export function parseDateBR(s) {
  const m = String(s || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!m) return NaN;
  return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
}
