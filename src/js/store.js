// Regras de negócio sobre trades e estudos.
import * as db from './db.js';
import { loadCatalog, assetOrDefault, baseCode } from './assets.js';
import { tradeResult, toBRL } from './calc.js';

export async function usdRate() {
  return Number(await db.getSetting('usdRate', 5.4)) || 5.4;
}

// Trade com os campos calculados (resultado, R, moeda) já prontos para a tela.
export async function enrichedTrades() {
  const [list, catalog, rate] = await Promise.all([db.getAll('trades'), loadCatalog(), usdRate()]);
  return list.map((t) => enrich(t, catalog, rate)).sort((a, b) => b.entryAt - a.entryAt);
}

export function enrich(t, catalog, rate) {
  const asset = assetOrDefault(catalog, t.assetCode);
  const r = tradeResult(t, asset);
  return {
    ...t,
    asset,
    market: t.market || asset.market,
    currency: asset.currency,
    points: r.points,
    gross: r.gross,
    net: r.net,
    netBRL: toBRL(r.net, asset.currency, rate),
    r: r.r,
    risk: r.risk,
    open: r.open,
  };
}

export async function saveTrade(t) {
  const now = Date.now();
  const row = {
    ...t,
    id: t.id || db.uid(),
    assetCode: String(t.assetCode || '').trim().toUpperCase(),
    assetBase: baseCode(t.assetCode),
    createdAt: t.createdAt || now,
    updatedAt: now,
  };
  await db.put('trades', row);
  if (row.setup) await rememberSetup(row.setup);
  return row;
}

async function rememberSetup(name) {
  const cat = await loadCatalog();
  if (!cat.setups.includes(name)) {
    cat.setups.push(name);
    await db.setSetting('setups', cat.setups);
  }
}

export async function deleteTrade(id) {
  await db.deleteImagesOf(id);
  await db.del('trades', id);
}

export async function saveStudy(s) {
  const now = Date.now();
  const row = { ...s, id: s.id || db.uid(), createdAt: s.createdAt || now, updatedAt: now };
  await db.put('studies', row);
  return row;
}

export async function deleteStudy(id) {
  await db.deleteImagesOf(id);
  await db.del('studies', id);
}

export async function studies() {
  return (await db.getAll('studies')).sort((a, b) => (b.date || b.createdAt) - (a.date || a.createdAt));
}

// Dias sem operar: ficar de fora também é operar.
export async function noTradeDays() {
  return (await db.getAll('days')).sort((a, b) => b.date.localeCompare(a.date));
}

export async function saveNoTradeDay(d) {
  const now = Date.now();
  const row = { ...d, id: d.id || db.uid(), createdAt: d.createdAt || now, updatedAt: now };
  await db.put('days', row);
  return row;
}

export async function deleteNoTradeDay(id) {
  await db.deleteImagesOf(id);
  await db.del('days', id);
}

// Entradas (trades de estudo) ligadas a um replay/backtest
export async function tradesOfStudy(studyId) {
  return (await enrichedTrades()).filter((t) => t.studyId === studyId).sort((a, b) => a.entryAt - b.entryAt);
}

// Importa trades evitando duplicados (mesma chave de importação).
export async function importTrades(rows) {
  const existing = new Set((await db.getAll('trades')).map((t) => t.importKey).filter(Boolean));
  const now = Date.now();
  const fresh = rows.filter((r) => !existing.has(r.importKey)).map((r, i) => ({
    ...r, id: db.uid() + i, createdAt: now, updatedAt: now,
  }));
  if (fresh.length) await db.putMany('trades', fresh);
  return { added: fresh.length, skipped: rows.length - fresh.length };
}

export function filterTrades(list, f) {
  return list.filter((t) => {
    if (f.kind && f.kind !== 'all' && (t.kind || 'real') !== f.kind) return false;
    if (f.market && t.market !== f.market) return false;
    if (f.asset && t.assetBase !== f.asset) return false;
    if (f.setup && t.setup !== f.setup) return false;
    if (f.from && t.entryAt < f.from) return false;
    if (f.to && t.entryAt > f.to) return false;
    if (f.result === 'win' && !(t.net > 0)) return false;
    if (f.result === 'loss' && !(t.net < 0)) return false;
    if (f.plan === 'yes' && t.followedPlan !== 'sim') return false;
    if (f.plan === 'no' && t.followedPlan !== 'nao') return false;
    if (f.error === '__any' && !(t.errors || []).some((e) => e !== 'Operado sem erro')) return false;
    if (f.error === '__none' && (t.errors || []).length) return false;
    if (f.error && !f.error.startsWith('__') && !(t.errors || []).includes(f.error)) return false;
    if (f.text) {
      const q = f.text.toLowerCase();
      const hay = [t.assetCode, t.setup, t.notes, t.lesson, t.news].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function periodRange(key) {
  const now = new Date();
  const start = (d) => { d.setHours(0, 0, 0, 0); return d.getTime(); };
  switch (key) {
    case 'today': return { from: start(new Date()), to: null };
    case 'week': { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return { from: start(d), to: null }; }
    case 'month': return { from: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), to: null };
    case '30d': return { from: Date.now() - 30 * 864e5, to: null };
    case '90d': return { from: Date.now() - 90 * 864e5, to: null };
    case 'year': return { from: new Date(now.getFullYear(), 0, 1).getTime(), to: null };
    default: return { from: null, to: null };
  }
}
