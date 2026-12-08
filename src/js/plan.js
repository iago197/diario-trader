// Plano de trading: regras do aluno, checagem de cada trade e situação do dia.
import { getSetting, setSetting } from './db.js';

export const DEFAULT_PLAN = {
  active: false,
  riskPerTrade: 100,
  maxDailyLoss: 300,
  dailyTarget: 0,
  maxTradesPerDay: 5,
  startTime: '09:00',
  endTime: '12:00',
  requireStop: true,
  assets: '',
  setups: [],
  rules: 'Só opero a favor do contexto do tempo gráfico maior.\nRespeito o stop, sem mover para trás.\nDepois de 2 stops seguidos, paro o dia.',
};

export async function getPlan() {
  return { ...DEFAULT_PLAN, ...(await getSetting('plan', {})) };
}

export async function savePlan(p) {
  await setSetting('plan', p);
}

const dayKey = (ms) => new Date(ms).toDateString();
const minutes = (hhmm) => { const [h, m] = String(hhmm || '').split(':').map(Number); return isFinite(h) ? h * 60 + (m || 0) : null; };

// Situação do dia a partir dos trades já enriquecidos (resultado em R$).
export function todayStatus(trades, plan, now = Date.now()) {
  const today = trades.filter((t) => (t.kind || 'real') === 'real' && dayKey(t.entryAt) === dayKey(now));
  const closed = today.filter((t) => !t.open);
  const result = closed.reduce((s, t) => s + (t.netBRL || 0), 0);
  const count = today.length;
  const lossHit = plan.maxDailyLoss > 0 && result <= -plan.maxDailyLoss;
  const targetHit = plan.dailyTarget > 0 && result >= plan.dailyTarget;
  const tradesHit = plan.maxTradesPerDay > 0 && count >= plan.maxTradesPerDay;
  const d = new Date(now);
  const nowMin = d.getHours() * 60 + d.getMinutes();
  const s = minutes(plan.startTime), e = minutes(plan.endTime);
  const outOfHours = s != null && e != null && (nowMin < s || nowMin > e);
  let level = 'ok', message = 'Dentro do plano.';
  if (lossHit) { level = 'stop'; message = 'Perda máxima do dia atingida. Pare por hoje.'; }
  else if (tradesHit) { level = 'stop'; message = 'Limite de trades do dia atingido.'; }
  else if (targetHit) { level = 'warn'; message = 'Meta do dia atingida. Proteja o resultado.'; }
  else if (outOfHours) { level = 'warn'; message = `Fora do seu horário (${plan.startTime} às ${plan.endTime}).`; }
  return { result, count, lossHit, targetHit, tradesHit, outOfHours, level, message };
}

// Regras quebradas por um trade (t já enriquecido com risk em moeda do ativo e netBRL).
export function checkTrade(t, plan, allTrades, usdRate = 5.4) {
  if (!plan.active || (t.kind || 'real') !== 'real') return [];
  const v = [];
  const riskBRL = t.risk != null ? (t.currency === 'USD' ? t.risk * usdRate : t.risk) : null;
  if (plan.requireStop && (t.stop === '' || t.stop == null)) v.push('Trade sem stop definido');
  if (riskBRL != null && plan.riskPerTrade > 0 && riskBRL > plan.riskPerTrade * 1.05) v.push(`Risco de R$ ${riskBRL.toFixed(0)} acima do limite de R$ ${plan.riskPerTrade}`);
  const d = new Date(t.entryAt);
  const m = d.getHours() * 60 + d.getMinutes();
  const s = minutes(plan.startTime), e = minutes(plan.endTime);
  if (s != null && e != null && (m < s || m > e)) v.push(`Entrada fora do horário (${plan.startTime} às ${plan.endTime})`);
  const assets = String(plan.assets || '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
  if (assets.length && !assets.includes(t.assetBase) && !assets.includes(t.assetCode)) v.push(`Ativo ${t.assetBase} fora da lista do plano`);
  if (plan.setups?.length && t.setup && !plan.setups.includes(t.setup)) v.push(`Setup "${t.setup}" fora do plano`);
  // trades anteriores do mesmo dia
  const before = allTrades.filter((x) => x.id !== t.id && (x.kind || 'real') === 'real' && dayKey(x.entryAt) === dayKey(t.entryAt) && x.entryAt < t.entryAt);
  const prevResult = before.filter((x) => !x.open).reduce((acc, x) => acc + (x.netBRL || 0), 0);
  if (plan.maxDailyLoss > 0 && prevResult <= -plan.maxDailyLoss) v.push('Entrou depois de atingir a perda máxima do dia');
  if (plan.maxTradesPerDay > 0 && before.length >= plan.maxTradesPerDay) v.push(`Passou do limite de ${plan.maxTradesPerDay} trades no dia`);
  return v;
}

// Quantidade pelo risco: risco em R$ ÷ (distância do stop × valor do ponto convertido para R$)
export function positionSize({ riskBRL, entry, stop, pointValue, currency, usdRate = 5.4, fractional = false }) {
  const dist = Math.abs(Number(entry) - Number(stop));
  if (!(riskBRL > 0) || !(dist > 0) || !(pointValue > 0)) return null;
  const perUnit = dist * pointValue * (currency === 'USD' ? usdRate : 1);
  const raw = riskBRL / perUnit;
  // contratos são inteiros; lotes de Forex e cripto aceitam frações (0,01)
  return { perUnit, raw, qty: fractional ? Math.floor(raw * 100 + 1e-6) / 100 : Math.floor(raw + 1e-9), dist };
}

// Semana ISO (segunda a domingo) de uma data
export function weekRange(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7;
  const start = new Date(d); start.setDate(d.getDate() - day);
  const end = new Date(start); end.setDate(start.getDate() + 7);
  return { start: start.getTime(), end: end.getTime(), key: start.toISOString().slice(0, 10) };
}
