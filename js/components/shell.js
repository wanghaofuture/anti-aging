/* shell.js — 顶部导航、页脚与手机底部 5 标签导航栏 */
import { icon } from './icons.js';
import { openPalette } from './palette.js';
import { openAiDrawer } from './ai-drawer.js';
import { getState, subscribe } from '../core/store.js';

const DESK_NAV = [
  { href: '#/',            match: '/',            label: '首页' },
  { href: '#/brands',      match: '/brands',      label: '品牌图鉴' },
  { href: '#/ingredients', match: '/ingredients', label: '配方百科' },
  { href: '#/tools',       match: '/tools',       label: '决策工具' },
  { href: '#/dupes',       match: '/dupes',       label: '省钱平替' },
  { href: '#/evidence',    match: '/evidence',    label: '证据库' }
];

const MOB_NAV = [
  { href: '#/',            match: '/',            label: '首页',   ic: 'home' },
  { href: '#/brands',      match: '/brands',      label: '品牌',   ic: 'grid' },
  { href: '#/ingredients', match: '/ingredients', label: '成分',   ic: 'flask' },
  { href: '#/tools',       match: '/tools',       label: '工具',   ic: 'sliders' },
  { href: '#/shelf',       match: '/shelf',       label: '护肤柜', ic: 'box' }
];

function isRouteActive(currentPath, target) {
  if (target === '/') return currentPath === '/';
  if (target === '/brands' && (currentPath === '/brands' || currentPath.startsWith('/brand/'))) return true;
  if (target === '/evidence' && currentPath.startsWith('/evidence')) return true;
  return currentPath === target;
}

export function renderShell() {
  const header = document.getElementById('app-header');
  const footer = document.getElementById('app-footer');
  const bnav = document.getElementById('app-bottom-nav');

  header.innerHTML = `
    <div class="container hdr-inner">
      <a class="hdr-brand" href="#/" aria-label="返回首页">
        <span class="hdr-mark">DE</span>
        <span class="hdr-brand-txt">
          <span class="hdr-brand-zh">循证肌研所</span>
          <span class="hdr-brand-en">DERMA EVIDENCE LAB</span>
        </span>
      </a>
      <nav class="hdr-nav" aria-label="主导航">
        ${DESK_NAV.map((n) => `<a class="hdr-link" data-nav="${n.match}" href="${n.href}">${n.label}</a>`).join('')}
      </nav>
      <div class="hdr-actions">
        <button type="button" class="hdr-search-btn" id="hdr-search-trigger" aria-label="全局搜索">
          ${icon('search', 15)}
          <span class="hdr-search-txt">搜索品牌 / 单品 / 成分</span>
          <span class="hdr-kbd">⌘K</span>
        </button>
        <button type="button" class="hdr-ai-icon-btn" id="hdr-ai-trigger" aria-label="打开 AI 助手">
          ${icon('spark', 18)}
        </button>
        <a class="hdr-shelf-btn" id="hdr-shelf-link" href="#/shelf">
          <span>我的护肤柜</span>
          <span class="count-pill num" id="hdr-shelf-count">0</span>
        </a>
      </div>
    </div>
  `;

  footer.innerHTML = `
    <div class="container">
      <div class="ftr-inner">
        <div class="ftr-brand">
          <div class="ftr-title">循证肌研所 · DERMA EVIDENCE LAB</div>
          <p class="ftr-note">独立抗衰老护肤循证决策站点，零品牌赞助。所有肤质档案、护肤柜与本地测肤记录仅保存在你的浏览器中，随时可一键导出或清空。</p>
        </div>
        <div class="ftr-links">
          <a href="#/brands">品牌图鉴</a>
          <a href="#/tools">决策工具</a>
          <a href="#/skin-ai">本地测肤</a>
          <a href="#/dupes">省钱平替</a>
          <a href="#/evidence">证据库</a>
          <a href="#/privacy">隐私与备份</a>
        </div>
      </div>
      <div class="ftr-bottom">
        <span>© 2026 循证肌研所 · 仅作护肤决策与日常记录参考，不构成医疗诊断</span>
        <span>v3.0 零构建模块化架构 · 三端自适应</span>
      </div>
    </div>
  `;

  bnav.innerHTML = MOB_NAV.map((n) => `
    <a class="bnav-item" data-bnav="${n.match}" href="${n.href}">
      ${icon(n.ic, 19)}
      <span>${n.label}</span>
      ${n.match === '/shelf' ? '<span class="bnav-badge num" id="bnav-shelf-count" hidden>0</span>' : ''}
    </a>
  `).join('');

  header.querySelector('#hdr-search-trigger')?.addEventListener('click', openPalette);
  header.querySelector('#hdr-ai-trigger')?.addEventListener('click', () => openAiDrawer());
  document.getElementById('ai-fab')?.addEventListener('click', () => openAiDrawer());

  const syncState = (st) => {
    const p = st.route.path || '/';
    header.querySelectorAll('[data-nav]').forEach((a) => {
      a.classList.toggle('is-active', isRouteActive(p, a.getAttribute('data-nav')));
    });
    bnav.querySelectorAll('[data-bnav]').forEach((a) => {
      a.classList.toggle('is-active', isRouteActive(p, a.getAttribute('data-bnav')));
    });
    const cnt = st.shelf.length;
    const conflictCnt = st.audit?.issues?.length || 0;
    const hCount = document.getElementById('hdr-shelf-count');
    const hLink = document.getElementById('hdr-shelf-link');
    const bCount = document.getElementById('bnav-shelf-count');
    if (hCount) hCount.textContent = String(cnt);
    if (hLink) hLink.classList.toggle('has-conflict', conflictCnt > 0);
    if (bCount) {
      bCount.textContent = String(cnt);
      bCount.hidden = cnt === 0;
    }
  };

  syncState(getState());
  subscribe(syncState);
}
