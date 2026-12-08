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

// Mentor Pavio: vela-candle séria, de óculos, nas cores do tema. Sem cara de desenho infantil.
export function pavioSVG(size = 64) {
  return `<svg width="${size}" height="${size * 1.15}" viewBox="0 0 120 138" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pavio, o mentor">
    <ellipse cx="60" cy="128" rx="40" ry="8" fill="var(--panel-2)" stroke="var(--line)" stroke-width="2"/>
    <rect x="32" y="50" width="56" height="76" rx="9" fill="var(--accent)"/>
    <rect x="38" y="56" width="9" height="62" rx="4.5" fill="var(--accent-2)" opacity="0.45"/>
    <path d="M76 50 C77 62 82 64 80 70 C78 75 73 73 73 68 Z" fill="var(--accent-2)" opacity="0.8"/>
    <line x1="43" y1="74" x2="54" y2="77" stroke="var(--mascot-ink)" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="77" y1="74" x2="66" y2="77" stroke="var(--mascot-ink)" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="50" cy="84" r="8" fill="none" stroke="var(--mascot-ink)" stroke-width="2.4"/>
    <circle cx="70" cy="84" r="8" fill="none" stroke="var(--mascot-ink)" stroke-width="2.4"/>
    <line x1="58" y1="84" x2="62" y2="84" stroke="var(--mascot-ink)" stroke-width="2.4"/>
    <ellipse cx="50" cy="85" rx="2.6" ry="2.2" fill="var(--mascot-ink)"/>
    <ellipse cx="70" cy="85" rx="2.6" ry="2.2" fill="var(--mascot-ink)"/>
    <line x1="53" y1="102" x2="67" y2="101" stroke="var(--mascot-ink)" stroke-width="3" stroke-linecap="round"/>
    <line x1="60" y1="38" x2="60" y2="50" stroke="var(--mascot-ink)" stroke-width="3" stroke-linecap="round"/>
    <path d="M60 6 C73 19 74 31 60 39 C46 31 47 19 60 6 Z" fill="var(--accent-2)"/>
    <path d="M60 19 C66 25 66 31 60 35 C54 31 54 25 60 19 Z" fill="var(--panel)" opacity="0.85"/>
  </svg>`;
}
