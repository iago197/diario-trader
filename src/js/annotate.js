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
  const pending = []; // rótulos: posicionados no fim, longe dos candles

  // Rótulo: guarda a âncora (onde a marcação está) e as posições preferidas; o lugar final é escolhido no fim.
  function label(text, ax, ay, c, prefs) {
    if (!text) return;
    pending.push({ text: String(text).slice(0, 40), ax, ay, c, prefs });
  }

  for (const it of marks.itens) {
    const c = color(it.cor || it.color);
    const tipo = String(it.tipo || it.type || '').toLowerCase();
    const txt = it.rotulo || it.label || it.texto;
    ctx.setLineDash([]);
    if ((tipo === 'zona' || tipo === 'zone' || tipo === 'caixa') && Array.isArray(it.box_2d) && it.box_2d.length === 4) {
      const [y1, x1, y2, x2] = it.box_2d;
      const rx = X(Math.min(x1, x2)), ry = Y(Math.min(y1, y2)), rw = Math.abs(X(x2) - X(x1)), rh = Math.max(Math.abs(Y(y2) - Y(y1)), 3 * s);
      ctx.fillStyle = hexA(c, 0.18); ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = c; ctx.lineWidth = 2 * s; ctx.setLineDash([7 * s, 4 * s]);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([]);
      label(txt, rx + rw / 2, ry, c, [{ x: rx, y: ry, side: 'above' }, { x: rx, y: ry + rh, side: 'below' }, { x: rx + rw, y: ry + rh / 2, side: 'right' }]);
    } else if (tipo === 'linha' || tipo === 'line' || tipo === 'nivel') {
      const y = Y(it.y), x1 = X(it.x1 ?? 0), x2 = X(it.x2 ?? 1000);
      ctx.strokeStyle = c; ctx.lineWidth = 2.2 * s; ctx.setLineDash([9 * s, 5 * s]);
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
      ctx.setLineDash([]);
      const xr = Math.max(x1, x2), xl = Math.min(x1, x2);
      label(txt, xr, y, c, [{ x: xr, y, side: 'above', align: 'right' }, { x: xr, y, side: 'below', align: 'right' }, { x: xl, y, side: 'above' }, { x: xl, y, side: 'below' }, { x: (xl + xr) / 2, y, side: 'above', align: 'center' }]);
    } else if ((tipo === 'seta' || tipo === 'arrow') && Array.isArray(it.de) && Array.isArray(it.para)) {
      const [ya, xa] = it.de, [yb, xb] = it.para;
      arrow(ctx, X(xa), Y(ya), X(xb), Y(yb), c, s);
      const up = Y(yb) < Y(ya);
      label(txt, X(xa), Y(ya), c, [{ x: X(xa), y: Y(ya), side: up ? 'below' : 'above', align: 'center' }, { x: X(xa), y: Y(ya), side: up ? 'above' : 'below', align: 'center' }]);
    } else if ((tipo === 'circulo' || tipo === 'ponto' || tipo === 'circle') && Array.isArray(it.ponto)) {
      const [y, x] = it.ponto;
      const r = 14 * s;
      ctx.strokeStyle = c; ctx.lineWidth = 2.4 * s;
      ctx.beginPath(); ctx.arc(X(x), Y(y), r, 0, Math.PI * 2); ctx.stroke();
      label(txt, X(x), Y(y), c, [{ x: X(x), y: Y(y) - r, side: 'above', align: 'center' }, { x: X(x), y: Y(y) + r, side: 'below', align: 'center' }, { x: X(x) + r, y: Y(y), side: 'right' }, { x: X(x) - r, y: Y(y), side: 'left' }]);
    } else if ((tipo === 'texto' || tipo === 'text') && Array.isArray(it.ponto)) {
      const [y, x] = it.ponto;
      label(txt, X(x), Y(y), c, [{ x: X(x), y: Y(y), side: 'center', align: 'center' }, { x: X(x), y: Y(y), side: 'above', align: 'center' }, { x: X(x), y: Y(y), side: 'below', align: 'center' }]);
    }
  }
  placeLabels(ctx, bmp, pending, W, H, s);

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

// Mapa de "ocupação" do print: onde há candles, linhas e textos (pixels diferentes da cor de fundo).
function busyMap(bmp, W, H, cell) {
  const c = document.createElement('canvas');
  const gw = Math.ceil(W / cell), gh = Math.ceil(H / cell);
  c.width = W; c.height = H;
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(bmp, 0, 0);
  const data = cx.getImageData(0, 0, W, H).data;
  // cor de fundo = a cor mais frequente
  const hist = new Map();
  for (let i = 0; i < data.length; i += 4 * 7) {
    const k = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    hist.set(k, (hist.get(k) || 0) + 1);
  }
  let bg = 0, best = -1;
  for (const [k, n] of hist) if (n > best) { best = n; bg = k; }
  const br = ((bg >> 8) & 15) * 16 + 8, bgg = ((bg >> 4) & 15) * 16 + 8, bb = (bg & 15) * 16 + 8;
  const grid = new Float32Array(gw * gh);
  const step = Math.max(1, Math.floor(cell / 3));
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    let busy = 0, tot = 0;
    for (let y = gy * cell; y < Math.min(H, (gy + 1) * cell); y += step) for (let x = gx * cell; x < Math.min(W, (gx + 1) * cell); x += step) {
      const i = (y * W + x) * 4;
      if (Math.abs(data[i] - br) + Math.abs(data[i + 1] - bgg) + Math.abs(data[i + 2] - bb) > 70) busy++;
      tot++;
    }
    grid[gy * gw + gx] = tot ? busy / tot : 0;
  }
  // soma acumulada para medir rápido qualquer retângulo
  const S = new Float32Array((gw + 1) * (gh + 1));
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) S[(y + 1) * (gw + 1) + x + 1] = grid[y * gw + x] + S[y * (gw + 1) + x + 1] + S[(y + 1) * (gw + 1) + x] - S[y * (gw + 1) + x];
  return (x, y, w, h) => {
    const x0 = Math.max(0, Math.floor(x / cell)), y0 = Math.max(0, Math.floor(y / cell));
    const x1 = Math.min(gw, Math.ceil((x + w) / cell)), y1 = Math.min(gh, Math.ceil((y + h) / cell));
    const n = (x1 - x0) * (y1 - y0);
    if (n <= 0) return 1;
    return (S[y1 * (gw + 1) + x1] - S[y0 * (gw + 1) + x1] - S[y1 * (gw + 1) + x0] + S[y0 * (gw + 1) + x0]) / n;
  };
}

// Escolhe o lugar de cada rótulo: o mais vazio (sem candles) perto da marcação, sem encostar nos outros.
// Se o rótulo ficar longe da marcação, uma linha fina liga os dois.
function placeLabels(ctx, bmp, pending, W, H, s) {
  if (!pending.length) return;
  let busy;
  try { busy = busyMap(bmp, W, H, Math.max(4, Math.round(6 * s))); } catch { busy = () => 0; }
  ctx.font = `600 ${Math.round(13 * s)}px "Segoe UI", system-ui, sans-serif`;
  const placed = [];
  const overlap = (a) => placed.reduce((acc, b) => {
    const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    return acc + (ix * iy) / (a.w * a.h);
  }, 0);
  const gap = 4 * s, dists = [0, 8, 18, 32, 50, 75, 105, 140].map((d) => d * s);
  for (const lb of pending) {
    const w = ctx.measureText(lb.text).width + 12 * s, h = 20 * s;
    let best = null;
    lb.prefs.forEach((p, pi) => {
      for (const d of dists) {
        const xs = p.align === 'right' ? [p.x - w, p.x - w - d, p.x - w + d * 0.5] : p.align === 'center' ? [p.x - w / 2, p.x - w / 2 - d, p.x - w / 2 + d] : [p.x, p.x + d, p.x - d * 0.5];
        for (const x of xs) {
          let y;
          if (p.side === 'above') y = p.y - h - gap - d;
          else if (p.side === 'below') y = p.y + gap + d;
          else if (p.side === 'right' || p.side === 'left') y = p.y - h / 2;
          else y = p.y - h / 2;
          const rx = p.side === 'right' ? p.x + gap + d : p.side === 'left' ? p.x - w - gap - d : x;
          if (rx < 2 || y < 2 || rx + w > W - 2 || y + h > H - 26 * s) continue;
          const r = { x: rx, y, w, h };
          const cost = busy(rx, y, w, h) * 100 + overlap(r) * 400 + (d / s) * 0.25 + pi * 4;
          if (!best || cost < best.cost) best = { ...r, cost };
        }
      }
    });
    if (!best) best = { x: Math.max(2, Math.min(W - w - 2, lb.ax - w / 2)), y: Math.max(2, Math.min(H - h - 2, lb.ay - h - gap)), w, h };
    placed.push(best);
    // linha de ligação quando o rótulo foi afastado
    const cx = Math.max(best.x, Math.min(best.x + w, lb.ax)), cy = Math.max(best.y, Math.min(best.y + h, lb.ay));
    if (Math.hypot(cx - lb.ax, cy - lb.ay) > 22 * s) {
      ctx.strokeStyle = hexA(lb.c, 0.85); ctx.lineWidth = 1.2 * s; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(lb.ax, lb.ay); ctx.stroke();
      ctx.fillStyle = lb.c; ctx.beginPath(); ctx.arc(lb.ax, lb.ay, 2.6 * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(12,14,20,0.86)';
    roundRect(ctx, best.x, best.y, w, h, 5 * s);
    ctx.fill();
    ctx.strokeStyle = lb.c; ctx.lineWidth = 1.2 * s; ctx.stroke();
    ctx.fillStyle = lb.c;
    ctx.textBaseline = 'middle';
    ctx.fillText(lb.text, best.x + 6 * s, best.y + h / 2 + 0.5);
  }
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
