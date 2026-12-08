// Biblioteca: candles, figuras gráficas, análise técnica clássica, Teoria de Dow e Elliott.
import { C, legs, mirror } from './chartsvg.js';
import { calendarioIlustracao } from './library-art.js';

const closes = (cs) => cs.map((k) => (k ? k[3] : null));
function sma(cs, n) {
  const c = closes(cs);
  return c.map((_, i) => (i < n - 1 ? null : c.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n));
}
const down = (from, steps, size = 1.6) => Array.from({ length: steps }, (_, i) => C(from - i * size + 0.2, from - (i + 1) * size - 0.2, 0.5, 0.5));
const up = (from, steps, size = 1.6) => Array.from({ length: steps }, (_, i) => C(from + i * size - 0.2, from + (i + 1) * size + 0.2, 0.5, 0.5));

// ---------- Candles ----------

function anatomia() {
  return {
    title: 'Anatomia do candlestick', bodyMax: 54,
    candles: [null, [100, 111, 97, 108], null, null, [108, 111, 97, 100], null],
    marks: [
      { type: 'label', at: [1, 111], text: 'Máxima', pos: 'left' },
      { type: 'label', at: [1, 108], text: 'Fechamento', pos: 'left', color: 'pos' },
      { type: 'label', at: [1, 100], text: 'Abertura', pos: 'left' },
      { type: 'label', at: [1, 97], text: 'Mínima', pos: 'left' },
      { type: 'label', at: [1, 109.5], text: 'Pavio superior', pos: 'right' },
      { type: 'label', at: [1, 104], text: 'Corpo (alta)', pos: 'right', color: 'pos' },
      { type: 'label', at: [1, 98.5], text: 'Pavio inferior', pos: 'right' },
      { type: 'label', at: [4, 108], text: 'Abertura', pos: 'right' },
      { type: 'label', at: [4, 104], text: 'Corpo (baixa)', pos: 'right', color: 'neg' },
      { type: 'label', at: [4, 100], text: 'Fechamento', pos: 'right', color: 'neg' },
    ],
  };
}

function martelo() {
  const candles = [...down(112, 6), C(102.4, 102.9, 0.2, 4.2), ...up(103, 4)];
  return { title: 'Martelo (fundo de queda)', bodyMax: 24, candles, marks: [{ type: 'dot', at: [6, 98.2], text: 'Martelo', pos: 'below', color: 'pos' }, { type: 'label', at: [6, 100.5], text: 'pavio ≥ 2x o corpo', pos: 'right' }] };
}
function enforcado() {
  const candles = [...up(100, 6), C(109.6, 109.3, 0.2, 4.2), ...down(109.2, 4)];
  return { title: 'Enforcado (topo de alta)', bodyMax: 24, candles, marks: [{ type: 'dot', at: [6, 109.9], text: 'Enforcado', color: 'neg' }] };
}
function estrelaCadente() {
  const candles = [...up(100, 6), C(109.6, 109.2, 4.2, 0.2), ...down(109.1, 4)];
  return { title: 'Estrela cadente (topo)', bodyMax: 24, candles, marks: [{ type: 'dot', at: [6, 113.8], text: 'Estrela cadente', color: 'neg' }] };
}
function marteloInvertido() {
  const candles = [...down(112, 6), C(102.4, 102.8, 4.2, 0.2), ...up(102.9, 4)];
  return { title: 'Martelo invertido (fundo)', bodyMax: 24, candles, marks: [{ type: 'dot', at: [6, 102.2], text: 'Martelo invertido', pos: 'below', color: 'pos' }] };
}
function engolfoAlta() {
  const candles = [...down(112, 5), C(104, 103, 0.3, 0.4), C(102.7, 105.6, 0.4, 0.3), ...up(105.6, 4)];
  return { title: 'Engolfo de alta', bodyMax: 24, candles, marks: [{ type: 'zone', from: 5, to: 6, top: 106, bottom: 102.3, color: 'pos', label: 'corpo verde engole o vermelho' }] };
}
function engolfoBaixa() {
  const m = mirror(engolfoAlta(), 214);
  m.title = 'Engolfo de baixa';
  m.marks[0].label = 'corpo vermelho engole o verde';
  return m;
}
function doji() {
  const candles = [...up(100, 6), C(109.7, 109.75, 1.8, 1.8), ...down(109.6, 4)];
  return { title: 'Doji (indecisão no topo)', bodyMax: 24, candles, marks: [{ type: 'dot', at: [6, 111.6], text: 'Doji', color: 'warn' }, { type: 'label', at: [6, 107.9], text: 'abertura ≈ fechamento', pos: 'below' }] };
}
function harami() {
  const candles = [...down(112, 5), C(104.5, 100, 0.3, 0.4), C(101, 102.6, 0.3, 0.3), ...up(102.6, 4)];
  return { title: 'Harami de alta', bodyMax: 24, candles, marks: [{ type: 'zone', from: 5, to: 5, top: 104.5, bottom: 100, color: 'muted', label: 'mãe' }, { type: 'dot', at: [6, 103], text: 'filho', color: 'pos' }] };
}
function estrelaManha() {
  const candles = [...down(114, 4), C(107.6, 103, 0.3, 0.3), C(102.2, 102.4, 0.6, 0.6), C(103, 107.4, 0.3, 0.3), ...up(107.4, 3)];
  return { title: 'Estrela da manhã', bodyMax: 24, candles, marks: [{ type: 'dot', at: [5, 101.5], text: 'estrela', pos: 'below', color: 'warn' }, { type: 'label', at: [6, 105.3], text: 'fecha acima do meio do 1º', pos: 'right', color: 'pos' }] };
}
function estrelaNoite() {
  const m = mirror(estrelaManha(), 214);
  m.title = 'Estrela da noite';
  m.marks[1].text = 'fecha abaixo do meio do 1º';
  return m;
}
function tresSoldados() {
  const candles = [...down(112, 5), C(104.2, 103.6, 0.3, 0.6), C(103.8, 106.3, 0.3, 0.2), C(106, 108.8, 0.3, 0.2), C(108.5, 111.2, 0.3, 0.2), ...up(111.2, 2, 1)];
  return { title: 'Três soldados brancos', bodyMax: 24, candles, marks: [{ type: 'label', at: [8, 113.5], text: '3 corpos longos de alta em sequência', pos: 'above', color: 'pos' }] };
}
function tresCorvos() {
  const m = mirror(tresSoldados(), 214);
  m.title = 'Três corvos negros';
  m.marks[0].text = '3 corpos longos de baixa em sequência';
  return m;
}

// ---------- Figuras gráficas ----------

function oco() {
  const { candles, at } = legs([100, 109, 104, 115, 104.5, 109.5, 104, 101.5, 104.2, 97], 3, 0.5);
  return {
    title: 'Ombro-cabeça-ombro (OCO)', candles,
    marks: [
      { type: 'line', price: 104.2, from: at[2], to: 'end', color: 'warn', label: 'Linha do pescoço' },
      { type: 'dot', at: [at[1], 109.5], text: 'OE', color: 'neg' },
      { type: 'dot', at: [at[3], 115.5], text: 'Cabeça', color: 'neg' },
      { type: 'dot', at: [at[5], 110], text: 'OD', color: 'neg' },
      { type: 'label', at: [at[8], 104.6], text: 'pullback', pos: 'above' },
    ],
  };
}
function ocoi() {
  const m = mirror(oco(), 212);
  m.title = 'OCO invertido (OCOI)';
  m.marks = m.marks.map((k) => (k.color === 'pos' || k.color === 'neg' ? { ...k, color: 'pos' } : k));
  return m;
}
function topoDuplo() {
  const { candles, at } = legs([100, 110, 104, 110.1, 103.5, 101, 104, 97], 3, 0.5);
  return {
    title: 'Topo duplo', candles,
    marks: [
      { type: 'line', price: 110.3, from: at[1], to: at[3], color: 'neg' },
      { type: 'line', price: 104, from: at[2], to: 'end', color: 'warn', label: 'Linha do pescoço' },
      { type: 'dot', at: [at[1], 110.5], text: 'Topo 1', color: 'neg' },
      { type: 'dot', at: [at[3], 110.6], text: 'Topo 2', color: 'neg' },
    ],
  };
}
function fundoDuplo() {
  const m = mirror(topoDuplo(), 207);
  m.title = 'Fundo duplo';
  m.marks = m.marks.map((k) => ({ ...k, text: k.text?.replace('Topo', 'Fundo'), label: k.label }));
  return m;
}
function trianguloAsc() {
  const { candles, at } = legs([100, 110, 103, 110, 105.5, 110, 107.5, 110, 115], 3, 0.4);
  return {
    title: 'Triângulo ascendente', candles,
    marks: [
      { type: 'line', price: 110.2, from: at[1], to: at[7], color: 'neg', label: 'Resistência plana' },
      { type: 'trend', from: [at[2], 102.6], to: [at[6], 107.1], color: 'pos', label: 'Fundos ascendentes' },
    ],
  };
}
function trianguloSim() {
  const { candles, at } = legs([100, 113, 102.5, 111, 104.5, 109.5, 106, 108.5, 103], 3, 0.4);
  return {
    title: 'Triângulo simétrico', candles,
    marks: [
      { type: 'trend', from: [at[1], 113.3], to: [at[7], 108.8], color: 'neg', label: 'Topos descendentes' },
      { type: 'trend', from: [at[2], 102.1], to: [at[6], 105.6], color: 'pos', label: 'Fundos ascendentes' },
    ],
  };
}
function bandeira() {
  const { candles, at } = legs([100, 112, 109.5, 111, 108.6, 110, 107.9, 115.5], [4, 2, 2, 2, 2, 2, 3], 0.4);
  return {
    title: 'Bandeira de alta', candles,
    marks: [
      { type: 'label', at: [2, 104], text: 'mastro', pos: 'above', color: 'pos' },
      { type: 'trend', from: [at[1], 112.4], to: [at[5], 110.4], color: 'muted' },
      { type: 'trend', from: [at[2], 109.1], to: [at[6], 107.5], color: 'muted', label: 'Bandeira' },
      { type: 'label', at: [at[7] - 1, 113.5], text: 'rompimento', pos: 'above', color: 'pos' },
    ],
  };
}
function cunha() {
  const { candles, at } = legs([100, 106, 102, 108.5, 104.6, 109.8, 106.6, 110.4, 104, 100], 3, 0.4);
  return {
    title: 'Cunha ascendente (sinal de baixa)', candles,
    marks: [
      { type: 'trend', from: [at[1], 106.3], to: [at[7], 110.7], color: 'neg', label: 'Topos' },
      { type: 'trend', from: [at[2], 101.6], to: [at[6], 106.2], color: 'neg', label: 'Fundos (mais inclinados)' },
    ],
  };
}

// ---------- Análise técnica ----------

function suporteResistencia() {
  const { candles, at } = legs([100, 108, 102, 108.1, 102.3, 110.8, 108.2, 114], 3, 0.4);
  return {
    title: 'Suporte, resistência e troca de polaridade', candles,
    marks: [
      { type: 'line', price: 102, from: at[2] - 2, to: at[4] + 1, color: 'pos', label: 'Suporte' },
      { type: 'line', price: 108.2, from: at[1], to: 'end', color: 'warn', label: 'Resistência vira suporte' },
      { type: 'label', at: [at[6], 107.6], text: 'reteste', pos: 'below', color: 'pos' },
    ],
  };
}
function tendenciaCanal() {
  const { candles, at } = legs([100, 106, 103, 109, 106, 112, 109, 115, 112.2], 3, 0.4);
  return {
    title: 'Linha de tendência e canal de alta', candles,
    marks: [
      { type: 'trend', from: [at[2], 102.6], to: [at[8], 111.8], color: 'pos', label: 'Linha de tendência (LTA)' },
      { type: 'trend', from: [at[1], 106.4], to: [at[7], 115.4], color: 'muted', dash: true, label: 'Paralela do canal' },
    ],
  };
}
function mediasMoveis() {
  const { candles } = legs([110, 104, 106, 100, 103, 101, 108, 105, 112, 109, 116], 4, 0.4);
  return {
    title: 'Médias móveis: cruzamento', candles,
    marks: [
      { type: 'series', values: sma(candles, 9), color: 'warn', label: 'Média 9' },
      { type: 'series', values: sma(candles, 21), color: 'accent', label: 'Média 21' },
    ],
  };
}
function fibonacci() {
  const { candles, at } = legs([101, 100, 110, 106, 120, 113, 107.6, 112, 123], 3, 0.4);
  const lo = 100, hi = 120, lvl = (r) => hi - (hi - lo) * r;
  return {
    title: 'Retração de Fibonacci', candles,
    marks: [
      { type: 'line', price: hi, from: at[1], to: 'end', color: 'muted', label: '0%' },
      { type: 'line', price: lvl(0.382), from: at[1], to: 'end', color: 'muted', label: '38,2%' },
      { type: 'line', price: lvl(0.5), from: at[1], to: 'end', color: 'muted', label: '50%' },
      { type: 'line', price: lvl(0.618), from: at[1], to: 'end', color: 'warn', label: '61,8%' },
      { type: 'line', price: lvl(0.786), from: at[1], to: 'end', color: 'muted', label: '78,6%' },
      { type: 'line', price: lo, from: at[1], to: 'end', color: 'muted', label: '100%' },
    ],
  };
}
function volume() {
  const { candles, at } = legs([100, 104, 101, 104.2, 101.5, 104.1, 109, 107.5, 112], [3, 3, 3, 3, 3, 2, 3, 3], 0.4);
  const values = candles.map((_, i) => (i >= at[5] + 1 && i <= at[6] ? 95 + (i % 2) * 10 : 30 + ((i * 7) % 13)));
  return {
    title: 'Rompimento com volume', candles,
    marks: [
      { type: 'line', price: 104.4, from: at[1], to: 'end', color: 'warn', label: 'Resistência' },
      { type: 'label', at: [at[6] - 1, 108], text: 'volume confirma', pos: 'above', color: 'pos' },
      { type: 'volume', values },
    ],
  };
}
function volumeProfile() {
  const { candles } = legs([101, 106.5, 103, 107, 103.6, 106.2, 104.2, 105.8, 103.4, 108.6, 105.4, 106], 3, 0.4);
  const bins = [];
  for (let p = 100.5; p <= 110; p += 0.5) {
    const d = p - 105;
    bins.push({ price: p, vol: Math.round(100 * Math.exp(-(d * d) / 3.2) + 6 + ((p * 10) % 7)) });
  }
  return {
    title: 'Perfil de volume: POC e área de valor', candles,
    marks: [
      { type: 'profile', bins, vah: 107, val: 103.5, widthFrac: 0.24 },
      { type: 'line', price: 105, from: 0, to: 'end', color: 'warn', label: 'POC' },
      { type: 'line', price: 107, from: 0, to: 'end', color: 'accent', label: 'VAH' },
      { type: 'line', price: 103.5, from: 0, to: 'end', color: 'accent', label: 'VAL' },
    ],
  };
}

function dow() {
  const { candles, at } = legs([100, 108, 104, 113, 109, 118, 111.5, 121, 116, 125], 3, 0.4);
  return {
    title: 'Teoria de Dow: tendência primária de alta', candles,
    marks: [
      { type: 'dot', at: [at[2], 103.6], text: 'fundo', pos: 'below', color: 'pos' },
      { type: 'dot', at: [at[4], 108.6], text: 'fundo +alto', pos: 'below', color: 'pos' },
      { type: 'dot', at: [at[6], 111], text: 'fundo +alto', pos: 'below', color: 'pos' },
      { type: 'dot', at: [at[3], 113.4], text: 'topo', color: 'pos' },
      { type: 'dot', at: [at[5], 118.4], text: 'topo +alto', color: 'pos' },
      { type: 'band', from: at[5] + 1, to: at[6], text: 'correção secundária' },
      { type: 'trend', from: [at[2], 103.6], to: [at[8], 115.6], color: 'muted', dash: true, label: 'Primária' },
    ],
  };
}
function elliott() {
  const { candles, at } = legs([100, 108, 103, 121, 115, 124, 116, 120.5, 111], [3, 2, 5, 2, 3, 3, 2, 3], 0.4);
  const pt = (k, p, pos) => ({ type: 'dot', at: [at[k], p], text: ['', '1', '2', '3', '4', '5', 'A', 'B', 'C'][k], pos, color: k <= 5 ? 'pos' : 'neg' });
  return {
    title: 'Elliott: 5 ondas de impulso + correção A-B-C', candles,
    marks: [
      pt(1, 108.4), pt(2, 102.6, 'below'), pt(3, 121.4), pt(4, 114.6, 'below'), pt(5, 124.4), pt(6, 115.6, 'below'), pt(7, 120.9), pt(8, 110.6, 'below'),
      { type: 'line', price: 108, from: at[1], to: at[4], color: 'warn', label: 'topo da onda 1' },
      { type: 'band', from: 0, to: at[5], text: 'Impulso (5 ondas)' },
      { type: 'band', from: at[5] + 1, to: at[8], text: 'Correção' },
    ],
  };
}

// ---------- Conceitos ----------

export const TA_CONCEPTS = [
  {
    id: 'candlestick', title: 'O que é um candlestick', category: 'Candles', tags: ['Candles'],
    keywords: ['candlestick', 'candle', 'vela', 'pavio', 'sombra do candle', 'corpo do candle'],
    charts: [anatomia],
    text: `O **candlestick** (vela) mostra quatro preços de um período: **abertura, máxima, mínima e fechamento**.

- **Corpo:** vai da abertura ao fechamento. Verde (ou branco) quando fecha acima da abertura; vermelho (ou preto) quando fecha abaixo.
- **Pavios (sombras):** mostram até onde o preço foi e voltou. Pavio longo = rejeição daquele preço.
- Cada candle depende do **tempo gráfico**: no gráfico de 5 minutos, cada vela resume 5 minutos.

**Como ler**
- Corpo grande e pavios curtos: um lado dominou o período.
- Corpo pequeno: equilíbrio ou indecisão.
- Pavio inferior longo numa região de suporte: compradores defenderam o preço.

**Erro comum:** ler um candle isolado. Um padrão só tem valor no **contexto** (tendência, suporte/resistência, liquidez).`,
  },
  {
    id: 'martelo', title: 'Martelo e enforcado', category: 'Candles', tags: ['Candles', 'Reversão'],
    keywords: ['martelo', 'hammer', 'enforcado', 'hanging man'],
    charts: [martelo, enforcado],
    text: `Os dois têm o mesmo desenho: **corpo pequeno no alto e pavio inferior longo** (pelo menos 2x o corpo), com pouco ou nenhum pavio superior. O que muda é o lugar onde aparecem.

- **Martelo:** no fundo de uma queda. Mostra que vendedores empurraram o preço para baixo, mas os compradores trouxeram de volta. Sinal de possível reversão para alta.
- **Enforcado:** no topo de uma alta. Mostra que já houve venda forte durante o candle. Sinal de alerta de reversão para baixa.

**Confirmação:** espere o candle seguinte. Martelo confirma quando o próximo fecha acima da máxima dele; enforcado, quando o próximo fecha abaixo da mínima.

**Mais força quando:** aparece em suporte/resistência, depois de captura de liquidez ou com volume acima da média.`,
  },
  {
    id: 'estrela-cadente', title: 'Estrela cadente e martelo invertido', category: 'Candles', tags: ['Candles', 'Reversão'],
    keywords: ['estrela cadente', 'shooting star', 'martelo invertido', 'inverted hammer'],
    charts: [estrelaCadente, marteloInvertido],
    text: `Desenho: **corpo pequeno embaixo e pavio superior longo** (pelo menos 2x o corpo).

- **Estrela cadente:** no topo de uma alta. Os compradores tentaram subir, mas o preço foi rejeitado e voltou. Sinal de possível reversão para baixa.
- **Martelo invertido:** no fundo de uma queda. Mostra a primeira tentativa de compra; precisa de confirmação mais forte.

**Confirmação:** o candle seguinte fechando na direção da reversão.

**Erro comum:** vender toda estrela cadente no meio de uma tendência forte, sem resistência nem liquidez acima.`,
  },
  {
    id: 'engolfo', title: 'Engolfo de alta e de baixa', category: 'Candles', tags: ['Candles', 'Reversão'],
    keywords: ['engolfo', 'engulfing', 'engolfo de alta', 'engolfo de baixa'],
    charts: [engolfoAlta, engolfoBaixa],
    text: `Padrão de **dois candles** em que o corpo do segundo **engole por completo** o corpo do primeiro, na cor contrária.

- **Engolfo de alta:** depois de uma queda, um candle vermelho seguido de um verde maior que o engole. Os compradores tomaram o controle.
- **Engolfo de baixa:** depois de uma alta, um candle verde seguido de um vermelho maior.

**O que dá força:** o segundo corpo bem maior que o primeiro, fechamento perto da máxima (alta) ou da mínima (baixa), local relevante (suporte, resistência, OB) e volume maior.

**Relação com SMC:** muitas vezes o candle engolfado é justamente o **Order Block**.`,
  },
  {
    id: 'doji', title: 'Doji', category: 'Candles', tags: ['Candles', 'Indecisão'],
    keywords: ['doji', 'dragonfly', 'gravestone', 'libelula', 'lapide'],
    charts: [doji],
    text: `O **doji** tem abertura e fechamento praticamente iguais: o corpo vira quase uma linha. Ele mostra **equilíbrio e indecisão**.

**Tipos**
- **Doji comum:** pavios parecidos dos dois lados.
- **Doji libélula:** pavio inferior longo (parecido com o martelo).
- **Doji lápide:** pavio superior longo (parecido com a estrela cadente).
- **Doji pernalta:** pavios longos dos dois lados, muita volatilidade sem vencedor.

**Como usar:** depois de uma tendência longa, em resistência ou suporte, o doji avisa que o movimento perdeu força. A direção vem do **candle seguinte**.

**Erro comum:** tratar doji no meio de um range como sinal. Ali ele é só mais um candle de indecisão.`,
  },
  {
    id: 'harami', title: 'Harami', category: 'Candles', tags: ['Candles', 'Reversão'],
    keywords: ['harami', 'candle mae', 'inside bar', 'barra interna'],
    charts: [harami],
    text: `O **harami** é formado por um candle grande (a "mãe") seguido de um candle pequeno cujo corpo cabe **dentro** do corpo do anterior. É o contrário do engolfo e indica **perda de força** do movimento.

- **Harami de alta:** depois de uma queda, mãe vermelha e filho verde.
- **Harami de baixa:** depois de uma alta, mãe verde e filho vermelho.

**Inside bar:** versão em que o candle inteiro (com pavios) fica dentro da máxima e da mínima do anterior. Muito usado para operar o rompimento da mãe.

**Confirmação:** rompimento da máxima (alta) ou da mínima (baixa) do candle mãe.`,
  },
  {
    id: 'estrela-manha-noite', title: 'Estrela da manhã e estrela da noite', category: 'Candles', tags: ['Candles', 'Reversão'],
    keywords: ['estrela da manha', 'estrela da noite', 'morning star', 'evening star'],
    charts: [estrelaManha, estrelaNoite],
    text: `Padrão de **três candles** de reversão.

- **Estrela da manhã (fundo):** 1) candle grande de baixa; 2) candle pequeno (a "estrela", às vezes um doji), de preferência abrindo abaixo; 3) candle de alta que fecha **acima do meio** do primeiro.
- **Estrela da noite (topo):** o espelho: alta forte, estrela, e candle de baixa que fecha abaixo do meio do primeiro.

**Leitura:** o primeiro mostra a força de um lado, a estrela mostra que essa força parou, e o terceiro mostra o outro lado assumindo.

**Mais força:** em suporte/resistência, com o terceiro candle de volume alto.`,
  },
  {
    id: 'tres-soldados-corvos', title: 'Três soldados brancos e três corvos negros', category: 'Candles', tags: ['Candles', 'Reversão'],
    keywords: ['tres soldados', 'three white soldiers', 'tres corvos', 'three black crows'],
    charts: [tresSoldados, tresCorvos],
    text: `- **Três soldados brancos:** três candles de alta seguidos, de corpo longo, cada um abrindo dentro do corpo do anterior e fechando perto da máxima. Depois de uma queda, indica reversão forte para alta.
- **Três corvos negros:** o espelho, três candles de baixa fortes depois de uma alta.

**Cuidado:** se os candles forem muito longos, o preço pode já estar esticado; espere um recuo antes de pensar em entrada. Pavios superiores crescendo nos soldados mostram perda de força.`,
  },
  {
    id: 'oco', title: 'Ombro-cabeça-ombro (OCO e OCOI)', category: 'Figuras gráficas', tags: ['Figuras', 'Reversão'],
    keywords: ['oco', 'ombro cabeca ombro', 'ocoi', 'head and shoulders', 'linha do pescoco'],
    charts: [oco, ocoi],
    text: `O **OCO** é uma figura de **reversão de alta para baixa**: um topo (ombro esquerdo), um topo mais alto (cabeça) e um topo mais baixo (ombro direito). A **linha do pescoço** liga os fundos entre eles.

- **Confirmação:** fechamento abaixo da linha do pescoço.
- **Pullback:** é comum o preço voltar para testar a linha do pescoço por baixo.
- **Objetivo:** a distância da cabeça até o pescoço, projetada a partir do rompimento.

O **OCOI (invertido)** é o espelho, no fundo de uma queda, e indica reversão para alta.

**Erro comum:** antecipar a figura antes do rompimento do pescoço. Sem rompimento, ainda é só um range.`,
  },
  {
    id: 'topo-fundo-duplo', title: 'Topo duplo e fundo duplo', category: 'Figuras gráficas', tags: ['Figuras', 'Reversão'],
    keywords: ['topo duplo', 'fundo duplo', 'double top', 'double bottom', 'topo triplo', 'fundo triplo'],
    charts: [topoDuplo, fundoDuplo],
    text: `- **Topo duplo:** o preço testa duas vezes a mesma resistência e não passa. Confirma quando perde o fundo entre os dois topos (linha do pescoço). Indica reversão para baixa.
- **Fundo duplo:** o espelho, dois testes no mesmo suporte e rompimento do topo entre eles. Indica reversão para alta.

**Objetivo:** a altura da figura projetada a partir do rompimento.

**Ligação com SMC:** dois topos iguais formam **liquidez**. Muitas vezes o preço faz uma captura acima deles antes de cair, e o "topo duplo" vira um topo com sweep.`,
  },
  {
    id: 'triangulos', title: 'Triângulos', category: 'Figuras gráficas', tags: ['Figuras', 'Continuação'],
    keywords: ['triangulo', 'triangulo ascendente', 'triangulo descendente', 'triangulo simetrico'],
    charts: [trianguloAsc, trianguloSim],
    text: `Triângulos são **consolidações** em que a amplitude vai diminuindo até um rompimento.

- **Ascendente:** resistência plana e fundos cada vez mais altos. Tende a romper para cima.
- **Descendente:** suporte plano e topos cada vez mais baixos. Tende a romper para baixo.
- **Simétrico:** topos descendentes e fundos ascendentes. Normalmente rompe na direção da tendência anterior.

**Regras práticas:** espere o **fechamento** fora da figura, de preferência com volume. Rompimentos perto do vértice (ponta) perdem força. Objetivo: a altura da base projetada no rompimento.`,
  },
  {
    id: 'bandeira', title: 'Bandeira e flâmula', category: 'Figuras gráficas', tags: ['Figuras', 'Continuação'],
    keywords: ['bandeira', 'flamula', 'flag', 'pennant', 'mastro'],
    charts: [bandeira],
    text: `Figuras de **continuação** que aparecem depois de um movimento forte (o **mastro**).

- **Bandeira:** pequeno canal inclinado **contra** o mastro (numa alta, um canalzinho descendente).
- **Flâmula:** pequeno triângulo simétrico no lugar do canal.

**Confirmação:** rompimento da bandeira a favor do mastro. **Objetivo:** o tamanho do mastro projetado a partir do rompimento.

**Boa bandeira:** mastro com candles fortes, correção curta e com volume caindo. Correção que devolve mais da metade do mastro já não é bandeira.`,
  },
  {
    id: 'cunha', title: 'Cunha', category: 'Figuras gráficas', tags: ['Figuras', 'Reversão'],
    keywords: ['cunha', 'wedge', 'cunha ascendente', 'cunha descendente'],
    charts: [cunha],
    text: `Na **cunha**, as duas linhas apontam para o mesmo lado e vão se fechando.

- **Cunha ascendente:** topos e fundos subindo, mas os fundos sobem mais rápido. A alta perde força; o sinal é de **baixa** quando rompe a linha de baixo.
- **Cunha descendente:** o espelho, com sinal de **alta** quando rompe a linha de cima.

**Diferença para o triângulo:** no triângulo, uma linha é plana ou as duas vão em direções opostas; na cunha, as duas vão para o mesmo lado.`,
  },
  {
    id: 'suporte-resistencia', title: 'Suporte e resistência', category: 'Análise técnica', tags: ['Análise técnica'],
    keywords: ['suporte', 'resistencia', 'troca de polaridade', 'suporte e resistencia'],
    charts: [suporteResistencia],
    text: `- **Suporte:** região onde a compra costuma aparecer e segurar a queda.
- **Resistência:** região onde a venda costuma aparecer e segurar a alta.

São **regiões**, não linhas exatas. Quanto mais vezes testadas e quanto mais relevante o tempo gráfico, mais importantes.

**Troca de polaridade:** resistência rompida tende a virar suporte (e o contrário). O reteste da região rompida é um dos pontos clássicos de estudo.

**Onde marcar:** máximas e mínimas do dia anterior, da semana, números redondos, topos e fundos relevantes, ajuste do dia anterior (futuros da B3).

**Erro comum:** encher o gráfico de linhas. Marque só as que o preço realmente respeitou.`,
  },
  {
    id: 'tendencia-canal', title: 'Linhas de tendência e canais', category: 'Análise técnica', tags: ['Análise técnica'],
    keywords: ['linha de tendencia', 'lta', 'ltb', 'canal de alta', 'canal de baixa', 'canal'],
    charts: [tendenciaCanal],
    text: `- **LTA (linha de tendência de alta):** liga pelo menos dois fundos ascendentes; vale mais depois do terceiro toque.
- **LTB (linha de tendência de baixa):** liga topos descendentes.
- **Canal:** uma paralela à linha de tendência passando pelos topos (na alta) ou fundos (na baixa).

**Uso:** a linha mostra a inclinação e o ritmo da tendência. O rompimento da LTA/LTB é um **alerta**, não uma reversão confirmada: confirme com estrutura (topos e fundos) ou com um CHoCH.

**Erro comum:** forçar a linha cortando corpos de candles para fazer caber.`,
  },
  {
    id: 'medias-moveis', title: 'Médias móveis', category: 'Análise técnica', tags: ['Análise técnica', 'Indicadores'],
    keywords: ['media movel', 'medias moveis', 'mme', 'mma', 'ema', 'sma', 'cruzamento de medias', 'media de 9', 'media de 21', 'media de 200'],
    charts: [mediasMoveis],
    text: `A **média móvel** suaviza o preço e mostra a direção média dos últimos N candles.

- **Simples (MMA/SMA):** todos os candles pesam igual.
- **Exponencial (MME/EMA):** os candles recentes pesam mais; reage mais rápido.

**Usos comuns**
- **Filtro de tendência:** preço acima da média de 200 períodos = contexto de alta.
- **Cruzamento:** média curta (ex.: 9) cruzando a longa (ex.: 21) para cima indica força compradora.
- **Suporte/resistência dinâmicos:** em tendência, o preço costuma respeitar a média nos recuos.

**Limitação:** médias são **atrasadas** e dão muitos sinais falsos em mercado lateral. Use como contexto, não como gatilho isolado.`,
  },
  {
    id: 'fibonacci', title: 'Fibonacci', category: 'Análise técnica', tags: ['Análise técnica'],
    keywords: ['fibonacci', 'fibo', 'retracao', '61 8', '618', 'golden zone', 'zona de ouro'],
    charts: [fibonacci],
    text: `A **retração de Fibonacci** mede quanto uma correção devolveu do movimento anterior. Trace do fundo ao topo (numa alta) ou do topo ao fundo (numa baixa).

**Níveis principais:** 23,6% · 38,2% · 50% · **61,8%** · 78,6%. A região entre 61,8% e 78,6% é muito usada (no SMC, chamada de **OTE**, optimal trade entry).

**Projeções** (127,2%, 161,8%) servem para estimar alvos.

**Como usar bem:** Fibonacci ganha força quando coincide com outro motivo (OB, FVG, suporte, média). Sozinho, é só uma régua.

**Erro comum:** trocar o ponto de origem até "encaixar". Use a perna que gerou a quebra de estrutura.`,
  },
  {
    id: 'volume', title: 'Volume', category: 'Análise técnica', tags: ['Análise técnica', 'Wyckoff'],
    keywords: ['volume', 'volume financeiro', 'esforco e resultado', 'esforco x resultado'],
    charts: [volume],
    text: `O **volume** mostra quanto foi negociado em cada candle. Ele confirma ou desmente o movimento do preço.

- **Rompimento com volume alto:** mais confiável.
- **Rompimento com volume baixo:** suspeito, pode ser falso.
- **Tendência com volume caindo:** perda de força.

**Esforço x resultado (Wyckoff):** volume alto (esforço) com pouco avanço do preço (resultado) indica **absorção**: alguém grande está segurando do outro lado. Volume baixo num teste de fundo indica falta de vendedores.

**Na B3:** prefira o volume de contratos ou financeiro do próprio ativo (WIN, WDO). Em Forex à vista, o volume é só de ticks da corretora.`,
  },
  {
    id: 'volume-profile', title: 'Perfil de volume e POC', category: 'Análise técnica', tags: ['Análise técnica', 'Volume'],
    keywords: ['poc', 'point of control', 'ponto de controle', 'volume profile', 'perfil de volume', 'vah', 'val', 'area de valor', 'value area', 'hvn', 'lvn', 'vpoc'],
    charts: [volumeProfile],
    text: `O **perfil de volume** (volume profile) mostra o volume negociado **em cada preço**, num histograma deitado ao lado do gráfico. Ele responde: onde o mercado aceitou negociar e onde passou rápido?

- **POC (Point of Control):** o preço com **maior volume** do período. É o "preço justo" que o mercado encontrou e costuma funcionar como ímã e como suporte/resistência.
- **Área de valor (VA):** a faixa onde ocorreram cerca de **70% do volume**. O limite de cima é a **VAH** (Value Area High) e o de baixo, a **VAL** (Value Area Low).
- **HVN e LVN:** nós de volume alto (o preço tende a desacelerar e lateralizar) e de volume baixo (o preço tende a atravessar rápido).

**Como usar no day trade**
- Use o perfil do **dia anterior**: POC, VAH e VAL viram referências para o dia seguinte.
- Abertura **dentro** da área de valor do dia anterior tende a lateralizar dentro dela; abertura **fora** pode buscar a área ou mostrar força para continuar.
- POC que ainda não foi revisitado (**naked POC**) costuma atrair o preço.

**Ligação com o resto:** POC e VAH/VAL ficam mais fortes quando coincidem com OB, FVG, suporte/resistência ou um range de Wyckoff.

**Erro comum:** usar o perfil de um período qualquer. Defina antes qual perfil você lê (sessão, dia anterior, semana).`,
  },
  {
    id: 'calendario-economico', title: 'Como consultar notícias no calendário do Investing', category: 'Notícias', tags: ['Notícias', 'Risco'],
    keywords: ['noticia', 'noticias', 'calendario economico', 'investing', 'investing com', '3 estrelas', 'tres estrelas', 'estrelas', 'agenda economica', 'agenda do dia', 'impacto da noticia'],
    charts: [calendarioIlustracao],
    text: `A ilustração mostra uma tela genérica de calendário com valores fictícios; o layout do site real pode mudar. Você pode guardar aqui o seu próprio print em "Seus prints".

O objetivo não é interpretar a notícia, e sim **saber se há notícia de impacto** no seu horário de operação, antes de abrir o gráfico.

**Onde consultar:** site **br.investing.com**, menu **Ferramentas → Calendário Econômico** (endereço: br.investing.com/economic-calendar).

**Passo a passo** (os números batem com a ilustração)
1. Clique em **Mostrar filtros**.
2. Em **País**, deixe só o que mexe no seu ativo: **Brasil e Estados Unidos** para WIN e WDO; **Estados Unidos** para futuros americanos e cripto; os países das duas moedas no Forex (ex.: Zona do Euro e EUA para o EURUSD).
3. Em **Importância**, marque **3 estrelas** (se quiser mais cuidado, 2 e 3).
4. Confira o **fuso horário**: deixe em horário de Brasília (GMT-3).
5. Clique em **Aplicar** e escolha a aba **Hoje** (ou **Esta semana** para se planejar).

**Como ler a tabela**
- **Hora:** quando o dado sai.
- **Moe.:** país/moeda do evento.
- **Imp. (6):** importância de **1 a 3 estrelas**. 1 = volatilidade baixa esperada; 2 = moderada; **3 = alta volatilidade esperada**.
- **Atual, Previsão, Prévio (7):** o número divulgado, a expectativa do mercado e o dado anterior. Depois da divulgação, o **Atual em verde** veio acima da previsão e **em vermelho**, abaixo.
- O botão **Mostrar hora** troca o horário por uma contagem regressiva até a divulgação.

**Regra prática para o plano de trading**
- Notícia de **3 estrelas** no horário em que você opera: defina no seu plano quantos minutos antes e depois você **não abre posição** (ex.: 5 a 15 minutos) e se zera o que estiver aberto.
- Eventos que costumam aparecer com 3 estrelas: payroll, CPI (inflação dos EUA), decisões de juros (FOMC e Copom), IPCA. Decisões de juros às vezes saem fora do pregão: confira o horário.

**No diário:** preencha o campo **"Notícia ou evento no dia"** no registro do trade. Depois, na lista de Trades, a busca encontra os trades pelo nome da notícia (ex.: "payroll"), e dá para comparar o resultado desses dias.`,
  },
  {
    id: 'teoria-dow', title: 'Teoria de Dow', category: 'Teoria de Dow', tags: ['Dow'],
    keywords: ['dow', 'teoria de dow', 'tendencia primaria', 'tendencia secundaria', 'principios de dow'],
    charts: [dow],
    text: `A **Teoria de Dow**, de Charles Dow, é a base da análise técnica. Seus seis princípios:

1. **O mercado desconta tudo:** notícias e expectativas já aparecem no preço.
2. **O mercado tem três tendências:** primária (meses a anos), secundária (correções de semanas) e terciária (oscilações curtas). No day trade, a mesma ideia vale entre tempos gráficos.
3. **A tendência primária tem três fases:** acumulação, participação pública (a maior parte da alta) e distribuição. A semelhança com Wyckoff não é coincidência.
4. **Os índices devem se confirmar:** na origem, o índice industrial e o de transportes.
5. **O volume confirma a tendência:** cresce a favor dela e diminui nas correções.
6. **A tendência continua até um sinal claro de reversão.**

**Definição de tendência:** alta = topos e fundos ascendentes; baixa = topos e fundos descendentes. É a mesma lógica do BOS e do CHoCH no SMC.`,
  },
  {
    id: 'elliott', title: 'Teoria das Ondas de Elliott', category: 'Elliott', tags: ['Elliott'],
    keywords: ['elliott', 'ondas de elliott', 'onda 3', 'onda 5', 'abc', 'impulso e correcao', 'contagem de ondas'],
    charts: [elliott],
    text: `Ralph N. Elliott observou que o mercado se move em ciclos de **5 ondas a favor** da tendência (impulso: 1, 2, 3, 4, 5) e **3 ondas contra** (correção: A, B, C). Os ciclos se repetem em todos os tempos gráficos (fractal).

**Regras que não podem ser quebradas**
- A **onda 2** nunca passa do início da onda 1.
- A **onda 3** nunca é a menor das ondas 1, 3 e 5 (normalmente é a maior).
- A **onda 4** não entra no território da onda 1 (não fecha abaixo do topo da onda 1, numa alta).

**Relações de Fibonacci comuns**
- Onda 2 corrige 50% a 61,8% da onda 1.
- Onda 3 costuma medir 161,8% da onda 1.
- Onda 4 corrige 38,2% da onda 3.

**Uso prático:** Elliott ajuda a saber **em que fase** o mercado está (ex.: a onda 3 é a mais forte; a 5 costuma ter divergência). A contagem é subjetiva; se uma regra for quebrada, recontar.`,
  },
];
