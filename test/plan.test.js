// Testes do plano de trading e da calculadora de posição.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positionSize, checkTrade, todayStatus, weekRange, DEFAULT_PLAN } from '../src/js/plan.js';

test('calculadora: WIN com stop de 150 pontos e risco de R$ 100', () => {
  const r = positionSize({ riskBRL: 100, entry: 120000, stop: 119850, pointValue: 0.2, currency: 'BRL' });
  assert.equal(r.qty, 3);
  assert.equal(r.perUnit, 30);
});

test('calculadora: ES em dólar converte pela cotação', () => {
  const r = positionSize({ riskBRL: 1000, entry: 6000, stop: 5996, pointValue: 50, currency: 'USD', usdRate: 5 });
  assert.equal(r.perUnit, 1000);
  assert.equal(r.qty, 1);
  assert.equal(positionSize({ riskBRL: 100, entry: 5400, stop: 5385, pointValue: 10, currency: 'BRL' }).qty, 0);
  assert.equal(positionSize({ riskBRL: 100, entry: 1.1, stop: 1.099, pointValue: 100000, currency: 'USD', usdRate: 5, fractional: true }).qty, 0.2);
});

const plan = { ...DEFAULT_PLAN, active: true, riskPerTrade: 100, maxDailyLoss: 200, maxTradesPerDay: 3, startTime: '09:00', endTime: '12:00', assets: 'WIN', setups: ['Order Block'] };
const at = (h, m) => new Date(2026, 11, 7, h, m).getTime();

test('regras quebradas', () => {
  const t = { id: 'x', kind: 'real', assetBase: 'WDO', assetCode: 'WDOF27', setup: 'Rompimento', stop: '', risk: null, currency: 'BRL', entryAt: at(14, 0) };
  const v = checkTrade(t, plan, []);
  assert.equal(v.length, 4); // sem stop, fora do horário, ativo, setup
});

test('trade depois da perda máxima', () => {
  const prev = [{ id: 'a', kind: 'real', entryAt: at(9, 10), netBRL: -250, open: false }];
  const t = { id: 'b', kind: 'real', assetBase: 'WIN', setup: 'Order Block', stop: 1, risk: 50, currency: 'BRL', entryAt: at(10, 0) };
  assert.deepEqual(checkTrade(t, plan, prev), ['Entrou depois de atingir a perda máxima do dia']);
});

test('situação do dia', () => {
  const trades = [{ kind: 'real', entryAt: at(9, 10), netBRL: -250, open: false }];
  const st = todayStatus(trades, plan, at(10, 0));
  assert.equal(st.level, 'stop');
  assert.equal(st.result, -250);
});

test('semana começa na segunda', () => {
  const w = weekRange(new Date(2026, 11, 9).getTime()); // quarta
  assert.equal(new Date(w.start).getDay(), 1);
});
