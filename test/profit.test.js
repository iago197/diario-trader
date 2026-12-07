// Testes do importador do Profit e dos cálculos (arquivo de exemplo com dados fictícios).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseProfitCSV, decodeFile } from '../src/js/profit.js';
import { tradeResult, stats, parseBR } from '../src/js/calc.js';
import { DEFAULT_ASSETS, assetOrDefault, baseCode } from '../src/js/assets.js';

const buf = fs.readFileSync(new URL('./profit-exemplo.csv', import.meta.url));
const { trades, errors } = parseProfitCSV(decodeFile(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)));
const cat = { assets: DEFAULT_ASSETS };

test('lê todas as operações', () => {
  assert.equal(errors.length, 0);
  assert.equal(trades.length, 5);
  assert.equal(trades[0].assetBase, 'WIN');
  assert.equal(trades[1].side, 'V');
  assert.equal(trades[1].entryPrice, 170150); // venda: entrada é o preço de venda
});

test('resultado calculado pelo valor do ponto bate com o Profit', () => {
  for (const t of trades.filter((x) => x.assetBase !== 'BPA')) {
    const r = tradeResult({ ...t, grossOverride: null }, assetOrDefault(cat, t.assetCode));
    assert.ok(Math.abs(r.gross - t.grossOverride) < 0.01, `${t.assetCode}: ${r.gross} x ${t.grossOverride}`);
  }
});

test('estatísticas', () => {
  const s = stats(trades.map((t) => ({ net: t.grossOverride, date: t.entryAt })));
  assert.equal(s.total, 65);
  assert.equal(s.wins, 3);
  assert.equal(s.losses, 2);
  assert.equal(s.maxDD, 165);
});

test('R múltiplo e custos', () => {
  const t = { side: 'C', qty: 1, entryPrice: 170000, exitPrice: 170300, stop: 169850, costs: 2 };
  const r = tradeResult(t, assetOrDefault(cat, 'WINZ26'));
  assert.equal(r.points, 300);
  assert.equal(r.net, 58);
  assert.equal(r.risk, 30);
  assert.ok(Math.abs(r.r - 58 / 30) < 1e-9);
});

test('utilitários', () => {
  assert.equal(parseBR('1.234,56'), 1234.56);
  assert.equal(baseCode('wdof27'), 'WDO');
  assert.equal(baseCode('BPAC11'), 'BPAC11');
});
