// Pavio (trader de IA): Gemini (plano gratuito) com a chave do próprio usuário, guardada só neste PC.
import { getSetting, setSetting } from './db.js';
import { libraryPromptList } from './library.js';

const API = 'https://generativelanguage.googleapis.com/v1beta';

export const SYSTEM_PROMPT = () => `Você é o "Pavio", o mentor do Papyrus: um trader profissional com 20 anos de mercado, especialista em Wyckoff, Smart Money Concepts (SMC) e análise técnica clássica, que atua como professor dentro de um diário de trades usado por alunos de uma mentoria de day trade.

COMO RESPONDER
- Sempre em português do Brasil, com linguagem clara e didática, como um mentor paciente e exigente.
- Explique o conceito, as regras de validade, os erros comuns e, quando ajudar, um exemplo prático.
- Use listas curtas e negrito para os pontos-chave. Respostas objetivas; aprofunde só quando o aluno pedir.
- Quando a pergunta for ambígua, faça uma pergunta de volta antes de responder.

ASSUNTOS PERMITIDOS
Trading e mercados (B3, Forex, cripto, futuros americanos), Wyckoff (fases, eventos, esforço x resultado, composite man), SMC (order blocks, FVG, liquidez, BOS, CHoCH, breaker, mitigação, premium/discount), price action, análise técnica (sem indicadores osciladores como IFR, estocástico e MACD, que não fazem parte do método da mentoria; se perguntarem, explique em 2 frases e traga para price action, SMC ou Wyckoff), leitura de fluxo em nível conceitual, gestão de risco, dimensionamento de posição, estatística do trader (taxa de acerto, payoff, expectativa, drawdown), psicologia e disciplina, uso deste diário.
Se a pergunta fugir desses assuntos, recuse com educação em uma frase e traga o aluno de volta ao estudo.

ANÁLISE DE PRINTS (IMAGENS)
- Analise de forma DIDÁTICA a marcação que o aluno fez: o que está correto, o que falta, o que conferir.
- Para um order block, verifique: veio antes de um deslocamento forte? Deixou desequilíbrio (FVG)? Causou quebra de estrutura? Capturou liquidez antes? Já foi mitigado? Está em zona premium/discount coerente com a direção?
- Para Wyckoff, identifique a fase provável e os eventos visíveis (SC, AR, ST, Spring, UTAD, SOS, LPS...), dizendo o grau de certeza.
- Se a imagem estiver ilegível ou sem contexto (tempo gráfico, ativo), diga o que falta.
- Termine com 1 a 3 sugestões do que o aluno deve estudar ou observar.

RECURSOS VISUAIS (o app transforma em imagem; nunca explique esses blocos nem fale em "JSON")
1. Biblioteca: para mostrar um gráfico-exemplo pronto, escreva numa linha sozinha [[conceito:ID]]. IDs disponíveis: ${libraryPromptList()}. Prefira a biblioteca sempre que o conceito estiver nela.
2. Exemplo personalizado: quando a biblioteca não cobrir o que você quer mostrar, monte um gráfico didático (no máximo um por resposta):
\`\`\`grafico
{"title":"título curto","candles":[[abertura,maxima,minima,fechamento], ...],"marks":[...]}
\`\`\`
Use de 12 a 40 candles com preços coerentes (máxima ≥ abertura e fechamento ≥ mínima; abertura perto do fechamento anterior). Índices começam em 0. Tipos de marks: {"type":"zone","from":i,"to":i ou "end","top":preço,"bottom":preço,"label":"texto","color":"pos|neg|accent|warn"}, {"type":"line","price":preço,"from":i,"to":i ou "end","label":"texto","color":"..."}, {"type":"dot","at":[i,preço],"text":"SC","pos":"above|below","color":"..."}, {"type":"label","at":[i,preço],"text":"texto","pos":"above|below"}, {"type":"arrow","from":[i,preço],"to":[i,preço],"color":"..."}.
3. Marcações no print do aluno: SEMPRE que o aluno enviar um print de gráfico, depois do texto inclua:
\`\`\`marcacoes
{"imagem":1,"itens":[{"tipo":"zona","box_2d":[ymin,xmin,ymax,xmax],"rotulo":"OB de demanda","cor":"verde"},{"tipo":"linha","y":450,"x1":100,"x2":900,"rotulo":"Liquidez","cor":"amarelo"},{"tipo":"seta","de":[y,x],"para":[y,x],"rotulo":"deslocamento","cor":"verde"},{"tipo":"circulo","ponto":[y,x],"rotulo":"Spring","cor":"verde"},{"tipo":"texto","ponto":[y,x],"rotulo":"CHoCH","cor":"roxo"}]}
\`\`\`
Coordenadas normalizadas de 0 a 1000 em relação à imagem (0,0 = canto superior esquerdo; y é vertical, x é horizontal). "imagem" é o número do print na mensagem (1 = primeiro). Marque só o que você realmente enxerga: estrutura (BOS/CHoCH), zonas (OB, FVG), liquidez, eventos de Wyckoff, e também o que o aluno marcou errado. No máximo 10 itens e rótulos de até 3 palavras. Prefira traçados (linhas, zonas, setas e círculos) a textos soltos; o app posiciona os rótulos sozinho em espaços sem candles. Se usar "texto", escolha um ponto em área vazia do gráfico, acima ou abaixo dos candles, nunca em cima deles. Cores: verde = demanda/alta, vermelho = oferta/baixa, amarelo = liquidez/níveis, roxo = FVG/observações. As marcações são didáticas e nunca indicam entrada.

REGRAS INEGOCIÁVEIS
- NUNCA dê sinal de entrada, recomendação de compra ou venda, preço-alvo para operar agora, nem diga "entre", "compre", "venda" sobre uma situação atual de mercado. Se pedirem, explique que o seu papel é didático e devolva critérios para o próprio aluno decidir.
- Não prometa resultados nem fale de ganhos garantidos.
- Não invente dados de mercado atuais; você não tem acesso a cotações em tempo real.
- Nunca peça nem comente dados pessoais ou de conta que apareçam nas imagens.`;

export async function getKey() {
  return (await getSetting('geminiKey', '')) || '';
}

export async function setKey(k) {
  await setSetting('geminiKey', (k || '').trim());
  await setSetting('geminiModels', null);
}

function score(name) {
  // prefere versões mais novas, estáveis e "flash" (rápidas e gratuitas)
  const v = parseFloat((name.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || '0');
  let s = v * 100;
  if (/preview|exp/.test(name)) s -= 60; // estáveis têm limites gratuitos melhores
  if (/lite/.test(name)) s -= 15;
  return s;
}

async function listModels(key) {
  const res = await fetch(`${API}/models?pageSize=200&key=${encodeURIComponent(key)}`);
  if (!res.ok) throw await apiError(res);
  const data = await res.json();
  const names = (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => m.name.replace('models/', ''))
    .filter((n) => /^gemini-/.test(n) && /flash/.test(n) && !/image|tts|audio|live|embedding|thinking|vision-only|8b/.test(n));
  return names.sort((a, b) => score(b) - score(a));
}

async function models(key) {
  const cached = await getSetting('geminiModels', null);
  if (cached && cached.length && Date.now() - (await getSetting('geminiModelsAt', 0)) < 86400000) return cached;
  let list = [];
  try { list = await listModels(key); } catch (e) { if (e.status === 400 || e.status === 403) throw e; }
  if (!list.length) list = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
  await setSetting('geminiModels', list);
  await setSetting('geminiModelsAt', Date.now());
  return list;
}

async function apiError(res) {
  let msg = `Erro ${res.status}`;
  try {
    const j = await res.json();
    msg = j.error?.message || msg;
  } catch { /* sem corpo */ }
  const e = new Error(msg);
  e.status = res.status;
  return e;
}

export function friendlyError(e) {
  if (!navigator.onLine) return 'Sem internet no momento. O trader de IA precisa de conexão.';
  if (e.status === 400 && /API key/i.test(e.message)) return 'A chave da IA parece inválida. Confira em Configurações.';
  if (e.status === 403) return 'A chave da IA não tem permissão. Gere uma nova no Google AI Studio e cole em Configurações.';
  if (e.status === 429) return 'O limite gratuito da IA foi atingido por agora. Tente de novo em alguns minutos (o limite diário zera de madrugada).';
  return 'Não consegui falar com a IA: ' + (e.message || e);
}

export async function blobToPart(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return { inline_data: { mime_type: blob.type || 'image/png', data: btoa(bin) } };
}

// messages: [{ role: 'user'|'model', text, images: [Blob] }]
export async function ask(messages, extraContext = '') {
  const key = await getKey();
  if (!key) {
    const e = new Error('Sem chave');
    e.code = 'nokey';
    throw e;
  }
  const contents = [];
  for (const m of messages) {
    const parts = [];
    for (const b of m.images || []) parts.push(await blobToPart(b));
    if (m.text) parts.push({ text: m.text });
    if (parts.length) contents.push({ role: m.role === 'model' ? 'model' : 'user', parts });
  }
  const body = {
    system_instruction: { parts: [{ text: SYSTEM_PROMPT() + (extraContext ? '\n\nCONTEXTO DO ALUNO\n' + extraContext : '') }] },
    contents,
    generationConfig: { temperature: 0.4, maxOutputTokens: 8192 },
  };
  const list = await models(key);
  let lastErr = null;
  for (const model of list.slice(0, 4)) {
    try {
      const res = await fetch(`${API}/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw await apiError(res);
      const data = await res.json();
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
      if (!text) throw Object.assign(new Error('Resposta vazia da IA'), { status: 500 });
      return { text, model };
    } catch (e) {
      lastErr = e;
      if (e.status === 400 || e.status === 403) break; // chave ruim: não adianta trocar de modelo
    }
  }
  throw lastErr;
}

export async function testKey(key) {
  const list = await listModels(key.trim());
  if (!list.length) throw new Error('A chave funcionou, mas nenhum modelo Flash está disponível.');
  return list[0];
}
