// Importação do Relatório de Performance do Profit (CSV ; Latin-1, números 1.234,56).
import { parseBR, parseDateBR } from './calc.js';
import { baseCode } from './assets.js';

const REQUIRED = ['Ativo', 'Abertura', 'Fechamento', 'Lado', 'Preço Compra', 'Preço Venda'];

export function decodeFile(buffer) {
  const bytes = new Uint8Array(buffer);
  // UTF-8 com BOM ou válido? Senão, Latin-1 (padrão do Profit).
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return new TextDecoder('utf-8').decode(bytes.slice(3));
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

const norm = (s) => String(s || '').trim().normalize('NFC').toLowerCase();

export function parseProfitCSV(text) {
  const lines = text.split(/\r?\n/);
  const headerIdx = lines.findIndex((l) => /^\s*ativo\s*;/i.test(l) && /abertura/i.test(l));
  if (headerIdx < 0) {
    throw new Error('Não encontrei a linha de colunas (Ativo;Abertura;Fechamento...). Confira se o arquivo é o Relatório de Performance do Profit em CSV.');
  }
  const header = lines[headerIdx].split(';').map((h) => h.trim());
  const col = (name) => header.findIndex((h) => norm(h) === norm(name));
  const missing = REQUIRED.filter((n) => col(n) < 0);
  if (missing.length) throw new Error('Faltam colunas no arquivo: ' + missing.join(', '));

  const idx = {
    asset: col('Ativo'), open: col('Abertura'), close: col('Fechamento'),
    qtyBuy: col('Qtd Compra'), qtySell: col('Qtd Venda'), side: col('Lado'),
    buy: col('Preço Compra'), sell: col('Preço Venda'), avg: col('Médio'),
    result: col('Res. Operação'),
  };

  const trades = [];
  const errors = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const c = line.split(';');
    if (c.length < header.length - 1) { errors.push(`Linha ${i + 1}: colunas a menos`); continue; }
    const side = String(c[idx.side] || '').trim().toUpperCase().startsWith('V') ? 'V' : 'C';
    const buy = parseBR(c[idx.buy]);
    const sell = parseBR(c[idx.sell]);
    const entryAt = parseDateBR(c[idx.open]);
    const exitAt = parseDateBR(c[idx.close]);
    const qty = parseBR(idx.qtyBuy >= 0 ? c[idx.qtyBuy] : c[idx.qtySell]);
    if (!isFinite(entryAt) || !isFinite(buy) || !isFinite(sell) || !qty) { errors.push(`Linha ${i + 1}: dados incompletos`); continue; }
    const code = String(c[idx.asset] || '').trim().toUpperCase();
    const gross = idx.result >= 0 ? parseBR(c[idx.result]) : NaN;
    trades.push({
      kind: 'real',
      source: 'profit',
      assetCode: code,
      assetBase: baseCode(code),
      side,
      entryAt,
      exitAt: isFinite(exitAt) ? exitAt : entryAt,
      entryPrice: side === 'C' ? buy : sell,
      exitPrice: side === 'C' ? sell : buy,
      qty,
      grossOverride: isFinite(gross) ? gross : null,
      averaged: idx.avg >= 0 ? norm(c[idx.avg]).startsWith('s') : false,
      costs: 0,
      importKey: ['profit', code, c[idx.open].trim(), c[idx.close].trim(), side, qty].join('|'),
    });
  }
  return { trades, errors, headerIdx };
}
