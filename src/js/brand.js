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

// Pavio: vela-candle de contorno preto, corpo nas cores do tema, chama acesa e cara calma de mentor.
// As classes pv-* permitem animar (chama tremulando, piscar, flutuar, pensar).
export function pavioSVG(size = 64, state = '') {
  const o = '#111111';
  return `<svg class="pavio ${state}" width="${size}" height="${Math.round(size * 1.18)}" viewBox="0 0 120 142" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pavio">
    <g class="pv-base">
      <path d="M96 128 C112 126 113 112 102 110" fill="none" stroke="${o}" stroke-width="6" stroke-linecap="round"/>
      <path d="M96 128 C112 126 113 112 102 110" fill="none" stroke="var(--panel-2)" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse cx="60" cy="130" rx="44" ry="9" fill="var(--panel-2)" stroke="${o}" stroke-width="3"/>
    </g>
    <g class="pv-body">
      <path d="M32 60 C32 54 36 52 40 54 C44 49 50 52 52 55 C56 50 64 50 67 55 C71 50 79 51 81 56 C85 53 88 56 88 60 L88 120 Q88 128 80 128 L40 128 Q32 128 32 120 Z" fill="var(--accent)" stroke="${o}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M33 58 C38 55 42 57 43 61 C44 66 42 70 39 70 C36 70 35 66 35 63 C34 61 33 60 33 58 Z" fill="var(--accent-2)" stroke="${o}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M78 57 C82 55 86 57 87 60 C87 62 86 63 85 66 C84 72 80 74 78 70 C77 67 79 63 78 57 Z" fill="var(--accent-2)" stroke="${o}" stroke-width="2" stroke-linejoin="round"/>
      <rect x="39" y="88" width="7" height="30" rx="3.5" fill="#ffffff" opacity="0.28"/>
      <g class="pv-face">
        <path d="M45 80 Q51 76 57 79" fill="none" stroke="${o}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M63 79 Q69 76 75 80" fill="none" stroke="${o}" stroke-width="2.6" stroke-linecap="round"/>
        <g class="pv-eyes">
          <ellipse cx="51" cy="89" rx="4.6" ry="6" fill="${o}"/>
          <ellipse cx="69" cy="89" rx="4.6" ry="6" fill="${o}"/>
          <circle cx="52.6" cy="86.6" r="1.7" fill="#ffffff"/>
          <circle cx="70.6" cy="86.6" r="1.7" fill="#ffffff"/>
        </g>
        <path class="pv-mouth" d="M53 103 Q60 108 67 103" fill="none" stroke="${o}" stroke-width="2.8" stroke-linecap="round"/>
      </g>
    </g>
    <line x1="60" y1="40" x2="60" y2="52" stroke="${o}" stroke-width="3.5" stroke-linecap="round"/>
    <g class="pv-flame">
      <path d="M60 6 C75 20 76 33 60 42 C44 33 45 20 60 6 Z" fill="#ffb53d" stroke="${o}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M60 20 C67 27 67 34 60 38 C53 34 53 27 60 20 Z" fill="#fff1c4"/>
    </g>
    <g class="pv-dots"><circle cx="98" cy="36" r="3.4" fill="var(--accent-2)" stroke="${o}" stroke-width="1.5"/><circle cx="108" cy="26" r="4.4" fill="var(--accent-2)" stroke="${o}" stroke-width="1.5"/><circle cx="116" cy="13" r="3" fill="var(--accent-2)" stroke="${o}" stroke-width="1.5"/></g>
  </svg>`;
}
