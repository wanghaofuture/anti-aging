/* palette.js — 全局 Cmd/Ctrl+K 快速检索面板 */
import { runGlobalSearch } from '../core/search.js';
import { navigate } from '../core/router.js';
import { esc, debounce } from '../core/dom.js';
import { icon } from './icons.js';
import { openSkuDrawer } from './sku-drawer.js';
import { findSkuById } from '../core/data.js';

let selIdx = 0;
let curResults = [];

export function openPalette() {
  const host = document.getElementById('palette-host');
  const scrim = document.getElementById('palette-scrim');
  if (!host || !scrim) return;

  host.innerHTML = `
    <div class="pal-inp-wrap">
      ${icon('search', 18)}
      <input type="search" id="pal-search-inp" placeholder="搜品牌、单品、成分、文献或工具（如 黑绷带 / A醇 / 玻色因 / 平替）…" autocomplete="off" />
      <button type="button" class="drawer-close" id="pal-close-btn" aria-label="关闭" style="width:32px;height:32px;">${icon('close', 14)}</button>
    </div>
    <div class="pal-list" id="pal-list"></div>
  `;
  scrim.hidden = false;
  host.hidden = false;
  document.body.classList.add('scroll-locked');

  const inp = host.querySelector('#pal-search-inp');
  const listEl = host.querySelector('#pal-list');
  const closeBtn = host.querySelector('#pal-close-btn');

  closeBtn.addEventListener('click', closePalette);
  scrim.onclick = closePalette;

  const paint = async () => {
    curResults = await runGlobalSearch(inp.value);
    selIdx = 0;
    if (!curResults.length) {
      listEl.innerHTML = `<div style="padding:28px 16px;text-align:center;color:#6D6D6D;font-size:13px;">站内未找到匹配项，可去 <a href="#/tools?tab=ext" id="pal-go-ext" style="font-weight:700;border-bottom:1px solid #57068C;">库外评估 AI</a> 联网评估。</div>`;
      listEl.querySelector('#pal-go-ext')?.addEventListener('click', () => closePalette());
      return;
    }
    let lastGroup = '';
    listEl.innerHTML = curResults.map((it, idx) => {
      const grp = it.group !== lastGroup ? `<div class="pal-group-lbl">${esc(it.group)}</div>` : '';
      lastGroup = it.group;
      return `${grp}<button type="button" class="pal-item${idx === selIdx ? ' is-sel' : ''}" data-idx="${idx}">
        <div style="min-width:0;">
          <div class="pal-item-title">${esc(it.title)}</div>
          <div class="pal-item-sub">${esc(it.sub)}</div>
        </div>
        <span style="color:#57068C;flex-shrink:0;">${icon('arrowR', 14)}</span>
      </button>`;
    }).join('');
    listEl.querySelectorAll('.pal-item').forEach((btn) => {
      btn.addEventListener('click', () => pick(Number(btn.getAttribute('data-idx'))));
    });
  };

  inp.addEventListener('input', debounce(paint, 90));
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selIdx = Math.min(curResults.length - 1, selIdx + 1);
      highlight(listEl);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = Math.max(0, selIdx - 1);
      highlight(listEl);
    } else if (e.key === 'Enter' && curResults[selIdx]) {
      e.preventDefault();
      pick(selIdx);
    }
  });

  paint();
  setTimeout(() => inp.focus(), 40);
}

function highlight(listEl) {
  listEl.querySelectorAll('.pal-item').forEach((el, i) => {
    el.classList.toggle('is-sel', i === selIdx);
    if (i === selIdx) el.scrollIntoView({ block: 'nearest' });
  });
}

function pick(idx) {
  const it = curResults[idx];
  if (!it) return;
  closePalette();
  if (it.skuId) {
    const sku = findSkuById(it.skuId);
    if (sku) {
      openSkuDrawer(sku);
      return;
    }
  }
  navigate(it.href);
}

export function closePalette() {
  const host = document.getElementById('palette-host');
  const scrim = document.getElementById('palette-scrim');
  if (host) {
    host.hidden = true;
    host.innerHTML = '';
  }
  if (scrim) scrim.hidden = true;
  document.body.classList.remove('scroll-locked');
}

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    const host = document.getElementById('palette-host');
    if (host && host.hidden) openPalette();
    else closePalette();
  } else if (e.key === 'Escape') {
    const host = document.getElementById('palette-host');
    if (host && !host.hidden) closePalette();
  }
});
