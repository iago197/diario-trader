// Testes da Biblioteca e da leitura das respostas do trader de IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONCEPTS, matchConcept } from '../src/js/library.js';
import { parseAnswer, sanitizeMarks } from '../src/js/annotate.js';
import { renderChart, sanitizeExample } from '../src/js/chartsvg.js';

test('todos os gráficos da biblioteca são válidos', () => {
  for (const c of CONCEPTS) for (const f of c.charts) {
    const ex = f();
    if (ex.svg) { assert.match(ex.svg, /^<svg[\s\S]*<\/svg>$/); continue; }
    for (const [o, hi, lo, cl] of ex.candles.filter(Boolean)) assert.ok(hi >= Math.max(o, cl) && lo <= Math.min(o, cl), c.id);
    assert.match(renderChart(ex), /^<svg/);
  }
});

test('perguntas conceituais vão para a biblioteca', () => {
  assert.equal(matchConcept('O que é um Order Block e o que o torna válido?').id, 'order-block');
  assert.equal(matchConcept('Qual a diferença entre BOS e CHoCH?').id, 'bos-choch');
  assert.equal(matchConcept('fvg').id, 'fvg');
  assert.equal(matchConcept('Como calcular o tamanho da posição pelo risco?').id, 'gestao-risco');
  assert.equal(matchConcept('Hoje operei um OB no WIN às 10h, entrei atrasado e tomei stop, o que fiz de errado na execução?'), null);
  assert.equal(matchConcept('Como lidar com a vontade de recuperar uma perda?'), null);
});

test('novos conceitos: OTE, máximas/mínimas anteriores, VWAP e ajuste', () => {
  assert.equal(matchConcept('O que é a OTE?').id, 'ote');
  assert.equal(matchConcept('o que é PDH e PDL').id, 'pdh-pdl');
  assert.equal(matchConcept('pwl').id, 'pwh-pwl');
  assert.equal(matchConcept('O que é PMH?').id, 'pmh-pml');
  assert.equal(matchConcept('Como usar a VWAP?').id, 'vwap');
  assert.equal(matchConcept('O que é o preço de ajuste?').id, 'ajuste');
  assert.equal(matchConcept('O que é POC?').id, 'volume-profile');
  const smc = CONCEPTS.filter((c) => c.category === 'SMC').map((c) => c.id);
  assert.deepEqual(smc, ['order-block', 'breaker-block', 'fvob', 'fvg', 'bpr', 'bos-choch', 'order-flow', 'liquidez', 'eqh-eql', 'amd', 'premium-discount', 'ote', 'fractais', 'pdh-pdl', 'pwh-pwl', 'pmh-pml', 'volume-profile']);
  const ob = CONCEPTS.find((c) => c.id === 'order-block').charts[0]();
  assert.ok(!ob.marks.some((m) => m.label === 'FVG'));
});

test('separa texto, conceitos, gráfico e marcações', () => {
  const r = parseAnswer('Texto\n\n[[conceito:fvg]]\n\n```grafico\n{"candles":[[1,2,0.5,1.5],[1.5,2,1,1.8],[1.8,2.2,1.6,2]],"marks":[]}\n```\n\n```marcacoes\n{"imagem":1,"itens":[{"tipo":"zona","box_2d":[1,2,3,4]}]}\n```');
  assert.equal(r.clean, 'Texto');
  assert.deepEqual(r.concepts, ['fvg']);
  assert.equal(sanitizeExample(r.examples[0]).candles.length, 3);
  assert.equal(sanitizeMarks(r.marks).itens.length, 1);
});

test('bloco inválido não quebra', () => {
  const r = parseAnswer('Oi\n```marcacoes\n{quebrado\n```');
  assert.equal(r.clean, 'Oi');
  assert.equal(r.marks, null);
});

test('novos conceitos de análise técnica', () => {
  assert.equal(matchConcept('O que é um martelo?').id, 'martelo');
  assert.equal(matchConcept('Como identificar um OCO?').id, 'oco');
  assert.equal(matchConcept('Explique a teoria de Dow').id, 'teoria-dow');
  assert.equal(matchConcept('Quais as regras das ondas de Elliott?').id, 'elliott');
  assert.equal(matchConcept('O que é um candlestick?').id, 'candlestick');
  assert.equal(matchConcept('O que é um candle de engolfo de alta?').id, 'engolfo');
  const ids = new Set(CONCEPTS.map((c) => c.id));
  assert.equal(ids.size, CONCEPTS.length, 'ids repetidos');
});

test('POC e calendário de notícias', () => {
  assert.equal(matchConcept('O que é POC?').id, 'volume-profile');
  assert.equal(matchConcept('Como consultar notícias no Investing?').id, 'calendario-economico');
  assert.equal(matchConcept('o que significa 3 estrelas').id, 'calendario-economico');
});

test('pergunta pessoal vai para a IA', () => {
  assert.equal(matchConcept('Me explique como melhorar meu payoff no mini índice'), null);
  assert.equal(matchConcept('Explique o que é payoff').id, 'estatistica');
});

test('SMC parte 2: EQH/EQL, iFVG, breaker, AMD, order flow, FVOB, fractais, BOS falso e BPR', () => {
  assert.equal(matchConcept('O que é EQH?').id, 'eqh-eql');
  assert.equal(matchConcept('topos iguais').id, 'eqh-eql');
  assert.equal(matchConcept('O que é iFVG?').id, 'fvg');
  assert.equal(matchConcept('O que é um Breaker Block?').id, 'breaker-block');
  assert.equal(matchConcept('O que é o Power of 3?').id, 'amd');
  assert.equal(matchConcept('O que é AMD?').id, 'amd');
  assert.equal(matchConcept('O que é order flow?').id, 'order-flow');
  assert.equal(matchConcept('O que é FVOB?').id, 'fvob');
  assert.equal(matchConcept('Como fazer análise top down?').id, 'fractais');
  assert.equal(matchConcept('O que é fake choch?').id, 'bos-choch');
  assert.equal(matchConcept('O que é BPR?').id, 'bpr');
  assert.equal(matchConcept('O que é liquidez?').id, 'liquidez');
  assert.equal(CONCEPTS.length, 45);
  const SMC_IDS = ['eqh-eql', 'breaker-block', 'fvob', 'bpr', 'order-flow', 'amd', 'fractais', 'fvg', 'bos-choch'];
  for (const c of SMC_IDS.map((id) => CONCEPTS.find((x) => x.id === id))) for (const f of c.charts) { const ex = f(); assert.ok(ex.candles.length > 5, c.id); for (const k of ex.candles.filter(Boolean)) assert.ok(k[1] >= Math.max(k[0], k[3]) && k[2] <= Math.min(k[0], k[3]), c.id); }
});
