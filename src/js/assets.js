// Ativos, setups e listas padrão. Tudo editável em Configurações.
import { getSetting, setSetting } from './db.js';

export const MARKETS = ['B3', 'Forex', 'Cripto', 'NY'];

// pointValue = valor de 1,00 de variação de preço para 1 unidade (contrato, lote ou moeda).
export const DEFAULT_ASSETS = [
  { code: 'WIN', name: 'Mini índice', market: 'B3', pointValue: 0.2, currency: 'BRL', tick: 5 },
  { code: 'IND', name: 'Índice cheio', market: 'B3', pointValue: 1, currency: 'BRL', tick: 5 },
  { code: 'WDO', name: 'Mini dólar', market: 'B3', pointValue: 10, currency: 'BRL', tick: 0.5 },
  { code: 'DOL', name: 'Dólar cheio', market: 'B3', pointValue: 50, currency: 'BRL', tick: 0.5 },
  { code: 'BIT', name: 'Futuro de bitcoin (B3)', market: 'B3', pointValue: 0.01, currency: 'BRL', tick: 5 },
  { code: 'ES', name: 'E-mini S&P 500', market: 'NY', pointValue: 50, currency: 'USD', tick: 0.25 },
  { code: 'MES', name: 'Micro S&P 500', market: 'NY', pointValue: 5, currency: 'USD', tick: 0.25 },
  { code: 'NQ', name: 'E-mini Nasdaq 100', market: 'NY', pointValue: 20, currency: 'USD', tick: 0.25 },
  { code: 'MNQ', name: 'Micro Nasdaq 100', market: 'NY', pointValue: 2, currency: 'USD', tick: 0.25 },
  { code: 'YM', name: 'E-mini Dow', market: 'NY', pointValue: 5, currency: 'USD', tick: 1 },
  { code: 'GC', name: 'Ouro (COMEX)', market: 'NY', pointValue: 100, currency: 'USD', tick: 0.1 },
  { code: 'CL', name: 'Petróleo WTI', market: 'NY', pointValue: 1000, currency: 'USD', tick: 0.01 },
  { code: 'EURUSD', name: 'Euro / Dólar (lote)', market: 'Forex', pointValue: 100000, currency: 'USD', tick: 0.00001 },
  { code: 'GBPUSD', name: 'Libra / Dólar (lote)', market: 'Forex', pointValue: 100000, currency: 'USD', tick: 0.00001 },
  { code: 'XAUUSD', name: 'Ouro spot (lote)', market: 'Forex', pointValue: 100, currency: 'USD', tick: 0.01 },
  { code: 'BTCUSDT', name: 'Bitcoin / USDT', market: 'Cripto', pointValue: 1, currency: 'USD', tick: 0.01 },
  { code: 'ETHUSDT', name: 'Ethereum / USDT', market: 'Cripto', pointValue: 1, currency: 'USD', tick: 0.01 },
];

export const DEFAULT_SETUPS = [
  'Order Block', 'Fair Value Gap (FVG)', 'Quebra de estrutura (BOS)', 'Mudança de caráter (CHoCH)',
  'Captura de liquidez', 'Breaker Block', 'Spring (Wyckoff)', 'UTAD (Wyckoff)',
  'Teste secundário (Wyckoff)', 'LPS / LPSY (Wyckoff)', 'Pullback em tendência', 'Rompimento',
  'Topo/fundo duplo', 'Outro',
];

export const WYCKOFF_PHASES = ['', 'Acumulação', 'Markup (alta)', 'Distribuição', 'Markdown (baixa)', 'Reacumulação', 'Redistribuição'];
export const TRENDS = ['', 'Alta', 'Baixa', 'Lateral'];
export const SESSIONS = ['', 'Pré-abertura', 'Abertura', 'Meio do dia', 'Fechamento', 'Ásia', 'Londres', 'Nova York'];
export const EMOTIONS = ['', 'Calmo', 'Confiante', 'Ansioso', 'Medo', 'FOMO', 'Vingança', 'Euforia', 'Cansado', 'Frustrado'];

let cache = null;

// Etiquetas de erro do trade. "Operado sem erro" é exclusiva: marca que a execução foi correta.
export const NO_ERROR = 'Operado sem erro';
export const DEFAULT_ERROR_TAGS = [
  'Entrou antes do candle fechar',
  'Entrou sem setup do plano',
  'Entrou por medo de perder (FOMO)',
  'Operou contra a tendência maior',
  'Moveu o stop',
  'Aumentou a mão',
  'Saiu antes do alvo sem motivo',
  'Trade de vingança após perda',
];

export async function loadCatalog() {
  if (cache) return cache;
  const assets = await getSetting('assets', null);
  const setups = await getSetting('setups', null);
  const errorTags = await getSetting('errorTags', null);
  cache = {
    assets: assets || DEFAULT_ASSETS.map((a) => ({ ...a })),
    setups: setups || [...DEFAULT_SETUPS],
    errorTags: errorTags || [...DEFAULT_ERROR_TAGS],
  };
  if (!assets) await setSetting('assets', cache.assets);
  if (!setups) await setSetting('setups', cache.setups);
  return cache;
}

export async function saveAssets(list) {
  (await loadCatalog()).assets = list;
  await setSetting('assets', list);
}

export async function saveSetups(list) {
  (await loadCatalog()).setups = list;
  await setSetting('setups', list);
}

export async function saveErrorTags(list) {
  (await loadCatalog()).errorTags = list;
  await setSetting('errorTags', list);
}

export function resetCatalogCache() {
  cache = null;
}

// Futuros da B3 têm vencimento no código (WINZ26, WDOF27, BITG26): a raiz é o ativo.
const B3_FUTURE = /^([A-Z]{3})([FGHJKMNQUVXZ])(\d{2})$/;

export function baseCode(code) {
  const c = String(code || '').trim().toUpperCase();
  const m = c.match(B3_FUTURE);
  return m ? m[1] : c;
}

export function findAsset(catalog, code) {
  const c = String(code || '').trim().toUpperCase();
  const b = baseCode(c);
  return catalog.assets.find((a) => a.code === c) || catalog.assets.find((a) => a.code === b) || null;
}

// Ativo desconhecido (ex.: ação BPAC11): 1 ponto = R$ 1 por unidade.
export function assetOrDefault(catalog, code) {
  return findAsset(catalog, code) || { code: baseCode(code), name: code, market: 'B3', pointValue: 1, currency: 'BRL', tick: 0.01 };
}
