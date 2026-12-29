/* view-dupes.js — 同机制省钱平替引擎 */
import { getCatalog, findDupesFor } from '../core/data.js';
import { Actions } from '../core/store.js';
import { esc, gradeClass, shortGrade } from '../core/dom.js';
import { navigate } from '../core/router.js';
import { openSkuDrawer } from '../components/sku-drawer.js';
import { icon } from '../components/icons.js';

export function renderDupes(container) {
  const cat = getCatalog();
  const expensive = [...cat].sort((a, b) => (Number(b.monthly_cost) || 0) - (Number(a.monthly_cost) || 0));
  let targetId = expensive[0]?.id || cat[0]?.id;

  const paint = () => {
    const target = cat.find((x) => String(x.id) === String(targetId)) || expensive[0];
    const dupes = findDupesFor(target, 6);

    container.innerHTML = `
      <section class="band-dark band-tight">
        <div class="container">
          <div class="eyebrow">SAME-MECHANISM ALTERNATIVES</div>
          <h1 style="font-size:30px;color:#FFFFFF;margin:6px 0;">省钱平替引擎</h1>
          <p style="font-size:13px;color:#D6CBE0;">按核心活性机制重合度、剂型与时段匹配，自动筛选月耗更低的替代单品并测算年省金额。</p>
        </div>
      </section>

      <section class="band">
        <div class="container">
          <div class="card card-muted" style="margin-bottom:24px;">
            <div class="field">
              <label for="dupe-target-sel">选择你想寻找平替的原版单品</label>
              <select id="dupe-target-sel">
                ${expensive.map((p) => `<option value="${esc(p.id)}"${String(p.id) === String(target.id) ? ' selected' : ''}>${esc(p.brand)} · ${esc(p.name)}（¥${esc(p.monthly_cost)}/月 · ${esc(p.score)}分）</option>`).join('')}
              </select>
            </div>
            <div style="font-size:12.5px;color:#6D6D6D;">
              原版核心：<strong>${esc(target.actives)}</strong> ｜ 参考单价 <span class="num">${esc(target.unit)}</span> ｜ 月耗 <span class="num">¥${esc(target.monthly_cost)}</span>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:14px;">
            ${dupes.length ? dupes.map((d) => `
              <div class="dupe-pair">
                <div>
                  <div class="eyebrow">${esc(d.tier)}</div>
                  <div style="font-size:16px;font-weight:800;color:#111114;margin:4px 0;">${esc(d.sku.brand)} · ${esc(d.sku.name)}</div>
                  <div style="font-size:12px;color:#6D6D6D;">${esc(d.sku.actives)}</div>
                  <div style="margin-top:8px;display:flex;gap:8px;align-items:center;font-size:12px;">
                    <span class="grade-badge ${gradeClass(d.sku.ev)}">${esc(shortGrade(d.sku.ev))}</span>
                    <span class="num">评分 <strong>${esc(d.sku.score)}</strong></span>
                    <span class="num">月耗 <strong>¥${esc(d.sku.monthly_cost)}</strong></span>
                  </div>
                </div>
                <div style="text-align:center;min-width:110px;">
                  <div style="font-size:22px;font-weight:800;color:#57068C;" class="num">-¥${d.annualSave}</div>
                  <div style="font-size:11px;color:#6D6D6D;">预估年省金额</div>
                  <div class="score-bar" style="margin-top:8px;"><i style="width:${d.sim}%;"></i></div>
                  <div style="font-size:11px;color:#57068C;font-weight:700;margin-top:4px;" class="num">重合度 ${d.sim}%</div>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;">
                  <button type="button" class="btn btn-sm" data-view="${esc(d.sku.id)}">看详情</button>
                  <button type="button" class="btn btn-sm" data-pk="${esc(d.sku.id)}">${icon('swap', 13)}<span>PK 对比</span></button>
                  <button type="button" class="btn btn-sm btn-primary" data-add="${esc(d.sku.id)}">+ 入柜</button>
                </div>
              </div>
            `).join('') : '<div class="empty-state">暂未找到月耗低于原版 88% 且机制相近的替代品，可切换其他单品或去库外评估 AI。</div>'}
          </div>
        </div>
      </section>
    `;

    container.querySelector('#dupe-target-sel')?.addEventListener('change', (e) => {
      targetId = e.target.value;
      paint();
    });
    container.querySelectorAll('[data-view]').forEach((b) => {
      b.addEventListener('click', () => {
        const s = cat.find((x) => String(x.id) === b.getAttribute('data-view'));
        if (s) openSkuDrawer(s);
      });
    });
    container.querySelectorAll('[data-pk]').forEach((b) => {
      b.addEventListener('click', () => {
        const did = b.getAttribute('data-pk');
        Actions.setPkPair(target.id, did);
        navigate(`#/tools?tab=pk&a=${encodeURIComponent(target.id)}&b=${encodeURIComponent(did)}`);
      });
    });
    container.querySelectorAll('[data-add]').forEach((b) => {
      b.addEventListener('click', () => {
        const s = cat.find((x) => String(x.id) === b.getAttribute('data-add'));
        if (s) Actions.addToShelf(s);
      });
    });
  };

  paint();
}
