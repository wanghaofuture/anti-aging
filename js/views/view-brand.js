/* view-brand.js — 单一模板驱动所有 26 个品牌档案（绝对一致、零偏差） */
import { loadBrands, findSkuById } from '../core/data.js';
import { esc, gradeClass, shortGrade, slotLabel } from '../core/dom.js';
import { openSkuDrawer } from '../components/sku-drawer.js';
import { openAiDrawer } from '../components/ai-drawer.js';
import { Actions } from '../core/store.js';
import { icon } from '../components/icons.js';

export async function renderBrandDossier(container, route) {
  const slug = (route.params.slug || '').toLowerCase();
  const brands = await loadBrands();
  const brand = brands.find((b) => b.slug === slug);

  if (!brand) {
    container.innerHTML = `
      <section class="band"><div class="container">
        <div class="empty-state">
          <div style="font-size:15px;font-weight:700;color:#111114;">未找到对应品牌档案</div>
          <a href="#/brands" class="btn btn-primary">返回品牌图鉴</a>
        </div>
      </div></section>
    `;
    return;
  }

  let slotFilter = 'all';
  let sortMode = 'score';
  let viewMode = 'card';

  const skus = [...(brand.skus || [])];
  const topSku = [...skus].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0))[0];
  const valSku = [...skus].sort((a, b) => (Number(a.monthly_cost) || 9999) - (Number(b.monthly_cost) || 9999))[0];
  const peers = brands
    .filter((b) => b.slug !== brand.slug)
    .sort((a, b) => Math.abs(a.avg - brand.avg) - Math.abs(b.avg - brand.avg))
    .slice(0, 3);

  const paint = () => {
    let list = skus.filter((s) => slotFilter === 'all' || s.slot === slotFilter);
    if (sortMode === 'score') list.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
    else if (sortMode === 'cost') list.sort((a, b) => (Number(a.monthly_cost) || 9999) - (Number(b.monthly_cost) || 9999));

    container.innerHTML = `
      <section class="band-dark bd-hero">
        <div class="container">
          <div style="margin-bottom:14px;"><a href="#/brands" style="color:#D6CBE0;font-size:12px;">← 返回品牌图鉴</a></div>
          <div class="bd-hero-top">
            <div>
              <div class="eyebrow">${esc(brand.origin)}</div>
              <h1>${esc(brand.brand)}</h1>
              <div class="bd-hero-sub">统一口径收录 ${brand.count} 款主力单品 · 均分 ${brand.avg.toFixed(1)} · 分值区间 ${brand.min.toFixed(1)}–${brand.max.toFixed(1)}</div>
            </div>
            <button type="button" class="btn btn-primary" id="bd-ai-verdict">${icon('spark', 15)}<span>AI 品牌洞察</span></button>
          </div>
          <div class="kpi-strip cols-4" style="margin-top:24px;">
            <div class="kpi-cell"><div class="kpi-val num">${brand.count}</div><div class="kpi-lbl">收录单品总数</div></div>
            <div class="kpi-cell"><div class="kpi-val num">${brand.avg.toFixed(1)}</div><div class="kpi-lbl">品牌平均评分</div></div>
            <div class="kpi-cell"><div class="kpi-val num">${brand.max.toFixed(1)}</div><div class="kpi-lbl">单品最高分</div></div>
            <div class="kpi-cell"><div class="kpi-val num">${brand.min.toFixed(1)}</div><div class="kpi-lbl">单品最低分</div></div>
          </div>
        </div>
      </section>

      <section class="band band-tight band-alt">
        <div class="container">
          <div class="bd-decision-grid">
            <div class="bd-dec-cell">
              <div class="bd-dec-lbl">3 秒速读 · 最值得入</div>
              <div class="bd-dec-val">${esc(topSku?.name || '—')}</div>
              <div class="bd-dec-sub num">${esc(topSku?.score || '—')} 分 · ${esc(topSku?.unit || '')} · 月耗 ¥${esc(topSku?.monthly_cost || '—')}</div>
            </div>
            <div class="bd-dec-cell">
              <div class="bd-dec-lbl">性价比首选</div>
              <div class="bd-dec-val">${esc(valSku?.name || '—')}</div>
              <div class="bd-dec-sub num">月耗约 ¥${esc(valSku?.monthly_cost || '—')} · ${esc(valSku?.unit || '')}</div>
            </div>
            <div class="bd-dec-cell">
              <div class="bd-dec-lbl">核心机制分布</div>
              <div class="bd-dec-val">${esc([...new Set(skus.flatMap((s) => s.tags || []))].slice(0, 3).join(' / ') || '综合修护')}</div>
              <div class="bd-dec-sub">点击任一单品查看平替与冲突检测</div>
            </div>
          </div>
        </div>
      </section>

      <section class="band">
        <div class="container">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px;">
            <div class="chip-row">
              ${[['all', '全部'], ['am', '日间'], ['pm', '夜间'], ['both', '早晚通用']].map(([k, lbl]) => `
                <button type="button" class="chip${slotFilter === k ? ' is-active' : ''}" data-slot="${k}">${lbl}</button>
              `).join('')}
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <select id="bd-sort" style="width:140px;min-height:34px;">
                <option value="score"${sortMode === 'score' ? ' selected' : ''}>循证分最高</option>
                <option value="cost"${sortMode === 'cost' ? ' selected' : ''}>月耗最低</option>
              </select>
              <button type="button" class="btn btn-sm" id="bd-view-toggle">${viewMode === 'card' ? '切换表格' : '切换卡片'}</button>
            </div>
          </div>

          ${viewMode === 'card' ? `
            <div class="grid-hairline-3">
              ${list.map((p) => `
                <article class="brand-tile" data-sku="${esc(p.id)}">
                  <div class="bt-top">
                    <div style="min-width:0;">
                      <div style="font-size:11px;color:#6D6D6D;">${esc(p.series || slotLabel(p.slot))}</div>
                      <div class="bt-name" style="margin-top:2px;">${esc(p.name)}</div>
                    </div>
                    <div class="bt-score num">${esc(p.score)}</div>
                  </div>
                  <div style="font-size:12px;color:#6D6D6D;line-height:1.5;">${esc(p.actives)}</div>
                  <div class="score-bar"><i style="width:${Math.min(100, (Number(p.score) || 0) * 10)}%;"></i></div>
                  <div class="bt-meta" style="margin-top:auto;">
                    <span class="grade-badge ${gradeClass(p.ev)}">${esc(shortGrade(p.ev))}</span>
                    <span class="num" style="font-weight:700;color:#111114;">${esc(p.unit)} · ¥${esc(p.monthly_cost)}/月</span>
                  </div>
                  <div style="display:flex;gap:6px;margin-top:6px;">
                    <button type="button" class="btn btn-sm btn-block" data-add-shelf="${esc(p.id)}">+ 入护肤柜</button>
                  </div>
                </article>
              `).join('')}
            </div>
          ` : `
            <div class="tbl-wrap desk-only-tbl">
              <table class="h-table">
                <thead><tr><th>产品名称</th><th>核心活性</th><th>时段</th><th>循证等级</th><th class="col-num">单价</th><th class="col-num">月耗</th><th class="col-num">评分</th><th>操作</th></tr></thead>
                <tbody>
                  ${list.map((p) => `
                    <tr class="is-click" data-sku="${esc(p.id)}">
                      <td><strong>${esc(p.name)}</strong></td>
                      <td style="color:#6D6D6D;max-width:240px;">${esc(p.actives)}</td>
                      <td>${esc(slotLabel(p.slot))}</td>
                      <td><span class="grade-badge ${gradeClass(p.ev)}">${esc(shortGrade(p.ev))}</span></td>
                      <td class="col-num num">${esc(p.unit)}</td>
                      <td class="col-num num">¥${esc(p.monthly_cost)}</td>
                      <td class="col-num num" style="color:#57068C;font-weight:800;">${esc(p.score)}</td>
                      <td><button type="button" class="btn btn-sm" data-add-shelf="${esc(p.id)}">+ 入柜</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div class="mob-cards">
              ${list.map((p) => `
                <div class="mob-card-row" data-sku="${esc(p.id)}">
                  <div style="display:flex;justify-content:space-between;gap:8px;">
                    <strong>${esc(p.name)}</strong>
                    <span class="num" style="color:#57068C;font-weight:800;">${esc(p.score)}</span>
                  </div>
                  <div style="font-size:12px;color:#6D6D6D;">${esc(p.actives)}</div>
                  <div style="display:flex;justify-content:space-between;font-size:12px;">
                    <span>${esc(shortGrade(p.ev))} · ${esc(slotLabel(p.slot))}</span>
                    <span class="num">${esc(p.unit)} · ¥${esc(p.monthly_cost)}/月</span>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </section>

      <section class="band band-alt">
        <div class="container">
          <div class="sec-head"><h2>相近评分品牌</h2></div>
          <div class="grid-hairline-3">
            ${peers.map((pb) => `
              <a class="brand-tile" href="#/brand/${esc(pb.slug)}">
                <div class="bt-top">
                  <div><div class="bt-name">${esc(pb.brand)}</div><div class="bt-origin">${esc(pb.origin)}</div></div>
                  <div class="bt-score num">${pb.avg.toFixed(1)}</div>
                </div>
                <div class="bt-meta"><span>${pb.count} 款</span><span style="color:#57068C;font-weight:700;">对比档案 →</span></div>
              </a>
            `).join('')}
          </div>
        </div>
      </section>
    `;

    container.querySelector('#bd-ai-verdict')?.addEventListener('click', () => {
      openAiDrawer({
        focusText: `品牌档案：${brand.brand}（均分 ${brand.avg.toFixed(1)}，收录 ${brand.count} 款）`,
        initialPrompt: `请结合我的肤质和护肤柜，用 4 句话客观总结「${brand.brand}」最值得买的 1 款、可以跳过的智商税点以及更省钱的平替思路。`
      });
    });
    container.querySelectorAll('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => { slotFilter = btn.getAttribute('data-slot'); paint(); });
    });
    container.querySelector('#bd-sort')?.addEventListener('change', (e) => { sortMode = e.target.value; paint(); });
    container.querySelector('#bd-view-toggle')?.addEventListener('click', () => { viewMode = viewMode === 'card' ? 'table' : 'card'; paint(); });
    container.querySelectorAll('[data-add-shelf]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sku = skus.find((x) => String(x.id) === btn.getAttribute('data-add-shelf'));
        if (sku) Actions.addToShelf(sku);
      });
    });
    container.querySelectorAll('[data-sku]').forEach((el) => {
      el.addEventListener('click', () => {
        const sku = skus.find((x) => String(x.id) === el.getAttribute('data-sku'));
        if (sku) openSkuDrawer(sku);
      });
    });
  };

  paint();

  // Deep-link ?sku=p1
  if (route.query?.sku) {
    const sku = findSkuById(route.query.sku);
    if (sku) openSkuDrawer(sku);
  }
}
