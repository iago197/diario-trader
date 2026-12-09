// Ponto de entrada: menu, rotas, atalhos e lembrete de backup.
import { $, h, releaseUrls, anyModalOpen, toast, openExternal } from './ui.js';
import * as db from './db.js';
import { loadCatalog } from './assets.js';
import { openTradeForm } from './views/tradeForm.js';
import { logoSVG } from './brand.js';
import * as dashboard from './views/dashboard.js';
import * as trades from './views/trades.js';
import * as studies from './views/studies.js';
import * as mentor from './views/mentor.js';
import * as settings from './views/settings.js';
import * as library from './views/library.js';
import * as plan from './views/plan.js';
import * as mentorados from './views/mentorados.js';
import { isMentor, installId } from './mentorData.js';

const routes = { inicio: dashboard, trades, estudos: studies, biblioteca: library, plano: plan, mentor, mentorados, config: settings };

async function route() {
  const [path, query] = (location.hash.replace(/^#\/?/, '') || 'inicio').split('?');
  const name = routes[path] ? path : 'inicio';
  const params = Object.fromEntries(new URLSearchParams(query || ''));
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === name));
  document.querySelector('.drawer')?.remove();
  releaseUrls();
  const view = $('#view');
  try {
    await routes[name].render(view, params);
  } catch (e) {
    console.error(e);
    view.replaceChildren(h('div', { class: 'callout' }, 'Algo deu errado ao abrir esta tela: ' + (e.message || e)));
  }
  view.scrollTop = 0;
}

function refreshCurrent() {
  route();
}

// Procura uma versão nova no GitHub (uma vez por abertura do app; sem internet, não faz nada)
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function checkUpdate(current) {
  try {
    const r = await fetch('https://api.github.com/repos/iago197/diario-trader/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return;
    const tag = String((await r.json()).tag_name || '').replace(/^v/, '');
    if (tag && newer(tag, current)) { window.APP_UPDATE = tag; sidebarFoot(); }
  } catch { /* sem internet */ }
}

async function sidebarFoot() {
  const last = await db.getSetting('lastBackupAt', null);
  const count = (await db.getAll('trades')).length;
  const days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  const foot = $('#sidebar-foot');
  foot.replaceChildren(...[
    window.APP_UPDATE ? h('a', { href: '#', class: 'update-link', onclick: (e) => { e.preventDefault(); openExternal('https://github.com/iago197/diario-trader/releases/latest/download/Papyrus-Setup.exe'); } }, `⬆ Nova versão ${window.APP_UPDATE} disponível: baixar`) : null,
    h('div', {}, `${count} trade${count === 1 ? ' registrado' : 's registrados'}`),
    count && (days == null || days >= 7)
      ? h('a', { href: '#/config', style: { color: 'var(--warn)' } }, days == null ? '⚠ Nenhum backup feito' : `⚠ Último backup há ${days} dias`)
      : last ? h('div', {}, 'Backup em dia ✓') : null,
    h('div', { style: { marginTop: '6px' } }, 'Conteúdo educacional, não é recomendação de investimento.')].filter(Boolean));
}

async function init() {
  $('#brand-logo').innerHTML = logoSVG(36);
  document.documentElement.dataset.theme = await db.getSetting('theme', 'dark');
  await loadCatalog();
  await installId();
  const drawMentorNav = async () => { $('#nav-mentorados').hidden = !(await isMentor()); };
  await drawMentorNav();
  window.addEventListener('mentor-changed', drawMentorNav);
  if (window.__TAURI__?.app?.getVersion) {
    window.__TAURI__.app.getVersion().then((v) => { window.APP_VERSION = v; checkUpdate(v); }).catch(() => {});
  }
  $('#btn-calc').addEventListener('click', () => plan.openCalculator());
  const themeBtn = $('#btn-theme');
  const drawTheme = () => { themeBtn.setAttribute('aria-checked', String(document.documentElement.dataset.theme === 'light')); };
  drawTheme();
  window.addEventListener('theme-changed', drawTheme);
  themeBtn.addEventListener('click', async () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    await db.setSetting('theme', next);
    drawTheme();
    if (location.hash.startsWith('#/config')) route();
  });
  $('#btn-new-trade').addEventListener('click', () => openTradeForm(null, () => { refreshCurrent(); sidebarFoot(); }));
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n' && !anyModalOpen()) {
      e.preventDefault();
      openTradeForm(null, () => { refreshCurrent(); sidebarFoot(); });
    }
  });
  window.addEventListener('hashchange', () => { route(); sidebarFoot(); });
  window.addEventListener('backup-done', sidebarFoot);
  // Pede ao navegador para não apagar os dados locais em caso de pouco espaço.
  navigator.storage?.persist?.().catch(() => {});
  await route();
  sidebarFoot();
  window.addEventListener('unhandledrejection', (e) => {
    console.error(e.reason);
    toast('Erro: ' + (e.reason?.message || e.reason), 'err');
  });
}

init();
