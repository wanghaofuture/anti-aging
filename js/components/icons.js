/* icons.js — 极简 1.45px 线性 SVG 图标库（零 Emoji） */
const paths = {
  search:   '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
  spark:    '<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z"/>',
  home:     '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/>',
  grid:     '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  flask:    '<path d="M9 3h6"/><path d="M10 3v5l-5 10h14l-5-10V3"/><path d="M7.5 14h9"/>',
  sliders:  '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="#fff"/><circle cx="16" cy="12" r="2" fill="#fff"/><circle cx="10" cy="18" r="2" fill="#fff"/>',
  box:      '<path d="M4 7h16v13H4z"/><path d="M4 7l3-4h10l3 4"/><path d="M9 12h6"/>',
  close:    '<path d="M6 6l12 12M18 6L6 18"/>',
  arrowR:   '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
  camera:   '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  check:    '<path d="M5 12.5l4.5 4.5L19 7"/>',
  alert:    '<path d="M12 4l9 16H3L12 4z"/><path d="M12 10v4"/><path d="M12 17h.01"/>',
  plus:     '<path d="M12 5v14M5 12h14"/>',
  trash:    '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
  download: '<path d="M12 4v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/>',
  swap:     '<path d="M7 7h13l-3-3"/><path d="M17 17H4l3 3"/>'
};

export function icon(name, size = 16, cls = '') {
  const d = paths[name] || paths.spark;
  return `<svg class="${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${d}</svg>`;
}
