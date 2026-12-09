// Biblioteca: OTE e máximas/mínimas anteriores (SMC), VWAP e ajuste (análise técnica).
import { C, legs } from './chartsvg.js';

const hiOf = (cs, a, b) => Math.max(...cs.slice(a, b + 1).map((k) => k[1]));
const loOf = (cs, a, b) => Math.min(...cs.slice(a, b + 1).map((k) => k[2]));
const idxOf = (cs, a, b, v, i) => a + cs.slice(a, b + 1).findIndex((k) => k[i] === v);

// ---------- OTE ----------

function ote() {
  const { candles, at } = legs([103, 100, 109, 106, 120, 113, 105.6, 112, 124], 3, 0.4);
  const lo = 100, hi = 120, lvl = (r) => hi - (hi - lo) * r;
  candles[at[1]][2] = lo - 0.4; candles[at[4]][1] = hi + 0.4;
  return {
    title: 'OTE: entrada na retração de 62% a 79%', candles,
    marks: [
      { type: 'zone', from: at[4], to: 'end', top: lvl(0.62), bottom: lvl(0.79), color: 'pos' },
      { type: 'line', price: lvl(0.62), from: at[4], to: 'end', color: 'pos', dash: false, label: 'OTE 62%' },
      { type: 'line', price: lvl(0.705), from: at[4], to: 'end', color: 'muted', label: '70,5%' },
      { type: 'line', price: lvl(0.79), from: at[4], to: 'end', color: 'pos', dash: false, label: 'OTE 79%' },
      { type: 'line', price: hi, from: at[4], to: 'end', color: 'muted', label: '0% (topo)' },
      { type: 'line', price: lo, from: at[1], to: 'end', color: 'muted', label: '100% (fundo)' },
      { type: 'line', price: 109, from: at[2], to: at[3] + 2, color: 'warn', label: 'BOS' },
      { type: 'dot', at: [at[1], lo - 0.4], text: 'fundo', pos: 'below', color: 'muted' },
      { type: 'dot', at: [at[4], hi + 0.4], text: 'topo', color: 'muted' },
      { type: 'label', at: [at[6], lvl(0.79)], text: 'reação na OTE', pos: 'below', color: 'pos' },
    ],
  };
}

// ---------- Máximas e mínimas anteriores ----------

// Dois períodos lado a lado: o anterior (define a máxima e a mínima) e o atual (reage a elas).
function prevRange({ title, before, now, hiName, loName, a, b, extraB = {} }) {
  const p1 = legs(a, 3, 0.45);
  const p2 = legs(b, 3, 0.45, extraB);
  const candles = [...p1.candles, ...p2.candles];
  const n1 = p1.candles.length;
  const H = hiOf(candles, 0, n1 - 1), L = loOf(candles, 0, n1 - 1);
  return {
    candles, n1, H, L,
    base: (story) => ({
      title, candles,
      marks: [
        { type: 'band', from: 0, to: n1 - 1, text: before },
        { type: 'band', from: n1, to: candles.length - 1, text: now },
        { type: 'line', price: H, from: idxOf(candles, 0, n1 - 1, H, 1), to: 'end', color: 'neg', label: hiName },
        { type: 'line', price: L, from: idxOf(candles, 0, n1 - 1, L, 2), to: 'end', color: 'pos', label: loName },
        ...story,
      ],
    }),
  };
}

function pdhPdl() {
  // ontem 100–110; hoje varre a PDH e volta para dentro do range
  const r = prevRange({
    title: 'PDH e PDL: máxima e mínima do dia anterior', before: 'Ontem', now: 'Hoje', hiName: 'PDH', loName: 'PDL',
    a: [103, 110, 104, 108, 100, 105], b: [105, 108, 106.5, 109.6, 106, 103, 101.5], extraB: { 3: { up: 1.5 } },
  });
  const sweep = r.n1 + 8;
  return r.base([
    { type: 'label', at: [sweep, r.candles[sweep][1]], text: 'varre a PDH e volta', pos: 'above', color: 'neg' },
  ]);
}

function pwhPwl() {
  // semana passada; nesta semana rompe a PWH, volta para testar e continua
  const r = prevRange({
    title: 'PWH e PWL: máxima e mínima da semana anterior', before: 'Semana passada', now: 'Esta semana', hiName: 'PWH', loName: 'PWL',
    a: [102, 108, 101, 106, 100.5, 104], b: [104, 107, 105.5, 111, 108.8, 113.5],
  });
  const ret = r.n1 + 12;
  return r.base([
    { type: 'label', at: [ret, r.candles[ret][2]], text: 'rompe e testa por cima', pos: 'below', color: 'pos' },
  ]);
}

function pmhPml() {
  // mês passado; neste mês o preço desce até a PML e reage
  const r = prevRange({
    title: 'PMH e PML: máxima e mínima do mês anterior', before: 'Mês passado', now: 'Este mês', hiName: 'PMH', loName: 'PML',
    a: [104, 112, 106, 110.5, 101, 105], b: [105, 103, 104.5, 101.2, 104, 107.5], extraB: { 3: { down: 0.6 } },
  });
  const touch = r.n1 + 8;
  return r.base([
    { type: 'label', at: [touch, r.candles[touch][2]], text: 'reage na PML', pos: 'below', color: 'pos' },
  ]);
}

// ---------- VWAP ----------

function vwap() {
  const { candles } = legs([100, 103, 101.6, 104.5, 102.4, 103.2, 101.2, 102.6, 105.2, 104, 107], 3, 0.4);
  const vols = candles.map((_, i) => (i < 4 ? 90 - i * 10 : 35 + ((i * 17) % 23)) + (i >= 24 ? 30 : 0));
  let pv = 0, vv = 0;
  const values = candles.map((k, i) => { const tp = (k[1] + k[2] + k[3]) / 3; pv += tp * vols[i]; vv += vols[i]; return pv / vv; });
  return {
    title: 'VWAP: preço médio ponderado pelo volume do dia', candles,
    marks: [
      { type: 'series', values, color: 'warn', label: 'VWAP' },
      { type: 'label', at: [19, candles[19][2]], text: 'preço volta à VWAP', pos: 'below', color: 'muted' },
      { type: 'volume', values: vols },
    ],
  };
}

// ---------- Ajuste ----------

function ajuste() {
  const day1 = legs([101, 104, 102.5, 106, 104.2, 105], 3, 0.4).candles;
  const day2 = [C(107.2, 108, 0.4, 0.4), ...legs([108, 106.4, 107.2, 105.2, 107.8, 110], 3, 0.4).candles];
  const candles = [...day1, ...day2];
  const n1 = day1.length;
  const adj = 105;
  return {
    title: 'Ajuste: o preço de referência do dia anterior', candles,
    marks: [
      { type: 'band', from: 0, to: n1 - 1, text: 'Ontem' },
      { type: 'band', from: n1, to: candles.length - 1, text: 'Hoje' },
      { type: 'line', price: adj, from: n1 - 3, to: 'end', color: 'warn', label: 'Ajuste de ontem' },
      { type: 'label', at: [n1, 108.4], text: 'abre acima do ajuste', pos: 'above', color: 'muted' },
      { type: 'label', at: [n1 + 9, 105], text: 'volta ao ajuste e reage', pos: 'below', color: 'pos' },
    ],
  };
}

// ---------- Conceitos ----------

export const SMC_EXTRA = [
  {
    id: 'ote', category: 'SMC', title: 'OTE (Optimal Trade Entry)', tags: ['SMC', 'Fibonacci'],
    keywords: ['ote', 'optimal trade entry', 'entrada otima', 'zona ote', '62 79', '70 5', '705'],
    charts: [ote],
    text: `**OTE (Optimal Trade Entry)** é a região de retração entre **62% e 79%** de uma perna de impulso, medida com o Fibonacci. O nível de **70,5%** é o meio da zona. A ideia é entrar no recuo profundo de um movimento que já mostrou força, com stop curto e boa relação de risco e retorno.

**Como marcar (exemplo de alta)**
1. Espere um **deslocamento** que quebre a estrutura (**BOS** ou **CHoCH**).
2. Puxe o Fibonacci do **fundo** que originou o movimento até o **topo** que ele fez.
3. A OTE é a faixa entre 62% e 79% dessa perna. Na baixa, o raciocínio é o mesmo, invertido.

**O que deixa a OTE mais forte**
- Coincide com um **Order Block** ou um **FVG** dentro da zona.
- Está em **desconto** (para compras) ou em **premium** (para vendas).
- Houve **captura de liquidez** antes do impulso.

**Erros comuns**
- Medir a perna errada (de um fundo ou topo qualquer, e não do que causou a quebra).
- Usar a OTE contra a tendência do tempo gráfico maior.
- Tratar a zona como garantia: ela é uma região de interesse, a confirmação vem do preço.

**No diário:** anote se a entrada foi no começo da zona (62%), no meio (70,5%) ou no fim (79%) para ver qual funciona melhor para você.`,
  },
  {
    id: 'pdh-pdl', category: 'SMC', title: 'PDH e PDL (máxima e mínima do dia anterior)', tags: ['SMC', 'Liquidez'],
    keywords: ['pdh', 'pdl', 'pdh e pdl', 'previous day high', 'previous day low', 'maxima do dia anterior', 'minima do dia anterior', 'maxima de ontem', 'minima de ontem'],
    charts: [pdhPdl],
    text: `**PDH (Previous Day High)** é a máxima do dia anterior e **PDL (Previous Day Low)** é a mínima do dia anterior. São as referências mais usadas no day trade porque muita gente coloca stop logo acima da PDH e logo abaixo da PDL. Por isso esses níveis acumulam **liquidez**.

**Como o preço costuma reagir**
- **Varredura (sweep):** o preço passa da PDH ou da PDL, pega os stops e volta para dentro do range de ontem. É uma captura de liquidez.
- **Rompimento com aceitação:** o preço passa e fica do outro lado, testando o nível por fora. Aí a PDH (ou PDL) vira suporte (ou resistência).
- **Alvo:** a PDH e a PDL também servem de alvo natural para operações iniciadas dentro do range.

**Como usar**
- Marque PDH e PDL antes da abertura, junto com o ajuste e as notícias do dia.
- Observe **como** o preço chega no nível: com força (deslocamento) ou devagar, perdendo força.
- Combine com estrutura (BOS/CHoCH) e com OB ou FVG perto do nível.

**Erro comum:** achar que todo toque na PDH ou na PDL é reversão. Às vezes o preço rompe e segue.`,
  },
  {
    id: 'pwh-pwl', category: 'SMC', title: 'PWH e PWL (máxima e mínima da semana anterior)', tags: ['SMC', 'Liquidez'],
    keywords: ['pwh', 'pwl', 'pwh e pwl', 'previous week high', 'previous week low', 'maxima da semana anterior', 'minima da semana anterior', 'maxima semanal'],
    charts: [pwhPwl],
    text: `**PWH (Previous Week High)** é a máxima da semana anterior e **PWL (Previous Week Low)** é a mínima da semana anterior. Funcionam como a PDH e a PDL, mas num tempo maior: são níveis mais fortes, acompanhados por mais participantes e com mais liquidez acumulada.

**Como o preço costuma reagir**
- **Varredura:** passa da PWH ou da PWL, pega os stops e volta. Costuma marcar topos e fundos importantes da semana.
- **Rompimento com teste:** rompe, volta para testar o nível por fora e continua. A antiga máxima vira suporte.
- **Direção da semana:** romper a PWH ou a PWL com força costuma indicar para onde o mercado quer ir nos próximos dias.

**Como usar no day trade**
- Marque PWH e PWL na segunda-feira e mantenha no gráfico a semana toda.
- Quando o preço do dia se aproximar de um desses níveis, reduza a pressa: é região de decisão.
- Eles têm prioridade sobre as referências diárias quando os dois estão perto.

**Erro comum:** esquecer esses níveis porque estão longe no gráfico de 1 ou 5 minutos. Confira sempre no gráfico diário.`,
  },
  {
    id: 'pmh-pml', category: 'SMC', title: 'PMH e PML (máxima e mínima do mês anterior)', tags: ['SMC', 'Liquidez'],
    keywords: ['pmh', 'pml', 'pmh e pml', 'previous month high', 'previous month low', 'maxima do mes anterior', 'minima do mes anterior', 'maxima mensal'],
    charts: [pmhPml],
    text: `**PMH (Previous Month High)** é a máxima do mês anterior e **PML (Previous Month Low)** é a mínima do mês anterior. São as referências de maior peso desta família: definem o "mapa" do mês e costumam segurar ou acelerar o preço quando são atingidas.

**Como o preço costuma reagir**
- **Reação forte** no primeiro toque, principalmente quando o nível também é um suporte ou resistência antigo.
- **Varredura** com volta rápida, quando o mercado só busca a liquidez acumulada ali.
- **Rompimento** com aceitação, que pode mudar a direção do mês.

**Como usar**
- Marque PMH e PML no primeiro dia do mês, junto com PWH/PWL e PDH/PDL. Use cores diferentes para cada tempo.
- Hierarquia: **mês > semana > dia**. Quando um nível mensal está perto, ele pesa mais que os outros.
- No day trade, esses níveis ajudam a definir alvos e regiões onde não vale entrar no meio do caminho.

**Erro comum:** encher o gráfico de linhas. Mantenha só os níveis relevantes para o preço atual.`,
  },
];

export const TA_EXTRA = [
  {
    id: 'vwap', category: 'Análise técnica', title: 'VWAP', tags: ['Análise técnica', 'Volume'],
    keywords: ['vwap', 'preco medio ponderado', 'volume weighted average price', 'media ponderada pelo volume'],
    charts: [vwap],
    text: `**VWAP (Volume Weighted Average Price)** é o **preço médio do dia ponderado pelo volume**. A conta começa na abertura e soma, a cada candle, o preço típico ((máxima + mínima + fechamento) ÷ 3) vezes o volume, dividindo pelo volume total até ali. Ela recomeça todo dia.

**Por que importa:** grandes participantes usam a VWAP para medir se compraram ou venderam bem durante o dia. Por isso o preço costuma respeitar ou voltar para ela.

**Como ler**
- Preço **acima** da VWAP: compradores no controle do dia, em média.
- Preço **abaixo** da VWAP: vendedores no controle.
- Preço **cruzando** a VWAP várias vezes: dia lateral, sem lado definido.
- Retornos à VWAP em tendência costumam ser regiões de interesse para buscar continuação.

**Bandas:** algumas plataformas mostram bandas de desvio padrão acima e abaixo da VWAP. Elas indicam esticamentos do preço em relação à média do dia.

**Erros comuns**
- Usar a VWAP diária para operar em tempo gráfico alto (semanal, diário): ela é ferramenta de intraday.
- Tratar a VWAP como linha exata: é uma região, o preço pode passar um pouco.`,
  },
  {
    id: 'ajuste', category: 'Análise técnica', title: 'Ajuste (preço de ajuste da B3)', tags: ['Análise técnica', 'B3'],
    keywords: ['ajuste', 'preco de ajuste', 'ajuste diario', 'ajuste do dia anterior', 'ajuste de ontem', 'settlement'],
    charts: [ajuste],
    text: `O **ajuste** é o preço de referência que a **B3 calcula no fim de cada pregão** para os contratos futuros (WIN, WDO, IND, DOL e outros). Ele é apurado com base nos negócios dos **minutos finais** do pregão; a janela exata depende de cada contrato e está no Manual de Apreçamento da B3.

**Para que serve na B3:** quem fica posicionado de um dia para o outro tem as posições acertadas pelo ajuste. A diferença entre o preço da operação e o ajuste é creditada ou debitada na conta (o **ajuste diário**). Exemplo da própria B3 para o WIN: comprou 1 contrato a 104.000 e o ajuste do dia foi 104.200 → (104.200 − 104.000) × R$ 0,20 × 1 = **R$ 40** de ajuste a favor.

**Por que o trader observa o ajuste**
- O **ajuste do dia anterior** é uma das referências mais acompanhadas do dia seguinte: muita gente se posiciona em relação a ele.
- O preço costuma **voltar ao ajuste** durante o dia e reagir ali, como suporte ou resistência.
- A distância entre a abertura e o ajuste mostra se o dia abriu com força (gap) ou perto do equilíbrio.

**No day trade:** o seu resultado é calculado entre a entrada e a saída. O ajuste só entra na conta de quem leva a posição para o dia seguinte.

**Erro comum:** confundir o ajuste com o último preço negociado (fechamento). São números diferentes.`,
  },
];

// Ordem de exibição dentro de cada categoria
export const ORDER = {
  SMC: ['order-block', 'fvg', 'bos-choch', 'liquidez', 'premium-discount', 'ote', 'pdh-pdl', 'pwh-pwl', 'pmh-pml', 'volume-profile'],
};
