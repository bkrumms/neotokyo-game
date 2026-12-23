// Small vector icons for the HUD buttons.
const svg = (body, view = '0 0 32 32') => `<svg viewBox="${view}" aria-hidden="true">${body}</svg>`;
const INK = '#1c1a20';

export const ICONS = {
  character: svg(`<path fill="${INK}" d="M18 4c6 0 9 4 9 9 0 3-1 4-1 6l2 4-3 1v4c-2 1-5 0-6 0v3H9v-6c-3-3-4-6-4-9C5 8 10 4 18 4z"/><path fill="#e8e0d0" opacity=".35" d="M20 13h4v2h-4z"/>`),
  inventory: svg(`<path fill="${INK}" d="M11 8c0-6 10-6 10 0h-3c0-2-4-2-4 0zM6 11q10-5 20 0l2 16q-12 4-24 0z"/><path stroke="#d9b36a" stroke-width="2" fill="none" d="M5 18h22"/><rect x="13" y="16" width="6" height="5" fill="#d9b36a"/>`),
  journal: svg(`<path fill="${INK}" d="M7 4h18v24H9q-3 0-3-3V6z"/><path fill="#e8e0d0" d="M9 25h15v2H9z"/><path fill="#d9b36a" d="M16 8l3 5-3 5-3-5z"/>`),
  pet: svg(`<g fill="${INK}"><ellipse cx="16" cy="22" rx="7" ry="6"/><ellipse cx="6" cy="15" rx="3" ry="4"/><ellipse cx="12" cy="8" rx="3" ry="4"/><ellipse cx="20" cy="8" rx="3" ry="4"/><ellipse cx="26" cy="15" rx="3" ry="4"/></g>`),
  map: svg(`<path fill="${INK}" d="M4 7l8-3 8 3 8-3v21l-8 3-8-3-8 3z"/><path stroke="#e8e0d0" stroke-width="1.6" stroke-dasharray="3 2" fill="none" d="M7 22q6-12 11-5t8-8"/><path stroke="#c8322c" stroke-width="2.4" d="M21 18l5 5m0-5l-5 5"/>`),
  portal: svg(`<ellipse cx="16" cy="16" rx="10" ry="13" fill="${INK}"/><path stroke="#7ff0ff" stroke-width="2.2" fill="none" d="M16 7c9 3 6 18-1 16s-5-11 1-10 3 6 0 5"/>`),
  help: svg(`<path fill="${INK}" d="M16 3a13 13 0 100 26 13 13 0 000-26z"/><path stroke="#f0e4c8" stroke-width="3" fill="none" d="M12 12c0-6 9-6 9 0 0 4-5 3-5 8"/><circle cx="16" cy="24" r="2" fill="#f0e4c8"/>`),
  menu: svg(`<path fill="${INK}" d="M5 5h19l3 3v19H5z"/><path fill="#cfd4de" d="M10 5h11v8H10zM9 17h14v10H9z"/><path fill="${INK}" d="M17 7h3v5h-3z"/>`),
  zoomIn: svg(`<circle cx="13" cy="13" r="8" fill="none" stroke="#f0dca8" stroke-width="3"/><path stroke="#f0dca8" stroke-width="3" d="M19 19l9 9M9 13h8M13 9v8"/>`),
  zoomOut: svg(`<circle cx="13" cy="13" r="8" fill="none" stroke="#f0dca8" stroke-width="3"/><path stroke="#f0dca8" stroke-width="3" d="M19 19l9 9M9 13h8"/>`),
  burst: svg(`<circle cx="16" cy="16" r="5" fill="#f0e8ff"/><g stroke="#a58bff" stroke-width="2.6"><path d="M16 2v7M16 23v7M2 16h7M23 16h7M6 6l5 5M21 21l5 5M26 6l-5 5M11 21l-5 5"/></g><circle cx="16" cy="16" r="10" fill="none" stroke="#6a4cd8" stroke-width="1.6"/>`),
  cross: svg(`<path fill="#fff6ee" d="M12 5h8v7h7v8h-7v7h-8v-7H5v-8h7z"/>`),
  purse: svg(`<path fill="#b98a3e" d="M11 8l-3-5q8 4 16 0l-3 5z"/><path fill="#a47430" d="M11 8h10c8 6 9 17 3 19H8C2 25 3 14 11 8z"/><path stroke="#f4d37a" stroke-width="2" fill="none" d="M11 9h10"/><text x="16" y="23" text-anchor="middle" font-family="Georgia" font-weight="bold" font-size="13" fill="#ffe9a8">B</text><g fill="#f0c850" stroke="#8a6420"><ellipse cx="6" cy="28" rx="5" ry="2.4"/><ellipse cx="25" cy="29" rx="5" ry="2.4"/><ellipse cx="17" cy="30" rx="5" ry="2"/></g>`),
};
