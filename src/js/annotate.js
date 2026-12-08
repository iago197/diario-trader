// Desenha as marcações do trader de IA por cima do print do aluno e devolve uma nova imagem.
// Coordenadas chegam normalizadas de 0 a 1000 (y, x), como o Gemini devolve.

const PALETTE = {
  verde: '#22c58b', vermelho: '#f0506e', roxo: '#8b7cf6', amarelo: '#f3b33d', azul: '#3ba7ff', branco: '#ffffff', laranja: '#ff8a3d',
  pos: '#22c58b', neg: '#f0506e', accent: '#8b7cf6', warn: '#f3b33d', green: '#22c58b', red: '#f0506e', purple: '#8b7cf6', yellow: '#f3b33d',
};
const color = (c) => PALETTE[String(c || '').toLowerCase()] || PALETTE.roxo;
const clamp = (v) => Math.max(0, Math.min(1000, Number(v)));

export function sanitizeMarks(raw) {
  const obj = Array.isArray(raw) ? { imagem: 1, itens: raw } : raw || {};
  const itens = (Array.isArray(obj.itens) ? obj.itens : Array.isArray(obj.items) ? obj.items : []).slice(0, 14);
  return { imagem: Math.max(1, parseInt(obj.imagem || obj.image || 1, 10) || 1), itens };
}

export async function drawAnnotations(blob, marks) {
  const bmp = await createImageBitmap(blob);
  const W = bmp.width, H = bmp.height;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bmp, 0, 0);
  const s = Math.max(1, Math.min(W, H) / 700); // escala de traço e fonte
  const X = (v) => (clamp(v) / 1000) * W;
  const Y = (v) => (clamp(v) / 1000) * H;
  const placed = [];

  function label(text, x, y, c, align = 'left') {
    if (!text) return;
    const t = String(text).slice(0, 40);
    ctx.font = `600 ${Math.round(13 * s)}px "Segoe UI", system-ui, sans-serif`;
    const w = ctx.measureText(t).width + 12 * s, h = 20 * s;
    let lx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    let ly = y - h;
    lx = Math.max(2, Math.min(W - w - 2, lx));
    ly = Math.max(2, Math.min(H - h - 2, ly));
    for (let k = 0; k < 6 && placed.some((p) => Math.abs(p.x - lx) < w && Math.abs(p.y - ly) < h); k++) ly += h + 2 * s;
    placed.push({ x: lx, y: ly });
    ctx.fillStyle = 'rgba(12,14,20,0.82)';
    roundRect(ctx, lx, ly, w, h, 5 * s);
    ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 1.2 * s; ctx.stroke();
    ctx.fillStyle = c;
    ctx.textBaseline = 'middle';
    ctx.fillText(t, lx + 6 * s, ly + h / 2 + 0.5);
  }

  for (const it of marks.itens) {
    const c = color(it.cor || it.color);
    const tipo = String(it.tipo || it.type || '').toLowerCase();
    ctx.setLineDash([]);
    if ((tipo === 'zona' || tipo === 'zone' || tipo === 'caixa') && Array.isArray(it.box_2d) && it.box_2d.length === 4) {
      const [y1, x1, y2, x2] = it.box_2d;
      const rx = X(Math.min(x1, x2)), ry = Y(Math.min(y1, y2)), rw = Math.abs(X(x2) - X(x1)), rh = Math.abs(Y(y2) - Y(y1));
      ctx.fillStyle = hexA(c, 0.18); ctx.fillRect(rx, ry, rw, Math.max(rh, 3 * s));
      ctx.strokeStyle = c; ctx.lineWidth = 2 * s; ctx.setLineDash([7 * s, 4 * s]);
      ctx.strokeRect(rx, ry, rw, Math.max(rh, 3 * s));
      ctx.setLineDash([]);
      label(it.rotulo || it.label, rx, ry - 3 * s, c);
    } else if (tipo === 'linha' || tipo === 'line' || tipo === 'nivel') {
      const y = Y(it.y), x1 = X(it.x1 ?? 0), x2 = X(it.x2 ?? 1000);
      ctx.strokeStyle = c; ctx.lineWidth = 2.2 * s; ctx.setLineDash([9 * s, 5 * s]);
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
      ctx.setLineDash([]);
      label(it.rotulo || it.label, Math.max(x1, x2), y - 3 * s, c, 'right');
    } else if ((tipo === 'seta' || tipo === 'arrow') && Array.isArray(it.de) && Array.isArray(it.para)) {
      const [ya, xa] = it.de, [yb, xb] = it.para;
      arrow(ctx, X(xa), Y(ya), X(xb), Y(yb), c, s);
      label(it.rotulo || it.label, X(xa), Y(ya) - 4 * s, c, 'center');
    } else if ((tipo === 'circulo' || tipo === 'ponto' || tipo === 'circle') && Array.isArray(it.ponto)) {
      const [y, x] = it.ponto;
      ctx.strokeStyle = c; ctx.lineWidth = 2.4 * s;
      ctx.beginPath(); ctx.arc(X(x), Y(y), 14 * s, 0, Math.PI * 2); ctx.stroke();
      label(it.rotulo || it.label, X(x) + 16 * s, Y(y) - 10 * s, c);
    } else if ((tipo === 'texto' || tipo === 'text') && Array.isArray(it.ponto)) {
      const [y, x] = it.ponto;
      label(it.rotulo || it.label || it.texto, X(x), Y(y), c, 'center');
    }
  }
  // selo para deixar claro que são marcações aproximadas
  ctx.font = `${Math.round(11 * s)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(12,14,20,0.75)';
  const tag = 'Marcações didáticas da IA (aproximadas)';
  const tw = ctx.measureText(tag).width + 12 * s;
  roundRect(ctx, W - tw - 6 * s, H - 22 * s, tw, 18 * s, 4 * s); ctx.fill();
  ctx.fillStyle = '#cfd3e0'; ctx.textBaseline = 'middle';
  ctx.fillText(tag, W - tw, H - 13 * s);
  return new Promise((r) => canvas.toBlob((b) => r(b), 'image/png'));
}

function arrow(ctx, x1, y1, x2, y2, c, s) {
  const ang = Math.atan2(y2 - y1, x2 - x1), hl = 14 * s;
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(ang) * hl * 0.6, y2 - Math.sin(ang) * hl * 0.6); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - hl * Math.cos(ang - 0.42), y2 - hl * Math.sin(ang - 0.42));
  ctx.lineTo(x2 - hl * Math.cos(ang + 0.42), y2 - hl * Math.sin(ang + 0.42));
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// Separa o texto da resposta dos blocos especiais (gráfico de exemplo, marcações e conceitos da biblioteca).
export function parseAnswer(text) {
  const out = { clean: String(text || ''), concepts: [], examples: [], marks: null };
  out.clean = out.clean.replace(/```\s*(grafico|gráfico|marcacoes|marcações)\s*\n([\s\S]*?)```/gi, (_, kind, body) => {
    try {
      const data = JSON.parse(body.trim());
      if (/^gr/i.test(kind)) out.examples.push(data);
      else out.marks = data;
    } catch { /* bloco inválido: ignora */ }
    return '';
  });
  out.clean = out.clean.replace(/\[\[\s*conceito\s*:\s*([a-z0-9-]+)\s*\]\]/gi, (_, id) => { out.concepts.push(id.toLowerCase()); return ''; });
  out.clean = out.clean.replace(/\n{3,}/g, '\n\n').trim();
  return out;
}
