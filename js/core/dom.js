/* dom.js — 安全 DOM 工具与提示条 */
export function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function safeJsonParse(raw, fallback) {
  try {
    const val = JSON.parse(raw);
    return val == null ? fallback : val;
  } catch {
    return fallback;
  }
}

export function formatMoney(num, currency = 'CNY') {
  const n = Number(num);
  if (!Number.isFinite(n)) return '—';
  const sym = currency === 'USD' ? '$' : '¥';
  return `${sym}${Math.round(n).toLocaleString('zh-CN')}`;
}

export function gradeClass(evStr = '') {
  const s = String(evStr).toUpperCase().trim();
  if (s.startsWith('S') || s.startsWith('A')) return 'grade-a';
  if (s.startsWith('B')) return 'grade-b';
  if (s.startsWith('C')) return 'grade-c';
  return 'grade-d';
}

export function shortGrade(evStr = '') {
  const s = String(evStr || '').trim();
  const m = s.match(/^([SABCD][+-]?)/i);
  if (m) return `${m[1].toUpperCase()} 级`;
  if (/meta|系统综述/i.test(s)) return 'A 级';
  if (/rct|双盲|对照/i.test(s)) return 'B 级';
  return s ? s.slice(0, 6) : '参考';
}

export function slotLabel(slot) {
  const s = String(slot || 'both').toLowerCase();
  if (s === 'am') return '日间';
  if (s === 'pm') return '夜间';
  return '早晚通用';
}

export function showToast(message, actionLabel = '', onAction = null, duration = 3600) {
  const host = document.getElementById('toast-host');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span>${esc(message)}</span>${actionLabel ? `<button type="button">${esc(actionLabel)}</button>` : ''}`;
  host.appendChild(el);
  if (actionLabel && typeof onAction === 'function') {
    el.querySelector('button').addEventListener('click', () => {
      onAction();
      el.remove();
    });
  }
  setTimeout(() => el.remove(), duration);
}

export function slugFromBrandFile(bf = '') {
  return String(bf).replace(/^brand_/i, '').replace(/\.html$/i, '').toLowerCase();
}

export function debounce(fn, wait = 180) {
  let t = null;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}
