// Biblioteca de conceitos: explicações e gráficos-exemplo prontos, sem gastar IA.
import { C, legs, mirror } from './chartsvg.js';
import { TA_CONCEPTS } from './library-ta.js';
import { riscoIlustracao, estatisticaIlustracao } from './library-art.js';
import { SMC_EXTRA, TA_EXTRA, ORDER } from './library-smc.js';
import { SMC_MORE, ifvg, fakeBos, FVG_IFVG_TEXT, FAKE_BOS_TEXT, ORDER_SMC } from './library-smc2.js';

// ---------- Gráficos-exemplo ----------

function obAlta() {
  const candles = [
    C(113, 111), C(111, 112, 0.6, 0.3), C(112, 109), C(109, 110.5, 0.5, 0.4), C(110.5, 107), C(107, 105.5),
    C(105.5, 106.5, 0.3, 0.4), C(106.5, 103.5), C(103.5, 101, 0.3, 0.5), C(101, 105.5, 0.4, 0.3), C(105.5, 110.5, 0.3, 0.2),
    C(110.5, 113, 0.5, 0.4), C(113, 111.5), C(111.5, 108), C(108, 104.5), C(104.5, 103.6, 0.3, 1.2), C(103.6, 107.5, 0.4, 0.3),
    C(107.5, 112, 0.4, 0.3), C(112, 116, 0.5, 0.3),
  ];
  return {
    title: 'Order Block de alta (zona de demanda)',
    candles,
    marks: [
      { type: 'zone', from: 8, to: 'end', top: 103.8, bottom: 100.5, color: 'pos', label: 'Order Block' },
      { type: 'line', price: 111, from: 3, to: 11, color: 'warn', label: 'BOS' },
      { type: 'label', at: [8, 100.5], text: 'último candle de baixa', pos: 'below' },
      { type: 'label', at: [15, 102.4], text: 'reteste e reação', pos: 'below', color: 'pos' },
    ],
  };
}

function obBaixa() {
  const m = mirror(obAlta(), 216);
  m.title = 'Order Block de baixa (zona de oferta)';
  m.marks = m.marks.map((k) => (k.text === 'último candle de baixa' ? { ...k, text: 'último candle de alta' } : k));
  return m;
}

function fvg() {
  const candles = [
    C(100, 101.5), C(101.5, 101), C(101, 102.5), C(102.5, 102), C(102, 102.8, 0.4, 0.3), C(102.8, 108, 0.3, 0.2),
    C(108, 109.5, 0.5, 0.6), C(109.5, 110.5), C(110.5, 108.5), C(108.5, 106, 0.3, 0.8), C(106, 108.5, 0.4, 0.3),
    C(108.5, 111), C(111, 113.5),
  ];
  return {
    title: 'Fair Value Gap (desequilíbrio)',
    candles,
    marks: [
      { type: 'zone', from: 5, to: 'end', top: 107.4, bottom: 103.2, color: 'accent', label: 'FVG' },
      { type: 'line', price: 105.3, from: 5, to: 'end', color: 'muted', label: '50% (CE)' },
      { type: 'label', at: [5, 108.3], text: 'deslocamento', pos: 'above' },
      { type: 'label', at: [9, 105.2], text: 'preenche e reage', pos: 'below', color: 'pos' },
    ],
  };
}

function bosChoch() {
  const pts = [120, 110, 116, 106, 112, 103, 114, 108, 118];
  const { candles, at } = legs(pts, 3, 0.5);
  return {
    title: 'Estrutura: CHoCH e BOS',
    candles,
    marks: [
      { type: 'dot', at: [at[2], 116.4], text: 'LH', color: 'neg' },
      { type: 'dot', at: [at[3], 105.5], text: 'LL', pos: 'below', color: 'neg' },
      { type: 'dot', at: [at[4], 112.4], text: 'LH', color: 'neg' },
      { type: 'dot', at: [at[5], 102.5], text: 'LL', pos: 'below', color: 'neg' },
      { type: 'dot', at: [at[7], 107.5], text: 'HL', pos: 'below', color: 'pos' },
      { type: 'line', price: 112, from: at[4], to: at[6], color: 'warn', label: 'CHoCH' },
      { type: 'line', price: 114, from: at[6], to: at[8], color: 'accent', label: 'BOS' },
    ],
  };
}

function liquidez() {
  const candles = [
    C(104, 106), C(106, 108), C(108, 109.6, 0.4, 0.3), C(109.6, 107.5), C(107.5, 106), C(106, 108), C(108, 109.7, 0.3, 0.3),
    C(109.7, 108), C(108, 109.5, 0.3, 0.3), [109.5, 111.6, 108.5, 108.8], C(108.8, 106), C(106, 103.5), C(103.5, 101),
  ];
  return {
    title: 'Captura de liquidez (sweep)',
    candles,
    marks: [
      { type: 'line', price: 110, from: 2, to: 9, color: 'warn', label: 'Liquidez' },
      { type: 'label', at: [4, 110.3], text: 'topos iguais: stops acima', pos: 'above', color: 'warn' },
      { type: 'label', at: [9, 111.6], text: 'pavio captura e volta', pos: 'above', color: 'neg' },
    ],
  };
}

function liquidezInternaExterna() {
  // range com topo e fundo externos; dentro dele, topos iguais menores e um FVG (liquidez interna)
  const { candles, at } = legs([104, 100, 108.4, 103.5, 106.2, 104.8, 106.2, 102.4, 111.6, 107], [3, 3, 3, 2, 2, 3, 3, 3, 3], 0.4, { 1: { down: 0.4 } });
  const top = candles[at[2]][1], bottom = candles[at[1]][2];
  const sweep = at[8];
  candles[sweep][1] = Math.max(candles[sweep][1], top + 1.2);
  // FVG de verdade: o maior candle de alta da última subida, entre a máxima do anterior e a mínima do seguinte
  let fi = at[7] + 1;
  for (let i = at[7] + 1; i < at[8]; i++) if (candles[i][3] - candles[i][0] > candles[fi][3] - candles[fi][0]) fi = i;
  const fTop = candles[fi + 1][2], fBot = candles[fi - 1][1];
  return {
    title: 'Liquidez interna e externa (BSL e SSL)', candles,
    marks: [
      { type: 'line', price: top, from: at[2], to: 'end', color: 'neg', label: 'BSL externa (topo do range)' },
      { type: 'line', price: bottom, from: at[1], to: 'end', color: 'pos', label: 'SSL externa (fundo do range)' },
      { type: 'line', price: 106.4, from: at[4], to: at[6] + 1, color: 'warn', label: 'BSL interna' },
      fTop > fBot ? { type: 'zone', from: fi - 1, to: fi + 1, top: fTop, bottom: fBot, color: 'accent', label: 'FVG (interna)' } : null,
      { type: 'label', at: [sweep, candles[sweep][1]], text: 'busca a liquidez externa', pos: 'above', color: 'neg' },
    ].filter(Boolean),
  };
}

function premiumDiscount() {
  const { candles, at } = legs([103, 100, 109, 106, 120, 113, 107.5], 3, 0.5);
  return {
    title: 'Premium e Desconto',
    candles,
    marks: [
      { type: 'zone', from: at[1], to: 'end', top: 120, bottom: 110, color: 'neg', label: 'Premium' },
      { type: 'zone', from: at[1], to: 'end', top: 110, bottom: 100, color: 'pos', label: 'Desconto' },
      { type: 'line', price: 110, from: at[1], to: 'end', color: 'muted', label: 'Equilíbrio 50%' },
      { type: 'dot', at: [at[1], 99.6], text: 'fundo', pos: 'below', color: 'muted' },
      { type: 'dot', at: [at[4], 120.4], text: 'topo', color: 'muted' },
    ],
  };
}

function wyckoffAcumulacao() {
  const pts = [130, 121, 124, 108, 118, 110, 116, 111, 115, 105, 112, 109, 121, 116, 128];
  const { candles, at } = legs(pts, 3, 0.5, { 3: { down: 1.6 }, 9: { down: 1.2 } });
  const low = (k) => candles[at[k]][2];
  const high = (k) => candles[at[k]][1];
  return {
    title: 'Wyckoff: esquema de acumulação',
    candles,
    marks: [
      { type: 'line', price: 118, from: at[4], to: at[12], color: 'muted', label: 'Topo do range (AR)' },
      { type: 'line', price: 108, from: at[3], to: at[11], color: 'muted', label: 'Fundo do range (SC)' },
      { type: 'dot', at: [at[1], low(1)], text: 'PS', pos: 'below', color: 'accent' },
      { type: 'dot', at: [at[3], low(3)], text: 'SC', pos: 'below', color: 'accent' },
      { type: 'dot', at: [at[4], high(4)], text: 'AR', color: 'accent' },
      { type: 'dot', at: [at[5], low(5)], text: 'ST', pos: 'below', color: 'accent' },
      { type: 'dot', at: [at[9], low(9)], text: 'Spring', pos: 'below', color: 'pos' },
      { type: 'dot', at: [at[11], low(11)], text: 'Teste', pos: 'below', color: 'accent' },
      { type: 'dot', at: [at[12], high(12)], text: 'SOS', color: 'pos' },
      { type: 'dot', at: [at[13], low(13)], text: 'LPS', pos: 'below', color: 'pos' },
      { type: 'band', from: at[1], to: at[5], text: 'Fase A' },
      { type: 'band', from: at[5] + 1, to: at[8], text: 'Fase B' },
      { type: 'band', from: at[8] + 1, to: at[11], text: 'Fase C' },
      { type: 'band', from: at[11] + 1, to: at[13], text: 'Fase D' },
      { type: 'band', from: at[13] + 1, to: candles.length - 1, text: 'Fase E' },
    ],
  };
}

function wyckoffDistribuicao() {
  const names = { PS: 'PSY', SC: 'BC', Spring: 'UTAD', Teste: 'ST', SOS: 'SOW', LPS: 'LPSY', 'Topo do range (AR)': 'Fundo do range (AR)', 'Fundo do range (SC)': 'Topo do range (BC)' };
  const m = mirror(wyckoffAcumulacao(), 236);
  m.title = 'Wyckoff: esquema de distribuição';
  m.marks = m.marks.map((k) => ({ ...k, text: names[k.text] || k.text, label: names[k.label] || k.label }));
  return m;
}

function spring() {
  const a = legs([109, 100.5, 105.8, 101, 105.5, 101.2], 3, 0.4);
  const sp = [101.2, 101.9, 97.9, 101.6];
  const b = legs([101.6, 104.5, 103, 108.5], 3, 0.4);
  const candles = [...a.candles, sp, ...b.candles];
  const si = a.candles.length;
  return {
    title: 'Spring (teste falso do fundo)',
    candles,
    marks: [
      { type: 'line', price: 100.5, from: a.at[1], to: 'end', color: 'muted', label: 'Suporte' },
      { type: 'line', price: 105.8, from: a.at[2], to: si + 2, color: 'muted', label: 'Resistência' },
      { type: 'dot', at: [si, 97.9], text: 'Spring', pos: 'below', color: 'pos' },
      { type: 'label', at: [si + 3, 101.4], text: 'fechou de volta no range', pos: 'below', color: 'muted' },
    ],
  };
}

// ---------- Conceitos ----------

const BASE_CONCEPTS = [
  {
    id: 'order-block', category: 'SMC', title: 'Order Block', tags: ['SMC'],
    keywords: ['order block', 'orderblock', ' ob ', 'bloco de ordem', 'zona de demanda', 'zona de oferta'],
    charts: [obAlta, obBaixa],
    text: `**Order Block (OB)** é o último candle contrário antes de um movimento forte (deslocamento) que quebra a estrutura. Num OB de alta, é o último candle de baixa antes da subida; num OB de baixa, o último candle de alta antes da queda. A ideia é que ali ficaram ordens grandes, e o preço tende a reagir ao voltar na zona.

**O que torna um OB válido**
- Veio antes de um **deslocamento forte**, com candles de corpo grande.
- O deslocamento deixou um **FVG** (desequilíbrio).
- O movimento causou **quebra de estrutura** (BOS ou CHoCH).
- De preferência, houve **captura de liquidez** antes da formação.
- Ainda **não foi mitigado** (o preço não voltou na zona).
- Está do lado certo do range: OB de alta em **desconto**, OB de baixa em **premium**.

**Erros comuns**
- Marcar qualquer candle contrário como OB, sem deslocamento nem quebra.
- Operar OB contra a tendência do tempo gráfico maior.
- Usar OB já mitigado várias vezes.

**No diário:** registre o setup como "Order Block" e cole o print com a zona marcada. Depois compare no painel o resultado deste setup com os outros.`,
  },
  {
    id: 'fvg', category: 'SMC', title: 'Fair Value Gap (FVG) e iFVG', tags: ['SMC'],
    keywords: ['fvg', 'fair value gap', 'desequilibrio', 'imbalance', 'gap de valor', 'ifvg', 'inversion fvg', 'inversion fair value gap', 'fvg invertido', 'fvg de inversao'],
    charts: [fvg, ifvg],
    text: `**Fair Value Gap (FVG)** é um desequilíbrio criado por um deslocamento rápido: num grupo de 3 candles, o pavio do 1º e o pavio do 3º não se tocam. O espaço entre eles foi negociado de um lado só, e o preço costuma voltar para "reequilibrar".

**Como identificar um FVG de qualidade**
- Nasce de um candle de **deslocamento** forte, não de um movimento lento.
- Está alinhado com a **estrutura** e com o tempo gráfico maior.
- Fica perto de um **OB** ou depois de uma **captura de liquidez**.
- O nível de **50% (CE, consequent encroachment)** costuma ser o ponto de reação.

**Erros comuns**
- Considerar qualquer pequeno buraco como FVG em tempo gráfico muito baixo.
- Esperar reação em FVG contra a tendência principal.

**No diário:** anote se a entrada foi no início, no 50% ou no fim do FVG, para descobrir qual funciona melhor para você.` + FVG_IFVG_TEXT,
  },
  {
    id: 'bos-choch', category: 'SMC', title: 'BOS, CHoCH e os rompimentos falsos', tags: ['SMC', 'Price action'],
    keywords: ['bos', 'choch', 'break of structure', 'quebra de estrutura', 'change of character', 'mudanca de carater', 'estrutura de mercado', 'fake bos', 'fake choch', 'bos falso', 'choch falso', 'falso rompimento de estrutura', 'inducement', 'indutor'],
    charts: [bosChoch, fakeBos],
    text: `**Estrutura de mercado** é a sequência de topos e fundos. Em alta: fundos e topos mais altos (HL e HH). Em baixa: topos e fundos mais baixos (LH e LL).

- **BOS (Break of Structure):** rompimento a favor da tendência atual. Confirma a continuidade.
- **CHoCH (Change of Character):** primeiro rompimento **contra** a tendência, normalmente do último topo mais baixo (em baixa) ou do último fundo mais alto (em alta). É o primeiro sinal de possível reversão.

**Regras práticas**
- Considere o rompimento por **fechamento de candle**, não só por pavio.
- Defina o tempo gráfico da estrutura (ex.: 15 min para contexto, 1–2 min para entrada).
- Depois de um CHoCH, espere o primeiro **pullback** (HL ou LH) antes de pensar em entrada.

**Erros comuns:** chamar de CHoCH qualquer rompimento pequeno dentro de um range; misturar estruturas de tempos gráficos diferentes.` + FAKE_BOS_TEXT,
  },
  {
    id: 'liquidez', category: 'SMC', title: 'Liquidez e captura de liquidez', tags: ['SMC'],
    keywords: ['liquidez', 'liquidity', 'sweep', 'captura de liquidez', 'stop hunt', 'caca stop', 'bsl', 'ssl', 'buy side liquidity', 'sell side liquidity', 'liquidez interna', 'liquidez externa', 'irl', 'erl'],
    charts: [liquidez, liquidezInternaExterna],
    text: `**Liquidez** são as ordens paradas em níveis óbvios, principalmente stops. Quem opera grande precisa dessa liquidez para executar, por isso o preço costuma ir buscá-la.

**BSL e SSL**
- **BSL (Buy Side Liquidity):** liquidez de compra, **acima** dos topos. São os stops de quem está vendido e as ordens de compra de quem espera o rompimento. Ficam acima de topos iguais, topos de swing, PDH, PWH.
- **SSL (Sell Side Liquidity):** liquidez de venda, **abaixo** dos fundos. São os stops de quem está comprado e as vendas de rompimento. Ficam abaixo de fundos iguais, fundos de swing, PDL, PWL.

**Liquidez externa e interna**
- **Externa:** a BSL e a SSL que ficam nos **extremos do range** (o topo e o fundo que delimitam o movimento atual). É o alvo maior do preço.
- **Interna:** o que fica **dentro do range**: topos e fundos menores, topos iguais intermediários e **FVGs**. São alvos menores e regiões de reação no caminho.
- O preço costuma alternar entre as duas: depois de buscar uma liquidez externa, volta para uma interna (por exemplo, um FVG) e então segue para a próxima externa.

**Captura de liquidez (sweep):** o preço passa do nível, aciona os stops e **fecha de volta** do outro lado. O pavio fica para fora, o corpo volta para dentro.

**Como usar**
- Marque topos e fundos iguais, máximas/mínimas do dia anterior e da sessão.
- Depois da captura, procure **CHoCH** e um **OB/FVG** na direção oposta.
- Captura **sem** reação forte não é sinal: pode ser rompimento verdadeiro.

**Erro comum:** entrar contra o rompimento só porque passou do topo, sem esperar o fechamento de volta e a mudança de estrutura.`,
  },
  {
    id: 'premium-discount', category: 'SMC', title: 'Premium e Desconto', tags: ['SMC'],
    keywords: ['premium', 'discount', 'desconto', 'equilibrio', 'zona premium'],
    charts: [premiumDiscount],
    text: `Trace um range do fundo ao topo de uma perna. A metade de cima é **premium** (caro) e a de baixo é **desconto** (barato). O meio (50%) é o **equilíbrio**.

**Regra geral**
- Em contexto de alta, procure compras em **desconto**.
- Em contexto de baixa, procure vendas em **premium**.
- Um OB ou FVG fica mais forte quando coincide com a zona certa.

**Erro comum:** traçar o range em pernas pequenas e irrelevantes. Use a perna que gerou a última quebra de estrutura.`,
  },
  {
    id: 'wyckoff-acumulacao', category: 'Wyckoff', title: 'Wyckoff: acumulação', tags: ['Wyckoff'],
    keywords: ['acumulacao', 'wyckoff', 'fases de wyckoff', 'esquema de wyckoff', 'selling climax', ' sc ', 'sos', 'lps', 'composite man'],
    charts: [wyckoffAcumulacao],
    text: `A **acumulação** é um range onde o dinheiro grande compra aos poucos depois de uma queda. Ela se divide em fases:

- **Fase A (parada da queda):** PS (suporte preliminar), **SC** (selling climax, queda forte com volume alto), **AR** (reação automática, define o topo do range) e **ST** (teste secundário do fundo).
- **Fase B (construção da causa):** oscilação no range; o grande player absorve a oferta.
- **Fase C (teste):** **Spring**, rompimento falso do fundo para pegar liquidez, seguido de **Teste**.
- **Fase D (tendência dentro do range):** **SOS** (sinal de força, rompe o topo) e **LPS** (último ponto de suporte).
- **Fase E:** saída do range e tendência de alta (markup).

**Esforço x resultado:** volume alto com pouco avanço indica absorção. Volume baixo no teste do fundo indica falta de oferta.

**Erro comum:** querer identificar cada evento em tempo real. Wyckoff trabalha com probabilidade: o contexto vai se confirmando com as fases.`,
  },
  {
    id: 'wyckoff-distribuicao', category: 'Wyckoff', title: 'Wyckoff: distribuição', tags: ['Wyckoff'],
    keywords: ['distribuicao', 'utad', 'buying climax', ' bc ', 'sow', 'lpsy', 'upthrust'],
    charts: [wyckoffDistribuicao],
    text: `A **distribuição** é o espelho da acumulação: depois de uma alta, o dinheiro grande vende aos poucos dentro de um range.

- **Fase A:** PSY (oferta preliminar), **BC** (buying climax), **AR** (define o fundo do range), **ST**.
- **Fase B:** oscilação, com possíveis UTs (upthrusts) testando o topo.
- **Fase C:** **UTAD**, rompimento falso do topo que pega a liquidez dos compradores atrasados.
- **Fase D:** **SOW** (sinal de fraqueza, perde o fundo) e **LPSY** (último ponto de oferta, reteste por baixo).
- **Fase E:** tendência de baixa (markdown).

**Dica:** o UTAD é o espelho do Spring. Rompimento do topo que não se sustenta e volta para dentro do range é sinal de fraqueza.`,
  },
  {
    id: 'spring', category: 'Wyckoff', title: 'Spring', tags: ['Wyckoff'],
    keywords: ['spring', 'shakeout', 'falso rompimento do fundo', 'rompimento falso'],
    charts: [spring],
    text: `O **Spring** é um rompimento falso do suporte do range na Fase C da acumulação. O preço perde o fundo, aciona stops e **fecha de volta dentro do range**.

**O que confirma um Spring**
- Volta rápida para dentro do range (de preferência no mesmo candle ou no seguinte).
- Volume que diminui no teste seguinte (falta de oferta).
- Depois, um **SOS** rompendo o topo do range.

**Erro comum:** comprar no momento do rompimento do fundo. O Spring só existe depois que o preço volta para dentro.`,
  },
  {
    id: 'gestao-risco', category: 'Risco e estatística', title: 'Gestão de risco e tamanho da posição', tags: ['Risco'],
    keywords: ['gestao de risco', 'tamanho da posicao', 'quantos contratos', 'calcular posicao', 'risco por trade', 'stop financeiro', 'dimensionar'],
    charts: [riscoIlustracao],
    text: `O tamanho da posição sai do **risco**, não da vontade.

**Fórmula**
1. Defina o risco por trade em R$ (ex.: 1% da conta).
2. Meça a distância até o stop em pontos.
3. **Contratos = risco em R$ ÷ (pontos até o stop × valor do ponto)**.

**Exemplo no WIN:** risco de R$ 100, stop de 150 pontos, ponto a R$ 0,20 → 100 ÷ (150 × 0,20) = **3,3 → 3 contratos**.

**Regras que protegem a conta**
- Perda máxima diária definida antes de abrir o gráfico.
- Não aumentar a mão para recuperar perda.
- Stop no lugar técnico (onde a ideia se invalida), e o tamanho se ajusta a ele.

**No diário:** preencha o stop planejado. O app calcula o resultado em **R** (quantas vezes o risco você ganhou ou perdeu).`,
  },
  {
    id: 'estatistica', category: 'Risco e estatística', title: 'Taxa de acerto, payoff e expectativa', tags: ['Estatística'],
    keywords: ['payoff', 'expectativa', 'taxa de acerto', 'fator de lucro', 'drawdown', 'estatistica'],
    charts: [estatisticaIlustracao],
    text: `Três números dizem se a sua operação tem vantagem:

- **Taxa de acerto:** % de trades com ganho.
- **Payoff:** ganho médio ÷ perda média.
- **Expectativa por trade:** (acerto × ganho médio) − (erro × perda média). Se for positiva, o método ganha dinheiro no longo prazo.

**Exemplo:** acerto de 40% e payoff de 2 → expectativa = 0,4 × 2 − 0,6 × 1 = **+0,2R por trade**.

Acerto baixo não é problema se o payoff compensa, e acerto alto não salva payoff ruim. Olhe também o **drawdown máximo**: a maior queda desde um topo, que mostra o quanto você precisa aguentar.

**No diário:** o Início mostra esses números por período, e o resultado por setup mostra onde está a sua vantagem.`,
  },
];

export const CATEGORIES = ['Candles', 'Figuras gráficas', 'Análise técnica', 'Teoria de Dow', 'Elliott', 'SMC', 'Wyckoff', 'Notícias', 'Risco e estatística'];
const ALL = [...TA_CONCEPTS, ...TA_EXTRA, ...BASE_CONCEPTS, ...SMC_EXTRA, ...SMC_MORE];
ORDER.SMC = ORDER_SMC;
// agrupa por categoria e, onde houver, segue a ordem definida
export const CONCEPTS = CATEGORIES.flatMap((cat) => {
  const list = ALL.filter((c) => c.category === cat);
  const ord = ORDER[cat];
  return ord ? list.sort((a, b) => (ord.indexOf(a.id) + 1 || 99) - (ord.indexOf(b.id) + 1 || 99)) : list;
});

const norm = (s) => ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%]+/g, ' ') + ' ';

export function getConcept(id) {
  return CONCEPTS.find((c) => c.id === id) || null;
}

// Encontra o conceito de uma pergunta conceitual ("o que é...", "como identificar...").
export function matchConcept(question, { strict = true } = {}) {
  const q = norm(question);
  let best = null, bestLen = 0;
  for (const c of CONCEPTS) {
    for (const k of c.keywords) {
      const kn = norm(k).trim();
      if (q.includes(' ' + kn + ' ') && kn.length > bestLen) { best = c; bestLen = kn.length; }
    }
  }
  if (!best) return null;
  if (!strict) return best;
  // pergunta sobre a operação do próprio aluno vai para o Pavio (IA), não para a resposta pronta
  if (/\b(meu|minha|meus|minhas|eu|melhorar|me ajude|errei|operei)\b/.test(q)) return null;
  const words = q.trim().split(' ').length;
  const conceptual = /\b(o que e|o que sao|oque e|como identificar|como reconhecer|explique|explica|defina|significa|conceito|quais sao as fases|como funciona|como calcular|o que torna|qual a diferenca|diferenca entre|quais as regras|quais sao as regras|quais os tipos|quais sao os tipos|como usar|como ler)\b/.test(q);
  return conceptual || words <= 6 ? best : null;
}

export function libraryPromptList() {
  return CONCEPTS.filter((c) => c.charts.length).map((c) => `${c.id} (${c.title})`).join(', ');
}
