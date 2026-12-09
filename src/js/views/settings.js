// Configurações: IA, importação do Profit, backup, ativos, setups e preferências.
import { h, toast, modal, confirmBox, money, fmt, dateTime, dateOnly, saveFile, pickFile, openExternal, select } from '../ui.js';
import { getKey, setKey, testKey } from '../ai.js';
import { loadCatalog, saveAssets, saveSetups, saveErrorTags, DEFAULT_ASSETS, MARKETS, assetOrDefault, resetCatalogCache } from '../assets.js';
import { decodeFile, parseProfitCSV } from '../profit.js';
import { importTrades, usdRate } from '../store.js';
import { tradeResult } from '../calc.js';
import { exportBackup, readBackup, restoreBackup } from '../backup.js';
import * as db from '../db.js';
import { isMentor, unlockMentor, lockMentor, importFeedback, saveFeedback, getFeedback, fromMentor } from '../mentorData.js';

export async function render(root) {
  const catalog = await loadCatalog();
  root.replaceChildren(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Configurações'), h('div', { class: 'sub' }, 'Tudo fica salvo só neste computador'))),
    h('div', { class: 'settings-section' },
      await aiSection(),
      profitSection(catalog),
      await backupSection(),
      await mentorSection(() => render(root)),
      assetsSection(catalog, () => render(root)),
      setupsSection(catalog, () => render(root)),
      errorTagsSection(catalog, () => render(root)),
      await prefsSection(),
      resetSection(),
      aboutSection()));
}

async function aiSection() {
  const key = await getKey();
  const input = h('input', { type: 'password', value: key, placeholder: 'Cole aqui a chave (começa com AIza...)', style: { flex: 1, minWidth: '280px' }, autocomplete: 'off' });
  const status = h('span', { class: key ? 'pos' : 'muted' }, key ? '✓ Chave salva' : 'Sem chave: o Pavio IA fica desligado');
  return h('div', { class: 'panel' },
    h('h3', {}, 'Pavio IA (gratuito)'),
    h('p', { class: 'muted' }, 'O Pavio usa a IA Gemini, do Google, no plano gratuito. Cada pessoa cria a própria chave; ela fica guardada só neste PC.'),
    h('ol', { class: 'steps' },
      h('li', {}, 'Abra o ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); openExternal('https://aistudio.google.com/apikey'); } }, 'Google AI Studio'), ' e entre com sua conta Google.'),
      h('li', {}, 'Clique em "Create API key" (Criar chave de API) e copie a chave.'),
      h('li', {}, 'Cole abaixo e clique em "Testar e salvar".')),
    h('div', { class: 'row', style: { marginTop: '12px' } }, input,
      h('button', { class: 'btn', onclick: () => { input.type = input.type === 'password' ? 'text' : 'password'; } }, 'Mostrar'),
      h('button', { class: 'btn primary', onclick: async () => {
        const k = input.value.trim();
        if (!k) { await setKey(''); status.textContent = 'Chave removida'; status.className = 'muted'; return; }
        status.textContent = 'Testando...'; status.className = 'muted';
        try {
          const model = await testKey(k);
          await setKey(k);
          status.textContent = `✓ Funcionando (modelo ${model})`; status.className = 'pos';
          toast('Pavio ativado.', 'ok');
        } catch (e) {
          status.textContent = 'Não funcionou: ' + (e.message || e); status.className = 'neg';
        }
      } }, 'Testar e salvar')),
    h('div', { style: { marginTop: '8px' } }, status),
    h('div', { class: 'callout' }, 'Privacidade: no plano gratuito, o Google pode usar o que é enviado para melhorar os produtos dele. Não envie prints com saldo, número de conta ou dados pessoais.'));
}

function profitSection(catalog) {
  const out = h('div');
  return h('div', { class: 'panel' },
    h('h3', {}, 'Importar histórico do Profit'),
    h('ol', { class: 'steps' },
      h('li', {}, 'No Profit, abra o Relatório de Performance e escolha o período.'),
      h('li', {}, 'Exporte em CSV.'),
      h('li', {}, 'Escolha o arquivo abaixo, confira o resumo e confirme. Operações já importadas não se repetem.')),
    h('button', { class: 'btn primary', style: { marginTop: '10px' }, onclick: async () => {
      const file = await pickFile('.csv,text/csv');
      if (!file) return;
      try {
        const { trades, errors } = parseProfitCSV(decodeFile(await file.arrayBuffer()));
        if (!trades.length) throw new Error('Nenhuma operação encontrada no arquivo.');
        previewImport(trades, errors, catalog, out);
      } catch (e) {
        out.replaceChildren(h('div', { class: 'callout' }, e.message || String(e)));
      }
    } }, 'Escolher arquivo CSV do Profit'),
    out);
}

async function previewImport(trades, errors, catalog, out) {
  const rate = await usdRate();
  const first = Math.min(...trades.map((t) => t.entryAt));
  const last = Math.max(...trades.map((t) => t.entryAt));
  const byAsset = new Map();
  for (const t of trades) {
    const a = assetOrDefault(catalog, t.assetCode);
    const r = tradeResult(t, a);
    const k = t.assetBase;
    const cur = byAsset.get(k) || { n: 0, total: 0, known: catalog.assets.some((x) => x.code === a.code) };
    cur.n++; cur.total += (r.net || 0) * (a.currency === 'USD' ? rate : 1);
    byAsset.set(k, cur);
  }
  const unknown = [...byAsset.entries()].filter(([, v]) => !v.known).map(([k]) => k);
  out.replaceChildren(h('div', { style: { marginTop: '14px' } },
    h('p', {}, h('b', {}, `${trades.length} operações`), ` de ${dateOnly(first)} a ${dateOnly(last)}.`),
    h('div', { class: 'table-wrap', style: { marginBottom: '10px' } }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Ativo'), h('th', { class: 'num' }, 'Operações'), h('th', { class: 'num' }, 'Resultado bruto'))),
      h('tbody', {}, [...byAsset.entries()].map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', { class: 'num' }, v.n), h('td', { class: 'num ' + (v.total >= 0 ? 'pos' : 'neg') }, money(v.total))))))),
    unknown.length ? h('div', { class: 'callout' }, `Ativos não cadastrados: ${unknown.join(', ')}. O resultado em R$ vem do próprio Profit; cadastre-os em "Ativos" se quiser registrar trades manuais deles.`) : null,
    errors.length ? h('div', { class: 'callout' }, `${errors.length} linha(s) ignorada(s): ${errors.slice(0, 3).join('; ')}`) : null,
    h('div', { class: 'callout info' }, 'O Profit exporta o resultado bruto (sem corretagem e taxas). Você pode lançar os custos editando cada trade.'),
    h('button', { class: 'btn primary', onclick: async (e) => {
      e.target.disabled = true;
      const { added, skipped } = await importTrades(trades);
      out.replaceChildren(h('p', { class: 'pos' }, `✓ ${added} operações importadas${skipped ? `, ${skipped} já existiam e foram ignoradas` : ''}.`));
      toast('Importação concluída.', 'ok');
    } }, `Importar ${trades.length} operações`)));
}

async function backupSection() {
  const last = await db.getSetting('lastBackupAt', null);
  const days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  return h('div', { class: 'panel' },
    h('h3', {}, 'Backup'),
    h('p', { class: 'muted' }, 'Gera um arquivo .zip com todos os trades, estudos, conversas e prints. Guarde num pendrive, no Google Drive ou em outro lugar seguro. Para trocar de computador, instale o app no PC novo e use "Restaurar backup".'),
    h('p', {}, 'Último backup: ', h('b', { class: days == null || days > 7 ? 'neg' : '' }, last ? `${dateTime(last)} (${days} dia${days === 1 ? '' : 's'} atrás)` : 'nunca')),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', onclick: async () => {
        try {
          const { bytes, counts } = await exportBackup();
          const name = `papyrus-backup-${new Date().toISOString().slice(0, 10)}.zip`;
          const path = await saveFile(name, bytes, 'Backup do Papyrus', 'zip');
          if (!path) return;
          await db.setSetting('lastBackupAt', Date.now());
          toast(`Backup salvo: ${counts.trades} trades, ${counts.studies} estudos, ${counts.images} prints.`, 'ok');
          window.dispatchEvent(new Event('backup-done'));
        } catch (e) {
          toast('Não consegui salvar o backup: ' + (e.message || e), 'err');
        }
      } }, 'Fazer backup agora'),
      h('button', { class: 'btn', onclick: async () => {
        const file = await pickFile('.zip,application/zip');
        if (!file) return;
        try {
          const bk = await readBackup(file);
          const ok = await confirmBox('Restaurar backup',
            `O backup de ${dateTime(new Date(bk.data.exportedAt).getTime())} tem ${bk.data.trades.length} trades e ${bk.data.studies.length} estudos. Restaurar vai SUBSTITUIR tudo o que está neste computador agora. Continuar?`,
            'Substituir e restaurar', true);
          if (!ok) return;
          const r = await restoreBackup(bk);
          toast(`Backup restaurado: ${r.trades} trades, ${r.studies} estudos, ${r.images} prints.`, 'ok');
          setTimeout(() => location.reload(), 800);
        } catch (e) {
          toast(e.message || String(e), 'err');
        }
      } }, 'Restaurar backup')));
}

async function mentorSection(refresh) {
  const mentor = await isMentor();
  const fb = await getFeedback();
  const code = h('input', { placeholder: 'Código de ativação', autocomplete: 'off', style: { width: '220px', background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: '8px', padding: '7px 10px' } });
  return h('div', { class: 'panel' },
    h('h3', {}, 'Mentoria'),
    h('p', { class: 'muted' }, 'Para o mentor acompanhar você: faça um backup e envie o arquivo .zip. Quando ele devolver o arquivo de retorno (.json), importe aqui para ver os comentários dele nos seus trades, estudos e dias sem operar.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: async () => {
        const file = await pickFile('.json,application/json');
        if (!file) return;
        try {
          const { data, otherPerson, older, current } = await importFeedback(file);
          if (otherPerson && !(await confirmBox('Retorno de outra pessoa?', 'Este retorno foi feito para outro aluno. Importar mesmo assim?', 'Importar'))) return;
          if (older && !(await confirmBox('Retorno mais antigo', `Este arquivo é de ${dateTime(new Date(data.createdAt).getTime())}, mais antigo que o retorno que você já tem (${dateTime(new Date(current.createdAt).getTime())}). Se importar, ele substitui o mais novo. Importar mesmo assim?`, 'Substituir'))) return;
          await saveFeedback(data);
          toast(`Retorno ${fromMentor(data.mentorName)} importado: ${data.notes.length} comentário(s).`, 'ok');
          refresh();
        } catch (e) { toast(e.message || String(e), 'err'); }
      } }, 'Importar retorno do mentor'),
      fb ? h('button', { class: 'btn ghost small', onclick: () => import('./feedback.js').then((m) => m.openFeedbackModal()) }, 'Ver retorno') : null,
      fb ? h('span', { class: 'hint' }, `Último retorno ${fromMentor(fb.mentorName)}, ${dateTime(new Date(fb.createdAt).getTime())} · ${fb.notes.length} comentário(s)`) : null),
    h('div', { style: { borderTop: '1px solid var(--line)', marginTop: '14px', paddingTop: '12px' } },
      mentor
        ? h('div', { class: 'row' }, h('span', { class: 'pos' }, '✓ Modo mentor ativo: o menu "Mentorados" está liberado.'),
          h('button', { class: 'btn small ghost', onclick: async () => { await lockMentor(); window.dispatchEvent(new Event('mentor-changed')); refresh(); } }, 'Desativar'))
        : h('div', { class: 'row' }, h('span', {}, 'É mentor? Ative o painel:'), code,
          h('button', { class: 'btn', onclick: async () => {
            if (await unlockMentor(code.value)) { toast('Modo mentor ativado.', 'ok'); window.dispatchEvent(new Event('mentor-changed')); refresh(); }
            else toast('Código inválido.', 'err');
          } }, 'Ativar'))));
}

function assetsSection(catalog, refresh) {
  const rows = catalog.assets.map((a) => ({ ...a }));
  const body = h('tbody');
  const draw = () => body.replaceChildren(...rows.map((a, i) => h('tr', {},
    h('td', {}, h('input', { value: a.code, oninput: (e) => { a.code = e.target.value.toUpperCase().trim(); } })),
    h('td', {}, h('input', { value: a.name, oninput: (e) => { a.name = e.target.value; } })),
    h('td', {}, (() => { const s = select('m', MARKETS, a.market); s.onchange = (e) => { a.market = e.target.value; }; return s; })()),
    h('td', {}, h('input', { type: 'number', step: 'any', value: a.pointValue, oninput: (e) => { a.pointValue = Number(e.target.value); } })),
    h('td', {}, (() => { const s = select('c', [['BRL', 'R$'], ['USD', 'US$']], a.currency); s.onchange = (e) => { a.currency = e.target.value; }; return s; })()),
    h('td', {}, h('button', { class: 'icon-btn', title: 'Remover', onclick: () => { rows.splice(i, 1); draw(); } }, '✕')))));
  draw();
  return h('div', { class: 'panel' },
    h('h3', {}, 'Ativos e valor do ponto'),
    h('p', { class: 'muted' }, 'Valor do ponto = quanto vale 1,00 de variação no preço para 1 contrato/lote. Ex.: WIN 0,20 · WDO 10 · ES 50 · EURUSD (lote) 100.000. Futuros da B3 usam a raiz do código (WINZ26 → WIN).'),
    h('div', { class: 'table-wrap inline-table' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Código', 'Nome', 'Mercado', 'Valor do ponto', 'Moeda', ''].map((c) => h('th', {}, c)))), body)),
    h('div', { class: 'row', style: { marginTop: '10px' } },
      h('button', { class: 'btn', onclick: () => { rows.push({ code: '', name: '', market: 'B3', pointValue: 1, currency: 'BRL', tick: 0.01 }); draw(); } }, '+ Adicionar ativo'),
      h('button', { class: 'btn primary', onclick: async () => {
        const clean = rows.filter((r) => r.code && isFinite(r.pointValue) && r.pointValue > 0);
        await saveAssets(clean); toast('Ativos salvos.', 'ok'); refresh();
      } }, 'Salvar ativos'),
      h('button', { class: 'btn ghost', onclick: async () => {
        if (await confirmBox('Restaurar ativos padrão', 'Voltar a lista de ativos para o padrão? Os que você criou serão removidos.', 'Restaurar')) {
          await saveAssets(DEFAULT_ASSETS.map((a) => ({ ...a }))); refresh();
        }
      } }, 'Restaurar padrão')));
}

function setupsSection(catalog, refresh) {
  const input = h('input', { placeholder: 'Novo setup', style: { background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: '8px', padding: '7px 10px' } });
  const add = async () => {
    const v = input.value.trim();
    if (!v || catalog.setups.includes(v)) return;
    await saveSetups([...catalog.setups, v]); refresh();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  return h('div', { class: 'panel' },
    h('h3', {}, 'Setups'),
    h('p', { class: 'muted' }, 'A lista que aparece no registro de trade. Setups digitados no registro entram aqui sozinhos.'),
    h('div', { class: 'chips' }, catalog.setups.map((s) => h('span', { class: 'chip' }, s,
      h('button', { title: 'Remover', onclick: async () => { await saveSetups(catalog.setups.filter((x) => x !== s)); refresh(); } }, '✕')))),
    h('div', { class: 'row', style: { marginTop: '10px' } }, input, h('button', { class: 'btn', onclick: add }, 'Adicionar')));
}

function errorTagsSection(catalog, refresh) {
  const input = h('input', { placeholder: 'Nova etiqueta de erro', style: { background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: '8px', padding: '7px 10px' } });
  const add = async () => {
    const v = input.value.trim();
    if (!v || catalog.errorTags.includes(v)) return;
    await saveErrorTags([...catalog.errorTags, v]); refresh();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  return h('div', { class: 'panel' },
    h('h3', {}, 'Etiquetas de erro'),
    h('p', { class: 'muted' }, 'As etiquetas que aparecem em "Erros na operação" no registro de trade. "Operado sem erro" é fixa. Remover uma etiqueta não apaga ela dos trades antigos.'),
    h('div', { class: 'chips' }, catalog.errorTags.map((s) => h('span', { class: 'chip' }, s,
      h('button', { title: 'Remover', onclick: async () => { await saveErrorTags(catalog.errorTags.filter((x) => x !== s)); refresh(); } }, '✕')))),
    h('div', { class: 'row', style: { marginTop: '10px' } }, input, h('button', { class: 'btn', onclick: add }, 'Adicionar')));
}

async function prefsSection() {
  const rate = await usdRate();
  const theme = await db.getSetting('theme', 'dark');
  const rateInput = h('input', { type: 'number', step: '0.01', value: rate, style: { width: '110px', background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: '8px', padding: '7px 10px' } });
  const nameInput = h('input', { value: await db.getSetting('userName', ''), placeholder: 'Seu nome', style: { width: '220px', background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: '8px', padding: '7px 10px' } });
  return h('div', { class: 'panel' },
    h('h3', {}, 'Preferências'),
    h('div', { class: 'row', style: { marginBottom: '12px' } }, h('span', {}, 'Seu nome (vai no backup, para o mentor saber de quem é):'), nameInput,
      h('button', { class: 'btn', onclick: async () => { await db.setSetting('userName', nameInput.value.trim()); toast('Nome salvo.', 'ok'); } }, 'Salvar')),
    h('div', { class: 'row' }, h('span', {}, 'Cotação do dólar para somar resultados (US$ 1 = R$):'), rateInput,
      h('button', { class: 'btn', onclick: async () => {
        const v = Number(rateInput.value);
        if (!(v > 0)) return toast('Cotação inválida.', 'err');
        await db.setSetting('usdRate', v); toast('Cotação salva.', 'ok');
      } }, 'Salvar')),
    h('div', { class: 'row', style: { marginTop: '12px' } }, h('span', {}, 'Tema:'),
      h('div', { class: 'seg' }, [['dark', 'Escuro'], ['light', 'Claro']].map(([v, l]) => h('button', { class: theme === v ? 'on' : '', onclick: async (e) => {
        await db.setSetting('theme', v);
        document.documentElement.dataset.theme = v;
        window.dispatchEvent(new Event('theme-changed'));
        e.target.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target));
      } }, l)))));
}

// Zera o app: trades, estudos, dias sem operar, conversas, plano, revisões, ativos e setups.
function resetSection() {
  return h('div', { class: 'panel', style: { borderColor: 'color-mix(in srgb, var(--neg) 45%, var(--line))' } },
    h('h3', {}, 'Redefinir para o padrão'),
    h('p', { class: 'muted' }, 'Apaga todos os registros e planos e deixa o app como na primeira instalação. Faça um backup antes se quiser guardar alguma coisa.'),
    h('button', { class: 'btn danger', onclick: () => {
      const typed = h('input', { placeholder: 'Digite ZERAR', autocomplete: 'off', style: { width: '200px' } });
      const keep = h('input', { type: 'checkbox', checked: true });
      modal({
        title: 'Redefinir para o padrão',
        body: h('div', {},
          h('p', {}, 'Isto apaga ', h('b', {}, 'tudo'), ': trades, estudos, dias sem operar, prints, conversas com o Pavio, plano, revisões semanais, ativos e setups. ', h('b', {}, 'Não dá para desfazer.')),
          h('label', { class: 'row', style: { margin: '10px 0' } }, keep, 'Manter a minha chave do Pavio IA'),
          h('p', { class: 'muted' }, 'Para confirmar, digite ZERAR:'), typed),
        actions: [
          { label: 'Cancelar' },
          { label: 'Apagar tudo', kind: 'danger', onClick: async () => {
            if (typed.value.trim().toUpperCase() !== 'ZERAR') { toast('Digite ZERAR para confirmar.', 'err'); return false; }
            const key = keep.checked ? await db.getSetting('geminiKey', '') : '';
            await db.clearAll();
            if (key) await db.setSetting('geminiKey', key);
            try { localStorage.clear(); } catch { /* sem armazenamento local */ }
            resetCatalogCache();
            toast('App redefinido.', 'ok');
            setTimeout(() => { location.hash = '#/inicio'; location.reload(); }, 600);
            return true;
          } },
        ],
      });
    } }, 'Redefinir para o padrão'));
}

function aboutSection() {
  return h('div', { class: 'panel' },
    h('h3', {}, 'Sobre'),
    h('p', { class: 'muted' }, 'Papyrus (nome provisório) · versão ', h('span', { id: 'app-version' }, window.APP_VERSION || '0.1'), ' · por Iago Anper.'),
    h('p', { class: 'muted' }, 'Conteúdo educacional. Nada neste software é recomendação de investimento.'));
}
