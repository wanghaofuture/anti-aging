/* view-brands.js — 26 个品牌统一检索与评分图鉴 */
import { loadBrands } from '../core/data.js';
import { esc } from '../core/dom.js';

let filterTier = 'all';
let sortBy = 'avg';
let queryTxt = '';

export async function renderBrands(container) {
  const brands = await loadBrands();

  const render = () => {
    let list = brands.filter((b) => {
      const hay = `${b.brand} ${b.origin}`.toLowerCase();
      if (queryTxt && !hay.includes(queryTxt.toLowerCase())) return false;
      if (filterTier === 'med') return /药妆|院线|医美|成分/.test(b.origin);
      if (filterTier === 'lux') return /奢华|贵妇|顶级|高端/.test(b.origin);
      if (filterTier === 'cn') return /中国|国货/.test(b.origin);
      return true;
    });
    if (sortBy === 'avg') list.sort((a, b) => b.avg - a.avg);
    else if (sortBy === 'count') list.sort((a, b) => b.count - a.count || b.avg - a.avg);
    else list.sort((a, b) => a.brand.localeCompare(b.brand, 'zh-CN'));

    container.innerHTML = `
      <section class="band-dark band-tight">
        <div class="container">
          <div class="eyebrow">BRAND DOSSIER INDEX</div>
          <h1 style="font-size:30px;color:#FFFFFF;margin:6px 0;">品牌图鉴</h1>
          <p style="font-size:13px;color:#D6CBE0;">26 个核心抗老与修护品牌，统一 4 维循证均分与单品档案视图。</p>
        </div>
      </section>
      <section class="band band-tight">
        <div class="container">
          <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:18px;">
            <div class="chip-row" id="br-tier-chips">
              <button type="button" class="chip${filterTier === 'all' ? ' is-active' : ''}" data-t="all">全部 (${brands.length})</button>
              <button type="button" class="chip${filterTier === 'med' ? ' is-active' : ''}" data-t="med">院线 / 药妆</button>
              <button type="button" class="chip${filterTier === 'lux' ? ' is-active' : ''}" data-t="lux">奢华 / 高端</button>
              <button type="button" class="chip${filterTier === 'cn' ? ' is-active' : ''}" data-t="cn">研发国货</button>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <input type="search" id="br-search" value="${esc(queryTxt)}" placeholder="筛选品牌或产地…" style="width:200px;min-height:36px;" />
              <select id="br-sort" style="width:140px;min-height:36px;">
                <option value="avg"${sortBy === 'avg' ? ' selected' : ''}>按均分排序</option>
                <option value="count"${sortBy === 'count' ? ' selected' : ''}>按单品数排序</option>
                <option value="name"${sortBy === 'name' ? ' selected' : ''}>按名称排序</option>
              </select>
            </div>
          </div>

          <div class="grid-hairline-3">
            ${list.map((b) => `
              <a class="brand-tile" href="#/brand/${esc(b.slug)}">
                <div class="bt-top">
                  <div style="min-width:0;">
                    <div class="bt-name">${esc(b.brand)}</div>
                    <div class="bt-origin">${esc(b.origin)}</div>
                  </div>
                  <div class="bt-score num">${b.avg.toFixed(1)}</div>
                </div>
                <div class="score-bar"><i style="width:${Math.min(100, b.avg * 10)}%;"></i></div>
                <div class="bt-meta">
                  <span class="num">${b.count} 款 · 区间 ${b.min.toFixed(1)}–${b.max.toFixed(1)}</span>
                  <span style="color:#57068C;font-weight:700;">进入 →</span>
                </div>
              </a>
            `).join('')}
          </div>
          ${!list.length ? '<div class="empty-state">没有符合筛选条件的品牌。</div>' : ''}
        </div>
      </section>
    `;

    container.querySelectorAll('#br-tier-chips [data-t]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterTier = btn.getAttribute('data-t');
        render();
      });
    });
    container.querySelector('#br-sort')?.addEventListener('change', (e) => {
      sortBy = e.target.value;
      render();
    });
    const inp = container.querySelector('#br-search');
    if (inp) {
      inp.addEventListener('input', (e) => {
        queryTxt = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const ni = container.querySelector('#br-search');
        if (ni) { ni.focus(); try { ni.setSelectionRange(pos, pos); } catch {} }
      });
    }
  };

  render();
}
