/* drawer.js — 自适应抽屉宿主（桌面右侧滑出 480px，手机底部弹层） */
import { icon } from './icons.js';
import { esc } from '../core/dom.js';

let lastTrigger = null;

export function openDrawer({ title = '', subtitle = '', obsidian = false, bodyHtml = '', footHtml = '', onMount = null }) {
  const host = document.getElementById('drawer-host');
  const scrim = document.getElementById('drawer-scrim');
  if (!host || !scrim) return;

  lastTrigger = document.activeElement;
  host.innerHTML = `
    <div class="drawer-head${obsidian ? ' is-obsidian' : ''}">
      <div>
        <h3 style="font-size:17px;font-weight:800;">${esc(title)}</h3>
        ${subtitle ? `<div style="font-size:12px;margin-top:4px;color:${obsidian ? '#D6CBE0' : '#6D6D6D'};">${esc(subtitle)}</div>` : ''}
      </div>
      <button type="button" class="drawer-close" id="drawer-close-btn" aria-label="关闭">${icon('close', 16)}</button>
    </div>
    <div class="drawer-body" id="drawer-body">${bodyHtml}</div>
    ${footHtml ? `<div class="drawer-foot" id="drawer-foot">${footHtml}</div>` : ''}
  `;

  scrim.hidden = false;
  host.hidden = false;
  document.body.classList.add('scroll-locked');

  host.querySelector('#drawer-close-btn')?.addEventListener('click', closeDrawer);
  scrim.onclick = closeDrawer;

  if (typeof onMount === 'function') {
    onMount(host);
  }
}

export function closeDrawer() {
  const host = document.getElementById('drawer-host');
  const scrim = document.getElementById('drawer-scrim');
  if (host) {
    host.hidden = true;
    host.innerHTML = '';
  }
  if (scrim) scrim.hidden = true;
  document.body.classList.remove('scroll-locked');
  if (lastTrigger && typeof lastTrigger.focus === 'function') {
    try { lastTrigger.focus(); } catch {}
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const host = document.getElementById('drawer-host');
    if (host && !host.hidden) closeDrawer();
  }
});
