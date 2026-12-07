// Utilitários de interface: criação de elementos, formatos, janelas, avisos e imagens.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const usd = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' });

export function money(v, currency = 'BRL') {
  if (v == null || !isFinite(v)) return '—';
  return (currency === 'USD' ? usd : brl).format(v);
}

export function fmt(v, digits = 2) {
  if (v == null || !isFinite(v)) return '—';
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

export function pct(v) {
  if (v == null || !isFinite(v)) return '—';
  return (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
}

export function signClass(v) {
  if (v == null || !isFinite(v) || v === 0) return '';
  return v > 0 ? 'pos' : 'neg';
}

export function dateTime(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function dateOnly(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('pt-BR');
}

// valor para <input type="datetime-local">
export function toLocalInput(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fromLocalInput(s) {
  return s ? new Date(s).getTime() : null;
}

export function toast(msg, kind = 'info') {
  const box = $('#toasts');
  const t = h('div', { class: 'toast ' + kind }, msg);
  box.append(t);
  setTimeout(() => t.classList.add('out'), 3800);
  setTimeout(() => t.remove(), 4300);
}

let openModals = 0;

export function modal({ title, body, actions = [], wide = false, onClose }) {
  const close = () => {
    overlay.remove();
    openModals--;
    document.removeEventListener('keydown', onKey);
    onClose && onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape' && overlay === document.querySelector('.overlay:last-of-type')) close(); };
  const overlay = h('div', { class: 'overlay', onmousedown: (e) => { if (e.target === overlay) close(); } },
    h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-label': title },
      h('header', {}, h('h2', {}, title), h('button', { class: 'icon-btn', title: 'Fechar (Esc)', onclick: close }, '✕')),
      h('div', { class: 'modal-body' }, body),
      actions.length ? h('footer', {}, actions.map((a) => h('button', {
        class: 'btn ' + (a.kind || ''), type: 'button',
        onclick: async () => { const r = await a.onClick?.(); if (r !== false) close(); },
      }, a.label))) : null,
    ));
  document.body.append(overlay);
  openModals++;
  document.addEventListener('keydown', onKey);
  setTimeout(() => overlay.querySelector('input,select,textarea')?.focus(), 30);
  return { close, el: overlay };
}

export const anyModalOpen = () => openModals > 0;

export function confirmBox(title, text, okLabel = 'Confirmar', danger = false) {
  return new Promise((resolve) => {
    let answered = false;
    modal({
      title,
      body: h('p', {}, text),
      actions: [
        { label: 'Cancelar', onClick: () => { answered = true; resolve(false); } },
        { label: okLabel, kind: danger ? 'danger' : 'primary', onClick: () => { answered = true; resolve(true); } },
      ],
      onClose: () => { if (!answered) resolve(false); },
    });
  });
}

// URLs de imagens (Blob) com limpeza ao trocar de tela.
const urls = new Set();
export function blobUrl(blob) {
  const u = URL.createObjectURL(blob);
  urls.add(u);
  return u;
}
export function releaseUrls() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls.clear();
}

export function imageViewer(blob) {
  const img = h('img', { src: blobUrl(blob), class: 'viewer-img' });
  const ov = h('div', { class: 'overlay viewer', onclick: () => ov.remove() }, img);
  document.body.append(ov);
}

// Lê imagens de um evento de colar (Ctrl+V)
export function imagesFromPaste(e) {
  const out = [];
  for (const item of e.clipboardData?.items || []) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const f = item.getAsFile();
      if (f) out.push(f);
    }
  }
  return out;
}

// Reduz prints muito grandes para economizar espaço e envio à IA.
export async function shrinkImage(blob, maxSide = 1920) {
  try {
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    if (scale === 1 && blob.size < 1.5e6) return blob;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob((b) => r(b || blob), 'image/jpeg', 0.88));
  } catch {
    return blob;
  }
}

// Markdown mínimo e seguro para as respostas da IA.
export function renderMarkdown(text) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  const out = [];
  let list = null;
  for (const raw of String(text).split('\n')) {
    const line = raw.trimEnd();
    const ul = line.match(/^\s*[-*•]\s+(.*)/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)/);
    const hd = line.match(/^#{1,4}\s+(.*)/);
    if (ul || ol) {
      const type = ul ? 'ul' : 'ol';
      if (!list || list.type !== type) { if (list) out.push(`</${list.type}>`); list = { type }; out.push(`<${type}>`); }
      out.push(`<li>${inline((ul || ol)[1])}</li>`);
      continue;
    }
    if (list) { out.push(`</${list.type}>`); list = null; }
    if (hd) out.push(`<h4>${inline(hd[1])}</h4>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push(`</${list.type}>`);
  return out.join('');
}

export function field(label, input, hint) {
  return h('label', { class: 'field' }, h('span', { class: 'label' }, label), input, hint ? h('small', { class: 'hint' }, hint) : null);
}

export function select(name, options, value) {
  return h('select', { name }, options.map((o) => {
    const [v, l] = Array.isArray(o) ? o : [o, o || '—'];
    return h('option', { value: v, selected: String(v) === String(value ?? '') }, l);
  }));
}

export function isTauri() {
  return !!window.__TAURI__;
}

// Salvar arquivo: diálogo nativo no app; download no navegador.
export async function saveFile(defaultName, bytes, filterName, ext) {
  if (window.__TAURI__?.dialog && window.__TAURI__?.fs) {
    const path = await window.__TAURI__.dialog.save({ defaultPath: defaultName, filters: [{ name: filterName, extensions: [ext] }] });
    if (!path) return null;
    await window.__TAURI__.fs.writeFile(path, bytes);
    return path;
  }
  const a = h('a', { href: URL.createObjectURL(new Blob([bytes])), download: defaultName });
  document.body.append(a);
  a.click();
  a.remove();
  return defaultName;
}

export function openExternal(url) {
  if (window.__TAURI__?.opener) window.__TAURI__.opener.openUrl(url);
  else window.open(url, '_blank', 'noopener');
}

// Lê um arquivo escolhido pelo usuário
export function pickFile(accept) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, style: { display: 'none' } });
    input.addEventListener('change', () => { resolve(input.files[0] || null); input.remove(); });
    document.body.append(input);
    input.click();
  });
}
