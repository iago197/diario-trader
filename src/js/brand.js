// Identidade provisória: nome Papyrus, logo do caderno com gráfico e o mentor Pavio.
// As cores vêm das variáveis do tema (Azul Terminal no escuro, Tinta e Papel no claro).

export const APP_NAME = 'Papyrus';
export const MENTOR_NAME = 'Pavio';

// Logo 3: caderno aberto com a linha do gráfico subindo.
export function logoSVG(size = 36) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="8" y="8" width="144" height="144" rx="32" fill="var(--logo-bg)"/>
    <path d="M24 54 L78 64 L78 124 L24 114 Z" fill="var(--panel-2)" stroke="var(--accent)" stroke-width="4" stroke-linejoin="round"/>
    <path d="M136 54 L82 64 L82 124 L136 114 Z" fill="var(--panel-2)" stroke="var(--accent)" stroke-width="4" stroke-linejoin="round"/>
    <polyline points="32,100 50,88 64,94 94,72 110,80 128,56" fill="none" stroke="var(--accent-2)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="128" cy="56" r="6" fill="var(--accent-2)"/>
  </svg>`;
}

// Pavio: um candlestick vivo. Corpo nas cores do tema, pavio de cima aceso (a chama) e pavio de baixo.
// Contorno e rosto mudam com o tema (variáveis --mascot-*). As classes pv-* animam o personagem inteiro.
export function pavioSVG(size = 64, state = '') {
  const o = 'var(--mascot-outline)', f = 'var(--mascot-face)', g = 'var(--mascot-glint)';
  return `<svg class="pavio ${state}" width="${size}" height="${Math.round(size * 1.25)}" viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pavio">
    <g class="pv-all">
      <line x1="60" y1="116" x2="60" y2="144" stroke="${o}" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="60" y1="38" x2="60" y2="54" stroke="${o}" stroke-width="4.5" stroke-linecap="round"/>
      <g class="pv-body">
        <rect x="33" y="52" width="54" height="66" rx="8" fill="var(--accent)" stroke="${o}" stroke-width="3"/>
        <rect x="39" y="58" width="7" height="52" rx="3.5" fill="#ffffff" opacity="0.25"/>
        <g class="pv-face">
          <path d="M45 72 Q51 68 57 71" fill="none" stroke="${f}" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M63 71 Q69 68 75 72" fill="none" stroke="${f}" stroke-width="2.6" stroke-linecap="round"/>
          <g class="pv-eyes">
            <ellipse cx="51" cy="82" rx="4.6" ry="6" fill="${f}"/>
            <ellipse cx="69" cy="82" rx="4.6" ry="6" fill="${f}"/>
            <circle cx="52.6" cy="79.6" r="1.7" fill="${g}"/>
            <circle cx="70.6" cy="79.6" r="1.7" fill="${g}"/>
          </g>
          <path class="pv-mouth" d="M53 96 Q60 101 67 96" fill="none" stroke="${f}" stroke-width="2.8" stroke-linecap="round"/>
        </g>
      </g>
      <g class="pv-flame">
        <path d="M60 4 C75 18 76 31 60 40 C44 31 45 18 60 4 Z" fill="#ffb53d" stroke="${o}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M60 18 C67 25 67 32 60 36 C53 32 53 25 60 18 Z" fill="#fff1c4"/>
      </g>
    </g>
    <g class="pv-dots"><circle cx="98" cy="34" r="3.4" fill="var(--accent-2)" stroke="${o}" stroke-width="1.5"/><circle cx="108" cy="24" r="4.4" fill="var(--accent-2)" stroke="${o}" stroke-width="1.5"/><circle cx="116" cy="11" r="3" fill="var(--accent-2)" stroke="${o}" stroke-width="1.5"/></g>
  </svg>`;
}
