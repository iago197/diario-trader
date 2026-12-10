// Biblioteca SMC (parte 2): EQH/EQL, iFVG, Breaker Block, AMD, Order Flow, FVOB, fractais, BOS/CHoCH falsos e BPR.
import { C, legs } from './chartsvg.js';

// ---------- EQH e EQL ----------

function eqhEql() {
  const { candles, at } = legs([104, 110, 104.6, 110, 100, 105, 100, 111.6, 103], [3, 3, 3, 4, 3, 3, 4, 3], 0.35);
  candles[at[1]][1] = 110; candles[at[3]][1] = 110;
  candles[at[4]][2] = 100; candles[at[6]][2] = 100;
  return {
    title: 'EQH e EQL: topos e fundos iguais', candles,
    marks: [
      { type: 'line', price: 110, from: at[1], to: at[7], color: 'neg', label: 'EQH (BSL)' },
      { type: 'line', price: 100, from: at[4], to: 'end', color: 'pos', label: 'EQL (SSL)' },
      { type: 'dot', at: [at[1], 110], text: '1', color: 'neg' },
      { type: 'dot', at: [at[3], 110], text: '2', color: 'neg' },
      { type: 'dot', at: [at[4], 100], text: '1', pos: 'below', color: 'pos' },
      { type: 'dot', at: [at[6], 100], text: '2', pos: 'below', color: 'pos' },
      { type: 'label', at: [at[7], candles[at[7]][1]], text: 'varre o EQH e volta', pos: 'above', color: 'neg' },
    ],
  };
}

// ---------- iFVG ----------

export function ifvg() {
  const candles = [
    C(109.5, 110.5), C(110.5, 111, 0.3, 0.3), C(111, 104, 0.2, 0.3), C(104, 103, 0.3, 0.3), C(103, 102), C(102, 103.5),
    C(103.5, 106), C(106, 111.6, 0.3, 0.2), C(111.6, 112.6), C(112.6, 111), C(111, 109.8, 0.3, 0.5), C(109.8, 112.2, 0.4, 0.3),
    C(112.2, 114.5), C(114.5, 116.2),
  ];
  const top = candles[1][2], bottom = candles[3][1];
  return {
    title: 'iFVG: o FVG invertido', candles,
    marks: [
      { type: 'zone', from: 1, to: 7, top, bottom, color: 'neg', label: 'FVG de baixa' },
      { type: 'zone', from: 7, to: 'end', top, bottom, color: 'pos', label: 'iFVG (vira suporte)' },
      { type: 'label', at: [7, candles[7][1]], text: 'fecha acima: inverte', pos: 'above', color: 'pos' },
      { type: 'label', at: [10, candles[10][2]], text: 'reteste e reação', pos: 'below', color: 'pos' },
    ],
  };
}

// ---------- Breaker Block ----------

function breaker() {
  const { candles, at } = legs([106, 102, 109, 100, 112.5, 108.6, 116], [3, 3, 3, 4, 3, 3], 0.4);
  // o último candle de alta antes da queda do topo B (o OB de baixa que falhou)
  let bi = at[2];
  for (let i = at[2]; i > at[1]; i--) if (candles[i][3] > candles[i][0]) { bi = i; break; }
  const zTop = candles[bi][1], zBot = Math.min(candles[bi][0], candles[bi][3]);
  candles[at[3]][2] = Math.min(candles[at[3]][2], 99.4);
  return {
    title: 'Breaker Block de alta', candles,
    marks: [
      { type: 'zone', from: bi, to: 'end', top: zTop, bottom: zBot, color: 'pos', label: 'Breaker Block' },
      { type: 'dot', at: [at[1], candles[at[1]][2]], text: 'fundo', pos: 'below', color: 'muted' },
      { type: 'dot', at: [at[3], candles[at[3]][2]], text: 'pega a liquidez', pos: 'below', color: 'warn' },
      { type: 'line', price: candles[at[2]][1], from: at[2], to: at[4], color: 'accent', label: 'rompe o topo' },
      { type: 'label', at: [at[5], candles[at[5]][2]], text: 'reteste no breaker', pos: 'below', color: 'pos' },
    ],
  };
}

// ---------- AMD (Power of 3) ----------

function amd() {
  const pts = [105, 106, 104.6, 105.8, 104.8, 105.6, 102.4, 107, 106, 111, 110.2, 113];
  const { candles, at } = legs(pts, [3, 3, 3, 3, 3, 3, 2, 3, 2, 3, 2], 0.3);
  return {
    title: 'AMD (Power of 3): acumulação, manipulação e distribuição', candles,
    marks: [
      { type: 'band', from: 0, to: at[5], text: 'Acumulação' },
      { type: 'band', from: at[5] + 1, to: at[6] + 1, text: 'Manipulação' },
      { type: 'band', from: at[6] + 2, to: candles.length - 1, text: 'Distribuição (expansão)' },
      { type: 'line', price: 105, from: 0, to: 'end', color: 'muted', label: 'abertura' },
      { type: 'line', price: 104.4, from: at[2], to: at[6] + 1, color: 'warn', label: 'fundo do range' },
      { type: 'label', at: [at[6], candles[at[6]][2]], text: 'falso rompimento', pos: 'below', color: 'warn' },
    ],
  };
}

// ---------- Order Flow ----------

function orderFlow() {
  const { candles, at } = legs([100, 106, 103, 110, 107, 114, 111, 118], 3, 0.35);
  const ob = (k) => { // último candle de baixa do recuo que terminou em at[k]
    let i = at[k];
    while (i > 0 && candles[i][3] >= candles[i][0]) i--;
    return { from: i, top: candles[i][1], bottom: candles[i][2] };
  };
  const z = [2, 4, 6].map(ob);
  return {
    title: 'Order flow de alta: OBs respeitados e BOS', candles,
    marks: [
      ...z.map((o, n) => ({ type: 'zone', from: o.from, to: o.from + 4, top: o.top, bottom: o.bottom, color: 'pos', label: n === 0 ? 'OB respeitado' : '' })),
      { type: 'line', price: 106, from: at[1], to: at[3], color: 'accent', label: 'BOS' },
      { type: 'line', price: 110, from: at[3], to: at[5], color: 'accent', label: 'BOS' },
      { type: 'line', price: 114, from: at[5], to: at[7], color: 'accent', label: 'BOS' },
      { type: 'dot', at: [at[2], 102.6], text: 'HL', pos: 'below', color: 'pos' },
      { type: 'dot', at: [at[4], 106.6], text: 'HL', pos: 'below', color: 'pos' },
      { type: 'dot', at: [at[6], 110.6], text: 'HL', pos: 'below', color: 'pos' },
    ],
  };
}

// ---------- FVOB ----------

function fvob() {
  const candles = [
    C(110, 108.5), C(108.5, 107), C(107, 105.5), C(105.5, 104.6, 0.3, 0.4), C(104.6, 109.8, 0.2, 0.2), C(109.8, 111, 0.3, 0.2),
    C(111, 112), C(112, 110), C(110, 107.5, 0.3, 0.4), C(107.5, 106.2, 0.3, 0.5), C(106.2, 109, 0.3, 0.3), C(109, 112.5), C(112.5, 115),
  ];
  const obTop = candles[3][1], obBot = candles[3][2], fvgTop = candles[5][2];
  return {
    title: 'FVOB: Order Block que deixou um FVG', candles,
    marks: [
      { type: 'zone', from: 3, to: 'end', top: fvgTop, bottom: obTop, color: 'accent', label: 'FVG' },
      { type: 'zone', from: 3, to: 'end', top: obTop, bottom: obBot, color: 'pos', label: 'OB' },
      { type: 'label', at: [4, candles[4][1]], text: 'deslocamento', pos: 'above' },
      { type: 'label', at: [9, candles[9][2]], text: 'reação no FVOB', pos: 'below', color: 'pos' },
    ],
  };
}

// ---------- Fractais (do tempo maior para o menor) ----------

function fractalMaior() {
  const { candles, at } = legs([100, 108, 103, 113, 106.5], [4, 3, 4, 4], 0.45);
  return {
    title: 'Tempo maior (H1): tendência e zona de interesse', candles,
    marks: [
      { type: 'dot', at: [at[2], candles[at[2]][2]], text: 'HL', pos: 'below', color: 'pos' },
      { type: 'dot', at: [at[3], candles[at[3]][1]], text: 'HH', color: 'pos' },
      { type: 'zone', from: at[2] - 1, to: 'end', top: 107.6, bottom: 105.6, color: 'accent', label: 'zona do H1' },
      { type: 'label', at: [at[4], candles[at[4]][2]], text: 'preço chega na zona', pos: 'below', color: 'muted' },
    ],
  };
}

function fractalMenor() {
  const pts = [112, 108, 110.5, 106, 109, 104.5, 110, 107.5, 112.5];
  const { candles, at } = legs(pts, 3, 0.35);
  return {
    title: 'Tempo menor (5 min): confirmação dentro da zona', candles,
    marks: [
      { type: 'zone', from: at[3], to: at[6], top: 107, bottom: 104, color: 'accent', label: 'zona do H1' },
      { type: 'dot', at: [at[4], candles[at[4]][1]], text: 'LH', color: 'neg' },
      { type: 'dot', at: [at[5], candles[at[5]][2]], text: 'LL', pos: 'below', color: 'neg' },
      { type: 'line', price: 109, from: at[4], to: at[6], color: 'warn', label: 'CHoCH' },
      { type: 'dot', at: [at[7], candles[at[7]][2]], text: 'HL', pos: 'below', color: 'pos' },
      { type: 'line', price: 110, from: at[6], to: at[8], color: 'accent', label: 'BOS' },
    ],
  };
}

// ---------- BOS e CHoCH falsos ----------

export function fakeBos() {
  const { candles, at } = legs([100, 106, 103, 109, 105.8], 3, 0.35);
  candles.push([105.8, 110.6, 105.6, 108.4]); // pavio rompe o topo, mas fecha abaixo
  const k = candles.length - 1;
  candles.push(C(108.4, 106), C(106, 103.5), C(103.5, 101.2), C(101.2, 99.5));
  return {
    title: 'BOS falso: rompe só no pavio', candles,
    marks: [
      { type: 'line', price: 109, from: at[3], to: k + 2, color: 'warn', label: 'topo anterior' },
      { type: 'label', at: [k, 110.6], text: 'pavio rompe, fecha abaixo', pos: 'above', color: 'neg' },
      { type: 'label', at: [k + 3, candles[k + 3][2]], text: 'volta e perde o fundo', pos: 'below', color: 'neg' },
    ],
  };
}

// ---------- BPR ----------

function bpr() {
  const candles = [
    C(112, 112.5), C(112.5, 111.8, 0.3, 0.3), C(111.8, 106, 0.2, 0.2), C(106, 105.2, 0.3, 0.3), C(105.2, 104.5), C(104.5, 105.5, 0.3, 0.3),
    C(105.5, 111.8, 0.2, 0.2), C(111.8, 112.6, 0.3, 0.3), C(112.6, 113.6), C(113.6, 111.2), C(111.2, 108.8, 0.3, 0.4), C(108.8, 111.6), C(111.6, 114.6),
  ];
  const bearTop = candles[1][2], bearBot = candles[3][1];
  const bullTop = candles[7][2], bullBot = candles[5][1];
  const top = Math.min(bearTop, bullTop), bot = Math.max(bearBot, bullBot);
  return {
    title: 'BPR: FVG de baixa e FVG de alta sobrepostos', candles,
    marks: [
      { type: 'zone', from: 7, to: 'end', top, bottom: bot, color: 'accent', label: 'BPR' },
      { type: 'label', at: [2, candles[2][1]], text: 'FVG de baixa', pos: 'above', color: 'neg' },
      { type: 'label', at: [6, candles[6][2]], text: 'FVG de alta', pos: 'below', color: 'pos' },
      { type: 'label', at: [10, candles[10][2]], text: 'reação no BPR', pos: 'below', color: 'pos' },
    ],
  };
}

// ---------- Conceitos ----------

export const SMC_MORE = [
  {
    id: 'eqh-eql', category: 'SMC', title: 'EQH e EQL (topos e fundos iguais)', tags: ['SMC', 'Liquidez'],
    keywords: ['eqh', 'eql', 'equal high', 'equal low', 'equal highs', 'equal lows', 'topos iguais', 'fundos iguais', 'topo duplo de liquidez'],
    charts: [eqhEql],
    text: `**EQH (Equal Highs)** são dois ou mais topos no mesmo preço, ou quase. **EQL (Equal Lows)** são dois ou mais fundos no mesmo preço. Para o varejo eles parecem resistência e suporte fortes; para o SMC, são **piscinas de liquidez**.

- Acima de um **EQH** ficam os stops de quem vendeu e as ordens de quem compra o rompimento: é **BSL** (liquidez de compra).
- Abaixo de um **EQL** ficam os stops de quem comprou e as vendas de rompimento: é **SSL** (liquidez de venda).

**Como o preço costuma reagir**
- Topos e fundos "limpos demais" costumam ser **varridos**: o preço passa, pega os stops e volta.
- Quanto mais vezes o nível foi tocado e mais óbvio ele é, mais liquidez acumula.
- Depois da varredura, procure **CHoCH** e uma zona de entrada (OB ou FVG) a favor do movimento de volta.

**Erros comuns**
- Colocar o seu próprio stop exatamente acima do EQH ou abaixo do EQL, junto com todo mundo.
- Comprar o rompimento de um EQH sem esperar a confirmação: muitas vezes é só a captura.

**No diário:** marque os EQH e EQL do dia antes de operar e anote se foram varridos.`,
  },
  {
    id: 'breaker-block', category: 'SMC', title: 'Breaker Block', tags: ['SMC'],
    keywords: ['breaker', 'breaker block', 'bloco de quebra', 'breaker de alta', 'breaker de baixa'],
    charts: [breaker],
    text: `**Breaker Block** é um Order Block que **falhou** e passou a funcionar do lado oposto. Ele aparece depois de uma captura de liquidez seguida de quebra de estrutura.

**Como se forma (breaker de alta)**
1. O preço faz um **fundo** e depois um **topo**.
2. Cai, faz um **fundo mais baixo** e captura a liquidez (SSL) do fundo anterior.
3. Sobe com força e **rompe o topo**.
4. O último candle de alta antes da queda (o OB de baixa que deveria segurar o preço) foi rompido: ele vira o **Breaker Block** e passa a ser suporte.

No breaker de baixa, é o mesmo raciocínio invertido: captura de BSL, quebra do fundo, e o último candle de baixa antes da alta vira resistência.

**Breaker x Mitigation Block:** no breaker houve **captura de liquidez** (fundo mais baixo, ou topo mais alto); no mitigation block, não.

**Erros comuns:** chamar de breaker qualquer zona rompida, sem a captura de liquidez e sem o deslocamento que rompe a estrutura.

**No diário:** use o setup "Breaker Block" e cole o print com a captura, a quebra e o reteste marcados.`,
  },
  {
    id: 'fvob', category: 'SMC', title: 'Fair Value Order Block (FVOB)', tags: ['SMC'],
    keywords: ['fvob', 'fair value order block', 'order block com fvg', 'ob com fvg'],
    charts: [fvob],
    text: `**FVOB (Fair Value Order Block)** é um **Order Block seguido de um FVG**: o último candle contrário antes do movimento (o OB) e, logo depois, um deslocamento tão forte que deixou um **Fair Value Gap**. As duas zonas ficam coladas e formam uma região só.

**Por que é forte:** o FVG mostra que o movimento que saiu do OB foi feito com **desequilíbrio**, sinal de participação institucional. É uma confirmação a mais de que aquele OB importa.

**Como usar**
- Marque o OB (o candle) e o FVG logo acima (em alta) ou abaixo (em baixa).
- A reação costuma vir no **FVG**, no **50% do FVG** ou no **topo do OB**.
- Stop além do OB: se o preço fecha além dele, a zona perdeu a validade.

**Erros comuns:** chamar de FVOB um OB cujo movimento foi lento, sem gap; ou ignorar o contexto do tempo gráfico maior.

**No diário:** anote se a reação veio no FVG ou no OB, para saber onde vale mais a pena entrar.`,
  },
  {
    id: 'bpr', category: 'SMC', title: 'BPR (Balanced Price Range)', tags: ['SMC'],
    keywords: ['bpr', 'balanced price range', 'faixa de preco equilibrada', 'fvg sobreposto', 'fvgs sobrepostos'],
    charts: [bpr],
    text: `**BPR (Balanced Price Range)** é a região onde um **FVG de baixa** e um **FVG de alta** se **sobrepõem**. O preço passou por ali com desequilíbrio para os dois lados: primeiro caiu rápido, depois subiu rápido pelo mesmo lugar.

**Como identificar**
1. Um deslocamento deixa um **FVG** numa direção.
2. Pouco depois, um deslocamento contrário atravessa a mesma faixa e deixa outro **FVG** na direção oposta.
3. A faixa em comum aos dois é o **BPR**.

**Como usar**
- O BPR costuma ser uma zona **forte de reação**, a favor do último deslocamento (no exemplo, o de alta).
- Ele aparece muito depois de uma **captura de liquidez**, quando o preço faz o falso movimento e volta com força.
- Se o preço fecha com força além do BPR, a leitura perdeu a validade.

**Erros comuns:** forçar um BPR com FVGs muito distantes no tempo ou de tempos gráficos diferentes.`,
  },
  {
    id: 'order-flow', category: 'SMC', title: 'Order Flow (fluxo de ordens institucional)', tags: ['SMC', 'Price action'],
    keywords: ['order flow', 'orderflow', 'fluxo de ordens', 'fluxo institucional', 'institutional order flow'],
    charts: [orderFlow],
    text: `No SMC, **order flow** é a leitura da **direção do dinheiro institucional** pela estrutura do gráfico: se as zonas de origem dos movimentos estão sendo **respeitadas** ou **rompidas**.

**Order flow de alta**
- Cada recuo para num **Order Block de alta** (ou FVG) e o preço volta a subir.
- Cada subida faz um **BOS**, com fundos e topos mais altos.
- Enquanto os OBs de alta seguram, o order flow é de alta: procure compras nos recuos.

**Quando o order flow muda**
- Um OB de alta é **rompido com fechamento** e o preço faz **CHoCH** para baixo.
- A partir daí, os OBs de baixa passam a segurar o preço.

**Atenção a outro sentido da expressão:** no mercado, "order flow" também é o **fluxo de ordens** visto no book, no times and trades e na agressão de compradores e vendedores. É uma leitura diferente, feita com essas ferramentas da plataforma. Este conceito trata da leitura do SMC pelo gráfico.

**No diário:** antes de operar, escreva em uma frase qual é o order flow do tempo gráfico maior.`,
  },
  {
    id: 'amd', category: 'SMC', title: 'AMD: acumulação, manipulação e distribuição (Power of 3)', tags: ['SMC'],
    keywords: ['amd', 'power of 3', 'power of three', 'po3', 'acumulacao manipulacao e distribuicao', 'acumulacao manipulacao distribuicao', 'judas swing'],
    charts: [amd],
    text: `**AMD**, ou **Power of 3**, descreve como um candle (de um dia, por exemplo) costuma se formar em três fases:

1. **Acumulação:** o preço anda de lado perto da **abertura**, formando um range. Ordens estão sendo montadas.
2. **Manipulação:** um **falso movimento** contra a direção real, que rompe o range e captura a liquidez de um lado (também chamado de *Judas swing*).
3. **Distribuição (expansão):** o movimento real, forte, na direção oposta à manipulação, até perto da máxima (ou mínima) do candle.

**Como enxergar no candle diário:** num dia de alta, a abertura fica perto da mínima; a manipulação faz o pavio de baixo; a distribuição faz o corpo e fecha perto da máxima.

**Como usar**
- A **manipulação** costuma acontecer nas primeiras horas do pregão ou na abertura de uma sessão.
- Não opere o rompimento do range da acumulação sem confirmação: pode ser a manipulação.
- Depois da captura, espere **CHoCH** e uma zona (OB ou FVG) para entrar a favor da expansão.

**Erros comuns:** tentar adivinhar a fase sem contexto; nem todo dia segue o modelo de forma limpa.`,
  },
  {
    id: 'fractais', category: 'SMC', title: 'Fractais: do tempo gráfico maior para o menor', tags: ['SMC', 'Análise técnica'],
    keywords: ['fractal', 'fractais', 'top down', 'analise top down', 'multi timeframe', 'multiplos tempos graficos', 'tempo grafico maior para o menor', 'analise de tempos graficos'],
    charts: [fractalMaior, fractalMenor],
    text: `O mercado é **fractal**: o mesmo desenho (tendência, recuo, quebra de estrutura) se repete em todos os tempos gráficos. A **análise top-down** usa isso: o tempo maior dá a **direção e as zonas**, o tempo menor dá o **momento da entrada**.

**Roteiro em 3 tempos gráficos (exemplo de day trade)**
1. **Contexto (diário ou H4):** qual é a tendência? Onde estão as zonas importantes e a liquidez (PDH, PDL, EQH, EQL)?
2. **Zona (H1 ou 15 min):** marque o OB, FVG ou breaker onde você quer operar, a favor do contexto.
3. **Entrada (5 ou 1 min):** quando o preço chegar na zona, espere a confirmação: captura de liquidez, **CHoCH** e o primeiro recuo.

**Regras práticas**
- Opere a favor do tempo maior; o tempo menor serve para refinar, não para contrariar.
- Use a mesma lógica em todos: estrutura, zona, confirmação.
- Escolha 2 ou 3 tempos gráficos e mantenha sempre os mesmos.

**Erros comuns:** pular para o 1 min sem saber a direção do H1; mudar de tempo gráfico até achar o que confirma a sua vontade.

**No diário:** anote no trade os tempos gráficos usados e a direção do tempo maior.`,
  },
];

// Textos extras para os conceitos que já existiam
export const FVG_IFVG_TEXT = `

**iFVG (Inversion Fair Value Gap)**
O **iFVG** é um FVG que **falhou**: o preço não respeitou o gap e **fechou com força do outro lado**. A partir daí, a zona **inverte de papel**:
- um FVG de baixa rompido para cima vira **suporte** (iFVG de alta);
- um FVG de alta rompido para baixo vira **resistência** (iFVG de baixa).

Para valer, o rompimento precisa ser por **fechamento de candle**, de preferência com deslocamento. O reteste no iFVG costuma ser uma boa região de entrada a favor do novo movimento.`;

export const FAKE_BOS_TEXT = `

**BOS falso e CHoCH falso**
- **BOS falso (fake BOS):** o preço passa do topo (em alta) ou do fundo (em baixa) **só com o pavio**, ou fecha além mas volta logo em seguida. Em vez de continuar, ele reverte: era **captura de liquidez**, não continuação.
- **CHoCH falso (fake CHoCH):** o primeiro rompimento contra a tendência acontece, mas sem força, e logo o preço retoma a tendência anterior. Muitas vezes é um **indutor** (*inducement*): uma quebra pequena que atrai entradas antes do movimento real.

**Como filtrar**
- Exija **fechamento de candle** além do nível, não só pavio.
- Prefira rompimentos com **deslocamento** (candles de corpo grande, deixando FVG).
- Confira o **tempo gráfico maior**: rompimentos contra ele falham com mais frequência.
- Desconfie de rompimentos logo acima de **EQH** ou abaixo de **EQL**: podem ser só a varredura.`;

export const ORDER_SMC = ['order-block', 'breaker-block', 'fvob', 'fvg', 'bpr', 'bos-choch', 'order-flow', 'liquidez', 'eqh-eql', 'amd', 'premium-discount', 'ote', 'fractais', 'pdh-pdl', 'pwh-pwl', 'pmh-pml', 'volume-profile'];
